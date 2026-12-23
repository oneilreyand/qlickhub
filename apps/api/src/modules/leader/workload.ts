import { Op, QueryTypes } from 'sequelize';
import {
  LEADER_LOAD_ROLES,
  LEADER_LOAD_SAFE_LIMIT,
  LeaderLoadLevelSchema,
  leaderLoadRole,
  type BugSeverity,
  type LeaderCheckQueue,
  type LeaderFixQueue,
  type LeaderQueueItem,
  type LeaderWorkload,
  type LeaderWorkloadCell,
  type LeaderWorkloadMember,
  type LeaderWorkloadSubtask,
  type TaskEffort,
} from '@qlick/contracts';
import { sequelize } from '../../db/sequelize.js';
import { WorkspaceHolidayModel, WorkspaceModel } from '../../db/models/index.js';
import { addDays } from '../myWork/workReportRules.js';
import { eachDate, isUnfinished, toPercent, type LoadWindow } from '../myWork/loadRules.js';
import {
  isoWeekday,
  isWorkingDay,
  todayInTimeZone,
  type WorkingDayCalendar,
} from '../workspaces/internal/workingDays.js';
import { loadStatus } from './loadStatus.js';
import { loadPersonQueues, loadRepeatChecks } from './personQueues.js';
import { currentWeek, loadTeam, teamLoadIn, type TeamPerson } from './teamLoad.js';

/**
 * LEADER-PIPELINE-HUB P8 (AC-8.1, AC-8.2): weekly load per member for the "Beban kerja" tab.
 * Each week reuses the engine of the Ikhtisar panel (ADR-056), so a week here equals the same week
 * there. ROLE-WORKLOAD WL-2 adds the label with its reason, the percent per Workspace, and the work
 * that has no points (fixes, reviews, retests). Titles and names leave this module only for the
 * Workspaces passed in, which the caller checked the leader leads (AUTH-011).
 */
export async function getLeaderWorkload(
  ledWorkspaceIds: string[],
  weekCount: number,
  now: Date = new Date(),
): Promise<LeaderWorkload> {
  const workspaces = ledWorkspaceIds.length
    ? await WorkspaceModel.findAll({
        where: { id: { [Op.in]: ledWorkspaceIds }, archivedAt: null },
        attributes: ['id', 'name', 'timezone', 'workingDays'],
        order: [['name', 'ASC']],
      })
    : [];
  const workspaceIds = workspaces.map((workspace) => workspace.id);
  // Same rule as the Ikhtisar panel: the first Workspace (alphabetical) decides "this week".
  const timeZone = workspaces[0]?.timezone ?? 'Asia/Jakarta';
  const calendars = await calendarsOf(workspaces);
  const first = currentWeek(timeZone, now, calendars[0]);
  const weeks = Array.from({ length: weekCount }, (_, index) => ({
    from: addDays(first.from, index * 7),
    to: addDays(first.to, index * 7),
  }));

  const today = todayInTimeZone(timeZone, now);
  const rangeFrom = weeks[0].from;
  const rangeTo = weeks[weeks.length - 1].to;
  const team = await loadTeam(workspaceIds, timeZone, now, { from: rangeFrom, to: rangeTo });
  const [queues, repeatChecks] = await Promise.all([
    loadPersonQueues(team, now),
    loadRepeatChecks(team, first),
  ]);
  // Queues belong to this week only; the weeks after it are plans.
  const details = weeks.map((week, index) => teamLoadIn(team, week, index ? undefined : queues));

  // Someone who only carries work later in the range is measured this week too (0%).
  const shown = new Set(details.flatMap((detail) => detail.load.members.map((row) => row.userId)));
  const people = team.filter((person) => shown.has(person.userId));
  const unmeasured = new Set(
    details.flatMap((detail) => [...detail.unmeasuredTaskIds.values()].flat()),
  );
  const { subtasksByUser, otherCountByUser } = await loadSubtasks(
    people.map((person) => person.userId),
    workspaceIds,
    rangeFrom,
    rangeTo,
    today,
  );

  const led = new Set(workspaceIds);
  const members = people.map((person): LeaderWorkloadMember => {
    const { userId, area } = person;
    const loads = details.map((detail) => detail.load.members.find((row) => row.userId === userId));
    const queue = queues.get(userId)!;
    const visible = queue.filter((item) => led.has(item.workspaceId));
    return {
      userId,
      name: person.name,
      area,
      role: leaderLoadRole(area),
      workspaceCount: person.memberships.length,
      status:
        loads[0]?.status ??
        loadStatus({
          role: leaderLoadRole(area),
          percent: 0,
          onLeave: details[0].onLeaveUserIds.has(userId),
          queue,
        }),
      weeks: details.map((detail, index): LeaderWorkloadCell => ({
        weekFrom: detail.load.weekFrom,
        percent: loads[index]?.percent ?? 0,
        onLeave: detail.onLeaveUserIds.has(userId),
        unmeasuredCount: loads[index]?.unmeasuredCount ?? 0,
        waitingForDeveloperCount: loads[index]?.waitingForDeveloperCount ?? 0,
      })),
      workspaces: percentPerWorkspace(person, details[0].windows.get(userId), led),
      fixes: fixQueue(queue),
      checks: checkQueue(queue),
      repeatChecks: repeatChecks.get(userId) ?? 0,
      queue: visible,
      otherWorkspaceQueueCount: queue.length - visible.length,
      subtasks: subtasksByUser.get(userId) ?? [],
      otherWorkspaceSubtaskCount: otherCountByUser.get(userId) ?? 0,
    };
  });
  const levels = LeaderLoadLevelSchema.options;
  members.sort(
    (a, b) =>
      levels.indexOf(a.status.level) - levels.indexOf(b.status.level) ||
      b.weeks[0].percent - a.weeks[0].percent ||
      a.name.localeCompare(b.name, 'id'),
  );

  return {
    generatedAt: now.toISOString(),
    weeks,
    thisWeek: whatIsLeft(first, today, calendars),
    groups: LEADER_LOAD_ROLES.flatMap((role) => {
      const inRole = members.filter((member) => member.role === role);
      if (!inRole.length) return [];
      const windows = inRole.flatMap((row) => details[0].windows.get(row.userId) ?? []);
      return {
        role,
        memberCount: inRole.length,
        percent: toPercent(
          windows.reduce((sum, row) => sum + row.points, 0),
          windows.reduce((sum, row) => sum + row.capacityPoints, 0),
        ),
        safeLimit: LEADER_LOAD_SAFE_LIMIT[role],
      };
    }),
    areas: details[0].load.areas,
    members,
    unmeasuredSubtaskCount: unmeasured.size,
  };
}

async function calendarsOf(workspaces: WorkspaceModel[]): Promise<WorkingDayCalendar[]> {
  const holidays = workspaces.length
    ? await WorkspaceHolidayModel.findAll({
        where: { workspaceId: { [Op.in]: workspaces.map((workspace) => workspace.id) } },
        attributes: ['workspaceId', 'holidayDate'],
      })
    : [];
  return workspaces.map((workspace) => ({
    workingDays: [...workspace.workingDays].map(Number),
    holidays: new Set(
      holidays.filter((row) => row.workspaceId === workspace.id).map((row) => row.holidayDate),
    ),
  }));
}

/** A day counts when any Workspace shown works; a holiday only when all of them are closed. */
function whatIsLeft(
  week: { from: string; to: string },
  today: string,
  calendars: WorkingDayCalendar[],
): LeaderWorkload['thisWeek'] {
  const days = eachDate(week.from, week.to).filter((date) => date >= today);
  const normallyOpen = (date: string) =>
    calendars.filter((calendar) => calendar.workingDays.includes(isoWeekday(date)));
  return {
    isUpcoming: week.from > today,
    workingDaysLeft: days.filter((date) => calendars.some((row) => isWorkingDay(date, row))),
    holidays: days.filter((date) => {
      const open = normallyOpen(date);
      return open.length > 0 && open.every((calendar) => calendar.holidays.has(date));
    }),
  };
}

/** AC-2.3: the parts share one capacity, so apart from rounding they add up to the total. */
function percentPerWorkspace(
  person: TeamPerson,
  load: LoadWindow | undefined,
  led: ReadonlySet<string>,
): LeaderWorkloadMember['workspaces'] {
  if (!load) return [];
  let hiddenPoints = 0;
  const rows: LeaderWorkloadMember['workspaces'] = [];
  for (const { workspaceId, workspaceName } of person.memberships) {
    const points = load.pointsByWorkspace.get(workspaceId) ?? 0;
    if (points === 0) continue;
    if (led.has(workspaceId)) {
      rows.push({ workspaceId, workspaceName, percent: toPercent(points, load.capacityPoints) });
    } else hiddenPoints += points;
  }
  rows.sort(
    (a, b) => b.percent - a.percent || a.workspaceName!.localeCompare(b.workspaceName!, 'id'),
  );
  if (hiddenPoints > 0) {
    rows.push({
      workspaceId: null,
      workspaceName: null,
      percent: toPercent(hiddenPoints, load.capacityPoints),
    });
  }
  return rows;
}

const oldestOf = (items: LeaderQueueItem[]): number | null =>
  items.reduce<number | null>(
    (oldest, { waitingWorkingDays: days }) =>
      days === null ? oldest : Math.max(oldest ?? 0, days),
    null,
  );

const SEVERITIES: BugSeverity[] = ['critical', 'high', 'medium', 'low'];

function fixQueue(items: LeaderQueueItem[]): LeaderFixQueue {
  const bugs = items.filter((item) => item.kind === 'bug');
  const returned = items.filter((item) => item.kind === 'returned');
  const severity = SEVERITIES.find((level) => bugs.some((bug) => bug.severity === level));
  return {
    bugs: bugs.length,
    returned: returned.length,
    worst: severity
      ? { severity, count: bugs.filter((bug) => bug.severity === severity).length }
      : null,
    oldestWorkingDays: oldestOf([...bugs, ...returned]),
  };
}

function checkQueue(items: LeaderQueueItem[]): LeaderCheckQueue {
  const reviews = items.filter((item) => item.kind === 'review');
  const retests = items.filter((item) => item.kind === 'retest');
  return {
    reviews: reviews.length,
    retests: retests.length,
    shared: reviews.filter((item) => item.sharedBy > 1).length,
    oldestWorkingDays: oldestOf([...reviews, ...retests]),
  };
}

interface SubtaskRow {
  id: string;
  title: string;
  feature_id: string;
  feature_title: string;
  workspace_id: string;
  workspace_name: string;
  assignee_id: string;
  effort: TaskEffort | null;
  start_date: string;
  due_date: string;
  status: string;
}

async function loadSubtasks(
  userIds: string[],
  ledWorkspaceIds: string[],
  from: string,
  to: string,
  today: string,
): Promise<{
  subtasksByUser: Map<string, LeaderWorkloadSubtask[]>;
  otherCountByUser: Map<string, number>;
}> {
  const subtasksByUser = new Map<string, LeaderWorkloadSubtask[]>();
  const otherCountByUser = new Map<string, number>();
  if (!userIds.length) return { subtasksByUser, otherCountByUser };

  // Same task set as the load: scheduled in the range, plus unfinished work already overdue. What
  // QA returned is a fix and already in the queue.
  const rows = await sequelize.query<SubtaskRow & { led: boolean }>(
    `SELECT t.id, t.title, p.id AS feature_id, p.title AS feature_title,
            w.id AS workspace_id, w.name AS workspace_name, t.assignee_id, t.effort,
            t.start_date::text AS start_date, t.due_date::text AS due_date, t.status,
            (t.workspace_id IN (:ledWorkspaceIds)) AS led
       FROM tasks t
       JOIN tasks p ON p.id = t.parent_task_id AND p.deleted_at IS NULL
       JOIN workspaces w ON w.id = t.workspace_id AND w.archived_at IS NULL
       JOIN workspace_members m
         ON m.workspace_id = t.workspace_id AND m.user_id = t.assignee_id AND m.deleted_at IS NULL
        AND (m.expires_at IS NULL OR m.expires_at > now())
      WHERE t.deleted_at IS NULL
        AND t.status <> 'canceled'
        AND NOT (t.status = 'changes_requested' AND t.delivery_area IS DISTINCT FROM 'qa')
        AND t.assignee_id IN (:userIds)
        AND t.start_date <= :to
        AND (t.due_date >= :from OR t.status IN ('todo', 'in_progress', 'changes_requested'))
      ORDER BY t.start_date, t.due_date, t.title`,
    {
      type: QueryTypes.SELECT,
      replacements: {
        userIds,
        // An empty IN list is invalid SQL; a nil UUID matches nothing.
        ledWorkspaceIds: ledWorkspaceIds.length
          ? ledWorkspaceIds
          : ['00000000-0000-0000-0000-000000000000'],
        from,
        to,
      },
    },
  );
  for (const row of rows) {
    if (!row.led) {
      otherCountByUser.set(row.assignee_id, (otherCountByUser.get(row.assignee_id) ?? 0) + 1);
      continue;
    }
    const list = subtasksByUser.get(row.assignee_id) ?? [];
    list.push({
      id: row.id,
      title: row.title,
      featureId: row.feature_id,
      featureTitle: row.feature_title,
      workspaceId: row.workspace_id,
      workspaceName: row.workspace_name,
      effort: row.effort,
      startDate: row.start_date,
      dueDate: row.due_date,
      status: row.status,
      isOverdue: isUnfinished(row.status) && row.due_date < today,
    });
    subtasksByUser.set(row.assignee_id, list);
  }
  return { subtasksByUser, otherCountByUser };
}
