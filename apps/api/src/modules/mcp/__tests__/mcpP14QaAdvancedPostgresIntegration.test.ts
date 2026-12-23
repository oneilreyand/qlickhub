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
  MCP_P14_TOOL_VISIBILITY,
  type McpGetTestCaseActivityResult,
  type McpGetTestCaseVersionAcResult,
  type McpListQaTestCyclesResult,
  type McpListTestCaseVersionsResult,
  type McpUpdateTestCaseVersionAcResult,
  type McpValidateTestScopeResult,
  type QaTestCycle,
  type TestCase,
  type TestCaseActivity,
  type TestCaseScopeValidationResult,
  type TestCaseVersionAcceptanceCriteriaResponse,
} from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { env } from '../../../config/env.js';
import {
  AcceptanceCriterionModel,
  AuthSessionModel,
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
  TestCaseVersionAcceptanceCriterionModel,
  TestCaseVersionModel,
  UserModel,
  WorkFolderModel,
  WorkspaceMemberModel,
  WorkspaceMemberSpecialtyModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { sequelize } from '../../../db/sequelize.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';
import {
  getTestCaseActivityMcp,
  getTestCaseVersionAcMcp,
  listQaTestCyclesMcp,
  validateTestScopeMcp,
} from '../mcpReadService.js';
import { updateTestCaseVersionAcMcp } from '../mcpWriteService.js';

const COOKIE_SECRET = 'p14-pg-integration-cookie-secret-0123456789abcdef';
const REDIRECT_REGISTERED = 'http://127.0.0.1/callback';
const REDIRECT_USED = 'http://127.0.0.1:54815/callback';

const P14_QA_READ_TOOLS = [
  'list_qa_test_cycles',
  'get_test_case_version_ac',
  'get_test_case_activity',
  'validate_test_scope',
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

describe('MCP P14 QA Test Management Lanjutan PostgreSQL integration (REQ-14, K4, K6, AI-021)', () => {
  let server: Server;
  let baseUrl: string;
  let apiBaseUrl: string;
  let resourceUrl: string;
  let issuerUrl: string;
  let clientId = '';

  let ownerUser: UserModel;
  let poUser: UserModel;
  let devBeUser: UserModel;
  let qaUser: UserModel;
  let supportUser: UserModel;

  let ownerToken: string;
  let poToken: string;
  let devBeToken: string;
  let qaToken: string;
  let supportToken: string;

  let primaryWs: WorkspaceModel;
  let archivedWs: WorkspaceModel;
  let primaryFolder: WorkFolderModel;

  let featureTask: TaskModel;
  let otherFeatureTask: TaskModel;
  let qaSubtask: TaskModel;
  let secondQaSubtask: TaskModel;

  let reqRow: RequirementModel;
  let otherFeatureReqRow: RequirementModel;
  let ac1: AcceptanceCriterionModel;
  let ac2: AcceptanceCriterionModel;

  const createdUids: string[] = [];
  const saved = { ...process.env };
  const savedEnvConfig = { ...env };
  const password = 'P14-OAuth-Password!';

  async function mintToken(user: UserModel): Promise<string> {
    const jar = new Jar();
    const { verifier, challenge } = pkce();
    const authParams = new URLSearchParams({
      client_id: clientId,
      redirect_uri: REDIRECT_USED,
      response_type: 'code',
      scope: 'mcp',
      state: `p14-${randomBytes(6).toString('hex')}`,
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
      if (location.startsWith('http://127.0.0.1:54815/')) {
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

  async function apiRequest<T>(
    user: UserModel,
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
  ): Promise<T> {
    const sid = await sessionManager.createSession(user.id, 'P14 Parity', '127.0.0.1');
    const cookie = `${accessTokenCookieName}=${signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      sessionId: sid,
    })}`;
    const res = await fetch(`${apiBaseUrl}${path}`, {
      method,
      headers: {
        cookie,
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const text = await res.text();
    assert.equal(res.status, 200, `REST ${method} ${path} -> ${res.status}: ${text}`);
    return JSON.parse(text) as T;
  }

  async function withMcpClient<T>(
    accessToken: string,
    fn: (client: Client) => Promise<T>,
  ): Promise<T> {
    const client = new Client(
      { name: 'p14-integration-client', version: '1.0.0' },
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
      kid: 'p14-test-es256',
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
    [ownerUser, poUser, devBeUser, qaUser, supportUser] = await Promise.all([
      UserModel.create({
        email: `mcp_p14_owner_${stamp}@example.com`,
        passwordHash,
        name: 'P14 Owner',
        role: 'owner',
      }),
      UserModel.create({
        email: `mcp_p14_po_${stamp}@example.com`,
        passwordHash,
        name: 'P14 PO',
        role: 'po',
      }),
      UserModel.create({
        email: `mcp_p14_dev_${stamp}@example.com`,
        passwordHash,
        name: 'P14 Dev',
        role: 'dev',
      }),
      UserModel.create({
        email: `mcp_p14_qa_${stamp}@example.com`,
        passwordHash,
        name: 'P14 QA',
        role: 'qa',
      }),
      UserModel.create({
        email: `mcp_p14_support_${stamp}@example.com`,
        passwordHash,
        name: 'P14 Support',
        role: 'viewer',
      }),
    ]);

    [primaryWs, archivedWs] = await Promise.all([
      WorkspaceModel.create({
        name: 'P14 Primary Workspace',
        slug: `p14-primary-${stamp}`,
        ownerId: ownerUser.id,
      }),
      WorkspaceModel.create({
        name: 'P14 Archived Workspace',
        slug: `p14-archived-${stamp}`,
        ownerId: ownerUser.id,
        archivedAt: new Date(),
      }),
    ]);

    primaryFolder = await WorkFolderModel.create({
      workspaceId: primaryWs.id,
      name: 'P14 QA Folder',
      position: 0,
      createdBy: ownerUser.id,
    });

    const memberships = await WorkspaceMemberModel.bulkCreate([
      { workspaceId: primaryWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: primaryWs.id, userId: poUser.id, role: 'po' },
      { workspaceId: primaryWs.id, userId: devBeUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: qaUser.id, role: 'qa' },
      { workspaceId: primaryWs.id, userId: supportUser.id, role: 'support' },
      { workspaceId: archivedWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: archivedWs.id, userId: qaUser.id, role: 'qa' },
    ]);

    await WorkspaceMemberSpecialtyModel.create({
      workspaceId: primaryWs.id,
      workspaceMemberId: memberships[2]!.id,
      specialty: 'backend',
      createdBy: ownerUser.id,
    });

    [featureTask, otherFeatureTask] = await Promise.all([
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        title: 'P14 Payment Checkout Feature',
        status: 'in_review',
        priority: 'high',
        reporterId: poUser.id,
      }),
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        title: 'P14 Other Feature',
        status: 'todo',
        priority: 'low',
        reporterId: poUser.id,
      }),
    ]);

    [qaSubtask, secondQaSubtask] = await Promise.all([
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        parentTaskId: featureTask.id,
        title: 'P14 QA Regression Subtask',
        status: 'in_progress',
        priority: 'high',
        deliveryArea: 'qa',
        reporterId: poUser.id,
        assigneeId: qaUser.id,
      }),
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        parentTaskId: featureTask.id,
        title: 'P14 QA Smoke Subtask',
        status: 'todo',
        priority: 'medium',
        deliveryArea: 'qa',
        reporterId: poUser.id,
        assigneeId: qaUser.id,
      }),
    ]);

    [reqRow, otherFeatureReqRow] = await Promise.all([
      RequirementModel.create({
        workspaceId: primaryWs.id,
        code: `REQ-P14-${stamp}`,
        title: 'Checkout Idempotency Requirement',
        description: 'Validate idempotency and AC mappings.',
        status: 'active',
        createdBy: poUser.id,
      }),
      RequirementModel.create({
        workspaceId: primaryWs.id,
        code: `REQ-P14-OTHER-${stamp}`,
        title: 'Other Feature Requirement',
        description: 'Scoped only to otherFeatureTask.',
        status: 'active',
        createdBy: poUser.id,
      }),
    ]);

    [ac1, ac2] = await Promise.all([
      AcceptanceCriterionModel.create({
        workspaceId: primaryWs.id,
        requirementId: reqRow.id,
        sequence: 1,
        text: 'Reject duplicate payment key with 409.',
        status: 'active',
        createdBy: poUser.id,
      }),
      AcceptanceCriterionModel.create({
        workspaceId: primaryWs.id,
        requirementId: reqRow.id,
        sequence: 2,
        text: 'Mobile UI toggle deferred to native app.',
        status: 'active',
        createdBy: poUser.id,
      }),
    ]);

    await TaskRequirementModel.bulkCreate([
      {
        workspaceId: primaryWs.id,
        taskId: featureTask.id,
        requirementId: reqRow.id,
        linkedBy: poUser.id,
      },
      {
        workspaceId: primaryWs.id,
        taskId: otherFeatureTask.id,
        requirementId: otherFeatureReqRow.id,
        linkedBy: poUser.id,
      },
    ]);

    const brief = await QaDocumentModel.create({
      workspaceId: primaryWs.id,
      title: 'P14 Checkout Brief',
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
      contentMarkdown: 'P14 Checkout Brief baseline fixture.',
      createdBy: poUser.id,
    });
    const baseline = await FeatureReadinessBaselineModel.create({
      workspaceId: primaryWs.id,
      featureTaskId: featureTask.id,
      sequence: 1,
      productBriefVersionId: briefVersion.id,
      snapshot: { schemaVersion: 1, integrationFixture: true } as never,
      establishedBy: ownerUser.id,
    });
    await FeatureReadinessBaselineRequirementModel.create({
      workspaceId: primaryWs.id,
      baselineId: baseline.id,
      requirementId: reqRow.id,
    });

    const reg = await fetch(`${issuerUrl}/reg`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_name: 'P14 QA Advanced Client',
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

    const wsIds = [primaryWs?.id, archivedWs?.id].filter(Boolean);
    const userIds = [ownerUser?.id, poUser?.id, devBeUser?.id, qaUser?.id, supportUser?.id].filter(
      Boolean,
    );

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

    if (wsIds.length > 0) {
      await NotificationOutboxModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestCaseActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestCaseVersionAcceptanceCriterionModel.destroy({
        where: { workspaceId: wsIds },
        force: true,
      });
      await QaTestCycleModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await FeatureReadinessBaselineRequirementModel.destroy({
        where: { workspaceId: wsIds },
        force: true,
      });
      await FeatureReadinessBaselineModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await QaDocumentVersionModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await QaDocumentModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestCaseRequirementModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestCaseVersionModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TestCaseModel.destroy({ where: { workspaceId: wsIds }, force: true });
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

  test('K4 role-filtered tools/list: P14 tools visible only to QA, annotations, confirmation text, zero deleteTestCase, zero AI-021 fields', async () => {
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

    assert.equal(ownerMap.size, 116);
    assert.equal(poMap.size, 89);
    assert.equal(devMap.size, 65);
    assert.equal(qaMap.size, 100);
    assert.equal(supportMap.size, 8);

    for (const readName of P14_QA_READ_TOOLS) {
      const qaTool = qaMap.get(readName);
      assert.ok(qaTool, `QA must see ${readName}`);
      assert.equal(qaTool.annotations?.readOnlyHint, true, `${readName} must be readOnlyHint`);
      assert.ok(!ownerMap.has(readName), `Owner must NOT see QA-only ${readName}`);
      assert.ok(!poMap.has(readName), `PO must NOT see QA-only ${readName}`);
      assert.ok(!devMap.has(readName), `Dev must NOT see QA-only ${readName}`);
      assert.ok(!supportMap.has(readName), `Support must NOT see QA-only ${readName}`);
    }

    for (const rule of MCP_P14_TOOL_VISIBILITY) {
      const qaTool = qaMap.get(rule.name);
      assert.ok(qaTool, `QA must see ${rule.name}`);
      assert.equal(qaTool.annotations?.readOnlyHint, false);
      assert.equal(qaTool.annotations?.destructiveHint, false);
      assert.match(qaTool.description ?? '', /confirmation/i);
      assert.ok(!ownerMap.has(rule.name), `Owner must NOT see QA-only ${rule.name}`);
      assert.ok(!poMap.has(rule.name), `PO must NOT see QA-only ${rule.name}`);
      assert.ok(!devMap.has(rule.name), `Dev must NOT see QA-only ${rule.name}`);
      assert.ok(!supportMap.has(rule.name), `Support must NOT see QA-only ${rule.name}`);

      const props = Object.keys(
        (qaTool.inputSchema as { properties?: Record<string, unknown> }).properties ?? {},
      );
      for (const banned of MCP_AGENT_FORBIDDEN_INPUT_FIELDS) {
        assert.ok(!props.includes(banned), `P14 tool ${rule.name} must not expose ${banned}`);
      }
    }

    // K6 exclusion: delete_test_case must never exist on any role
    for (const map of [ownerMap, poMap, devMap, qaMap, supportMap]) {
      assert.ok(!map.has('delete_test_case'));
    }
  });

  test('P14 list_qa_test_cycles, validate_test_scope, get/update_test_case_version_ac, get_test_case_activity + REST parity & guards', async () => {
    let draftTc!: TestCase;
    let activeTc!: TestCase;
    let draftVersionId = '';
    let activeVersionId = '';
    let cycleA!: QaTestCycle;
    let cycleB!: QaTestCycle;

    await withMcpClient(qaToken, async (qaClient) => {
      // 1. Validate test scope: valid requirement + qaSubtaskId, vs mismatched requirement, vs unknown ID
      const validScope = parseToolJson<McpValidateTestScopeResult>(
        (await qaClient.callTool({
          name: 'validate_test_scope',
          arguments: {
            workspaceId: primaryWs.id,
            requirementIds: [reqRow.id],
            qaSubtaskId: qaSubtask.id,
          },
        })) as never,
      );
      assert.equal(validScope.validation.valid, true);
      assert.equal(validScope.validation.featureTaskId, featureTask.id);
      assert.deepEqual(validScope.validation.missingRequirementIds, []);

      const crossFeatureScope = parseToolJson<McpValidateTestScopeResult>(
        (await qaClient.callTool({
          name: 'validate_test_scope',
          arguments: {
            workspaceId: primaryWs.id,
            requirementIds: [otherFeatureReqRow.id],
            qaSubtaskId: qaSubtask.id,
          },
        })) as never,
      );
      assert.equal(crossFeatureScope.validation.valid, false);
      assert.ok(crossFeatureScope.validation.errors.length >= 1);

      const unknownReqId = '00000000-0000-4000-8000-000000000099';
      const missingScope = parseToolJson<McpValidateTestScopeResult>(
        (await qaClient.callTool({
          name: 'validate_test_scope',
          arguments: {
            workspaceId: primaryWs.id,
            requirementIds: [unknownReqId],
          },
        })) as never,
      );
      assert.equal(missingScope.validation.valid, false);
      assert.deepEqual(missingScope.validation.missingRequirementIds, [unknownReqId]);

      const restValidScope = await apiRequest<TestCaseScopeValidationResult>(
        qaUser,
        'POST',
        `/workspaces/${primaryWs.id}/test-cases/validate-scope`,
        { requirementIds: [reqRow.id], qaSubtaskId: qaSubtask.id },
      );
      assert.deepEqual(validScope.validation, restValidScope);

      // 2. Create two QA Test Cycles and verify list_qa_test_cycles (full + qaSubtaskId filter + REST parity)
      cycleA = parseToolJson<QaTestCycle>(
        (await qaClient.callTool({
          name: 'create_qa_test_cycle',
          arguments: {
            workspaceId: primaryWs.id,
            featureTaskId: featureTask.id,
            qaSubtaskId: qaSubtask.id,
            candidateFingerprint: 'commit:p14-1',
            build: '1.14.0-rc1',
            environment: 'staging',
          },
        })) as never,
      );
      cycleB = parseToolJson<QaTestCycle>(
        (await qaClient.callTool({
          name: 'create_qa_test_cycle',
          arguments: {
            workspaceId: primaryWs.id,
            featureTaskId: featureTask.id,
            qaSubtaskId: secondQaSubtask.id,
            candidateFingerprint: 'commit:p14-2',
            build: '1.14.0-rc2',
            environment: 'staging',
          },
        })) as never,
      );

      const [allCycles, filteredCycles, restAllCycles, restFilteredCycles] = await Promise.all([
        qaClient
          .callTool({
            name: 'list_qa_test_cycles',
            arguments: { workspaceId: primaryWs.id, featureTaskId: featureTask.id },
          })
          .then((r) => parseToolJson<McpListQaTestCyclesResult>(r as never)),
        qaClient
          .callTool({
            name: 'list_qa_test_cycles',
            arguments: {
              workspaceId: primaryWs.id,
              featureTaskId: featureTask.id,
              qaSubtaskId: qaSubtask.id,
            },
          })
          .then((r) => parseToolJson<McpListQaTestCyclesResult>(r as never)),
        apiRequest<{ testCycles: QaTestCycle[] }>(
          qaUser,
          'GET',
          `/workspaces/${primaryWs.id}/qa-test-cycles?featureTaskId=${featureTask.id}`,
        ),
        apiRequest<{ testCycles: QaTestCycle[] }>(
          qaUser,
          'GET',
          `/workspaces/${primaryWs.id}/qa-test-cycles?featureTaskId=${featureTask.id}&qaSubtaskId=${qaSubtask.id}`,
        ),
      ]);
      assert.equal(allCycles.testCycles.length, 2);
      assert.deepEqual(allCycles.testCycles, restAllCycles.testCycles);
      assert.deepEqual(
        filteredCycles.testCycles.map((c) => c.id),
        [cycleA.id],
      );
      assert.deepEqual(filteredCycles.testCycles, restFilteredCycles.testCycles);
      assert.ok(allCycles.testCycles.some((c) => c.id === cycleB.id));

      // 3. Create one draft TestCase and one that is mapped and then activated (ADR-058)
      draftTc = parseToolJson<TestCase>(
        (await qaClient.callTool({
          name: 'create_test_case',
          arguments: {
            workspaceId: primaryWs.id,
            title: 'Draft Idempotency Case',
            status: 'draft',
            requirementIds: [reqRow.id],
            steps: ['Send duplicate POST /payments request'],
            expectedResult: 'HTTP 409 returned cleanly',
          },
        })) as never,
      );
      activeTc = parseToolJson<TestCase>(
        (await qaClient.callTool({
          name: 'create_test_case',
          arguments: {
            workspaceId: primaryWs.id,
            title: 'Active Idempotency Case',
            requirementIds: [reqRow.id],
            qaSubtaskId: qaSubtask.id,
          },
        })) as never,
      );
      const unmapped = parseToolJson<McpListTestCaseVersionsResult>(
        (await qaClient.callTool({
          name: 'list_test_case_versions',
          arguments: { workspaceId: primaryWs.id, testCaseId: activeTc.id },
        })) as never,
      );
      parseToolJson(
        (await qaClient.callTool({
          name: 'update_test_case_version_ac',
          arguments: {
            workspaceId: primaryWs.id,
            testCaseId: activeTc.id,
            testCaseVersionId: unmapped.versions[0]!.id,
            mappings: [
              { acceptanceCriterionId: ac1.id, mappingStatus: 'mapped', exclusionReason: null },
            ],
          },
        })) as never,
      );
      activeTc = parseToolJson<TestCase>(
        (await qaClient.callTool({
          name: 'update_test_case',
          arguments: {
            workspaceId: primaryWs.id,
            testCaseId: activeTc.id,
            qaSubtaskId: qaSubtask.id,
            status: 'active',
          },
        })) as never,
      );

      const [draftVersions, activeVersions] = await Promise.all([
        qaClient
          .callTool({
            name: 'list_test_case_versions',
            arguments: { workspaceId: primaryWs.id, testCaseId: draftTc.id },
          })
          .then((r) => parseToolJson<McpListTestCaseVersionsResult>(r as never)),
        qaClient
          .callTool({
            name: 'list_test_case_versions',
            arguments: { workspaceId: primaryWs.id, testCaseId: activeTc.id },
          })
          .then((r) => parseToolJson<McpListTestCaseVersionsResult>(r as never)),
      ]);
      draftVersionId = draftVersions.versions[0]!.id;
      activeVersionId = activeVersions.versions[0]!.id;
      assert.equal(draftVersions.versions[0]!.lifecycleStatus, 'draft');
      assert.equal(activeVersions.versions[0]!.lifecycleStatus, 'active');

      // 4. Replace draft TestCaseVersion AC mappings (mapped + excluded with reason) & verify DB + activity metadata + REST parity
      const updatedAc = parseToolJson<McpUpdateTestCaseVersionAcResult>(
        (await qaClient.callTool({
          name: 'update_test_case_version_ac',
          arguments: {
            workspaceId: primaryWs.id,
            testCaseId: draftTc.id,
            testCaseVersionId: draftVersionId,
            mappings: [
              {
                acceptanceCriterionId: ac1.id,
                mappingStatus: 'mapped',
                exclusionReason: null,
              },
              {
                acceptanceCriterionId: ac2.id,
                mappingStatus: 'excluded',
                exclusionReason: 'Covered by native mobile client test suite.',
              },
            ],
          },
        })) as never,
      );
      assert.equal(updatedAc.acceptanceCriterionMappings.testCaseVersionId, draftVersionId);
      assert.equal(updatedAc.acceptanceCriterionMappings.mappings.length, 2);

      const [mcpMappings, restMappings, mcpActivity, restActivity] = await Promise.all([
        qaClient
          .callTool({
            name: 'get_test_case_version_ac',
            arguments: {
              workspaceId: primaryWs.id,
              testCaseId: draftTc.id,
              testCaseVersionId: draftVersionId,
            },
          })
          .then((r) => parseToolJson<McpGetTestCaseVersionAcResult>(r as never)),
        apiRequest<{ acceptanceCriterionMappings: TestCaseVersionAcceptanceCriteriaResponse }>(
          qaUser,
          'GET',
          `/workspaces/${primaryWs.id}/test-cases/${draftTc.id}/versions/${draftVersionId}/acceptance-criteria`,
        ),
        qaClient
          .callTool({
            name: 'get_test_case_activity',
            arguments: { workspaceId: primaryWs.id, testCaseId: draftTc.id },
          })
          .then((r) => parseToolJson<McpGetTestCaseActivityResult>(r as never)),
        apiRequest<{ activity: TestCaseActivity[] }>(
          qaUser,
          'GET',
          `/workspaces/${primaryWs.id}/test-cases/${draftTc.id}/activity`,
        ),
      ]);
      assert.deepEqual(
        mcpMappings.acceptanceCriterionMappings,
        restMappings.acceptanceCriterionMappings,
      );
      assert.deepEqual(mcpActivity.activity, restActivity.activity);

      const acActivityRows = await TestCaseActivityModel.findAll({
        where: {
          workspaceId: primaryWs.id,
          testCaseId: draftTc.id,
          action: ['test_case_ac_mapped', 'test_case_ac_excluded'],
        },
        order: [['createdAt', 'ASC']],
      });
      assert.equal(acActivityRows.length, 2);
      for (const row of acActivityRows) {
        const meta = row.metadata as Record<string, unknown>;
        assert.equal(meta.actorType, 'agent');
        assert.equal(meta.via, 'mcp');
        assert.equal(meta.clientId, clientId);
      }

      // 5. Non-draft active TestCase version update must reject cleanly via MCP isError
      const nonDraftResult = (await qaClient.callTool({
        name: 'update_test_case_version_ac',
        arguments: {
          workspaceId: primaryWs.id,
          testCaseId: activeTc.id,
          testCaseVersionId: activeVersionId,
          mappings: [{ acceptanceCriterionId: ac1.id, mappingStatus: 'mapped' }],
        },
      })) as { isError?: boolean; content: Array<{ type: string; text?: string }> };
      assert.equal(nonDraftResult.isError, true);
      assert.match(nonDraftResult.content[0]?.text ?? '', /draft/i);
    });

    // 6. Role & Workspace State Guards (non-QA FORBIDDEN + non-draft CONFLICT + archived workspace CONFLICT)
    for (const nonQa of [ownerUser, poUser, devBeUser, supportUser]) {
      await assert.rejects(
        () =>
          listQaTestCyclesMcp(nonQa.id, {
            workspaceId: primaryWs.id,
            featureTaskId: featureTask.id,
          }),
        /FORBIDDEN:/,
      );
      await assert.rejects(
        () =>
          getTestCaseVersionAcMcp(nonQa.id, {
            workspaceId: primaryWs.id,
            testCaseId: draftTc.id,
            testCaseVersionId: draftVersionId,
          }),
        /FORBIDDEN:/,
      );
      await assert.rejects(
        () =>
          getTestCaseActivityMcp(nonQa.id, {
            workspaceId: primaryWs.id,
            testCaseId: draftTc.id,
          }),
        /FORBIDDEN:/,
      );
      await assert.rejects(
        () =>
          validateTestScopeMcp(nonQa.id, {
            workspaceId: primaryWs.id,
            requirementIds: [reqRow.id],
          }),
        /FORBIDDEN:/,
      );
      await assert.rejects(
        () =>
          updateTestCaseVersionAcMcp(nonQa.id, {
            workspaceId: primaryWs.id,
            testCaseId: draftTc.id,
            testCaseVersionId: draftVersionId,
            mappings: [{ acceptanceCriterionId: ac1.id, mappingStatus: 'mapped' }],
          }),
        /FORBIDDEN:/,
      );
    }

    await assert.rejects(
      () =>
        updateTestCaseVersionAcMcp(qaUser.id, {
          workspaceId: primaryWs.id,
          testCaseId: activeTc.id,
          testCaseVersionId: activeVersionId,
          mappings: [{ acceptanceCriterionId: ac1.id, mappingStatus: 'mapped' }],
        }),
      /CONFLICT:/,
    );

    await assert.rejects(
      () =>
        updateTestCaseVersionAcMcp(qaUser.id, {
          workspaceId: archivedWs.id,
          testCaseId: draftTc.id,
          testCaseVersionId: draftVersionId,
          mappings: [{ acceptanceCriterionId: ac1.id, mappingStatus: 'mapped' }],
        }),
      /CONFLICT:/,
    );
  });
});
