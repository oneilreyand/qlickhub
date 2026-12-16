import { z } from 'zod';
import { TaskBlockerCategorySchema, TaskBlockerSchema } from './blocker.js';
import { BugEvidenceLinkSchema, BugResolutionEventSchema } from './bug.js';
import { TaskCommentHandoffKindSchema, TaskCommentSchema } from './comment.js';
import {
  FeatureReadinessConcernSeveritySchema,
  FeatureReadinessRecommendationSchema,
  FeatureReadinessReviewSchema,
} from './featureReadiness.js';
import type { McpRoleCapabilities } from './mcpRead.js';
import { SubtaskAcceptanceChecksResponseSchema, TaskSchema, TaskStatusSchema } from './task.js';
import { CreateEvidenceLinkInputSchema, HttpsUrlSchema } from './testManagement.js';

/**
 * QLICKHUB-PRODUCT-MCP P8a (`AC-8.1`, `AC-8.3`, `ADR-038`, `ADR-048`, `ADR-052`):
 * Canonical input/output schemas and K4 role visibility mapping for v3 Shared, Planner assignment,
 * and Developer write tools. All write tools require explicit user confirmation in the MCP client
 * prior to invocation and are recorded with `actorType: 'agent'` and `via: 'mcp'`.
 */

// ---------------------------------------------------------------------------
// Shared (all active non-support roles)
// ---------------------------------------------------------------------------

export const McpAddCommentInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    taskId: z.string().uuid('taskId must be a valid UUID.'),
    body: z.string().trim().min(1, 'Comment body is required.').max(5000),
    parentCommentId: z.string().uuid('parentCommentId must be a valid UUID.').nullable().optional(),
    handoffKind: TaskCommentHandoffKindSchema.nullable().optional(),
    mentionedUserIds: z
      .array(z.string().uuid('Each mentionedUserIds entry must be a valid UUID.'))
      .max(50)
      .optional()
      .default([]),
  })
  .strict();
export type McpAddCommentInput = z.infer<typeof McpAddCommentInputSchema>;
export const McpAddCommentResultSchema = TaskCommentSchema;

export const McpOpenBlockerInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    taskId: z.string().uuid('taskId must be a valid UUID.'),
    category: TaskBlockerCategorySchema,
    description: z.string().trim().min(3, 'Jelaskan hambatannya (minimal 3 karakter)').max(1000),
    picUserId: z.string().uuid('picUserId must be a valid UUID.'),
  })
  .strict();
export type McpOpenBlockerInput = z.infer<typeof McpOpenBlockerInputSchema>;
export const McpOpenBlockerResultSchema = TaskBlockerSchema;

export const McpResolveBlockerInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    taskId: z.string().uuid('taskId must be a valid UUID.'),
    blockerId: z.string().uuid('blockerId must be a valid UUID.'),
    resolutionNote: z.string().trim().max(1000).optional(),
  })
  .strict();
export type McpResolveBlockerInput = z.infer<typeof McpResolveBlockerInputSchema>;
export const McpResolveBlockerResultSchema = TaskBlockerSchema;

export const McpUpdateSubtaskStatusInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    subtaskId: z.string().uuid('subtaskId must be a valid UUID.'),
    status: TaskStatusSchema,
    reviewNotes: z.string().trim().max(5000).nullable().optional(),
  })
  .strict();
export type McpUpdateSubtaskStatusInput = z.infer<typeof McpUpdateSubtaskStatusInputSchema>;
export const McpUpdateSubtaskStatusResultSchema = TaskSchema;

// ---------------------------------------------------------------------------
// Planner (owner / admin / po)
// ---------------------------------------------------------------------------

export const McpReleaseSubtaskInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    subtaskId: z.string().uuid('subtaskId must be a valid UUID.'),
    expectedUpdatedAt: z.string().datetime('expectedUpdatedAt must be an ISO timestamp.'),
  })
  .strict();
export type McpReleaseSubtaskInput = z.infer<typeof McpReleaseSubtaskInputSchema>;
export const McpReleaseSubtaskResultSchema = TaskSchema;

export const McpReassignSubtaskInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    subtaskId: z.string().uuid('subtaskId must be a valid UUID.'),
    assigneeId: z.string().uuid('assigneeId must be a valid UUID.'),
    expectedUpdatedAt: z.string().datetime('expectedUpdatedAt must be an ISO timestamp.'),
  })
  .strict();
export type McpReassignSubtaskInput = z.infer<typeof McpReassignSubtaskInputSchema>;
export const McpReassignSubtaskResultSchema = TaskSchema;

// ---------------------------------------------------------------------------
// Developer & QA Subtask Claim / Readiness / AC Check
// ---------------------------------------------------------------------------

export const McpClaimSubtaskInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    subtaskId: z.string().uuid('subtaskId must be a valid UUID.'),
    expectedUpdatedAt: z.string().datetime('expectedUpdatedAt must be an ISO timestamp.'),
  })
  .strict();
export type McpClaimSubtaskInput = z.infer<typeof McpClaimSubtaskInputSchema>;
export const McpClaimSubtaskResultSchema = TaskSchema;

export const McpMarkAcceptanceCheckInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    subtaskId: z.string().uuid('subtaskId must be a valid UUID.'),
    criterionId: z.string().uuid('criterionId must be a valid UUID.'),
    checked: z.boolean(),
  })
  .strict();
export type McpMarkAcceptanceCheckInput = z.infer<typeof McpMarkAcceptanceCheckInputSchema>;
export const McpMarkAcceptanceCheckResultSchema = SubtaskAcceptanceChecksResponseSchema;

export const McpSubmitReadinessReviewInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    featureTaskId: z.string().uuid('featureTaskId must be a valid UUID.'),
    recommendation: FeatureReadinessRecommendationSchema,
    notes: z.string().trim().min(1, 'notes must be non-empty.').max(10_000),
    concernSeverity: FeatureReadinessConcernSeveritySchema.nullable().optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.recommendation === 'changes_requested' && !value.concernSeverity) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['concernSeverity'],
        message: 'Concern severity is required when changes are requested.',
      });
    }
    if (value.recommendation === 'ready' && value.concernSeverity) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['concernSeverity'],
        message: 'Concern severity is only valid when changes are requested.',
      });
    }
  });
export type McpSubmitReadinessReviewInput = z.infer<typeof McpSubmitReadinessReviewInputSchema>;
export const McpSubmitReadinessReviewResultSchema = FeatureReadinessReviewSchema;

// ---------------------------------------------------------------------------
// Bugs (Developer Resolution & QA / Leader Triage Evidence)
// ---------------------------------------------------------------------------

export const McpRecordBugResolutionInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    bugId: z.string().uuid('bugId must be a valid UUID.'),
    candidateFingerprint: z.string().trim().min(1, 'candidateFingerprint is required.').max(255),
    resolutionNotes: z.string().trim().min(1, 'resolutionNotes is required.').max(20_000),
    evidenceLinks: z.array(CreateEvidenceLinkInputSchema.strict()).max(20).default([]),
  })
  .strict();
export type McpRecordBugResolutionInput = z.infer<typeof McpRecordBugResolutionInputSchema>;
export const McpRecordBugResolutionResultSchema = BugResolutionEventSchema;

export const McpAddBugEvidenceLinkInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    bugId: z.string().uuid('bugId must be a valid UUID.'),
    url: HttpsUrlSchema,
    label: z.string().trim().max(255).nullable().optional(),
  })
  .strict();
export type McpAddBugEvidenceLinkInput = z.infer<typeof McpAddBugEvidenceLinkInputSchema>;
export const McpAddBugEvidenceLinkResultSchema = BugEvidenceLinkSchema;

export const MCP_P8A_TOOL_VISIBILITY: ReadonlyArray<{
  name: string;
  isVisible: (caps: McpRoleCapabilities) => boolean;
}> = [
  { name: 'add_comment', isVisible: (c) => c.hasNonSupportActiveMembership },
  { name: 'open_blocker', isVisible: (c) => c.hasNonSupportActiveMembership },
  { name: 'resolve_blocker', isVisible: (c) => c.hasNonSupportActiveMembership },
  { name: 'update_subtask_status', isVisible: (c) => c.hasNonSupportActiveMembership },
  { name: 'release_subtask', isVisible: (c) => c.isPlanner },
  { name: 'reassign_subtask', isVisible: (c) => c.isPlanner },
  { name: 'claim_subtask', isVisible: (c) => c.isDeveloper || c.isQa },
  { name: 'submit_readiness_review', isVisible: (c) => c.isDeveloper || c.isQa },
  { name: 'mark_acceptance_check', isVisible: (c) => c.isDeveloper || c.isLeader },
  { name: 'record_bug_resolution', isVisible: (c) => c.isDeveloper },
  { name: 'add_bug_evidence_link', isVisible: (c) => c.isQa || c.isLeader },
];
