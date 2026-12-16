import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, randomBytes } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { FeatureSpec, McpGroomedFeaturePreviewResult } from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { env } from '../../../config/env.js';
import {
  AuthSessionModel,
  FeatureSpecModel,
  FeatureSpecVersionModel,
  TaskActivityModel,
  TaskDocumentModel,
  TaskModel,
  TaskRequirementModel,
  UserModel,
  WorkFolderModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { sequelize } from '../../../db/sequelize.js';
import { featureSpecService } from '../../featureSpecs/featureSpecService.js';

const COOKIE_SECRET = 'p2-pg-integration-cookie-secret-0123456789abcdef';
const REDIRECT_REGISTERED = 'http://127.0.0.1/callback';
const REDIRECT_USED = 'http://127.0.0.1:53456/callback';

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

describe('MCP P2 Planner folder/spec read & grooming preview PostgreSQL integration (AC-2.1, AUTH-011, TEST-001)', () => {
  let server: Server;
  let baseUrl: string;
  let resourceUrl: string;
  let issuerUrl: string;
  let plannerUser: UserModel;
  let devUser: UserModel;
  let outsiderUser: UserModel;
  let primaryWs: WorkspaceModel;
  let privateWs: WorkspaceModel;
  let devOnlyWs: WorkspaceModel;
  let archivedWs: WorkspaceModel;
  let rootFolder: WorkFolderModel;
  let childFolder: WorkFolderModel;
  let archivedFolder: WorkFolderModel;
  let privateFolder: WorkFolderModel;
  let specInPrimary: FeatureSpec;
  let clientId: string;
  let plannerToken: string;
  let devToken: string;
  const createdUids: string[] = [];
  const saved = { ...process.env };
  const password = 'P2-OAuth-Password!';

  async function issueAccessToken(email: string): Promise<string> {
    const jar = new Jar();
    const { verifier, challenge } = pkce();
    const query = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: REDIRECT_USED,
      scope: 'mcp',
      state: `p2-${randomBytes(6).toString('hex')}`,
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

    let res = await go(`/oauth/auth?${query}`);
    let callbackUrl: URL | undefined;
    for (let hop = 0; hop < 10; hop += 1) {
      const location = res.headers.get('location');
      assert.ok(location, `hop ${hop}: expected redirect, got ${res.status}`);
      if (location.startsWith('http://127.0.0.1:53456/')) {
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
            body: new URLSearchParams({ _csrf: csrf, email, password }),
          });
        }
        continue;
      }
      res = await go(location);
    }
    assert.ok(callbackUrl, 'OAuth flow did not reach callback');

    const tokenRes = await fetch(`${baseUrl}/oauth/token`, {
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
    const body = (await tokenRes.json()) as { access_token: string };
    assert.ok(body.access_token);
    return body.access_token;
  }

  async function withMcpClient<T>(
    accessToken: string,
    fn: (client: Client) => Promise<T>,
  ): Promise<T> {
    const client = new Client(
      { name: 'p2-integration-client', version: '1.0.0' },
      { versionNegotiation: { mode: 'legacy' } },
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

    const stamp = Date.now();
    const passwordHash = await bcrypt.hash(password, 4);
    plannerUser = await UserModel.create({
      email: `mcp_p2_planner_${stamp}@example.com`,
      passwordHash,
      name: 'MCP P2 Planner',
      role: 'owner',
    });
    devUser = await UserModel.create({
      email: `mcp_p2_dev_${stamp}@example.com`,
      passwordHash,
      name: 'MCP P2 Dev',
      role: 'dev',
    });
    outsiderUser = await UserModel.create({
      email: `mcp_p2_outsider_${stamp}@example.com`,
      passwordHash,
      name: 'MCP P2 Outsider',
      role: 'owner',
    });

    primaryWs = await WorkspaceModel.create({
      name: 'MCP P2 Primary Workspace',
      slug: `mcp-p2-primary-${stamp}`,
      ownerId: plannerUser.id,
    });
    privateWs = await WorkspaceModel.create({
      name: 'MCP P2 Private Third Workspace',
      slug: `mcp-p2-private-${stamp}`,
      ownerId: outsiderUser.id,
    });
    devOnlyWs = await WorkspaceModel.create({
      name: 'MCP P2 Hybrid Dev-Only Workspace',
      slug: `mcp-p2-devonly-${stamp}`,
      ownerId: outsiderUser.id,
    });
    archivedWs = await WorkspaceModel.create({
      name: 'MCP P2 Archived Workspace',
      slug: `mcp-p2-archived-${stamp}`,
      ownerId: plannerUser.id,
      archivedAt: new Date(),
    });

    await WorkspaceMemberModel.bulkCreate([
      { workspaceId: primaryWs.id, userId: plannerUser.id, role: 'po' },
      { workspaceId: primaryWs.id, userId: devUser.id, role: 'dev' },
      { workspaceId: privateWs.id, userId: outsiderUser.id, role: 'owner' },
      { workspaceId: privateWs.id, userId: devUser.id, role: 'dev' },
      { workspaceId: devOnlyWs.id, userId: outsiderUser.id, role: 'owner' },
      { workspaceId: devOnlyWs.id, userId: plannerUser.id, role: 'dev' },
      { workspaceId: archivedWs.id, userId: plannerUser.id, role: 'owner' },
    ]);

    rootFolder = await WorkFolderModel.create({
      workspaceId: primaryWs.id,
      name: 'Q4 Core Initiative',
      position: 0,
      createdBy: plannerUser.id,
    });
    childFolder = await WorkFolderModel.create({
      workspaceId: primaryWs.id,
      parentFolderId: rootFolder.id,
      name: 'Checkout Stream',
      position: 0,
      createdBy: plannerUser.id,
    });
    archivedFolder = await WorkFolderModel.create({
      workspaceId: primaryWs.id,
      name: 'Archived Folder',
      position: 1,
      createdBy: plannerUser.id,
      archivedAt: new Date(),
    });
    privateFolder = await WorkFolderModel.create({
      workspaceId: privateWs.id,
      name: 'Secret Third Folder',
      position: 0,
      createdBy: outsiderUser.id,
    });

    // Seed Feature Spec with 6 versions to verify bounded recentVersions (max 5).
    specInPrimary = await featureSpecService.create(plannerUser.id, {
      workspaceId: primaryWs.id,
      folderId: childFolder.id,
      title: 'Existing Grooming Feature',
      idea: 'Initial feature spec context',
    });
    let currentVersion = specInPrimary.version;
    for (let i = 1; i <= 5; i += 1) {
      specInPrimary = await featureSpecService.saveSection(plannerUser.id, {
        workspaceId: primaryWs.id,
        specId: specInPrimary.id,
        section: 'plan',
        version: currentVersion,
        content: { ...specInPrimary.plan, problem: `Revision ${i}` },
        complete: false,
      });
      currentVersion = specInPrimary.version;
    }

    // Seed overlapping active subtasks for devUser in primaryWs AND privateWs (AUTH-011).
    const primaryParent = await TaskModel.create({
      workspaceId: primaryWs.id,
      folderId: childFolder.id,
      title: 'Primary Parent Feature',
      reporterId: plannerUser.id,
      status: 'in_progress',
      startDate: '2026-12-01',
      dueDate: '2026-12-20',
    });
    await TaskModel.create({
      workspaceId: primaryWs.id,
      parentTaskId: primaryParent.id,
      folderId: childFolder.id,
      title: 'Primary Overlapping API Subtask',
      reporterId: plannerUser.id,
      assigneeId: devUser.id,
      assignmentMode: 'assigned',
      deliveryArea: 'backend',
      status: 'in_progress',
      startDate: '2026-12-03',
      dueDate: '2026-12-08',
    });

    const privateParent = await TaskModel.create({
      workspaceId: privateWs.id,
      folderId: privateFolder.id,
      title: 'Top Secret Private Feature',
      reporterId: outsiderUser.id,
      status: 'in_progress',
      startDate: '2026-12-01',
      dueDate: '2026-12-20',
    });
    await TaskModel.create({
      workspaceId: privateWs.id,
      parentTaskId: privateParent.id,
      folderId: privateFolder.id,
      title: 'Top Secret Cross-Workspace Task',
      reporterId: outsiderUser.id,
      assigneeId: devUser.id,
      assignmentMode: 'assigned',
      deliveryArea: 'backend',
      status: 'todo',
      startDate: '2026-12-05',
      dueDate: '2026-12-10',
    });

    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const signingJwk = JSON.stringify({
      ...privateKey.export({ format: 'jwk' }),
      kid: 'p2-test-es256',
    });

    const tmpSrv = express().listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => tmpSrv.once('listening', resolve));
    const port = (tmpSrv.address() as AddressInfo).port;
    await new Promise<void>((resolve) => tmpSrv.close(() => resolve()));

    baseUrl = `http://localhost:${port}`;
    resourceUrl = `${baseUrl}/mcp`;
    issuerUrl = `${baseUrl}/oauth`;

    process.env.MCP_OAUTH_ENABLED = 'true';
    process.env.MCP_OAUTH_RESOURCE_URL = resourceUrl;
    process.env.MCP_OAUTH_ISSUER_URL = issuerUrl;
    process.env.MCP_OAUTH_COOKIE_SECRET = COOKIE_SECRET;
    process.env.MCP_OAUTH_SIGNING_JWK = signingJwk;
    process.env.MCP_OAUTH_STORE = 'postgres';

    server = createApp().listen(port, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));

    const regRes = await fetch(`${baseUrl}/oauth/reg`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_name: 'P2 Integration Client',
        redirect_uris: [REDIRECT_REGISTERED],
        token_endpoint_auth_method: 'none',
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
      }),
    });
    assert.equal(regRes.status, 201);
    clientId = ((await regRes.json()) as { client_id: string }).client_id;

    plannerToken = await issueAccessToken(plannerUser.email);
    devToken = await issueAccessToken(devUser.email);
  });

  after(async () => {
    process.env = saved;
    if (server?.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    const userIds = [plannerUser?.id, devUser?.id, outsiderUser?.id].filter(Boolean);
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
        {
          bind: [clientId ?? '', userIds, createdUids],
          logging: false,
        },
      );
    }
    const wsIds = [primaryWs?.id, privateWs?.id, devOnlyWs?.id, archivedWs?.id].filter(Boolean);
    if (wsIds.length > 0) {
      await TaskActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await FeatureSpecVersionModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await FeatureSpecModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskModel.destroy({
        where: { workspaceId: wsIds, parentTaskId: { [Op.ne]: null } },
        force: true,
      });
      await TaskModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkFolderModel.destroy({
        where: { workspaceId: wsIds, parentFolderId: { [Op.ne]: null } },
        force: true,
      });
      await WorkFolderModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkspaceMemberModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkspaceModel.destroy({ where: { id: wsIds }, force: true });
    }
    if (userIds.length > 0) {
      await AuthSessionModel.destroy({ where: { userId: userIds } });
      await UserModel.destroy({ where: { id: userIds }, force: true });
    }
    await sequelize.close();
  });

  test('list_feature_folders returns active L1/L2 folders, excludes archived/foreign folders, and blocks Dev/nonmember', async () => {
    await withMcpClient(plannerToken, async (client) => {
      const result = parseToolJson<{
        workspaceId: string;
        folders: Array<{
          id: string;
          name: string;
          children?: Array<{ id: string; name: string }>;
        }>;
      }>(
        (await client.callTool({
          name: 'list_feature_folders',
          arguments: { workspaceId: primaryWs.id },
        })) as never,
      );
      assert.equal(result.workspaceId, primaryWs.id);
      assert.equal(result.folders.length, 1);
      assert.equal(result.folders[0]?.id, rootFolder.id);
      assert.equal(result.folders[0]?.children?.[0]?.id, childFolder.id);
      const serialized = JSON.stringify(result);
      assert.ok(!serialized.includes(archivedFolder.id));
      assert.ok(!serialized.includes(privateFolder.id));

      const nonMemberCall = (await client.callTool({
        name: 'list_feature_folders',
        arguments: { workspaceId: privateWs.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(nonMemberCall.isError, true);
      assert.match(nonMemberCall.content[0]?.text ?? '', /^FORBIDDEN:/);

      const devRoleWsCall = (await client.callTool({
        name: 'list_feature_folders',
        arguments: { workspaceId: devOnlyWs.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(devRoleWsCall.isError, true);
      assert.match(devRoleWsCall.content[0]?.text ?? '', /^FORBIDDEN:/);
    });

    await withMcpClient(devToken, async (client) => {
      const listed = (await client.listTools()).tools.map((t) => t.name);
      assert.ok(!listed.includes('list_feature_folders'));

      await assert.rejects(
        () =>
          client.callTool({
            name: 'list_feature_folders',
            arguments: { workspaceId: primaryWs.id },
          }),
        { code: -32602 },
      );
    });
  });

  test('get_feature_spec returns bounded spec versions (max 5), rejects cross-workspace IDs, and blocks Dev', async () => {
    await withMcpClient(plannerToken, async (client) => {
      const spec = parseToolJson<FeatureSpec>(
        (await client.callTool({
          name: 'get_feature_spec',
          arguments: { workspaceId: primaryWs.id, specId: specInPrimary.id },
        })) as never,
      );
      assert.equal(spec.id, specInPrimary.id);
      assert.equal(spec.workspaceId, primaryWs.id);
      assert.equal(spec.recentVersions.length, 5);
      assert.equal(spec.plan.problem, 'Revision 5');
      assert.equal(spec.completeness.plan.complete, false);

      const wrongWsSpec = (await client.callTool({
        name: 'get_feature_spec',
        arguments: { workspaceId: archivedWs.id, specId: specInPrimary.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(wrongWsSpec.isError, true);
      assert.match(wrongWsSpec.content[0]?.text ?? '', /^NOT_FOUND:/);

      const devRoleSpec = (await client.callTool({
        name: 'get_feature_spec',
        arguments: { workspaceId: devOnlyWs.id, specId: specInPrimary.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(devRoleSpec.isError, true);
      assert.match(devRoleSpec.content[0]?.text ?? '', /^FORBIDDEN:/);
    });

    await withMcpClient(devToken, async (client) => {
      await assert.rejects(
        () =>
          client.callTool({
            name: 'get_feature_spec',
            arguments: { workspaceId: primaryWs.id, specId: specInPrimary.id },
          }),
        { code: -32602 },
      );
    });
  });

  test('preview_groomed_feature evaluates missing fields, validates folder/archived/assignees, redacts AUTH-011 conflicts, and creates zero domain rows', async () => {
    const targetWorkspaces = [primaryWs.id, privateWs.id, devOnlyWs.id, archivedWs.id];
    const countsBefore = {
      tasks: await TaskModel.count({ where: { workspaceId: targetWorkspaces }, paranoid: false }),
      specs: await FeatureSpecModel.count({ where: { workspaceId: targetWorkspaces } }),
      docs: await TaskDocumentModel.count({ where: { workspaceId: targetWorkspaces } }),
      reqs: await TaskRequirementModel.count({ where: { workspaceId: targetWorkspaces } }),
      activities: await TaskActivityModel.count({ where: { workspaceId: targetWorkspaces } }),
    };

    await withMcpClient(plannerToken, async (client) => {
      // 1. Incomplete draft returns exact missingFields without writing domain rows.
      const incomplete = parseToolJson<McpGroomedFeaturePreviewResult>(
        (await client.callTool({
          name: 'preview_groomed_feature',
          arguments: {
            workspaceId: primaryWs.id,
            plan: { title: 'Partial Grooming' },
          },
        })) as never,
      );
      assert.equal(incomplete.readOnly, true);
      assert.equal(incomplete.valid, false);
      assert.equal(incomplete.readyToPublish, false);
      assert.ok(incomplete.missingFields.includes('plan.problem'));
      assert.ok(incomplete.missingFields.includes('prd.requirements'));
      assert.ok(incomplete.missingFields.includes('tasks.subtasks'));

      // 2. Complete valid draft targeting childFolder + assigned devUser with local & redacted conflicts.
      const complete = parseToolJson<McpGroomedFeaturePreviewResult>(
        (await client.callTool({
          name: 'preview_groomed_feature',
          arguments: {
            workspaceId: primaryWs.id,
            folderId: childFolder.id,
            plan: {
              title: 'Groomed Checkout Feature',
              idea: 'Faster checkout flow',
              problem: 'Multi-step checkout drops mobile conversions.',
              targetUsers: 'Mobile & web buyers.',
              goal: 'Single-page checkout.',
              successMeasure: 'Raise conversion to 60%.',
              targetPlatform: 'web_mobile',
              priority: 'high',
              startDate: '2026-12-01',
              dueDate: '2026-12-15',
            },
            prd: {
              brief: { inScope: 'Single page form', outScope: 'Crypto rails' },
              requirements: [
                {
                  key: 'R1',
                  title: 'Shipping selection',
                  description: 'Compute shipping dynamically.',
                  acceptanceCriteria: [
                    { given: 'address is set', when: 'courier chosen', then: 'rate shown' },
                  ],
                },
              ],
            },
            tasks: {
              subtasks: [
                {
                  key: 'S1',
                  title: 'Shipping API',
                  description: 'Implement rate calculation endpoint.',
                  deliveryArea: 'backend',
                  priority: 'high',
                  startDate: '2026-12-02',
                  dueDate: '2026-12-07',
                  requirementKeys: ['R1'],
                  assignmentMode: 'assigned',
                  assigneeId: devUser.id,
                },
                {
                  key: 'S2',
                  title: 'Mobile QA Check',
                  description: 'Verify responsive checkout flows.',
                  deliveryArea: 'qa',
                  priority: 'medium',
                  startDate: '2026-12-08',
                  dueDate: '2026-12-12',
                  requirementKeys: ['R1'],
                  assignmentMode: 'open',
                },
              ],
            },
          },
        })) as never,
      );
      assert.equal(complete.readOnly, true);
      assert.equal(complete.valid, true);
      assert.equal(complete.readyToPublish, true);
      assert.deepEqual(complete.missingFields, []);
      assert.deepEqual(complete.validationErrors, []);
      assert.deepEqual(complete.summary.folder, {
        id: childFolder.id,
        name: 'Checkout Stream',
        valid: true,
        archived: false,
      });
      assert.equal(complete.summary.assignedSubtaskCount, 1);
      assert.equal(complete.summary.openSubtaskCount, 1);
      assert.equal(complete.assignmentConflicts.length, 1);

      const preview = complete.assignmentConflicts[0]!.preview;
      assert.equal(preview.hasConflict, true);
      assert.equal(preview.conflictCount, 2);
      const localConflict = preview.conflicts.find((c) => c.isCurrentWorkspace);
      const redactedConflict = preview.conflicts.find((c) => c.isRedacted);
      assert.equal(localConflict?.title, 'Primary Overlapping API Subtask');
      assert.equal(redactedConflict?.startDate, '2026-12-05');
      assert.equal(redactedConflict?.dueDate, '2026-12-10');
      assert.equal(redactedConflict?.title, undefined);
      assert.equal(redactedConflict?.workspaceId, undefined);
      const serialized = JSON.stringify(complete);
      assert.ok(!serialized.includes('Top Secret Cross-Workspace Task'));
      assert.ok(!serialized.includes(privateWs.id));

      // 3. Invalid foreign folder + nonmember assignee + archived Workspace flagged without write/leak.
      const invalidTarget = parseToolJson<McpGroomedFeaturePreviewResult>(
        (await client.callTool({
          name: 'preview_groomed_feature',
          arguments: {
            workspaceId: archivedWs.id,
            folderId: privateFolder.id,
            tasks: {
              subtasks: [
                {
                  key: 'S1',
                  title: 'Test',
                  deliveryArea: 'backend',
                  priority: 'low',
                  startDate: '2026-12-02',
                  dueDate: '2026-12-04',
                  requirementKeys: ['R1'],
                  assignmentMode: 'assigned',
                  assigneeId: outsiderUser.id,
                },
              ],
            },
          },
        })) as never,
      );
      assert.equal(invalidTarget.readyToPublish, false);
      const errorPaths = invalidTarget.validationErrors.map((e) => e.path);
      assert.ok(errorPaths.includes('workspaceId'));
      assert.ok(errorPaths.includes('folderId'));
      assert.ok(errorPaths.includes('tasks.subtasks[0].assigneeId'));
      assert.ok(!JSON.stringify(invalidTarget).includes(privateFolder.name));

      const devRolePreview = (await client.callTool({
        name: 'preview_groomed_feature',
        arguments: { workspaceId: devOnlyWs.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(devRolePreview.isError, true);
      assert.match(devRolePreview.content[0]?.text ?? '', /^FORBIDDEN:/);
    });

    await withMcpClient(devToken, async (client) => {
      await assert.rejects(
        () =>
          client.callTool({
            name: 'preview_groomed_feature',
            arguments: { workspaceId: primaryWs.id },
          }),
        { code: -32602 },
      );
    });

    const countsAfter = {
      tasks: await TaskModel.count({ where: { workspaceId: targetWorkspaces }, paranoid: false }),
      specs: await FeatureSpecModel.count({ where: { workspaceId: targetWorkspaces } }),
      docs: await TaskDocumentModel.count({ where: { workspaceId: targetWorkspaces } }),
      reqs: await TaskRequirementModel.count({ where: { workspaceId: targetWorkspaces } }),
      activities: await TaskActivityModel.count({ where: { workspaceId: targetWorkspaces } }),
    };
    assert.deepEqual(countsAfter, countsBefore, 'P2 preview must create zero domain records');
  });
});
