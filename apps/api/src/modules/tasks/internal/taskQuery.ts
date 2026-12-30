import type { TaskAttributes } from '../../../db/models/task.js';
import { attachFeatureScheduleConstraints } from './taskFeatureSchedule.js';
/**
 * Task Query Implementation
 *
 * Internal module: query and read operations for the Task domain.
 * Called exclusively by the TaskService façade — do not import directly
 * from outside the tasks module.
 *
 * Covered concepts:
 * - Task formatting (domain → contract shape)
 * - List queries with filtering, hierarchy, date presets, pagination
 * - Single task retrieval with access-policy enforcement
 * - Subtask listing (delegates to listTasksImpl)
 * - Task activity / audit timeline
 */

import { Op, QueryTypes, Transaction, type Includeable, type WhereOptions } from 'sequelize';
import { sequelize } from '../../../db/sequelize.js';
import {
  TaskModel,
  TaskActivityModel,
  WorkFolderModel,
  WorkspaceMemberModel,
  UserModel,
} from '../../../db/models/index.js';
import { assertTaskAccessForActor } from './taskAccess.js';
import { assertFeatureReadable, loadFeatureReadScope } from './featureContentAccess.js';
import {
  TaskListQuery,
  TaskListQuerySchema,
  Task,
  TaskListResponse,
  DeliveryArea,
  SubtaskSummary,
  TaskActivityQuery,
  TaskActivityListResponse,
  WorkspaceRole,
} from '@qlick/contracts';
import { withoutRelationTarget } from './taskRelations.js';
import { getTaskScheduleHealth } from './taskScheduleHealth.js';
import { attachPlanningStages } from './taskPlanningStage.js';
import { isPlanner } from '../../../policies/shared.js';
import { iso, isoDate } from '../../../utils/dateUtils.js';

// ---------------------------------------------------------------------------
// Formatting helper
// ---------------------------------------------------------------------------

type TaskJson = TaskAttributes & { subtasks?: TaskJson[] };

export function formatTask(t: TaskModel): Task {
  return formatTaskJson(t.toJSON());
}

/** Sequelize toJSON also converts included children to plain records. */
function formatTaskJson(json: TaskJson): Task {
  return {
    id: json.id,
    workspaceId: json.workspaceId,
    folderId: json.folderId || null,
    parentTaskId: json.parentTaskId || null,
    deliveryArea: (json.deliveryArea as DeliveryArea) || null,
    effort: json.effort || null,
    title: json.title,
    description: json.description || null,
    status: json.status,
    priority: json.priority,
    assigneeId: json.assigneeId || null,
    assignmentMode: json.assignmentMode,
    reporterId: json.reporterId,
    reviewedBy: json.reviewedBy || null,
    reviewNotes: json.reviewNotes || null,
    startDate: json.startDate || null,
    dueDate: json.dueDate || null,
    scheduleHealth: getTaskScheduleHealth({
      status: json.status,
      dueDate: json.dueDate || null,
    }),
    completedAt: json.completedAt ? iso(json.completedAt) : null,
    createdAt: iso(json.createdAt),
    updatedAt: iso(json.updatedAt),
    ...(json.subtasks && { subtasks: json.subtasks.map(formatTaskJson) }),
  } as Task;
}

// ---------------------------------------------------------------------------
// Subtask summary helper
// ---------------------------------------------------------------------------

async function attachSubtaskSummaries(workspaceId: string, parentTasks: Task[]): Promise<Task[]> {
  const parentIds = parentTasks.map((t) => t.id);
  if (parentIds.length === 0) return parentTasks;

  const subtasks = await TaskModel.findAll({
    where: {
      workspaceId,
      parentTaskId: { [Op.in]: parentIds },
    },
    attributes: ['id', 'parentTaskId', 'deliveryArea', 'status'],
  });

  const summaryMap = new Map<string, SubtaskSummary>();

  for (const pId of parentIds) {
    summaryMap.set(pId, {
      total: 0,
      completed: 0,
      areas: {
        frontend: { total: 0, completed: 0 },
        backend: { total: 0, completed: 0 },
        mobile: { total: 0, completed: 0 },
        fullstack: { total: 0, completed: 0 },
        qa: { total: 0, completed: 0 },
      },
    });
  }

  for (const st of subtasks) {
    const pId = st.parentTaskId;
    if (!pId || !summaryMap.has(pId)) continue;

    const summary = summaryMap.get(pId)!;
    summary.total += 1;

    const isDone = st.status === 'done';
    if (isDone) {
      summary.completed += 1;
    }

    const area = st.deliveryArea as DeliveryArea | null;
    if (area && summary.areas[area]) {
      summary.areas[area].total += 1;
      if (isDone) {
        summary.areas[area].completed += 1;
      }
    }
  }

  return parentTasks.map((t) => ({
    ...t,
    subtaskSummary: summaryMap.get(t.id),
  }));
}

// ---------------------------------------------------------------------------
// List tasks
// ---------------------------------------------------------------------------

export async function listTasksImpl(
  workspaceId: string,
  query: TaskListQuery,
  actorId?: string,
  actorRole?: WorkspaceRole,
): Promise<TaskListResponse> {
  const page = query.page || 1;
  const limit = query.limit || 50;
  const offset = (page - 1) * limit;

  const where: Record<string | symbol, unknown> = { workspaceId };
  const andConditions: unknown[] = [];

  // `myTasksOnly + rootOnly` is the cross-role "Created by me" view. Keep
  // reporter scope explicit so later search filters cannot replace it.
  if (query.myTasksOnly && actorId) {
    if (query.rootOnly) {
      where.reporterId = actorId;
      where.parentTaskId = null;
    } else if (actorRole && isPlanner(actorRole)) {
      where[Op.or] = [{ reporterId: actorId }, { assigneeId: actorId }];
      if (!query.parentTaskId) {
        where.parentTaskId = null;
      }
    } else {
      where.assigneeId = actorId;
    }
  } else if (actorId && (actorRole === 'dev' || actorRole === 'qa')) {
    // Role-based task scoping for Dev and QA (non-planners) in general queries
    if (query.rootOnly) {
      // In Root-only (Task Hub), executors only see Parent Tasks where:
      // 1. They have at least one assigned subtask, OR
      // 2. They are the reporter/creator
      const subtaskCondition = sequelize.literal(
        `EXISTS (
          SELECT 1 FROM tasks AS st
          WHERE st.parent_task_id = "TaskModel"."id"
            AND st.assignee_id = ${sequelize.escape(actorId)}
            AND st.deleted_at IS NULL
        )`,
      );
      andConditions.push({
        [Op.or]: [subtaskCondition, { reporterId: actorId }],
      });
    } else if (!query.parentTaskId && !query.assigneeId) {
      // In general task queries (without explicit assignee or parent filter), executors default to their own tasks
      where.assigneeId = actorId;
    }
  }

  // Filters such as `parentTaskId` or `assigneeId` never reach a Feature the reader may not open.
  if (actorId && (actorRole === 'dev' || actorRole === 'qa')) {
    const scope = await loadFeatureReadScope(workspaceId, actorId, actorRole);
    if (query.parentTaskId) assertFeatureReadable(scope, query.parentTaskId);
    const featureIds = [...scope!];
    andConditions.push({
      [Op.or]: [
        { assigneeId: actorId },
        { reporterId: actorId },
        { id: { [Op.in]: featureIds } },
        { parentTaskId: { [Op.in]: featureIds } },
      ],
    });
  }

  // Root-only vs parentTaskId vs default
  if (query.rootOnly && !query.myTasksOnly) {
    where.parentTaskId = null;
  } else if (query.parentTaskId) {
    where.parentTaskId = query.parentTaskId;
  }

  // Folder filtering
  if (query.unfiledOnly) {
    where.folderId = null;
  } else if (query.folderId) {
    const folder = await WorkFolderModel.findOne({
      where: { id: query.folderId, workspaceId },
    });

    if (!folder) {
      throw new Error('NOT_FOUND: Folder not found in this workspace.');
    }

    if (query.includeDescendants) {
      const results = await sequelize.query<{ id: string }>(
        `WITH RECURSIVE folder_tree AS (
          SELECT id FROM work_folders WHERE id = :folderId AND workspace_id = :workspaceId AND archived_at IS NULL
          UNION ALL
          SELECT wf.id FROM work_folders wf
          JOIN folder_tree ft ON wf.parent_folder_id = ft.id
          WHERE wf.workspace_id = :workspaceId AND wf.archived_at IS NULL
        )
        SELECT id FROM folder_tree;`,
        {
          type: QueryTypes.SELECT,
          replacements: { folderId: folder.id, workspaceId },
        },
      );

      const descendantIds = results.map((row) => row.id);
      where.folderId = { [Op.in]: descendantIds };
    } else {
      where.folderId = folder.id;
    }
  }

  const include: Includeable[] = [];
  if (query.includeSubtasks) {
    include.push({ model: TaskModel, as: 'subtasks' });
  }

  // Delivery Area filtering
  if (query.deliveryArea) {
    where.deliveryArea = query.deliveryArea;
  }

  // Status filtering
  if (query.status) {
    where.status = Array.isArray(query.status) ? { [Op.in]: query.status } : query.status;
  }

  // Priority filtering
  if (query.priority) {
    where.priority = Array.isArray(query.priority) ? { [Op.in]: query.priority } : query.priority;
  }

  // Assignee filtering
  if (query.assigneeId) {
    where.assigneeId = query.assigneeId;
  }

  // Search query: search across title, description, and id
  if (query.search && query.search.trim() !== '') {
    const term = `%${query.search.trim()}%`;
    where[Op.or] = [
      { title: { [Op.iLike]: term } },
      { description: { [Op.iLike]: term } },
      sequelize.where(sequelize.cast(sequelize.col('TaskModel.id'), 'text'), {
        [Op.iLike]: term,
      }),
    ];
  }

  // Date filtering
  const todayStr = isoDate();
  const addScheduleOverlap = (rangeStart: string, rangeEnd: string) => {
    andConditions.push({
      startDate: { [Op.lte]: rangeEnd },
      dueDate: { [Op.gte]: rangeStart },
    });
  };

  if (query.datePreset) {
    const now = new Date();
    if (query.datePreset === 'today') {
      addScheduleOverlap(todayStr, todayStr);
    } else if (query.datePreset === 'this_week' || query.datePreset === 'week') {
      const mondayOffset = (now.getUTCDay() + 6) % 7;
      const mondayDate = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - mondayOffset),
      );
      const sundayDate = new Date(mondayDate);
      sundayDate.setUTCDate(mondayDate.getUTCDate() + 6);
      addScheduleOverlap(
        mondayDate.toISOString().split('T')[0],
        sundayDate.toISOString().split('T')[0],
      );
    } else if (query.datePreset === 'this_month' || query.datePreset === 'month') {
      const firstDay = isoDate(new Date(now.getFullYear(), now.getMonth(), 1));
      const lastDay = isoDate(new Date(now.getFullYear(), now.getMonth() + 1, 0));
      addScheduleOverlap(firstDay, lastDay);
    } else if (query.datePreset === 'overdue') {
      where.dueDate = { [Op.lt]: todayStr };
      where.status = { [Op.notIn]: ['done', 'canceled'] };
    }
  } else if (query.startDate || query.endDate) {
    if (query.startDate && query.endDate) {
      addScheduleOverlap(query.startDate, query.endDate);
    } else if (query.startDate) {
      where.dueDate = { [Op.gte]: query.startDate };
    } else if (query.endDate) {
      where.dueDate = { [Op.lte]: query.endDate };
    }
  }

  if (andConditions.length > 0) {
    where[Op.and] = andConditions;
  }

  const { rows, count } = await TaskModel.findAndCountAll({
    where: where as WhereOptions<TaskAttributes>,
    include,
    order: [['createdAt', 'DESC']],
    limit,
    offset,
  });

  let tasks = await attachPlanningStages(
    workspaceId,
    await attachFeatureScheduleConstraints(workspaceId, rows.map(formatTask)),
  );

  if (query.includeSubtaskSummary) {
    tasks = await attachSubtaskSummaries(workspaceId, tasks);
  }

  return {
    tasks,
    total: count,
    page,
    limit,
  };
}

// ---------------------------------------------------------------------------
// Get single task
// ---------------------------------------------------------------------------

export async function getTaskImpl(
  workspaceId: string,
  taskId: string,
  actorId: string,
  actorRole?: WorkspaceRole,
): Promise<Task> {
  const task = await TaskModel.findOne({
    where: { id: taskId, workspaceId },
  });

  if (!task) {
    throw new Error('NOT_FOUND: Task not found in this workspace.');
  }

  if (actorRole) {
    await assertTaskAccessForActor(workspaceId, task, actorId, actorRole);
  }

  return (
    await attachPlanningStages(
      workspaceId,
      await attachFeatureScheduleConstraints(workspaceId, [formatTask(task)]),
    )
  )[0];
}

// ---------------------------------------------------------------------------
// List subtasks
// ---------------------------------------------------------------------------

export async function listSubtasksImpl(
  workspaceId: string,
  parentTaskId: string,
  page = 1,
  limit = 50,
  actorId?: string,
  actorRole?: WorkspaceRole,
): Promise<TaskListResponse> {
  if (actorId && actorRole) {
    await getTaskImpl(workspaceId, parentTaskId, actorId, actorRole);
  } else {
    const parentTask = await TaskModel.findOne({
      where: { id: parentTaskId, workspaceId },
    });

    if (!parentTask) {
      throw new Error('NOT_FOUND: Parent task not found in this workspace.');
    }
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);

  const query = TaskListQuerySchema.parse({
    workspaceId,
    parentTaskId,
    page: safePage,
    limit: safeLimit,
  });

  return listTasksImpl(workspaceId, query, actorId, actorRole);
}

// ---------------------------------------------------------------------------
// List task activity / audit timeline
// ---------------------------------------------------------------------------

export async function listTaskActivityImpl(
  actorId: string,
  workspaceId: string,
  taskId: string,
  query: TaskActivityQuery,
): Promise<TaskActivityListResponse> {
  const page = query.page || 1;
  const limit = query.limit || 50;
  const offset = (page - 1) * limit;

  return await sequelize.transaction(async (transaction: Transaction) => {
    // Verify actor is a workspace member
    const membership = await WorkspaceMemberModel.findOne({
      where: { workspaceId, userId: actorId },
      transaction,
    });
    if (!membership) {
      throw new Error('FORBIDDEN: You are not a member of this workspace.');
    }

    const task = await TaskModel.findOne({
      where: { id: taskId, workspaceId },
      transaction,
    });

    if (!task) {
      throw new Error('NOT_FOUND: Task not found in this workspace.');
    }

    let taskIds = [taskId];

    if (!task.parentTaskId && query.aggregateSubtasks !== false) {
      const subtasks = await TaskModel.findAll({
        where: { workspaceId, parentTaskId: taskId },
        attributes: ['id'],
        // Deletion activity belongs to the Feature audit trail even after a
        // direct subtask is soft-deleted.
        paranoid: false,
        transaction,
      });
      taskIds = [taskId, ...subtasks.map((st) => st.id)];
    }

    const { rows, count } = await TaskActivityModel.findAndCountAll({
      where: {
        workspaceId,
        taskId: { [Op.in]: taskIds },
      },
      include: [
        {
          model: TaskModel,
          as: 'task',
          attributes: ['id', 'title', 'parentTaskId', 'deliveryArea'],
          // Keep the deleted subtask context (title, area, hierarchy) on
          // its retained audit event.
          paranoid: false,
        },
        {
          model: UserModel,
          as: 'actor',
          attributes: ['id', 'name', 'email'],
        },
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset,
      transaction,
    });

    const activities = rows.map((row) => {
      const json = row.toJSON() as TaskActivityModel & {
        task?: { title?: string; parentTaskId?: string | null; deliveryArea?: DeliveryArea | null };
        actor?: { name?: string | null; email?: string | null };
      };
      const taskInfo = json.task;
      const actorInfo = json.actor;

      return {
        id: json.id,
        workspaceId: json.workspaceId,
        taskId: json.taskId,
        taskTitle: taskInfo?.title,
        isSubtask: Boolean(taskInfo?.parentTaskId),
        deliveryArea: taskInfo?.deliveryArea || null,
        actorId: json.actorId || null,
        actorName: actorInfo?.name || actorInfo?.email || 'System',
        action: json.action,
        metadataJson: withoutRelationTarget(json.metadataJson),
        createdAt: iso(json.createdAt),
      };
    });

    return {
      activities,
      total: count,
      page,
      limit,
    };
  });
}
