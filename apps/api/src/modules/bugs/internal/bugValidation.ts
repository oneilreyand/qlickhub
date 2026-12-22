import type { Transaction } from 'sequelize';
import { ESCAPE_CAUSES_REQUIRING_TEST_CASE, type BugEscapeCause, type BugSource, type CreateBugInput } from '@qlick/contracts';
import {
  ReleaseDecisionCancellationModel,
  ReleaseDecisionModel,
  RequirementModel,
  TaskModel,
  TaskRequirementModel,
  TestCaseModel,
  TestCaseRequirementModel,
  TestResultModel,
  TestRunModel,
  WorkspaceMemberModel,
} from '../../../db/models/index.js';
import { isPlanner } from '../../../policies/shared.js';

/**
 * Returns distinct Requirement IDs linked to a Feature or any of its Subtasks.
 * Shared across creation/triage trace checks and triage option loading.
 */
export async function listFeatureScopedRequirementIds(
  workspaceId: string,
  featureTaskId: string,
  transaction?: Transaction,
): Promise<string[]> {
  const subtasks = await TaskModel.findAll({
    where: { workspaceId, parentTaskId: featureTaskId },
    attributes: ['id'],
    transaction,
  });
  const links = await TaskRequirementModel.findAll({
    where: {
      workspaceId,
      taskId: [featureTaskId, ...subtasks.map((subtask) => subtask.id)],
    },
    attributes: ['requirementId'],
    transaction,
  });
  return [...new Set(links.map((link) => link.requirementId))];
}

/**
 * Returns Workspace member user IDs who carry planner authority (`owner`, `admin`, `po`) for
 * high/critical Bug notifications.
 */
export async function listHighSeverityPlannerUserIds(
  workspaceId: string,
  transaction: Transaction,
): Promise<string[]> {
  const members = await WorkspaceMemberModel.findAll({
    where: { workspaceId },
    attributes: ['userId', 'role'],
    transaction,
  });
  return members.filter((member) => isPlanner(member.role)).map((member) => member.userId);
}

/**
 * PRD §7 (decided at G2): a production Bug may point at an approved, not cancelled release
 * decision on the same Feature. Remapped when the SIMPLE-UI P7a release entity exists.
 */
async function assertReleaseReference(
  input: {
    workspaceId: string;
    featureTaskId: string;
    releaseId?: string | null;
    source: BugSource;
  },
  transaction: Transaction,
): Promise<void> {
  if (input.source !== 'production') {
    throw new Error('BAD_REQUEST: Only production Bugs may reference a release.');
  }
  const release = (await ReleaseDecisionModel.findOne({
    where: { id: input.releaseId!, workspaceId: input.workspaceId },
    include: [{ model: ReleaseDecisionCancellationModel, as: 'cancellation', required: false }],
    transaction,
  })) as
    | (ReleaseDecisionModel & { cancellation?: ReleaseDecisionCancellationModel | null })
    | null;
  if (
    !release ||
    release.featureTaskId !== input.featureTaskId ||
    release.decision !== 'approved' ||
    release.cancellation
  ) {
    throw new Error(
      'BAD_REQUEST: The release must be an approved, not cancelled release decision on the same Feature.',
    );
  }
}

/** The Requirement exists in the Workspace and is linked to the Feature or one of its Subtasks. */
export async function assertRequirementOnFeature(
  workspaceId: string,
  featureTaskId: string,
  requirementId: string,
  transaction: Transaction,
): Promise<void> {
  const requirement = await RequirementModel.findOne({
    where: { id: requirementId, workspaceId },
    transaction,
  });
  if (!requirement) throw new Error('BAD_REQUEST: Requirement not found in this workspace.');
  const scopedIds = await listFeatureScopedRequirementIds(workspaceId, featureTaskId, transaction);
  if (!scopedIds.includes(requirementId)) {
    throw new Error('BAD_REQUEST: The specified Requirement is not scoped to this Feature.');
  }
}

export async function assertDeveloperAssignee(
  workspaceId: string,
  assigneeId: string,
  transaction: Transaction,
): Promise<void> {
  const assigneeMembership = await WorkspaceMemberModel.findOne({
    where: { workspaceId, userId: assigneeId },
    transaction,
  });
  if (!assigneeMembership) {
    throw new Error('NOT_FOUND: Assignee is not a member of this workspace.');
  }
  if (assigneeMembership.role !== 'dev') {
    throw new Error('BAD_REQUEST: Bugs can only be assigned to Developer members.');
  }
}

export async function assertValidBugTrace(
  input: CreateBugInput & { requirementId: string | null; source: BugSource },
  transaction: Transaction,
): Promise<TaskModel> {
  const featureTask = await TaskModel.findOne({
    where: { id: input.featureTaskId, workspaceId: input.workspaceId },
    transaction,
  });
  if (!featureTask) throw new Error('BAD_REQUEST: Feature task not found in this workspace.');
  if (featureTask.parentTaskId) {
    throw new Error('BAD_REQUEST: Bugs must link to the root Feature task, not a subtask.');
  }

  if (input.releaseId) {
    await assertReleaseReference(input, transaction);
  }

  if (!input.requirementId) {
    if (input.testResultId) {
      throw new Error('BAD_REQUEST: A Bug opened from a Test Result needs a Requirement.');
    }
    return featureTask;
  }

  await assertRequirementOnFeature(input.workspaceId, featureTask.id, input.requirementId, transaction);

  if (input.testResultId) {
    const testResult = await TestResultModel.findOne({
      where: { id: input.testResultId, workspaceId: input.workspaceId },
      include: [
        {
          model: TestRunModel,
          as: 'run',
          attributes: ['id', 'testCaseId'],
          required: true,
        },
      ],
      transaction,
    });
    if (!testResult) throw new Error('NOT_FOUND: Test Result not found in this workspace.');
    if (!['failed', 'blocked'].includes(testResult.status)) {
      throw new Error('BAD_REQUEST: Bugs can only be opened from failed or blocked Test Results.');
    }

    const testCaseId = (testResult as TestResultModel & { run: TestRunModel }).run.testCaseId;
    const testCaseReqLink = await TestCaseRequirementModel.findOne({
      where: {
        workspaceId: input.workspaceId,
        testCaseId,
        requirementId: input.requirementId,
      },
      transaction,
    });
    if (!testCaseReqLink) {
      throw new Error(
        'BAD_REQUEST: The originating Test Result does not cover the selected Requirement.',
      );
    }
  }
  return featureTask;
}

/**
 * QA-KPI-DATA KD-P2 (`AC-4.2`): verifies that a follow-up Test Case exists in the Workspace and
 * covers at least one Requirement scoped to the Bug's Feature.
 */
export async function assertFollowUpTestCaseOnFeature(
  workspaceId: string,
  featureTaskId: string,
  testCaseId: string,
  transaction: Transaction,
): Promise<void> {
  const testCase = await TestCaseModel.findOne({
    where: { id: testCaseId, workspaceId },
    attributes: ['id'],
    transaction,
  });
  if (!testCase) {
    throw new Error('BAD_REQUEST: Follow-up Test Case not found in this workspace.');
  }
  const scopedReqIds = await listFeatureScopedRequirementIds(workspaceId, featureTaskId, transaction);
  if (scopedReqIds.length === 0) {
    throw new Error('BAD_REQUEST: Follow-up Test Case must belong to the same Feature.');
  }
  const link = await TestCaseRequirementModel.findOne({
    where: { workspaceId, testCaseId, requirementId: scopedReqIds },
    attributes: ['testCaseId'],
    transaction,
  });
  if (!link) {
    throw new Error('BAD_REQUEST: Follow-up Test Case must belong to the same Feature.');
  }
}

/**
 * QA-KPI-DATA KD-P2 (`AC-4.3`): blocks marking a `production` or `user_ticket` Bug `verified`
 * until escape-cause follow-up data is complete. `rejected` and non-production Bugs pass through.
 */
export function assertProductionBugFollowUpComplete(bug: {
  source: BugSource;
  escapeCause?: BugEscapeCause | null;
  escapeCauseNote?: string | null;
  followUpTestCaseId?: string | null;
}): void {
  if (bug.source !== 'production' && bug.source !== 'user_ticket') {
    return;
  }
  const missing: string[] = [];
  if (!bug.escapeCause) {
    missing.push('escapeCause (penyebab lolos)');
  } else {
    if (
      ESCAPE_CAUSES_REQUIRING_TEST_CASE.includes(bug.escapeCause) &&
      !bug.followUpTestCaseId
    ) {
      missing.push('followUpTestCaseId (Test Case tindak lanjut)');
    }
    if (bug.escapeCause === 'other' && !bug.escapeCauseNote?.trim()) {
      missing.push('escapeCauseNote (catatan penyebab lolos)');
    }
  }
  if (missing.length > 0) {
    throw new Error(
      `CONFLICT: Lengkapi tindak lanjut bug produksi sebelum verifikasi: ${missing.join(', ')}.`,
    );
  }
}
