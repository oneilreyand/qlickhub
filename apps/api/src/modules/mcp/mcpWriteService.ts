import {
  McpAddBugEvidenceLinkInputSchema,
  McpAddCommentInputSchema,
  McpClaimSubtaskInputSchema,
  McpMarkAcceptanceCheckInputSchema,
  McpOpenBlockerInputSchema,
  McpReassignSubtaskInputSchema,
  McpRecordBugResolutionInputSchema,
  McpReleaseSubtaskInputSchema,
  McpResolveBlockerInputSchema,
  McpSubmitReadinessReviewInputSchema,
  McpUpdateSubtaskStatusInputSchema,
  type BugEvidenceLink,
  type BugResolutionEvent,
  type FeatureReadinessReview,
  type SubtaskAcceptanceChecksResponse,
  type Task,
  type TaskBlocker,
  type TaskComment,
} from '@qlick/contracts';
import { TaskModel } from '../../db/models/index.js';
import { bugService } from '../bugs/bugService.js';
import { featureReadinessService } from '../featureReadiness/featureReadinessService.js';
import { openTaskBlocker, resolveTaskBlocker } from '../tasks/internal/taskBlockers.js';
import { taskAcceptanceCheckService } from '../tasks/taskAcceptanceCheckService.js';
import { taskDiscussionService } from '../tasks/taskDiscussionService.js';
import { taskService } from '../tasks/taskService.js';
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
