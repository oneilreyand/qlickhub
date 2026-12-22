import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, randomBytes } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import {
  MCP_AGENT_FORBIDDEN_INPUT_FIELDS,
  MCP_P15_TOOL_VISIBILITY,
  type EffortBaseline,
  type InAppNotification,
  type LeaderBlockerBoard,
  type LeaderFeatureDetail,
  type LeaderFlowMetrics,
  type LeaderQualityBoard,
  type LeaderTeamReport,
  type LeaderWorkload,
  type ListNotificationsResponse,
  type McpMarkAllNotificationsReadResult,
  type QaAssuranceRolloutSettings,
  type TaskAttachment,
  type TaskAttachmentListResponse,
  type UserCapacity,
  type UserTimeOff,
  type WorkCalendar,
  type WorkspaceActivityListResponse,
  type WorkspaceWithRole,
} from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { env } from '../../../config/env.js';
import {
  AuthSessionModel,
  NotificationModel,
  NotificationOutboxModel,
  QaAssuranceRolloutEventModel,
  QaAssuranceRolloutSettingsModel,
  TaskActivityModel,
  TaskAttachmentModel,
  TaskBlockerModel,
  TaskModel,
  UserCapacityModel,
  UserModel,
  UserTimeOffModel,
  WorkFolderModel,
  WorkspaceHolidayModel,
  WorkspaceMemberModel,
  WorkspaceMemberSpecialtyModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { sequelize } from '../../../db/sequelize.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';
import {
  getEffortBaselineMcp,
  getLeaderBlockersMcp,
  getLeaderFeatureMcp,
  getLeaderFlowMcp,
  getLeaderQualityBoardMcp,
  getLeaderTeamReportMcp,
  getLeaderWorkloadMcp,
  getMyCapacityMcp,
  getQaAssuranceRolloutMcp,
  getWorkCalendarMcp,
  getWorkspaceMcp,
  listNotificationsMcp,
  listTaskAttachmentsMcp,
  listWorkspaceActivitiesMcp,
} from '../mcpReadService.js';
import {
  addMyTimeOffMcp,
  markAllNotificationsReadMcp,
  markNotificationReadMcp,
  updateMyCapacityMcp,
} from '../mcpWriteService.js';

const COOKIE_SECRET = 'p15-pg-integration-cookie-secret-0123456789abcdef';
const REDIRECT_REGISTERED = 'http://127.0.0.1/callback';
const REDIRECT_USED = 'http://127.0.0.1:54816/callback';

const P15_LEADER_READ_TOOLS = [
  'get_leader_flow',
  'get_leader_quality_board',
  'get_leader_workload',
  'get_leader_blockers',
  'get_leader_feature',
  'get_leader_team_report',
] as const;

const P15_SHARED_READ_TOOLS = [
  'get_effort_baseline',
  'get_workspace',
  'list_workspace_activities',
  'get_qa_assurance_rollout',
  'get_work_calendar',
  'list_task_attachments',
  'get_my_capacity',
  'list_notifications',
] as const;

class Jar {
  private cookies = new Map<string, string>();
  store(res: Response) {
    for (const line of res.headers.getSetCookie()) {
      const [pair] = line.split(';');
      const idx = pair.indexOf('=');
      if (idx > 0) this.cookies.set(pair.slice(0, idx), pair.slice(idx + 1));
    }
  }
  header() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  }
}

function extractCsrf(page: string): string {
  const match = /name="_csrf" value="([^"]+)"/.exec(page);
  assert.ok(match, 'expected hidden _csrf input');
  return match[1];
}

function pkce() {
  const verifier = randomBytes(32).toString('base64url');
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') };
}

function parseToolJson<T>(result: {
  isError?: boolean;
  content: Array<{ type: string; text?: string }>;
}): T {
  assert.notEqual(result.isError, true, `unexpected tool error: ${result.content[0]?.text}`);
  const text = result.content[0]?.text;
  assert.equal(typeof text, 'string');
  return JSON.parse(text!) as T;
}

function withoutWallClock<
  T extends { generatedAt?: string; from?: string | null; to?: string },
>(value: T): Omit<T, 'generatedAt' | 'from' | 'to'> {
  const copy = { ...value };
  delete copy.generatedAt;
  delete copy.from;
  delete copy.to;
  return copy;
}

describe('MCP P15 Leader Hub, Workspace Operational & Personal PostgreSQL integration (REQ-15, K4, K6, K9=a, AUTH-011, ADR-043)', () => {
  let server: Server;
  let baseUrl: string;
  let apiBaseUrl: string;
  let resourceUrl: string;
  let issuerUrl: string;
  let clientId = '';

  let ownerUser: UserModel;
  let poUser: UserModel;
  let devBeUser: UserModel;
  let otherDevUser: UserModel;
  let qaUser: UserModel;
  let supportUser: UserModel;
  let foreignOwnerUser: UserModel;

  let ownerToken: string;
  let poToken: string;
  let devBeToken: string;
  let qaToken: string;
  let supportToken: string;

  let primaryWs: WorkspaceModel;
  let foreignWs: WorkspaceModel;
  let archivedWs: WorkspaceModel;
  let primaryFolder: WorkFolderModel;
  let foreignFolder: WorkFolderModel;

  let featureTask: TaskModel;
  let devSubtask: TaskModel;
  let foreignFeature: TaskModel;
  let attachmentRow: TaskAttachmentModel;
  let devNotif1: NotificationModel;
  let devNotif2: NotificationModel;
  let ownerNotif: NotificationModel;

  const createdUids: string[] = [];
  const saved = { ...process.env };
  const savedEnvConfig = { ...env };
  const password = 'P15-OAuth-Password!';

  async function mintToken(user: UserModel): Promise<string> {
    const jar = new Jar();
    const { verifier, challenge } = pkce();
    const authParams = new URLSearchParams({
      client_id: clientId,
      redirect_uri: REDIRECT_USED,
      response_type: 'code',
      scope: 'mcp',
      state: `p15-${randomBytes(6).toString('hex')}`,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      resource: resourceUrl,
    });

    const go = async (url: string, init: RequestInit = {}) => {
      const res = await fetch(new URL(url, baseUrl), {
        ...init,
        redirect: 'manual',
        headers: { ...(init.headers ?? {}), cookie: jar.header() },
      });
      jar.store(res);
      return res;
    };

    let res = await go(`/oauth/auth?${authParams}`);
    let callbackUrl: URL | undefined;
    for (let hop = 0; hop < 10; hop += 1) {
      const location = res.headers.get('location');
      assert.ok(location, `hop ${hop}: expected redirect, got ${res.status}`);
      if (location.startsWith('http://127.0.0.1:54816/')) {
        callbackUrl = new URL(location);
        break;
      }
      const match = /\/oauth\/interaction\/([^/?]+)$/.exec(new URL(location, baseUrl).pathname);
      if (match) {
        createdUids.push(match[1]);
        const page = await (await go(location)).text();
        const csrf = extractCsrf(page);
        if (page.includes('/confirm') && !page.includes('/login')) {
          res = await go(`/oauth/interaction/${match[1]}/confirm`, {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded', origin: baseUrl },
            body: new URLSearchParams({ _csrf: csrf }),
          });
        } else {
          res = await go(`/oauth/interaction/${match[1]}/login`, {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded', origin: baseUrl },
            body: new URLSearchParams({ _csrf: csrf, email: user.email, password }),
          });
        }
        continue;
      }
      res = await go(location);
    }
    assert.ok(callbackUrl, 'OAuth flow did not reach callback');

    const tokenRes = await fetch(`${issuerUrl}/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: callbackUrl.searchParams.get('code')!,
        redirect_uri: REDIRECT_USED,
        client_id: clientId,
        code_verifier: verifier,
        resource: resourceUrl,
      }),
    });
    assert.equal(tokenRes.status, 200);
    return ((await tokenRes.json()) as { access_token: string }).access_token;
  }

  async function apiGet<T>(user: UserModel, path: string): Promise<T> {
    const sid = await sessionManager.createSession(user.id, 'P15 Parity', '127.0.0.1');
    const cookie = `${accessTokenCookieName}=${signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      sessionId: sid,
    })}`;
    const res = await fetch(`${apiBaseUrl}${path}`, { headers: { cookie } });
    const text = await res.text();
    assert.equal(res.status, 200, `REST GET ${path} -> ${res.status}: ${text}`);
    return JSON.parse(text) as T;
  }

  async function withMcpClient<T>(
    accessToken: string,
    fn: (client: Client) => Promise<T>,
  ): Promise<T> {
    const client = new Client(
      { name: 'p15-integration-client', version: '1.0.0' },
      { versionNegotiation: { mode: { pin: '2026-07-28' } } },
    );
    const transport = new StreamableHTTPClientTransport(new URL(resourceUrl), {
      authProvider: { token: async () => accessToken },
    });
    await client.connect(transport);
    try {
      return await fn(client);
    } finally {
      await client.close();
    }
  }

  before(async () => {
    const target = new URL(env.DATABASE_URL);
    assert.equal(env.NODE_ENV, 'test');
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(target.hostname));
    assert.match(target.pathname, /test/);
    await sequelize.authenticate();

    const tmpSrv = express().listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => tmpSrv.once('listening', resolve));
    const port = (tmpSrv.address() as AddressInfo).port;
    await new Promise<void>((resolve) => tmpSrv.close(() => resolve()));

    baseUrl = `http://localhost:${port}`;
    apiBaseUrl = `${baseUrl}/v1`;
    resourceUrl = `${baseUrl}/mcp`;
    issuerUrl = `${baseUrl}/oauth`;

    process.env.MCP_OAUTH_ENABLED = 'true';
    process.env.MCP_OAUTH_RESOURCE_URL = resourceUrl;
    process.env.MCP_OAUTH_ISSUER_URL = issuerUrl;
    process.env.MCP_OAUTH_COOKIE_SECRET = COOKIE_SECRET;
    process.env.MCP_OAUTH_STORE = 'postgres';
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    process.env.MCP_OAUTH_SIGNING_JWK = JSON.stringify({
      ...privateKey.export({ format: 'jwk' }),
      kid: 'p15-test-es256',
    });

    env.MCP_OAUTH_ENABLED = true;
    env.MCP_OAUTH_RESOURCE_URL = resourceUrl;
    env.MCP_OAUTH_ISSUER_URL = issuerUrl;
    env.MCP_OAUTH_COOKIE_SECRET = COOKIE_SECRET;
    env.MCP_OAUTH_STORE = 'postgres';
    env.MCP_OAUTH_SIGNING_JWK = process.env.MCP_OAUTH_SIGNING_JWK;

    server = createApp().listen(port, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));

    const stamp = Date.now();
    const passwordHash = await bcrypt.hash(password, 4);
    [ownerUser, poUser, devBeUser, otherDevUser, qaUser, supportUser, foreignOwnerUser] =
      await Promise.all([
        UserModel.create({
          email: `mcp_p15_owner_${stamp}@example.com`,
          passwordHash,
          name: 'P15 Owner',
          role: 'owner',
        }),
        UserModel.create({
          email: `mcp_p15_po_${stamp}@example.com`,
          passwordHash,
          name: 'P15 PO',
          role: 'po',
        }),
        UserModel.create({
          email: `mcp_p15_dev_${stamp}@example.com`,
          passwordHash,
          name: 'P15 Dev BE',
          role: 'dev',
        }),
        UserModel.create({
          email: `mcp_p15_other_dev_${stamp}@example.com`,
          passwordHash,
          name: 'P15 Other Dev',
          role: 'dev',
        }),
        UserModel.create({
          email: `mcp_p15_qa_${stamp}@example.com`,
          passwordHash,
          name: 'P15 QA',
          role: 'qa',
        }),
        UserModel.create({
          email: `mcp_p15_support_${stamp}@example.com`,
          passwordHash,
          name: 'P15 Support',
          role: 'viewer',
        }),
        UserModel.create({
          email: `mcp_p15_foreign_owner_${stamp}@example.com`,
          passwordHash,
          name: 'P15 Foreign Owner',
          role: 'owner',
        }),
      ]);

    [primaryWs, foreignWs, archivedWs] = await Promise.all([
      WorkspaceModel.create({
        name: 'P15 Primary Workspace',
        slug: `p15-primary-${stamp}`,
        ownerId: ownerUser.id,
        timezone: 'Asia/Jakarta',
        workingDays: [1, 2, 3, 4, 5],
        defaultWeeklyCapacityPoints: 18,
      }),
      WorkspaceModel.create({
        name: 'P15 Foreign Workspace',
        slug: `p15-foreign-${stamp}`,
        ownerId: foreignOwnerUser.id,
      }),
      WorkspaceModel.create({
        name: 'P15 Archived Workspace',
        slug: `p15-archived-${stamp}`,
        ownerId: ownerUser.id,
        archivedAt: new Date(),
      }),
    ]);

    await QaAssuranceRolloutSettingsModel.bulkCreate([
      { workspaceId: primaryWs.id, mode: 'observe', updatedBy: ownerUser.id },
      { workspaceId: foreignWs.id, mode: 'observe', updatedBy: foreignOwnerUser.id },
      { workspaceId: archivedWs.id, mode: 'observe', updatedBy: ownerUser.id },
    ]);

    await WorkspaceHolidayModel.create({
      workspaceId: primaryWs.id,
      holidayDate: '2026-12-25',
      name: 'Christmas Day',
      createdBy: ownerUser.id,
    });

    [primaryFolder, foreignFolder] = await Promise.all([
      WorkFolderModel.create({
        workspaceId: primaryWs.id,
        name: 'P15 Main Folder',
        position: 0,
        createdBy: ownerUser.id,
      }),
      WorkFolderModel.create({
        workspaceId: foreignWs.id,
        name: 'P15 Foreign Folder',
        position: 0,
        createdBy: foreignOwnerUser.id,
      }),
    ]);

    const memberships = await WorkspaceMemberModel.bulkCreate([
      { workspaceId: primaryWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: primaryWs.id, userId: poUser.id, role: 'po' },
      { workspaceId: primaryWs.id, userId: devBeUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: otherDevUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: qaUser.id, role: 'qa' },
      { workspaceId: primaryWs.id, userId: supportUser.id, role: 'support' },
      { workspaceId: foreignWs.id, userId: foreignOwnerUser.id, role: 'owner' },
      { workspaceId: archivedWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: archivedWs.id, userId: devBeUser.id, role: 'dev' },
    ]);

    await WorkspaceMemberSpecialtyModel.bulkCreate([
      {
        workspaceId: primaryWs.id,
        workspaceMemberId: memberships[2]!.id,
        specialty: 'backend',
        createdBy: ownerUser.id,
      },
      {
        workspaceId: primaryWs.id,
        workspaceMemberId: memberships[3]!.id,
        specialty: 'backend',
        createdBy: ownerUser.id,
      },
    ]);

    [featureTask, foreignFeature] = await Promise.all([
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        title: 'P15 Leader Checkout Feature',
        status: 'in_progress',
        priority: 'high',
        reporterId: poUser.id,
      }),
      TaskModel.create({
        workspaceId: foreignWs.id,
        folderId: foreignFolder.id,
        title: 'P15 Foreign Workspace Feature',
        status: 'todo',
        priority: 'medium',
        reporterId: foreignOwnerUser.id,
      }),
    ]);

    devSubtask = await TaskModel.create({
      workspaceId: primaryWs.id,
      folderId: primaryFolder.id,
      parentTaskId: featureTask.id,
      title: 'P15 BE Payment Subtask',
      status: 'in_progress',
      priority: 'high',
      deliveryArea: 'backend',
      effort: 'm',
      reporterId: poUser.id,
      assigneeId: devBeUser.id,
    });

    await TaskBlockerModel.create({
      workspaceId: primaryWs.id,
      taskId: devSubtask.id,
      openedBy: devBeUser.id,
      picUserId: ownerUser.id,
      category: 'dependency',
      description: 'Waiting on sandbox settlement key.',
    });

    await TaskActivityModel.create({
      workspaceId: primaryWs.id,
      taskId: featureTask.id,
      actorId: ownerUser.id,
      action: 'task_updated',
      metadataJson: { source: 'p15_seed' },
    });

    attachmentRow = await TaskAttachmentModel.create({
      workspaceId: primaryWs.id,
      taskId: featureTask.id,
      fileName: 'payment-flow.png',
      fileSize: 2048,
      mimeType: 'image/png',
      storageRef: `p15/${stamp}/payment-flow.png`,
      storageProvider: 'local',
      category: 'product_media',
      caption: 'Checkout wireframe',
      uploaderId: poUser.id,
    });

    [devNotif1, devNotif2, ownerNotif] = await Promise.all([
      NotificationModel.create({
        userId: devBeUser.id,
        workspaceId: primaryWs.id,
        taskId: devSubtask.id,
        actorId: poUser.id,
        type: 'assignment',
        title: 'Assigned P15 BE Subtask',
        message: 'You were assigned P15 BE Payment Subtask.',
      }),
      NotificationModel.create({
        userId: devBeUser.id,
        workspaceId: primaryWs.id,
        taskId: devSubtask.id,
        actorId: ownerUser.id,
        type: 'blocker',
        title: 'Blocker opened',
        message: 'Waiting on sandbox settlement key.',
      }),
      NotificationModel.create({
        userId: ownerUser.id,
        workspaceId: primaryWs.id,
        taskId: featureTask.id,
        actorId: devBeUser.id,
        type: 'blocker',
        title: 'Owner blocker ping',
        message: 'Sandbox settlement key requested.',
      }),
    ]);

    const reg = await fetch(`${issuerUrl}/reg`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_name: 'P15 Leader & Personal Client',
        redirect_uris: [REDIRECT_REGISTERED],
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
        scope: 'mcp',
      }),
    });
    assert.equal(reg.status, 201);
    clientId = ((await reg.json()) as { client_id: string }).client_id;

    [ownerToken, poToken, devBeToken, qaToken, supportToken] = await Promise.all([
      mintToken(ownerUser),
      mintToken(poUser),
      mintToken(devBeUser),
      mintToken(qaUser),
      mintToken(supportUser),
    ]);
  });

  after(async () => {
    process.env = saved;
    Object.assign(env, savedEnvConfig);
    if (server?.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }

    const wsIds = [primaryWs?.id, foreignWs?.id, archivedWs?.id].filter(Boolean);
    const userIds = [
      ownerUser?.id,
      poUser?.id,
      devBeUser?.id,
      otherDevUser?.id,
      qaUser?.id,
      supportUser?.id,
      foreignOwnerUser?.id,
    ].filter(Boolean);

    if (clientId || userIds.length > 0 || createdUids.length > 0) {
      await sequelize.query(
        `DELETE FROM public.mcp_oauth_store
         WHERE id = $1
            OR payload->>'clientId' = $1
            OR payload->>'accountId' = ANY($2::text[])
            OR grant_id IN (
              SELECT id FROM public.mcp_oauth_store
              WHERE model = 'Grant' AND payload->>'accountId' = ANY($2::text[])
            )
            OR uid = ANY($3::text[])`,
        { bind: [clientId ?? '', userIds, createdUids], logging: false },
      );
    }

    if (userIds.length > 0) {
      await UserTimeOffModel.destroy({ where: { userId: userIds }, force: true });
      await UserCapacityModel.destroy({ where: { userId: userIds }, force: true });
      await NotificationModel.destroy({ where: { userId: userIds }, force: true });
    }
    if (wsIds.length > 0) {
      await NotificationOutboxModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskAttachmentModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskBlockerModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskModel.destroy({
        where: { workspaceId: wsIds, parentTaskId: { [Op.ne]: null } },
        force: true,
      });
      await TaskModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkspaceHolidayModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkFolderModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await QaAssuranceRolloutEventModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await QaAssuranceRolloutSettingsModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkspaceMemberSpecialtyModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkspaceMemberModel.unscoped().destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkspaceModel.destroy({ where: { id: wsIds }, force: true });
    }
    if (userIds.length > 0) {
      await AuthSessionModel.destroy({ where: { userId: userIds } });
      await UserModel.destroy({ where: { id: userIds }, force: true });
    }
    await sequelize.close();
  });

  test('K4 role-filtered tools/list: Owner 118 / PO 91 / Dev 65 / QA 102 / support 8, annotations, K9=a, AI-021 bans', async () => {
    const inspectTools = (token: string) =>
      withMcpClient(token, async (client) => {
        const listed = await client.listTools();
        return new Map(listed.tools.map((tool) => [tool.name, tool]));
      });

    const [ownerMap, poMap, devMap, qaMap, supportMap] = await Promise.all([
      inspectTools(ownerToken),
      inspectTools(poToken),
      inspectTools(devBeToken),
      inspectTools(qaToken),
      inspectTools(supportToken),
    ]);

    assert.equal(ownerMap.size, 118);
    assert.equal(poMap.size, 91);
    assert.equal(devMap.size, 65);
    assert.equal(qaMap.size, 102);
    assert.equal(supportMap.size, 8);

    for (const leaderTool of P15_LEADER_READ_TOOLS) {
      assert.ok(ownerMap.has(leaderTool), `Owner must see ${leaderTool}`);
      assert.equal(ownerMap.get(leaderTool)?.annotations?.readOnlyHint, true);
      assert.ok(!poMap.has(leaderTool), `PO must NOT see ${leaderTool}`);
      assert.ok(!devMap.has(leaderTool), `Dev must NOT see ${leaderTool}`);
      assert.ok(!qaMap.has(leaderTool), `QA must NOT see ${leaderTool}`);
      assert.ok(!supportMap.has(leaderTool), `Support must NOT see ${leaderTool}`);
    }

    for (const sharedRead of P15_SHARED_READ_TOOLS) {
      assert.ok(ownerMap.has(sharedRead));
      assert.ok(poMap.has(sharedRead));
      assert.ok(devMap.has(sharedRead));
      assert.ok(qaMap.has(sharedRead));
      assert.ok(!supportMap.has(sharedRead), `Support must NOT see ${sharedRead}`);
      assert.equal(devMap.get(sharedRead)?.annotations?.readOnlyHint, true);
    }

    for (const rule of MCP_P15_TOOL_VISIBILITY) {
      const devTool = devMap.get(rule.name);
      assert.ok(devTool, `Dev must see ${rule.name}`);
      assert.equal(devTool.annotations?.readOnlyHint, false);
      assert.equal(devTool.annotations?.destructiveHint, false);
      assert.match(devTool.description ?? '', /confirmation/i);
      assert.ok(!supportMap.has(rule.name), `Support must NOT see ${rule.name}`);

      const props = Object.keys(
        (devTool.inputSchema as { properties?: Record<string, unknown> }).properties ?? {},
      );
      assert.ok(!props.includes('userId'), `${rule.name} must NOT expose userId (K9=a)`);
      assert.ok(!props.includes('reason'), `${rule.name} must NOT expose reason`);
      for (const banned of MCP_AGENT_FORBIDDEN_INPUT_FIELDS) {
        assert.ok(!props.includes(banned), `P15 tool ${rule.name} must not expose ${banned}`);
      }
    }
  });

  test('Leader Hub 6 tools match REST responses and fail closed on non-leaders & cross-Workspace AUTH-011', async () => {
    await withMcpClient(ownerToken, async (ownerClient) => {
      const [
        mcpFlow,
        mcpQuality,
        mcpWorkload,
        mcpBlockers,
        mcpFeature,
        mcpTeamReport,
        restFlow,
        restQuality,
        restWorkload,
        restBlockers,
        restFeature,
        restTeamReport,
      ] = await Promise.all([
        ownerClient
          .callTool({
            name: 'get_leader_flow',
            arguments: { workspaceIds: [primaryWs.id], timeframe: 'month' },
          })
          .then((r) => parseToolJson<LeaderFlowMetrics>(r as never)),
        ownerClient
          .callTool({
            name: 'get_leader_quality_board',
            arguments: { workspaceIds: [primaryWs.id], timeframe: 'month' },
          })
          .then((r) => parseToolJson<LeaderQualityBoard>(r as never)),
        ownerClient
          .callTool({
            name: 'get_leader_workload',
            arguments: { workspaceIds: [primaryWs.id], weeks: 4 },
          })
          .then((r) => parseToolJson<LeaderWorkload>(r as never)),
        ownerClient
          .callTool({
            name: 'get_leader_blockers',
            arguments: { workspaceIds: [primaryWs.id] },
          })
          .then((r) => parseToolJson<LeaderBlockerBoard>(r as never)),
        ownerClient
          .callTool({
            name: 'get_leader_feature',
            arguments: { featureId: featureTask.id },
          })
          .then((r) => parseToolJson<LeaderFeatureDetail>(r as never)),
        ownerClient
          .callTool({
            name: 'get_leader_team_report',
            arguments: { workspaceIds: [primaryWs.id], period: 'weekly' },
          })
          .then((r) => parseToolJson<LeaderTeamReport>(r as never)),
        apiGet<{ data: LeaderFlowMetrics }>(
          ownerUser,
          `/leader/flow?workspaceIds=${primaryWs.id}&timeframe=month`,
        ),
        apiGet<{ data: LeaderQualityBoard }>(
          ownerUser,
          `/leader/quality-board?workspaceIds=${primaryWs.id}&timeframe=month`,
        ),
        apiGet<{ data: LeaderWorkload }>(
          ownerUser,
          `/leader/workload?workspaceIds=${primaryWs.id}&weeks=4`,
        ),
        apiGet<{ data: LeaderBlockerBoard }>(
          ownerUser,
          `/leader/blockers?workspaceIds=${primaryWs.id}`,
        ),
        apiGet<{ data: LeaderFeatureDetail }>(ownerUser, `/leader/features/${featureTask.id}`),
        apiGet<{ data: LeaderTeamReport }>(
          ownerUser,
          `/leader/team-report?workspaceIds=${primaryWs.id}&period=weekly`,
        ),
      ]);

      assert.deepEqual(withoutWallClock(mcpFlow), withoutWallClock(restFlow.data));
      assert.equal(mcpFlow.from?.slice(0, 10), restFlow.data.from?.slice(0, 10));
      assert.equal(mcpFlow.to.slice(0, 10), restFlow.data.to.slice(0, 10));
      assert.deepEqual(withoutWallClock(mcpQuality), withoutWallClock(restQuality.data));
      assert.equal(mcpQuality.from?.slice(0, 10), restQuality.data.from?.slice(0, 10));
      assert.equal(mcpQuality.to.slice(0, 10), restQuality.data.to.slice(0, 10));
      assert.deepEqual(withoutWallClock(mcpWorkload), withoutWallClock(restWorkload.data));
      assert.deepEqual(withoutWallClock(mcpBlockers), withoutWallClock(restBlockers.data));
      assert.deepEqual(withoutWallClock(mcpFeature), withoutWallClock(restFeature.data));
      assert.deepEqual(withoutWallClock(mcpTeamReport), withoutWallClock(restTeamReport.data));
      assert.equal(mcpBlockers.open.length, 1);
      assert.equal(mcpFeature.feature.id, featureTask.id);
    });

    // AUTH-011: foreign Feature returns NOT_FOUND; foreign workspaceIds rejected FORBIDDEN; non-leaders FORBIDDEN
    await assert.rejects(
      () => getLeaderFeatureMcp(ownerUser.id, { featureId: foreignFeature.id }),
      /NOT_FOUND:/,
    );
    for (const fn of [
      () => getLeaderFlowMcp(ownerUser.id, { workspaceIds: [foreignWs.id] }),
      () => getLeaderQualityBoardMcp(ownerUser.id, { workspaceIds: [foreignWs.id] }),
      () => getLeaderWorkloadMcp(ownerUser.id, { workspaceIds: [foreignWs.id] }),
      () => getLeaderBlockersMcp(ownerUser.id, { workspaceIds: [foreignWs.id] }),
      () => getLeaderTeamReportMcp(ownerUser.id, { workspaceIds: [foreignWs.id] }),
    ]) {
      await assert.rejects(fn, /FORBIDDEN:/);
    }

    for (const nonLeader of [poUser, devBeUser, qaUser, supportUser]) {
      await assert.rejects(() => getLeaderFlowMcp(nonLeader.id, {}), /FORBIDDEN:/);
      await assert.rejects(() => getLeaderQualityBoardMcp(nonLeader.id, {}), /FORBIDDEN:/);
      await assert.rejects(() => getLeaderWorkloadMcp(nonLeader.id, {}), /FORBIDDEN:/);
      await assert.rejects(() => getLeaderBlockersMcp(nonLeader.id, {}), /FORBIDDEN:/);
      await assert.rejects(
        () => getLeaderFeatureMcp(nonLeader.id, { featureId: featureTask.id }),
        /FORBIDDEN:/,
      );
      await assert.rejects(() => getLeaderTeamReportMcp(nonLeader.id, {}), /FORBIDDEN:/);
    }
  });

  test('Workspace reads, list_task_attachments (ADR-043), personal capacity (K9=a), and notifications match REST & guards', async () => {
    await withMcpClient(devBeToken, async (devClient) => {
      // 1. Workspace operational reads + list_task_attachments parity
      const [
        mcpBaseline,
        mcpWorkspace,
        mcpActivities,
        mcpRollout,
        mcpCalendar,
        mcpAttachments,
        restBaseline,
        restWorkspace,
        restActivities,
        restRollout,
        restCalendar,
        restAttachments,
      ] = await Promise.all([
        devClient
          .callTool({ name: 'get_effort_baseline', arguments: { workspaceId: primaryWs.id } })
          .then((r) => parseToolJson<EffortBaseline>(r as never)),
        devClient
          .callTool({ name: 'get_workspace', arguments: { workspaceId: primaryWs.id } })
          .then((r) => parseToolJson<WorkspaceWithRole>(r as never)),
        devClient
          .callTool({
            name: 'list_workspace_activities',
            arguments: { workspaceId: primaryWs.id, entityType: 'task', limit: 10 },
          })
          .then((r) => parseToolJson<WorkspaceActivityListResponse>(r as never)),
        devClient
          .callTool({
            name: 'get_qa_assurance_rollout',
            arguments: { workspaceId: primaryWs.id },
          })
          .then((r) => parseToolJson<QaAssuranceRolloutSettings>(r as never)),
        devClient
          .callTool({ name: 'get_work_calendar', arguments: { workspaceId: primaryWs.id } })
          .then((r) => parseToolJson<WorkCalendar>(r as never)),
        devClient
          .callTool({
            name: 'list_task_attachments',
            arguments: { workspaceId: primaryWs.id, taskId: featureTask.id },
          })
          .then((r) => parseToolJson<TaskAttachmentListResponse>(r as never)),
        apiGet<{ data: EffortBaseline }>(
          devBeUser,
          `/workspaces/${primaryWs.id}/effort-baseline`,
        ),
        apiGet<{ data: WorkspaceWithRole }>(devBeUser, `/workspaces/${primaryWs.id}`),
        apiGet<{ data: WorkspaceActivityListResponse }>(
          devBeUser,
          `/workspaces/${primaryWs.id}/activities?entityType=task&limit=10`,
        ),
        apiGet<{ data: QaAssuranceRolloutSettings }>(
          devBeUser,
          `/workspaces/${primaryWs.id}/qa-assurance-rollout`,
        ),
        apiGet<{ data: WorkCalendar }>(devBeUser, `/workspaces/${primaryWs.id}/calendar`),
        apiGet<{ attachments: TaskAttachment[] }>(
          devBeUser,
          `/workspaces/${primaryWs.id}/tasks/${featureTask.id}/attachments`,
        ),
      ]);

      assert.deepEqual(mcpBaseline, restBaseline.data);
      assert.deepEqual(mcpWorkspace, restWorkspace.data);
      assert.deepEqual(mcpActivities, restActivities.data);
      assert.deepEqual(mcpRollout, restRollout.data);
      assert.deepEqual(mcpCalendar, restCalendar.data);
      assert.equal(mcpCalendar.holidays.length, 1);
      assert.deepEqual(mcpAttachments.attachments, restAttachments.attachments);
      assert.equal(mcpAttachments.attachments[0]?.id, attachmentRow.id);

      // 2. Personal Capacity (K9=a): read, update, add time off, conflict check, reset to null
      const initialCap = parseToolJson<UserCapacity>(
        (await devClient.callTool({ name: 'get_my_capacity', arguments: {} })) as never,
      );
      assert.equal(initialCap.userId, devBeUser.id);
      assert.equal(initialCap.weeklyPoints, null);

      const updatedCap = parseToolJson<UserCapacity>(
        (await devClient.callTool({
          name: 'update_my_capacity',
          arguments: { weeklyPoints: 25 },
        })) as never,
      );
      assert.equal(updatedCap.weeklyPoints, 25);
      assert.equal(updatedCap.effectiveWeeklyPoints, 25);

      const createdLeave = parseToolJson<UserTimeOff>(
        (await devClient.callTool({
          name: 'add_my_time_off',
          arguments: { startDate: '2027-01-10', endDate: '2027-01-12' },
        })) as never,
      );
      assert.equal(createdLeave.startDate, '2027-01-10');

      const [mcpCapAfter, restCapAfter] = await Promise.all([
        devClient
          .callTool({ name: 'get_my_capacity', arguments: {} })
          .then((r) => parseToolJson<UserCapacity>(r as never)),
        apiGet<{ data: UserCapacity }>(devBeUser, '/me/capacity'),
      ]);
      assert.deepEqual(mcpCapAfter, restCapAfter.data);
      assert.equal(mcpCapAfter.timeOff.length, 1);

      // Overlap conflict
      const overlapRes = (await devClient.callTool({
        name: 'add_my_time_off',
        arguments: { startDate: '2027-01-11', endDate: '2027-01-13' },
      })) as { isError?: boolean; content: Array<{ type: string; text?: string }> };
      assert.equal(overlapRes.isError, true);
      assert.match(overlapRes.content[0]?.text ?? '', /CONFLICT:/);

      const resetCap = parseToolJson<UserCapacity>(
        (await devClient.callTool({
          name: 'update_my_capacity',
          arguments: { weeklyPoints: null },
        })) as never,
      );
      assert.equal(resetCap.weeklyPoints, null);
      assert.equal(resetCap.source, 'workspace_default');

      // 3. Notifications lifecycle: list parity, mark one read, mark all read (workspace + archived reject)
      const [mcpNotifs, restNotifs] = await Promise.all([
        devClient
          .callTool({
            name: 'list_notifications',
            arguments: { workspaceId: primaryWs.id, unreadOnly: true, limit: 10 },
          })
          .then((r) => parseToolJson<ListNotificationsResponse>(r as never)),
        apiGet<{ data: ListNotificationsResponse }>(
          devBeUser,
          `/notifications?workspaceId=${primaryWs.id}&unreadOnly=true&limit=10`,
        ),
      ]);
      assert.deepEqual(mcpNotifs, restNotifs.data);
      assert.equal(mcpNotifs.unreadCount, 2);

      const markedOne = parseToolJson<InAppNotification>(
        (await devClient.callTool({
          name: 'mark_notification_read',
          arguments: { notificationId: devNotif1.id },
        })) as never,
      );
      assert.equal(markedOne.isRead, true);
      assert.ok(markedOne.readAt);

      const markedAll = parseToolJson<McpMarkAllNotificationsReadResult>(
        (await devClient.callTool({
          name: 'mark_all_notifications_read',
          arguments: { workspaceId: primaryWs.id },
        })) as never,
      );
      assert.equal(markedAll.success, true);
      assert.equal(markedAll.updatedCount, 1);

      const remainingUnread = parseToolJson<ListNotificationsResponse>(
        (await devClient.callTool({
          name: 'list_notifications',
          arguments: { workspaceId: primaryWs.id, unreadOnly: true },
        })) as never,
      );
      assert.equal(remainingUnread.unreadCount, 0);
      assert.equal(devNotif2.id.length > 0, true);
    });

    // Guard checks: ADR-043 unassigned dev, cross-user notification isolation, support block, archived workspace block
    await assert.rejects(
      () =>
        listTaskAttachmentsMcp(otherDevUser.id, {
          workspaceId: primaryWs.id,
          taskId: featureTask.id,
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () => markNotificationReadMcp(devBeUser.id, { notificationId: ownerNotif.id }),
      /NOT_FOUND:/,
    );
    await assert.rejects(
      () => markAllNotificationsReadMcp(devBeUser.id, { workspaceId: archivedWs.id }),
      /CONFLICT:/,
    );

    for (const call of [
      () => getEffortBaselineMcp(supportUser.id, { workspaceId: primaryWs.id }),
      () => getWorkspaceMcp(supportUser.id, { workspaceId: primaryWs.id }),
      () => listWorkspaceActivitiesMcp(supportUser.id, { workspaceId: primaryWs.id }),
      () => getQaAssuranceRolloutMcp(supportUser.id, { workspaceId: primaryWs.id }),
      () => getWorkCalendarMcp(supportUser.id, { workspaceId: primaryWs.id }),
      () =>
        listTaskAttachmentsMcp(supportUser.id, {
          workspaceId: primaryWs.id,
          taskId: featureTask.id,
        }),
      () => getMyCapacityMcp(supportUser.id, {}),
      () => updateMyCapacityMcp(supportUser.id, { weeklyPoints: 10 }),
      () =>
        addMyTimeOffMcp(supportUser.id, { startDate: '2027-02-01', endDate: '2027-02-02' }),
      () => listNotificationsMcp(supportUser.id, {}),
      () => markNotificationReadMcp(supportUser.id, { notificationId: devNotif1.id }),
      () => markAllNotificationsReadMcp(supportUser.id, {}),
    ]) {
      await assert.rejects(call, /FORBIDDEN:/);
    }
  });
});
