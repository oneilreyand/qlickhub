import { fromJsonSchema, type CallToolResult, type McpServer } from '@modelcontextprotocol/server';
import { UUID_PROP } from './mcpValidation.js';
import {
  BUG_SEVERITY_KPI_LABELS,
  BugEnvironmentSchema,
  BugScopeSchema,
  BugSeveritySchema,
  BugSourceSchema,
  BugStatusSchema,
  CanonicalTestCaseTypeSchema,
  FeatureReadinessConcernSeveritySchema,
  FeatureReadinessRecommendationSchema,
  MCP_WRITE_TOOL_VISIBILITY,
  TaskBlockerCategorySchema,
  TaskCommentHandoffKindSchema,
  TaskStatusSchema,
  TestCaseDefinitionStatusSchema,
  TestCasePrioritySchema,
  TestCaseScenarioKindSchema,
  TestCaseSourceSchema,
  TestResultStatusSchema,
  type McpRoleCapabilities,
} from '@qlick/contracts';
import type { McpMutationOptions } from './mcpGuards.js';
import {
  addBugEvidenceLinkMcp,
  addCommentMcp,
  addTestEvidenceLinkMcp,
  claimSubtaskMcp,
  createBugMcp,
  createQaTestCycleMcp,
  createTestCaseMcp,
  markAcceptanceCheckMcp,
  openBlockerMcp,
  reassignSubtaskMcp,
  recordBugResolutionMcp,
  recordBugRetestMcp,
  recordTestResultMcp,
  releaseSubtaskMcp,
  reopenBugMcp,
  resolveBlockerMcp,
  startBugRetestRunMcp,
  startTestRunMcp,
  submitReadinessReviewMcp,
  triageBugMcp,
  updateBugMcp,
  updateSubtaskStatusMcp,
  updateTestCaseMcp,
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
