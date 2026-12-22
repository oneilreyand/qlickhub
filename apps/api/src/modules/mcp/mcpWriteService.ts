import {
  McpAddBugEvidenceLinkInputSchema,
  McpAddCommentInputSchema,
  McpAddMyTimeOffInputSchema,
  McpAddQaDocumentVersionInputSchema,
  McpAddTaskLinkInputSchema,
  McpAddTestEvidenceLinkInputSchema,
  McpAddTicketNoteInputSchema,
  McpAnswerSpecQuestionInputSchema,
  McpApplyFeatureSpecInputSchema,
  McpArchiveFolderInputSchema,
  McpBulkCorrectTaskRequirementsInputSchema,
  McpClaimSubtaskInputSchema,
  McpClarifyReadinessFindingInputSchema,
  McpCompleteQaReviewInputSchema,
  McpCompleteTaskInputSchema,
  McpConvertTicketToBugInputSchema,
  McpCreateAcceptanceCriterionInputSchema,
  McpCreateBugInputSchema,
  McpCreateFeatureSpecInputSchema,
  McpCreateFolderInputSchema,
  McpCreateQaDocumentInputSchema,
  McpCreateQaTestCycleInputSchema,
  McpCreateReadinessFindingInputSchema,
  McpCreateRequirementInputSchema,
  McpCreateRequirementTestCaseInputSchema,
  McpCreateSubtaskInputSchema,
  McpCreateTaskInputSchema,
  McpCreateTaskRelationInputSchema,
  McpCreateTestCaseInputSchema,
  McpCreateTicketInputSchema,
  McpLinkTicketBugInputSchema,
  McpMarkAcceptanceCheckInputSchema,
  McpMarkAllNotificationsReadInputSchema,
  McpMarkNotificationReadInputSchema,
  McpMarkPrdMilestoneInputSchema,
  McpMoveFolderInputSchema,
  McpMoveTaskInputSchema,
  McpOpenBlockerInputSchema,
  McpReassignSubtaskInputSchema,
  McpRecordBugResolutionInputSchema,
  McpRecordBugRetestInputSchema,
  McpRecordTestResultInputSchema,
  McpReleaseSubtaskInputSchema,
  McpRemindPoInputSchema,
  McpReopenBugInputSchema,
  McpResolveBlockerInputSchema,
  McpResolveReadinessFindingInputSchema,
  McpStartBugRetestRunInputSchema,
  McpStartTestRunInputSchema,
  McpSubmitReadinessReviewInputSchema,
  McpTriageBugInputSchema,
  McpTriageReadinessFindingInputSchema,
  McpUpdateAcceptanceCriterionInputSchema,
  McpUpdateBugInputSchema,
  McpUpdateBugKpiFieldsInputSchema,
  McpUpdateCommentInputSchema,
  McpUpdateFeatureSpecSectionInputSchema,
  McpUpdateFolderInputSchema,
  McpUpdateMyCapacityInputSchema,
  McpUpdateProductBriefInputSchema,
  McpUpdateRequirementInputSchema,
  McpUpdateRequirementTestCaseInputSchema,
  McpUpdateSubtaskStatusInputSchema,
  McpUpdateTaskInputSchema,
  McpUpdateTaskLinkInputSchema,
  McpUpdateTestCaseInputSchema,
  McpUpdateTestCaseVersionAcInputSchema,
  McpUpdateTicketStatusInputSchema,
  type AcceptanceCriterion,
  type ApplyFeatureSpecResponse,
  type BugEvidenceLink,
  type BugResolutionEvent,
  type BugRetestAttempt,
  type BugRetestRun,
  type BugWithContext,
  type FeatureReadinessReview,
  type FeaturePrdQaMilestoneResponse,
  type FeatureSpec,
  type FeatureSpecQuestion,
  type Folder,
  type InAppNotification,
  type McpBulkCorrectTaskRequirementsResult,
  type McpCompleteQaReviewResult,
  type McpMarkAllNotificationsReadResult,
  type McpQaDocumentMutationResult,
  type McpUpdateTestCaseVersionAcResult,
  type ProductBrief,
  type QaTestCycle,
  type RemindPoResponse,
  type Requirement,
  type RequirementFinding,
  type RequirementTestCase,
  type SubtaskAcceptanceChecksResponse,
  type Task,
  type TaskBlocker,
  type TaskComment,
  type TaskLink,
  type TaskRelation,
  type TestCase,
  type TestResultEvidenceLink,
  type TestRun,
  type TicketDetail,
  type TriageBugInput,
  type UserCapacity,
  type UserTimeOff,
  type WorkspaceRole,
} from '@qlick/contracts';
import { TaskModel } from '../../db/models/index.js';
import { assertCanCreateQaDocument, assertCanManageProductBrief } from '../../policies/qaDocumentPolicy.js';
import { assertCanManageTaskLinks } from '../../policies/taskLinkPolicy.js';
import { isPlanner } from '../../policies/shared.js';
import { bugService } from '../bugs/bugService.js';
import { addTimeOff, updatePersonalCapacity } from '../capacity/internal/personalCapacity.js';
import { featureReadinessService } from '../featureReadiness/featureReadinessService.js';
import { requirementFindingService } from '../featureReadiness/requirementFindingService.js';
import { featureSpecAiService } from '../featureSpecs/featureSpecAiService.js';
import { featureSpecService } from '../featureSpecs/featureSpecService.js';
import { prdQaService } from '../featureSpecs/prdQaService.js';
import { folderService } from '../folders/folderService.js';
import { notificationService } from '../notifications/notificationService.js';
import { qaDocumentService } from '../qaDocuments/qaDocumentService.js';
import { requirementService } from '../requirements/requirementService.js';
import { openTaskBlocker, resolveTaskBlocker } from '../tasks/internal/taskBlockers.js';
import { createTaskRelation } from '../tasks/internal/taskRelations.js';
import { taskAcceptanceCheckService } from '../tasks/taskAcceptanceCheckService.js';
import { taskDiscussionService } from '../tasks/taskDiscussionService.js';
import { taskLinkService } from '../tasks/taskLinkService.js';
import { taskService } from '../tasks/taskService.js';
import { testManagementService } from '../testManagement/testManagementService.js';
import { ticketService } from '../tickets/ticketService.js';
import { traceabilityService } from '../traceability/traceabilityService.js';
import {
  assertHasNonSupportActiveMembership,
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

export async function createTaskMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<Task> {
  const input = parseOrBadRequest(McpCreateTaskInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  if (!['owner', 'admin', 'po', 'qa'].includes(membership.role)) {
    throw new Error('FORBIDDEN: Only Owner, Admin, Product Owner, or QA may create Features.');
  }

  return taskService.createTask(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function createSubtaskMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<Task> {
  const input = parseOrBadRequest(McpCreateSubtaskInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  if (!isPlanner(membership.role)) {
    throw new Error('FORBIDDEN: Only Workspace Planner roles may create Subtasks.');
  }

  return taskService.createTask(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function updateTaskMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<Task> {
  const input = parseOrBadRequest(McpUpdateTaskInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);
  const { workspaceId, taskId, ...fields } = input;

  return taskService.updateTask(actorId, workspaceId, taskId, fields, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function moveTaskMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<Task> {
  const input = parseOrBadRequest(McpMoveTaskInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  if (!isPlanner(membership.role)) {
    throw new Error('FORBIDDEN: Only Workspace Planner roles may move tasks between folders.');
  }

  return taskService.moveTask(
    actorId,
    input.workspaceId,
    input.taskId,
    { targetFolderId: input.targetFolderId, position: input.position },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function completeTaskMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<Task> {
  const input = parseOrBadRequest(McpCompleteTaskInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return taskService.completeTask(
    actorId,
    input.workspaceId,
    input.taskId,
    { status: input.status, reviewNotes: input.reviewNotes },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function completeQaReviewMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<McpCompleteQaReviewResult> {
  const input = parseOrBadRequest(McpCompleteQaReviewInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  if (membership.role !== 'qa') {
    throw new Error('FORBIDDEN: Only a QA member may complete a QA review.');
  }

  return taskService.completeQaReview(
    actorId,
    input.workspaceId,
    input.taskId,
    input.approveSubtaskIds,
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function updateCommentMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TaskComment> {
  const input = parseOrBadRequest(McpUpdateCommentInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);
  await assertTaskReadable(input.workspaceId, input.taskId, actorId);

  return taskDiscussionService.updateTaskComment(
    actorId,
    input.workspaceId,
    input.taskId,
    input.commentId,
    { body: input.body },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function createTaskRelationMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TaskRelation> {
  const input = parseOrBadRequest(McpCreateTaskRelationInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  if (!isPlanner(membership.role)) {
    throw new Error('FORBIDDEN: Only Workspace Planner roles may create task relations.');
  }

  return createTaskRelation(
    input.workspaceId,
    input.taskId,
    actorId,
    { targetTaskId: input.targetTaskId, type: input.type },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function addTaskLinkMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TaskLink> {
  const input = parseOrBadRequest(McpAddTaskLinkInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  assertCanManageTaskLinks(membership.role);

  return taskLinkService.createTaskLink(
    input.workspaceId,
    input.taskId,
    {
      title: input.title,
      url: input.url,
      linkType: input.linkType,
      sortOrder: input.sortOrder,
    },
    actorId,
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function updateTaskLinkMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TaskLink> {
  const input = parseOrBadRequest(McpUpdateTaskLinkInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  assertCanManageTaskLinks(membership.role);

  return taskLinkService.updateTaskLink(
    input.workspaceId,
    input.taskId,
    input.linkId,
    {
      title: input.title,
      url: input.url,
      linkType: input.linkType,
      sortOrder: input.sortOrder,
    },
    { actorId, auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function createReadinessFindingMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<RequirementFinding> {
  const input = parseOrBadRequest(McpCreateReadinessFindingInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);
  await assertTaskReadable(input.workspaceId, input.featureTaskId, actorId);

  return requirementFindingService.createFinding(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function clarifyReadinessFindingMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<RequirementFinding> {
  const input = parseOrBadRequest(McpClarifyReadinessFindingInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);
  await assertTaskReadable(input.workspaceId, input.featureTaskId, actorId);

  return requirementFindingService.addClarification(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function triageReadinessFindingMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<RequirementFinding> {
  const input = parseOrBadRequest(McpTriageReadinessFindingInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);
  await assertTaskReadable(input.workspaceId, input.featureTaskId, actorId);

  return requirementFindingService.addTriagePosition(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function resolveReadinessFindingMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<RequirementFinding> {
  const input = parseOrBadRequest(McpResolveReadinessFindingInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  if (!isPlanner(membership.role)) {
    throw new Error(
      'FORBIDDEN: Only Workspace Planner roles may resolve or reopen Requirement readiness findings.',
    );
  }

  return requirementFindingService.changeStatus(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function remindPoMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<RemindPoResponse> {
  const input = parseOrBadRequest(McpRemindPoInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  if (!['owner', 'admin', 'po', 'qa'].includes(membership.role)) {
    throw new Error('FORBIDDEN: Only Owner, Admin, Product Owner, or QA may remind PO.');
  }

  return testManagementService.remindPo(input.workspaceId, input.featureTaskId, actorId, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function createFolderMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<Folder> {
  const input = parseOrBadRequest(McpCreateFolderInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  if (!isPlanner(membership.role)) {
    throw new Error('FORBIDDEN: Only Workspace Planner roles may create Work Folders.');
  }

  return folderService.createFolder(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function updateFolderMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<Folder> {
  const input = parseOrBadRequest(McpUpdateFolderInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  if (!isPlanner(membership.role)) {
    throw new Error('FORBIDDEN: Only Workspace Planner roles may update Work Folders.');
  }

  return folderService.updateFolder(
    input.workspaceId,
    input.folderId,
    { name: input.name, position: input.position },
    { actorId, auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function moveFolderMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<Folder> {
  const input = parseOrBadRequest(McpMoveFolderInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  if (!isPlanner(membership.role)) {
    throw new Error('FORBIDDEN: Only Workspace Planner roles may move Work Folders.');
  }

  return folderService.moveFolder(
    input.workspaceId,
    input.folderId,
    { parentFolderId: input.parentFolderId, position: input.position },
    { actorId, auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function archiveFolderMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<Folder> {
  const input = parseOrBadRequest(McpArchiveFolderInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  if (!isPlanner(membership.role)) {
    throw new Error('FORBIDDEN: Only Workspace Planner roles may archive Work Folders.');
  }

  return folderService.archiveFolder(input.workspaceId, input.folderId, input.archive, actorId, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function createFeatureSpecMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<FeatureSpec> {
  const input = parseOrBadRequest(McpCreateFeatureSpecInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return featureSpecService.create(
    actorId,
    input,
    { type: 'agent', id: actorId, via: 'mcp' },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function updateFeatureSpecSectionMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<FeatureSpec> {
  const input = parseOrBadRequest(McpUpdateFeatureSpecSectionInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return featureSpecService.saveSection(
    actorId,
    input,
    { type: 'agent', id: actorId, via: 'mcp' },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function answerSpecQuestionMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<FeatureSpecQuestion> {
  const input = parseOrBadRequest(McpAnswerSpecQuestionInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return featureSpecAiService.answerQuestion(actorId, input, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function applyFeatureSpecMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<ApplyFeatureSpecResponse> {
  const input = parseOrBadRequest(McpApplyFeatureSpecInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return featureSpecService.apply(
    actorId,
    input,
    { type: 'agent', id: actorId, via: 'mcp' },
    { clientId: options?.clientId, auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function createRequirementMcp(
  actorId: string,
  rawInput: unknown,
): Promise<Requirement> {
  const input = parseOrBadRequest(McpCreateRequirementInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return requirementService.createRequirement(input.workspaceId, actorId, {
    code: input.code,
    title: input.title,
    description: input.description,
    url: input.url,
  });
}

export async function updateRequirementMcp(
  actorId: string,
  rawInput: unknown,
): Promise<Requirement> {
  const input = parseOrBadRequest(McpUpdateRequirementInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return requirementService.updateRequirement(input.workspaceId, input.requirementId, actorId, {
    code: input.code,
    title: input.title,
    description: input.description,
    url: input.url,
    status: input.status,
  });
}

export async function createAcceptanceCriterionMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<AcceptanceCriterion> {
  const input = parseOrBadRequest(McpCreateAcceptanceCriterionInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return requirementService.createAcceptanceCriterion(
    input.workspaceId,
    input.requirementId,
    actorId,
    { text: input.text, sequence: input.sequence },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function updateAcceptanceCriterionMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<AcceptanceCriterion> {
  const input = parseOrBadRequest(McpUpdateAcceptanceCriterionInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  return requirementService.updateAcceptanceCriterion(
    input.workspaceId,
    input.requirementId,
    input.criterionId,
    actorId,
    { text: input.text, sequence: input.sequence, status: input.status },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function bulkCorrectTaskRequirementsMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<McpBulkCorrectTaskRequirementsResult> {
  const input = parseOrBadRequest(McpBulkCorrectTaskRequirementsInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);

  const result = await requirementService.bulkCorrectTaskRequirements(
    input.workspaceId,
    input.taskId,
    actorId,
    {
      workspaceId: input.workspaceId,
      requirementIds: input.requirementIds,
      action: input.action,
    },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
  return {
    action: input.action,
    affectedCount: result.affectedCount,
  };
}

export async function updateProductBriefMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<ProductBrief> {
  const input = parseOrBadRequest(McpUpdateProductBriefInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  assertCanManageProductBrief(membership.role);

  return qaDocumentService.upsertProductBrief(
    input.workspaceId,
    input.taskId,
    actorId,
    {
      title: input.title,
      contentMarkdown: input.contentMarkdown,
      inScope: input.inScope,
      outScope: input.outScope,
      acceptanceCriteria: input.acceptanceCriteria,
      ownerId: input.ownerId,
      status: input.status,
      changelog: input.changelog,
    },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function createQaDocumentMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpQaDocumentMutationResult> {
  const input = parseOrBadRequest(McpCreateQaDocumentInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  assertCanCreateQaDocument(membership.role);

  return qaDocumentService.createDocument(input.workspaceId, actorId, {
    folderId: input.folderId,
    title: input.title,
    docType: input.docType,
    ownerId: input.ownerId,
    status: input.status,
    contentMarkdown: input.contentMarkdown,
    inScope: input.inScope,
    outScope: input.outScope,
    acceptanceCriteria: input.acceptanceCriteria,
    changelog: input.changelog,
  });
}

export async function addQaDocumentVersionMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpQaDocumentMutationResult> {
  const input = parseOrBadRequest(McpAddQaDocumentVersionInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  assertCanCreateQaDocument(membership.role);

  return qaDocumentService.createDocumentVersion(input.workspaceId, input.documentId, actorId, {
    title: input.title,
    contentMarkdown: input.contentMarkdown,
    inScope: input.inScope,
    outScope: input.outScope,
    acceptanceCriteria: input.acceptanceCriteria,
    changelog: input.changelog,
  });
}

export async function createRequirementTestCaseMcp(
  actorId: string,
  rawInput: unknown,
): Promise<RequirementTestCase> {
  const input = parseOrBadRequest(McpCreateRequirementTestCaseInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  if (!isPlanner(membership.role) && membership.role !== 'qa') {
    throw new Error(
      'FORBIDDEN: Only Workspace Planner or QA roles may create Requirement Test Cases.',
    );
  }

  return traceabilityService.createRequirementTestCase(input.workspaceId, actorId, input);
}

export async function updateRequirementTestCaseMcp(
  actorId: string,
  rawInput: unknown,
): Promise<RequirementTestCase> {
  const input = parseOrBadRequest(McpUpdateRequirementTestCaseInputSchema, rawInput);
  const { membership } = await assertWorkspaceActive(input.workspaceId, actorId);
  if (!isPlanner(membership.role) && membership.role !== 'qa') {
    throw new Error(
      'FORBIDDEN: Only Workspace Planner or QA roles may update Requirement Test Case status.',
    );
  }

  return traceabilityService.updateTestCaseStatus(
    input.workspaceId,
    input.testCaseId,
    actorId,
    input.status,
    input.executionDetails,
  );
}

export async function updateTestCaseVersionAcMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<McpUpdateTestCaseVersionAcResult> {
  const input = parseOrBadRequest(McpUpdateTestCaseVersionAcInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId);
  const acceptanceCriterionMappings =
    await testManagementService.replaceTestCaseVersionAcceptanceCriteria(actorId, input, {
      auditMetadata: buildMcpAuditMetadata(options),
    });
  return { acceptanceCriterionMappings };
}

export async function updateMyCapacityMcp(
  actorId: string,
  rawInput: unknown,
): Promise<UserCapacity> {
  const input = parseOrBadRequest(McpUpdateMyCapacityInputSchema, rawInput);
  await assertHasNonSupportActiveMembership(actorId);
  return updatePersonalCapacity(actorId, actorId, input);
}

export async function addMyTimeOffMcp(
  actorId: string,
  rawInput: unknown,
): Promise<UserTimeOff> {
  const input = parseOrBadRequest(McpAddMyTimeOffInputSchema, rawInput);
  await assertHasNonSupportActiveMembership(actorId);
  return addTimeOff(actorId, actorId, input);
}

export async function markNotificationReadMcp(
  actorId: string,
  rawInput: unknown,
): Promise<InAppNotification> {
  const input = parseOrBadRequest(McpMarkNotificationReadInputSchema, rawInput);
  await assertHasNonSupportActiveMembership(actorId);
  return notificationService.markAsRead(actorId, input.notificationId);
}

export async function markAllNotificationsReadMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpMarkAllNotificationsReadResult> {
  const input = parseOrBadRequest(McpMarkAllNotificationsReadInputSchema, rawInput);
  await assertHasNonSupportActiveMembership(actorId);
  if (input.workspaceId) {
    await assertWorkspaceActive(input.workspaceId, actorId);
  }
  return notificationService.markAllAsRead(actorId, input.workspaceId);
}

const TICKET_WRITE_ROLES: readonly WorkspaceRole[] = ['owner', 'admin', 'qa', 'support'];
const TICKET_BUG_LINK_ROLES: readonly WorkspaceRole[] = ['owner', 'admin', 'qa'];

export async function createTicketMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TicketDetail> {
  const input = parseOrBadRequest(McpCreateTicketInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId, {
    allowSupport: true,
    allowedRoles: TICKET_WRITE_ROLES,
  });
  return ticketService.createTicket(
    actorId,
    input.workspaceId,
    {
      title: input.title,
      description: input.description,
      severity: input.severity,
      channel: input.channel,
      receivedAt: input.reportedAt ?? new Date().toISOString(),
      reporterName: input.reporterName,
      customerRef: input.customerRef,
    },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function updateTicketStatusMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TicketDetail> {
  const input = parseOrBadRequest(McpUpdateTicketStatusInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId, {
    allowSupport: true,
    allowedRoles: TICKET_WRITE_ROLES,
  });
  return ticketService.changeStatus(
    actorId,
    input.workspaceId,
    input.number,
    {
      status: input.status,
      closeReason: input.closeReason,
    },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function convertTicketToBugMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TicketDetail> {
  const input = parseOrBadRequest(McpConvertTicketToBugInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId, {
    allowedRoles: TICKET_BUG_LINK_ROLES,
  });
  return ticketService.toBug(
    actorId,
    input.workspaceId,
    input.number,
    {
      featureTaskId: input.featureTaskId,
      useProductionFixes: input.useProductionFixes,
      requirementId: input.requirementId,
      severity: input.severity,
      scope: input.scope,
      assigneeId: input.assigneeId,
      title: input.title,
      reproductionDetails: input.reproductionDetails,
    },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function linkTicketBugMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TicketDetail> {
  const input = parseOrBadRequest(McpLinkTicketBugInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId, {
    allowedRoles: TICKET_BUG_LINK_ROLES,
  });
  return ticketService.linkBug(
    actorId,
    input.workspaceId,
    input.number,
    { bugId: input.bugId },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function addTicketNoteMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<TicketDetail> {
  const input = parseOrBadRequest(McpAddTicketNoteInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId, {
    allowSupport: true,
    allowedRoles: TICKET_WRITE_ROLES,
  });
  return ticketService.addNote(
    actorId,
    input.workspaceId,
    input.number,
    { kind: input.kind, body: input.body },
    { auditMetadata: buildMcpAuditMetadata(options) },
  );
}

export async function updateBugKpiFieldsMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<BugWithContext> {
  const input = parseOrBadRequest(McpUpdateBugKpiFieldsInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId, {
    allowedRoles: ['owner', 'admin', 'qa'],
  });
  const auditMetadata = buildMcpAuditMetadata(options);
  let latest: BugWithContext | undefined;

  if (input.scope !== undefined || input.severity !== undefined) {
    latest = await bugService.updateBug(
      actorId,
      {
        workspaceId: input.workspaceId,
        bugId: input.bugId,
        ...(input.scope !== undefined ? { scope: input.scope } : {}),
        ...(input.severity !== undefined ? { severity: input.severity } : {}),
      },
      { auditMetadata },
    );
  }
  if (input.escapeCause !== undefined) {
    latest = await bugService.updateProductionFollowUp(
      actorId,
      input.workspaceId,
      input.bugId,
      {
        escapeCause: input.escapeCause,
        escapeCauseNote: input.escapeCauseNote,
        followUpTestCaseId: input.followUpTestCaseId,
        affectedUserCount: input.affectedUserCount,
      },
      { auditMetadata },
    );
  }
  return latest!;
}

export async function markPrdReceivedMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<FeaturePrdQaMilestoneResponse> {
  const input = parseOrBadRequest(McpMarkPrdMilestoneInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId, {
    allowedRoles: ['qa'],
  });
  return prdQaService.markReceived(input.workspaceId, input.featureTaskId, actorId, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}

export async function markPrdReviewedMcp(
  actorId: string,
  rawInput: unknown,
  options?: McpMutationOptions,
): Promise<FeaturePrdQaMilestoneResponse> {
  const input = parseOrBadRequest(McpMarkPrdMilestoneInputSchema, rawInput);
  await assertWorkspaceActive(input.workspaceId, actorId, {
    allowedRoles: ['qa'],
  });
  return prdQaService.markReviewed(input.workspaceId, input.featureTaskId, actorId, {
    auditMetadata: buildMcpAuditMetadata(options),
  });
}
