import {
  LEADER_TEAM_AREA_LABEL,
  leaderLoadRole,
  type LeaderTeamAreaKey,
  type LeaderTeamLoad,
  type LeaderTeamMemberLoad,
  type TaskEffort,
} from '@qlick/contracts';
import { Op, QueryTypes } from 'sequelize';
import { sequelize } from '../../db/sequelize.js';
import { UserTimeOffModel, WorkspaceHolidayModel } from '../../db/models/index.js';
import { addDaysToIsoDate as addDays } from '../../utils/dateUtils.js';
import { getEffectiveWeeklyCapacities } from '../capacity/internal/personalCapacity.js';
import {
  buildLoadLedger,
  eachDate,
  isReturnedByQa,
  isUnfinished,
  isWaitingForDeveloper,
  loadInWindow,
  toPercent,
  workingWeek,
  type LoadLedger,
  type LoadWindow,
} from '../myWork/loadRules.js';
import { developerReadinessFor } from '../testManagement/developerReadiness.js';
import { todayInTimeZone, type WorkingDayCalendar } from '../workspaces/internal/workingDays.js';
import { loadStatus } from './loadStatus.js';
import type { PersonQueues } from './personQueues.js';

/**
 * LEADER-PIPELINE-HUB P3 (ADR-044, FLOW-011) with the ROLE-WORKLOAD rule (ADR-056): work still
 * left against the capacity still left, per person across all their Workspaces. It is the engine
 * of Laporan Saya, so the numbers match what each person sees themselves.
 * Only percentages leave this module — titles from Workspaces the leader does not lead never do
 * (AUTH-011).
 */

const AREA_ORDER: LeaderTeamAreaKey[] = [
  'frontend',
  'backend',
  'mobile',
  'fullstack',
  'developer',
  'qa',
  'po',
  'lead',
];

const MONDAY_TO_FRIDAY: WorkingDayCalendar = { workingDays: [1, 2, 3, 4, 5], holidays: new Set() };

interface MemberRow {
  user_id: string;
  name: string;
  workspace_id: string;
  role: string;
  specialty: string | null;
}

/** This working week for the leader: the coming one on a weekend or closing holiday (ADR-056). */
export function currentWeek(
  timeZone: string,
  now: Date,
  calendar: WorkingDayCalendar = MONDAY_TO_FRIDAY,
): { from: string; to: string } {
  return workingWeek(todayInTimeZone(timeZone, now), [calendar]);
}

/** Calendar of the first led Workspace (alphabetical), which decides "this week". */
export async function leaderCalendar(
  workspace: { id: string; workingDays: number[] } | undefined,
): Promise<WorkingDayCalendar> {
  if (!workspace) return MONDAY_TO_FRIDAY;
  const holidays = await WorkspaceHolidayModel.findAll({
    where: { workspaceId: workspace.id },
    attributes: ['holidayDate'],
  });
  return {
    workingDays: [...workspace.workingDays].map(Number),
    holidays: new Set(holidays.map((row) => row.holidayDate)),
  };
}

function areaOf(rows: MemberRow[]): LeaderTeamAreaKey {
  const specialty = rows.find((row) => row.specialty)?.specialty;
  if (rows.some((row) => row.role === 'dev')) {
    return (specialty as LeaderTeamAreaKey | undefined) ?? 'developer';
  }
  if (rows.some((row) => row.role === 'qa')) return 'qa';
  if (rows.some((row) => row.role === 'po')) return 'po';
  return 'lead';
}

/** This working week moved back or forward (Leader Hub "Minggu lalu/ini/depan"). */
export function shiftedWeek(
  base: { from: string; to: string },
  week: 'previous' | 'current' | 'next',
): { from: string; to: string } {
  const offset = week === 'previous' ? -7 : week === 'next' ? 7 : 0;
  return { from: addDays(base.from, offset), to: addDays(base.to, offset) };
}

/** Team load plus the per-person details the weekly workload table needs (P8). */
export interface LeaderTeamLoadDetail {
  load: LeaderTeamLoad;
  /** People whose every working day left in the week is time off ("Cuti"). */
  onLeaveUserIds: Set<string>;
  /** Unfinished Subtasks in the week without effort, per person. */
  unmeasuredTaskIds: Map<string, string[]>;
  /** The numbers behind each percent, for the people in `load.members`. */
  windows: Map<string, LoadWindow>;
}

export interface TeamMembership {
  workspaceId: string;
  workspaceName: string;
  role: string;
  timeZone: string;
  calendar: WorkingDayCalendar;
}

export interface TeamPerson {
  userId: string;
  name: string;
  area: LeaderTeamAreaKey;
  /** Every active Workspace of this person, not only the ones the leader leads. */
  memberships: TeamMembership[];
  weeklyCapacityPoints: number;
  ledger: LoadLedger;
}

interface TaskRow {
  id: string;
  workspace_id: string;
  parent_task_id: string;
  assignee_id: string;
  delivery_area: string | null;
  status: string;
  effort: TaskEffort | null;
  start_date: string;
  due_date: string;
}

/**
 * Everything the load needs, read once for `range`; any week inside it is then computed in memory.
 * The number of queries does not depend on the number of people or weeks.
 */
export async function loadTeam(
  workspaceIds: string[],
  timeZone: string,
  now: Date,
  range: { from: string; to: string },
): Promise<TeamPerson[]> {
  if (!workspaceIds.length) return [];
  const memberRows = await sequelize.query<MemberRow>(
    `SELECT m.user_id, u.name, m.workspace_id, m.role, s.specialty
       FROM workspace_members m
       JOIN users u ON u.id = m.user_id
       LEFT JOIN workspace_member_specialties s ON s.workspace_member_id = m.id
      WHERE m.workspace_id IN (:workspaceIds) AND m.deleted_at IS NULL AND (m.expires_at IS NULL OR m.expires_at > now())`,
    { type: QueryTypes.SELECT, replacements: { workspaceIds } },
  );
  const byUser = new Map<string, MemberRow[]>();
  for (const row of memberRows) {
    const list = byUser.get(row.user_id) ?? [];
    list.push(row);
    byUser.set(row.user_id, list);
  }
  const userIds = [...byUser.keys()];
  if (!userIds.length) return [];

  const [memberships, tasks, capacities, timeOffRows] = await Promise.all([
    sequelize.query<{
      user_id: string;
      workspace_id: string;
      workspace_name: string;
      role: string;
      timezone: string;
      working_days: number[];
    }>(
      `SELECT m.user_id, w.id AS workspace_id, w.name AS workspace_name, m.role, w.timezone,
              w.working_days
         FROM workspace_members m
         JOIN workspaces w ON w.id = m.workspace_id AND w.archived_at IS NULL
        WHERE m.user_id IN (:userIds) AND m.deleted_at IS NULL AND (m.expires_at IS NULL OR m.expires_at > now())`,
      { type: QueryTypes.SELECT, replacements: { userIds } },
    ),
    // Unfinished work whatever its dates (overdue work counts now); the rest only for the plan of
    // past days inside the range.
    sequelize.query<TaskRow>(
      `SELECT t.id, t.workspace_id, t.parent_task_id, t.assignee_id, t.delivery_area, t.status,
              t.effort, t.start_date::text AS start_date, t.due_date::text AS due_date
         FROM tasks t
         JOIN tasks p ON p.id = t.parent_task_id AND p.deleted_at IS NULL
         JOIN workspaces w ON w.id = t.workspace_id AND w.archived_at IS NULL
         JOIN workspace_members m
           ON m.workspace_id = t.workspace_id AND m.user_id = t.assignee_id AND m.deleted_at IS NULL AND (m.expires_at IS NULL OR m.expires_at > now())
        WHERE t.deleted_at IS NULL
          AND t.assignee_id IN (:userIds)
          AND t.start_date IS NOT NULL AND t.due_date IS NOT NULL
          AND (t.status IN ('todo', 'in_progress', 'changes_requested')
               OR (t.status <> 'canceled' AND t.start_date <= :to AND t.due_date >= :from))`,
      { type: QueryTypes.SELECT, replacements: { userIds, from: range.from, to: range.to } },
    ),
    getEffectiveWeeklyCapacities(userIds),
    // Not limited to the range: leave outside it still decides where the work can go.
    UserTimeOffModel.findAll({ where: { userId: { [Op.in]: userIds } } }),
  ]);

  const allWorkspaceIds = [...new Set(memberships.map((row) => row.workspace_id))];
  const openQa = tasks.filter((task) => task.delivery_area === 'qa' && isUnfinished(task.status));
  const [holidays, readiness] = await Promise.all([
    allWorkspaceIds.length
      ? WorkspaceHolidayModel.findAll({
          where: { workspaceId: { [Op.in]: allWorkspaceIds } },
          attributes: ['workspaceId', 'holidayDate'],
        })
      : [],
    developerReadinessFor(
      [...new Set(openQa.map((task) => task.workspace_id))],
      openQa.map((task) => ({ id: task.id, parentTaskId: task.parent_task_id })),
    ),
  ]);
  const calendars = new Map<string, WorkingDayCalendar>();
  for (const row of memberships) {
    if (calendars.has(row.workspace_id)) continue;
    calendars.set(row.workspace_id, {
      workingDays: [...row.working_days].map(Number),
      holidays: new Set(
        holidays.filter((h) => h.workspaceId === row.workspace_id).map((h) => h.holidayDate),
      ),
    });
  }

  const today = todayInTimeZone(timeZone, now);
  return userIds.map((userId) => {
    const rows = byUser.get(userId)!;
    const ownMemberships = memberships
      .filter((row) => row.user_id === userId)
      .map((row): TeamMembership => ({
        workspaceId: row.workspace_id,
        workspaceName: row.workspace_name,
        role: row.role,
        timeZone: row.timezone,
        calendar: calendars.get(row.workspace_id)!,
      }));
    const timeOff = new Set(
      timeOffRows
        .filter((row) => row.userId === userId)
        .flatMap((row) => eachDate(row.startDate, row.endDate)),
    );
    const weeklyCapacityPoints = capacities.get(userId)!.points;
    return {
      userId,
      name: rows[0].name,
      area: areaOf(rows),
      memberships: ownMemberships,
      weeklyCapacityPoints,
      ledger: buildLoadLedger({
        today,
        tasks: tasks
          .filter((task) => task.assignee_id === userId)
          .map((task) => ({
            taskId: task.id,
            workspaceId: task.workspace_id,
            status: task.status,
            effort: task.effort,
            startDate: task.start_date,
            dueDate: task.due_date,
            calendar: calendars.get(task.workspace_id)!,
            waitingForDeveloper: isWaitingForDeveloper(readiness.get(task.id)),
            returnedByQa: isReturnedByQa(task.status, task.delivery_area),
          })),
        personCalendars: ownMemberships.map((row) => row.calendar),
        timeOff,
        weeklyCapacityPoints,
      }),
    };
  });
}

/**
 * Load of one period, from people already loaded for a range that contains it. `queues` belongs to
 * this week only: how long something waits today says nothing about another week.
 */
export function teamLoadIn(
  people: TeamPerson[],
  period: { from: string; to: string },
  queues?: PersonQueues,
): LeaderTeamLoadDetail {
  const windows = new Map<string, LoadWindow>();
  const onLeaveUserIds = new Set<string>();
  const unmeasuredTaskIds = new Map<string, string[]>();
  const members: LeaderTeamMemberLoad[] = [];
  const areaTotals = new Map<
    LeaderTeamAreaKey,
    { points: number; capacity: number; count: number }
  >();
  for (const person of people) {
    const { area, userId } = person;
    const load = loadInWindow(person.ledger, period.from, period.to);
    if (load.onLeave) onLeaveUserIds.add(userId);
    if (load.unmeasuredTaskIds.length) unmeasuredTaskIds.set(userId, load.unmeasuredTaskIds);
    // Owners/Admins and Product Owners only appear when they carry work themselves; delivery
    // roles (FE/BE/Mobile/Fullstack/QA) always show so spare capacity stays visible (U4).
    const queue = queues?.get(userId) ?? [];
    if (
      (area === 'lead' || area === 'po') &&
      queue.length === 0 &&
      load.points === 0 &&
      load.unmeasuredTaskIds.length === 0 &&
      load.waitingForDeveloperTaskIds.length === 0
    )
      continue;
    windows.set(userId, load);
    members.push({
      userId,
      name: person.name,
      area,
      workspaceCount: person.memberships.length,
      percent: load.percent,
      weeklyCapacityPoints: person.weeklyCapacityPoints,
      unmeasuredCount: load.unmeasuredTaskIds.length,
      waitingForDeveloperCount: load.waitingForDeveloperTaskIds.length,
      status: loadStatus({
        role: leaderLoadRole(area),
        percent: load.percent,
        onLeave: load.onLeave,
        queue,
      }),
    });
    const totals = areaTotals.get(area) ?? { points: 0, capacity: 0, count: 0 };
    totals.points += load.points;
    totals.capacity += load.capacityPoints;
    totals.count += 1;
    areaTotals.set(area, totals);
  }

  members.sort((a, b) => b.percent - a.percent || a.name.localeCompare(b.name, 'id'));
  const load: LeaderTeamLoad = {
    weekFrom: period.from,
    weekTo: period.to,
    areas: AREA_ORDER.filter((key) => areaTotals.has(key)).map((key) => {
      const totals = areaTotals.get(key)!;
      return {
        key,
        label: LEADER_TEAM_AREA_LABEL[key],
        percent: toPercent(totals.points, totals.capacity),
        memberCount: totals.count,
      };
    }),
    members,
  };
  return { load, onLeaveUserIds, unmeasuredTaskIds, windows };
}

export async function getLeaderTeamLoad(
  workspaceIds: string[],
  timeZone: string,
  now: Date,
  period: { from: string; to: string },
): Promise<LeaderTeamLoadDetail> {
  return teamLoadIn(await loadTeam(workspaceIds, timeZone, now, period), period);
}
