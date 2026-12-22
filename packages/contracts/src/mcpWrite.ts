import { z } from 'zod';
import { TaskBlockerCategorySchema, TaskBlockerSchema } from './blocker.js';
import {
  BugEscapeCauseSchema,
  BugEvidenceLinkSchema,
  BugResolutionEventSchema,
  BugRetestAttemptSchema,
  BugRetestRunSchema,
  BugScopeSchema,
  BugSeveritySchema,
  BugStatusSchema,
  BugWithContextSchema,
  CreateBugRetestAttemptSchema,
  CreateBugRetestRunSchema,
  CreateBugSchema,
  ESCAPE_CAUSES_REQUIRING_TEST_CASE,
  ReopenBugSchema,
} from './bug.js';
import { FeaturePrdQaMilestoneResponseSchema } from './prdQa.js';
import {
  TaskCommentHandoffKindSchema,
  TaskCommentSchema,
  UpdateTaskCommentSchema,
} from './comment.js';
import { DateStringSchema } from './dateFilter.js';
import {
  FeatureReadinessConcernSeveritySchema,
  FeatureReadinessRecommendationSchema,
  FeatureReadinessReviewSchema,
} from './featureReadiness.js';
import {
  ApplyFeatureSpecResponseSchema,
  ApplyFeatureSpecSchema,
  CreateFeatureSpecSchema,
  FeatureSpecSchema,
  SaveFeatureSpecSectionSchema,
} from './featureSpec.js';
import {
  AnswerFeatureSpecQuestionSchema,
  FeatureSpecQuestionSchema,
} from './featureSpecQuestions.js';
import {
  ArchiveFolderSchema,
  CreateFolderSchema,
  FolderSchema,
  MoveFolderSchema,
  UpdateFolderSchema,
} from './folder.js';
import { UserCapacitySchema, UserTimeOffSchema, UpdateUserCapacitySchema } from './capacity.js';
import type { McpRoleCapabilities } from './mcpRead.js';
import { InAppNotificationSchema, MarkAllNotificationsReadSchema } from './notification.js';
import { IsoDateSchema } from './workCalendar.js';
import {
  ProductBriefAcceptanceCriterionInputSchema,
  ProductBriefSchema,
  ProductBriefScopeItemInputSchema,
  ProductBriefStatusSchema,
  QaDocumentSchema,
  QaDocumentVersionSchema,
  UpsertProductBriefSchema,
} from './qaDocument.js';
import {
  AcceptanceCriterionSchema,
  AcceptanceCriterionStatusSchema,
  CreateAcceptanceCriterionSchema,
  CreateRequirementSchema,
  RequirementSchema,
  RequirementStatusSchema,
} from './requirement.js';
import {
  CreateRequirementFindingClarificationSchema,
  CreateRequirementFindingSchema,
  CreateRequirementFindingStatusEventSchema,
  CreateRequirementFindingTriagePositionSchema,
  RequirementFindingSchema,
} from './requirementFinding.js';
import {
  CompleteQaReviewSchema,
  CompleteTaskSchema,
  CreateTaskSchema,
  DeliveryAreaSchema,
  MoveTaskSchema,
  SubtaskAcceptanceChecksResponseSchema,
  TASK_DESCRIPTION_MAX_LENGTH,
  TaskEffortSchema,
  TaskPrioritySchema,
  TaskSchema,
  TaskStatusSchema,
  UpdateTaskFieldsSchema,
  UpdateTaskSchema,
} from './task.js';
import { CreateTaskLinkSchema, TaskLinkSchema, UpdateTaskLinkSchema } from './taskLink.js';
import { CreateTaskRelationSchema, TaskRelationSchema } from './taskRelation.js';
import {
  AddTestResultEvidenceSupplementInputSchema,
  CreateEvidenceLinkInputSchema,
  CreateQaTestCycleSchema,
  CreateTestCaseSchema,
  CreateTestRunSchema,
  HttpsUrlSchema,
  MAX_EVIDENCE_LINKS,
  QaTestCycleSchema,
  RecordTestResultSchema,
  RemindPoResponseSchema,
  RemindPoSchema,
  ReplaceTestCaseVersionAcceptanceCriteriaSchema,
  TestCaseSchema,
  TestCaseVersionAcceptanceCriteriaResponseSchema,
  TestCaseVersionAcceptanceCriterionMappingStatusSchema,
  TestResultEvidenceLinkSchema,
  TestRunSchema,
  UpdateTestCaseFieldsSchema,
  hasTestCaseUpdateField,
} from './testManagement.js';
import {
  TicketChannelSchema,
  TicketDetailSchema,
  TicketNoteKindSchema,
  TicketStatusSchema,
} from './ticket.js';
import {
  RequirementTestCaseSchema,
  TestCaseStatusSchema,
  TestCaseTypeSchema,
} from './traceability.js';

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

// ---------------------------------------------------------------------------
// QA Test Management & Bug Lifecycle (P8b: AC-8.2, AC-8.3, ADR-041, ADR-048)
// ---------------------------------------------------------------------------

export const McpCreateQaTestCycleInputSchema = CreateQaTestCycleSchema.strict();
export type McpCreateQaTestCycleInput = z.infer<typeof McpCreateQaTestCycleInputSchema>;
export const McpCreateQaTestCycleResultSchema = QaTestCycleSchema;

export const McpCreateTestCaseInputSchema = CreateTestCaseSchema.strict();
export type McpCreateTestCaseInput = z.infer<typeof McpCreateTestCaseInputSchema>;
export const McpCreateTestCaseResultSchema = TestCaseSchema;

/** QA-KPI-DATA KD-P1: same fields as `PATCH …/test-cases/:testCaseId`, including `criticalRisk`. */
export const McpUpdateTestCaseInputSchema = UpdateTestCaseFieldsSchema.strict().refine(
  hasTestCaseUpdateField,
  { message: 'At least one Test Case field must be provided for update.' },
);
export type McpUpdateTestCaseInput = z.infer<typeof McpUpdateTestCaseInputSchema>;
export const McpUpdateTestCaseResultSchema = TestCaseSchema;

export const McpStartTestRunInputSchema = CreateTestRunSchema.strict();
export type McpStartTestRunInput = z.infer<typeof McpStartTestRunInputSchema>;
export const McpStartTestRunResultSchema = TestRunSchema;

export const McpRecordTestResultInputSchema = RecordTestResultSchema.extend({
  evidenceLinks: z
    .array(CreateEvidenceLinkInputSchema.strict())
    .max(MAX_EVIDENCE_LINKS, `Evidence links cannot exceed ${MAX_EVIDENCE_LINKS} links`)
    .default([]),
}).strict();
export type McpRecordTestResultInput = z.infer<typeof McpRecordTestResultInputSchema>;
export const McpRecordTestResultResultSchema = TestRunSchema;

export const McpAddTestEvidenceLinkInputSchema = AddTestResultEvidenceSupplementInputSchema.extend({
  workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
  testCaseId: z.string().uuid('testCaseId must be a valid UUID.'),
  testRunId: z.string().uuid('testRunId must be a valid UUID.'),
}).strict();
export type McpAddTestEvidenceLinkInput = z.infer<typeof McpAddTestEvidenceLinkInputSchema>;
export const McpAddTestEvidenceLinkResultSchema = TestResultEvidenceLinkSchema;

export const McpCreateBugInputSchema = CreateBugSchema.strict();
export type McpCreateBugInput = z.infer<typeof McpCreateBugInputSchema>;
export const McpCreateBugResultSchema = BugWithContextSchema;

export const McpTriageBugInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    bugId: z.string().uuid('bugId must be a valid UUID.'),
    outcome: z.enum(['accept', 'duplicate', 'not_a_bug']),
    severity: BugSeveritySchema.optional(),
    scope: BugScopeSchema.optional(),
    assigneeId: z.string().uuid('assigneeId must be a valid UUID.').optional(),
    requirementId: z.string().uuid('requirementId must be a valid UUID.').nullable().optional(),
    duplicateOfBugId: z.string().uuid('duplicateOfBugId must be a valid UUID.').optional(),
    note: z.string().trim().min(1, 'note cannot be blank.').max(2000).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.outcome === 'accept') {
      if (!value.severity) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['severity'],
          message: 'severity is required when outcome is accept.',
        });
      }
      if (!value.scope) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['scope'],
          message: 'scope is required when outcome is accept.',
        });
      }
      if (!value.assigneeId) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['assigneeId'],
          message: 'assigneeId is required when outcome is accept.',
        });
      }
      if (value.duplicateOfBugId) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['duplicateOfBugId'],
          message: 'duplicateOfBugId is only allowed when outcome is duplicate.',
        });
      }
      if (value.note) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['note'],
          message: 'note is only used when rejecting a bug as duplicate or not_a_bug.',
        });
      }
      return;
    }

    if (value.severity || value.scope || value.assigneeId || value.requirementId !== undefined) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['outcome'],
        message:
          'severity, scope, assigneeId, and requirementId are only allowed when outcome is accept.',
      });
    }

    if (value.outcome === 'duplicate' && !value.duplicateOfBugId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['duplicateOfBugId'],
        message: 'duplicateOfBugId is required when outcome is duplicate.',
      });
    }

    if (value.outcome === 'not_a_bug') {
      if (value.duplicateOfBugId) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['duplicateOfBugId'],
          message: 'duplicateOfBugId is only allowed when outcome is duplicate.',
        });
      }
      if (!value.note) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['note'],
          message: 'note is required when outcome is not_a_bug.',
        });
      }
    }
  });
export type McpTriageBugInput = z.infer<typeof McpTriageBugInputSchema>;
export const McpTriageBugResultSchema = BugWithContextSchema;

export const McpStartBugRetestRunInputSchema = CreateBugRetestRunSchema.strict();
export type McpStartBugRetestRunInput = z.infer<typeof McpStartBugRetestRunInputSchema>;
export const McpStartBugRetestRunResultSchema = BugRetestRunSchema;

export const McpRecordBugRetestInputSchema = CreateBugRetestAttemptSchema.strict();
export type McpRecordBugRetestInput = z.infer<typeof McpRecordBugRetestInputSchema>;
export const McpRecordBugRetestResultSchema = BugRetestAttemptSchema;

export const McpReopenBugInputSchema = ReopenBugSchema.strict();
export type McpReopenBugInput = z.infer<typeof McpReopenBugInputSchema>;
export const McpReopenBugResultSchema = BugWithContextSchema;

export const MCP_P8B_TOOL_VISIBILITY: ReadonlyArray<{
  name: string;
  isVisible: (caps: McpRoleCapabilities) => boolean;
}> = [
  { name: 'create_qa_test_cycle', isVisible: (c) => c.isQa },
  { name: 'create_test_case', isVisible: (c) => c.isQa },
  { name: 'start_test_run', isVisible: (c) => c.isQa },
  { name: 'record_test_result', isVisible: (c) => c.isQa },
  { name: 'add_test_evidence_link', isVisible: (c) => c.isQa },
  { name: 'create_bug', isVisible: (c) => c.isQa || c.isLeader || c.isDeveloper },
  { name: 'triage_bug', isVisible: (c) => c.isQa || c.isLeader },
  { name: 'start_bug_retest_run', isVisible: (c) => c.isQa },
  { name: 'record_bug_retest', isVisible: (c) => c.isQa },
  { name: 'reopen_bug', isVisible: (c) => c.isQa || c.isLeader },
];

/** QA-KPI-DATA (ADR-054) write tools for QA work data. */
export const MCP_KPI_DATA_TOOL_VISIBILITY: ReadonlyArray<{
  name: string;
  isVisible: (capabilities: McpRoleCapabilities) => boolean;
}> = [{ name: 'update_test_case', isVisible: (c) => c.isQa }];

/** Wave 2 P11 (`REQ-11`, `bugPolicy.ts`): Bug edit tool bounded by REST/AI-021 rules. */
export const McpUpdateBugInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    bugId: z.string().uuid(),
    assigneeId: z.string().uuid().optional(),
    title: z.string().trim().min(1).max(255).optional(),
    severity: BugSeveritySchema.optional(),
    scope: BugScopeSchema.optional(),
    reproductionDetails: z.string().trim().min(1).max(20000).optional(),
    status: BugStatusSchema.optional(),
    resolutionNotes: z.string().trim().max(20000).nullable().optional(),
  })
  .strict()
  .refine(
    (value) =>
      ['assigneeId', 'title', 'severity', 'scope', 'reproductionDetails', 'status', 'resolutionNotes'].some(
        (key) => value[key as keyof typeof value] !== undefined,
      ),
    { message: 'At least one Bug field must be provided.' },
  );
export type McpUpdateBugInput = z.infer<typeof McpUpdateBugInputSchema>;
export const McpUpdateBugResultSchema = BugWithContextSchema;

export const MCP_P11_TOOL_VISIBILITY: ReadonlyArray<{
  name: string;
  isVisible: (caps: McpRoleCapabilities) => boolean;
}> = [{ name: 'update_bug', isVisible: (c) => c.isQa || c.isLeader || c.isDeveloper }];

/** Wave 2 P12 (`REQ-12`, `K10 = a`, `K6`): Task, Links & Readiness tools. */
function applyZodIssues(parsed: z.SafeParseReturnType<unknown, unknown>, ctx: z.RefinementCtx) {
  if (parsed.success) return;
  for (const issue of parsed.error.issues) {
    ctx.addIssue(issue);
  }
}

export const McpCreateTaskInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    folderId: z.string().uuid().nullable().optional(),
    title: z.string().trim().min(1, 'Task title is required').max(200),
    description: z.string().max(TASK_DESCRIPTION_MAX_LENGTH).optional(),
    status: TaskStatusSchema.optional().default('todo'),
    priority: TaskPrioritySchema.optional().default('medium'),
    startDate: DateStringSchema.nullable().optional(),
    dueDate: DateStringSchema.nullable().optional(),
    position: z.number().int().min(0).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    applyZodIssues(CreateTaskSchema.safeParse(data), ctx);
  });
export type McpCreateTaskInput = z.infer<typeof McpCreateTaskInputSchema>;
export const McpCreateTaskResultSchema = TaskSchema;

export const McpCreateSubtaskInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    parentTaskId: z.string().uuid(),
    deliveryArea: DeliveryAreaSchema,
    effort: TaskEffortSchema.nullable().optional(),
    title: z.string().trim().min(1, 'Task title is required').max(200),
    description: z.string().max(TASK_DESCRIPTION_MAX_LENGTH).optional(),
    status: TaskStatusSchema.optional().default('todo'),
    priority: TaskPrioritySchema.optional().default('medium'),
    assigneeId: z.string().uuid().nullable().optional(),
    startDate: DateStringSchema.nullable().optional(),
    dueDate: DateStringSchema.nullable().optional(),
    position: z.number().int().min(0).optional(),
    requirementIds: z
      .array(z.string().uuid())
      .max(100)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: 'requirementIds must contain distinct Requirement IDs',
      })
      .optional(),
    allowRoleMismatch: z.boolean().optional(),
    roleMismatchReason: z.string().trim().min(10).max(500).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    applyZodIssues(CreateTaskSchema.safeParse(data), ctx);
  });
export type McpCreateSubtaskInput = z.infer<typeof McpCreateSubtaskInputSchema>;
export const McpCreateSubtaskResultSchema = TaskSchema;

const UPDATE_TASK_FIELD_KEYS = Object.keys(
  UpdateTaskFieldsSchema.shape,
) as Array<keyof typeof UpdateTaskFieldsSchema.shape>;

export const McpUpdateTaskInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    taskId: z.string().uuid(),
    ...UpdateTaskFieldsSchema.shape,
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!UPDATE_TASK_FIELD_KEYS.some((key) => data[key] !== undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one Task field must be provided.',
      });
      return;
    }
    const { workspaceId: _w, taskId: _t, ...fields } = data;
    applyZodIssues(UpdateTaskSchema.safeParse(fields), ctx);
  });
export type McpUpdateTaskInput = z.infer<typeof McpUpdateTaskInputSchema>;
export const McpUpdateTaskResultSchema = TaskSchema;

export const McpMoveTaskInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    taskId: z.string().uuid(),
    ...MoveTaskSchema.shape,
  })
  .strict();
export type McpMoveTaskInput = z.infer<typeof McpMoveTaskInputSchema>;
export const McpMoveTaskResultSchema = TaskSchema;

export const McpCompleteTaskInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    taskId: z.string().uuid(),
    ...CompleteTaskSchema.shape,
  })
  .strict();
export type McpCompleteTaskInput = z.infer<typeof McpCompleteTaskInputSchema>;
export const McpCompleteTaskResultSchema = TaskSchema;

export const McpCompleteQaReviewInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    taskId: z.string().uuid(),
    ...CompleteQaReviewSchema.shape,
  })
  .strict();
export type McpCompleteQaReviewInput = z.infer<typeof McpCompleteQaReviewInputSchema>;
export const McpCompleteQaReviewResultSchema = z.object({
  qaSubtask: TaskSchema,
  approvedSubtasks: z.array(TaskSchema),
});
export type McpCompleteQaReviewResult = z.infer<typeof McpCompleteQaReviewResultSchema>;

export const McpUpdateCommentInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    taskId: z.string().uuid(),
    commentId: z.string().uuid(),
    ...UpdateTaskCommentSchema.shape,
  })
  .strict();
export type McpUpdateCommentInput = z.infer<typeof McpUpdateCommentInputSchema>;
export const McpUpdateCommentResultSchema = TaskCommentSchema;

export const McpCreateTaskRelationInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    taskId: z.string().uuid(),
    ...CreateTaskRelationSchema.shape,
  })
  .strict();
export type McpCreateTaskRelationInput = z.infer<typeof McpCreateTaskRelationInputSchema>;
export const McpCreateTaskRelationResultSchema = TaskRelationSchema;

export const McpAddTaskLinkInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    taskId: z.string().uuid(),
    ...CreateTaskLinkSchema.shape,
  })
  .strict();
export type McpAddTaskLinkInput = z.infer<typeof McpAddTaskLinkInputSchema>;
export const McpAddTaskLinkResultSchema = TaskLinkSchema;

export const McpUpdateTaskLinkInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    taskId: z.string().uuid(),
    linkId: z.string().uuid(),
    ...UpdateTaskLinkSchema.shape,
  })
  .strict()
  .refine(
    (value) =>
      value.title !== undefined ||
      value.url !== undefined ||
      value.linkType !== undefined ||
      value.sortOrder !== undefined,
    { message: 'At least one Task link field must be provided.' },
  );
export type McpUpdateTaskLinkInput = z.infer<typeof McpUpdateTaskLinkInputSchema>;
export const McpUpdateTaskLinkResultSchema = TaskLinkSchema;

export const McpCreateReadinessFindingInputSchema = CreateRequirementFindingSchema.strict();
export type McpCreateReadinessFindingInput = z.infer<typeof McpCreateReadinessFindingInputSchema>;
export const McpCreateReadinessFindingResultSchema = RequirementFindingSchema;

export const McpClarifyReadinessFindingInputSchema =
  CreateRequirementFindingClarificationSchema.strict();
export type McpClarifyReadinessFindingInput = z.infer<typeof McpClarifyReadinessFindingInputSchema>;
export const McpClarifyReadinessFindingResultSchema = RequirementFindingSchema;

export const McpTriageReadinessFindingInputSchema =
  CreateRequirementFindingTriagePositionSchema.strict();
export type McpTriageReadinessFindingInput = z.infer<typeof McpTriageReadinessFindingInputSchema>;
export const McpTriageReadinessFindingResultSchema = RequirementFindingSchema;

export const McpResolveReadinessFindingInputSchema =
  CreateRequirementFindingStatusEventSchema.strict();
export type McpResolveReadinessFindingInput = z.infer<typeof McpResolveReadinessFindingInputSchema>;
export const McpResolveReadinessFindingResultSchema = RequirementFindingSchema;

export const McpRemindPoInputSchema = RemindPoSchema.strict();
export type McpRemindPoInput = z.infer<typeof McpRemindPoInputSchema>;
export const McpRemindPoResultSchema = RemindPoResponseSchema;

export const MCP_P12_TOOL_VISIBILITY: ReadonlyArray<{
  name: string;
  isVisible: (caps: McpRoleCapabilities) => boolean;
}> = [
  { name: 'create_task', isVisible: (c) => c.isPlanner || c.isQa },
  { name: 'create_subtask', isVisible: (c) => c.isPlanner },
  { name: 'update_task', isVisible: (c) => c.isPlanner || c.isDeveloper || c.isQa },
  { name: 'move_task', isVisible: (c) => c.isPlanner },
  { name: 'complete_task', isVisible: (c) => c.isPlanner || c.isDeveloper || c.isQa },
  { name: 'complete_qa_review', isVisible: (c) => c.isQa },
  { name: 'update_comment', isVisible: (c) => c.isPlanner || c.isDeveloper || c.isQa },
  { name: 'create_task_relation', isVisible: (c) => c.isPlanner },
  { name: 'add_task_link', isVisible: (c) => c.isPlanner },
  { name: 'update_task_link', isVisible: (c) => c.isPlanner },
  { name: 'create_readiness_finding', isVisible: (c) => c.isPlanner || c.isDeveloper || c.isQa },
  { name: 'clarify_readiness_finding', isVisible: (c) => c.isPlanner || c.isDeveloper || c.isQa },
  { name: 'triage_readiness_finding', isVisible: (c) => c.isPlanner || c.isDeveloper || c.isQa },
  { name: 'resolve_readiness_finding', isVisible: (c) => c.isPlanner },
  { name: 'remind_po', isVisible: (c) => c.isPlanner || c.isQa },
];

/** Wave 2 P13a (`REQ-13`, `K6`, `AI-021`): Folders, Feature Specs (non-Gemini), & Requirements/AC. */
export const McpCreateFolderInputSchema = CreateFolderSchema.strict();
export type McpCreateFolderInput = z.infer<typeof McpCreateFolderInputSchema>;
export const McpCreateFolderResultSchema = FolderSchema;

export const McpUpdateFolderInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    folderId: z.string().uuid(),
    ...UpdateFolderSchema.shape,
  })
  .strict()
  .refine((value) => value.name !== undefined || value.position !== undefined, {
    message: 'At least one Folder field (name or position) must be provided.',
  });
export type McpUpdateFolderInput = z.infer<typeof McpUpdateFolderInputSchema>;
export const McpUpdateFolderResultSchema = FolderSchema;

export const McpMoveFolderInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    folderId: z.string().uuid(),
    ...MoveFolderSchema.shape,
  })
  .strict();
export type McpMoveFolderInput = z.infer<typeof McpMoveFolderInputSchema>;
export const McpMoveFolderResultSchema = FolderSchema;

export const McpArchiveFolderInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    folderId: z.string().uuid(),
    ...ArchiveFolderSchema.shape,
  })
  .strict();
export type McpArchiveFolderInput = z.infer<typeof McpArchiveFolderInputSchema>;
export const McpArchiveFolderResultSchema = FolderSchema;

export const McpCreateFeatureSpecInputSchema = CreateFeatureSpecSchema.strict();
export type McpCreateFeatureSpecInput = z.infer<typeof McpCreateFeatureSpecInputSchema>;
export const McpCreateFeatureSpecResultSchema = FeatureSpecSchema;

export const McpUpdateFeatureSpecSectionInputSchema = SaveFeatureSpecSectionSchema.strict();
export type McpUpdateFeatureSpecSectionInput = z.infer<typeof McpUpdateFeatureSpecSectionInputSchema>;
export const McpUpdateFeatureSpecSectionResultSchema = FeatureSpecSchema;

export const McpAnswerSpecQuestionInputSchema = AnswerFeatureSpecQuestionSchema.strict();
export type McpAnswerSpecQuestionInput = z.infer<typeof McpAnswerSpecQuestionInputSchema>;
export const McpAnswerSpecQuestionResultSchema = FeatureSpecQuestionSchema;

export const McpApplyFeatureSpecInputSchema = ApplyFeatureSpecSchema;
export type McpApplyFeatureSpecInput = z.infer<typeof McpApplyFeatureSpecInputSchema>;
export const McpApplyFeatureSpecResultSchema = ApplyFeatureSpecResponseSchema;

export const McpCreateRequirementInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    code: z.string().trim().min(2).max(50).optional(),
    title: z.string().trim().min(1).max(255),
    description: z.string().nullable().optional(),
    url: z.string().url().nullable().optional(),
  })
  .strict();
export type McpCreateRequirementInput = z.infer<typeof McpCreateRequirementInputSchema>;
export const McpCreateRequirementResultSchema = RequirementSchema;

export const McpUpdateRequirementInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    requirementId: z.string().uuid(),
    code: z.string().trim().min(2).max(50).optional(),
    title: z.string().trim().min(1).max(255).optional(),
    description: z.string().nullable().optional(),
    url: z.string().url().nullable().optional(),
    status: RequirementStatusSchema.optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.code !== undefined ||
      value.title !== undefined ||
      value.description !== undefined ||
      value.url !== undefined ||
      value.status !== undefined,
    { message: 'At least one Requirement field must be provided.' },
  );
export type McpUpdateRequirementInput = z.infer<typeof McpUpdateRequirementInputSchema>;
export const McpUpdateRequirementResultSchema = RequirementSchema;

export const McpCreateAcceptanceCriterionInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    requirementId: z.string().uuid(),
    text: z.string().trim().min(1),
    sequence: z.number().int().positive().optional(),
  })
  .strict();
export type McpCreateAcceptanceCriterionInput = z.infer<
  typeof McpCreateAcceptanceCriterionInputSchema
>;
export const McpCreateAcceptanceCriterionResultSchema = AcceptanceCriterionSchema;

export const McpUpdateAcceptanceCriterionInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    requirementId: z.string().uuid(),
    criterionId: z.string().uuid(),
    text: z.string().trim().min(1).optional(),
    sequence: z.number().int().positive().optional(),
    status: AcceptanceCriterionStatusSchema.optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.text !== undefined || value.sequence !== undefined || value.status !== undefined,
    { message: 'At least one Acceptance Criterion field must be provided.' },
  );
export type McpUpdateAcceptanceCriterionInput = z.infer<
  typeof McpUpdateAcceptanceCriterionInputSchema
>;
export const McpUpdateAcceptanceCriterionResultSchema = AcceptanceCriterionSchema;

/** K6: agents only perform unlink or deprecate via MCP; permanent Requirement deletion stays in UI/REST. */
export const McpBulkCorrectTaskRequirementsInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    taskId: z.string().uuid(),
    requirementIds: z.array(z.string().uuid()).min(1).max(50),
    action: z.enum(['unlink', 'deprecate']),
  })
  .strict()
  .superRefine((data, context) => {
    if (new Set(data.requirementIds).size !== data.requirementIds.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['requirementIds'],
        message: 'Each Requirement may be selected only once.',
      });
    }
  });
export type McpBulkCorrectTaskRequirementsInput = z.infer<
  typeof McpBulkCorrectTaskRequirementsInputSchema
>;
export const McpBulkCorrectTaskRequirementsResultSchema = z.object({
  action: z.enum(['unlink', 'deprecate']),
  affectedCount: z.number().int().nonnegative(),
});
export type McpBulkCorrectTaskRequirementsResult = z.infer<
  typeof McpBulkCorrectTaskRequirementsResultSchema
>;

export const MCP_P13A_TOOL_VISIBILITY: ReadonlyArray<{
  name: string;
  isVisible: (caps: McpRoleCapabilities) => boolean;
}> = [
  { name: 'create_folder', isVisible: (c) => c.isPlanner },
  { name: 'update_folder', isVisible: (c) => c.isPlanner },
  { name: 'move_folder', isVisible: (c) => c.isPlanner },
  { name: 'archive_folder', isVisible: (c) => c.isPlanner },
  { name: 'create_feature_spec', isVisible: (c) => c.isPlanner },
  { name: 'update_feature_spec_section', isVisible: (c) => c.isPlanner },
  { name: 'answer_spec_question', isVisible: (c) => c.isPlanner },
  { name: 'apply_feature_spec', isVisible: (c) => c.isPlanner },
  { name: 'create_requirement', isVisible: (c) => c.isPlanner },
  { name: 'update_requirement', isVisible: (c) => c.isPlanner },
  { name: 'create_acceptance_criterion', isVisible: (c) => c.isPlanner },
  { name: 'update_acceptance_criterion', isVisible: (c) => c.isPlanner },
  { name: 'bulk_correct_task_requirements', isVisible: (c) => c.isPlanner },
];

/**
 * Wave 2 P13b (`REQ-13`, `K4`, `AI-021`): Product Brief, QA Docs & Traceability.
 * QA Document write operations are restricted to Owner, Admin, and QA (`assertCanCreateQaDocument`).
 */
export const NON_BRIEF_QA_DOC_TYPES = [
  'test_plan',
  'test_strategy',
  'release_report',
  'qa_guide',
] as const;

export const McpUpdateProductBriefInputSchema = UpsertProductBriefSchema.strict();
export type McpUpdateProductBriefInput = z.infer<typeof McpUpdateProductBriefInputSchema>;
export const McpUpdateProductBriefResultSchema = ProductBriefSchema;

export const McpCreateQaDocumentInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    folderId: z.string().uuid().nullable().optional(),
    title: z.string().trim().min(1).max(255),
    docType: z.enum(NON_BRIEF_QA_DOC_TYPES).optional().default('test_plan'),
    ownerId: z.string().uuid().optional(),
    status: ProductBriefStatusSchema.optional(),
    contentMarkdown: z.string().trim().min(1),
    inScope: z.array(ProductBriefScopeItemInputSchema).max(100).optional().default([]),
    outScope: z.array(ProductBriefScopeItemInputSchema).max(100).optional().default([]),
    acceptanceCriteria: z
      .array(ProductBriefAcceptanceCriterionInputSchema)
      .max(100)
      .optional()
      .default([]),
    changelog: z.string().nullable().optional(),
  })
  .strict();
export type McpCreateQaDocumentInput = z.input<typeof McpCreateQaDocumentInputSchema>;
export const McpQaDocumentMutationResultSchema = z.object({
  document: QaDocumentSchema,
  version: QaDocumentVersionSchema,
});
export type McpQaDocumentMutationResult = z.infer<typeof McpQaDocumentMutationResultSchema>;

export const McpAddQaDocumentVersionInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    documentId: z.string().uuid(),
    title: z.string().trim().min(1).max(255).optional(),
    contentMarkdown: z.string().trim().min(1),
    inScope: z.array(ProductBriefScopeItemInputSchema).max(100).optional().default([]),
    outScope: z.array(ProductBriefScopeItemInputSchema).max(100).optional().default([]),
    acceptanceCriteria: z
      .array(ProductBriefAcceptanceCriterionInputSchema)
      .max(100)
      .optional()
      .default([]),
    changelog: z.string().nullable().optional(),
  })
  .strict();
export type McpAddQaDocumentVersionInput = z.input<typeof McpAddQaDocumentVersionInputSchema>;

export const McpCreateRequirementTestCaseInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    requirementId: z.string().uuid(),
    title: z.string().trim().min(1).max(255),
    testType: TestCaseTypeSchema.optional().default('manual'),
    status: TestCaseStatusSchema.optional().default('pending'),
    executionDetails: z.string().nullable().optional(),
  })
  .strict();
export type McpCreateRequirementTestCaseInput = z.input<
  typeof McpCreateRequirementTestCaseInputSchema
>;
export const McpRequirementTestCaseResultSchema = RequirementTestCaseSchema;

export const McpUpdateRequirementTestCaseInputSchema = z
  .object({
    workspaceId: z.string().uuid(),
    testCaseId: z.string().uuid(),
    status: TestCaseStatusSchema,
    executionDetails: z.string().nullable().optional(),
  })
  .strict();
export type McpUpdateRequirementTestCaseInput = z.infer<
  typeof McpUpdateRequirementTestCaseInputSchema
>;

export const MCP_P13B_TOOL_VISIBILITY: ReadonlyArray<{
  name: string;
  isVisible: (caps: McpRoleCapabilities) => boolean;
}> = [
  { name: 'update_product_brief', isVisible: (c) => c.isPlanner },
  { name: 'create_qa_document', isVisible: (c) => c.isLeader || c.isQa },
  { name: 'add_qa_document_version', isVisible: (c) => c.isLeader || c.isQa },
  { name: 'create_requirement_test_case', isVisible: (c) => c.isPlanner || c.isQa },
  { name: 'update_requirement_test_case', isVisible: (c) => c.isPlanner || c.isQa },
];

/** Wave 2 P14 (`REQ-14`, `K4`, `AI-021`): QA Test Management advanced write (QA-only). */
const McpTestCaseVersionAcMappingSchema = z
  .object({
    acceptanceCriterionId: z.string().uuid(),
    mappingStatus: TestCaseVersionAcceptanceCriterionMappingStatusSchema,
    exclusionReason: z.string().trim().min(1).max(2000).nullable().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.mappingStatus === 'mapped' && value.exclusionReason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Mapped criteria cannot have an exclusion reason.',
      });
    }
    if (value.mappingStatus === 'excluded' && !value.exclusionReason) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Excluded criteria require a reason.' });
    }
  });

export const McpUpdateTestCaseVersionAcInputSchema = ReplaceTestCaseVersionAcceptanceCriteriaSchema
  .extend({
    mappings: z.array(McpTestCaseVersionAcMappingSchema).min(1).max(100),
  })
  .strict();
export type McpUpdateTestCaseVersionAcInput = z.infer<typeof McpUpdateTestCaseVersionAcInputSchema>;
export const McpUpdateTestCaseVersionAcResultSchema = z.object({
  acceptanceCriterionMappings: TestCaseVersionAcceptanceCriteriaResponseSchema,
});
export type McpUpdateTestCaseVersionAcResult = z.infer<
  typeof McpUpdateTestCaseVersionAcResultSchema
>;

export const MCP_P14_TOOL_VISIBILITY: ReadonlyArray<{
  name: string;
  isVisible: (caps: McpRoleCapabilities) => boolean;
}> = [{ name: 'update_test_case_version_ac', isVisible: (c) => c.isQa }];

/**
 * Wave 2 P15 (`REQ-15`, `K4`, `K9 = a`, `AI-021`): caller-owned personal capacity & notifications
 * only (`no userId param`, active non-support roles).
 */
export const McpUpdateMyCapacityInputSchema = UpdateUserCapacitySchema.strict();
export type McpUpdateMyCapacityInput = z.infer<typeof McpUpdateMyCapacityInputSchema>;
export const McpUpdateMyCapacityResultSchema = UserCapacitySchema;

export const McpAddMyTimeOffInputSchema = z
  .object({
    startDate: IsoDateSchema,
    endDate: IsoDateSchema,
  })
  .strict()
  .refine((value) => value.endDate >= value.startDate, {
    message: 'Tanggal selesai tidak boleh sebelum tanggal mulai',
    path: ['endDate'],
  })
  .refine(
    (value) =>
      (Date.parse(`${value.endDate}T00:00:00Z`) - Date.parse(`${value.startDate}T00:00:00Z`)) /
        86_400_000 <
      366,
    { message: 'Cuti maksimal 366 hari per rentang', path: ['endDate'] },
  );
export type McpAddMyTimeOffInput = z.infer<typeof McpAddMyTimeOffInputSchema>;
export const McpAddMyTimeOffResultSchema = UserTimeOffSchema;

export const McpMarkNotificationReadInputSchema = z
  .object({
    notificationId: z.string().uuid('notificationId must be a valid UUID.'),
  })
  .strict();
export type McpMarkNotificationReadInput = z.infer<typeof McpMarkNotificationReadInputSchema>;
export const McpMarkNotificationReadResultSchema = InAppNotificationSchema;

export const McpMarkAllNotificationsReadInputSchema = MarkAllNotificationsReadSchema.strict();
export type McpMarkAllNotificationsReadInput = z.infer<
  typeof McpMarkAllNotificationsReadInputSchema
>;
export const McpMarkAllNotificationsReadResultSchema = z.object({
  success: z.boolean(),
  updatedCount: z.number().int().nonnegative(),
});
export type McpMarkAllNotificationsReadResult = z.infer<
  typeof McpMarkAllNotificationsReadResultSchema
>;

export const MCP_P15_TOOL_VISIBILITY: ReadonlyArray<{
  name: string;
  isVisible: (caps: McpRoleCapabilities) => boolean;
}> = [
  { name: 'update_my_capacity', isVisible: (c) => c.hasNonSupportActiveMembership },
  { name: 'add_my_time_off', isVisible: (c) => c.hasNonSupportActiveMembership },
  { name: 'mark_notification_read', isVisible: (c) => c.hasNonSupportActiveMembership },
  { name: 'mark_all_notifications_read', isVisible: (c) => c.hasNonSupportActiveMembership },
];

/**
 * Wave 2 P16 (`REQ-16`, `K4`, `ADR-049`, `ADR-052`, `AI-021`): USER-TICKETS write tools.
 * Uses `reportedAt` (optional, server defaults to now) mapped to REST `receivedAt` so
 * `MCP_AGENT_FORBIDDEN_INPUT_FIELDS` (`receivedAt` for PRD dates) stays intact (`Opsi 1`).
 */
export const McpCreateTicketInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    title: z.string().trim().min(1).max(255),
    description: z.string().trim().min(1).max(20000),
    severity: BugSeveritySchema,
    channel: TicketChannelSchema,
    reportedAt: z.string().datetime().optional(),
    reporterName: z.string().trim().min(1).max(255),
    customerRef: z.string().trim().min(1).max(255).nullable().optional(),
  })
  .strict();
export type McpCreateTicketInput = z.infer<typeof McpCreateTicketInputSchema>;
export const McpCreateTicketResultSchema = TicketDetailSchema;

export const McpUpdateTicketStatusInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    number: z.number().int().positive('number must be a positive integer.'),
    status: TicketStatusSchema,
    closeReason: z.string().trim().min(1).max(2000).optional(),
  })
  .strict()
  .refine((input) => input.status !== 'closed' || Boolean(input.closeReason), {
    message: 'A reason is required to close a ticket.',
    path: ['closeReason'],
  });
export type McpUpdateTicketStatusInput = z.infer<typeof McpUpdateTicketStatusInputSchema>;
export const McpUpdateTicketStatusResultSchema = TicketDetailSchema;

export const McpConvertTicketToBugInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    number: z.number().int().positive('number must be a positive integer.'),
    featureTaskId: z.string().uuid().optional(),
    useProductionFixes: z.boolean().optional(),
    requirementId: z.string().uuid().nullable().optional(),
    severity: BugSeveritySchema,
    scope: BugScopeSchema,
    assigneeId: z.string().uuid(),
    title: z.string().trim().min(1).max(255).optional(),
    reproductionDetails: z.string().trim().min(1).max(20000).optional(),
  })
  .strict()
  .refine((input) => Boolean(input.featureTaskId) !== Boolean(input.useProductionFixes), {
    message: 'Choose a Feature or the production fixes Feature, not both.',
    path: ['featureTaskId'],
  });
export type McpConvertTicketToBugInput = z.infer<typeof McpConvertTicketToBugInputSchema>;
export const McpConvertTicketToBugResultSchema = TicketDetailSchema;

export const McpLinkTicketBugInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    number: z.number().int().positive('number must be a positive integer.'),
    bugId: z.string().uuid('bugId must be a valid UUID.'),
  })
  .strict();
export type McpLinkTicketBugInput = z.infer<typeof McpLinkTicketBugInputSchema>;
export const McpLinkTicketBugResultSchema = TicketDetailSchema;

export const McpAddTicketNoteInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    number: z.number().int().positive('number must be a positive integer.'),
    kind: TicketNoteKindSchema,
    body: z.string().trim().min(1).max(5000),
  })
  .strict();
export type McpAddTicketNoteInput = z.infer<typeof McpAddTicketNoteInputSchema>;
export const McpAddTicketNoteResultSchema = TicketDetailSchema;

export const MCP_P16_TOOL_VISIBILITY: ReadonlyArray<{
  name: string;
  isVisible: (caps: McpRoleCapabilities) => boolean;
}> = [
  { name: 'create_ticket', isVisible: (c) => c.canReadSupportTickets },
  { name: 'update_ticket_status', isVisible: (c) => c.canReadSupportTickets },
  { name: 'add_ticket_note', isVisible: (c) => c.canReadSupportTickets },
  { name: 'convert_ticket_to_bug', isVisible: (c) => c.canLinkTicketBugs },
  { name: 'link_ticket_bug', isVisible: (c) => c.canLinkTicketBugs },
];

/**
 * QA-KPI-DATA KD-P2 (`AC-7.1`, `AC-7.2`, `ADR-054`, `AI-021`):
 * - `update_bug_kpi_fields` updates QA work fields (`scope`, `severity`, production follow-up).
 * - `mark_prd_received` / `mark_prd_reviewed` carry zero date parameters (server stamps now).
 * - Corrections (`PUT .../prd-qa/correction`) are NEVER exposed via MCP.
 */
export const McpUpdateBugKpiFieldsInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    bugId: z.string().uuid('bugId must be a valid UUID.'),
    scope: BugScopeSchema.optional(),
    severity: BugSeveritySchema.optional(),
    escapeCause: BugEscapeCauseSchema.optional(),
    escapeCauseNote: z.string().trim().max(5000).nullable().optional(),
    followUpTestCaseId: z.string().uuid('followUpTestCaseId must be a valid UUID.').nullable().optional(),
    affectedUserCount: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const hasAnyField =
      value.scope !== undefined ||
      value.severity !== undefined ||
      value.escapeCause !== undefined ||
      value.escapeCauseNote !== undefined ||
      value.followUpTestCaseId !== undefined ||
      value.affectedUserCount !== undefined;
    if (!hasAnyField) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one Bug KPI work field must be provided.',
      });
    }
    const hasFollowUpField =
      value.escapeCauseNote !== undefined ||
      value.followUpTestCaseId !== undefined ||
      value.affectedUserCount !== undefined;
    if (hasFollowUpField && value.escapeCause === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'escapeCause is required when updating production Bug follow-up fields.',
        path: ['escapeCause'],
      });
    }
    if (value.escapeCause === 'other' && !value.escapeCauseNote?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'escapeCauseNote is required when escapeCause is "other".',
        path: ['escapeCauseNote'],
      });
    }
    if (
      value.escapeCause &&
      ESCAPE_CAUSES_REQUIRING_TEST_CASE.includes(value.escapeCause) &&
      !value.followUpTestCaseId
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'followUpTestCaseId is required for no_test_case or test_case_inaccurate.',
        path: ['followUpTestCaseId'],
      });
    }
  });
export type McpUpdateBugKpiFieldsInput = z.infer<typeof McpUpdateBugKpiFieldsInputSchema>;
export const McpUpdateBugKpiFieldsResultSchema = BugWithContextSchema;

export const McpMarkPrdMilestoneInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    featureTaskId: z.string().uuid('featureTaskId must be a valid UUID.'),
  })
  .strict();
export type McpMarkPrdMilestoneInput = z.infer<typeof McpMarkPrdMilestoneInputSchema>;
export const McpMarkPrdMilestoneResultSchema = FeaturePrdQaMilestoneResponseSchema;

export const MCP_KPI_DATA_P2_TOOL_VISIBILITY: ReadonlyArray<{
  name: string;
  isVisible: (caps: McpRoleCapabilities) => boolean;
}> = [
  { name: 'update_bug_kpi_fields', isVisible: (c) => c.isQa || c.isLeader },
  { name: 'mark_prd_received', isVisible: (c) => c.isQa },
  { name: 'mark_prd_reviewed', isVisible: (c) => c.isQa },
];

export const MCP_WRITE_TOOL_VISIBILITY = [
  ...MCP_P8A_TOOL_VISIBILITY,
  ...MCP_P8B_TOOL_VISIBILITY,
  ...MCP_KPI_DATA_TOOL_VISIBILITY,
  ...MCP_P11_TOOL_VISIBILITY,
  ...MCP_P12_TOOL_VISIBILITY,
  ...MCP_P13A_TOOL_VISIBILITY,
  ...MCP_P13B_TOOL_VISIBILITY,
  ...MCP_P14_TOOL_VISIBILITY,
  ...MCP_P15_TOOL_VISIBILITY,
  ...MCP_P16_TOOL_VISIBILITY,
  ...MCP_KPI_DATA_P2_TOOL_VISIBILITY,
] as const;

/**
 * AI-021 (ADR-054): agents never write KPI figures, Release Go/No-Go, PO approval, release dates or
 * PRD date corrections. No MCP tool may accept an input field with one of these names; field names
 * containing a KPI-figure word are rejected too. The API registry test applies this to every tool.
 */
export const MCP_AGENT_FORBIDDEN_INPUT_FIELDS = [
  'kpi',
  'kpiId',
  'kpiValue',
  'score',
  'level',
  'percentage',
  'numerator',
  'denominator',
  'gate',
  'gateOk',
  'qaDecision',
  'qaDecidedAt',
  'poApproval',
  'poApprovedAt',
  'poApprovedBy',
  'releasedAt',
  'releaseDate',
  'prdReceivedAt',
  'prdReviewedAt',
  'receivedAt',
  'reviewedAt',
] as const;
const FORBIDDEN_FIELD_WORDS = /(kpi|score|numerator|denominator|gateok|percentage)/i;

/** Returns the input field names that AI-021 forbids for agent tools. */
export function findAgentForbiddenInputFields(fieldNames: readonly string[]): string[] {
  const exact = new Set<string>(MCP_AGENT_FORBIDDEN_INPUT_FIELDS.map((name) => name.toLowerCase()));
  return fieldNames.filter(
    (name) => exact.has(name.toLowerCase()) || FORBIDDEN_FIELD_WORDS.test(name),
  );
}
