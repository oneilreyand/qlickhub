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
  MCP_P13B_TOOL_VISIBILITY,
  type McpListQaDocumentsResult,
  type McpListRequirementTestCasesResult,
  type McpQaDocumentMutationResult,
  type ParentTaskDeliveryTrace,
  type ProductBrief,
  type ProductBriefResponse,
  type QaDocument,
  type QaDocumentVersion,
  type RequirementTestCase,
  type WorkspaceTraceabilitySummary,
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
  RequirementModel,
  RequirementTestCaseModel,
  TaskActivityModel,
  TaskDocumentModel,
  TaskModel,
  TaskRequirementModel,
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
  getDeliveryTraceMcp,
  getProductBriefMcp,
  getQaDocumentMcp,
  getWorkspaceTraceabilityMcp,
  listQaDocumentsMcp,
  listRequirementTestCasesMcp,
} from '../mcpReadService.js';
import {
  addQaDocumentVersionMcp,
  createQaDocumentMcp,
  createRequirementTestCaseMcp,
  updateProductBriefMcp,
  updateRequirementTestCaseMcp,
} from '../mcpWriteService.js';

const COOKIE_SECRET = 'p13b-pg-integration-cookie-secret-0123456789abcdef';
const REDIRECT_REGISTERED = 'http://127.0.0.1/callback';
const REDIRECT_USED = 'http://127.0.0.1:54814/callback';

const P13B_READ_TOOLS = [
  'get_product_brief',
  'list_qa_documents',
  'get_qa_document',
  'get_workspace_traceability',
  'get_delivery_trace',
  'list_requirement_test_cases',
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

describe('MCP P13b Product Brief, QA Documents & Traceability PostgreSQL integration (REQ-13, K4, AUTH-013, ADR-043, AI-021)', () => {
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

  let ownerToken: string;
  let poToken: string;
  let devBeToken: string;
  let qaToken: string;
  let supportToken: string;

  let primaryWs: WorkspaceModel;
  let archivedWs: WorkspaceModel;
  let primaryFolder: WorkFolderModel;
  let secondaryFolder: WorkFolderModel;

  let featureTask: TaskModel;
  let otherFeatureTask: TaskModel;
  let devSubtask: TaskModel;
  let reqRow: RequirementModel;

  const createdUids: string[] = [];
  const saved = { ...process.env };
  const savedEnvConfig = { ...env };
  const password = 'P13b-OAuth-Password!';

  async function mintToken(user: UserModel): Promise<string> {
    const jar = new Jar();
    const { verifier, challenge } = pkce();
    const authParams = new URLSearchParams({
      client_id: clientId,
      redirect_uri: REDIRECT_USED,
      response_type: 'code',
      scope: 'mcp',
      state: `p13b-${randomBytes(6).toString('hex')}`,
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
      if (location.startsWith('http://127.0.0.1:54814/')) {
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
    const sid = await sessionManager.createSession(user.id, 'P13b Parity', '127.0.0.1');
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
    mode: 'legacy' | { pin: '2026-07-28' } = { pin: '2026-07-28' },
  ): Promise<T> {
    const client = new Client(
      { name: 'p13b-integration-client', version: '1.0.0' },
      { versionNegotiation: { mode } },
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
      kid: 'p13b-test-es256',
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
    [ownerUser, poUser, devBeUser, otherDevUser, qaUser, supportUser] = await Promise.all([
      UserModel.create({
        email: `mcp_p13b_owner_${stamp}@example.com`,
        passwordHash,
        name: 'P13b Owner',
        role: 'owner',
      }),
      UserModel.create({
        email: `mcp_p13b_po_${stamp}@example.com`,
        passwordHash,
        name: 'P13b PO',
        role: 'po',
      }),
      UserModel.create({
        email: `mcp_p13b_dev_be_${stamp}@example.com`,
        passwordHash,
        name: 'P13b Dev BE',
        role: 'dev',
      }),
      UserModel.create({
        email: `mcp_p13b_dev_other_${stamp}@example.com`,
        passwordHash,
        name: 'P13b Other Dev',
        role: 'dev',
      }),
      UserModel.create({
        email: `mcp_p13b_qa_${stamp}@example.com`,
        passwordHash,
        name: 'P13b QA',
        role: 'qa',
      }),
      UserModel.create({
        email: `mcp_p13b_support_${stamp}@example.com`,
        passwordHash,
        name: 'P13b Support',
        role: 'viewer',
      }),
    ]);

    [primaryWs, archivedWs] = await Promise.all([
      WorkspaceModel.create({
        name: 'P13b Primary Workspace',
        slug: `p13b-primary-${stamp}`,
        ownerId: ownerUser.id,
      }),
      WorkspaceModel.create({
        name: 'P13b Archived Workspace',
        slug: `p13b-archived-${stamp}`,
        ownerId: ownerUser.id,
        archivedAt: new Date(),
      }),
    ]);

    [primaryFolder, secondaryFolder] = await Promise.all([
      WorkFolderModel.create({
        workspaceId: primaryWs.id,
        name: 'P13b Main Folder',
        position: 0,
        createdBy: ownerUser.id,
      }),
      WorkFolderModel.create({
        workspaceId: primaryWs.id,
        name: 'P13b Secondary Folder',
        position: 1,
        createdBy: ownerUser.id,
      }),
    ]);

    const memberships = await WorkspaceMemberModel.bulkCreate([
      { workspaceId: primaryWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: primaryWs.id, userId: poUser.id, role: 'po' },
      { workspaceId: primaryWs.id, userId: devBeUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: otherDevUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: qaUser.id, role: 'qa' },
      { workspaceId: primaryWs.id, userId: supportUser.id, role: 'support' },
      { workspaceId: archivedWs.id, userId: ownerUser.id, role: 'owner' },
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

    [featureTask, otherFeatureTask] = await Promise.all([
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        title: 'P13b Traceable Feature',
        status: 'todo',
        priority: 'high',
        reporterId: poUser.id,
      }),
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: secondaryFolder.id,
        title: 'P13b Other Team Feature',
        status: 'todo',
        priority: 'low',
        reporterId: poUser.id,
      }),
    ]);

    devSubtask = await TaskModel.create({
      workspaceId: primaryWs.id,
      folderId: primaryFolder.id,
      parentTaskId: featureTask.id,
      title: 'P13b BE Subtask',
      status: 'in_progress',
      priority: 'high',
      deliveryArea: 'backend',
      reporterId: poUser.id,
      assigneeId: devBeUser.id,
    });

    reqRow = await RequirementModel.create({
      workspaceId: primaryWs.id,
      code: `REQ-P13B-${stamp}`,
      title: 'P13b Traceable Requirement',
      description: 'Must map to implementation and test cases.',
      status: 'active',
      createdBy: poUser.id,
    });
    await AcceptanceCriterionModel.create({
      workspaceId: primaryWs.id,
      requirementId: reqRow.id,
      sequence: 1,
      text: 'Delivery trace includes this criterion.',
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
        taskId: devSubtask.id,
        requirementId: reqRow.id,
        linkedBy: poUser.id,
      },
    ]);

    const reg = await fetch(`${issuerUrl}/reg`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_name: 'P13b Brief, Docs & Trace Client',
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
    const userIds = [
      ownerUser?.id,
      poUser?.id,
      devBeUser?.id,
      otherDevUser?.id,
      qaUser?.id,
      supportUser?.id,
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

    if (wsIds.length > 0) {
      await NotificationOutboxModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await FeatureReadinessBaselineRequirementModel.destroy({
        where: { workspaceId: wsIds },
        force: true,
      });
      await FeatureReadinessBaselineModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await RequirementTestCaseModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskDocumentModel.destroy({ where: { workspaceId: wsIds }, force: true });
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

  test('K4 role-filtered tools/list, QA Doc vs Planner/QA split, annotations, confirmation text, and AI-021 bans', async () => {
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
    assert.equal(devMap.size, 63);
    assert.equal(qaMap.size, 100);
    assert.equal(supportMap.size, 8);

    for (const readName of P13B_READ_TOOLS) {
      assert.ok(ownerMap.has(readName));
      assert.ok(poMap.has(readName));
      assert.ok(devMap.has(readName));
      assert.ok(qaMap.has(readName));
      assert.ok(!supportMap.has(readName));
      assert.equal(devMap.get(readName)?.annotations?.readOnlyHint, true);
    }

    // update_product_brief: Planner only
    assert.ok(ownerMap.has('update_product_brief'));
    assert.ok(poMap.has('update_product_brief'));
    assert.ok(!devMap.has('update_product_brief'));
    assert.ok(!qaMap.has('update_product_brief'));

    // create_qa_document & add_qa_document_version: Owner/Admin/QA only (PO hidden per K4)
    for (const qaDocTool of ['create_qa_document', 'add_qa_document_version']) {
      assert.ok(ownerMap.has(qaDocTool));
      assert.ok(qaMap.has(qaDocTool));
      assert.ok(!poMap.has(qaDocTool), `PO must NOT see ${qaDocTool} (assertCanCreateQaDocument)`);
      assert.ok(!devMap.has(qaDocTool));
    }

    // create_requirement_test_case & update_requirement_test_case: Planner + QA
    for (const tcTool of ['create_requirement_test_case', 'update_requirement_test_case']) {
      assert.ok(ownerMap.has(tcTool));
      assert.ok(poMap.has(tcTool));
      assert.ok(qaMap.has(tcTool));
      assert.ok(!devMap.has(tcTool));
    }

    for (const writeSpec of MCP_P13B_TOOL_VISIBILITY) {
      assert.ok(!supportMap.has(writeSpec.name));
      const tool = ownerMap.get(writeSpec.name)!;
      assert.ok(tool);
      assert.equal(tool.annotations?.readOnlyHint, false);
      assert.equal(tool.annotations?.destructiveHint, false);
      assert.match(tool.description ?? '', /confirmation/i);
      const props = Object.keys(
        ((tool.inputSchema as { properties?: Record<string, unknown> })?.properties ?? {}),
      );
      for (const banned of MCP_AGENT_FORBIDDEN_INPUT_FIELDS) {
        assert.ok(!props.includes(banned), `${writeSpec.name} must not accept AI-021 field ${banned}`);
      }
    }
  });

  test('Product Brief lifecycle (update_product_brief, get_product_brief, AUTH-013/ADR-043, REST parity, and TaskActivity audit)', async () => {
    const draftBrief = await withMcpClient(poToken, async (client) =>
      parseToolJson<ProductBrief>(
        (await client.callTool({
          name: 'update_product_brief',
          arguments: {
            workspaceId: primaryWs.id,
            taskId: featureTask.id,
            title: 'P13b Checkout Trace Brief v1',
            contentMarkdown: '# Summary\nInitial draft scope.',
            inScope: [{ text: 'Ledger trace check', position: 0 }],
            outScope: [{ text: 'Legacy CSV export', position: 0 }],
            acceptanceCriteria: [{ text: 'Trace passes 100%', position: 0 }],
            status: 'draft',
            changelog: 'Initial MCP brief',
          },
        })) as never,
      ),
    );
    assert.equal(draftBrief.currentVersion.version, 1);
    assert.equal(draftBrief.document.status, 'draft');

    const approvedBrief = await withMcpClient(
      ownerToken,
      async (client) =>
        parseToolJson<ProductBrief>(
          (await client.callTool({
            name: 'update_product_brief',
            arguments: {
              workspaceId: primaryWs.id,
              taskId: featureTask.id,
              title: 'P13b Checkout Trace Brief v2',
              contentMarkdown: '# Summary\nApproved brief scope.',
              inScope: [{ text: 'Ledger trace check', position: 0 }],
              outScope: [{ text: 'Legacy CSV export', position: 0 }],
              acceptanceCriteria: [{ text: 'Trace passes 100%', position: 0 }],
              status: 'approved',
              changelog: 'Approved via Owner MCP',
            },
          })) as never,
        ),
      'legacy',
    );
    assert.equal(approvedBrief.currentVersion.version, 2);
    assert.equal(approvedBrief.document.status, 'approved');

    // Assigned Dev reads Product Brief & matches REST parity
    const [mcpBrief, restBrief] = await Promise.all([
      withMcpClient(devBeToken, (client) =>
        client
          .callTool({
            name: 'get_product_brief',
            arguments: { workspaceId: primaryWs.id, taskId: featureTask.id },
          })
          .then((r) => parseToolJson<ProductBriefResponse>(r as never)),
      ),
      apiGet<ProductBriefResponse>(
        devBeUser,
        `/workspaces/${primaryWs.id}/tasks/${featureTask.id}/product-brief`,
      ),
    ]);
    assert.deepEqual(mcpBrief, restBrief);
    assert.equal(mcpBrief.brief?.currentVersion.version, 2);

    // AUTH-013 / ADR-043: unrelated Developer & support blocked; QA/Dev blocked on write; archived workspace CONFLICT
    await assert.rejects(
      () =>
        getProductBriefMcp(otherDevUser.id, {
          workspaceId: primaryWs.id,
          taskId: featureTask.id,
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        getProductBriefMcp(supportUser.id, {
          workspaceId: primaryWs.id,
          taskId: featureTask.id,
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        updateProductBriefMcp(qaUser.id, {
          workspaceId: primaryWs.id,
          taskId: featureTask.id,
          title: 'QA blocked',
          contentMarkdown: '# Blocked',
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        updateProductBriefMcp(ownerUser.id, {
          workspaceId: archivedWs.id,
          taskId: featureTask.id,
          title: 'Archived blocked',
          contentMarkdown: '# Blocked',
        }),
      /CONFLICT:/,
    );

    const briefActivities = await TaskActivityModel.findAll({
      where: { workspaceId: primaryWs.id, taskId: featureTask.id },
    });
    for (const action of ['product_brief_created', 'product_brief_approved']) {
      const hit = briefActivities.find((a) => a.action === action);
      assert.ok(hit, `expected TaskActivityModel row for ${action}`);
      assert.equal(hit.metadataJson?.actorType, 'agent');
      assert.equal(hit.metadataJson?.via, 'mcp');
      assert.equal(hit.metadataJson?.clientId, clientId);
    }

    // Also guard against QA adding version to product_brief doc directly
    await assert.rejects(
      () =>
        addQaDocumentVersionMcp(qaUser.id, {
          workspaceId: primaryWs.id,
          documentId: approvedBrief.document.id,
          contentMarkdown: '# Tamper attempt',
        }),
      /FORBIDDEN:/,
    );
  });

  test('QA Documents lifecycle (create_qa_document, add_qa_document_version, list/get parity, PO/Dev/support guards)', async () => {
    const createdDoc = await withMcpClient(qaToken, async (client) =>
      parseToolJson<McpQaDocumentMutationResult>(
        (await client.callTool({
          name: 'create_qa_document',
          arguments: {
            workspaceId: primaryWs.id,
            folderId: primaryFolder.id,
            title: 'P13b Regression Plan',
            docType: 'test_plan',
            contentMarkdown: '# Test Plan v1\nInitial cases.',
            changelog: 'Created via QA MCP',
          },
        })) as never,
      ),
    );
    assert.equal(createdDoc.document.docType, 'test_plan');
    assert.equal(createdDoc.version.version, 1);

    const v2Doc = await withMcpClient(ownerToken, async (client) =>
      parseToolJson<McpQaDocumentMutationResult>(
        (await client.callTool({
          name: 'add_qa_document_version',
          arguments: {
            workspaceId: primaryWs.id,
            documentId: createdDoc.document.id,
            title: 'P13b Regression Plan Rev2',
            contentMarkdown: '# Test Plan v2\nExpanded scenarios.',
            changelog: 'Added regression scenarios',
          },
        })) as never,
      ),
    );
    assert.equal(v2Doc.document.currentVersion, 2);
    assert.equal(v2Doc.version.version, 2);

    // Read parity via Dev MCP + REST
    const [mcpDocs, mcpFolderDocs, mcpDocDetail, restDocs, restDocDetail] = await Promise.all([
      withMcpClient(
        devBeToken,
        (client) =>
          client
            .callTool({ name: 'list_qa_documents', arguments: { workspaceId: primaryWs.id } })
            .then((r) => parseToolJson<McpListQaDocumentsResult>(r as never)),
        'legacy',
      ),
      withMcpClient(devBeToken, (client) =>
        client
          .callTool({
            name: 'list_qa_documents',
            arguments: { workspaceId: primaryWs.id, folderId: primaryFolder.id },
          })
          .then((r) => parseToolJson<McpListQaDocumentsResult>(r as never)),
      ),
      withMcpClient(devBeToken, (client) =>
        client
          .callTool({
            name: 'get_qa_document',
            arguments: { workspaceId: primaryWs.id, documentId: createdDoc.document.id },
          })
          .then((r) =>
            parseToolJson<{
              document: QaDocument;
              versions: QaDocumentVersion[];
              currentVersion: QaDocumentVersion;
            }>(r as never),
          ),
      ),
      apiGet<{ documents: QaDocument[] }>(devBeUser, `/workspaces/${primaryWs.id}/documents`),
      apiGet<{
        document: QaDocument;
        versions: QaDocumentVersion[];
        currentVersion: QaDocumentVersion;
      }>(devBeUser, `/workspaces/${primaryWs.id}/documents/${createdDoc.document.id}`),
    ]);

    assert.deepEqual(mcpDocs.documents, restDocs.documents);
    assert.equal(mcpFolderDocs.documents.length, 1);
    assert.equal(mcpFolderDocs.documents[0]?.id, createdDoc.document.id);
    assert.deepEqual(mcpDocDetail, restDocDetail);

    // PO & Dev forbidden on QA Doc writes; support forbidden on reads; archived workspace CONFLICT
    await assert.rejects(
      () =>
        createQaDocumentMcp(poUser.id, {
          workspaceId: primaryWs.id,
          title: 'PO Blocked',
          contentMarkdown: '# Blocked',
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        addQaDocumentVersionMcp(devBeUser.id, {
          workspaceId: primaryWs.id,
          documentId: createdDoc.document.id,
          contentMarkdown: '# Dev Blocked',
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () => listQaDocumentsMcp(supportUser.id, { workspaceId: primaryWs.id }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        getQaDocumentMcp(supportUser.id, {
          workspaceId: primaryWs.id,
          documentId: createdDoc.document.id,
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        createQaDocumentMcp(ownerUser.id, {
          workspaceId: archivedWs.id,
          title: 'Archived Doc',
          contentMarkdown: '# Archived',
        }),
      /CONFLICT:/,
    );
  });

  test('Traceability & Requirement Test Cases lifecycle (create, update, matrix/delivery-trace parity, AUTH-013, and role guards)', async () => {
    const createdTc = await withMcpClient(poToken, async (client) =>
      parseToolJson<RequirementTestCase>(
        (await client.callTool({
          name: 'create_requirement_test_case',
          arguments: {
            workspaceId: primaryWs.id,
            requirementId: reqRow.id,
            title: 'Verify delivery trace links TC status',
            testType: 'integration',
            status: 'pending',
          },
        })) as never,
      ),
    );
    assert.equal(createdTc.status, 'pending');

    const updatedTc = await withMcpClient(qaToken, async (client) =>
      parseToolJson<RequirementTestCase>(
        (await client.callTool({
          name: 'update_requirement_test_case',
          arguments: {
            workspaceId: primaryWs.id,
            testCaseId: createdTc.id,
            status: 'passed',
            executionDetails: 'Passed in staging disposable run.',
          },
        })) as never,
      ),
    );
    assert.equal(updatedTc.status, 'passed');
    assert.equal(updatedTc.executionDetails, 'Passed in staging disposable run.');

    const [mcpMatrix, mcpTrace, mcpTcs, restMatrix, restTrace, restTcs] = await Promise.all([
      withMcpClient(devBeToken, (client) =>
        client
          .callTool({ name: 'get_workspace_traceability', arguments: { workspaceId: primaryWs.id } })
          .then((r) => parseToolJson<WorkspaceTraceabilitySummary>(r as never)),
      ),
      withMcpClient(devBeToken, (client) =>
        client
          .callTool({
            name: 'get_delivery_trace',
            arguments: { workspaceId: primaryWs.id, taskId: featureTask.id },
          })
          .then((r) => parseToolJson<ParentTaskDeliveryTrace>(r as never)),
      ),
      withMcpClient(devBeToken, (client) =>
        client
          .callTool({
            name: 'list_requirement_test_cases',
            arguments: { workspaceId: primaryWs.id, requirementId: reqRow.id },
          })
          .then((r) => parseToolJson<McpListRequirementTestCasesResult>(r as never)),
      ),
      apiGet<WorkspaceTraceabilitySummary>(devBeUser, `/workspaces/${primaryWs.id}/traceability`),
      apiGet<ParentTaskDeliveryTrace>(
        devBeUser,
        `/workspaces/${primaryWs.id}/tasks/${featureTask.id}/delivery-trace`,
      ),
      apiGet<{ testCases: RequirementTestCase[] }>(
        devBeUser,
        `/workspaces/${primaryWs.id}/requirements/${reqRow.id}/test-cases`,
      ),
    ]);

    assert.deepEqual(mcpMatrix, restMatrix);
    assert.deepEqual(mcpTrace, restTrace);
    assert.deepEqual(mcpTcs.testCases, restTcs.testCases);
    assert.ok(mcpMatrix.totalTestCases >= 1);
    assert.ok(mcpTrace.execution.passedTestCases >= 1);

    // AUTH-013 on get_delivery_trace; Dev blocked on writes; support blocked on reads; archived workspace CONFLICT
    await assert.rejects(
      () =>
        getDeliveryTraceMcp(otherDevUser.id, {
          workspaceId: primaryWs.id,
          taskId: otherFeatureTask.id,
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        getDeliveryTraceMcp(otherDevUser.id, {
          workspaceId: primaryWs.id,
          taskId: featureTask.id,
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () => getWorkspaceTraceabilityMcp(supportUser.id, { workspaceId: primaryWs.id }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        getDeliveryTraceMcp(supportUser.id, {
          workspaceId: primaryWs.id,
          taskId: featureTask.id,
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        listRequirementTestCasesMcp(supportUser.id, {
          workspaceId: primaryWs.id,
          requirementId: reqRow.id,
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        createRequirementTestCaseMcp(devBeUser.id, {
          workspaceId: primaryWs.id,
          requirementId: reqRow.id,
          title: 'Dev Blocked TC',
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        updateRequirementTestCaseMcp(devBeUser.id, {
          workspaceId: primaryWs.id,
          testCaseId: createdTc.id,
          status: 'failed',
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        createRequirementTestCaseMcp(ownerUser.id, {
          workspaceId: archivedWs.id,
          requirementId: reqRow.id,
          title: 'Archived WS TC',
        }),
      /CONFLICT:/,
    );
  });
});
