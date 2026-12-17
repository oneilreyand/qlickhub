import type { WorkspaceRole } from '@qlick/contracts';
import { Op } from 'sequelize';
import { TaskModel } from '../../../db/models/index.js';
import { assertCanAccessTask } from '../../../policies/taskPolicy.js';

type AccessCheckedTask = {
  id: string;
  parentTaskId?: string | null;
  assigneeId?: string | null;
  reporterId: string;
};

/**
 * Task-level read access (AUTH-013, ADR-043).
 *
 * Planners read every task in the Workspace. A Developer or QA member reads a task only when it
 * is assigned to them, they reported it, or they hold a Subtask under the same Feature. Every
 * task-scoped read must use this single rule instead of re-deriving it.
 */
export async function assertTaskAccessForActor(
  workspaceId: string,
  task: AccessCheckedTask,
  actorId: string,
  actorRole: WorkspaceRole,
): Promise<void> {
  if (actorRole !== 'dev' && actorRole !== 'qa') return;

  const assignedSubtasks = await TaskModel.count({
    where: {
      workspaceId,
      parentTaskId: task.parentTaskId || task.id,
      assigneeId: actorId,
    },
  });

  assertCanAccessTask(actorRole, actorId, task, assignedSubtasks > 0);
}

/**
 * Loads a task inside the given Workspace or throws a canonical `NOT_FOUND` error.
 */
export async function requireTask(workspaceId: string, taskId: string): Promise<TaskModel> {
  const task = await TaskModel.findOne({ where: { id: taskId, workspaceId } });
  if (!task) throw new Error('NOT_FOUND: Task not found in this workspace.');
  return task;
}

/**
 * Feature ids a Developer or QA member may read under AUTH-013 in one Workspace: Features
 * assigned to or reported by them, and Features holding a Subtask assigned to them. Used to
 * filter lists in one query instead of checking each row (BUG-SOURCES BI-P3).
 */
export async function readableFeatureIdsForActor(
  workspaceId: string,
  actorId: string,
): Promise<string[]> {
  const [features, subtasks] = await Promise.all([
    TaskModel.findAll({
      where: {
        workspaceId,
        parentTaskId: null,
        [Op.or]: [{ assigneeId: actorId }, { reporterId: actorId }],
      },
      attributes: ['id'],
    }),
    TaskModel.findAll({
      where: { workspaceId, parentTaskId: { [Op.ne]: null }, assigneeId: actorId },
      attributes: ['parentTaskId'],
    }),
  ]);
  return [
    ...new Set([
      ...features.map((feature) => feature.id),
      ...subtasks.map((subtask) => subtask.parentTaskId).filter((id): id is string => Boolean(id)),
    ]),
  ];
}
