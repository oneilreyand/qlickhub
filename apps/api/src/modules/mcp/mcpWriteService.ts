import {
  McpAddBugEvidenceLinkInputSchema,
  McpAddCommentInputSchema,
  McpAddTestEvidenceLinkInputSchema,
  McpClaimSubtaskInputSchema,
  McpCreateBugInputSchema,
  McpCreateQaTestCycleInputSchema,
  McpCreateTestCaseInputSchema,
  McpUpdateTestCaseInputSchema,
  McpMarkAcceptanceCheckInputSchema,
  McpOpenBlockerInputSchema,
  McpReassignSubtaskInputSchema,
  McpRecordBugResolutionInputSchema,
  McpRecordBugRetestInputSchema,
  McpRecordTestResultInputSchema,
  McpReleaseSubtaskInputSchema,
  McpReopenBugInputSchema,
  McpResolveBlockerInputSchema,
  McpStartBugRetestRunInputSchema,
  McpStartTestRunInputSchema,
  McpSubmitReadinessReviewInputSchema,
  McpTriageBugInputSchema,
  McpUpdateBugInputSchema,
  McpUpdateSubtaskStatusInputSchema,
  type BugEvidenceLink,
  type BugResolutionEvent,
  type BugRetestAttempt,
  type BugRetestRun,
  type BugWithContext,
  type FeatureReadinessReview,
  type QaTestCycle,
  type SubtaskAcceptanceChecksResponse,
  type Task,
  type TaskBlocker,
  type TaskComment,
  type TestCase,
  type TestResultEvidenceLink,
  type TestRun,
  type TriageBugInput,
} from '@qlick/contracts';
import { TaskModel } from '../../db/models/index.js';
import { bugService } from '../bugs/bugService.js';
import { featureReadinessService } from '../featureReadiness/featureReadinessService.js';
import { openTaskBlocker, resolveTaskBlocker } from '../tasks/internal/taskBlockers.js';
import { taskAcceptanceCheckService } from '../tasks/taskAcceptanceCheckService.js';
import { taskDiscussionService } from '../tasks/taskDiscussionService.js';
import { taskService } from '../tasks/taskService.js';
import { testManagementService } from '../testManagement/testManagementService.js';
import {
  assertTaskReadable,
  assertWorkspaceActive,
  buildMcpAuditMetadata,
  type McpMutationOptions,
} from './mcpGuards.js';
import { parseOrBadRequest } from './mcpValidation.js';

export async function addCommentMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TaskComment> {
  const input = parseOrBadRequest(McpAddCommentInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);
  await assertTaskReadable(input.workspaceId, input.taskId, actorId);

  return taskDiscussionService.createTaskComment(
    actorId,
    input.workspaceId,
    input.taskId,
    {
      workspaceId: input.workspaceId,
      taskId: input.taskId,
      body: input.body,
      parentCommentId: input.parentCommentId ?? null,
      handoffKind: input.handoffKind ?? null,
      mentionedUserIds: input.mentionedUserIds,
    },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function openBlockerMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TaskBlocker> {
  const input = parseOrBadRequest(McpOpenBlockerInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);
  await assertTaskReadable(input.workspaceId, input.taskId, actorId);

  return openTaskBlocker(
    input.workspaceId,
    input.taskId,
    actorId,
    {
      category: input.category,
      description: input.description,
      picUserId: input.picUserId,
    },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function resolveBlockerMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TaskBlocker> {
  const input = parseOrBadRequest(McpResolveBlockerInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);
  const { membership } = await assertTaskReadable(input.workspaceId, input.taskId, actorId);

  return resolveTaskBlocker(
    input.workspaceId,
    input.taskId,
    input.blockerId,
    actorId,
    membership.role,
    { resolutionNote: input.resolutionNote },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function updateSubtaskStatusMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<Task> {
  const input = parseOrBadRequest(McpUpdateSubtaskStatusInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  const task = await TaskModel.findOne({
    where: { id: input.subtaskId, workspaceId: input.workspaceId },
    attributes: ['id', 'parentTaskId'],
  });
  if (!task) {
    throw new Error('NOT_FOUND: Task not found in this workspace.');
  }
  if (!task.parentTaskId) {
    throw new Error('BAD_REQUEST: Only subtasks can be updated with update_subtask_status.');
  }

  return taskService.updateTask(
    actorId,
    input.workspaceId,
    input.subtaskId,
    {
      status: input.status,
      ...(input.reviewNotes !== undefined ? { reviewNotes: input.reviewNotes } : {}),
    },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function claimSubtaskMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<Task> {
  const input = parseOrBadRequest(McpClaimSubtaskInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return taskService.claimTask(
    actorId,
    input.workspaceId,
    input.subtaskId,
    { expectedUpdatedAt: input.expectedUpdatedAt },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function releaseSubtaskMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<Task> {
  const input = parseOrBadRequest(McpReleaseSubtaskInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return taskService.releaseTask(
    actorId,
    input.workspaceId,
    input.subtaskId,
    { expectedUpdatedAt: input.expectedUpdatedAt },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function reassignSubtaskMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<Task> {
  const input = parseOrBadRequest(McpReassignSubtaskInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return taskService.reassignTask(
    actorId,
    input.workspaceId,
    input.subtaskId,
    { assigneeId: input.assigneeId, expectedUpdatedAt: input.expectedUpdatedAt },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function markAcceptanceCheckMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<SubtaskAcceptanceChecksResponse> {
  const input = parseOrBadRequest(McpMarkAcceptanceCheckInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  if (!['owner', 'admin', 'dev'].includes(membership.role)) {
    throw new Error(
      'FORBIDDEN: Only an assigned Developer, Owner, or Admin can mark subtask acceptance checks.',
    );
  }

  return taskAcceptanceCheckService.setChecked(
    actorId,
    input.workspaceId,
    input.subtaskId,
    input.criterionId,
    input.checked,
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function submitReadinessReviewMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<FeatureReadinessReview> {
  const input = parseOrBadRequest(McpSubmitReadinessReviewInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return featureReadinessService.createReview(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function recordBugResolutionMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<BugResolutionEvent> {
  const input = parseOrBadRequest(McpRecordBugResolutionInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return bugService.createResolutionEvent(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function addBugEvidenceLinkMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<BugEvidenceLink> {
  const input = parseOrBadRequest(McpAddBugEvidenceLinkInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return bugService.addBugEvidenceLink(
    actorId,
    input.workspaceId,
    input.bugId,
    {
      workspaceId: input.workspaceId,
      bugId: input.bugId,
      url: input.url,
      label: input.label,
    },
    'triage',
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

// ---------------------------------------------------------------------------
// P8b — QA Test Management & Bug Lifecycle
// ---------------------------------------------------------------------------

export async function createQaTestCycleMcp(
  actorId: string,
  rawInput: unknown,
): Promise<QaTestCycle> {
  const input = parseOrBadRequest(McpCreateQaTestCycleInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return testManagementService.createQaTestCycle(actorId, input);
}

export async function createTestCaseMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TestCase> {
  const input = parseOrBadRequest(McpCreateTestCaseInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return testManagementService.createTestCase(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function updateTestCaseMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TestCase> {
  const input = parseOrBadRequest(McpUpdateTestCaseInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return testManagementService.updateTestCase(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function startTestRunMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TestRun> {
  const input = parseOrBadRequest(McpStartTestRunInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return testManagementService.createTestRun(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function recordTestResultMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TestRun> {
  const input = parseOrBadRequest(McpRecordTestResultInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return testManagementService.recordTestResult(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function addTestEvidenceLinkMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TestResultEvidenceLink> {
  const input = parseOrBadRequest(McpAddTestEvidenceLinkInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return testManagementService.addTestResultEvidenceLink(
    actorId,
    input.workspaceId,
    input.testCaseId,
    input.testRunId,
    {
      url: input.url,
      label: input.label,
      reason: input.reason,
    },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function createBugMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<BugWithContext> {
  const input = parseOrBadRequest(McpCreateBugInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return bugService.createBug(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function triageBugMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<BugWithContext> {
  const input = parseOrBadRequest(McpTriageBugInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  let triagePayload: TriageBugInput;
  if (input.outcome === 'accept') {
    triagePayload = {
      outcome: 'accept',
      severity: input.severity!,
      scope: input.scope!,
      assigneeId: input.assigneeId!,
      ...(input.requirementId !== undefined ? { requirementId: input.requirementId } : {}),
    };
  } else if (input.outcome === 'duplicate') {
    triagePayload = {
      outcome: 'duplicate',
      duplicateOfBugId: input.duplicateOfBugId!,
      ...(input.note !== undefined ? { note: input.note } : {}),
    };
  } else {
    triagePayload = {
      outcome: 'not_a_bug',
      note: input.note!,
    };
  }

  return bugService.triageBug(actorId, input.workspaceId, input.bugId, triagePayload, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function startBugRetestRunMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<BugRetestRun> {
  const input = parseOrBadRequest(McpStartBugRetestRunInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return bugService.createRetestRun(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function recordBugRetestMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<BugRetestAttempt> {
  const input = parseOrBadRequest(McpRecordBugRetestInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return bugService.createRetestAttempt(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function reopenBugMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<BugWithContext> {
  const input = parseOrBadRequest(McpReopenBugInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return bugService.reopenBug(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function updateBugMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<BugWithContext> {
  const input = parseOrBadRequest(McpUpdateBugInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return bugService.updateBug(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}
