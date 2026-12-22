import { fromJsonSchema, type CallToolResult, type McpServer } from '@modelcontextprotocol/server';
import { UUID_PROP } from './mcpValidation.js';
import {
  AcceptanceCriterionStatusSchema,
  BUG_SEVERITY_KPI_LABELS,
  BugEnvironmentSchema,
  BugEscapeCauseSchema,
  BugScopeSchema,
  BugSeveritySchema,
  BugSourceSchema,
  BugStatusSchema,
  CanonicalTestCaseTypeSchema,
  DeliveryAreaSchema,
  FeatureReadinessConcernSeveritySchema,
  FeatureReadinessRecommendationSchema,
  FeatureSpecSectionSchema,
  MCP_WRITE_TOOL_VISIBILITY,
  NON_BRIEF_QA_DOC_TYPES,
  ProductBriefStatusSchema,
  RequirementFindingCategorySchema,
  RequirementFindingCauseSchema,
  RequirementFindingSeveritySchema,
  RequirementStatusSchema,
  TaskBlockerCategorySchema,
  TaskCommentHandoffKindSchema,
  TaskEffortSchema,
  TaskLinkTypeSchema,
  TaskPrioritySchema,
  TASK_DESCRIPTION_MAX_LENGTH,
  TaskRelationTypeSchema,
  TaskStatusSchema,
  TestCaseDefinitionStatusSchema,
  TestCasePrioritySchema,
  TestCaseScenarioKindSchema,
  TestCaseSourceSchema,
  TestCaseStatusSchema,
  TestCaseTypeSchema,
  TestCaseVersionAcceptanceCriterionMappingStatusSchema,
  TestResultStatusSchema,
  TicketChannelSchema,
  TicketNoteKindSchema,
  TicketStatusSchema,
  type McpRoleCapabilities,
} from '@qlick/contracts';
import type { McpMutationOptions } from './mcpGuards.js';
import {
  addBugEvidenceLinkMcp,
  addCommentMcp,
  addMyTimeOffMcp,
  addQaDocumentVersionMcp,
  addTaskLinkMcp,
  addTestEvidenceLinkMcp,
  addTicketNoteMcp,
  answerSpecQuestionMcp,
  applyFeatureSpecMcp,
  archiveFolderMcp,
  bulkCorrectTaskRequirementsMcp,
  claimSubtaskMcp,
  clarifyReadinessFindingMcp,
  completeQaReviewMcp,
  completeTaskMcp,
  convertTicketToBugMcp,
  createAcceptanceCriterionMcp,
  createBugMcp,
  createFeatureSpecMcp,
  createFolderMcp,
  createQaDocumentMcp,
  createQaTestCycleMcp,
  createReadinessFindingMcp,
  createRequirementMcp,
  createRequirementTestCaseMcp,
  createSubtaskMcp,
  createTaskMcp,
  createTaskRelationMcp,
  createTestCaseMcp,
  createTicketMcp,
  linkTicketBugMcp,
  markAcceptanceCheckMcp,
  markAllNotificationsReadMcp,
  markNotificationReadMcp,
  markPrdReceivedMcp,
  markPrdReviewedMcp,
  moveFolderMcp,
  moveTaskMcp,
  openBlockerMcp,
  reassignSubtaskMcp,
  recordBugResolutionMcp,
  recordBugRetestMcp,
  recordTestResultMcp,
  releaseSubtaskMcp,
  remindPoMcp,
  reopenBugMcp,
  resolveBlockerMcp,
  resolveReadinessFindingMcp,
  startBugRetestRunMcp,
  startTestRunMcp,
  submitReadinessReviewMcp,
  triageBugMcp,
  triageReadinessFindingMcp,
  updateAcceptanceCriterionMcp,
  updateBugKpiFieldsMcp,
  updateBugMcp,
  updateCommentMcp,
  updateFeatureSpecSectionMcp,
  updateFolderMcp,
  updateMyCapacityMcp,
  updateProductBriefMcp,
  updateRequirementMcp,
  updateRequirementTestCaseMcp,
  updateSubtaskStatusMcp,
  updateTaskLinkMcp,
  updateTaskMcp,
  updateTestCaseMcp,
  updateTestCaseVersionAcMcp,
  updateTicketStatusMcp,
} from './mcpWriteService.js';

type JsonSchema = Record<string, unknown>;

/** QA-KPI-DATA D1: stored severity values with their KPI 2027 names, for tool descriptions. */
const SEVERITY_LABEL_HINT = BugSeveritySchema.options
  .map((value) => `${value} = ${BUG_SEVERITY_KPI_LABELS[value]}`)
  .join(', ');
const SCOPE_PROP = (description: string) => ({
  type: 'string',
  enum: [...BugScopeSchema.options],
  description,
});
const CRITICAL_RISK_PROP = {
  type: 'boolean',
  description:
    'Whether this Test Case covers a critical risk agreed for the Feature (QA-012; default false)',
};
type GuardedRunner = (run: () => Promise<unknown>) => Promise<CallToolResult>;

const WRITE_NON_IDEMPOTENT = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};

const WRITE_IDEMPOTENT = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const NULLABLE_UUID_PROP = (description: string) => ({
  anyOf: [{ type: 'string', format: 'uuid' }, { type: 'null' }],
  description,
});

const NULLABLE_STRING_PROP = (maxLength: number, description: string) => ({
  anyOf: [{ type: 'string', maxLength }, { type: 'null' }],
  description,
});

const EVIDENCE_LINKS_ARRAY_PROP = (description: string): JsonSchema => ({
  type: 'array',
  maxItems: 20,
  items: {
    type: 'object',
    properties: {
      url: { type: 'string', format: 'uri', description: 'HTTPS evidence URL' },
      label: { anyOf: [{ type: 'string', maxLength: 255 }, { type: 'null' }] },
    },
    required: ['url'],
    additionalProperties: false,
  },
  description,
});

interface WriteToolSpec {
  name: string;
  title: string;
  description: string;
  annotations: typeof WRITE_NON_IDEMPOTENT | typeof WRITE_IDEMPOTENT;
  schema: JsonSchema;
  run: (
    userId: string,
    args: Record<string, unknown>,
    options?: McpMutationOptions,
  ) => Promise<unknown>;
}

const MCP_WRITE_TOOL_SPECS: readonly WriteToolSpec[] = [
  {
    name: 'add_comment',
    title: 'Add comment on a Feature or Subtask',
    description:
      'Post a comment or one-level reply on a Task (use for PR links or handoff updates). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Target Feature or Subtask id'),
        body: { type: 'string', minLength: 1, maxLength: 5000, description: 'Comment text' },
        parentCommentId: {
          anyOf: [{ type: 'string', format: 'uuid' }, { type: 'null' }],
          description: 'Optional root comment id when replying',
        },
        handoffKind: {
          anyOf: [
            { type: 'string', enum: [...TaskCommentHandoffKindSchema.options] },
            { type: 'null' },
          ],
          description: 'Optional handoff label',
        },
        mentionedUserIds: {
          type: 'array',
          items: { type: 'string', format: 'uuid' },
          description: 'Optional non-support active Workspace member ids mentioned',
        },
      },
      required: ['workspaceId', 'taskId', 'body'],
      additionalProperties: false,
    },
    run: addCommentMcp,
  },
  {
    name: 'open_blocker',
    title: 'Open blocker on a Feature or Subtask',
    description:
      'Record a blocker with category and active PIC member without mutating task status (ADR-045). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Blocked Feature or Subtask id'),
        category: {
          type: 'string',
          enum: [...TaskBlockerCategorySchema.options],
          description: 'Blocker category',
        },
        description: {
          type: 'string',
          minLength: 3,
          maxLength: 1000,
          description: 'Clear description of the blocker (min 3 characters)',
        },
        picUserId: UUID_PROP('Active non-support Workspace member responsible as PIC'),
      },
      required: ['workspaceId', 'taskId', 'category', 'description', 'picUserId'],
      additionalProperties: false,
    },
    run: openBlockerMcp,
  },
  {
    name: 'resolve_blocker',
    title: 'Resolve an open blocker',
    description:
      'Resolve an open blocker (allowed for blocker opener, PIC, or Planner). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Feature or Subtask id'),
        blockerId: UUID_PROP('Blocker id'),
        resolutionNote: {
          type: 'string',
          maxLength: 1000,
          description: 'Optional resolution note',
        },
      },
      required: ['workspaceId', 'taskId', 'blockerId'],
      additionalProperties: false,
    },
    run: resolveBlockerMcp,
  },
  {
    name: 'update_subtask_status',
    title: 'Update Subtask status',
    description:
      'Transition a Subtask status using backend policy (Developers: todo→in_progress→in_review, changes_requested→in_progress; QA: review/execution transitions). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        subtaskId: UUID_PROP('Subtask id'),
        status: {
          type: 'string',
          enum: [...TaskStatusSchema.options],
          description: 'Target Subtask status',
        },
        reviewNotes: {
          anyOf: [{ type: 'string', maxLength: 5000 }, { type: 'null' }],
          description: 'Required when QA transitions a subtask to changes_requested',
        },
      },
      required: ['workspaceId', 'subtaskId', 'status'],
      additionalProperties: false,
    },
    run: updateSubtaskStatusMcp,
  },
  {
    name: 'claim_subtask',
    title: 'Claim open Subtask',
    description:
      'Claim an open Subtask matching your deliveryArea and specialty (ADR-038; requires optimistic expectedUpdatedAt). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        subtaskId: UUID_PROP('Open Subtask id'),
        expectedUpdatedAt: {
          type: 'string',
          format: 'date-time',
          description: 'Subtask updatedAt ISO timestamp for optimistic concurrency check',
        },
      },
      required: ['workspaceId', 'subtaskId', 'expectedUpdatedAt'],
      additionalProperties: false,
    },
    run: claimSubtaskMcp,
  },
  {
    name: 'release_subtask',
    title: 'Release Subtask to open queue',
    description:
      'Planner-only (ADR-038): release an assigned Subtask back to the open claim queue while preserving status. Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        subtaskId: UUID_PROP('Assigned Subtask id'),
        expectedUpdatedAt: {
          type: 'string',
          format: 'date-time',
          description: 'Subtask updatedAt ISO timestamp for optimistic concurrency check',
        },
      },
      required: ['workspaceId', 'subtaskId', 'expectedUpdatedAt'],
      additionalProperties: false,
    },
    run: releaseSubtaskMcp,
  },
  {
    name: 'reassign_subtask',
    title: 'Reassign Subtask to matching member',
    description:
      'Planner-only (ADR-038): assign an open or assigned Subtask to an active member matching its deliveryArea. Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        subtaskId: UUID_PROP('Subtask id'),
        assigneeId: UUID_PROP('Target active Workspace member id'),
        expectedUpdatedAt: {
          type: 'string',
          format: 'date-time',
          description: 'Subtask updatedAt ISO timestamp for optimistic concurrency check',
        },
      },
      required: ['workspaceId', 'subtaskId', 'assigneeId', 'expectedUpdatedAt'],
      additionalProperties: false,
    },
    run: reassignSubtaskMcp,
  },
  {
    name: 'mark_acceptance_check',
    title: 'Toggle Subtask Acceptance Criterion check',
    description:
      'Check or uncheck a linked Acceptance Criterion on a Subtask (assigned Developer, Owner, or Admin). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        subtaskId: UUID_PROP('Subtask id'),
        criterionId: UUID_PROP('Linked Acceptance Criterion id'),
        checked: { type: 'boolean', description: 'True to mark checked, false to uncheck' },
      },
      required: ['workspaceId', 'subtaskId', 'criterionId', 'checked'],
      additionalProperties: false,
    },
    run: markAcceptanceCheckMcp,
  },
  {
    name: 'submit_readiness_review',
    title: 'Submit Feature Readiness Review',
    description:
      'Submit a Development or QA Feature Readiness Review (dev or qa assigned to a matching Subtask on the Feature). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        featureTaskId: UUID_PROP('Parent Feature Task id'),
        recommendation: {
          type: 'string',
          enum: [...FeatureReadinessRecommendationSchema.options],
          description: 'Readiness assessment recommendation',
        },
        notes: {
          type: 'string',
          minLength: 1,
          maxLength: 10000,
          description: 'Review justification notes',
        },
        concernSeverity: {
          anyOf: [
            { type: 'string', enum: [...FeatureReadinessConcernSeveritySchema.options] },
            { type: 'null' },
          ],
          description: 'Required when recommendation is changes_requested; disallowed for ready',
        },
      },
      required: ['workspaceId', 'featureTaskId', 'recommendation', 'notes'],
      additionalProperties: false,
    },
    run: submitReadinessReviewMcp,
  },
  {
    name: 'record_bug_resolution',
    title: 'Record Developer Bug Resolution Event',
    description:
      'Assigned Developer resolves an in_progress or reopened Bug with candidateFingerprint, notes, and optional HTTPS resolution evidence links. Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        bugId: UUID_PROP('Bug id assigned to you'),
        candidateFingerprint: {
          type: 'string',
          minLength: 1,
          maxLength: 255,
          description: 'Candidate commit, build, or artifact fingerprint for retest',
        },
        resolutionNotes: {
          type: 'string',
          minLength: 1,
          maxLength: 20000,
          description: 'Root cause and fix details',
        },
        evidenceLinks: EVIDENCE_LINKS_ARRAY_PROP(
          'Optional HTTPS resolution evidence links (max 20)',
        ),
      },
      required: ['workspaceId', 'bugId', 'candidateFingerprint', 'resolutionNotes'],
      additionalProperties: false,
    },
    run: recordBugResolutionMcp,
  },
  {
    name: 'add_bug_evidence_link',
    title: 'Attach triage evidence link to Bug',
    description:
      'Attach a standalone HTTPS triage evidence link to a Bug (Owner, Admin, or QA; Developers attach resolution evidence inside record_bug_resolution). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        bugId: UUID_PROP('Bug id'),
        url: { type: 'string', format: 'uri', description: 'HTTPS evidence URL' },
        label: { anyOf: [{ type: 'string', maxLength: 255 }, { type: 'null' }] },
      },
      required: ['workspaceId', 'bugId', 'url'],
      additionalProperties: false,
    },
    run: addBugEvidenceLinkMcp,
  },
  // -------------------------------------------------------------------------
  // P8b — QA Test Management & Bug Lifecycle
  // -------------------------------------------------------------------------
  {
    name: 'create_qa_test_cycle',
    title: 'Create QA Test Cycle for Candidate',
    description:
      'Start a scoped QA Test Cycle for an assigned QA Subtask (ensures a Readiness Baseline exists and supersedes older open cycles). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        featureTaskId: UUID_PROP('Parent Feature Task id'),
        qaSubtaskId: UUID_PROP('Assigned QA Subtask id'),
        candidateFingerprint: {
          type: 'string',
          minLength: 1,
          maxLength: 255,
          description: 'Build/commit fingerprint under test',
        },
        build: { type: 'string', minLength: 1, maxLength: 100, description: 'Build version' },
        environment: {
          type: 'string',
          minLength: 1,
          maxLength: 100,
          description: 'Execution environment label',
        },
      },
      required: [
        'workspaceId',
        'featureTaskId',
        'qaSubtaskId',
        'candidateFingerprint',
        'build',
        'environment',
      ],
      additionalProperties: false,
    },
    run: createQaTestCycleMcp,
  },
  {
    name: 'create_test_case',
    title: 'Create Test Case',
    description:
      'Create a QA Test Case linked to one or more Requirements; pass qaSubtaskId to auto-activate within your assigned QA Subtask scope, or omit for draft. Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        title: { type: 'string', minLength: 1, maxLength: 255, description: 'Test Case title' },
        requirementIds: {
          type: 'array',
          items: { type: 'string', format: 'uuid' },
          minItems: 1,
          maxItems: 100,
          description: 'Linked Requirement ids',
        },
        qaSubtaskId: UUID_PROP('Optional assigned QA Subtask id to auto-activate directly'),
        externalReference: NULLABLE_STRING_PROP(100, 'Optional external Test Case key'),
        description: NULLABLE_STRING_PROP(10000, 'Optional Test Case description'),
        testType: {
          type: 'string',
          enum: [...CanonicalTestCaseTypeSchema.options],
          description: 'Test type (default manual)',
        },
        priority: {
          type: 'string',
          enum: [...TestCasePrioritySchema.options],
          description: 'Priority (default medium)',
        },
        status: {
          type: 'string',
          enum: [...TestCaseDefinitionStatusSchema.options],
          description: 'Optional status (only draft without qaSubtaskId)',
        },
        preconditions: NULLABLE_STRING_PROP(10000, 'Optional preconditions'),
        steps: {
          type: 'array',
          items: { type: 'string', minLength: 1, maxLength: 2000 },
          maxItems: 100,
          description: 'Ordered test steps',
        },
        expectedResult: NULLABLE_STRING_PROP(10000, 'Expected verification outcome'),
        testData: NULLABLE_STRING_PROP(10000, 'Optional test data specification'),
        scenarioKind: {
          type: 'string',
          enum: [...TestCaseScenarioKindSchema.options],
          description: 'Scenario classification (default positive)',
        },
        criticalRisk: CRITICAL_RISK_PROP,
        source: {
          type: 'string',
          enum: [...TestCaseSourceSchema.options],
          description: 'Source (default native)',
        },
      },
      required: ['workspaceId', 'title', 'requirementIds'],
      additionalProperties: false,
    },
    run: createTestCaseMcp,
  },
  {
    name: 'update_test_case',
    title: 'Update Test Case',
    description:
      'Update a Test Case (same rules as the app: definition changes create a new revision; QA lifecycle transitions follow the review flow), including the criticalRisk flag. Never writes KPI figures (AI-021). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        testCaseId: UUID_PROP('Test Case id'),
        qaSubtaskId: UUID_PROP('Optional assigned QA Subtask id for direct activation scope'),
        externalReference: NULLABLE_STRING_PROP(100, 'External Test Case key'),
        title: { type: 'string', minLength: 1, maxLength: 255, description: 'Test Case title' },
        description: NULLABLE_STRING_PROP(10000, 'Test Case description'),
        testType: { type: 'string', enum: [...CanonicalTestCaseTypeSchema.options] },
        priority: { type: 'string', enum: [...TestCasePrioritySchema.options] },
        status: {
          type: 'string',
          enum: [...TestCaseDefinitionStatusSchema.options],
          description: 'Lifecycle transition; cannot be combined with definition changes',
        },
        preconditions: NULLABLE_STRING_PROP(10000, 'Preconditions'),
        steps: {
          type: 'array',
          items: { type: 'string', minLength: 1, maxLength: 2000 },
          maxItems: 100,
          description: 'Ordered test steps (replaces the list)',
        },
        expectedResult: NULLABLE_STRING_PROP(10000, 'Expected verification outcome'),
        testData: NULLABLE_STRING_PROP(10000, 'Test data specification (dummy data only)'),
        scenarioKind: { type: 'string', enum: [...TestCaseScenarioKindSchema.options] },
        criticalRisk: CRITICAL_RISK_PROP,
        requirementIds: {
          type: 'array',
          items: { type: 'string', format: 'uuid' },
          minItems: 1,
          maxItems: 100,
          description: 'Linked Requirement ids (replaces the list)',
        },
      },
      required: ['workspaceId', 'testCaseId'],
      additionalProperties: false,
    },
    run: updateTestCaseMcp,
  },
  {
    name: 'start_test_run',
    title: 'Start Scoped Test Run',
    description:
      'Start a scoped QA Test Run for an active Test Case revision inside an in_progress QA Test Cycle (requires Developer work in review/done per ADR-041). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        testCaseId: UUID_PROP('Active Test Case id'),
        featureTaskId: UUID_PROP('Parent Feature Task id matching the Test Cycle'),
        qaSubtaskId: UUID_PROP('Assigned QA Subtask id matching the Test Cycle'),
        testCycleId: UUID_PROP('In-progress QA Test Cycle id'),
        testCaseVersionId: UUID_PROP('Active Test Case revision id'),
        candidateFingerprint: {
          type: 'string',
          minLength: 1,
          maxLength: 255,
          description: 'Must match the selected Test Cycle candidateFingerprint',
        },
        build: {
          type: 'string',
          minLength: 1,
          maxLength: 100,
          description: 'Must match the selected Test Cycle build',
        },
        environment: {
          type: 'string',
          minLength: 1,
          maxLength: 100,
          description: 'Must match the selected Test Cycle environment',
        },
      },
      required: [
        'workspaceId',
        'testCaseId',
        'featureTaskId',
        'qaSubtaskId',
        'testCycleId',
        'testCaseVersionId',
        'candidateFingerprint',
        'build',
        'environment',
      ],
      additionalProperties: false,
    },
    run: startTestRunMcp,
  },
  {
    name: 'record_test_result',
    title: 'Record Immutable Test Result',
    description:
      'Record the final immutable Test Result for an in_progress Test Run, sealing its initial Evidence Manifest (scoped passed/failed/blocked require previewable image/video evidence; failed/blocked require actualResult; skipped requires notes). Automatically finalizes contextual Bug retests. Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        testCaseId: UUID_PROP('Test Case id'),
        testRunId: UUID_PROP('In-progress Test Run id'),
        status: {
          type: 'string',
          enum: [...TestResultStatusSchema.options],
          description: 'Final Test Result outcome',
        },
        actualResult: NULLABLE_STRING_PROP(10000, 'Required when status is failed or blocked'),
        notes: NULLABLE_STRING_PROP(10000, 'Execution notes (required when scoped run is skipped)'),
        stepResults: {
          type: 'array',
          maxItems: 100,
          items: {
            type: 'object',
            properties: {
              index: { type: 'integer', minimum: 0, maximum: 999 },
              checked: { type: 'boolean' },
            },
            required: ['index', 'checked'],
            additionalProperties: false,
          },
          description: 'Per-step verification checks',
        },
        browser: NULLABLE_STRING_PROP(100, 'Browser used during test'),
        device: NULLABLE_STRING_PROP(100, 'Device or viewport used during test'),
        evidenceAttachmentIds: {
          type: 'array',
          items: { type: 'string', format: 'uuid' },
          maxItems: 20,
          description: 'Optional QA evidence TaskAttachment ids already uploaded to this Feature',
        },
        evidenceLinks: EVIDENCE_LINKS_ARRAY_PROP(
          'Optional HTTPS evidence links (e.g. Loom/YouTube/Vimeo/Drive previewable video links or allowlisted images)',
        ),
      },
      required: ['workspaceId', 'testCaseId', 'testRunId', 'status'],
      additionalProperties: false,
    },
    run: recordTestResultMcp,
  },
  {
    name: 'add_test_evidence_link',
    title: 'Add Supplemental Evidence Link to Sealed Result',
    description:
      'Append a new HTTPS evidence link and reason onto a finalized Test Result, sealing an append-only supplement Evidence Manifest. Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        testCaseId: UUID_PROP('Test Case id'),
        testRunId: UUID_PROP('Finalized Test Run id'),
        url: { type: 'string', format: 'uri', description: 'HTTPS evidence URL' },
        label: { anyOf: [{ type: 'string', maxLength: 255 }, { type: 'null' }] },
        reason: {
          type: 'string',
          minLength: 1,
          maxLength: 2000,
          description: 'Non-empty audit reason for supplementing the sealed result',
        },
      },
      required: ['workspaceId', 'testCaseId', 'testRunId', 'url', 'reason'],
      additionalProperties: false,
    },
    run: addTestEvidenceLinkMcp,
  },
  {
    name: 'create_bug',
    title: 'Create Bug Report',
    description:
      'Create a Bug on a root Feature. Owner/Admin/QA open Bugs from qa_test/production/user_ticket (with requirementId and Developer assigneeId); Developers may only pass source=dev_finding (stored as needs_triage per ADR-048/AUTH-013). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        featureTaskId: UUID_PROP('Root Feature Task id'),
        title: { type: 'string', minLength: 1, maxLength: 255, description: 'Bug title' },
        reproductionDetails: {
          type: 'string',
          minLength: 1,
          maxLength: 20000,
          description: 'Clear reproduction steps, expected vs actual behavior',
        },
        severity: {
          type: 'string',
          enum: [...BugSeveritySchema.options],
          description: `Bug severity (default high; KPI names: ${SEVERITY_LABEL_HINT})`,
        },
        scope: SCOPE_PROP(
          'Release scope (QA-012): required unless source is dev_finding, where QA sets it at triage',
        ),
        environment: {
          type: 'string',
          enum: [...BugEnvironmentSchema.options],
          description: 'Observed environment (default staging)',
        },
        source: {
          type: 'string',
          enum: [...BugSourceSchema.options],
          description: 'Bug origin (Developers must pass dev_finding)',
        },
        requirementId: NULLABLE_UUID_PROP(
          'Requirement id scoped to the Feature (required for qa_test/dev_finding when accepted)',
        ),
        assigneeId: NULLABLE_UUID_PROP('Developer assignee user id (required unless dev_finding)'),
        testResultId: NULLABLE_UUID_PROP(
          'Optional failed or blocked Test Result id covering the Requirement',
        ),
        releaseId: NULLABLE_UUID_PROP(
          'Optional approved non-cancelled ReleaseDecision id (production source only)',
        ),
      },
      required: ['workspaceId', 'featureTaskId', 'title', 'reproductionDetails'],
      additionalProperties: false,
    },
    run: createBugMcp,
  },
  {
    name: 'triage_bug',
    title: 'Triage Developer Finding Bug',
    description:
      'Owner, Admin, or QA triages a needs_triage Bug (`accept` with severity + scope + Developer assigneeId + requirementId; `duplicate` with duplicateOfBugId; or `not_a_bug` with note). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        bugId: UUID_PROP('needs_triage Bug id'),
        outcome: {
          type: 'string',
          enum: ['accept', 'duplicate', 'not_a_bug'],
          description: 'Triage decision',
        },
        severity: {
          type: 'string',
          enum: [...BugSeveritySchema.options],
          description: `Required when outcome is accept (KPI names: ${SEVERITY_LABEL_HINT})`,
        },
        scope: SCOPE_PROP('Release scope (QA-012); required when outcome is accept'),
        assigneeId: UUID_PROP('Developer assignee id (required when outcome is accept)'),
        requirementId: NULLABLE_UUID_PROP(
          'Feature-scoped Requirement id (required for dev_finding/qa_test when outcome is accept)',
        ),
        duplicateOfBugId: UUID_PROP(
          'Accepted original Bug id on the same Feature (required when outcome is duplicate)',
        ),
        note: {
          type: 'string',
          minLength: 1,
          maxLength: 2000,
          description: 'Optional for duplicate; required when outcome is not_a_bug',
        },
      },
      required: ['workspaceId', 'bugId', 'outcome'],
      additionalProperties: false,
    },
    run: triageBugMcp,
  },
  {
    name: 'start_bug_retest_run',
    title: 'Start Contextual Bug Retest Run',
    description:
      'Create or reuse the contextual QA Test Run bound to a resolved Bug resolution candidateFingerprint inside an active matching Test Cycle. Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        bugId: UUID_PROP('Resolved Bug id ready for QA retest'),
      },
      required: ['workspaceId', 'bugId'],
      additionalProperties: false,
    },
    run: startBugRetestRunMcp,
  },
  {
    name: 'record_bug_retest',
    title: 'Record Bug Retest Attempt',
    description:
      'Idempotently record or retrieve the Bug Retest Attempt (verified or reopened) linked to a finalized contextual retest Test Result. Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        bugId: UUID_PROP('Resolved Bug id'),
        testResultId: UUID_PROP('Sealed contextual retest Test Result id'),
      },
      required: ['workspaceId', 'bugId', 'testResultId'],
      additionalProperties: false,
    },
    run: recordBugRetestMcp,
  },
  {
    name: 'reopen_bug',
    title: 'Reopen Verified Bug',
    description:
      'Owner, Admin, or QA reopens a verified Bug with a mandatory audit reason when regression reappears. Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        bugId: UUID_PROP('Verified Bug id'),
        reason: {
          type: 'string',
          minLength: 1,
          maxLength: 2000,
          description: 'Audit reason for reopening the verified Bug',
        },
      },
      required: ['workspaceId', 'bugId', 'reason'],
      additionalProperties: false,
    },
    run: reopenBugMcp,
  },
  {
    name: 'update_bug',
    title: 'Update Bug',
    description:
      'Update Bug fields (Owner/Admin/QA: assigneeId, title, severity, scope, reproductionDetails, status, resolutionNotes; assigned Developer: only status=in_progress or resolutionNotes). Use record_bug_resolution to resolve, and record_bug_retest/reopen_bug for verified/reopened transitions. Never writes KPI figures (AI-021). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        bugId: UUID_PROP('Target Bug id'),
        assigneeId: UUID_PROP('Reassigned Developer user id (Owner/Admin/QA only)'),
        title: { type: 'string', minLength: 1, maxLength: 255, description: 'Updated Bug title' },
        severity: {
          type: 'string',
          enum: [...BugSeveritySchema.options],
          description: `Updated severity (${SEVERITY_LABEL_HINT})`,
        },
        scope: SCOPE_PROP('Release scope (QA-012): in_scope or out_of_scope'),
        reproductionDetails: {
          type: 'string',
          minLength: 1,
          maxLength: 20000,
          description: 'Updated reproduction details',
        },
        status: {
          type: 'string',
          enum: [...BugStatusSchema.options],
          description:
            'Allowed non-milestone status transition per bugPolicy (e.g. Dev open/reopened -> in_progress)',
        },
        resolutionNotes: NULLABLE_STRING_PROP(20000, 'Developer resolution notes'),
      },
      required: ['workspaceId', 'bugId'],
      additionalProperties: false,
    },
    run: updateBugMcp,
  },
  {
    name: 'create_task',
    title: 'Create Root Feature Task',
    description:
      'Create a new root Feature task in an active Workspace (Owner, Admin, Product Owner, or QA; startDate and dueDate must be paired). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        folderId: NULLABLE_UUID_PROP('Optional Work Folder id'),
        title: { type: 'string', minLength: 1, maxLength: 200, description: 'Feature title' },
        description: {
          type: 'string',
          maxLength: TASK_DESCRIPTION_MAX_LENGTH,
          description: 'Optional Feature description',
        },
        status: {
          type: 'string',
          enum: [...TaskStatusSchema.options],
          description: 'Initial status (default todo)',
        },
        priority: {
          type: 'string',
          enum: [...TaskPrioritySchema.options],
          description: 'Priority level (default medium)',
        },
        startDate: NULLABLE_STRING_PROP(10, 'Start date (YYYY-MM-DD, paired with dueDate)'),
        dueDate: NULLABLE_STRING_PROP(10, 'Due date (YYYY-MM-DD, paired with startDate)'),
        position: { type: 'integer', minimum: 0, description: 'Optional list order position' },
      },
      required: ['workspaceId', 'title'],
      additionalProperties: false,
    },
    run: createTaskMcp,
  },
  {
    name: 'create_subtask',
    title: 'Create Feature Subtask',
    description:
      'Create a direct Subtask under a root Feature (Planner only: Owner, Admin, Product Owner; requires deliveryArea, and effort when scheduled). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        parentTaskId: UUID_PROP('Parent Feature id'),
        deliveryArea: {
          type: 'string',
          enum: [...DeliveryAreaSchema.options],
          description: 'Subtask delivery area (frontend, backend, mobile, fullstack, qa)',
        },
        effort: {
          anyOf: [{ type: 'string', enum: [...TaskEffortSchema.options] }, { type: 'null' }],
          description: 'Effort size (xs, s, m, l, xl; required when startDate and dueDate are set)',
        },
        title: { type: 'string', minLength: 1, maxLength: 200, description: 'Subtask title' },
        description: {
          type: 'string',
          maxLength: TASK_DESCRIPTION_MAX_LENGTH,
          description: 'Optional Subtask description',
        },
        status: {
          type: 'string',
          enum: [...TaskStatusSchema.options],
          description: 'Initial status (default todo)',
        },
        priority: {
          type: 'string',
          enum: [...TaskPrioritySchema.options],
          description: 'Priority level (default medium)',
        },
        assigneeId: NULLABLE_UUID_PROP('Optional assignee user id matching deliveryArea'),
        startDate: NULLABLE_STRING_PROP(10, 'Start date (YYYY-MM-DD, paired with dueDate)'),
        dueDate: NULLABLE_STRING_PROP(10, 'Due date (YYYY-MM-DD, paired with startDate)'),
        position: { type: 'integer', minimum: 0, description: 'Optional order position' },
        requirementIds: {
          type: 'array',
          maxItems: 100,
          items: { type: 'string', format: 'uuid' },
          description: 'Optional distinct Requirement ids to link (DOMAIN-008)',
        },
        allowRoleMismatch: {
          type: 'boolean',
          description: 'Optional Planner override for specialty/role mismatch',
        },
        roleMismatchReason: {
          type: 'string',
          minLength: 10,
          maxLength: 500,
          description: 'Required reason when allowRoleMismatch is true',
        },
      },
      required: ['workspaceId', 'parentTaskId', 'deliveryArea', 'title'],
      additionalProperties: false,
    },
    run: createSubtaskMcp,
  },
  {
    name: 'update_task',
    title: 'Update Feature or Subtask',
    description:
      'Update Task or Subtask fields in an active Workspace obeying field-level role policies (Planners, assigned Developer, or assigned QA). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Feature or Subtask id'),
        folderId: NULLABLE_UUID_PROP('Work Folder id'),
        parentTaskId: NULLABLE_UUID_PROP('Parent Feature id'),
        deliveryArea: {
          anyOf: [{ type: 'string', enum: [...DeliveryAreaSchema.options] }, { type: 'null' }],
          description: 'Subtask delivery area',
        },
        effort: {
          anyOf: [{ type: 'string', enum: [...TaskEffortSchema.options] }, { type: 'null' }],
          description: 'Subtask effort size (xs, s, m, l, xl)',
        },
        title: { type: 'string', minLength: 1, maxLength: 200, description: 'Updated title' },
        description: NULLABLE_STRING_PROP(TASK_DESCRIPTION_MAX_LENGTH, 'Updated description'),
        status: {
          type: 'string',
          enum: [...TaskStatusSchema.options],
          description: 'Updated workflow status',
        },
        priority: {
          type: 'string',
          enum: [...TaskPrioritySchema.options],
          description: 'Updated priority',
        },
        assigneeId: NULLABLE_UUID_PROP('Updated assignee user id'),
        startDate: NULLABLE_STRING_PROP(10, 'Start date (YYYY-MM-DD)'),
        dueDate: NULLABLE_STRING_PROP(10, 'Due date (YYYY-MM-DD)'),
        position: { type: 'integer', minimum: 0, description: 'Updated order position' },
        reviewedBy: NULLABLE_UUID_PROP('Optional reviewer user id'),
        reviewNotes: NULLABLE_STRING_PROP(5000, 'Review notes'),
        allowRoleMismatch: {
          type: 'boolean',
          description: 'Optional Planner override for specialty/role mismatch',
        },
        roleMismatchReason: {
          type: 'string',
          minLength: 10,
          maxLength: 500,
          description: 'Required reason when allowRoleMismatch is true',
        },
      },
      required: ['workspaceId', 'taskId'],
      additionalProperties: false,
    },
    run: updateTaskMcp,
  },
  {
    name: 'move_task',
    title: 'Move Feature to Folder',
    description:
      'Move a root Feature to another active Work Folder or unfiled (null), propagating folderId to direct Subtasks (Planner only). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Root Feature id to move'),
        targetFolderId: NULLABLE_UUID_PROP('Destination Work Folder id or null for unfiled'),
        position: { type: 'integer', minimum: 0, description: 'Optional order position' },
      },
      required: ['workspaceId', 'taskId', 'targetFolderId'],
      additionalProperties: false,
    },
    run: moveTaskMcp,
  },
  {
    name: 'complete_task',
    title: 'Complete or Cancel Task',
    description:
      'Mark a Task or Subtask as done or canceled with optional reviewNotes (enforces role and completion policy). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Task or Subtask id'),
        status: {
          type: 'string',
          enum: ['done', 'canceled'],
          description: 'Completion status (default done)',
        },
        reviewNotes: {
          type: 'string',
          maxLength: 5000,
          description: 'Optional completion or cancellation notes',
        },
      },
      required: ['workspaceId', 'taskId'],
      additionalProperties: false,
    },
    run: completeTaskMcp,
  },
  {
    name: 'complete_qa_review',
    title: 'Complete QA Review',
    description:
      'Atomically approve tested in_review Developer Subtasks and complete the assigned QA Subtask in one transaction (QA only; AC-15). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Assigned QA Subtask id'),
        approveSubtaskIds: {
          type: 'array',
          maxItems: 100,
          items: { type: 'string', format: 'uuid' },
          description: 'Optional Developer Subtask ids in review to approve atomically',
        },
      },
      required: ['workspaceId', 'taskId'],
      additionalProperties: false,
    },
    run: completeQaReviewMcp,
  },
  {
    name: 'update_comment',
    title: 'Edit Task Discussion Comment',
    description:
      'Edit an existing Task Discussion comment body written by the caller (author-only; records comment.edited activity). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Feature or Subtask id'),
        commentId: UUID_PROP('Comment id authored by caller'),
        body: { type: 'string', minLength: 1, maxLength: 5000, description: 'Updated comment body' },
      },
      required: ['workspaceId', 'taskId', 'commentId', 'body'],
      additionalProperties: false,
    },
    run: updateCommentMcp,
  },
  {
    name: 'create_task_relation',
    title: 'Create Task Relation',
    description:
      'Link two Tasks via blocks, relates_to, or duplicates relation (Planner only; caller must also be an active member of target Workspace per AUTH-016). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Source Workspace id'),
        taskId: UUID_PROP('Source Feature or Subtask id'),
        targetTaskId: UUID_PROP('Target Feature or Subtask id'),
        type: {
          type: 'string',
          enum: [...TaskRelationTypeSchema.options],
          description: 'Relation type (blocks, relates_to, duplicates)',
        },
      },
      required: ['workspaceId', 'taskId', 'targetTaskId', 'type'],
      additionalProperties: false,
    },
    run: createTaskRelationMcp,
  },
  {
    name: 'add_task_link',
    title: 'Add Feature Reference Link',
    description:
      'Add an https:// reference link (Figma, document, sheet, video, image, or other) to a Task (Planner only; K10=a). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Feature or Subtask id'),
        title: { type: 'string', minLength: 1, maxLength: 255, description: 'Link display title' },
        url: {
          type: 'string',
          format: 'uri',
          description: 'Reference URL (must start with https://)',
        },
        linkType: {
          type: 'string',
          enum: [...TaskLinkTypeSchema.options],
          description: 'Link category (default other)',
        },
        sortOrder: { type: 'integer', description: 'Optional display sort order' },
      },
      required: ['workspaceId', 'taskId', 'title', 'url'],
      additionalProperties: false,
    },
    run: addTaskLinkMcp,
  },
  {
    name: 'update_task_link',
    title: 'Update Feature Reference Link',
    description:
      'Update title, https:// URL, linkType, or sortOrder of an existing Task reference link (Planner only; K10=a). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Feature or Subtask id'),
        linkId: UUID_PROP('Reference link id'),
        title: { type: 'string', minLength: 1, maxLength: 255, description: 'Updated link title' },
        url: {
          type: 'string',
          format: 'uri',
          description: 'Updated reference URL (must start with https://)',
        },
        linkType: {
          type: 'string',
          enum: [...TaskLinkTypeSchema.options],
          description: 'Updated link category',
        },
        sortOrder: { type: 'integer', description: 'Updated sort order' },
      },
      required: ['workspaceId', 'taskId', 'linkId'],
      additionalProperties: false,
    },
    run: updateTaskLinkMcp,
  },
  {
    name: 'create_readiness_finding',
    title: 'Create Requirement Readiness Finding',
    description:
      'Record a Requirement gap or ambiguity finding on a Feature during pre-implementation readiness observation (enforces ADR-043). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        featureTaskId: UUID_PROP('Root Feature task id'),
        requirementId: UUID_PROP('Linked Requirement id'),
        category: {
          type: 'string',
          enum: [...RequirementFindingCategorySchema.options],
          description: 'Gap category',
        },
        severity: {
          type: 'string',
          enum: [...RequirementFindingSeveritySchema.options],
          description: 'Finding severity (critical, high, medium, low)',
        },
        summary: { type: 'string', minLength: 1, maxLength: 255, description: 'Short finding title' },
        details: {
          type: 'string',
          minLength: 1,
          maxLength: 10000,
          description: 'Detailed explanation of the Requirement gap',
        },
        proposedCause: {
          type: 'string',
          enum: [...RequirementFindingCauseSchema.options],
          description: 'Proposed root cause classification',
        },
      },
      required: [
        'workspaceId',
        'featureTaskId',
        'requirementId',
        'category',
        'severity',
        'summary',
        'details',
        'proposedCause',
      ],
      additionalProperties: false,
    },
    run: createReadinessFindingMcp,
  },
  {
    name: 'clarify_readiness_finding',
    title: 'Clarify Requirement Readiness Finding',
    description:
      'Post a clarification message on an open or resolved Requirement readiness finding (enforces ADR-043). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        featureTaskId: UUID_PROP('Root Feature task id'),
        findingId: UUID_PROP('Readiness finding id'),
        message: {
          type: 'string',
          minLength: 1,
          maxLength: 10000,
          description: 'Clarification message',
        },
      },
      required: ['workspaceId', 'featureTaskId', 'findingId', 'message'],
      additionalProperties: false,
    },
    run: clarifyReadinessFindingMcp,
  },
  {
    name: 'triage_readiness_finding',
    title: 'Record Readiness Finding Triage Position',
    description:
      'Record your role group (product, development, or qa) triage classification and rationale on an open readiness finding; unanimous alignment forms consensus (enforces ADR-043). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        featureTaskId: UUID_PROP('Root Feature task id'),
        findingId: UUID_PROP('Readiness finding id'),
        classification: {
          type: 'string',
          enum: [...RequirementFindingCauseSchema.options],
          description: 'Triage cause classification',
        },
        rationale: {
          type: 'string',
          minLength: 1,
          maxLength: 10000,
          description: 'Triage rationale',
        },
      },
      required: ['workspaceId', 'featureTaskId', 'findingId', 'classification', 'rationale'],
      additionalProperties: false,
    },
    run: triageReadinessFindingMcp,
  },
  {
    name: 'resolve_readiness_finding',
    title: 'Resolve or Reopen Readiness Finding',
    description:
      'Resolve (requires a current triage decision) or reopen a Requirement readiness finding (Planner only: Owner, Admin, Product Owner). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        featureTaskId: UUID_PROP('Root Feature task id'),
        findingId: UUID_PROP('Readiness finding id'),
        action: {
          type: 'string',
          enum: ['resolved', 'reopened'],
          description: 'Resolution action',
        },
        reason: {
          type: 'string',
          minLength: 1,
          maxLength: 10000,
          description: 'Resolution or reopen reason',
        },
      },
      required: ['workspaceId', 'featureTaskId', 'findingId', 'action', 'reason'],
      additionalProperties: false,
    },
    run: resolveReadinessFindingMcp,
  },
  {
    name: 'remind_po',
    title: 'Remind Product Owner About Readiness',
    description:
      'Send a PO readiness reminder notification for a root Feature once every 24 hours (Owner, Admin, Product Owner, or QA; 24h cooldown enforced). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        featureTaskId: UUID_PROP('Root Feature task id'),
      },
      required: ['workspaceId', 'featureTaskId'],
      additionalProperties: false,
    },
    run: remindPoMcp,
  },
  {
    name: 'create_folder',
    title: 'Create Work Folder',
    description:
      'Create a Level 1 or Level 2 Work Folder in an active Workspace (Planner only). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        parentFolderId: NULLABLE_UUID_PROP('Optional Level 1 parent Work Folder id'),
        name: { type: 'string', minLength: 1, maxLength: 100, description: 'Folder name' },
        position: { type: 'integer', minimum: 0, description: 'Optional sibling order position' },
      },
      required: ['workspaceId', 'name'],
      additionalProperties: false,
    },
    run: createFolderMcp,
  },
  {
    name: 'update_folder',
    title: 'Update Work Folder',
    description:
      'Rename or reorder an existing Work Folder in an active Workspace (Planner only). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        folderId: UUID_PROP('Work Folder id'),
        name: { type: 'string', minLength: 1, maxLength: 100, description: 'Updated Folder name' },
        position: { type: 'integer', minimum: 0, description: 'Updated sibling order position' },
      },
      required: ['workspaceId', 'folderId'],
      additionalProperties: false,
    },
    run: updateFolderMcp,
  },
  {
    name: 'move_folder',
    title: 'Move Work Folder',
    description:
      'Move a Work Folder under another Level 1 parent Folder or top level (Planner only; max depth 2). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        folderId: UUID_PROP('Work Folder id to move'),
        parentFolderId: NULLABLE_UUID_PROP('Destination parent Folder id or null for top level'),
        position: { type: 'integer', minimum: 0, description: 'Target position within destination' },
      },
      required: ['workspaceId', 'folderId', 'position'],
      additionalProperties: false,
    },
    run: moveFolderMcp,
  },
  {
    name: 'archive_folder',
    title: 'Archive or Unarchive Work Folder',
    description:
      'Archive or restore a Work Folder in an active Workspace (Planner only; reversible without permanent deletion). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        folderId: UUID_PROP('Work Folder id'),
        archive: {
          type: 'boolean',
          description: 'True to archive (default true), false to unarchive',
        },
      },
      required: ['workspaceId', 'folderId'],
      additionalProperties: false,
    },
    run: archiveFolderMcp,
  },
  {
    name: 'create_feature_spec',
    title: 'Create Feature Spec',
    description:
      'Create a new root Feature together with version 1 of its Feature Spec in an active Workspace (Planner only). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        folderId: NULLABLE_UUID_PROP('Optional Work Folder id'),
        title: { type: 'string', minLength: 1, maxLength: 200, description: 'Feature title' },
        idea: { type: 'string', minLength: 1, maxLength: 5000, description: 'Initial feature idea' },
      },
      required: ['workspaceId', 'title', 'idea'],
      additionalProperties: false,
    },
    run: createFeatureSpecMcp,
  },
  {
    name: 'update_feature_spec_section',
    title: 'Update Feature Spec Section',
    description:
      'Save a draft or mark complete for one Feature Spec section (plan, prd, or tasks) with optimistic concurrency version (Planner only). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        specId: UUID_PROP('Feature Spec id'),
        section: {
          type: 'string',
          enum: [...FeatureSpecSectionSchema.options],
          description: 'Spec section (plan, prd, or tasks)',
        },
        version: {
          type: 'integer',
          minimum: 1,
          description: 'Last read Spec version for optimistic locking (409 on stale)',
        },
        content: {
          type: 'object',
          description: 'Structured section payload (plan, prd, or tasks schema)',
        },
        complete: {
          type: 'boolean',
          description: 'Validate required fields and advance workflow stage when true (default false)',
        },
      },
      required: ['workspaceId', 'specId', 'section', 'version', 'content'],
      additionalProperties: false,
    },
    run: updateFeatureSpecSectionMcp,
  },
  {
    name: 'answer_spec_question',
    title: 'Answer Feature Spec Question',
    description:
      'Record an answer for an open Feature Spec clarifying question (Planner only). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        specId: UUID_PROP('Feature Spec id'),
        questionId: UUID_PROP('Question id'),
        answer: { type: 'string', minLength: 1, maxLength: 2000, description: 'Question answer' },
      },
      required: ['workspaceId', 'specId', 'questionId', 'answer'],
      additionalProperties: false,
    },
    run: answerSpecQuestionMcp,
  },
  {
    name: 'apply_feature_spec',
    title: 'Apply Feature Spec Atomically',
    description:
      'Atomically apply an existing complete Feature Spec version into its Feature, Brief, Requirements, and Subtasks using idempotencyKey (Planner only). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        specId: UUID_PROP('Feature Spec id'),
        version: {
          type: 'integer',
          minimum: 1,
          description: 'Expected Spec version in task stage',
        },
        idempotencyKey: {
          type: 'string',
          minLength: 1,
          maxLength: 128,
          description: 'Stable retry key for idempotent apply',
        },
      },
      required: ['workspaceId', 'specId', 'version', 'idempotencyKey'],
      additionalProperties: false,
    },
    run: applyFeatureSpecMcp,
  },
  {
    name: 'create_requirement',
    title: 'Create Workspace Requirement',
    description:
      'Create a new active Requirement in an active Workspace (Planner only; auto-generates unique code if omitted). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        code: {
          type: 'string',
          minLength: 2,
          maxLength: 50,
          description: 'Optional unique Requirement code (e.g. REQ-101)',
        },
        title: { type: 'string', minLength: 1, maxLength: 255, description: 'Requirement title' },
        description: NULLABLE_STRING_PROP(10000, 'Optional Requirement description'),
        url: {
          anyOf: [{ type: 'string', format: 'uri' }, { type: 'null' }],
          description: 'Optional external reference URL',
        },
      },
      required: ['workspaceId', 'title'],
      additionalProperties: false,
    },
    run: createRequirementMcp,
  },
  {
    name: 'update_requirement',
    title: 'Update Workspace Requirement',
    description:
      'Update code, title, description, reference URL, or status of a Workspace Requirement (Planner only). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        requirementId: UUID_PROP('Requirement id'),
        code: { type: 'string', minLength: 2, maxLength: 50, description: 'Updated unique code' },
        title: { type: 'string', minLength: 1, maxLength: 255, description: 'Updated title' },
        description: NULLABLE_STRING_PROP(10000, 'Updated description'),
        url: {
          anyOf: [{ type: 'string', format: 'uri' }, { type: 'null' }],
          description: 'Updated reference URL',
        },
        status: {
          type: 'string',
          enum: [...RequirementStatusSchema.options],
          description: 'Lifecycle status (draft, active, deprecated)',
        },
      },
      required: ['workspaceId', 'requirementId'],
      additionalProperties: false,
    },
    run: updateRequirementMcp,
  },
  {
    name: 'create_acceptance_criterion',
    title: 'Create Acceptance Criterion',
    description:
      'Add an active Acceptance Criterion (AC-n) to a Requirement and audit linked Tasks (Planner only). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        requirementId: UUID_PROP('Requirement id'),
        text: { type: 'string', minLength: 1, description: 'Acceptance criterion statement' },
        sequence: {
          type: 'integer',
          minimum: 1,
          description: 'Optional AC sequence number (auto-increments if omitted)',
        },
      },
      required: ['workspaceId', 'requirementId', 'text'],
      additionalProperties: false,
    },
    run: createAcceptanceCriterionMcp,
  },
  {
    name: 'update_acceptance_criterion',
    title: 'Update Acceptance Criterion',
    description:
      'Update Acceptance Criterion text, sequence, or status (active/deprecated) and audit linked Tasks (Planner only). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        requirementId: UUID_PROP('Requirement id'),
        criterionId: UUID_PROP('Acceptance Criterion id'),
        text: { type: 'string', minLength: 1, description: 'Updated statement' },
        sequence: { type: 'integer', minimum: 1, description: 'Updated AC sequence number' },
        status: {
          type: 'string',
          enum: [...AcceptanceCriterionStatusSchema.options],
          description: 'Status (active or deprecated)',
        },
      },
      required: ['workspaceId', 'requirementId', 'criterionId'],
      additionalProperties: false,
    },
    run: updateAcceptanceCriterionMcp,
  },
  {
    name: 'bulk_correct_task_requirements',
    title: 'Bulk Correct Task Requirements',
    description:
      'Unlink or deprecate up to 50 linked Requirements on one Task (Planner only; excludes K6 permanent deletion). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Feature or Subtask id'),
        requirementIds: {
          type: 'array',
          minItems: 1,
          maxItems: 50,
          items: { type: 'string', format: 'uuid' },
          description: 'Distinct Requirement ids linked to this Task',
        },
        action: {
          type: 'string',
          enum: ['unlink', 'deprecate'],
          description: 'Safe correction action (unlink or deprecate)',
        },
      },
      required: ['workspaceId', 'taskId', 'requirementIds', 'action'],
      additionalProperties: false,
    },
    run: bulkCorrectTaskRequirementsMcp,
  },
  {
    name: 'update_product_brief',
    title: 'Upsert Task Product Brief',
    description:
      'Create or append a new versioned Product Brief linked as primary_prd on a Task in an active Workspace (Planner only). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Feature or Task id'),
        title: { type: 'string', minLength: 1, maxLength: 255, description: 'Product Brief title' },
        contentMarkdown: {
          type: 'string',
          maxLength: 100000,
          description: 'Product Brief markdown content (supports managed Mermaid blocks)',
        },
        inScope: {
          type: 'array',
          maxItems: 100,
          items: {
            type: 'object',
            properties: {
              id: UUID_PROP('Optional existing item id'),
              text: { type: 'string', minLength: 1, maxLength: 2000 },
              position: { type: 'integer', minimum: 0 },
            },
            required: ['text', 'position'],
            additionalProperties: false,
          },
          description: 'Structured in-scope items',
        },
        outScope: {
          type: 'array',
          maxItems: 100,
          items: {
            type: 'object',
            properties: {
              id: UUID_PROP('Optional existing item id'),
              text: { type: 'string', minLength: 1, maxLength: 2000 },
              position: { type: 'integer', minimum: 0 },
            },
            required: ['text', 'position'],
            additionalProperties: false,
          },
          description: 'Structured out-of-scope items',
        },
        acceptanceCriteria: {
          type: 'array',
          maxItems: 100,
          items: {
            type: 'object',
            properties: {
              id: UUID_PROP('Optional existing item id'),
              text: { type: 'string', minLength: 1, maxLength: 2000 },
              position: { type: 'integer', minimum: 0 },
            },
            required: ['text', 'position'],
            additionalProperties: false,
          },
          description: 'Structured acceptance summary items',
        },
        ownerId: UUID_PROP('Optional Brief owner Workspace member id'),
        status: {
          type: 'string',
          enum: [...ProductBriefStatusSchema.options],
          description: 'Brief lifecycle status (draft, in_review, approved)',
        },
        changelog: { type: 'string', maxLength: 2000, description: 'Optional version changelog note' },
      },
      required: ['workspaceId', 'taskId', 'title', 'contentMarkdown'],
      additionalProperties: false,
    },
    run: updateProductBriefMcp,
  },
  {
    name: 'create_qa_document',
    title: 'Create QA Document',
    description:
      'Create a versioned Workspace QA Document such as a test plan or release report (Owner, Admin, or QA only; excludes product_brief). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        folderId: NULLABLE_UUID_PROP('Optional Work Folder id'),
        title: { type: 'string', minLength: 1, maxLength: 255, description: 'Document title' },
        docType: {
          type: 'string',
          enum: [...NON_BRIEF_QA_DOC_TYPES],
          description: 'QA Document type (default test_plan)',
        },
        ownerId: UUID_PROP('Optional Document owner Workspace member id'),
        status: {
          type: 'string',
          enum: [...ProductBriefStatusSchema.options],
          description: 'Optional status (draft, in_review, approved)',
        },
        contentMarkdown: {
          type: 'string',
          minLength: 1,
          description: 'Markdown content for version 1',
        },
        inScope: {
          type: 'array',
          maxItems: 100,
          items: {
            type: 'object',
            properties: {
              id: UUID_PROP('Optional existing item id'),
              text: { type: 'string', minLength: 1, maxLength: 2000 },
              position: { type: 'integer', minimum: 0 },
            },
            required: ['text', 'position'],
            additionalProperties: false,
          },
          description: 'Structured in-scope items',
        },
        outScope: {
          type: 'array',
          maxItems: 100,
          items: {
            type: 'object',
            properties: {
              id: UUID_PROP('Optional existing item id'),
              text: { type: 'string', minLength: 1, maxLength: 2000 },
              position: { type: 'integer', minimum: 0 },
            },
            required: ['text', 'position'],
            additionalProperties: false,
          },
          description: 'Structured out-of-scope items',
        },
        acceptanceCriteria: {
          type: 'array',
          maxItems: 100,
          items: {
            type: 'object',
            properties: {
              id: UUID_PROP('Optional existing item id'),
              text: { type: 'string', minLength: 1, maxLength: 2000 },
              position: { type: 'integer', minimum: 0 },
            },
            required: ['text', 'position'],
            additionalProperties: false,
          },
          description: 'Structured acceptance criteria items',
        },
        changelog: {
          anyOf: [{ type: 'string' }, { type: 'null' }],
          description: 'Optional initial version changelog note',
        },
      },
      required: ['workspaceId', 'title', 'contentMarkdown'],
      additionalProperties: false,
    },
    run: createQaDocumentMcp,
  },
  {
    name: 'add_qa_document_version',
    title: 'Add QA Document Version',
    description:
      'Append a new version to an existing Workspace QA Document (Owner, Admin, or QA only). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        documentId: UUID_PROP('QA Document id'),
        title: { type: 'string', minLength: 1, maxLength: 255, description: 'Optional new document title' },
        contentMarkdown: {
          type: 'string',
          minLength: 1,
          description: 'Markdown content for the new version',
        },
        inScope: {
          type: 'array',
          maxItems: 100,
          items: {
            type: 'object',
            properties: {
              id: UUID_PROP('Optional existing item id'),
              text: { type: 'string', minLength: 1, maxLength: 2000 },
              position: { type: 'integer', minimum: 0 },
            },
            required: ['text', 'position'],
            additionalProperties: false,
          },
          description: 'Structured in-scope items',
        },
        outScope: {
          type: 'array',
          maxItems: 100,
          items: {
            type: 'object',
            properties: {
              id: UUID_PROP('Optional existing item id'),
              text: { type: 'string', minLength: 1, maxLength: 2000 },
              position: { type: 'integer', minimum: 0 },
            },
            required: ['text', 'position'],
            additionalProperties: false,
          },
          description: 'Structured out-of-scope items',
        },
        acceptanceCriteria: {
          type: 'array',
          maxItems: 100,
          items: {
            type: 'object',
            properties: {
              id: UUID_PROP('Optional existing item id'),
              text: { type: 'string', minLength: 1, maxLength: 2000 },
              position: { type: 'integer', minimum: 0 },
            },
            required: ['text', 'position'],
            additionalProperties: false,
          },
          description: 'Structured acceptance criteria items',
        },
        changelog: {
          anyOf: [{ type: 'string' }, { type: 'null' }],
          description: 'Optional version changelog note',
        },
      },
      required: ['workspaceId', 'documentId', 'contentMarkdown'],
      additionalProperties: false,
    },
    run: addQaDocumentVersionMcp,
  },
  {
    name: 'create_requirement_test_case',
    title: 'Create Requirement Traceability Test Case',
    description:
      'Create a Requirement-linked traceability test case in an active Workspace (Planner or QA only). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        requirementId: UUID_PROP('Requirement id'),
        title: { type: 'string', minLength: 1, maxLength: 255, description: 'Test case title' },
        testType: {
          type: 'string',
          enum: [...TestCaseTypeSchema.options],
          description: 'Test type (default manual)',
        },
        status: {
          type: 'string',
          enum: [...TestCaseStatusSchema.options],
          description: 'Initial status (default pending)',
        },
        executionDetails: {
          anyOf: [{ type: 'string' }, { type: 'null' }],
          description: 'Optional initial execution notes',
        },
      },
      required: ['workspaceId', 'requirementId', 'title'],
      additionalProperties: false,
    },
    run: createRequirementTestCaseMcp,
  },
  {
    name: 'update_requirement_test_case',
    title: 'Update Requirement Traceability Test Case',
    description:
      'Update status and optional execution notes of a Requirement traceability test case in an active Workspace (Planner or QA only). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        testCaseId: UUID_PROP('Requirement Test Case id'),
        status: {
          type: 'string',
          enum: [...TestCaseStatusSchema.options],
          description: 'Updated status (passed, failed, pending, skipped)',
        },
        executionDetails: {
          anyOf: [{ type: 'string' }, { type: 'null' }],
          description: 'Updated execution details or null to clear',
        },
      },
      required: ['workspaceId', 'testCaseId', 'status'],
      additionalProperties: false,
    },
    run: updateRequirementTestCaseMcp,
  },
  {
    name: 'update_test_case_version_ac',
    title: 'Update Test Case Version AC Mappings',
    description:
      'Replace Acceptance Criterion mappings (mapped or excluded with reason) on a draft canonical Test Case version in an active Workspace (QA only). Fails with 409 Conflict if the version is not a draft. Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        testCaseId: UUID_PROP('Target Test Case id'),
        testCaseVersionId: UUID_PROP('Target draft Test Case version id'),
        mappings: {
          type: 'array',
          minItems: 1,
          maxItems: 100,
          description:
            'Complete replacement list of Acceptance Criterion mappings for this draft Test Case version',
          items: {
            type: 'object',
            properties: {
              acceptanceCriterionId: UUID_PROP('Acceptance Criterion id'),
              mappingStatus: {
                type: 'string',
                enum: [...TestCaseVersionAcceptanceCriterionMappingStatusSchema.options],
                description: 'Mapping disposition (mapped or excluded)',
              },
              exclusionReason: {
                anyOf: [{ type: 'string', minLength: 1, maxLength: 2000 }, { type: 'null' }],
                description:
                  'Required non-empty reason when mappingStatus is excluded; optional or null when mapped',
              },
            },
            required: ['acceptanceCriterionId', 'mappingStatus'],
            additionalProperties: false,
          },
        },
      },
      required: ['workspaceId', 'testCaseId', 'testCaseVersionId', 'mappings'],
      additionalProperties: false,
    },
    run: updateTestCaseVersionAcMcp,
  },
  {
    name: 'update_my_capacity',
    title: 'Update My Weekly Capacity',
    description:
      'Set or reset (null) the signed-in caller personal weekly effort capacity override in points (own account only; K9=a). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        weeklyPoints: {
          anyOf: [{ type: 'integer', minimum: 1, maximum: 200 }, { type: 'null' }],
          description:
            'Weekly effort capacity points (1..200) or null to reset to Workspace default',
        },
      },
      required: ['weeklyPoints'],
      additionalProperties: false,
    },
    run: updateMyCapacityMcp,
  },
  {
    name: 'add_my_time_off',
    title: 'Add My Time Off',
    description:
      'Record a personal time-off date range (inclusive YYYY-MM-DD, without reason text) for the signed-in caller only (K9=a). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        startDate: { type: 'string', description: 'Time-off start date (YYYY-MM-DD)' },
        endDate: { type: 'string', description: 'Time-off end date (YYYY-MM-DD)' },
      },
      required: ['startDate', 'endDate'],
      additionalProperties: false,
    },
    run: addMyTimeOffMcp,
  },
  {
    name: 'mark_notification_read',
    title: 'Mark Notification Read',
    description:
      'Mark one in-app notification owned by the signed-in user as read. Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        notificationId: UUID_PROP('Notification id owned by signed-in user'),
      },
      required: ['notificationId'],
      additionalProperties: false,
    },
    run: markNotificationReadMcp,
  },
  {
    name: 'mark_all_notifications_read',
    title: 'Mark All Notifications Read',
    description:
      'Mark all unread notifications owned by the signed-in user as read (optionally scoped to an active Workspace). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Optional active Workspace id filter'),
      },
      additionalProperties: false,
    },
    run: markAllNotificationsReadMcp,
  },
  {
    name: 'create_ticket',
    title: 'Create Support Ticket',
    description:
      'Record a new end-user support ticket in an active Workspace (Owner, Admin, QA, or Support only; ADR-049). `reportedAt` is mapped to ticket intake `receivedAt` (defaults to current server time when omitted). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Active Workspace id'),
        title: { type: 'string', minLength: 1, maxLength: 255, description: 'Ticket summary title' },
        description: {
          type: 'string',
          minLength: 1,
          maxLength: 20000,
          description: 'Detailed complaint or reproduction report',
        },
        severity: {
          type: 'string',
          enum: [...BugSeveritySchema.options],
          description: `Severity (${BUG_SEVERITY_KPI_LABELS.critical}/${BUG_SEVERITY_KPI_LABELS.high}/${BUG_SEVERITY_KPI_LABELS.medium}/${BUG_SEVERITY_KPI_LABELS.low})`,
        },
        channel: {
          type: 'string',
          enum: [...TicketChannelSchema.options],
          description: 'Intake channel where the complaint arrived',
        },
        reportedAt: {
          type: 'string',
          description:
            'Optional ISO-8601 datetime when the user report arrived (mapped to REST receivedAt; defaults to server now when omitted)',
        },
        reporterName: {
          type: 'string',
          minLength: 1,
          maxLength: 255,
          description: 'End-user reporter name (restricted to Owner/Admin/QA/Support; ADR-049)',
        },
        customerRef: {
          anyOf: [{ type: 'string', minLength: 1, maxLength: 255 }, { type: 'null' }],
          description: 'Optional external customer or ticket reference identifier',
        },
      },
      required: ['workspaceId', 'title', 'description', 'severity', 'channel', 'reporterName'],
      additionalProperties: false,
    },
    run: createTicketMcp,
  },
  {
    name: 'update_ticket_status',
    title: 'Update Support Ticket Status',
    description:
      'Transition a support ticket status along the valid lifecycle (Owner, Admin, QA, or Support only; closing requires closeReason; resolving requires all linked Bugs verified). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Active Workspace id'),
        number: {
          type: 'integer',
          minimum: 1,
          description: 'Sequential ticket number within the Workspace',
        },
        status: {
          type: 'string',
          enum: [...TicketStatusSchema.options],
          description: 'Target ticket lifecycle status',
        },
        closeReason: {
          type: 'string',
          minLength: 1,
          maxLength: 2000,
          description: 'Required non-empty reason when moving status to closed',
        },
      },
      required: ['workspaceId', 'number', 'status'],
      additionalProperties: false,
    },
    run: updateTicketStatusMcp,
  },
  {
    name: 'convert_ticket_to_bug',
    title: 'Convert Support Ticket to Bug',
    description:
      'Create a production `user_ticket` Bug from an open support ticket and link both ways (Owner, Admin, or QA only; Support cannot open Bugs). Choose exactly one of featureTaskId or useProductionFixes=true. Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Active Workspace id'),
        number: {
          type: 'integer',
          minimum: 1,
          description: 'Sequential ticket number within the Workspace',
        },
        featureTaskId: UUID_PROP(
          'Existing Feature task id (mutually exclusive with useProductionFixes=true)',
        ),
        useProductionFixes: {
          type: 'boolean',
          description:
            'Use or auto-create the Workspace "Perbaikan production" Feature (mutually exclusive with featureTaskId)',
        },
        requirementId: {
          anyOf: [{ type: 'string', format: 'uuid' }, { type: 'null' }],
          description: 'Optional Requirement id linked to the new Bug',
        },
        severity: {
          type: 'string',
          enum: [...BugSeveritySchema.options],
          description: 'Bug severity',
        },
        scope: {
          type: 'string',
          enum: [...BugScopeSchema.options],
          description: 'Bug QA scope classification (QA-012)',
        },
        assigneeId: UUID_PROP('Developer user id assigned to fix the Bug'),
        title: {
          type: 'string',
          minLength: 1,
          maxLength: 255,
          description: 'Optional Bug title override (defaults to ticket title)',
        },
        reproductionDetails: {
          type: 'string',
          minLength: 1,
          maxLength: 20000,
          description: 'Optional reproduction details override (defaults to ticket description)',
        },
      },
      required: ['workspaceId', 'number', 'severity', 'scope', 'assigneeId'],
      additionalProperties: false,
    },
    run: convertTicketToBugMcp,
  },
  {
    name: 'link_ticket_bug',
    title: 'Link Support Ticket to Bug',
    description:
      'Link an open support ticket to an existing non-rejected Bug in the same Workspace (Owner, Admin, or QA only; Support cannot link Bugs). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Active Workspace id'),
        number: {
          type: 'integer',
          minimum: 1,
          description: 'Sequential ticket number within the Workspace',
        },
        bugId: UUID_PROP('Existing Bug id in the same Workspace'),
      },
      required: ['workspaceId', 'number', 'bugId'],
      additionalProperties: false,
    },
    run: linkTicketBugMcp,
  },
  {
    name: 'add_ticket_note',
    title: 'Add Support Ticket Note or Reply',
    description:
      'Append an internal note or user-facing reply record to a support ticket (append-only; Owner, Admin, QA, or Support only). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Active Workspace id'),
        number: {
          type: 'integer',
          minimum: 1,
          description: 'Sequential ticket number within the Workspace',
        },
        kind: {
          type: 'string',
          enum: [...TicketNoteKindSchema.options],
          description: 'Append-only entry kind (note or reply)',
        },
        body: {
          type: 'string',
          minLength: 1,
          maxLength: 5000,
          description: 'Note or reply text body',
        },
      },
      required: ['workspaceId', 'number', 'kind', 'body'],
      additionalProperties: false,
    },
    run: addTicketNoteMcp,
  },
  {
    name: 'update_bug_kpi_fields',
    title: 'Update Bug KPI Work Fields',
    description:
      'Update QA work data on a Bug (scope, severity, and escape-cause follow-up for production/user_ticket Bugs; Owner, Admin, or QA only). Never writes KPI figures or gates (AI-021). Require explicit user confirmation before calling.',
    annotations: WRITE_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Active Workspace id'),
        bugId: UUID_PROP('Bug id'),
        scope: {
          type: 'string',
          enum: [...BugScopeSchema.options],
          description: 'Optional release scope classification (QA-012)',
        },
        severity: {
          type: 'string',
          enum: [...BugSeveritySchema.options],
          description: `Optional severity (${BUG_SEVERITY_KPI_LABELS.critical}/${BUG_SEVERITY_KPI_LABELS.high}/${BUG_SEVERITY_KPI_LABELS.medium}/${BUG_SEVERITY_KPI_LABELS.low})`,
        },
        escapeCause: {
          type: 'string',
          enum: [...BugEscapeCauseSchema.options],
          description:
            'Escape cause for production/user_ticket Bugs (required when supplying follow-up fields)',
        },
        escapeCauseNote: {
          anyOf: [{ type: 'string', maxLength: 5000 }, { type: 'null' }],
          description: 'Optional note (required when escapeCause is other)',
        },
        followUpTestCaseId: {
          anyOf: [{ type: 'string', format: 'uuid' }, { type: 'null' }],
          description:
            'Follow-up Test Case id on the same Feature (required for no_test_case or test_case_inaccurate)',
        },
        affectedUserCount: {
          anyOf: [{ type: 'integer', minimum: 0, maximum: 1000000000 }, { type: 'null' }],
          description: 'Estimated count of affected end users (integer >= 0)',
        },
      },
      required: ['workspaceId', 'bugId'],
      additionalProperties: false,
    },
    run: updateBugKpiFieldsMcp,
  },
  {
    name: 'mark_prd_received',
    title: 'Mark PRD Received by QA',
    description:
      'Record the server timestamp when QA receives a Feature PRD for review (QA role with AUTH-013 Feature read access only; no date input accepted per AI-021). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Active Workspace id'),
        featureTaskId: UUID_PROP('Root Feature task id'),
      },
      required: ['workspaceId', 'featureTaskId'],
      additionalProperties: false,
    },
    run: markPrdReceivedMcp,
  },
  {
    name: 'mark_prd_reviewed',
    title: 'Mark PRD Reviewed by QA',
    description:
      'Record the server timestamp when QA finishes reviewing a Feature PRD after it was marked received (QA role with AUTH-013 Feature read access only; no date input accepted per AI-021). Require explicit user confirmation before calling.',
    annotations: WRITE_NON_IDEMPOTENT,
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Active Workspace id'),
        featureTaskId: UUID_PROP('Root Feature task id'),
      },
      required: ['workspaceId', 'featureTaskId'],
      additionalProperties: false,
    },
    run: markPrdReviewedMcp,
  },
];

const VISIBILITY_BY_NAME = new Map(MCP_WRITE_TOOL_VISIBILITY.map((entry) => [entry.name, entry]));

/**
 * Registers P8a + P8b (`v3`) write tools according to canonical K4 role visibility (`ADR-052`,
 * `AC-8.1`, `AC-8.2`, `AC-8.3`). Every tool call re-checks persisted Workspace active state and
 * domain policy.
 */
export function registerMcpV3WriteTools(
  server: McpServer,
  userId: string,
  clientId: string | undefined,
  capabilities: McpRoleCapabilities,
  guarded: GuardedRunner,
): void {
  const options: McpMutationOptions = clientId ? { clientId } : {};
  for (const tool of MCP_WRITE_TOOL_SPECS) {
    const rule = VISIBILITY_BY_NAME.get(tool.name);
    if (!rule || !rule.isVisible(capabilities)) continue;
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: fromJsonSchema<Record<string, unknown>>(tool.schema),
        annotations: tool.annotations,
      },
      (args) => guarded(() => tool.run(userId, args, options)),
    );
  }
}
