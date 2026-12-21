import { Op, type Transaction } from 'sequelize';

import {
  FeatureReadinessBaselineRequirementModel,
  RequirementModel,
  TaskModel,
  TaskRequirementModel,
  TestCaseModel,
  TestCaseVersionAcceptanceCriterionModel,
  TestCaseVersionModel,
} from '../../../db/models/index.js';
import {
  type QaScopeValidationResult,
  snapshotTestCase,
} from './testManagementFormatters.js';

export async function validateQaDirectScope(params: {
  workspaceId: string;
  actorId: string;
  requirementIds: string[];
  qaSubtaskId?: string;
  transaction?: Transaction;
}): Promise<QaScopeValidationResult> {
  const errors: string[] = [];
  const missingRequirementIds: string[] = [];

  if (params.requirementIds.length === 0) {
    return {
      valid: false,
      errors: ['Minimal satu Requirement harus dipilih.'],
      missingRequirementIds: [],
      featureTaskId: null,
      qaSubtask: null,
    };
  }

  const requirements = await RequirementModel.findAll({
    where: { workspaceId: params.workspaceId, id: params.requirementIds },
    attributes: ['id', 'code', 'title', 'status'],
    transaction: params.transaction,
  });
  const reqById = new Map(requirements.map((r) => [r.id, r]));

  for (const id of params.requirementIds) {
    if (!reqById.has(id)) {
      missingRequirementIds.push(id);
      errors.push(`Requirement dengan ID ${id} tidak ditemukan di workspace ini.`);
    }
  }

  let qaSubtask: TaskModel | null = null;
  let targetFeatureId: string | null = null;

  if (params.qaSubtaskId) {
    qaSubtask = await TaskModel.findOne({
      where: {
        workspaceId: params.workspaceId,
        id: params.qaSubtaskId,
      },
      transaction: params.transaction,
      lock: params.transaction ? params.transaction.LOCK.UPDATE : undefined,
    });

    if (!qaSubtask) {
      errors.push('Subtask QA tidak ditemukan di workspace ini.');
    } else {
      if (qaSubtask.deliveryArea !== 'qa') {
        errors.push('Subtask bukan bertipe area delivery QA.');
      }
      if (qaSubtask.assigneeId !== params.actorId) {
        errors.push('Subtask QA ini tidak ditugaskan kepada Anda.');
      }
      if (qaSubtask.status === 'done' || qaSubtask.status === 'canceled') {
        errors.push('Subtask QA sudah selesai atau dibatalkan.');
      }
      if (!qaSubtask.parentTaskId) {
        errors.push('Subtask QA harus memiliki parent Feature.');
      } else {
        targetFeatureId = qaSubtask.parentTaskId;
      }
    }
  }

  const requirementLinks = await TaskRequirementModel.findAll({
    where: { workspaceId: params.workspaceId, requirementId: params.requirementIds },
    attributes: ['taskId', 'requirementId'],
    transaction: params.transaction,
  });

  const linkedTaskIds = [...new Set(requirementLinks.map((link) => link.taskId))];
  const linkedTasks = linkedTaskIds.length
    ? await TaskModel.findAll({
        where: {
          workspaceId: params.workspaceId,
          id: linkedTaskIds,
        },
        attributes: ['id', 'parentTaskId'],
        transaction: params.transaction,
      })
    : [];

  const taskById = new Map(linkedTasks.map((t) => [t.id, t]));
  const featureIdByReqId = new Map<string, Set<string>>();
  for (const link of requirementLinks) {
    const task = taskById.get(link.taskId);
    if (!task) continue;
    const rootId = task.parentTaskId || task.id;
    let set = featureIdByReqId.get(link.requirementId);
    if (!set) {
      set = new Set();
      featureIdByReqId.set(link.requirementId, set);
    }
    set.add(rootId);
  }

  if (!params.qaSubtaskId) {
    const allRootFeatureIds = new Set(linkedTasks.map((task) => task.parentTaskId || task.id));
    if (allRootFeatureIds.size === 1) {
      targetFeatureId = [...allRootFeatureIds][0];
      qaSubtask = await TaskModel.findOne({
        where: {
          workspaceId: params.workspaceId,
          parentTaskId: targetFeatureId,
          deliveryArea: 'qa',
          assigneeId: params.actorId,
          status: { [Op.notIn]: ['done', 'canceled'] },
        },
        transaction: params.transaction,
        lock: params.transaction ? params.transaction.LOCK.UPDATE : undefined,
      });
      if (!qaSubtask) {
        errors.push(
          'Tidak ditemukan subtask QA aktif yang ditugaskan kepada Anda pada Feature ini.',
        );
      }
    } else if (allRootFeatureIds.size > 1) {
      errors.push('Requirement tertaut ke Feature yang berbeda-beda.');
    } else {
      errors.push('Requirement belum ditautkan ke subtask di Feature ini.');
    }
  }

  for (const reqId of params.requirementIds) {
    const req = reqById.get(reqId);
    const label = req?.code || req?.title || reqId;
    if (targetFeatureId) {
      const features = featureIdByReqId.get(reqId);
      if (!features || !features.has(targetFeatureId)) {
        missingRequirementIds.push(reqId);
        errors.push(`Requirement "${label}" belum ditautkan ke subtask di Feature ini.`);
      }
    }
  }

  const valid = errors.length === 0 && Boolean(qaSubtask) && Boolean(targetFeatureId);
  return {
    valid,
    errors,
    missingRequirementIds: [...new Set(missingRequirementIds)],
    featureTaskId: targetFeatureId,
    qaSubtask,
  };
}

export function findAssignedQaSubtaskForUpdate(
  workspaceId: string,
  featureTaskId: string,
  qaSubtaskId: string,
  actorId: string,
  transaction: Transaction,
): Promise<TaskModel | null> {
  return TaskModel.findOne({
    where: {
      id: qaSubtaskId,
      workspaceId,
      parentTaskId: featureTaskId,
      deliveryArea: 'qa',
      assigneeId: actorId,
    },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
}

/** Ensures every Requirement referenced by a Test Case revision belongs to the cycle readiness baseline. */
export async function assertTestCaseVersionWithinBaseline(params: {
  workspaceId: string;
  baselineId: string;
  testCaseVersion: TestCaseVersionModel;
  errorMessage: string;
  transaction: Transaction;
}): Promise<void> {
  const baselineRequirements = await FeatureReadinessBaselineRequirementModel.findAll({
    where: { workspaceId: params.workspaceId, baselineId: params.baselineId },
    attributes: ['requirementId'],
    transaction: params.transaction,
  });
  const baselineRequirementIds = new Set(
    baselineRequirements.map((requirement) => requirement.requirementId),
  );
  const versionRequirementIds = Array.isArray(params.testCaseVersion.definitionSnapshot.requirementIds)
    ? params.testCaseVersion.definitionSnapshot.requirementIds.filter(
        (value): value is string => typeof value === 'string',
      )
    : [];
  if (
    versionRequirementIds.length === 0 ||
    versionRequirementIds.some((requirementId) => !baselineRequirementIds.has(requirementId))
  ) {
    throw new Error(params.errorMessage);
  }
}

export async function createRevisionWithCopiedMappings(params: {
  workspaceId: string;
  testCase: TestCaseModel;
  requirementIds: string[];
  latestVersion: TestCaseVersionModel;
  lifecycleStatus: 'draft' | 'active';
  actorId: string;
  transaction: Transaction;
}): Promise<TestCaseVersionModel> {
  const isPublished = params.lifecycleStatus === 'active';
  const revision = await TestCaseVersionModel.create(
    {
      workspaceId: params.workspaceId,
      testCaseId: params.testCase.id,
      revision: params.latestVersion.revision + 1,
      lifecycleStatus: params.lifecycleStatus,
      definitionSnapshot: snapshotTestCase(params.testCase, params.requirementIds),
      authoredBy: params.actorId,
      ...(isPublished
        ? { publishedBy: params.actorId, publishedAt: new Date() }
        : { publishedBy: null, publishedAt: null }),
      supersedesVersionId: params.latestVersion.id,
      origin: 'native_revision',
    },
    { transaction: params.transaction },
  );

  const priorMappings = await TestCaseVersionAcceptanceCriterionModel.findAll({
    where: { workspaceId: params.workspaceId, testCaseVersionId: params.latestVersion.id },
    transaction: params.transaction,
  });
  if (priorMappings.length > 0) {
    await TestCaseVersionAcceptanceCriterionModel.bulkCreate(
      priorMappings.map((mapping) => ({
        workspaceId: mapping.workspaceId,
        testCaseVersionId: revision.id,
        acceptanceCriterionId: mapping.acceptanceCriterionId,
        mappingStatus: mapping.mappingStatus,
        exclusionReason: mapping.exclusionReason,
        mappedBy: params.actorId,
      })),
      { transaction: params.transaction },
    );
  }
  return revision;
}
