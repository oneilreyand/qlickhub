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
  MCP_P13A_TOOL_VISIBILITY,
  type AcceptanceCriterion,
  type ApplyFeatureSpecResponse,
  type FeatureSpec,
  type FeatureSpecQuestion,
  type Folder,
  type McpBulkCorrectTaskRequirementsResult,
  type McpListAcceptanceCriteriaResult,
  type McpListFeatureSpecsResult,
  type McpListRequirementsResult,
  type McpListSpecQuestionsResult,
  type Requirement,
  type RequirementDetailResponse,
} from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { env } from '../../../config/env.js';
import {
  AcceptanceCriterionModel,
  AuthSessionModel,
  FeatureSpecModel,
  FeatureSpecQuestionModel,
  FeatureSpecVersionModel,
  FolderActivityModel,
  NotificationOutboxModel,
  RequirementModel,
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
  getRequirementMcp,
  listAcceptanceCriteriaMcp,
  listFeatureSpecsMcp,
  listRequirementsMcp,
  listSpecQuestionsMcp,
} from '../mcpReadService.js';
import {
  archiveFolderMcp,
  bulkCorrectTaskRequirementsMcp,
  createFolderMcp,
} from '../mcpWriteService.js';

const COOKIE_SECRET = 'p13a-pg-integration-cookie-secret-0123456789abcdef';
const REDIRECT_REGISTERED = 'http://127.0.0.1/callback';
const REDIRECT_USED = 'http://127.0.0.1:54813/callback';

const P13A_READ_TOOLS = [
  'list_feature_specs',
  'list_spec_questions',
  'list_requirements',
  'get_requirement',
  'list_acceptance_criteria',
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

function futureIsoDate(daysFromToday: number): string {
  return new Date(Date.now() + daysFromToday * 86_400_000).toISOString().slice(0, 10);
}

describe('MCP P13a Folders, Feature Specs & Requirements PostgreSQL integration (REQ-13, K4, K6, K11, AI-021)', () => {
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

  const createdUids: string[] = [];
  const saved = { ...process.env };
  const savedEnvConfig = { ...env };
  const password = 'P13a-OAuth-Password!';

  async function mintToken(user: UserModel): Promise<string> {
    const jar = new Jar();
    const { verifier, challenge } = pkce();
    const authParams = new URLSearchParams({
      client_id: clientId,
      redirect_uri: REDIRECT_USED,
      response_type: 'code',
      scope: 'mcp',
      state: `p13a-${randomBytes(6).toString('hex')}`,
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
      if (location.startsWith('http://127.0.0.1:54813/')) {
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
    const sid = await sessionManager.createSession(user.id, 'P13a Parity', '127.0.0.1');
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
      { name: 'p13a-integration-client', version: '1.0.0' },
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
      kid: 'p13a-test-es256',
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
        email: `mcp_p13a_owner_${stamp}@example.com`,
        passwordHash,
        name: 'P13a Owner',
        role: 'owner',
      }),
      UserModel.create({
        email: `mcp_p13a_po_${stamp}@example.com`,
        passwordHash,
        name: 'P13a PO',
        role: 'po',
      }),
      UserModel.create({
        email: `mcp_p13a_dev_be_${stamp}@example.com`,
        passwordHash,
        name: 'P13a Dev BE',
        role: 'dev',
      }),
      UserModel.create({
        email: `mcp_p13a_qa_${stamp}@example.com`,
        passwordHash,
        name: 'P13a QA',
        role: 'qa',
      }),
      UserModel.create({
        email: `mcp_p13a_support_${stamp}@example.com`,
        passwordHash,
        name: 'P13a Support',
        role: 'viewer',
      }),
    ]);

    [primaryWs, archivedWs] = await Promise.all([
      WorkspaceModel.create({
        name: 'P13a Primary Workspace',
        slug: `p13a-primary-${stamp}`,
        ownerId: ownerUser.id,
      }),
      WorkspaceModel.create({
        name: 'P13a Archived Workspace',
        slug: `p13a-archived-${stamp}`,
        ownerId: ownerUser.id,
        archivedAt: new Date(),
      }),
    ]);

    primaryFolder = await WorkFolderModel.create({
      workspaceId: primaryWs.id,
      name: 'P13a Root Folder',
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
    ]);

    await WorkspaceMemberSpecialtyModel.create({
      workspaceId: primaryWs.id,
      workspaceMemberId: memberships[2]!.id,
      specialty: 'backend',
      createdBy: ownerUser.id,
    });

    const reg = await fetch(`${issuerUrl}/reg`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_name: 'P13a Specs & Req Client',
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
      await FeatureSpecQuestionModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await FeatureSpecVersionModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await FeatureSpecModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await FolderActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskDocumentModel.destroy({ where: { workspaceId: wsIds }, force: true });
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

  test('K4 role-filtered tools/list, K6 exclusion, K11 non-Gemini visibility, annotations, and AI-021 bans for P13a tools', async () => {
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

    for (const readName of P13A_READ_TOOLS) {
      assert.ok(ownerMap.has(readName));
      assert.ok(poMap.has(readName));
      assert.ok(devMap.has(readName));
      assert.ok(qaMap.has(readName));
      assert.ok(!supportMap.has(readName));
      assert.equal(
        devMap.get(readName)?.annotations?.readOnlyHint,
        true,
        `${readName} readOnlyHint`,
      );
    }

    // All 13 P13a write tools are Planner-only, require confirmation, never delete, and ban AI-021 fields
    for (const writeSpec of MCP_P13A_TOOL_VISIBILITY) {
      assert.ok(ownerMap.has(writeSpec.name), `Owner must see ${writeSpec.name}`);
      assert.ok(poMap.has(writeSpec.name), `PO must see ${writeSpec.name}`);
      assert.ok(!devMap.has(writeSpec.name), `Dev must not see ${writeSpec.name}`);
      assert.ok(!qaMap.has(writeSpec.name), `QA must not see ${writeSpec.name}`);
      assert.ok(!supportMap.has(writeSpec.name), `Support must not see ${writeSpec.name}`);

      const tool = poMap.get(writeSpec.name)!;
      assert.equal(tool.annotations?.readOnlyHint, false);
      assert.equal(tool.annotations?.destructiveHint, false);
      assert.match(
        tool.description ?? '',
        /confirmation/i,
        `${writeSpec.name} description must mention confirmation`,
      );
      const props = Object.keys(
        (tool.inputSchema as { properties?: Record<string, unknown> })?.properties ?? {},
      );
      for (const banned of MCP_AGENT_FORBIDDEN_INPUT_FIELDS) {
        assert.ok(
          !props.includes(banned),
          `${writeSpec.name} must not accept AI-021 field ${banned}`,
        );
      }
      assert.ok(
        !props.includes('confirmation'),
        `${writeSpec.name} must not expose K6 delete confirmation`,
      );
    }

    // K11: Gemini generator tools are NOT registered
    for (const aiGenTool of [
      'generate_spec_questions',
      'generate_spec_plan',
      'generate_spec_prd',
      'generate_spec_tasks',
    ]) {
      assert.ok(!ownerMap.has(aiGenTool));
      assert.ok(!poMap.has(aiGenTool));
    }
  });

  test('Folders lifecycle via MCP (create, update, move, archive/unarchive), role/archive guards, and FolderActivityModel audit metadata', async () => {
    const { level1, level2 } = await withMcpClient(poToken, async (client) => {
      const l1 = parseToolJson<Folder>(
        (await client.callTool({
          name: 'create_folder',
          arguments: { workspaceId: primaryWs.id, name: 'Release Q1', position: 5 },
        })) as never,
      );
      const l2 = parseToolJson<Folder>(
        (await client.callTool({
          name: 'create_folder',
          arguments: {
            workspaceId: primaryWs.id,
            parentFolderId: l1.id,
            name: 'Auth Workstream',
            position: 0,
          },
        })) as never,
      );
      return { level1: l1, level2: l2 };
    });

    assert.equal(level1.name, 'Release Q1');
    assert.equal(level2.parentFolderId, level1.id);

    const { updated, moved, archived, unarchived } = await withMcpClient(
      ownerToken,
      async (client) => {
        const u = parseToolJson<Folder>(
          (await client.callTool({
            name: 'update_folder',
            arguments: {
              workspaceId: primaryWs.id,
              folderId: level2.id,
              name: 'Identity Workstream',
            },
          })) as never,
        );
        const m = parseToolJson<Folder>(
          (await client.callTool({
            name: 'move_folder',
            arguments: {
              workspaceId: primaryWs.id,
              folderId: level2.id,
              parentFolderId: null,
              position: 6,
            },
          })) as never,
        );
        const a = parseToolJson<Folder>(
          (await client.callTool({
            name: 'archive_folder',
            arguments: { workspaceId: primaryWs.id, folderId: level2.id, archive: true },
          })) as never,
        );
        const ua = parseToolJson<Folder>(
          (await client.callTool({
            name: 'archive_folder',
            arguments: { workspaceId: primaryWs.id, folderId: level2.id, archive: false },
          })) as never,
        );
        return { updated: u, moved: m, archived: a, unarchived: ua };
      },
      'legacy',
    );

    assert.equal(updated.name, 'Identity Workstream');
    assert.equal(moved.parentFolderId, null);
    assert.equal(moved.position, 2);
    assert.ok(archived.archivedAt !== null);
    assert.equal(unarchived.archivedAt, null);

    // K4 backend defense-in-depth + archived workspace conflict
    await assert.rejects(
      () => createFolderMcp(devBeUser.id, { workspaceId: primaryWs.id, name: 'Dev Blocked' }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        archiveFolderMcp(qaUser.id, {
          workspaceId: primaryWs.id,
          folderId: level1.id,
          archive: true,
        }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        createFolderMcp(ownerUser.id, { workspaceId: archivedWs.id, name: 'Archived WS Folder' }),
      /CONFLICT:/,
    );

    const folderActivities = await FolderActivityModel.findAll({
      where: { workspaceId: primaryWs.id, folderId: level2.id },
      order: [['createdAt', 'ASC']],
    });
    assert.ok(folderActivities.length >= 5);
    assert.ok(
      folderActivities.every(
        (act) =>
          act.metadataJson?.actorType === 'agent' &&
          act.metadataJson?.via === 'mcp' &&
          act.metadataJson?.clientId === clientId,
      ),
      'every MCP Folder mutation must stamp actorType=agent, via=mcp, clientId',
    );
  });

  test('Feature Specs lifecycle (create, read parity, answer question, update sections + optimistic lock, apply + idempotent replay)', async () => {
    const startPlan = futureIsoDate(1);
    const duePlan = futureIsoDate(14);
    const startSub = futureIsoDate(2);
    const dueSub = futureIsoDate(10);

    const createdSpec = await withMcpClient(poToken, async (client) => {
      return parseToolJson<FeatureSpec>(
        (await client.callTool({
          name: 'create_feature_spec',
          arguments: {
            workspaceId: primaryWs.id,
            folderId: primaryFolder.id,
            title: 'P13a Spec Payment Flow',
            idea: 'Support instant QR checkout retries without duplicate ledger entries.',
          },
        })) as never,
      );
    });

    assert.equal(createdSpec.version, 1);
    assert.equal(createdSpec.status, 'plan');

    // Reading follows the Feature (AUTH-013, ADR-062): refused first, allowed once it is theirs.
    await assert.rejects(
      () =>
        listFeatureSpecsMcp(devBeUser.id, {
          workspaceId: primaryWs.id,
          featureTaskId: createdSpec.featureTaskId,
        }),
      /FORBIDDEN:/,
    );
    await TaskModel.update(
      { assigneeId: devBeUser.id },
      { where: { id: createdSpec.featureTaskId } },
    );

    // Read parity via Dev MCP + legacy client check
    const listedViaDev = await withMcpClient(
      devBeToken,
      async (client) =>
        parseToolJson<McpListFeatureSpecsResult>(
          (await client.callTool({
            name: 'list_feature_specs',
            arguments: { workspaceId: primaryWs.id, featureTaskId: createdSpec.featureTaskId },
          })) as never,
        ),
      'legacy',
    );
    const restSpecs = await apiGet<{ featureSpecs: FeatureSpec[] }>(
      devBeUser,
      `/workspaces/${primaryWs.id}/feature-specs`,
    );
    assert.equal(listedViaDev.featureSpecs.length, 1);
    assert.equal(listedViaDev.featureSpecs[0]?.id, createdSpec.id);
    assert.ok(restSpecs.featureSpecs.some((s) => s.id === createdSpec.id));

    await assert.rejects(
      () => listFeatureSpecsMcp(supportUser.id, { workspaceId: primaryWs.id }),
      /FORBIDDEN:/,
    );

    // Seed clarification question, read parity, answer via MCP
    const seededQ = await FeatureSpecQuestionModel.create({
      workspaceId: primaryWs.id,
      specId: createdSpec.id,
      position: 0,
      text: 'How long should an idempotency key stay valid?',
      reason: 'Defines retry window.',
      required: true,
    });

    const listedQuestions = await withMcpClient(devBeToken, async (client) =>
      parseToolJson<McpListSpecQuestionsResult>(
        (await client.callTool({
          name: 'list_spec_questions',
          arguments: { workspaceId: primaryWs.id, specId: createdSpec.id },
        })) as never,
      ),
    );
    const restQuestions = await apiGet<{ questions: FeatureSpecQuestion[] }>(
      devBeUser,
      `/workspaces/${primaryWs.id}/feature-specs/${createdSpec.id}/questions`,
    );
    assert.equal(listedQuestions.questions.length, restQuestions.questions.length);
    assert.equal(listedQuestions.questions[0]?.id, seededQ.id);
    await TaskModel.update({ assigneeId: null }, { where: { id: createdSpec.featureTaskId } });

    await assert.rejects(
      () =>
        listSpecQuestionsMcp(supportUser.id, {
          workspaceId: primaryWs.id,
          specId: createdSpec.id,
        }),
      /FORBIDDEN:/,
    );

    const answeredQ = await withMcpClient(poToken, async (client) =>
      parseToolJson<FeatureSpecQuestion>(
        (await client.callTool({
          name: 'answer_spec_question',
          arguments: {
            workspaceId: primaryWs.id,
            specId: createdSpec.id,
            questionId: seededQ.id,
            answer: '24 hours per payment attempt.',
          },
        })) as never,
      ),
    );
    assert.equal(answeredQ.answer, '24 hours per payment attempt.');
    assert.equal(answeredQ.answeredBy, poUser.id);

    // Advance Plan -> PRD -> Tasks and verify stale version 409 CONFLICT
    const afterPlan = await withMcpClient(poToken, async (client) => {
      const planRes = parseToolJson<FeatureSpec>(
        (await client.callTool({
          name: 'update_feature_spec_section',
          arguments: {
            workspaceId: primaryWs.id,
            specId: createdSpec.id,
            section: 'plan',
            version: 1,
            complete: true,
            content: {
              title: 'P13a Spec Payment Flow',
              problem: 'Network drops leave users unsure if payment went through.',
              targetUsers: 'Checkout shoppers and support ops',
              goal: 'Ensure safe retry without double charge',
              successMeasure: 'Zero duplicate charges across retries',
              targetPlatform: 'web',
              priority: 'high',
              startDate: startPlan,
              dueDate: duePlan,
            },
          },
        })) as never,
      );

      // Stale version conflict
      const staleErr = (await client.callTool({
        name: 'update_feature_spec_section',
        arguments: {
          workspaceId: primaryWs.id,
          specId: createdSpec.id,
          section: 'plan',
          version: 1,
          complete: false,
          content: { goal: 'stale update' },
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(staleErr.isError, true);
      assert.match(staleErr.content[0]?.text ?? '', /CONFLICT:/i);

      return planRes;
    });
    assert.equal(afterPlan.version, 2);
    assert.equal(afterPlan.status, 'prd');

    const afterPrd = await withMcpClient(poToken, async (client) =>
      parseToolJson<FeatureSpec>(
        (await client.callTool({
          name: 'update_feature_spec_section',
          arguments: {
            workspaceId: primaryWs.id,
            specId: createdSpec.id,
            section: 'prd',
            version: 2,
            complete: true,
            content: {
              brief: {
                context: 'Idempotent retry flow for QR checkout.',
                inScope: '- Idempotency key validation\n- Receipt replay',
                outScope: '- Card installments',
              },
              requirements: [
                {
                  key: 'R1',
                  title: 'Idempotent QR payment charge',
                  description: 'Replay existing payment transaction on duplicate idempotency key.',
                  acceptanceCriteria: [
                    {
                      given: 'A completed payment exists for key K',
                      when: 'The client retries checkout with key K',
                      then: 'Return the original receipt without charging twice',
                    },
                  ],
                },
              ],
            },
          },
        })) as never,
      ),
    );
    assert.equal(afterPrd.version, 3);
    assert.equal(afterPrd.status, 'task');

    const afterTasks = await withMcpClient(poToken, async (client) =>
      parseToolJson<FeatureSpec>(
        (await client.callTool({
          name: 'update_feature_spec_section',
          arguments: {
            workspaceId: primaryWs.id,
            specId: createdSpec.id,
            section: 'tasks',
            version: 3,
            complete: true,
            content: {
              subtasks: [
                {
                  key: 'S1',
                  title: 'Implement idempotency key store',
                  description: 'Store and replay checkout charge responses by idempotency key.',
                  deliveryArea: 'backend',
                  effort: 'm',
                  priority: 'high',
                  startDate: startSub,
                  dueDate: dueSub,
                  assignmentMode: 'assigned',
                  assigneeId: devBeUser.id,
                  requirementKeys: ['R1'],
                },
              ],
            },
          },
        })) as never,
      ),
    );
    assert.equal(afterTasks.version, 4);

    // Apply & idempotent replay
    const { firstApply, replayApply } = await withMcpClient(ownerToken, async (client) => {
      const first = parseToolJson<ApplyFeatureSpecResponse>(
        (await client.callTool({
          name: 'apply_feature_spec',
          arguments: {
            workspaceId: primaryWs.id,
            specId: createdSpec.id,
            version: 4,
            idempotencyKey: 'p13a-apply-key-001',
          },
        })) as never,
      );
      const replay = parseToolJson<ApplyFeatureSpecResponse>(
        (await client.callTool({
          name: 'apply_feature_spec',
          arguments: {
            workspaceId: primaryWs.id,
            specId: createdSpec.id,
            version: 4,
            idempotencyKey: 'p13a-apply-key-001',
          },
        })) as never,
      );
      return { firstApply: first, replayApply: replay };
    });

    assert.equal(firstApply.replayed, false);
    assert.equal(firstApply.appliedVersion, 4);
    assert.equal(firstApply.createdSubtaskCount, 1);
    assert.equal(firstApply.createdRequirementCount, 1);
    assert.equal(firstApply.hasProductBrief, true);
    assert.equal(replayApply.replayed, true);
    assert.equal(replayApply.createdSubtaskCount, 1);

    const subtaskCount = await TaskModel.count({
      where: { workspaceId: primaryWs.id, parentTaskId: createdSpec.featureTaskId },
    });
    assert.equal(subtaskCount, 1, 'idempotent replay must not create duplicate subtasks');

    const versions = await FeatureSpecVersionModel.findAll({
      where: { workspaceId: primaryWs.id, specId: createdSpec.id },
      order: [['version', 'ASC']],
    });
    assert.ok(versions.length >= 4);
    assert.ok(
      versions.every((v) => v.actorType === 'agent' && v.via === 'mcp'),
      'FeatureSpecVersionModel rows must record actorType=agent, via=mcp',
    );

    const specActivities = await TaskActivityModel.findAll({
      where: { workspaceId: primaryWs.id, taskId: createdSpec.featureTaskId },
    });
    for (const expectedAction of [
      'feature_spec.created',
      'feature_spec.question_answered',
      'feature_spec.updated',
      'feature_spec.applied',
    ]) {
      const hit = specActivities.find((a) => a.action === expectedAction);
      assert.ok(hit, `expected TaskActivityModel row for ${expectedAction}`);
      assert.equal(hit.metadataJson?.actorType, 'agent');
      assert.equal(hit.metadataJson?.via, 'mcp');
      assert.equal(hit.metadataJson?.clientId, clientId);
    }
  });

  test('Requirements & AC lifecycle (create, update, read parity, K6 bulk unlink/deprecate without delete, and audit metadata)', async () => {
    const manualFeature = await TaskModel.create({
      workspaceId: primaryWs.id,
      folderId: primaryFolder.id,
      title: 'P13a Manual Req Parity Feature',
      status: 'todo',
      priority: 'medium',
      reporterId: poUser.id,
    });

    const { reqA, updatedReqA, reqB } = await withMcpClient(poToken, async (client) => {
      const rA = parseToolJson<Requirement>(
        (await client.callTool({
          name: 'create_requirement',
          arguments: {
            workspaceId: primaryWs.id,
            code: 'REQ-P13A-01',
            title: 'Support instant ledger lock',
            description: 'Initial requirement description',
            url: 'https://docs.example.com/req-01',
          },
        })) as never,
      );
      const uA = parseToolJson<Requirement>(
        (await client.callTool({
          name: 'update_requirement',
          arguments: {
            workspaceId: primaryWs.id,
            requirementId: rA.id,
            title: 'Support optimistic ledger lock',
            status: 'active',
          },
        })) as never,
      );
      const rB = parseToolJson<Requirement>(
        (await client.callTool({
          name: 'create_requirement',
          arguments: {
            workspaceId: primaryWs.id,
            code: 'REQ-P13A-02',
            title: 'Secondary requirement for bulk unlink',
          },
        })) as never,
      );
      return { reqA: rA, updatedReqA: uA, reqB: rB };
    });

    // Link reqA & reqB to manualFeature so TaskActivityModel records AC changes and bulk_correct_task_requirements scopes strictly
    await TaskRequirementModel.bulkCreate([
      {
        workspaceId: primaryWs.id,
        taskId: manualFeature.id,
        requirementId: reqA.id,
        linkedBy: poUser.id,
      },
      {
        workspaceId: primaryWs.id,
        taskId: manualFeature.id,
        requirementId: reqB.id,
        linkedBy: poUser.id,
      },
    ]);

    const { ac1, updatedAc1 } = await withMcpClient(poToken, async (client) => {
      const c1 = parseToolJson<AcceptanceCriterion>(
        (await client.callTool({
          name: 'create_acceptance_criterion',
          arguments: {
            workspaceId: primaryWs.id,
            requirementId: reqA.id,
            text: 'Ledger lock prevents concurrent double spend.',
          },
        })) as never,
      );
      const uc1 = parseToolJson<AcceptanceCriterion>(
        (await client.callTool({
          name: 'update_acceptance_criterion',
          arguments: {
            workspaceId: primaryWs.id,
            requirementId: reqA.id,
            criterionId: c1.id,
            text: 'Optimistic lock returns 409 on stale version.',
            status: 'deprecated',
          },
        })) as never,
      );
      return { ac1: c1, updatedAc1: uc1 };
    });

    assert.equal(reqA.code, 'REQ-P13A-01');
    assert.equal(updatedReqA.title, 'Support optimistic ledger lock');
    assert.equal(ac1.code, 'AC-1');
    assert.equal(updatedAc1.status, 'deprecated');

    await TaskModel.create({
      workspaceId: primaryWs.id,
      parentTaskId: manualFeature.id,
      folderId: primaryFolder.id,
      deliveryArea: 'backend',
      title: 'P13a reader subtask',
      status: 'todo',
      priority: 'medium',
      reporterId: poUser.id,
      assigneeId: devBeUser.id,
    });

    // Read parity: list_requirements, get_requirement, list_acceptance_criteria vs REST
    const [mcpReqs, mcpReqDetail, mcpAcs, restReqs, restReqDetail, restAcs] = await Promise.all([
      withMcpClient(devBeToken, (client) =>
        client
          .callTool({ name: 'list_requirements', arguments: { workspaceId: primaryWs.id } })
          .then((r) => parseToolJson<McpListRequirementsResult>(r as never)),
      ),
      withMcpClient(devBeToken, (client) =>
        client
          .callTool({
            name: 'get_requirement',
            arguments: { workspaceId: primaryWs.id, requirementId: reqA.id },
          })
          .then((r) => parseToolJson<RequirementDetailResponse>(r as never)),
      ),
      withMcpClient(devBeToken, (client) =>
        client
          .callTool({
            name: 'list_acceptance_criteria',
            arguments: { workspaceId: primaryWs.id, requirementId: reqA.id },
          })
          .then((r) => parseToolJson<McpListAcceptanceCriteriaResult>(r as never)),
      ),
      apiGet<{ requirements: Requirement[] }>(
        devBeUser,
        `/workspaces/${primaryWs.id}/requirements`,
      ),
      apiGet<RequirementDetailResponse>(
        devBeUser,
        `/workspaces/${primaryWs.id}/requirements/${reqA.id}`,
      ),
      apiGet<{ acceptanceCriteria: AcceptanceCriterion[] }>(
        devBeUser,
        `/workspaces/${primaryWs.id}/requirements/${reqA.id}/acceptance-criteria`,
      ),
    ]);

    assert.deepEqual(mcpReqs.requirements, restReqs.requirements);
    assert.deepEqual(mcpReqDetail, restReqDetail);
    assert.deepEqual(mcpAcs.acceptanceCriteria, restAcs.acceptanceCriteria);

    await assert.rejects(
      () => listRequirementsMcp(supportUser.id, { workspaceId: primaryWs.id }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        getRequirementMcp(supportUser.id, { workspaceId: primaryWs.id, requirementId: reqA.id }),
      /FORBIDDEN:/,
    );
    await assert.rejects(
      () =>
        listAcceptanceCriteriaMcp(supportUser.id, {
          workspaceId: primaryWs.id,
          requirementId: reqA.id,
        }),
      /FORBIDDEN:/,
    );

    // K6: reject 'delete' before DB
    await assert.rejects(
      () =>
        bulkCorrectTaskRequirementsMcp(poUser.id, {
          workspaceId: primaryWs.id,
          taskId: manualFeature.id,
          requirementIds: [reqA.id],
          action: 'delete',
        }),
      /BAD_REQUEST:/,
    );

    const { deprecatedRes, unlinkedRes } = await withMcpClient(poToken, async (client) => {
      const dep = parseToolJson<McpBulkCorrectTaskRequirementsResult>(
        (await client.callTool({
          name: 'bulk_correct_task_requirements',
          arguments: {
            workspaceId: primaryWs.id,
            taskId: manualFeature.id,
            requirementIds: [reqA.id],
            action: 'deprecate',
          },
        })) as never,
      );
      const unl = parseToolJson<McpBulkCorrectTaskRequirementsResult>(
        (await client.callTool({
          name: 'bulk_correct_task_requirements',
          arguments: {
            workspaceId: primaryWs.id,
            taskId: manualFeature.id,
            requirementIds: [reqB.id],
            action: 'unlink',
          },
        })) as never,
      );
      return { deprecatedRes: dep, unlinkedRes: unl };
    });

    assert.equal(deprecatedRes.action, 'deprecate');
    assert.equal(deprecatedRes.affectedCount, 1);
    assert.equal(unlinkedRes.action, 'unlink');
    assert.equal(unlinkedRes.affectedCount, 1);

    const reqARow = await RequirementModel.findByPk(reqA.id);
    assert.equal(reqARow?.status, 'deprecated');
    const reqBRow = await RequirementModel.findByPk(reqB.id);
    assert.ok(reqBRow, 'unlink must NOT delete RequirementModel row (K6)');
    const remainingLinkB = await TaskRequirementModel.findOne({
      where: { workspaceId: primaryWs.id, taskId: manualFeature.id, requirementId: reqB.id },
    });
    assert.equal(remainingLinkB, null);

    const bulkActivities = await TaskActivityModel.findAll({
      where: { workspaceId: primaryWs.id, taskId: manualFeature.id },
    });
    for (const action of ['requirements_bulk_deprecated', 'requirements_bulk_unlinked']) {
      const hit = bulkActivities.find((a) => a.action === action);
      assert.ok(hit, `expected TaskActivityModel row for ${action}`);
      assert.equal(hit.metadataJson?.actorType, 'agent');
      assert.equal(hit.metadataJson?.via, 'mcp');
      assert.equal(hit.metadataJson?.clientId, clientId);
    }

    const acActivities = await TaskActivityModel.findAll({
      where: {
        workspaceId: primaryWs.id,
        action: { [Op.in]: ['acceptance_criterion_created', 'acceptance_criterion_updated'] },
      },
    });
    assert.ok(acActivities.length >= 2);
    assert.ok(
      acActivities.some(
        (a) =>
          a.metadataJson?.actorType === 'agent' &&
          a.metadataJson?.via === 'mcp' &&
          a.metadataJson?.clientId === clientId &&
          a.metadataJson?.requirementId === reqA.id,
      ),
    );
  });
});
