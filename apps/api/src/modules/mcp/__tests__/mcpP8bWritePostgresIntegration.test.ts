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
  MCP_P8B_TOOL_VISIBILITY,
  MCP_WRITE_TOOL_VISIBILITY,
  type BugResolutionEvent,
  type BugRetestAttempt,
  type BugRetestRun,
  type BugWithContext,
  type McpListTestCaseVersionsResult,
  type QaTestCycle,
  type TaskTestExecutionWorkspace,
  type TestCase,
  type TestResultEvidenceLink,
  type TestRun,
} from '@qlick/contracts';
import { getTaskTestExecutionsMcp } from '../mcpReadService.js';
import {
  createBugMcp,
  createQaTestCycleMcp,
  reopenBugMcp,
  triageBugMcp,
} from '../mcpWriteService.js';
import { createApp } from '../../../app.js';
import { env } from '../../../config/env.js';
import {
  AcceptanceCriterionModel,
  AuthSessionModel,
  BugActivityModel,
  BugEvidenceLinkModel,
  BugModel,
  BugResolutionEventModel,
  BugRetestAttemptModel,
  FeatureReadinessBaselineModel,
  FeatureReadinessBaselineRequirementModel,
  NotificationOutboxModel,
  QaDocumentModel,
  QaDocumentVersionModel,
  QaTestCycleModel,
  RequirementModel,
  TaskActivityModel,
  TaskModel,
  TaskRequirementModel,
  TestCaseActivityModel,
  TestCaseModel,
  TestCaseRequirementModel,
  TestCaseVersionModel,
  TestResultEvidenceLinkModel,
  TestResultEvidenceManifestModel,
  TestResultModel,
  TestRunModel,
  UserModel,
  WorkFolderModel,
  WorkspaceMemberModel,
  WorkspaceMemberSpecialtyModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { sequelize } from '../../../db/sequelize.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';

const COOKIE_SECRET = 'p8b-pg-integration-cookie-secret-0123456789abcdef';
const REDIRECT_REGISTERED = 'http://127.0.0.1/callback';
const REDIRECT_USED = 'http://127.0.0.1:54895/callback';

const FORBIDDEN_K6_FRAGMENTS = [
  'signoff',
  'sign_off',
  'release_decision',
  'delete',
  'member',
  'role',
  'deploy',
  'governance',
];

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

describe('MCP P8b v3 QA Test Management & Bug Lifecycle PostgreSQL integration (AC-8.2, AC-8.3, AC-9.1, AC-9.2, ADR-041, ADR-043, ADR-048, ADR-052)', () => {
  let server: Server;
  let baseUrl: string;
  let apiBaseUrl: string;
  let issuerUrl: string;
  let resourceUrl: string;
  let clientId: string;

  let ownerUser: UserModel;
  let poUser: UserModel;
  let devBeUser: UserModel;
  let otherDevUser: UserModel;
  let qaUser: UserModel;
  let otherQaUser: UserModel;
  let supportUser: UserModel;
  let outsiderUser: UserModel;

  let ownerToken: string;
  let poToken: string;
  let devBeToken: string;
  let otherDevToken: string;
  let qaToken: string;
  let otherQaToken: string;
  let supportToken: string;
  let outsiderToken: string;

  let primaryWs: WorkspaceModel;
  let archivedWs: WorkspaceModel;
  let primaryFolder: WorkFolderModel;

  let featureTask: TaskModel;
  let devBeSubtask: TaskModel;
  let qaSubtask: TaskModel;
  let reqRow: RequirementModel;
  let acRow: AcceptanceCriterionModel;
  let archivedFeature: TaskModel;
  let archivedReq: RequirementModel;

  const createdUids: string[] = [];
  const saved = { ...process.env };
  const savedEnvConfig = { ...env };
  const password = 'P8b-OAuth-Password!';

  async function mintToken(user: UserModel): Promise<string> {
    const cookieJar = new Jar();
    const { verifier, challenge } = pkce();
    const authParams = new URLSearchParams({
      client_id: clientId,
      redirect_uri: REDIRECT_USED,
      response_type: 'code',
      scope: 'mcp',
      state: `p8b-${randomBytes(6).toString('hex')}`,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      resource: resourceUrl,
    });

    const go = async (url: string, init: RequestInit = {}) => {
      const response = await fetch(new URL(url, baseUrl), {
        ...init,
        redirect: 'manual',
        headers: { ...(init.headers ?? {}), cookie: cookieJar.header() },
      });
      cookieJar.store(response);
      return response;
    };

    let res = await go(`${issuerUrl}/auth?${authParams}`);
    let callbackUrl: URL | undefined;
    for (let hop = 0; hop < 10; hop += 1) {
      const location = res.headers.get('location');
      assert.ok(location, `hop ${hop}: expected redirect, got ${res.status}`);
      if (location.startsWith('http://127.0.0.1:54895/')) {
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
    assert.ok(callbackUrl, `OAuth callback not reached for ${user.email}`);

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

  async function withMcpClient<T>(
    accessToken: string,
    fn: (client: Client) => Promise<T>,
  ): Promise<T> {
    const client = new Client(
      { name: 'p8b-integration-client', version: '1.0.0' },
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

  async function apiGet<T>(user: UserModel, path: string): Promise<T> {
    const sessionId = await sessionManager.createSession(user.id, 'P8b REST Parity', '127.0.0.1');
    try {
      const token = signToken({
        userId: user.id,
        email: user.email,
        role: user.role,
        sessionId,
      });
      const res = await fetch(`${apiBaseUrl}${path}`, {
        headers: { cookie: `${accessTokenCookieName}=${token}` },
      });
      assert.equal(res.status, 200, `GET ${path} returned ${res.status}`);
      return (await res.json()) as T;
    } finally {
      await sessionManager.revokeSession(sessionId);
    }
  }

  before(async () => {
    const target = new URL(env.DATABASE_URL);
    assert.equal(env.NODE_ENV, 'test');
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(target.hostname));
    assert.match(target.pathname, /test/);
    await sequelize.authenticate();

    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const signingJwk = JSON.stringify({
      ...privateKey.export({ format: 'jwk' }),
      kid: 'p8b-test-es256',
    });

    const tmpSrv = express().listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => tmpSrv.once('listening', resolve));
    const port = (tmpSrv.address() as AddressInfo).port;
    await new Promise<void>((resolve) => tmpSrv.close(() => resolve()));

    baseUrl = `http://localhost:${port}`;
    apiBaseUrl = `${baseUrl}/v1`;
    issuerUrl = `${baseUrl}/oauth`;
    resourceUrl = `${baseUrl}/mcp`;

    process.env.MCP_OAUTH_ENABLED = 'true';
    process.env.MCP_OAUTH_RESOURCE_URL = resourceUrl;
    process.env.MCP_OAUTH_ISSUER_URL = issuerUrl;
    process.env.MCP_OAUTH_COOKIE_SECRET = COOKIE_SECRET;
    process.env.MCP_OAUTH_SIGNING_JWK = signingJwk;
    process.env.MCP_OAUTH_STORE = 'postgres';

    server = createApp().listen(port, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));

    const stamp = Date.now();
    const passwordHash = await bcrypt.hash(password, 4);
    [ownerUser, poUser, devBeUser, otherDevUser, qaUser, otherQaUser, supportUser, outsiderUser] =
      await Promise.all([
        UserModel.create({
          email: `mcp_p8b_owner_${stamp}@example.com`,
          passwordHash,
          name: 'P8b Owner',
          role: 'owner',
        }),
        UserModel.create({
          email: `mcp_p8b_po_${stamp}@example.com`,
          passwordHash,
          name: 'P8b PO',
          role: 'po',
        }),
        UserModel.create({
          email: `mcp_p8b_dev_${stamp}@example.com`,
          passwordHash,
          name: 'P8b Assigned Dev',
          role: 'dev',
        }),
        UserModel.create({
          email: `mcp_p8b_other_dev_${stamp}@example.com`,
          passwordHash,
          name: 'P8b Other Dev',
          role: 'dev',
        }),
        UserModel.create({
          email: `mcp_p8b_qa_${stamp}@example.com`,
          passwordHash,
          name: 'P8b Assigned QA',
          role: 'qa',
        }),
        UserModel.create({
          email: `mcp_p8b_other_qa_${stamp}@example.com`,
          passwordHash,
          name: 'P8b Other QA',
          role: 'qa',
        }),
        UserModel.create({
          email: `mcp_p8b_support_${stamp}@example.com`,
          passwordHash,
          name: 'P8b Support',
          role: 'viewer',
        }),
        UserModel.create({
          email: `mcp_p8b_outsider_${stamp}@example.com`,
          passwordHash,
          name: 'P8b Outsider',
          role: 'qa',
        }),
      ]);

    [primaryWs, archivedWs] = await Promise.all([
      WorkspaceModel.create({
        name: 'P8b Primary Workspace',
        slug: `p8b-primary-${stamp}`,
        ownerId: ownerUser.id,
      }),
      WorkspaceModel.create({
        name: 'P8b Archived Secret Workspace',
        slug: `p8b-archived-${stamp}`,
        ownerId: ownerUser.id,
        archivedAt: new Date(),
      }),
    ]);

    primaryFolder = await WorkFolderModel.create({
      workspaceId: primaryWs.id,
      name: 'P8b QA Folder',
      createdBy: ownerUser.id,
    });

    const memberships = await WorkspaceMemberModel.bulkCreate([
      { workspaceId: primaryWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: primaryWs.id, userId: poUser.id, role: 'po' },
      { workspaceId: primaryWs.id, userId: devBeUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: otherDevUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: qaUser.id, role: 'qa' },
      { workspaceId: primaryWs.id, userId: otherQaUser.id, role: 'qa' },
      { workspaceId: primaryWs.id, userId: supportUser.id, role: 'support' },
      { workspaceId: archivedWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: archivedWs.id, userId: qaUser.id, role: 'qa' },
      { workspaceId: archivedWs.id, userId: devBeUser.id, role: 'dev' },
      { workspaceId: archivedWs.id, userId: supportUser.id, role: 'support' },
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

    featureTask = await TaskModel.create({
      workspaceId: primaryWs.id,
      folderId: primaryFolder.id,
      title: 'P8b Billing Reconciliation Feature',
      status: 'todo',
      priority: 'high',
      reporterId: poUser.id,
      startDate: '2026-12-01',
      dueDate: '2026-12-30',
    });

    archivedFeature = await TaskModel.create({
      workspaceId: archivedWs.id,
      title: 'Archived Secret Feature',
      status: 'todo',
      priority: 'medium',
      reporterId: ownerUser.id,
    });

    [devBeSubtask, qaSubtask] = await Promise.all([
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        parentTaskId: featureTask.id,
        title: 'BE Settlement Idempotency',
        deliveryArea: 'backend',
        effort: 'm',
        status: 'in_progress',
        priority: 'high',
        assignmentMode: 'assigned',
        assigneeId: devBeUser.id,
        reporterId: poUser.id,
        startDate: '2026-12-02',
        dueDate: '2026-12-10',
      }),
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        parentTaskId: featureTask.id,
        title: 'QA Settlement Verification',
        deliveryArea: 'qa',
        effort: 's',
        status: 'todo',
        priority: 'medium',
        assignmentMode: 'assigned',
        assigneeId: qaUser.id,
        reporterId: poUser.id,
        startDate: '2026-12-11',
        dueDate: '2026-12-20',
      }),
    ]);

    [reqRow, archivedReq] = await Promise.all([
      RequirementModel.create({
        workspaceId: primaryWs.id,
        code: `REQ-P8B-${stamp}`,
        title: 'Duplicate settlement charge prevented',
        description: 'Reject duplicate idempotency keys cleanly.',
        status: 'active',
        createdBy: poUser.id,
      }),
      RequirementModel.create({
        workspaceId: archivedWs.id,
        code: `REQ-P8B-ARCH-${stamp}`,
        title: 'Archived Req',
        description: 'Archived workspace fixture.',
        status: 'active',
        createdBy: ownerUser.id,
      }),
    ]);

    acRow = await AcceptanceCriterionModel.create({
      workspaceId: primaryWs.id,
      requirementId: reqRow.id,
      sequence: 1,
      text: 'Duplicate idempotency key returns HTTP 409.',
      status: 'active',
      createdBy: poUser.id,
    });

    await TaskRequirementModel.bulkCreate([
      {
        workspaceId: primaryWs.id,
        taskId: featureTask.id,
        requirementId: reqRow.id,
        linkedBy: poUser.id,
      },
      {
        workspaceId: primaryWs.id,
        taskId: devBeSubtask.id,
        requirementId: reqRow.id,
        linkedBy: poUser.id,
      },
      {
        workspaceId: primaryWs.id,
        taskId: qaSubtask.id,
        requirementId: reqRow.id,
        linkedBy: poUser.id,
      },
      {
        workspaceId: archivedWs.id,
        taskId: archivedFeature.id,
        requirementId: archivedReq.id,
        linkedBy: ownerUser.id,
      },
    ]);

    const brief = await QaDocumentModel.create({
      workspaceId: primaryWs.id,
      title: 'P8b Settlement Brief',
      docType: 'product_brief',
      status: 'approved',
      createdBy: poUser.id,
      ownerId: poUser.id,
      currentVersion: 1,
    });
    const briefVersion = await QaDocumentVersionModel.create({
      workspaceId: primaryWs.id,
      documentId: brief.id,
      version: 1,
      title: brief.title,
      contentMarkdown: 'Settlement Brief fixture.',
      createdBy: poUser.id,
    });
    const baseline = await FeatureReadinessBaselineModel.create({
      workspaceId: primaryWs.id,
      featureTaskId: featureTask.id,
      sequence: 1,
      productBriefVersionId: briefVersion.id,
      snapshot: { schemaVersion: 1, integrationFixture: true } as any,
      establishedBy: ownerUser.id,
    });
    await FeatureReadinessBaselineRequirementModel.create({
      workspaceId: primaryWs.id,
      baselineId: baseline.id,
      requirementId: reqRow.id,
    });

    const regRes = await fetch(`${issuerUrl}/reg`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_name: 'P8b MCP Client',
        redirect_uris: [REDIRECT_REGISTERED],
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
        scope: 'mcp',
      }),
    });
    assert.equal(regRes.status, 201);
    clientId = ((await regRes.json()) as { client_id: string }).client_id;

    [
      ownerToken,
      poToken,
      devBeToken,
      otherDevToken,
      qaToken,
      otherQaToken,
      supportToken,
      outsiderToken,
    ] = await Promise.all([
      mintToken(ownerUser),
      mintToken(poUser),
      mintToken(devBeUser),
      mintToken(otherDevUser),
      mintToken(qaUser),
      mintToken(otherQaUser),
      mintToken(supportUser),
      mintToken(outsiderUser),
    ]);
  });

  after(async () => {
    process.env = saved;
    Object.assign(env, savedEnvConfig);
    if (server?.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    const userIds = [
      ownerUser?.id,
      poUser?.id,
      devBeUser?.id,
      otherDevUser?.id,
      qaUser?.id,
      otherQaUser?.id,
      supportUser?.id,
      outsiderUser?.id,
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

    const wsIds = [primaryWs?.id, archivedWs?.id].filter(Boolean);
    if (wsIds.length > 0) {
      await NotificationOutboxModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await BugActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await BugEvidenceLinkModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await BugRetestAttemptModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await BugModel.update({ testResultId: null }, { where: { workspaceId: wsIds } });
      await TestResultEvidenceManifestModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestResultEvidenceLinkModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestResultModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestRunModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await BugResolutionEventModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await BugModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await QaTestCycleModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestCaseActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestCaseRequirementModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestCaseVersionModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestCaseModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await FeatureReadinessBaselineRequirementModel.destroy({
        where: { workspaceId: wsIds },
        force: true,
      });
      await FeatureReadinessBaselineModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await QaDocumentVersionModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await QaDocumentModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskRequirementModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await AcceptanceCriterionModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await RequirementModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskModel.destroy({
        where: { workspaceId: wsIds, parentTaskId: { [Op.ne]: null } },
        force: true,
      });
      await TaskModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkFolderModel.destroy({ where: { workspaceId: wsIds }, force: true });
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

  test('K4 tools/list exposes P8b QA & Bug tools per role with accurate readOnlyHint and zero K6 tools (AC-8.3, AC-9.1, AC-9.2)', async () => {
    const writeToolNames = new Set(MCP_WRITE_TOOL_VISIBILITY.map((entry) => entry.name));

    const inspectTools = async (token: string) =>
      withMcpClient(token, async (client) => {
        const listed = await client.listTools();
        for (const tool of listed.tools) {
          for (const banned of FORBIDDEN_K6_FRAGMENTS) {
            assert.ok(!tool.name.includes(banned), `forbidden K6 fragment in ${tool.name}`);
          }
          if (writeToolNames.has(tool.name) || tool.name === 'publish_feature') {
            assert.equal(tool.annotations?.readOnlyHint, false, `${tool.name} readOnlyHint`);
            assert.match(tool.description ?? '', /confirmation/i);
          } else {
            assert.equal(tool.annotations?.readOnlyHint, true, `${tool.name} readOnlyHint`);
          }
        }
        return new Map(listed.tools.map((t) => [t.name, t]));
      });

    const [ownerMap, poMap, devMap, qaMap, supportMap] = await Promise.all([
      inspectTools(ownerToken),
      inspectTools(poToken),
      inspectTools(devBeToken),
      inspectTools(qaToken),
      inspectTools(supportToken),
    ]);

    for (const qaTool of [
      'get_task_test_executions',
      'list_test_case_versions',
      ...MCP_P8B_TOOL_VISIBILITY.map((t) => t.name),
    ]) {
      assert.ok(qaMap.has(qaTool), `QA must see ${qaTool}`);
    }

    for (const leaderBugTool of ['create_bug', 'triage_bug', 'reopen_bug']) {
      assert.ok(ownerMap.has(leaderBugTool), `Owner must see ${leaderBugTool}`);
    }
    assert.ok(!ownerMap.has('create_qa_test_cycle'));
    assert.ok(!ownerMap.has('start_test_run'));
    assert.ok(!ownerMap.has('get_task_test_executions'));

    assert.ok(devMap.has('create_bug'));
    assert.ok(!devMap.has('triage_bug'));
    assert.ok(!devMap.has('reopen_bug'));
    assert.ok(!devMap.has('create_test_case'));

    for (const p8bTool of MCP_P8B_TOOL_VISIBILITY.map((t) => t.name)) {
      assert.ok(!poMap.has(p8bTool), `PO must not see ${p8bTool}`);
      assert.ok(!supportMap.has(p8bTool), `support must not see ${p8bTool}`);
    }
  });

  test('End-to-end QA Test Cycle, Test Case, Run, Sealed Evidence, Bug, Retest & Reopen persist with atomic MCP audit (AC-8.2, ADR-041)', async () => {
    let createdCase!: TestCase;
    let firstCycle!: QaTestCycle;
    let failedRun!: TestRun;
    let createdBug!: BugWithContext;

    await withMcpClient(qaToken, async (qaClient) => {
      // 1. Create a Test Case scoped to the assigned QA subtask
      createdCase = parseToolJson<TestCase>(
        (await qaClient.callTool({
          name: 'create_test_case',
          arguments: {
            workspaceId: primaryWs.id,
            title: 'Reject duplicate settlement idempotency key',
            requirementIds: [reqRow.id],
            qaSubtaskId: qaSubtask.id,
            steps: ['Submit payment settlement twice with identical key'],
            expectedResult: 'Second call returns HTTP 409 Conflict.',
          },
        })) as never,
      );
      assert.equal(createdCase.status, 'draft');

      // 1b. A new Test Case is a draft: map its criterion, then activate it (ADR-058)
      const draftRevisions = parseToolJson<McpListTestCaseVersionsResult>(
        (await qaClient.callTool({
          name: 'list_test_case_versions',
          arguments: { workspaceId: primaryWs.id, testCaseId: createdCase.id },
        })) as never,
      );
      parseToolJson(
        (await qaClient.callTool({
          name: 'update_test_case_version_ac',
          arguments: {
            workspaceId: primaryWs.id,
            testCaseId: createdCase.id,
            testCaseVersionId: draftRevisions.versions[0]!.id,
            mappings: [
              { acceptanceCriterionId: acRow.id, mappingStatus: 'mapped', exclusionReason: null },
            ],
          },
        })) as never,
      );
      const activated = parseToolJson<TestCase>(
        (await qaClient.callTool({
          name: 'update_test_case',
          arguments: {
            workspaceId: primaryWs.id,
            testCaseId: createdCase.id,
            qaSubtaskId: qaSubtask.id,
            status: 'active',
          },
        })) as never,
      );
      assert.equal(activated.status, 'active');

      // 2. Read revisions + task executions (matches REST)
      const versions = parseToolJson<McpListTestCaseVersionsResult>(
        (await qaClient.callTool({
          name: 'list_test_case_versions',
          arguments: { workspaceId: primaryWs.id, testCaseId: createdCase.id },
        })) as never,
      );
      assert.equal(versions.versions.length, 2);
      assert.equal(versions.versions[0]!.revision, 2);
      assert.equal(versions.versions[0]!.lifecycleStatus, 'active');
      const activeVersionId = versions.versions[0]!.id;

      const executions = parseToolJson<TaskTestExecutionWorkspace>(
        (await qaClient.callTool({
          name: 'get_task_test_executions',
          arguments: { workspaceId: primaryWs.id, taskId: qaSubtask.id },
        })) as never,
      );
      const restExec = await apiGet<{ executionWorkspace: TaskTestExecutionWorkspace }>(
        qaUser,
        `/workspaces/${primaryWs.id}/tasks/${qaSubtask.id}/test-executions`,
      );
      assert.deepEqual(executions, restExec.executionWorkspace);
      assert.equal(executions.executions[0]?.latestVersionId, activeVersionId);

      // 3. Create QA Test Cycle
      firstCycle = parseToolJson<QaTestCycle>(
        (await qaClient.callTool({
          name: 'create_qa_test_cycle',
          arguments: {
            workspaceId: primaryWs.id,
            featureTaskId: featureTask.id,
            qaSubtaskId: qaSubtask.id,
            candidateFingerprint: 'commit:p8b-1',
            build: '1.9.0-rc1',
            environment: 'staging',
          },
        })) as never,
      );
      assert.equal(firstCycle.status, 'in_progress');

      // 4. ADR-041 blocks start_test_run while BE subtask is still in_progress
      const blockedByDev = (await qaClient.callTool({
        name: 'start_test_run',
        arguments: {
          workspaceId: primaryWs.id,
          testCaseId: createdCase.id,
          featureTaskId: featureTask.id,
          qaSubtaskId: qaSubtask.id,
          testCycleId: firstCycle.id,
          testCaseVersionId: activeVersionId,
          candidateFingerprint: firstCycle.candidateFingerprint,
          build: firstCycle.build,
          environment: firstCycle.environment,
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(blockedByDev.isError, true);
      assert.match(blockedByDev.content[0]?.text ?? '', /^CONFLICT:/);

      // Move BE subtask to in_review as Dev via MCP
      await withMcpClient(devBeToken, async (devClient) => {
        const updatedSub = parseToolJson<{ status: string }>(
          (await devClient.callTool({
            name: 'update_subtask_status',
            arguments: {
              workspaceId: primaryWs.id,
              subtaskId: devBeSubtask.id,
              status: 'in_review',
            },
          })) as never,
        );
        assert.equal(updatedSub.status, 'in_review');
      });

      // 5. Start Test Run cleanly
      failedRun = parseToolJson<TestRun>(
        (await qaClient.callTool({
          name: 'start_test_run',
          arguments: {
            workspaceId: primaryWs.id,
            testCaseId: createdCase.id,
            featureTaskId: featureTask.id,
            qaSubtaskId: qaSubtask.id,
            testCycleId: firstCycle.id,
            testCaseVersionId: activeVersionId,
            candidateFingerprint: firstCycle.candidateFingerprint,
            build: firstCycle.build,
            environment: firstCycle.environment,
          },
        })) as never,
      );
      assert.equal(failedRun.status, 'in_progress');

      // 6. Scoped failed result without previewable video/image evidence fails cleanly
      const missingMedia = (await qaClient.callTool({
        name: 'record_test_result',
        arguments: {
          workspaceId: primaryWs.id,
          testCaseId: createdCase.id,
          testRunId: failedRun.id,
          status: 'failed',
          actualResult: 'Returned 200 twice.',
          evidenceLinks: [{ url: 'https://example.com/plain-log.txt' }],
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(missingMedia.isError, true);
      assert.match(missingMedia.content[0]?.text ?? '', /^BAD_REQUEST:/);

      // 7. Record failed result with Loom previewable video -> seals initial manifest + MCP audit
      const completedRun = parseToolJson<TestRun>(
        (await qaClient.callTool({
          name: 'record_test_result',
          arguments: {
            workspaceId: primaryWs.id,
            testCaseId: createdCase.id,
            testRunId: failedRun.id,
            status: 'failed',
            actualResult: 'Returned 200 OK instead of 409 Conflict.',
            browser: 'Chromium',
            evidenceLinks: [
              { url: 'https://loom.com/share/p8bfail001', label: 'Duplicate key capture' },
            ],
          },
        })) as never,
      );
      assert.equal(completedRun.status, 'completed');
      assert.equal(completedRun.result?.status, 'failed');
      const testResultId = completedRun.result!.id;

      // 8. Supplement sealed evidence link with mandatory audit reason
      const supplementLink = parseToolJson<TestResultEvidenceLink>(
        (await qaClient.callTool({
          name: 'add_test_evidence_link',
          arguments: {
            workspaceId: primaryWs.id,
            testCaseId: createdCase.id,
            testRunId: failedRun.id,
            url: 'https://youtu.be/dQw4w9WgXcQ',
            label: 'Server console video',
            reason: 'Attach backend request trace recording for triage.',
          },
        })) as never,
      );
      assert.equal(supplementLink.previewStatus, 'ready');

      const manifests = await TestResultEvidenceManifestModel.findAll({
        where: { workspaceId: primaryWs.id, testResultId },
        order: [['sequence', 'ASC']],
      });
      assert.deepEqual(
        manifests.map((m) => [m.sequence, m.kind, m.readyCount]),
        [
          [1, 'initial', 1],
          [2, 'supplement', 1],
        ],
      );

      // 9. QA opens Bug referencing failed Test Result
      createdBug = parseToolJson<BugWithContext>(
        (await qaClient.callTool({
          name: 'create_bug',
          arguments: {
            workspaceId: primaryWs.id,
            featureTaskId: featureTask.id,
            requirementId: reqRow.id,
            testResultId,
            assigneeId: devBeUser.id,
            title: 'Settlement duplicate key returns 200 instead of 409',
            severity: 'high',
            scope: 'in_scope' as const,
            environment: 'staging',
            source: 'qa_test',
            reproductionDetails: 'Replay POST /settlement twice with same key.',
          },
        })) as never,
      );
      assert.equal(createdBug.status, 'open');
      assert.equal(createdBug.originatingTestResult?.id, testResultId);
    });

    // Developer moves Bug to in_progress (via DB state or REST) and submits resolution via MCP
    await BugModel.update({ status: 'in_progress' }, { where: { id: createdBug.id } });
    await withMcpClient(devBeToken, async (devClient) => {
      const resolution = parseToolJson<BugResolutionEvent>(
        (await devClient.callTool({
          name: 'record_bug_resolution',
          arguments: {
            workspaceId: primaryWs.id,
            bugId: createdBug.id,
            candidateFingerprint: 'commit:p8b-fix-1',
            resolutionNotes: 'Added unique index lock inside settlement transaction.',
            evidenceLinks: [{ url: 'https://github.com/oneilreyand/qlickhub/pull/999' }],
          },
        })) as never,
      );
      assert.equal(resolution.sequence, 1);
    });

    // QA creates matching candidate Test Cycle, starts contextual retest Run, records passed Result
    await withMcpClient(qaToken, async (qaClient) => {
      const fixCycle = parseToolJson<QaTestCycle>(
        (await qaClient.callTool({
          name: 'create_qa_test_cycle',
          arguments: {
            workspaceId: primaryWs.id,
            featureTaskId: featureTask.id,
            qaSubtaskId: qaSubtask.id,
            candidateFingerprint: 'commit:p8b-fix-1',
            build: '1.9.0-rc2',
            environment: 'staging',
          },
        })) as never,
      );
      assert.equal(fixCycle.status, 'in_progress');
      assert.equal((await QaTestCycleModel.findByPk(firstCycle.id))?.status, 'superseded');

      const retestStart = parseToolJson<BugRetestRun>(
        (await qaClient.callTool({
          name: 'start_bug_retest_run',
          arguments: { workspaceId: primaryWs.id, bugId: createdBug.id },
        })) as never,
      );
      assert.equal(retestStart.reused, false);

      const retestReuse = parseToolJson<BugRetestRun>(
        (await qaClient.callTool({
          name: 'start_bug_retest_run',
          arguments: { workspaceId: primaryWs.id, bugId: createdBug.id },
        })) as never,
      );
      assert.equal(retestReuse.reused, true);
      assert.equal(retestReuse.testRun.id, retestStart.testRun.id);

      const retestCompleted = parseToolJson<TestRun>(
        (await qaClient.callTool({
          name: 'record_test_result',
          arguments: {
            workspaceId: primaryWs.id,
            testCaseId: retestStart.testRun.testCaseId,
            testRunId: retestStart.testRun.id,
            status: 'passed',
            actualResult: 'Second settlement request reliably returned HTTP 409.',
            evidenceLinks: [{ url: 'https://vimeo.com/123456789', label: 'Retest pass capture' }],
          },
        })) as never,
      );
      assert.equal(retestCompleted.result?.status, 'passed');

      // Calling record_bug_retest after auto-attempt is idempotent for the same testResultId
      const attempt = parseToolJson<BugRetestAttempt>(
        (await qaClient.callTool({
          name: 'record_bug_retest',
          arguments: {
            workspaceId: primaryWs.id,
            bugId: createdBug.id,
            testResultId: retestCompleted.result!.id,
          },
        })) as never,
      );
      assert.equal(attempt.outcome, 'verified');
      assert.equal((await BugModel.findByPk(createdBug.id))?.status, 'verified');
    });

    // Owner reopens verified Bug with mandatory audit reason
    await withMcpClient(ownerToken, async (ownerClient) => {
      const reopened = parseToolJson<BugWithContext>(
        (await ownerClient.callTool({
          name: 'reopen_bug',
          arguments: {
            workspaceId: primaryWs.id,
            bugId: createdBug.id,
            reason: 'Race observed again under spike load test.',
          },
        })) as never,
      );
      assert.equal(reopened.status, 'reopened');
    });

    // Assert atomic MCP audit trails across both test_case_activity and bug_activities
    const tcActivities = await TestCaseActivityModel.findAll({
      where: { workspaceId: primaryWs.id, testCaseId: createdCase.id },
    });
    const tcActions = tcActivities.map((a) => a.action);
    assert.ok(tcActions.includes('test_case_revision_status_changed'));
    assert.ok(tcActions.includes('test_run_started'));
    assert.ok(tcActions.includes('test_result_recorded'));
    assert.ok(tcActions.includes('test_evidence_link_added'));
    for (const act of tcActivities) {
      assert.deepEqual(
        {
          actorType: act.metadata?.actorType,
          via: act.metadata?.via,
          clientId: act.metadata?.clientId,
        },
        { actorType: 'agent', via: 'mcp', clientId },
        `missing MCP audit on test_case_activity ${act.action}`,
      );
    }

    const bugActivities = await BugActivityModel.findAll({
      where: { workspaceId: primaryWs.id, bugId: createdBug.id },
    });
    const bugActions = bugActivities.map((a) => a.action);
    assert.ok(bugActions.includes('bug_created'));
    assert.ok(bugActions.includes('bug_assigned'));
    assert.ok(bugActions.includes('bug_resolved'));
    assert.ok(bugActions.includes('bug_verified'));
    assert.ok(bugActions.includes('bug_reopened'));
    for (const act of bugActivities) {
      assert.deepEqual(
        {
          actorType: act.metadata?.actorType,
          via: act.metadata?.via,
          clientId: act.metadata?.clientId,
        },
        { actorType: 'agent', via: 'mcp', clientId },
        `missing MCP audit on bug_activities ${act.action}`,
      );
    }
  });

  test('Developer finding intake, triage_bug outcomes, role/ADR-043/ADR-049/archived-workspace denials (AC-8.2, AC-8.3, ADR-048)', async () => {
    let findingBugId!: string;
    let duplicateBugId!: string;
    let rejectBugId!: string;

    // 1. Developer without Feature access (AUTH-013) cannot log dev_finding or read executions
    await assert.rejects(
      () =>
        getTaskTestExecutionsMcp(otherDevUser.id, {
          workspaceId: primaryWs.id,
          taskId: featureTask.id,
        }),
      /FORBIDDEN:/,
    );

    await withMcpClient(otherDevToken, async (otherDevClient) => {
      const deniedFinding = (await otherDevClient.callTool({
        name: 'create_bug',
        arguments: {
          workspaceId: primaryWs.id,
          featureTaskId: featureTask.id,
          title: 'Unauthorized finding attempt',
          reproductionDetails: 'Should be rejected.',
          source: 'dev_finding',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(deniedFinding.isError, true);
      assert.match(deniedFinding.content[0]?.text ?? '', /^FORBIDDEN:/);
    });

    // Unrelated QA sees get_task_test_executions via K4 but is denied ADR-043 at call time
    await withMcpClient(otherQaToken, async (otherQaClient) => {
      const deniedExecutions = (await otherQaClient.callTool({
        name: 'get_task_test_executions',
        arguments: { workspaceId: primaryWs.id, taskId: featureTask.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(deniedExecutions.isError, true);
      assert.match(deniedExecutions.content[0]?.text ?? '', /^FORBIDDEN:/);
    });

    // 2. Assigned Developer logs dev_finding (needs_triage), cannot use qa_test source, cannot triage
    await withMcpClient(devBeToken, async (devClient) => {
      const wrongSource = (await devClient.callTool({
        name: 'create_bug',
        arguments: {
          workspaceId: primaryWs.id,
          featureTaskId: featureTask.id,
          requirementId: reqRow.id,
          assigneeId: devBeUser.id,
          title: 'Disallowed qa_test bug by Dev',
          reproductionDetails: 'Should fail policy.',
          source: 'qa_test',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(wrongSource.isError, true);
      assert.match(wrongSource.content[0]?.text ?? '', /^FORBIDDEN:/);

      const finding1 = parseToolJson<BugWithContext>(
        (await devClient.callTool({
          name: 'create_bug',
          arguments: {
            workspaceId: primaryWs.id,
            featureTaskId: featureTask.id,
            title: 'Null pointer when timeout occurs mid-settlement',
            severity: 'high',
            scope: 'in_scope' as const,
            source: 'dev_finding',
            reproductionDetails: 'Inject gateway timeout after step 2.',
          },
        })) as never,
      );
      assert.equal(finding1.status, 'needs_triage');
      assert.equal(finding1.source, 'dev_finding');
      findingBugId = finding1.id;

      const finding2 = parseToolJson<BugWithContext>(
        (await devClient.callTool({
          name: 'create_bug',
          arguments: {
            workspaceId: primaryWs.id,
            featureTaskId: featureTask.id,
            title: 'Minor sandbox banner flicker',
            severity: 'low',
            scope: 'in_scope' as const,
            source: 'dev_finding',
            reproductionDetails: 'Reload once while staging.',
          },
        })) as never,
      );
      rejectBugId = finding2.id;

      const finding3 = parseToolJson<BugWithContext>(
        (await devClient.callTool({
          name: 'create_bug',
          arguments: {
            workspaceId: primaryWs.id,
            featureTaskId: featureTask.id,
            title: 'Duplicate null pointer finding',
            severity: 'medium',
            scope: 'in_scope' as const,
            source: 'dev_finding',
            reproductionDetails: 'Same timeout flow.',
          },
        })) as never,
      );
      duplicateBugId = finding3.id;

      await assert.rejects(
        () =>
          devClient.callTool({
            name: 'triage_bug',
            arguments: {
              workspaceId: primaryWs.id,
              bugId: findingBugId,
              outcome: 'accept',
              severity: 'high',
              scope: 'in_scope' as const,
              assigneeId: devBeUser.id,
              requirementId: reqRow.id,
            },
          }),
        /Tool triage_bug not found/,
      );
      await assert.rejects(
        () =>
          devClient.callTool({
            name: 'create_qa_test_cycle',
            arguments: {
              workspaceId: primaryWs.id,
              featureTaskId: featureTask.id,
              qaSubtaskId: qaSubtask.id,
              candidateFingerprint: 'commit:bad',
              build: '1.0',
              environment: 'staging',
            },
          }),
        /Tool create_qa_test_cycle not found/,
      );
    });

    await assert.rejects(
      () =>
        triageBugMcp(devBeUser.id, {
          workspaceId: primaryWs.id,
          bugId: findingBugId,
          outcome: 'accept',
          severity: 'high',
          scope: 'in_scope' as const,
          assigneeId: devBeUser.id,
          requirementId: reqRow.id,
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        createQaTestCycleMcp(devBeUser.id, {
          workspaceId: primaryWs.id,
          featureTaskId: featureTask.id,
          qaSubtaskId: qaSubtask.id,
          candidateFingerprint: 'commit:bad',
          build: '1.0',
          environment: 'staging',
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        reopenBugMcp(devBeUser.id, {
          workspaceId: primaryWs.id,
          bugId: findingBugId,
          reason: 'Dev cannot reopen',
        }),
      /FORBIDDEN:/,
    );

    // 3. QA accepts finding1 & Owner rejects finding2 as not_a_bug with MCP audit
    await withMcpClient(qaToken, async (qaClient) => {
      const accepted = parseToolJson<BugWithContext>(
        (await qaClient.callTool({
          name: 'triage_bug',
          arguments: {
            workspaceId: primaryWs.id,
            bugId: findingBugId,
            outcome: 'accept',
            severity: 'critical',
            scope: 'in_scope' as const,
            assigneeId: devBeUser.id,
            requirementId: reqRow.id,
          },
        })) as never,
      );
      assert.equal(accepted.status, 'open');
      assert.equal(accepted.severity, 'critical');
      assert.equal(accepted.assigneeId, devBeUser.id);

      const duplicated = parseToolJson<BugWithContext>(
        (await qaClient.callTool({
          name: 'triage_bug',
          arguments: {
            workspaceId: primaryWs.id,
            bugId: duplicateBugId,
            outcome: 'duplicate',
            duplicateOfBugId: findingBugId,
            note: 'Same root cause as first timeout finding.',
          },
        })) as never,
      );
      assert.equal(duplicated.status, 'rejected');
      assert.equal(duplicated.triageOutcome, 'duplicate');
      assert.equal(duplicated.duplicateOfBugId, findingBugId);
    });

    await withMcpClient(ownerToken, async (ownerClient) => {
      const rejected = parseToolJson<BugWithContext>(
        (await ownerClient.callTool({
          name: 'triage_bug',
          arguments: {
            workspaceId: primaryWs.id,
            bugId: rejectBugId,
            outcome: 'not_a_bug',
            note: 'Expected loading banner behavior in sandbox.',
          },
        })) as never,
      );
      assert.equal(rejected.status, 'rejected');
      assert.equal(rejected.triageOutcome, 'not_a_bug');
    });

    const triageActs = await BugActivityModel.findAll({
      where: {
        workspaceId: primaryWs.id,
        bugId: [findingBugId, duplicateBugId, rejectBugId],
        action: 'bug_triaged',
      },
    });
    assert.equal(triageActs.length, 3);
    for (const act of triageActs) {
      assert.deepEqual(act.metadata?.via, 'mcp');
      assert.deepEqual(act.metadata?.actorType, 'agent');
    }

    // 4. Other QA (not assigned to qaSubtask; nonmember on archivedWs), PO, Support, Outsider, and Archived Workspace denials
    await withMcpClient(otherQaToken, async (otherQaClient) => {
      const notAssignedQa = (await otherQaClient.callTool({
        name: 'create_qa_test_cycle',
        arguments: {
          workspaceId: primaryWs.id,
          featureTaskId: featureTask.id,
          qaSubtaskId: qaSubtask.id,
          candidateFingerprint: 'commit:hijack',
          build: '1.0',
          environment: 'staging',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(notAssignedQa.isError, true);
      assert.match(notAssignedQa.content[0]?.text ?? '', /^FORBIDDEN:/);

      // otherQa has QA in primaryWs (so K4 exposes create_bug), calling it on nonmember archivedWs -> FORBIDDEN without leaking archive state
      const crossWsProbe = (await otherQaClient.callTool({
        name: 'create_bug',
        arguments: {
          workspaceId: archivedWs.id,
          featureTaskId: archivedFeature.id,
          requirementId: archivedReq.id,
          assigneeId: devBeUser.id,
          title: 'Cross-WS leak probe',
          reproductionDetails: 'Should return FORBIDDEN',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(crossWsProbe.isError, true);
      const probeMsg = crossWsProbe.content[0]?.text ?? '';
      assert.match(probeMsg, /^FORBIDDEN:/);
      assert.ok(!probeMsg.includes('Archived Secret'));
    });

    await withMcpClient(poToken, async (poClient) => {
      await assert.rejects(
        () =>
          poClient.callTool({
            name: 'create_bug',
            arguments: {
              workspaceId: primaryWs.id,
              featureTaskId: featureTask.id,
              requirementId: reqRow.id,
              assigneeId: devBeUser.id,
              title: 'PO bug forbidden',
              reproductionDetails: 'PO has read-only bug access.',
            },
          }),
        /Tool create_bug not found/,
      );
    });
    await assert.rejects(
      () =>
        createBugMcp(poUser.id, {
          workspaceId: primaryWs.id,
          featureTaskId: featureTask.id,
          requirementId: reqRow.id,
          assigneeId: devBeUser.id,
          title: 'PO bug forbidden',
          reproductionDetails: 'PO has read-only bug access.',
        }),
      /FORBIDDEN:/,
    );

    const archivedCountBefore = await BugModel.count({ where: { workspaceId: archivedWs.id } });
    await withMcpClient(qaToken, async (qaClient) => {
      const archivedBug = (await qaClient.callTool({
        name: 'create_bug',
        arguments: {
          workspaceId: archivedWs.id,
          featureTaskId: archivedFeature.id,
          requirementId: archivedReq.id,
          assigneeId: devBeUser.id,
          title: 'Write on archived WS',
          reproductionDetails: 'Must fail CONFLICT',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(archivedBug.isError, true);
      assert.match(archivedBug.content[0]?.text ?? '', /^CONFLICT:/);

      const archivedCase = (await qaClient.callTool({
        name: 'create_test_case',
        arguments: {
          workspaceId: archivedWs.id,
          title: 'Archived Test Case',
          requirementIds: [archivedReq.id],
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(archivedCase.isError, true);
      assert.match(archivedCase.content[0]?.text ?? '', /^CONFLICT:/);
    });
    assert.equal(
      await BugModel.count({ where: { workspaceId: archivedWs.id } }),
      archivedCountBefore,
    );

    // Nonmember & Support have K4 hidden tools AND receive FORBIDDEN at service boundary without leaking archive status
    for (const token of [outsiderToken, supportToken]) {
      await withMcpClient(token, async (client) => {
        await assert.rejects(
          () =>
            client.callTool({
              name: 'create_bug',
              arguments: {
                workspaceId: archivedWs.id,
                featureTaskId: archivedFeature.id,
                requirementId: archivedReq.id,
                assigneeId: devBeUser.id,
                title: 'Leak probe',
                reproductionDetails: 'Should be hidden by K4',
              },
            }),
          /Tool create_bug not found/,
        );
      });
    }
    for (const actor of [outsiderUser, supportUser]) {
      await assert.rejects(
        () =>
          createBugMcp(actor.id, {
            workspaceId: archivedWs.id,
            featureTaskId: archivedFeature.id,
            requirementId: archivedReq.id,
            assigneeId: devBeUser.id,
            title: 'Leak probe',
            reproductionDetails: 'Should be FORBIDDEN',
          }),
        (err: Error) => /^FORBIDDEN:/.test(err.message) && !err.message.includes('Archived Secret'),
      );
    }
  });
});
