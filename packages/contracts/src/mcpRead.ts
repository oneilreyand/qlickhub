import { z } from 'zod';
import {
  TaskActivityListResponseSchema,
  WorkspaceActivityEntityTypeSchema,
  WorkspaceActivityListResponseSchema,
} from './activity.js';
import { TaskAttachmentListResponseSchema } from './attachment.js';
import { TaskBlockerSchema } from './blocker.js';
import {
  BugActivitySchema,
  BugRetestHistorySchema,
  BugTriageOptionsSchema,
  BugWithContextSchema,
  ListBugsQuerySchema,
  ListMyBugsQuerySchema,
  MyBugsResponseSchema,
} from './bug.js';
import { TaskCommentListResponseSchema } from './comment.js';
import { DateStringSchema, refineDateFilter } from './dateFilter.js';
import { FeatureReadinessStateSchema } from './featureReadiness.js';
import { FeatureSpecSchema } from './featureSpec.js';
import { FeatureSpecQuestionSchema } from './featureSpecQuestions.js';
import {
  LeaderMetricsTimeframeSchema,
  LeaderQualityMetricsResponseSchema,
  LeaderReportDigestResponseSchema,
  LeaderTimelineResponseSchema,
} from './leader.js';
import {
  LeaderBlockerBoardSchema,
  LeaderFeatureDetailSchema,
  LeaderFlowMetricsSchema,
  LeaderPipelineSummarySchema,
  LeaderPipelineWeekSchema,
  LeaderQualityBoardSchema,
  LeaderTeamReportPeriodSchema,
  LeaderTeamReportSchema,
  LEADER_WORKLOAD_WEEK_COUNTS,
  LeaderWorkloadSchema,
} from './leaderPipeline.js';
import {
  EffortBaselineSchema,
  MY_WORK_REPORT_MAX_DAYS,
  MyWorkReportSchema,
  WorkPunctualitySchema,
} from './myWorkReport.js';
import {
  ListNotificationsResponseSchema,
  NotificationTypeSchema,
} from './notification.js';
import { UserCapacitySchema } from './capacity.js';
import {
  ProductBriefResponseSchema,
  QaDocumentSchema,
  QaDocumentVersionSchema,
} from './qaDocument.js';
import {
  ListReleasesQuerySchema,
  ListReleasesResponseSchema,
  ReleaseDetailSchema,
} from './release.js';
import {
  AcceptanceCriterionSchema,
  RequirementDetailResponseSchema,
  RequirementSchema,
} from './requirement.js';
import { RequirementFindingStateSchema } from './requirementFinding.js';
import {
  SubtaskAcceptanceChecksResponseSchema,
  TaskListQueryFieldsSchema,
  TaskListResponseSchema,
  TaskSchema,
} from './task.js';
import { TaskLinkSchema } from './taskLink.js';
import { TaskRelationSchema } from './taskRelation.js';
import {
  DeveloperReadinessSchema,
  ListQaTestCyclesQuerySchema,
  QaTestCycleSchema,
  QaWorkflowSummarySchema,
  TaskTestExecutionWorkspaceSchema,
  TestCaseActivitySchema,
  TestCaseDefinitionStatusSchema,
  TestCaseSchema,
  TestCaseScopeValidationResultSchema,
  TestCaseVersionAcceptanceCriteriaResponseSchema,
  TestCaseVersionCoverageSummarySchema,
  TestRunSchema,
  ValidateTestCaseScopeSchema,
} from './testManagement.js';
import {
  ListTicketsQuerySchema,
  TicketChannelSchema,
  TicketDetailSchema,
  TicketListResponseSchema,
  TicketStatusSchema,
} from './ticket.js';
import {
  ParentTaskDeliveryTraceSchema,
  RequirementTestCaseSchema,
  WorkspaceTraceabilitySummarySchema,
} from './traceability.js';
import { IsoDateSchema, WorkCalendarSchema } from './workCalendar.js';
import { FeatureHandoffPageSchema, FeatureHandoffQuerySchema } from './workQueue.js';
import {
  QaAssuranceRolloutSettingsSchema,
  WorkspaceWithRoleSchema,
  type WorkspaceRole,
} from './workspace.js';

/**
 * QLICKHUB-PRODUCT-MCP P7 (`AC-6.1`, `AC-6.2`, `AC-7.1`, `AC-9.1`, `AC-9.2`):
 * Canonical input/output contracts and K4 role-capability derivation for MCP v2 read-only tools.
 */

export const MCP_LEADER_ROLES = new Set<WorkspaceRole>(['owner', 'admin']);
export const MCP_PLANNER_ROLES = new Set<WorkspaceRole>(['owner', 'admin', 'po']);

export interface McpMembershipRoleInput {
  role: WorkspaceRole;
  archived?: boolean;
}

export interface McpRoleCapabilities {
  hasNonSupportActiveMembership: boolean;
  hasOnlySupportMembership: boolean;
  isPlanner: boolean;
  isDeveloper: boolean;
  isQa: boolean;
  isLeader: boolean;
  canReadSupportTickets: boolean;
  canLinkTicketBugs: boolean;
}

/**
 * Derives K4 `tools/list` tool-group visibility from a principal's persisted memberships.
 * Archived Workspaces never unlock role-specific tools (`P1b`, `AC-9.2`).
 * `USER-TICKETS` (`P16`, `ADR-049`) grants `support` scoped access solely to ticket tools.
 */
export function deriveMcpRoleCapabilities(
  memberships: readonly McpMembershipRoleInput[],
): McpRoleCapabilities {
  const active = memberships.filter((m) => !m.archived);
  const nonSupportActive = active.filter((m) => m.role !== 'support');
  const isQa = nonSupportActive.some((m) => m.role === 'qa');
  const isLeader = nonSupportActive.some((m) => MCP_LEADER_ROLES.has(m.role));
  const hasSupportActive = active.some((m) => m.role === 'support');

  return {
    hasNonSupportActiveMembership: nonSupportActive.length > 0,
    hasOnlySupportMembership: active.length > 0 && nonSupportActive.length === 0,
    isPlanner: nonSupportActive.some((m) => MCP_PLANNER_ROLES.has(m.role)),
    isDeveloper: nonSupportActive.some((m) => m.role === 'dev'),
    isQa,
    isLeader,
    canReadSupportTickets: isLeader || isQa || hasSupportActive,
    canLinkTicketBugs: isLeader || isQa,
  };
}

// ---------------------------------------------------------------------------
// Shared (all non-support roles)
// ---------------------------------------------------------------------------

export const McpGetMyWorkReportInputSchema = z
  .object({
    from: IsoDateSchema,
    to: IsoDateSchema,
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.').optional(),
    punctuality: WorkPunctualitySchema.optional(),
  })
  .strict()
  .refine((value) => value.to >= value.from, {
    message: 'to must be on or after from.',
    path: ['to'],
  })
  .refine(
    (value) =>
      (Date.parse(`${value.to}T00:00:00Z`) - Date.parse(`${value.from}T00:00:00Z`)) / 86_400_000 <
      MY_WORK_REPORT_MAX_DAYS,
    { message: `Period may not exceed ${MY_WORK_REPORT_MAX_DAYS} days.`, path: ['to'] },
  );
export type McpGetMyWorkReportInput = z.infer<typeof McpGetMyWorkReportInputSchema>;
export const McpGetMyWorkReportResultSchema = MyWorkReportSchema;

export const McpGetFeatureInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    featureId: z.string().uuid('featureId must be a valid UUID.'),
  })
  .strict();
export type McpGetFeatureInput = z.infer<typeof McpGetFeatureInputSchema>;
export const McpGetFeatureResultSchema = TaskSchema;

export const McpListSubtasksInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    featureId: z.string().uuid('featureId must be a valid UUID.'),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(100).default(50),
  })
  .strict();
export type McpListSubtasksInput = z.infer<typeof McpListSubtasksInputSchema>;
export const McpListSubtasksResultSchema = TaskListResponseSchema;

export const McpGetSubtaskInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    subtaskId: z.string().uuid('subtaskId must be a valid UUID.'),
  })
  .strict();
export type McpGetSubtaskInput = z.infer<typeof McpGetSubtaskInputSchema>;
export const McpGetSubtaskResultSchema = TaskSchema;

export const McpTaskScopeInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    taskId: z.string().uuid('taskId must be a valid UUID.'),
  })
  .strict();

export const McpGetTaskActivityInputSchema = McpTaskScopeInputSchema.extend({
  aggregateSubtasks: z.boolean().default(true),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(50),
}).strict();
export type McpGetTaskActivityInput = z.infer<typeof McpGetTaskActivityInputSchema>;
export const McpGetTaskActivityResultSchema = TaskActivityListResponseSchema;

export const McpListTaskRelationsInputSchema = McpTaskScopeInputSchema;
export type McpListTaskRelationsInput = z.infer<typeof McpListTaskRelationsInputSchema>;
export const McpListTaskRelationsResultSchema = z.object({
  workspaceId: z.string().uuid(),
  taskId: z.string().uuid(),
  relations: z.array(TaskRelationSchema),
});
export type McpListTaskRelationsResult = z.infer<typeof McpListTaskRelationsResultSchema>;

export const McpGetRequirementsWithAcInputSchema = McpTaskScopeInputSchema;
export type McpGetRequirementsWithAcInput = z.infer<typeof McpGetRequirementsWithAcInputSchema>;

export const McpTaskRequirementWithAcSchema = z.object({
  linkId: z.string().uuid(),
  requirementId: z.string().uuid(),
  linkedBy: z.string().uuid(),
  linkedAt: z.string(),
  requirement: RequirementSchema.nullable(),
  acceptanceCriteria: z.array(AcceptanceCriterionSchema),
});
export type McpTaskRequirementWithAc = z.infer<typeof McpTaskRequirementWithAcSchema>;

export const McpGetRequirementsWithAcResultSchema = z.object({
  workspaceId: z.string().uuid(),
  taskId: z.string().uuid(),
  requirements: z.array(McpTaskRequirementWithAcSchema),
});
export type McpGetRequirementsWithAcResult = z.infer<typeof McpGetRequirementsWithAcResultSchema>;

export const McpListCommentsInputSchema = McpTaskScopeInputSchema.extend({
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(50),
}).strict();
export type McpListCommentsInput = z.infer<typeof McpListCommentsInputSchema>;
export const McpListCommentsResultSchema = TaskCommentListResponseSchema;

export const McpListBlockersInputSchema = McpTaskScopeInputSchema;
export type McpListBlockersInput = z.infer<typeof McpListBlockersInputSchema>;
export const McpListBlockersResultSchema = z.object({
  workspaceId: z.string().uuid(),
  taskId: z.string().uuid(),
  blockers: z.array(TaskBlockerSchema),
});
export type McpListBlockersResult = z.infer<typeof McpListBlockersResultSchema>;

// ---------------------------------------------------------------------------
// Developer
// ---------------------------------------------------------------------------

export const McpGetDeveloperReadinessInputSchema = McpTaskScopeInputSchema;
export type McpGetDeveloperReadinessInput = z.infer<typeof McpGetDeveloperReadinessInputSchema>;
export const McpGetDeveloperReadinessResultSchema = z.object({
  workspaceId: z.string().uuid(),
  taskId: z.string().uuid(),
  featureId: z.string().uuid(),
  readiness: DeveloperReadinessSchema,
});
export type McpGetDeveloperReadinessResult = z.infer<typeof McpGetDeveloperReadinessResultSchema>;

// ---------------------------------------------------------------------------
// QA
// ---------------------------------------------------------------------------

export const McpGetQaWorkflowSummaryInputSchema = McpTaskScopeInputSchema;
export type McpGetQaWorkflowSummaryInput = z.infer<typeof McpGetQaWorkflowSummaryInputSchema>;
export const McpGetQaWorkflowSummaryResultSchema = QaWorkflowSummarySchema;

export const McpListTestCasesInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    status: TestCaseDefinitionStatusSchema.optional(),
    requirementId: z.string().uuid('requirementId must be a valid UUID.').optional(),
    search: z.string().max(200).optional(),
  })
  .strict();
export type McpListTestCasesInput = z.infer<typeof McpListTestCasesInputSchema>;
export const McpListTestCasesResultSchema = z.object({
  workspaceId: z.string().uuid(),
  testCases: z.array(TestCaseSchema),
});
export type McpListTestCasesResult = z.infer<typeof McpListTestCasesResultSchema>;

export const McpGetTestCaseInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    testCaseId: z.string().uuid('testCaseId must be a valid UUID.'),
  })
  .strict();
export type McpGetTestCaseInput = z.infer<typeof McpGetTestCaseInputSchema>;
export const McpGetTestCaseResultSchema = TestCaseSchema;

export const McpListTestRunsInputSchema = McpGetTestCaseInputSchema;
export type McpListTestRunsInput = z.infer<typeof McpListTestRunsInputSchema>;
export const McpListTestRunsResultSchema = z.object({
  workspaceId: z.string().uuid(),
  testCaseId: z.string().uuid(),
  testRuns: z.array(TestRunSchema),
});
export type McpListTestRunsResult = z.infer<typeof McpListTestRunsResultSchema>;

export const McpGetTaskTestExecutionsInputSchema = McpTaskScopeInputSchema;
export type McpGetTaskTestExecutionsInput = z.infer<typeof McpGetTaskTestExecutionsInputSchema>;
export const McpGetTaskTestExecutionsResultSchema = TaskTestExecutionWorkspaceSchema;

export const McpListTestCaseVersionsInputSchema = McpGetTestCaseInputSchema;
export type McpListTestCaseVersionsInput = z.infer<typeof McpListTestCaseVersionsInputSchema>;
export const McpListTestCaseVersionsResultSchema = z.object({
  workspaceId: z.string().uuid(),
  testCaseId: z.string().uuid(),
  versions: z.array(TestCaseVersionCoverageSummarySchema),
});
export type McpListTestCaseVersionsResult = z.infer<typeof McpListTestCaseVersionsResultSchema>;

// ---------------------------------------------------------------------------
// Leader (Owner / Admin)
// ---------------------------------------------------------------------------

const OptionalWorkspaceIdsSchema = z
  .array(z.string().uuid('Each workspaceIds entry must be a valid UUID.'))
  .max(100)
  .optional();

export const McpGetLeaderPipelineInputSchema = z
  .object({
    workspaceIds: OptionalWorkspaceIdsSchema,
    week: LeaderPipelineWeekSchema.default('current'),
  })
  .strict();
export type McpGetLeaderPipelineInput = z.infer<typeof McpGetLeaderPipelineInputSchema>;
export const McpGetLeaderPipelineResultSchema = LeaderPipelineSummarySchema;

export const McpGetLeaderTimelineInputSchema = z
  .object({
    workspaceIds: OptionalWorkspaceIdsSchema,
    startDate: DateStringSchema.optional(),
    endDate: DateStringSchema.optional(),
    specialty: z.enum(['all', 'frontend', 'backend', 'mobile', 'fullstack', 'qa']).optional(),
    assigneeId: z.string().uuid('assigneeId must be a valid UUID.').optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.endDate < data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'endDate must be on or after startDate.',
        path: ['endDate'],
      });
    }
  });
export type McpGetLeaderTimelineInput = z.infer<typeof McpGetLeaderTimelineInputSchema>;
export const McpGetLeaderTimelineResultSchema = LeaderTimelineResponseSchema;

export const McpGetLeaderQualityInputSchema = z
  .object({
    workspaceIds: OptionalWorkspaceIdsSchema,
    timeframe: LeaderMetricsTimeframeSchema.default('month'),
  })
  .strict();
export type McpGetLeaderQualityInput = z.infer<typeof McpGetLeaderQualityInputSchema>;
export const McpGetLeaderQualityResultSchema = LeaderQualityMetricsResponseSchema;

export const McpGetLeaderDigestInputSchema = z
  .object({
    workspaceIds: OptionalWorkspaceIdsSchema,
    type: z.enum(['weekly', 'monthly']).default('weekly'),
  })
  .strict();
export type McpGetLeaderDigestInput = z.infer<typeof McpGetLeaderDigestInputSchema>;
export const McpGetLeaderDigestResultSchema = LeaderReportDigestResponseSchema;

// ---------------------------------------------------------------------------
// Bug reads (P11 / Wave 2 S2: Shared AUTH-013 + QA/Leader triage-options)
// ---------------------------------------------------------------------------

export const McpBugScopeInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    bugId: z.string().uuid('bugId must be a valid UUID.'),
  })
  .strict();

export const McpListMyBugsInputSchema = ListMyBugsQuerySchema.strict();
export type McpListMyBugsInput = z.infer<typeof McpListMyBugsInputSchema>;
export const McpListMyBugsResultSchema = MyBugsResponseSchema;

export const McpListBugsInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    ...ListBugsQuerySchema.shape,
  })
  .strict();
export type McpListBugsInput = z.infer<typeof McpListBugsInputSchema>;
export const McpListBugsResultSchema = z.object({
  workspaceId: z.string().uuid(),
  bugs: z.array(BugWithContextSchema),
});
export type McpListBugsResult = z.infer<typeof McpListBugsResultSchema>;

export const McpGetBugInputSchema = McpBugScopeInputSchema;
export type McpGetBugInput = z.infer<typeof McpGetBugInputSchema>;
export const McpGetBugResultSchema = BugWithContextSchema;

export const McpGetBugTriageOptionsInputSchema = McpBugScopeInputSchema;
export type McpGetBugTriageOptionsInput = z.infer<typeof McpGetBugTriageOptionsInputSchema>;
export const McpGetBugTriageOptionsResultSchema = BugTriageOptionsSchema;

export const McpGetBugRetestHistoryInputSchema = McpBugScopeInputSchema;
export type McpGetBugRetestHistoryInput = z.infer<typeof McpGetBugRetestHistoryInputSchema>;
export const McpGetBugRetestHistoryResultSchema = BugRetestHistorySchema;

export const McpListBugActivityInputSchema = McpBugScopeInputSchema;
export type McpListBugActivityInput = z.infer<typeof McpListBugActivityInputSchema>;
export const McpListBugActivityResultSchema = z.object({
  workspaceId: z.string().uuid(),
  bugId: z.string().uuid(),
  activity: z.array(BugActivitySchema),
});
export type McpListBugActivityResult = z.infer<typeof McpListBugActivityResultSchema>;

// ---------------------------------------------------------------------------
// Task, Links, & Readiness reads (P12 / Wave 2 S3: AUTH-013, ADR-043)
// ---------------------------------------------------------------------------

export const McpListTasksInputSchema =
  TaskListQueryFieldsSchema.strict().superRefine(refineDateFilter);
export type McpListTasksInput = z.infer<typeof McpListTasksInputSchema>;
export const McpListTasksResultSchema = TaskListResponseSchema;

export const McpGetAcceptanceChecksInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    taskId: z.string().uuid('taskId must be a valid UUID.'),
  })
  .strict();
export type McpGetAcceptanceChecksInput = z.infer<typeof McpGetAcceptanceChecksInputSchema>;
export const McpGetAcceptanceChecksResultSchema = SubtaskAcceptanceChecksResponseSchema;

export const McpListTaskLinksInputSchema = McpGetAcceptanceChecksInputSchema;
export type McpListTaskLinksInput = z.infer<typeof McpListTaskLinksInputSchema>;
export const McpListTaskLinksResultSchema = z.object({
  workspaceId: z.string().uuid(),
  taskId: z.string().uuid(),
  links: z.array(TaskLinkSchema),
});
export type McpListTaskLinksResult = z.infer<typeof McpListTaskLinksResultSchema>;

export const McpFeatureTaskScopeInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    featureTaskId: z.string().uuid('featureTaskId must be a valid UUID.'),
  })
  .strict();

export const McpGetFeatureReadinessInputSchema = McpFeatureTaskScopeInputSchema;
export type McpGetFeatureReadinessInput = z.infer<typeof McpGetFeatureReadinessInputSchema>;
export const McpGetFeatureReadinessResultSchema = FeatureReadinessStateSchema;

export const McpListReadinessFindingsInputSchema = McpFeatureTaskScopeInputSchema;
export type McpListReadinessFindingsInput = z.infer<typeof McpListReadinessFindingsInputSchema>;
export const McpListReadinessFindingsResultSchema = RequirementFindingStateSchema;

export const McpGetFeatureHandoffsInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    featureTaskId: z.string().uuid('featureTaskId must be a valid UUID.'),
    ...FeatureHandoffQuerySchema.shape,
  })
  .strict();
export type McpGetFeatureHandoffsInput = z.infer<typeof McpGetFeatureHandoffsInputSchema>;
export const McpGetFeatureHandoffsResultSchema = FeatureHandoffPageSchema;

// ---------------------------------------------------------------------------
// Folders, Feature Specs & Requirements reads (P13a / Wave 2 S4a)
// ---------------------------------------------------------------------------

export const McpListFeatureSpecsInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    featureTaskId: z.string().uuid('featureTaskId must be a valid UUID.').optional(),
  })
  .strict();
export type McpListFeatureSpecsInput = z.infer<typeof McpListFeatureSpecsInputSchema>;
export const McpListFeatureSpecsResultSchema = z.object({
  workspaceId: z.string().uuid(),
  featureSpecs: z.array(FeatureSpecSchema),
});
export type McpListFeatureSpecsResult = z.infer<typeof McpListFeatureSpecsResultSchema>;

export const McpListSpecQuestionsInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    specId: z.string().uuid('specId must be a valid UUID.'),
  })
  .strict();
export type McpListSpecQuestionsInput = z.infer<typeof McpListSpecQuestionsInputSchema>;
export const McpListSpecQuestionsResultSchema = z.object({
  workspaceId: z.string().uuid(),
  specId: z.string().uuid(),
  questions: z.array(FeatureSpecQuestionSchema),
});
export type McpListSpecQuestionsResult = z.infer<typeof McpListSpecQuestionsResultSchema>;

export const McpListRequirementsInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
  })
  .strict();
export type McpListRequirementsInput = z.infer<typeof McpListRequirementsInputSchema>;
export const McpListRequirementsResultSchema = z.object({
  workspaceId: z.string().uuid(),
  requirements: z.array(RequirementSchema),
});
export type McpListRequirementsResult = z.infer<typeof McpListRequirementsResultSchema>;

export const McpGetRequirementInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    requirementId: z.string().uuid('requirementId must be a valid UUID.'),
  })
  .strict();
export type McpGetRequirementInput = z.infer<typeof McpGetRequirementInputSchema>;
export const McpGetRequirementResultSchema = RequirementDetailResponseSchema;

export const McpListAcceptanceCriteriaInputSchema = McpGetRequirementInputSchema;
export type McpListAcceptanceCriteriaInput = z.infer<typeof McpListAcceptanceCriteriaInputSchema>;
export const McpListAcceptanceCriteriaResultSchema = z.object({
  workspaceId: z.string().uuid(),
  requirementId: z.string().uuid(),
  acceptanceCriteria: z.array(AcceptanceCriterionSchema),
});
export type McpListAcceptanceCriteriaResult = z.infer<typeof McpListAcceptanceCriteriaResultSchema>;

// ---------------------------------------------------------------------------
// Product Brief, QA Documents, & Traceability reads (P13b / Wave 2 S4b)
// ---------------------------------------------------------------------------

export const McpGetProductBriefInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    taskId: z.string().uuid('taskId must be a valid UUID.'),
  })
  .strict();
export type McpGetProductBriefInput = z.infer<typeof McpGetProductBriefInputSchema>;
export const McpGetProductBriefResultSchema = ProductBriefResponseSchema;

export const McpListQaDocumentsInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    folderId: z.string().uuid('folderId must be a valid UUID.').optional(),
  })
  .strict();
export type McpListQaDocumentsInput = z.infer<typeof McpListQaDocumentsInputSchema>;
export const McpListQaDocumentsResultSchema = z.object({
  workspaceId: z.string().uuid(),
  documents: z.array(QaDocumentSchema),
});
export type McpListQaDocumentsResult = z.infer<typeof McpListQaDocumentsResultSchema>;

export const McpGetQaDocumentInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    documentId: z.string().uuid('documentId must be a valid UUID.'),
  })
  .strict();
export type McpGetQaDocumentInput = z.infer<typeof McpGetQaDocumentInputSchema>;
export const McpGetQaDocumentResultSchema = z.object({
  document: QaDocumentSchema,
  versions: z.array(QaDocumentVersionSchema),
  currentVersion: QaDocumentVersionSchema,
});
export type McpGetQaDocumentResult = z.infer<typeof McpGetQaDocumentResultSchema>;

export const McpGetWorkspaceTraceabilityInputSchema = McpListRequirementsInputSchema;
export type McpGetWorkspaceTraceabilityInput = z.infer<
  typeof McpGetWorkspaceTraceabilityInputSchema
>;
export const McpGetWorkspaceTraceabilityResultSchema = WorkspaceTraceabilitySummarySchema;

export const McpGetDeliveryTraceInputSchema = McpGetProductBriefInputSchema;
export type McpGetDeliveryTraceInput = z.infer<typeof McpGetDeliveryTraceInputSchema>;
export const McpGetDeliveryTraceResultSchema = ParentTaskDeliveryTraceSchema;

export const McpListRequirementTestCasesInputSchema = McpGetRequirementInputSchema;
export type McpListRequirementTestCasesInput = z.infer<
  typeof McpListRequirementTestCasesInputSchema
>;
export const McpListRequirementTestCasesResultSchema = z.object({
  workspaceId: z.string().uuid(),
  requirementId: z.string().uuid(),
  testCases: z.array(RequirementTestCaseSchema),
});
export type McpListRequirementTestCasesResult = z.infer<
  typeof McpListRequirementTestCasesResultSchema
>;

// ---------------------------------------------------------------------------
// QA Test Management Advanced reads (P14 / Wave 2 S5, QA-only)
// ---------------------------------------------------------------------------

export const McpListQaTestCyclesInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    ...ListQaTestCyclesQuerySchema.shape,
  })
  .strict();
export type McpListQaTestCyclesInput = z.infer<typeof McpListQaTestCyclesInputSchema>;
export const McpListQaTestCyclesResultSchema = z.object({
  workspaceId: z.string().uuid(),
  testCycles: z.array(QaTestCycleSchema),
});
export type McpListQaTestCyclesResult = z.infer<typeof McpListQaTestCyclesResultSchema>;

export const McpGetTestCaseVersionAcInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    testCaseId: z.string().uuid('testCaseId must be a valid UUID.'),
    testCaseVersionId: z.string().uuid('testCaseVersionId must be a valid UUID.'),
  })
  .strict();
export type McpGetTestCaseVersionAcInput = z.infer<typeof McpGetTestCaseVersionAcInputSchema>;
export const McpGetTestCaseVersionAcResultSchema = z.object({
  acceptanceCriterionMappings: TestCaseVersionAcceptanceCriteriaResponseSchema,
});
export type McpGetTestCaseVersionAcResult = z.infer<typeof McpGetTestCaseVersionAcResultSchema>;

export const McpGetTestCaseActivityInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    testCaseId: z.string().uuid('testCaseId must be a valid UUID.'),
  })
  .strict();
export type McpGetTestCaseActivityInput = z.infer<typeof McpGetTestCaseActivityInputSchema>;
export const McpGetTestCaseActivityResultSchema = z.object({
  workspaceId: z.string().uuid(),
  testCaseId: z.string().uuid(),
  activity: z.array(TestCaseActivitySchema),
});
export type McpGetTestCaseActivityResult = z.infer<typeof McpGetTestCaseActivityResultSchema>;

export const McpValidateTestScopeInputSchema = ValidateTestCaseScopeSchema.strict();
export type McpValidateTestScopeInput = z.infer<typeof McpValidateTestScopeInputSchema>;
export const McpValidateTestScopeResultSchema = z.object({
  workspaceId: z.string().uuid(),
  validation: TestCaseScopeValidationResultSchema,
});
export type McpValidateTestScopeResult = z.infer<typeof McpValidateTestScopeResultSchema>;

// ---------------------------------------------------------------------------
// Leader Hub Full & Workspace / Personal Operational reads (P15 / Wave 2 S6)
// ---------------------------------------------------------------------------

export const McpGetLeaderFlowInputSchema = z
  .object({
    workspaceIds: OptionalWorkspaceIdsSchema,
    timeframe: LeaderMetricsTimeframeSchema.default('month'),
  })
  .strict();
export type McpGetLeaderFlowInput = z.infer<typeof McpGetLeaderFlowInputSchema>;
export const McpGetLeaderFlowResultSchema = LeaderFlowMetricsSchema;

export const McpGetLeaderQualityBoardInputSchema = McpGetLeaderFlowInputSchema;
export type McpGetLeaderQualityBoardInput = z.infer<typeof McpGetLeaderQualityBoardInputSchema>;
export const McpGetLeaderQualityBoardResultSchema = LeaderQualityBoardSchema;

export const McpGetLeaderWorkloadInputSchema = z
  .object({
    workspaceIds: OptionalWorkspaceIdsSchema,
    weeks: z
      .union([
        z.literal(LEADER_WORKLOAD_WEEK_COUNTS[0]),
        z.literal(LEADER_WORKLOAD_WEEK_COUNTS[1]),
      ])
      .default(4),
  })
  .strict();
export type McpGetLeaderWorkloadInput = z.infer<typeof McpGetLeaderWorkloadInputSchema>;
export const McpGetLeaderWorkloadResultSchema = LeaderWorkloadSchema;

export const McpGetLeaderBlockersInputSchema = z
  .object({
    workspaceIds: OptionalWorkspaceIdsSchema,
  })
  .strict();
export type McpGetLeaderBlockersInput = z.infer<typeof McpGetLeaderBlockersInputSchema>;
export const McpGetLeaderBlockersResultSchema = LeaderBlockerBoardSchema;

export const McpGetLeaderFeatureInputSchema = z
  .object({
    featureId: z.string().uuid('featureId must be a valid UUID.'),
  })
  .strict();
export type McpGetLeaderFeatureInput = z.infer<typeof McpGetLeaderFeatureInputSchema>;
export const McpGetLeaderFeatureResultSchema = LeaderFeatureDetailSchema;

export const McpGetLeaderTeamReportInputSchema = z
  .object({
    workspaceIds: OptionalWorkspaceIdsSchema,
    period: LeaderTeamReportPeriodSchema.default('weekly'),
    date: IsoDateSchema.optional(),
  })
  .strict();
export type McpGetLeaderTeamReportInput = z.infer<typeof McpGetLeaderTeamReportInputSchema>;
export const McpGetLeaderTeamReportResultSchema = LeaderTeamReportSchema;

export const McpGetEffortBaselineInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
  })
  .strict();
export type McpGetEffortBaselineInput = z.infer<typeof McpGetEffortBaselineInputSchema>;
export const McpGetEffortBaselineResultSchema = EffortBaselineSchema;

export const McpGetWorkspaceInputSchema = McpGetEffortBaselineInputSchema;
export type McpGetWorkspaceInput = z.infer<typeof McpGetWorkspaceInputSchema>;
export const McpGetWorkspaceResultSchema = WorkspaceWithRoleSchema;

export const McpListWorkspaceActivitiesInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    entityType: WorkspaceActivityEntityTypeSchema.optional(),
    actorId: z.string().uuid('actorId must be a valid UUID.').optional(),
    startDate: DateStringSchema.optional(),
    endDate: DateStringSchema.optional(),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(100).default(50),
  })
  .strict()
  .superRefine(refineDateFilter);
export type McpListWorkspaceActivitiesInput = z.infer<typeof McpListWorkspaceActivitiesInputSchema>;
export const McpListWorkspaceActivitiesResultSchema = WorkspaceActivityListResponseSchema;

export const McpGetQaAssuranceRolloutInputSchema = McpGetEffortBaselineInputSchema;
export type McpGetQaAssuranceRolloutInput = z.infer<typeof McpGetQaAssuranceRolloutInputSchema>;
export const McpGetQaAssuranceRolloutResultSchema = QaAssuranceRolloutSettingsSchema;

export const McpGetWorkCalendarInputSchema = McpGetEffortBaselineInputSchema;
export type McpGetWorkCalendarInput = z.infer<typeof McpGetWorkCalendarInputSchema>;
export const McpGetWorkCalendarResultSchema = WorkCalendarSchema;

export const McpListTaskAttachmentsInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    taskId: z.string().uuid('taskId must be a valid UUID.'),
  })
  .strict();
export type McpListTaskAttachmentsInput = z.infer<typeof McpListTaskAttachmentsInputSchema>;
export const McpListTaskAttachmentsResultSchema = TaskAttachmentListResponseSchema;

export const McpGetMyCapacityInputSchema = z.object({}).strict();
export type McpGetMyCapacityInput = z.infer<typeof McpGetMyCapacityInputSchema>;
export const McpGetMyCapacityResultSchema = UserCapacitySchema;

export const McpListNotificationsInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.').optional(),
    unreadOnly: z.boolean().optional(),
    type: NotificationTypeSchema.optional(),
    limit: z.number().int().min(1).max(100).default(20),
    offset: z.number().int().min(0).default(0),
  })
  .strict();
export type McpListNotificationsInput = z.infer<typeof McpListNotificationsInputSchema>;
export const McpListNotificationsResultSchema = ListNotificationsResponseSchema;

// ---------------------------------------------------------------------------
// Wave 2 P16 (`REQ-16`, `ADR-049`): USER-TICKETS reads (owner/admin/qa/support)
// ---------------------------------------------------------------------------

export const McpListTicketsInputSchema = ListTicketsQuerySchema.extend({
  workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
  status: TicketStatusSchema.optional(),
  channel: TicketChannelSchema.optional(),
}).strict();
export type McpListTicketsInput = z.infer<typeof McpListTicketsInputSchema>;
export const McpListTicketsResultSchema = TicketListResponseSchema;

export const McpGetTicketInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    number: z.number().int().positive('number must be a positive integer.'),
  })
  .strict();
export type McpGetTicketInput = z.infer<typeof McpGetTicketInputSchema>;
export const McpGetTicketResultSchema = TicketDetailSchema;

// ---------------------------------------------------------------------------
// QA-KPI-DATA KD-P3 (RELEASE-005, AI-021): read-only product Releases
// ---------------------------------------------------------------------------

export const McpListReleasesInputSchema = ListReleasesQuerySchema.extend({
  workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
}).strict();
export type McpListReleasesInput = z.infer<typeof McpListReleasesInputSchema>;
export const McpListReleasesResultSchema = ListReleasesResponseSchema;

export const McpGetReleaseInputSchema = z
  .object({
    workspaceId: z.string().uuid('workspaceId must be a valid UUID.'),
    releaseId: z.string().uuid('releaseId must be a valid UUID.'),
  })
  .strict();
export type McpGetReleaseInput = z.infer<typeof McpGetReleaseInputSchema>;
export const McpGetReleaseResultSchema = ReleaseDetailSchema;
