import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, randomBytes } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type {
  AssignmentConflictPreviewResponse,
  McpCheckAssignmentConflictResult,
  McpFindAvailableAssigneesResult,
  McpPublishFeatureResult,
} from '@qlick/contracts';
import { createApp } from '../../../app.js';
import {
  AcceptanceCriterionModel,
  AuthSessionModel,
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
  WorkspaceMemberModel,
  WorkspaceMemberSpecialtyModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { sequelize } from '../../../db/sequelize.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';

const COOKIE_SECRET = 'p6-pg-integration-cookie-secret-0123456789abcdef';
const REDIRECT_REGISTERED = 'http://127.0.0.1/callback';
const REDIRECT_USED = 'http://127.0.0.1:54678/callback';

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

describe('MCP P6 find_available_assignees & check_assignment_conflict PostgreSQL integration (AC-5.1, AC-5.2, AUTH-011, K9=a)', () => {
  let server: Server;
  let baseUrl: string;
  let apiBaseUrl: string;
  let resourceUrl: string;
  let issuerUrl: string;

  let plannerUser: UserModel;
  let devWsOwnerUser: UserModel;
  let backendDevUser: UserModel;
  let fullstackDevUser: UserModel;
  let frontendDevUser: UserModel;
  let unclassifiedDevUser: UserModel;
  let qaUser: UserModel;
  let supportUser: UserModel;
  let outsiderUser: UserModel;
  let expiredDevUser: UserModel;

  let primaryWs: WorkspaceModel;
  let privateWs: WorkspaceModel;
  let devOnlyWs: WorkspaceModel;

  let primaryRootTask: TaskModel;
  let privateRootTask: TaskModel;
  let backendLocalConflict: TaskModel;
  let backendLocalUnscheduled: TaskModel;
  let backendPrivateConflict: TaskModel;
  let backendPrivateUnscheduled: TaskModel;
  let outsiderPrivateTask: TaskModel;

  let clientId: string;
  let plannerToken: string;
  let pureDevToken: string;
  let plannerRestCookie: string;

  const createdUids: string[] = [];
  const saved = { ...process.env };
  const password = 'P6-OAuth-Password!';

  async function issueAccessToken(email: string): Promise<string> {
    const jar = new Jar();
    const { verifier, challenge } = pkce();
    const query = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: REDIRECT_USED,
      scope: 'mcp',
      state: `p6-${randomBytes(6).toString('hex')}`,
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
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        assert.ok(location, 'expected Location redirect');
        if (location.startsWith(REDIRECT_USED)) {
          callbackUrl = new URL(location);
          break;
        }
        res = await go(location);
        continue;
      }
      const html = await res.text();
      if (res.url.includes('/login') || html.includes('/login')) {
        const actionMatch = /action="([^"]+)"/.exec(html);
        assert.ok(actionMatch);
        createdUids.push(actionMatch[1].split('/')[3]);
        res = await go(actionMatch[1], {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded', origin: baseUrl },
          body: new URLSearchParams({
            email,
            password,
            _csrf: extractCsrf(html),
          }).toString(),
        });
        continue;
      }
      if (html.includes('/confirm')) {
        const actionMatch = /action="([^"]+)"/.exec(html);
        assert.ok(actionMatch);
        res = await go(actionMatch[1], {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded', origin: baseUrl },
          body: new URLSearchParams({ _csrf: extractCsrf(html) }).toString(),
        });
        continue;
      }
      assert.fail(`Unexpected OAuth response status ${res.status}`);
    }

    assert.ok(callbackUrl);
    const code = callbackUrl.searchParams.get('code');
    assert.ok(code);

    const tokenRes = await fetch(`${issuerUrl}/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: REDIRECT_USED,
        client_id: clientId,
        code_verifier: verifier,
        resource: resourceUrl,
      }).toString(),
    });
    assert.equal(tokenRes.status, 200);
    const json = (await tokenRes.json()) as { access_token: string };
    return json.access_token;
  }

  async function withMcpClient<T>(
    accessToken: string,
    fn: (client: Client) => Promise<T>,
  ): Promise<T> {
    const transport = new StreamableHTTPClientTransport(new URL(resourceUrl), {
      requestInit: { headers: { authorization: `Bearer ${accessToken}` } },
    });
    const client = new Client({ name: 'p6-test-client', version: '1.0.0' });
    await client.connect(transport);
    try {
      return await fn(client);
    } finally {
      await transport.close().catch(() => undefined);
    }
  }

  before(async () => {
    const jwk = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({
      format: 'jwk',
    });

    server = await new Promise<Server>((resolve) => {
      const s = express().listen(0, '127.0.0.1', () => resolve(s));
    });
    const port = (server.address() as AddressInfo).port;
    baseUrl = `http://127.0.0.1:${port}`;
    apiBaseUrl = `${baseUrl}/v1`;
    issuerUrl = `${baseUrl}/oauth`;
    resourceUrl = `${baseUrl}/mcp`;

    Object.assign(process.env, {
      MCP_OAUTH_ENABLED: 'true',
      MCP_OAUTH_STORE: 'postgres',
      MCP_OAUTH_ISSUER: issuerUrl,
      MCP_OAUTH_RESOURCE_URL: resourceUrl,
      MCP_OAUTH_COOKIE_SECRET: COOKIE_SECRET,
      MCP_OAUTH_SIGNING_JWK: JSON.stringify(jwk),
      RATE_LIMIT_KEY_SECRET: 'p6-pg-integration-rate-limit-secret',
    });

    server.removeAllListeners('request');
    server.on('request', createApp());

    await sequelize.authenticate();

    const stamp = Date.now();
    const passwordHash = await bcrypt.hash(password, 4);
    const makeUser = (slug: string, name: string, role: 'owner' | 'po' | 'dev' | 'qa') =>
      UserModel.create({
        email: `mcp_p6_${slug}_${stamp}@example.com`,
        passwordHash,
        name,
        role,
      });

    [
      plannerUser,
      devWsOwnerUser,
      backendDevUser,
      fullstackDevUser,
      frontendDevUser,
      unclassifiedDevUser,
      qaUser,
      supportUser,
      outsiderUser,
      expiredDevUser,
    ] = await Promise.all([
      makeUser('planner', 'P6 Planner', 'po'),
      makeUser('devws_owner', 'P6 DevWs Owner', 'owner'),
      makeUser('dev_be', 'P6 Backend Dev', 'dev'),
      makeUser('dev_fs', 'P6 Fullstack Dev', 'dev'),
      makeUser('dev_fe', 'P6 Frontend Dev', 'dev'),
      makeUser('dev_unclass', 'P6 Legacy Unclassified Dev', 'dev'),
      makeUser('qa', 'P6 QA Engineer', 'qa'),
      makeUser('support', 'P6 Support User', 'dev'),
      makeUser('outsider', 'P6 Private Outsider', 'dev'),
      makeUser('expired', 'P6 Expired Dev', 'dev'),
    ]);

    primaryWs = await WorkspaceModel.create({
      name: 'P6 Primary Workspace',
      slug: `p6-primary-${stamp}`,
      ownerId: plannerUser.id,
    });
    privateWs = await WorkspaceModel.create({
      name: 'Secret Third-Party Vault',
      slug: `p6-private-${stamp}`,
      ownerId: outsiderUser.id,
    });
    devOnlyWs = await WorkspaceModel.create({
      name: 'P6 Dev-Only Workspace',
      slug: `p6-devonly-${stamp}`,
      ownerId: devWsOwnerUser.id,
    });

    const primaryMembers = await WorkspaceMemberModel.bulkCreate([
      { workspaceId: primaryWs.id, userId: plannerUser.id, role: 'po' },
      { workspaceId: primaryWs.id, userId: backendDevUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: fullstackDevUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: frontendDevUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: unclassifiedDevUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: qaUser.id, role: 'qa' },
      { workspaceId: primaryWs.id, userId: supportUser.id, role: 'support' },
      {
        workspaceId: primaryWs.id,
        userId: expiredDevUser.id,
        role: 'dev',
        expiresAt: new Date(Date.now() - 60_000),
      },
      { workspaceId: privateWs.id, userId: outsiderUser.id, role: 'owner' },
      { workspaceId: privateWs.id, userId: backendDevUser.id, role: 'dev' },
      { workspaceId: devOnlyWs.id, userId: devWsOwnerUser.id, role: 'owner' },
      { workspaceId: devOnlyWs.id, userId: plannerUser.id, role: 'dev' },
    ]);

    await WorkspaceMemberSpecialtyModel.bulkCreate([
      {
        workspaceId: primaryWs.id,
        workspaceMemberId: primaryMembers[1]!.id,
        specialty: 'backend',
        createdBy: plannerUser.id,
      },
      {
        workspaceId: primaryWs.id,
        workspaceMemberId: primaryMembers[2]!.id,
        specialty: 'fullstack',
        createdBy: plannerUser.id,
      },
      {
        workspaceId: primaryWs.id,
        workspaceMemberId: primaryMembers[3]!.id,
        specialty: 'frontend',
        createdBy: plannerUser.id,
      },
      {
        workspaceId: primaryWs.id,
        workspaceMemberId: primaryMembers[7]!.id,
        specialty: 'backend',
        createdBy: plannerUser.id,
      },
    ]);

    primaryRootTask = await TaskModel.create({
      workspaceId: primaryWs.id,
      title: 'P6 Primary Root Feature',
      status: 'todo',
      priority: 'high',
      reporterId: plannerUser.id,
      startDate: '2026-12-01',
      dueDate: '2026-12-31',
    });
    privateRootTask = await TaskModel.create({
      workspaceId: privateWs.id,
      title: 'Private Root Feature',
      status: 'todo',
      priority: 'high',
      reporterId: outsiderUser.id,
      startDate: '2026-12-01',
      dueDate: '2026-12-31',
    });

    backendLocalConflict = await TaskModel.create({
      workspaceId: primaryWs.id,
      parentTaskId: primaryRootTask.id,
      title: 'Primary Billing Endpoint',
      deliveryArea: 'backend',
      status: 'in_progress',
      priority: 'high',
      reporterId: plannerUser.id,
      assigneeId: backendDevUser.id,
      assignmentMode: 'assigned',
      startDate: '2026-12-09',
      dueDate: '2026-12-12',
    });
    backendLocalUnscheduled = await TaskModel.create({
      workspaceId: primaryWs.id,
      parentTaskId: primaryRootTask.id,
      title: 'Primary Queue Backlog Without Dates',
      deliveryArea: 'backend',
      status: 'todo',
      priority: 'medium',
      reporterId: plannerUser.id,
      assigneeId: backendDevUser.id,
      assignmentMode: 'assigned',
    });
    backendPrivateConflict = await TaskModel.create({
      workspaceId: privateWs.id,
      parentTaskId: privateRootTask.id,
      title: 'Top Secret Private Migration',
      deliveryArea: 'backend',
      status: 'in_progress',
      priority: 'high',
      reporterId: outsiderUser.id,
      assigneeId: backendDevUser.id,
      assignmentMode: 'assigned',
      startDate: '2026-12-11',
      dueDate: '2026-12-15',
    });
    backendPrivateUnscheduled = await TaskModel.create({
      workspaceId: privateWs.id,
      parentTaskId: privateRootTask.id,
      title: 'Top Secret Unscheduled Item',
      deliveryArea: 'backend',
      status: 'todo',
      priority: 'low',
      reporterId: outsiderUser.id,
      assigneeId: backendDevUser.id,
      assignmentMode: 'assigned',
    });
    outsiderPrivateTask = await TaskModel.create({
      workspaceId: privateWs.id,
      parentTaskId: privateRootTask.id,
      title: 'Outsider Own Subtask',
      deliveryArea: 'backend',
      status: 'in_progress',
      priority: 'medium',
      reporterId: outsiderUser.id,
      assigneeId: outsiderUser.id,
      assignmentMode: 'assigned',
      startDate: '2026-12-10',
      dueDate: '2026-12-14',
    });

    const regRes = await fetch(`${issuerUrl}/reg`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_name: 'MCP P6 Assign Suite',
        redirect_uris: [REDIRECT_REGISTERED],
        token_endpoint_auth_method: 'none',
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
      }),
    });
    assert.equal(regRes.status, 201);
    clientId = ((await regRes.json()) as { client_id: string }).client_id;

    plannerToken = await issueAccessToken(plannerUser.email);
    pureDevToken = await issueAccessToken(frontendDevUser.email);

    const sessionId = await sessionManager.createSession(
      plannerUser.id,
      'P6 REST Parity',
      '127.0.0.1',
    );
    plannerRestCookie = `${accessTokenCookieName}=${signToken({
      userId: plannerUser.id,
      email: plannerUser.email,
      role: plannerUser.role,
      sessionId,
    })}`;
  });

  after(async () => {
    process.env = saved;
    if (server?.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    const userIds = [
      plannerUser?.id,
      devWsOwnerUser?.id,
      backendDevUser?.id,
      fullstackDevUser?.id,
      frontendDevUser?.id,
      unclassifiedDevUser?.id,
      qaUser?.id,
      supportUser?.id,
      outsiderUser?.id,
      expiredDevUser?.id,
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

    const wsIds = [primaryWs?.id, privateWs?.id, devOnlyWs?.id].filter(Boolean);
    if (wsIds.length > 0) {
      await TaskActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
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

  test('find_available_assignees filters by deliveryArea specialty, annotates overlapping & redacted cross-Workspace conflicts, and omits points/timeOff (AC-5.1, AUTH-011, K9=a)', async () => {
    await withMcpClient(plannerToken, async (client) => {
      const beResult = parseToolJson<McpFindAvailableAssigneesResult>(
        (await client.callTool({
          name: 'find_available_assignees',
          arguments: {
            workspaceId: primaryWs.id,
            deliveryArea: 'backend',
            startDate: '2026-12-10',
            dueDate: '2026-12-14',
          },
        })) as never,
      );

      assert.equal(beResult.readOnly, true);
      assert.equal(beResult.scope, 'all');
      assert.equal(beResult.totalCandidates, 3);

      const candidateIds = beResult.candidates.map((c) => c.userId);
      assert.ok(candidateIds.includes(backendDevUser.id));
      assert.ok(candidateIds.includes(fullstackDevUser.id));
      assert.ok(candidateIds.includes(unclassifiedDevUser.id));
      assert.ok(!candidateIds.includes(frontendDevUser.id));
      assert.ok(!candidateIds.includes(qaUser.id));
      assert.ok(!candidateIds.includes(plannerUser.id));
      assert.ok(!candidateIds.includes(supportUser.id));
      assert.ok(!candidateIds.includes(outsiderUser.id));
      assert.ok(!candidateIds.includes(expiredDevUser.id));

      // Fullstack dev has zero conflicts & classified specialty -> ranked first ahead of unclassified & conflicted devs.
      assert.equal(beResult.candidates[0]?.userId, fullstackDevUser.id);
      assert.equal(beResult.candidates[0]?.hasConflict, false);

      const unclass = beResult.candidates.find((c) => c.userId === unclassifiedDevUser.id)!;
      assert.equal(unclass.hasUnclassifiedSpecialty, true);
      assert.deepEqual(unclass.specialties, []);

      const beDev = beResult.candidates.find((c) => c.userId === backendDevUser.id)!;
      assert.equal(beDev.hasConflict, true);
      assert.equal(beDev.conflictCount, 2);
      assert.equal(beDev.unscheduledActiveCount, 2);

      const localConflict = beDev.conflicts.find((c) => c.isCurrentWorkspace);
      assert.ok(localConflict);
      assert.equal(localConflict.isRedacted, false);
      assert.equal(localConflict.title, 'Primary Billing Endpoint');

      const redactedConflict = beDev.conflicts.find((c) => c.isRedacted);
      assert.ok(redactedConflict);
      assert.equal(redactedConflict.isCurrentWorkspace, false);
      assert.equal(redactedConflict.startDate, '2026-12-11');
      assert.equal(redactedConflict.dueDate, '2026-12-15');
      assert.equal(redactedConflict.id, undefined);
      assert.equal(redactedConflict.workspaceId, undefined);
      assert.equal(redactedConflict.title, undefined);

      const raw = JSON.stringify(beResult);
      assert.ok(!raw.includes('Top Secret Private Migration'));
      assert.ok(!raw.includes('Secret Third-Party Vault'));
      assert.ok(!raw.includes('weeklyPoints'));
      assert.ok(!raw.includes('effectiveWeeklyPoints'));
      assert.ok(!raw.includes('timeOff'));

      // QA area strictly returns QA members only.
      const qaResult = parseToolJson<McpFindAvailableAssigneesResult>(
        (await client.callTool({
          name: 'find_available_assignees',
          arguments: {
            workspaceId: primaryWs.id,
            deliveryArea: 'qa',
            startDate: '2026-12-10',
            dueDate: '2026-12-14',
          },
        })) as never,
      );
      assert.deepEqual(
        qaResult.candidates.map((c) => c.userId),
        [qaUser.id],
      );

      // Without schedule dates, returns matching candidates with zero window conflicts.
      const noWindow = parseToolJson<McpFindAvailableAssigneesResult>(
        (await client.callTool({
          name: 'find_available_assignees',
          arguments: { workspaceId: primaryWs.id, deliveryArea: 'backend' },
        })) as never,
      );
      const beNoWindow = noWindow.candidates.find((c) => c.userId === backendDevUser.id)!;
      assert.equal(beNoWindow.hasConflict, false);
      assert.equal(beNoWindow.unscheduledActiveCount, 2);
      assert.equal(beNoWindow.outsideWindowSubtaskCount, 2);
    });
  });

  test('check_assignment_conflict matches POST /capacity/assignment-preview identically, redacts AUTH-011, and does not block publish_feature (AC-5.2, FLOW-007)', async () => {
    const restRes = await fetch(
      `${apiBaseUrl}/workspaces/${primaryWs.id}/capacity/assignment-preview`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: plannerRestCookie,
        },
        body: JSON.stringify({
          assigneeId: backendDevUser.id,
          startDate: '2026-12-10',
          dueDate: '2026-12-14',
        }),
      },
    );
    assert.equal(restRes.status, 200);
    const restJson = (await restRes.json()) as AssignmentConflictPreviewResponse;

    await withMcpClient(plannerToken, async (client) => {
      const mcpJson = parseToolJson<McpCheckAssignmentConflictResult>(
        (await client.callTool({
          name: 'check_assignment_conflict',
          arguments: {
            workspaceId: primaryWs.id,
            assigneeId: backendDevUser.id,
            startDate: '2026-12-10',
            dueDate: '2026-12-14',
          },
        })) as never,
      );

      assert.equal(mcpJson.readOnly, true);
      assert.equal(mcpJson.advisoryOnly, true);
      assert.equal(mcpJson.workspaceId, primaryWs.id);
      assert.equal(mcpJson.hasConflict, restJson.hasConflict);
      assert.equal(mcpJson.conflictCount, restJson.conflictCount);
      assert.deepEqual(mcpJson.conflicts, restJson.conflicts);
      assert.equal(mcpJson.unscheduledActiveCount, restJson.unscheduledActiveCount);
      assert.deepEqual(mcpJson.unscheduledSubtasks, restJson.unscheduledSubtasks);
      assert.equal(mcpJson.advisoryMessage, restJson.advisoryMessage);

      const serialized = JSON.stringify(mcpJson);
      assert.ok(!serialized.includes('Top Secret Private Migration'));
      assert.ok(!serialized.includes('Top Secret Unscheduled Item'));
      assert.ok(!serialized.includes('Secret Third-Party Vault'));

      // excludeSubtaskId removes local subtask from conflict calculation while keeping cross-ws conflict.
      const excluded = parseToolJson<McpCheckAssignmentConflictResult>(
        (await client.callTool({
          name: 'check_assignment_conflict',
          arguments: {
            workspaceId: primaryWs.id,
            assigneeId: backendDevUser.id,
            startDate: '2026-12-10',
            dueDate: '2026-12-14',
            excludeSubtaskId: backendLocalConflict.id,
          },
        })) as never,
      );
      assert.equal(excluded.conflictCount, 1);
      assert.equal(excluded.conflicts[0]?.isRedacted, true);

      // FLOW-007: schedule conflict is strictly advisory and does not block publish_feature.
      const published = parseToolJson<McpPublishFeatureResult>(
        (await client.callTool({
          name: 'publish_feature',
          arguments: {
            workspaceId: primaryWs.id,
            idempotencyKey: 'p6-advisory-publish',
            plan: {
              title: 'Publish With Conflicting Assignee',
              idea: 'Verify FLOW-007 advisory behavior.',
              problem: 'Planner chooses conflicted backend dev deliberately.',
              targetUsers: 'Internal QA',
              goal: 'Feature publishes cleanly.',
              successMeasure: 'Persisted despite conflict warning.',
              targetPlatform: 'web',
              priority: 'high',
              startDate: '2026-12-09',
              dueDate: '2026-12-16',
            },
            prd: {
              brief: { inScope: 'Billing task', outScope: 'Refunds' },
              requirements: [
                {
                  key: 'R1',
                  title: 'Process billing',
                  description: 'Handle invoice charge.',
                  acceptanceCriteria: [
                    { given: 'valid invoice', when: 'submitted', then: 'charged' },
                  ],
                },
              ],
            },
            tasks: {
              subtasks: [
                {
                  key: 'S1',
                  title: 'Conflicted Backend Subtask',
                  description: 'Assigned to conflicted backend dev.',
                  deliveryArea: 'backend',
                  priority: 'high',
                  startDate: '2026-12-10',
                  dueDate: '2026-12-14',
                  requirementKeys: ['R1'],
                  assignmentMode: 'assigned',
                  assigneeId: backendDevUser.id,
                },
              ],
            },
          },
        })) as never,
      );
      assert.equal(published.replayed, false);
      assert.equal(published.createdSubtaskCount, 1);
    });
  });

  test('enforces active-member guard on assigneeId, K4 hiding for pure Dev, and FORBIDDEN on hybrid Dev-only Workspace', async () => {
    assert.ok(
      backendLocalUnscheduled.id &&
        backendPrivateConflict.id &&
        backendPrivateUnscheduled.id &&
        outsiderPrivateTask.id,
    );

    await withMcpClient(plannerToken, async (client) => {
      for (const badAssigneeId of [outsiderUser.id, expiredDevUser.id, supportUser.id]) {
        const res = (await client.callTool({
          name: 'check_assignment_conflict',
          arguments: {
            workspaceId: primaryWs.id,
            assigneeId: badAssigneeId,
            startDate: '2026-12-10',
            dueDate: '2026-12-14',
          },
        })) as { isError?: boolean; content: Array<{ text?: string }> };
        assert.equal(res.isError, true);
        assert.match(res.content[0]?.text ?? '', /^BAD_REQUEST:/);
      }

      // Hybrid PO/Dev in Dev-only Workspace receives FORBIDDEN.
      const forbiddenFind = (await client.callTool({
        name: 'find_available_assignees',
        arguments: { workspaceId: devOnlyWs.id, deliveryArea: 'backend' },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(forbiddenFind.isError, true);
      assert.match(forbiddenFind.content[0]?.text ?? '', /^FORBIDDEN:/);

      const forbiddenCheck = (await client.callTool({
        name: 'check_assignment_conflict',
        arguments: {
          workspaceId: devOnlyWs.id,
          assigneeId: backendDevUser.id,
          startDate: '2026-12-10',
          dueDate: '2026-12-14',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(forbiddenCheck.isError, true);
      assert.match(forbiddenCheck.content[0]?.text ?? '', /^FORBIDDEN:/);
    });

    // Pure Dev does not see P6 tools in tools/list and calling directly rejects with -32602 (K4).
    await withMcpClient(pureDevToken, async (client) => {
      const names = (await client.listTools()).tools.map((t) => t.name);
      assert.ok(!names.includes('find_available_assignees'));
      assert.ok(!names.includes('check_assignment_conflict'));

      await assert.rejects(
        () =>
          client.callTool({
            name: 'find_available_assignees',
            arguments: { workspaceId: primaryWs.id, deliveryArea: 'backend' },
          }),
        { code: -32602 },
      );
      await assert.rejects(
        () =>
          client.callTool({
            name: 'check_assignment_conflict',
            arguments: {
              workspaceId: primaryWs.id,
              assigneeId: backendDevUser.id,
              startDate: '2026-12-10',
              dueDate: '2026-12-14',
            },
          }),
        { code: -32602 },
      );
    });
  });
});
