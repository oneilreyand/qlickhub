import type { WorkspaceRole } from '@qlick/contracts';
import { Op, type Transaction } from 'sequelize';
import { TaskModel, WorkspaceMemberModel } from '../../../db/models/index.js';
import { PLANNER_ROLES } from '../../../policies/shared.js';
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
  transaction?: Transaction,
): Promise<string[]> {
  const [features, subtasks] = await Promise.all([
    TaskModel.findAll({
      where: {
        workspaceId,
        parentTaskId: null,
        [Op.or]: [{ assigneeId: actorId }, { reporterId: actorId }],
      },
      attributes: ['id'],
      transaction,
    }),
    TaskModel.findAll({
      where: { workspaceId, parentTaskId: { [Op.ne]: null }, assigneeId: actorId },
      attributes: ['parentTaskId'],
      transaction,
    }),
  ]);
  return [
    ...new Set([
      ...features.map((feature) => feature.id),
      ...subtasks.map((subtask) => subtask.parentTaskId).filter((id): id is string => Boolean(id)),
    ]),
  ];
}

/**
 * The people a task's content may be delivered to right now: every Planner of the Workspace, plus
 * the active Developer/QA members who may read the task under AUTH-013. It is resolved when the
 * content is sent, so someone who was removed or moved to Support since they connected is left out.
 */
export async function taskReaderUserIds(
  workspaceId: string,
  task: AccessCheckedTask,
): Promise<string[]> {
  const [members, subtasks] = await Promise.all([
    WorkspaceMemberModel.findAll({ where: { workspaceId }, attributes: ['userId', 'role'] }),
    TaskModel.findAll({
      where: {
        workspaceId,
        parentTaskId: task.parentTaskId || task.id,
        assigneeId: { [Op.ne]: null },
      },
      attributes: ['assigneeId'],
    }),
  ]);
  const involved = new Set([
    task.assigneeId,
    task.reporterId,
    ...subtasks.map((subtask) => subtask.assigneeId),
  ]);
  return members
    .filter(
      ({ userId, role }) =>
        (PLANNER_ROLES as readonly string[]).includes(role) ||
        ((role === 'dev' || role === 'qa') && involved.has(userId)),
    )
    .map(({ userId }) => userId);
}
