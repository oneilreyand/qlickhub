import { Op, QueryTypes } from 'sequelize';
import type {
  LeaderWorkload,
  LeaderWorkloadCell,
  LeaderWorkloadMember,
  LeaderWorkloadSubtask,
  TaskEffort,
} from '@qlick/contracts';
import { sequelize } from '../../db/sequelize.js';
import { WorkspaceModel } from '../../db/models/index.js';
import { addDays } from '../myWork/workReportRules.js';
import { isUnfinished } from '../myWork/loadRules.js';
import { todayInTimeZone } from '../workspaces/internal/workingDays.js';
import { currentWeek, leaderCalendar, loadTeam, teamLoadIn } from './teamLoad.js';

/**
 * LEADER-PIPELINE-HUB P8 (AC-8.1, AC-8.2): weekly load per member for the "Beban kerja" tab.
 * Each week reuses the engine of the Ikhtisar panel (ADR-056), so a week here equals the same week
 * there. Subtask titles leave this module only for Workspaces the leader leads (AUTH-011).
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
  const first = currentWeek(timeZone, now, await leaderCalendar(workspaces[0]));
  const weeks = Array.from({ length: weekCount }, (_, index) => ({
    from: addDays(first.from, index * 7),
    to: addDays(first.to, index * 7),
  }));

  const rangeFrom = weeks[0].from;
  const rangeTo = weeks[weeks.length - 1].to;
  const team = await loadTeam(workspaceIds, timeZone, now, { from: rangeFrom, to: rangeTo });
  const details = weeks.map((week) => teamLoadIn(team, week));

  const people = new Map<
    string,
    Pick<LeaderWorkloadMember, 'userId' | 'name' | 'area' | 'workspaceCount'>
  >();
  for (const detail of details) {
    for (const member of detail.load.members) {
      if (!people.has(member.userId)) {
        people.set(member.userId, {
          userId: member.userId,
          name: member.name,
          area: member.area,
          workspaceCount: member.workspaceCount,
        });
      }
    }
  }

  const unmeasured = new Set<string>();
  for (const detail of details) {
    for (const ids of detail.unmeasuredTaskIds.values()) ids.forEach((id) => unmeasured.add(id));
  }

  const userIds = [...people.keys()];
  const { subtasksByUser, otherCountByUser } = await loadSubtasks(
    userIds,
    workspaceIds,
    rangeFrom,
    rangeTo,
    todayInTimeZone(timeZone, now),
  );

  const members: LeaderWorkloadMember[] = [...people.values()].map((person) => ({
    ...person,
    weeks: details.map((detail): LeaderWorkloadCell => {
      const load = detail.load.members.find((member) => member.userId === person.userId);
      return {
        weekFrom: detail.load.weekFrom,
        percent: load?.percent ?? 0,
        onLeave: detail.onLeaveUserIds.has(person.userId),
        unmeasuredCount: load?.unmeasuredCount ?? 0,
        waitingForDeveloperCount: load?.waitingForDeveloperCount ?? 0,
      };
    }),
    subtasks: subtasksByUser.get(person.userId) ?? [],
    otherWorkspaceSubtaskCount: otherCountByUser.get(person.userId) ?? 0,
  }));
  members.sort(
    (a, b) =>
      (b.weeks[0]?.percent ?? 0) - (a.weeks[0]?.percent ?? 0) || a.name.localeCompare(b.name, 'id'),
  );

  return {
    generatedAt: now.toISOString(),
    weeks,
    areas: details[0]?.load.areas ?? [],
    members,
    unmeasuredSubtaskCount: unmeasured.size,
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

  // Same task set as the load: scheduled in the range, plus unfinished work already overdue.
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
