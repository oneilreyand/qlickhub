import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, randomBytes } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { McpPublishFeatureResult } from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { env } from '../../../config/env.js';
import {
  AcceptanceCriterionModel,
  AuthSessionModel,
  FeatureReadinessBaselineModel,
  FeatureSpecModel,
  FeatureSpecVersionModel,
  QaDocumentModel,
  QaDocumentVersionModel,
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
import { featureSpecService } from '../../featureSpecs/featureSpecService.js';
import { publishGroomedFeature } from '../mcpGroomingService.js';

const COOKIE_SECRET = 'p3-pg-integration-cookie-secret-0123456789abcdef';
const REDIRECT_REGISTERED = 'http://127.0.0.1/callback';
const REDIRECT_USED = 'http://127.0.0.1:54567/callback';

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

describe('MCP P3 publish_feature atomic publish, idempotency, rollback & audit PostgreSQL integration (AC-3.1–AC-3.4)', () => {
  let server: Server;
  let baseUrl: string;
  let resourceUrl: string;
  let issuerUrl: string;
  let plannerUser: UserModel;
  let devUser: UserModel;
  let devWsOwnerUser: UserModel;
  let primaryWs: WorkspaceModel;
  let devOnlyWs: WorkspaceModel;
  let archivedWs: WorkspaceModel;
  let childFolder: WorkFolderModel;
  let rootFolder: WorkFolderModel;
  let archivedFolder: WorkFolderModel;
  let clientId: string;
  let plannerToken: string;
  let devToken: string;
  const createdUids: string[] = [];
  const saved = { ...process.env };
  const password = 'P3-OAuth-Password!';

  async function issueAccessToken(email: string): Promise<string> {
    const jar = new Jar();
    const { verifier, challenge } = pkce();
    const query = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: REDIRECT_USED,
      scope: 'mcp',
      state: `p3-${randomBytes(6).toString('hex')}`,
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
      if (location.startsWith('http://127.0.0.1:54567/')) {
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
      { name: 'p3-integration-client', version: '1.0.0' },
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

  function validPublishArgs(
    overrides: {
      workspaceId?: string;
      folderId?: string | null;
      idempotencyKey?: string;
      title?: string;
    } = {},
  ) {
    return {
      workspaceId: overrides.workspaceId ?? primaryWs.id,
      folderId: overrides.folderId === undefined ? childFolder.id : overrides.folderId,
      idempotencyKey: overrides.idempotencyKey ?? 'pub-key-default',
      plan: {
        title: overrides.title ?? 'Checkout Satu Halaman MCP P3',
        idea: 'Sederhanakan checkout dalam satu layar.',
        problem: 'Pengguna berhenti di formulir alamat multi-halaman.',
        targetUsers: 'Pembeli aktif.',
        goal: 'Selesaikan checkout di satu halaman.',
        successMeasure: 'Konversi checkout naik 8%.',
        targetPlatform: 'web_mobile',
        priority: 'high',
        startDate: '2026-12-01',
        dueDate: '2026-12-20',
      },
      prd: {
        brief: {
          context: 'Ringkas proses checkout eksisting.',
          inScope: 'Alamat & pemilihan kurir',
          outScope: 'Integrasi dompet digital baru',
        },
        requirements: [
          {
            key: 'R1',
            title: 'Kalkulasi ongkir otomatis',
            description: 'Hitung tarif kurir ketika alamat tersimpan.',
            acceptanceCriteria: [
              { given: 'alamat lengkap', when: 'kurir dipilih', then: 'tarif tampil' },
              { given: 'berat berubah', when: 'keranjang disimpan', then: 'ongkir terbarui' },
            ],
          },
        ],
      },
      tasks: {
        subtasks: [
          {
            key: 'S1',
            title: 'API Tarif Ongkir',
            description: 'Sediakan endpoint hitung tarif backend.',
            deliveryArea: 'backend',
            priority: 'high',
            startDate: '2026-12-02',
            dueDate: '2026-12-08',
            requirementKeys: ['R1'],
            assignmentMode: 'assigned',
            assigneeId: devUser.id,
          },
          {
            key: 'S2',
            title: 'Verifikasi E2E Checkout',
            description: 'Uji skenario checkout dan variasi kurir.',
            deliveryArea: 'qa',
            priority: 'medium',
            startDate: '2026-12-09',
            dueDate: '2026-12-15',
            requirementKeys: ['R1'],
            assignmentMode: 'open',
          },
        ],
      },
    };
  }

  async function snapshotCounts(wsIds: string[]) {
    return {
      tasks: await TaskModel.count({ where: { workspaceId: wsIds }, paranoid: false }),
      specs: await FeatureSpecModel.count({ where: { workspaceId: wsIds } }),
      versions: await FeatureSpecVersionModel.count({ where: { workspaceId: wsIds } }),
      reqs: await RequirementModel.count({ where: { workspaceId: wsIds } }),
      criteria: await AcceptanceCriterionModel.count({ where: { workspaceId: wsIds } }),
      taskReqs: await TaskRequirementModel.count({ where: { workspaceId: wsIds } }),
      taskDocs: await TaskDocumentModel.count({ where: { workspaceId: wsIds } }),
      qaDocs: await QaDocumentModel.count({ where: { workspaceId: wsIds } }),
      baselines: await FeatureReadinessBaselineModel.count({ where: { workspaceId: wsIds } }),
      activities: await TaskActivityModel.count({ where: { workspaceId: wsIds } }),
    };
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
      email: `mcp_p3_planner_${stamp}@example.com`,
      passwordHash,
      name: 'MCP P3 Planner',
      role: 'owner',
    });
    devUser = await UserModel.create({
      email: `mcp_p3_dev_${stamp}@example.com`,
      passwordHash,
      name: 'MCP P3 Backend Dev',
      role: 'dev',
    });
    devWsOwnerUser = await UserModel.create({
      email: `mcp_p3_other_owner_${stamp}@example.com`,
      passwordHash,
      name: 'MCP P3 DevWs Owner',
      role: 'owner',
    });

    primaryWs = await WorkspaceModel.create({
      name: 'MCP P3 Primary Workspace',
      slug: `mcp-p3-primary-${stamp}`,
      ownerId: plannerUser.id,
    });
    devOnlyWs = await WorkspaceModel.create({
      name: 'MCP P3 Dev-Only Workspace',
      slug: `mcp-p3-devonly-${stamp}`,
      ownerId: devWsOwnerUser.id,
    });
    archivedWs = await WorkspaceModel.create({
      name: 'MCP P3 Archived Workspace',
      slug: `mcp-p3-archived-${stamp}`,
      ownerId: plannerUser.id,
      archivedAt: new Date(),
    });

    const members = await WorkspaceMemberModel.bulkCreate([
      { workspaceId: primaryWs.id, userId: plannerUser.id, role: 'po' },
      { workspaceId: primaryWs.id, userId: devUser.id, role: 'dev' },
      { workspaceId: devOnlyWs.id, userId: devWsOwnerUser.id, role: 'owner' },
      { workspaceId: devOnlyWs.id, userId: plannerUser.id, role: 'dev' },
      { workspaceId: archivedWs.id, userId: plannerUser.id, role: 'owner' },
    ]);
    await WorkspaceMemberSpecialtyModel.create({
      workspaceId: primaryWs.id,
      workspaceMemberId: members[1]!.id,
      specialty: 'backend',
      createdBy: plannerUser.id,
    });

    rootFolder = await WorkFolderModel.create({
      workspaceId: primaryWs.id,
      name: 'P3 Release Stream',
      position: 0,
      createdBy: plannerUser.id,
    });
    childFolder = await WorkFolderModel.create({
      workspaceId: primaryWs.id,
      parentFolderId: rootFolder.id,
      name: 'Checkout Epics',
      position: 0,
      createdBy: plannerUser.id,
    });
    archivedFolder = await WorkFolderModel.create({
      workspaceId: primaryWs.id,
      name: 'Archived P3 Folder',
      position: 1,
      createdBy: plannerUser.id,
      archivedAt: new Date(),
    });

    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const signingJwk = JSON.stringify({
      ...privateKey.export({ format: 'jwk' }),
      kid: 'p3-test-es256',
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
        client_name: 'P3 Integration Client',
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
    const userIds = [plannerUser?.id, devUser?.id, devWsOwnerUser?.id].filter(Boolean);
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
    const wsIds = [primaryWs?.id, devOnlyWs?.id, archivedWs?.id].filter(Boolean);
    if (wsIds.length > 0) {
      await TaskActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await FeatureReadinessBaselineModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskRequirementModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskDocumentModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await AcceptanceCriterionModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await RequirementModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await QaDocumentVersionModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await QaDocumentModel.destroy({ where: { workspaceId: wsIds }, force: true });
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
      await WorkspaceMemberSpecialtyModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkspaceMemberModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkspaceModel.destroy({ where: { id: wsIds }, force: true });
    }
    if (userIds.length > 0) {
      await AuthSessionModel.destroy({ where: { userId: userIds } });
      await UserModel.destroy({ where: { id: userIds }, force: true });
    }
    await sequelize.close();
  });

  test('publish_feature writes full Feature/Spec/Brief/Requirements/AC/Subtasks atomically, records agent+mcp audit, and advertises readOnlyHint: false (AC-3.1, AC-3.4)', async () => {
    await withMcpClient(plannerToken, async (client) => {
      const listed = await client.listTools();
      const publishMeta = listed.tools.find((t) => t.name === 'publish_feature');
      assert.ok(publishMeta, 'publish_feature must appear in Planner tools/list');
      assert.equal(publishMeta.annotations?.readOnlyHint, false);
      assert.equal(publishMeta.annotations?.destructiveHint, false);
      assert.equal(publishMeta.annotations?.idempotentHint, true);

      const args = validPublishArgs({ idempotencyKey: 'pub-ac31-1' });
      const res = parseToolJson<McpPublishFeatureResult>(
        (await client.callTool({ name: 'publish_feature', arguments: args })) as never,
      );

      assert.equal(res.replayed, false);
      assert.equal(res.idempotencyKey, 'pub-ac31-1');
      assert.equal(res.appliedVersion, 1);
      assert.equal(res.createdRequirementCount, 1);
      assert.equal(res.createdSubtaskCount, 2);
      assert.equal(res.hasProductBrief, true);
      assert.equal(res.featurePath, `/work/features/${res.task.id}`);
      assert.equal(res.featureUrl, new URL(`/work/features/${res.task.id}`, env.APP_URL).href);
      assert.equal(res.featureSpec.status, 'applied');

      // Read-back via canonical service & PostgreSQL tables.
      const fetchedSpec = await featureSpecService.getById(
        primaryWs.id,
        res.featureSpec.id,
        plannerUser.id,
      );
      assert.equal(fetchedSpec.status, 'applied');
      assert.equal(fetchedSpec.recentVersions[0]?.actorType, 'agent');
      assert.equal(fetchedSpec.recentVersions[0]?.actorId, plannerUser.id);
      assert.equal(fetchedSpec.recentVersions[0]?.via, 'mcp');

      const root = await TaskModel.findByPk(res.task.id);
      assert.ok(root);
      assert.equal(root.folderId, childFolder.id);
      assert.equal(root.reporterId, plannerUser.id);

      const subtasks = await TaskModel.findAll({
        where: { workspaceId: primaryWs.id, parentTaskId: root.id },
        order: [['title', 'ASC']],
      });
      assert.equal(subtasks.length, 2);
      assert.ok(subtasks.every((s) => s.folderId === childFolder.id));
      assert.equal(subtasks[0]?.assigneeId, devUser.id);
      assert.equal(subtasks[1]?.assignmentMode, 'open');

      const reqs = await RequirementModel.findAll({ where: { workspaceId: primaryWs.id } });
      assert.equal(reqs.length, 1);
      const criteria = await AcceptanceCriterionModel.findAll({
        where: { workspaceId: primaryWs.id, requirementId: reqs[0]!.id },
      });
      assert.equal(criteria.length, 2);

      const briefLinks = await TaskDocumentModel.findAll({
        where: { workspaceId: primaryWs.id, taskId: root.id, linkType: 'primary_prd' },
      });
      assert.equal(briefLinks.length, 1);

      const briefDoc = await QaDocumentModel.findByPk(briefLinks[0]!.documentId);
      assert.ok(briefDoc);
      assert.equal(briefDoc.docType, 'product_brief');
      assert.equal(briefDoc.status, 'draft');
      const briefVersion = await QaDocumentVersionModel.findOne({
        where: { workspaceId: primaryWs.id, documentId: briefDoc.id, version: 1 },
      });
      assert.ok(briefVersion);
      assert.equal(briefVersion.inScope.length, 1);
      assert.equal(briefVersion.outScope.length, 1);

      const baselines = await FeatureReadinessBaselineModel.count({
        where: { workspaceId: primaryWs.id, featureTaskId: root.id },
      });
      assert.equal(
        baselines,
        0,
        'draft Product Brief does not auto-establish baseline until approved',
      );

      const appliedActivities = await TaskActivityModel.findAll({
        where: { workspaceId: primaryWs.id, taskId: root.id, action: 'feature_spec.applied' },
      });
      assert.equal(appliedActivities.length, 1);
      const meta = appliedActivities[0]!.metadataJson as Record<string, unknown>;
      assert.equal(meta.actorType, 'agent');
      assert.equal(meta.via, 'mcp');
      assert.equal(meta.clientId, clientId);
      assert.ok(!JSON.stringify(meta).includes(plannerToken), 'audit log must stay secret-free');
    });
  });

  test('sequential replay, concurrent Promise.all deduplication, and conflicting payload reuse follow AC-3.2', async () => {
    await withMcpClient(plannerToken, async (client) => {
      // 1. Sequential replay of pub-ac31-1 returns identical receipt without extra rows.
      const beforeReplay = await snapshotCounts([primaryWs.id]);
      const replayArgs = validPublishArgs({ idempotencyKey: 'pub-ac31-1' });
      const replayed = parseToolJson<McpPublishFeatureResult>(
        (await client.callTool({ name: 'publish_feature', arguments: replayArgs })) as never,
      );
      assert.equal(replayed.replayed, true);
      assert.equal(replayed.createdRequirementCount, 1);
      assert.equal(replayed.createdSubtaskCount, 2);
      assert.deepEqual(await snapshotCounts([primaryWs.id]), beforeReplay);

      // 2. Conflicting payload reusing pub-ac31-1 returns CONFLICT with zero writes.
      const conflictCall = (await client.callTool({
        name: 'publish_feature',
        arguments: validPublishArgs({
          idempotencyKey: 'pub-ac31-1',
          title: 'Mutated Title For Same Key',
        }),
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(conflictCall.isError, true);
      assert.match(conflictCall.content[0]?.text ?? '', /^CONFLICT:/);
      assert.deepEqual(await snapshotCounts([primaryWs.id]), beforeReplay);

      // 3. Concurrent retries with one fresh key collapse onto a single created Feature/Spec.
      const concurrentResults = await Promise.all([
        publishGroomedFeature(
          plannerUser.id,
          validPublishArgs({ idempotencyKey: 'pub-ac32-concurrent', title: 'Concurrent Feature' }),
          { clientId },
        ),
        publishGroomedFeature(
          plannerUser.id,
          validPublishArgs({ idempotencyKey: 'pub-ac32-concurrent', title: 'Concurrent Feature' }),
          { clientId },
        ),
        publishGroomedFeature(
          plannerUser.id,
          validPublishArgs({ idempotencyKey: 'pub-ac32-concurrent', title: 'Concurrent Feature' }),
          { clientId },
        ),
      ]);
      const taskIds = new Set(concurrentResults.map((r) => r.task.id));
      const specIds = new Set(concurrentResults.map((r) => r.featureSpec.id));
      assert.equal(taskIds.size, 1);
      assert.equal(specIds.size, 1);
      assert.equal(concurrentResults.filter((r) => !r.replayed).length, 1);
      assert.equal(concurrentResults.filter((r) => r.replayed).length, 2);
    });
  });

  test('mid-transaction failure, injected abort, archived targets, and Dev/K4 denials leave zero partial records (AC-3.3, AC-1.2)', async () => {
    const wsIds = [primaryWs.id, devOnlyWs.id, archivedWs.id];
    const countsBefore = await snapshotCounts(wsIds);

    await withMcpClient(plannerToken, async (client) => {
      // 1. Subtask deliveryArea mismatch ('frontend' assigned to 'backend' devUser) fails mid-transaction.
      const badArgs = validPublishArgs({ idempotencyKey: 'pub-ac33-mismatch' });
      badArgs.tasks.subtasks[0]!.deliveryArea = 'frontend';
      const mismatchCall = (await client.callTool({
        name: 'publish_feature',
        arguments: badArgs,
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(mismatchCall.isError, true);
      assert.match(mismatchCall.content[0]?.text ?? '', /^BAD_REQUEST:/);

      // 2. Archived Workspace and archived Folder are refused cleanly.
      const archivedWsCall = (await client.callTool({
        name: 'publish_feature',
        arguments: validPublishArgs({
          workspaceId: archivedWs.id,
          folderId: null,
          idempotencyKey: 'pub-ac33-archived-ws',
        }),
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(archivedWsCall.isError, true);
      assert.match(archivedWsCall.content[0]?.text ?? '', /^CONFLICT:/);

      const archivedFolderCall = (await client.callTool({
        name: 'publish_feature',
        arguments: validPublishArgs({
          folderId: archivedFolder.id,
          idempotencyKey: 'pub-ac33-archived-folder',
        }),
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(archivedFolderCall.isError, true);
      assert.match(archivedFolderCall.content[0]?.text ?? '', /^BAD_REQUEST:/);

      // 3. Hybrid PO/Dev attempting publish against Dev-only Workspace returns FORBIDDEN.
      const devWsCall = (await client.callTool({
        name: 'publish_feature',
        arguments: validPublishArgs({
          workspaceId: devOnlyWs.id,
          folderId: null,
          idempotencyKey: 'pub-ac33-dev-ws',
        }),
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(devWsCall.isError, true);
      assert.match(devWsCall.content[0]?.text ?? '', /^FORBIDDEN:/);
    });

    // 4. Injected pre-commit transaction failure rolls back all domain tables completely.
    await assert.rejects(
      () =>
        publishGroomedFeature(
          plannerUser.id,
          validPublishArgs({ idempotencyKey: 'pub-ac33-injected' }),
          {
            clientId,
            beforeCommit: () => {
              throw new Error('INTERNAL: Injected failure before commit');
            },
          },
        ),
      /Injected failure before commit/,
    );

    // 5. Pure Dev cannot see or call publish_feature (K4).
    await withMcpClient(devToken, async (client) => {
      const names = (await client.listTools()).tools.map((t) => t.name);
      assert.ok(!names.includes('publish_feature'));
      await assert.rejects(
        () =>
          client.callTool({
            name: 'publish_feature',
            arguments: validPublishArgs({ idempotencyKey: 'pub-ac33-dev' }),
          }),
        { code: -32602 },
      );
    });

    assert.deepEqual(
      await snapshotCounts(wsIds),
      countsBefore,
      'failed or denied publish calls must persist zero partial rows',
    );
  });
});
