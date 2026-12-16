import { fromJsonSchema, type CallToolResult, type McpServer } from '@modelcontextprotocol/server';
import {
  FeatureReadinessConcernSeveritySchema,
  FeatureReadinessRecommendationSchema,
  MCP_P8A_TOOL_VISIBILITY,
  TaskBlockerCategorySchema,
  TaskCommentHandoffKindSchema,
  TaskStatusSchema,
  type McpRoleCapabilities,
} from '@qlick/contracts';
import type { McpMutationOptions } from './mcpGuards.js';
import {
  addBugEvidenceLinkMcp,
  addCommentMcp,
  claimSubtaskMcp,
  markAcceptanceCheckMcp,
  openBlockerMcp,
  reassignSubtaskMcp,
  recordBugResolutionMcp,
  releaseSubtaskMcp,
  resolveBlockerMcp,
  submitReadinessReviewMcp,
  updateSubtaskStatusMcp,
} from './mcpWriteService.js';

type JsonSchema = Record<string, unknown>;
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

const UUID_PROP = (description: string) => ({
  type: 'string',
  format: 'uuid',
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

const P8A_WRITE_TOOL_SPECS: readonly WriteToolSpec[] = [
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
        evidenceLinks: {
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
          description: 'Optional HTTPS resolution evidence links (max 20)',
        },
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
];

const VISIBILITY_BY_NAME = new Map(MCP_P8A_TOOL_VISIBILITY.map((entry) => [entry.name, entry]));

/**
 * Registers P8a (`v3`) write tools according to canonical K4 role visibility (`ADR-052`, `AC-8.1`,
 * `AC-8.3`). Every tool call re-checks persisted Workspace active state and domain policy.
 */
export function registerMcpV3WriteTools(
  server: McpServer,
  userId: string,
  clientId: string | undefined,
  capabilities: McpRoleCapabilities,
  guarded: GuardedRunner,
): void {
  const options: McpMutationOptions = clientId ? { clientId } : {};
  for (const tool of P8A_WRITE_TOOL_SPECS) {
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
