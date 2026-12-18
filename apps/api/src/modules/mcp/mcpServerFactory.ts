import {
  McpServer,
  fromJsonSchema,
  type CallToolResult,
  type McpRequestContext,
} from '@modelcontextprotocol/server';
import { deriveMcpRoleCapabilities } from '@qlick/contracts';
import { UserModel } from '../../db/models/user.js';
import { isPlanner } from '../../policies/shared.js';
import { UUID_PATTERN as UUID_REGEX } from '../../utils/validation.js';
import { workspaceService } from '../workspaces/workspaceService.js';
import { workQueueService } from '../workQueue/workQueueService.js';
import {
  checkAssignmentConflict,
  findAvailableAssignees,
  getPlannerFeatureSpec,
  listPlannerFeatureFolders,
  previewGroomedFeature,
  publishGroomedFeature,
} from './mcpGroomingService.js';
import { registerMcpRolePrompts } from './mcpPromptRegistrations.js';
import { registerMcpV2ReadTools } from './mcpReadToolRegistrations.js';
import { assertWorkspaceActive } from './mcpGuards.js';
import { registerMcpV3WriteTools } from './mcpWriteToolRegistrations.js';
import { clientIdOf, principalOf } from './mcpTokenVerifier.js';

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const PUBLISH_IDEMPOTENT = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

function ok(data: unknown): CallToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(data) }] };
}

/** Domain errors use Qlick Hub's `CODE: message` convention; mask unexpected internals. */
function failure(error: unknown): CallToolResult {
  const message = error instanceof Error ? error.message : 'Unexpected error.';
  const safe = /^(FORBIDDEN|NOT_FOUND|BAD_REQUEST|CONFLICT|TOO_MANY_REQUESTS):/.test(message)
    ? message
    : 'INTERNAL: Request failed.';
  return { isError: true, content: [{ type: 'text', text: safe }] };
}

async function guarded(run: () => Promise<unknown>): Promise<CallToolResult> {
  try {
    return ok(await run());
  } catch (error) {
    return failure(error);
  }
}

/**
 * Creates a stateless per-request McpServer bound to the verified Qlick Hub user (`P1b`).
 * `tools/list` applies K4 role filtering (exposing `list_my_planner_workspaces` only when the
 * principal plans in at least one active Workspace), while every tool call enforces service-layer
 * authorization from persisted PostgreSQL memberships.
 */
export async function buildMcpServer(ctx: McpRequestContext): Promise<McpServer> {
  const { userId } = principalOf(ctx.authInfo);
  // Stateless HTTP (`responseMode: 'json'`) evaluates K4 role visibility per request on connect/refresh
  // without persistent SSE push notifications, so listChanged is truthfully advertised as false.
  const server = new McpServer(
    { name: 'qlickhub', version: '1.0.0' },
    {
      capabilities: {
        tools: { listChanged: false },
        prompts: { listChanged: false },
      },
    },
  );

  server.registerTool(
    'get_my_profile',
    {
      title: 'My Qlick Hub profile',
      description: 'Return the signed-in Qlick Hub user.',
      annotations: READ_ONLY,
    },
    () =>
      guarded(async () => {
        const user = await UserModel.findByPk(userId, {
          attributes: ['id', 'name', 'email'],
        });
        if (!user) throw new Error('NOT_FOUND: User not found.');
        return { id: user.id, name: user.name, email: user.email };
      }),
  );

  server.registerTool(
    'list_my_workspaces',
    {
      title: 'My Workspaces',
      description: 'List Workspaces where the signed-in user is an active member, with their role.',
      annotations: READ_ONLY,
    },
    () =>
      guarded(async () => {
        const workspaces = await workspaceService.getUserWorkspaces(userId);
        return workspaces.map((ws) => ({
          id: ws.id,
          name: ws.name,
          role: ws.myRole,
          archived: Boolean(ws.archivedAt),
        }));
      }),
  );

  server.registerTool(
    'get_my_work_queue',
    {
      title: 'My work queue',
      description: 'Return the role-aware work queue (Tugas Saya) for one Workspace.',
      inputSchema: fromJsonSchema<{ workspaceId: string }>({
        type: 'object',
        properties: {
          workspaceId: { type: 'string', format: 'uuid', description: 'Workspace id' },
        },
        required: ['workspaceId'],
        additionalProperties: false,
      }),
      annotations: READ_ONLY,
    },
    ({ workspaceId }) =>
      guarded(async () => {
        if (typeof workspaceId !== 'string' || !UUID_REGEX.test(workspaceId)) {
          throw new Error('BAD_REQUEST: workspaceId must be a valid UUID.');
        }
        await assertWorkspaceActive(workspaceId, userId);
        return workQueueService.getRoleAwareQueue(workspaceId, userId);
      }),
  );

  // K4 role-filtered tools/list & prompts/list: visible only according to the principal's active
  // non-archived Workspace memberships (`P1b`, `P2`, `P3`, `P6`, `P7`, `P8a`, `P8b`, `P9`).
  const userWorkspaces = await workspaceService.getUserWorkspaces(userId);
  const capabilities = deriveMcpRoleCapabilities(
    userWorkspaces.map((ws) => ({
      role: ws.myRole,
      archived: Boolean(ws.archivedAt),
    })),
  );
  registerMcpV2ReadTools(server, userId, capabilities, guarded);
  registerMcpV3WriteTools(server, userId, clientIdOf(ctx.authInfo), capabilities, guarded);
  registerMcpRolePrompts(server, capabilities);

  const plannerWorkspaces = userWorkspaces.filter((ws) => !ws.archivedAt && isPlanner(ws.myRole));
  if (plannerWorkspaces.length > 0) {
    server.registerTool(
      'list_my_planner_workspaces',
      {
        title: 'Workspaces I plan in',
        description: 'List active Workspaces where the signed-in user is Owner, Admin, or PO.',
        annotations: READ_ONLY,
      },
      () =>
        guarded(async () =>
          plannerWorkspaces.map((ws) => ({
            id: ws.id,
            name: ws.name,
            role: ws.myRole,
          })),
        ),
    );

    server.registerTool(
      'list_feature_folders',
      {
        title: 'Feature folders in Workspace',
        description:
          'List active 2-level Folders in a Workspace where you are Owner, Admin, or PO.',
        inputSchema: fromJsonSchema<{ workspaceId: string }>({
          type: 'object',
          properties: {
            workspaceId: { type: 'string', format: 'uuid', description: 'Target Workspace id' },
          },
          required: ['workspaceId'],
          additionalProperties: false,
        }),
        annotations: READ_ONLY,
      },
      (args) => guarded(() => listPlannerFeatureFolders(userId, args)),
    );

    server.registerTool(
      'get_feature_spec',
      {
        title: 'Get Feature Spec',
        description:
          'Read a Feature Spec with completeness counts and recent versions (bounded) as a Planner.',
        inputSchema: fromJsonSchema<{ workspaceId: string; specId: string }>({
          type: 'object',
          properties: {
            workspaceId: { type: 'string', format: 'uuid', description: 'Workspace id' },
            specId: { type: 'string', format: 'uuid', description: 'Feature Spec id' },
          },
          required: ['workspaceId', 'specId'],
          additionalProperties: false,
        }),
        annotations: READ_ONLY,
      },
      (args) => guarded(() => getPlannerFeatureSpec(userId, args)),
    );

    server.registerTool(
      'find_available_assignees',
      {
        title: 'Find available assignees',
        description:
          'List active Workspace members matching a subtask deliveryArea with date conflict indicators and unscheduled load (no capacity points, K9=a; cross-Workspace details redacted, AUTH-011).',
        inputSchema: fromJsonSchema<Record<string, unknown>>({
          type: 'object',
          properties: {
            workspaceId: { type: 'string', format: 'uuid', description: 'Target Workspace id' },
            deliveryArea: {
              type: 'string',
              enum: ['frontend', 'backend', 'mobile', 'fullstack', 'qa'],
              description: 'Subtask delivery area',
            },
            startDate: {
              type: 'string',
              description: 'Optional YYYY-MM-DD candidate start date (requires dueDate)',
            },
            dueDate: {
              type: 'string',
              description: 'Optional YYYY-MM-DD candidate due date (requires startDate)',
            },
            includeCrossWorkspaceConflicts: {
              type: 'boolean',
              description: 'Include cross-Workspace conflict checks (redacted per AUTH-011)',
            },
          },
          required: ['workspaceId', 'deliveryArea'],
          additionalProperties: false,
        }),
        annotations: READ_ONLY,
      },
      (args) => guarded(() => findAvailableAssignees(userId, args)),
    );

    server.registerTool(
      'check_assignment_conflict',
      {
        title: 'Check assignment schedule conflict',
        description:
          'Advisory schedule conflict preview for an active Workspace assignee over a date range, matching POST /capacity/assignment-preview with AUTH-011 redaction.',
        inputSchema: fromJsonSchema<Record<string, unknown>>({
          type: 'object',
          properties: {
            workspaceId: { type: 'string', format: 'uuid', description: 'Target Workspace id' },
            assigneeId: {
              type: 'string',
              format: 'uuid',
              description: 'Candidate assignee user id',
            },
            startDate: { type: 'string', description: 'Candidate start date (YYYY-MM-DD)' },
            dueDate: { type: 'string', description: 'Candidate due date (YYYY-MM-DD)' },
            excludeSubtaskId: {
              type: 'string',
              format: 'uuid',
              description: 'Optional subtask id to exclude when editing an existing assignment',
            },
          },
          required: ['workspaceId', 'assigneeId', 'startDate', 'dueDate'],
          additionalProperties: false,
        }),
        annotations: READ_ONLY,
      },
      (args) => guarded(() => checkAssignmentConflict(userId, args)),
    );

    server.registerTool(
      'preview_groomed_feature',
      {
        title: 'Preview groomed Feature payload',
        description:
          'Validate required Feature Spec fields, schedule consistency, target folder, and assignee schedule conflicts without writing any domain records.',
        inputSchema: fromJsonSchema<Record<string, unknown>>({
          type: 'object',
          properties: {
            workspaceId: { type: 'string', format: 'uuid', description: 'Target Workspace id' },
            folderId: {
              anyOf: [{ type: 'string', format: 'uuid' }, { type: 'null' }],
              description: 'Optional target Folder id',
            },
            plan: { type: 'object', description: 'Plan section draft' },
            prd: { type: 'object', description: 'PRD section draft (brief and requirements)' },
            tasks: { type: 'object', description: 'Tasks section draft (subtasks)' },
          },
          required: ['workspaceId'],
          additionalProperties: false,
        }),
        annotations: READ_ONLY,
      },
      (args) => guarded(() => previewGroomedFeature(userId, args)),
    );

    server.registerTool(
      'publish_feature',
      {
        title: 'Publish groomed Feature atomically',
        description:
          'Atomically publish a confirmed Feature Spec (root Feature, Product Brief, Requirements with Acceptance Criteria, and Subtasks) using an idempotencyKey. Require explicit confirmation from the Planner before calling.',
        inputSchema: fromJsonSchema<Record<string, unknown>>({
          type: 'object',
          properties: {
            workspaceId: { type: 'string', format: 'uuid', description: 'Target Workspace id' },
            folderId: {
              anyOf: [{ type: 'string', format: 'uuid' }, { type: 'null' }],
              description: 'Optional target Folder id',
            },
            idempotencyKey: {
              type: 'string',
              minLength: 1,
              maxLength: 128,
              description: 'Stable retry key supplied per publish attempt',
            },
            plan: { type: 'object', description: 'Complete Plan section' },
            prd: { type: 'object', description: 'Complete PRD section (brief and requirements)' },
            tasks: { type: 'object', description: 'Complete Tasks section (subtasks)' },
          },
          required: ['workspaceId', 'idempotencyKey', 'plan', 'prd', 'tasks'],
          additionalProperties: false,
        }),
        annotations: PUBLISH_IDEMPOTENT,
      },
      (args) =>
        guarded(() => publishGroomedFeature(userId, args, { clientId: clientIdOf(ctx.authInfo) })),
    );
  }

  return server;
}
