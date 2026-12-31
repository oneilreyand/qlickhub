import { Op, type Transaction } from 'sequelize';
import { TaskModel, TaskRequirementModel } from '../../../db/models/index.js';

/**
 * AUTH-021 (ADR-063): a QA member works on a Feature when they hold a QA Subtask in it that is not
 * canceled. A finished QA Subtask still counts, because Developer work can come back for review.
 */
export async function holdsQaSubtask(
  workspaceId: string,
  featureTaskIds: string[],
  actorId: string,
  transaction?: Transaction,
): Promise<boolean> {
  if (featureTaskIds.length === 0) return false;
  const count = await TaskModel.count({
    where: {
      workspaceId,
      parentTaskId: { [Op.in]: featureTaskIds },
      deliveryArea: 'qa',
      assigneeId: actorId,
      status: { [Op.ne]: 'canceled' },
    },
    transaction,
  });
  return count > 0;
}

/** Features whose own list, or one of whose Subtasks, uses any of these Requirements. */
async function featureIdsOfRequirements(
  workspaceId: string,
  requirementIds: string[],
  transaction?: Transaction,
): Promise<string[]> {
  if (requirementIds.length === 0) return [];
  const links = await TaskRequirementModel.findAll({
    where: { workspaceId, requirementId: { [Op.in]: requirementIds } },
    attributes: ['taskId'],
    transaction,
  });
  if (links.length === 0) return [];
  const tasks = await TaskModel.findAll({
    where: { workspaceId, id: { [Op.in]: [...new Set(links.map((link) => link.taskId))] } },
    attributes: ['id', 'parentTaskId'],
    transaction,
  });
  return [...new Set(tasks.map((task) => task.parentTaskId || task.id))];
}

/**
 * AUTH-021: a draft Test Case is changed by the QA of a Feature that uses its Requirements. A draft
 * no Feature uses yet belongs to its author.
 */
export async function assertQaOwnsDraft(
  workspaceId: string,
  draft: { createdBy: string; requirementIds: string[] },
  actorId: string,
  transaction?: Transaction,
): Promise<void> {
  const featureIds = await featureIdsOfRequirements(workspaceId, draft.requirementIds, transaction);
  const allowed =
    featureIds.length === 0
      ? draft.createdBy === actorId
      : await holdsQaSubtask(workspaceId, featureIds, actorId, transaction);
  if (!allowed) {
    throw new Error(
      'FORBIDDEN: Hanya QA yang memegang Subtask QA di Feature ini yang dapat mengubah draf Test Case-nya.',
    );
  }
}
