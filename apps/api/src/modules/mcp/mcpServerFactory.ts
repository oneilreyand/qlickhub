import {
  McpServer,
  fromJsonSchema,
  type CallToolResult,
  type McpRequestContext,
} from '@modelcontextprotocol/server';
import { UserModel } from '../../db/models/user.js';
import { isPlanner } from '../../policies/shared.js';
import { workspaceService } from '../workspaces/workspaceService.js';
import { workQueueService } from '../workQueue/workQueueService.js';
import {
  getPlannerFeatureSpec,
  listPlannerFeatureFolders,
  previewGroomedFeature,
  publishGroomedFeature,
} from './mcpGroomingService.js';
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

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function ok(data: unknown): CallToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(data) }] };
}

/** Domain errors use Qlick Hub's `CODE: message` convention; mask unexpected internals. */
function failure(error: unknown): CallToolResult {
  const message = error instanceof Error ? error.message : 'Unexpected error.';
  const safe = /^(FORBIDDEN|NOT_FOUND|BAD_REQUEST|CONFLICT):/.test(message)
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
  const server = new McpServer({ name: 'qlickhub', version: '1.0.0' });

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
        return workQueueService.getRoleAwareQueue(workspaceId, userId);
      }),
  );

  // K4 role-filtered tools/list: visible only when the principal holds a planner role (owner/admin/po)
  // in at least one non-archived Workspace.
  const plannerWorkspaces = (await workspaceService.getUserWorkspaces(userId)).filter(
    (ws) => !ws.archivedAt && isPlanner(ws.myRole),
  );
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
