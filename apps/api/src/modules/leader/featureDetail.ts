import { QueryTypes } from 'sequelize';
import type { LeaderFeatureDetail, LeaderSubtaskNote, TaskEffort } from '@qlick/contracts';
import { sequelize } from '../../db/sequelize.js';
import { TaskModel, WorkspaceModel } from '../../db/models/index.js';
import { addDays } from '../myWork/workReportRules.js';
import { todayInTimeZone } from '../workspaces/internal/workingDays.js';
import { getLeaderPipelineSummary } from './leaderPipeline.js';
import { ledWorkspaceIds } from './leaderLiveUpdates.js';

interface SubtaskRow {
  id: string;
  title: string;
  delivery_area: string | null;
  assignee_id: string | null;
  assignee_name: string | null;
  effort: TaskEffort | null;
  start_date: string | null;
  due_date: string | null;
  status: string;
}

/**
 * LEADER-PIPELINE-HUB P12 (AC-12.1): one Feature for a leader. Stages, health and reasons come
 * from the same pipeline summary as the Ikhtisar, so both pages always agree.
 */
export async function getLeaderFeatureDetail(
  actorId: string,
  featureId: string,
  now: Date = new Date(),
): Promise<LeaderFeatureDetail> {
  const led = await ledWorkspaceIds(actorId);
  if (led.length === 0) {
    throw new Error('FORBIDDEN: Leader Hub hanya untuk Owner atau Admin sebuah Workspace.');
  }
  const feature = await TaskModel.findOne({
    where: { id: featureId, parentTaskId: null },
    attributes: ['id', 'title', 'workspaceId', 'reporterId', 'dueDate'],
  });
  // A Feature outside the Workspaces the actor leads looks the same as a missing one (AUTH-011).
  if (!feature || !led.includes(feature.workspaceId)) {
    throw new Error('NOT_FOUND: Feature tidak ditemukan di Workspace yang kamu pimpin.');
  }

  const summary = await getLeaderPipelineSummary(actorId, [feature.workspaceId], now);
  const pipeline = summary.features.find((item) => item.featureId === featureId);
  if (!pipeline) {
    throw new Error('NOT_FOUND: Feature ini tidak sedang aktif di Leader Hub.');
  }

  const workspace = await WorkspaceModel.findByPk(feature.workspaceId, {
    attributes: ['id', 'name', 'timezone'],
  });
  const today = todayInTimeZone(workspace?.timezone ?? 'Asia/Jakarta', now);

  const [owner] = feature.reporterId
    ? await sequelize.query<{ name: string; role: string | null }>(
        `SELECT u.name, m.role
           FROM users u
           LEFT JOIN workspace_members m
             ON m.user_id = u.id AND m.workspace_id = :workspaceId AND m.deleted_at IS NULL
          WHERE u.id = :userId`,
        {
          type: QueryTypes.SELECT,
          replacements: { userId: feature.reporterId, workspaceId: feature.workspaceId },
        },
      )
    : [];

  const rows = await sequelize.query<SubtaskRow>(
    `SELECT t.id, t.title, t.delivery_area, t.assignee_id, u.name AS assignee_name, t.effort,
            t.start_date::text AS start_date, t.due_date::text AS due_date, t.status
       FROM tasks t
       LEFT JOIN users u ON u.id = t.assignee_id
      WHERE t.parent_task_id = :featureId AND t.deleted_at IS NULL AND t.status <> 'canceled'
      ORDER BY t.start_date NULLS LAST, t.due_date NULLS LAST, t.title`,
    { type: QueryTypes.SELECT, replacements: { featureId } },
  );

  const openBlockers = summary.openBlockers.filter((blocker) => blocker.featureId === featureId);
  const blockedTasks = new Set(openBlockers.map((blocker) => blocker.taskId));
  const noteOf = (row: SubtaskRow): LeaderSubtaskNote => {
    if (row.status === 'done') return 'done';
    if (blockedTasks.has(row.id)) return 'blocked';
    if (!row.start_date || !row.due_date) return 'unscheduled';
    if (row.due_date < today) return 'late';
    return 'none';
  };

  const activeCell = pipeline.stages[pipeline.currentStage];
  const currentStageSince =
    activeCell && (activeCell.state === 'active' || activeCell.state === 'held')
      ? addDays(today, -activeCell.days)
      : null;
  const ownerRole = owner?.role as LeaderFeatureDetail['feature']['ownerRole'] | undefined;

  return {
    generatedAt: now.toISOString(),
    feature: {
      id: feature.id,
      title: feature.title,
      workspaceId: feature.workspaceId,
      workspaceName: workspace?.name ?? pipeline.workspaceName,
      ownerName: owner?.name ?? null,
      ownerRole:
        ownerRole && ['owner', 'admin', 'po', 'dev', 'qa'].includes(ownerRole) ? ownerRole : null,
      targetDate: feature.dueDate ? String(feature.dueDate).slice(0, 10) : null,
      health: pipeline.health,
      currentStage: pipeline.currentStage,
      currentStageSince,
      stages: pipeline.stages,
    },
    reasons: pipeline.reasons,
    subtasks: rows.map((row) => ({
      id: row.id,
      title: row.title,
      deliveryArea: row.delivery_area,
      assigneeId: row.assignee_id,
      assigneeName: row.assignee_name,
      effort: row.effort,
      startDate: row.start_date,
      dueDate: row.due_date,
      status: row.status,
      note: noteOf(row),
    })),
    openBlockers,
  };
}
