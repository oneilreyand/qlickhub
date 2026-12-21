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
  BugEvidenceLink,
  BugResolutionEvent,
  FeatureReadinessReview,
  SubtaskAcceptanceChecksResponse,
  Task,
  TaskBlocker,
  TaskComment,
} from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { env } from '../../../config/env.js';
import {
  AcceptanceCriterionModel,
  AuthSessionModel,
  BugActivityModel,
  BugEvidenceLinkModel,
  BugModel,
  BugResolutionEventModel,
  FeatureReadinessReviewModel,
  RequirementModel,
  SubtaskAcceptanceCheckModel,
  TaskActivityModel,
  TaskBlockerModel,
  TaskCommentModel,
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

const COOKIE_SECRET = 'p8a-pg-integration-cookie-secret-0123456789abcdef';
const REDIRECT_REGISTERED = 'http://127.0.0.1/callback';
const REDIRECT_USED = 'http://127.0.0.1:54890/callback';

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

describe('MCP P8a v3 write tools PostgreSQL integration (AC-8.1, AC-8.3, ADR-038, ADR-043, ADR-048, ADR-049, ADR-052)', () => {
  let server: Server;
  let baseUrl: string;
  let issuerUrl: string;
  let resourceUrl: string;
  let clientId: string;

  let ownerUser: UserModel;
  let poUser: UserModel;
  let devBeUser: UserModel;
  let devBeSecondUser: UserModel;
  let devFeUser: UserModel;
  let qaUser: UserModel;
  let supportUser: UserModel;
  let outsiderUser: UserModel;

  let ownerToken: string;
  let poToken: string;
  let devBeToken: string;
  let devBeSecondToken: string;
  let devFeToken: string;
  let qaToken: string;
  let supportToken: string;

  let primaryWs: WorkspaceModel;
  let otherWs: WorkspaceModel;
  let archivedWs: WorkspaceModel;
  let primaryFolder: WorkFolderModel;

  let allowedFeature: TaskModel;
  let otherFeature: TaskModel;
  let archivedFeature: TaskModel;

  let beAssignedSubtask: TaskModel;
  let beOpenSubtask: TaskModel;
  let beRaceSubtask: TaskModel;

  let criterion1: AcceptanceCriterionModel;
  let inProgressBug: BugModel;
  let openBug: BugModel;

  const createdUids: string[] = [];
  const saved = { ...process.env };
  const savedEnvConfig = {
    MCP_OAUTH_ENABLED: env.MCP_OAUTH_ENABLED,
    MCP_OAUTH_STORE: env.MCP_OAUTH_STORE,
    MCP_OAUTH_ISSUER_URL: env.MCP_OAUTH_ISSUER_URL,
    MCP_OAUTH_RESOURCE_URL: env.MCP_OAUTH_RESOURCE_URL,
    MCP_OAUTH_COOKIE_SECRET: env.MCP_OAUTH_COOKIE_SECRET,
    MCP_OAUTH_SIGNING_JWK: env.MCP_OAUTH_SIGNING_JWK,
  };

  async function mintToken(user: UserModel): Promise<string> {
    const sid = await sessionManager.createSession(user.id, 'P8a-Test', '127.0.0.1');
    const appCookie = signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      sessionId: sid,
    });
    const jar = new Jar();
    jar.store(
      new Response(null, {
        headers: {
          'set-cookie': `${accessTokenCookieName}=${appCookie}; Path=/`,
        },
      }),
    );

    const { verifier, challenge } = pkce();
    const state = randomBytes(16).toString('hex');
    const query = new URLSearchParams({
      client_id: clientId,
      redirect_uri: REDIRECT_USED,
      response_type: 'code',
      scope: 'mcp',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      resource: resourceUrl,
      state,
    });

    const go = async (url: string, init: RequestInit = {}) => {
      const res = await fetch(new URL(url, baseUrl), {
        ...init,
        redirect: 'manual',
        headers: {
          ...(init.headers ?? {}),
          cookie: `${accessTokenCookieName}=${appCookie}${jar.header() ? `; ${jar.header()}` : ''}`,
        },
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
      if (html.includes('/continue')) {
        const actionMatch = /action="([^"]+)"/.exec(html);
        assert.ok(actionMatch);
        createdUids.push(actionMatch[1].split('/')[3]);
        res = await go(actionMatch[1], {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded', origin: baseUrl },
          body: new URLSearchParams({ _csrf: extractCsrf(html) }).toString(),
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
      assert.fail(`Unexpected OAuth status ${res.status}`);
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
    return ((await tokenRes.json()) as { access_token: string }).access_token;
  }

  async function withMcpClient<T>(
    accessToken: string,
    fn: (client: Client) => Promise<T>,
  ): Promise<T> {
    const transport = new StreamableHTTPClientTransport(new URL(resourceUrl), {
      requestInit: { headers: { authorization: `Bearer ${accessToken}` } },
    });
    const client = new Client({ name: 'p8a-test-client', version: '1.0.0' });
    await client.connect(transport);
    try {
      return await fn(client);
    } finally {
      await transport.close();
    }
  }

  before(async () => {
    await sequelize.authenticate();
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const jwk = privateKey.export({ format: 'jwk' }) as Record<string, unknown>;
    jwk.kid = 'p8a-test-key';
    jwk.use = 'sig';
    jwk.alg = 'ES256';

    const rootApp = express();
    server = rootApp.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
    issuerUrl = `${baseUrl}/oauth`;
    resourceUrl = `${baseUrl}/mcp`;

    process.env.MCP_OAUTH_ENABLED = 'true';
    process.env.MCP_OAUTH_STORE = 'postgres';
    process.env.MCP_OAUTH_ISSUER_URL = issuerUrl;
    process.env.MCP_OAUTH_RESOURCE_URL = resourceUrl;
    process.env.MCP_OAUTH_COOKIE_SECRET = COOKIE_SECRET;
    process.env.MCP_OAUTH_SIGNING_JWK = JSON.stringify(jwk);
    Object.assign(env, {
      MCP_OAUTH_ENABLED: true,
      MCP_OAUTH_STORE: 'postgres',
      MCP_OAUTH_ISSUER_URL: issuerUrl,
      MCP_OAUTH_RESOURCE_URL: resourceUrl,
      MCP_OAUTH_COOKIE_SECRET: COOKIE_SECRET,
      MCP_OAUTH_SIGNING_JWK: JSON.stringify(jwk),
    });

    rootApp.use(createApp());

    const stamp = Date.now();
    const passwordHash = bcrypt.hashSync('P8a-Test-Password-123!', 10);
    [ownerUser, poUser, devBeUser, devBeSecondUser, devFeUser, qaUser, supportUser, outsiderUser] =
      await Promise.all([
        UserModel.create({
          email: `p8a-owner-${stamp}@example.com`,
          name: 'P8a Owner',
          role: 'owner',
          passwordHash,
        }),
        UserModel.create({
          email: `p8a-po-${stamp}@example.com`,
          name: 'P8a PO',
          role: 'po',
          passwordHash,
        }),
        UserModel.create({
          email: `p8a-dev-be-${stamp}@example.com`,
          name: 'P8a Dev BE',
          role: 'dev',
          passwordHash,
        }),
        UserModel.create({
          email: `p8a-dev-be2-${stamp}@example.com`,
          name: 'P8a Dev BE 2',
          role: 'dev',
          passwordHash,
        }),
        UserModel.create({
          email: `p8a-dev-fe-${stamp}@example.com`,
          name: 'P8a Dev FE',
          role: 'dev',
          passwordHash,
        }),
        UserModel.create({
          email: `p8a-qa-${stamp}@example.com`,
          name: 'P8a QA',
          role: 'qa',
          passwordHash,
        }),
        UserModel.create({
          email: `p8a-support-${stamp}@example.com`,
          name: 'P8a Support',
          role: 'viewer',
          passwordHash,
        }),
        UserModel.create({
          email: `p8a-outsider-${stamp}@example.com`,
          name: 'P8a Outsider',
          role: 'dev',
          passwordHash,
        }),
      ]);

    [primaryWs, otherWs, archivedWs] = await Promise.all([
      WorkspaceModel.create({
        name: 'P8a Primary Workspace',
        slug: `p8a-primary-${stamp}`,
        ownerId: ownerUser.id,
      }),
      WorkspaceModel.create({
        name: 'P8a Other Private Workspace',
        slug: `p8a-other-${stamp}`,
        ownerId: outsiderUser.id,
      }),
      WorkspaceModel.create({
        name: 'P8a Archived Workspace',
        slug: `p8a-archived-${stamp}`,
        ownerId: ownerUser.id,
        archivedAt: new Date(),
      }),
    ]);

    const memberships = await WorkspaceMemberModel.bulkCreate([
      { workspaceId: primaryWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: primaryWs.id, userId: poUser.id, role: 'po' },
      { workspaceId: primaryWs.id, userId: devBeUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: devBeSecondUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: devFeUser.id, role: 'dev' },
      { workspaceId: primaryWs.id, userId: qaUser.id, role: 'qa' },
      { workspaceId: primaryWs.id, userId: supportUser.id, role: 'support' },
      { workspaceId: otherWs.id, userId: outsiderUser.id, role: 'owner' },
      { workspaceId: archivedWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: archivedWs.id, userId: devBeUser.id, role: 'dev' },
    ]);

    const findMember = (wsId: string, userId: string) =>
      memberships.find((m) => m.workspaceId === wsId && m.userId === userId)!;

    await WorkspaceMemberSpecialtyModel.bulkCreate([
      {
        workspaceId: primaryWs.id,
        workspaceMemberId: findMember(primaryWs.id, devBeUser.id).id,
        specialty: 'backend',
        createdBy: ownerUser.id,
      },
      {
        workspaceId: primaryWs.id,
        workspaceMemberId: findMember(primaryWs.id, devBeSecondUser.id).id,
        specialty: 'backend',
        createdBy: ownerUser.id,
      },
      {
        workspaceId: primaryWs.id,
        workspaceMemberId: findMember(primaryWs.id, devFeUser.id).id,
        specialty: 'frontend',
        createdBy: ownerUser.id,
      },
    ]);

    primaryFolder = await WorkFolderModel.create({
      workspaceId: primaryWs.id,
      name: 'P8a Delivery',
      position: 0,
      createdBy: ownerUser.id,
    });

    [allowedFeature, otherFeature, archivedFeature] = await Promise.all([
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        title: 'P8a Checkout Payment Feature',
        status: 'in_progress',
        priority: 'high',
        reporterId: poUser.id,
        startDate: '2026-12-01',
        dueDate: '2026-12-20',
      }),
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        title: 'P8a Unrelated Analytics Feature',
        status: 'in_progress',
        priority: 'medium',
        reporterId: poUser.id,
        startDate: '2026-12-01',
        dueDate: '2026-12-20',
      }),
      TaskModel.create({
        workspaceId: archivedWs.id,
        title: 'P8a Archived Feature',
        status: 'todo',
        priority: 'low',
        reporterId: ownerUser.id,
      }),
    ]);

    [beAssignedSubtask, beOpenSubtask, beRaceSubtask] = await Promise.all([
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        parentTaskId: allowedFeature.id,
        title: 'BE Webhook Signature Verification',
        deliveryArea: 'backend',
        effort: 'm',
        status: 'todo',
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
        parentTaskId: allowedFeature.id,
        title: 'Open BE Claimable Subtask',
        deliveryArea: 'backend',
        effort: 's',
        status: 'todo',
        priority: 'medium',
        assignmentMode: 'open',
        assigneeId: null,
        reporterId: poUser.id,
        startDate: '2026-12-02',
        dueDate: '2026-12-10',
      }),
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        parentTaskId: allowedFeature.id,
        title: 'Race BE Open Subtask',
        deliveryArea: 'backend',
        effort: 's',
        status: 'todo',
        priority: 'medium',
        assignmentMode: 'open',
        assigneeId: null,
        reporterId: poUser.id,
        startDate: '2026-12-03',
        dueDate: '2026-12-11',
      }),
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        parentTaskId: allowedFeature.id,
        title: 'FE Checkout Button Subtask',
        deliveryArea: 'frontend',
        effort: 's',
        status: 'todo',
        priority: 'medium',
        assignmentMode: 'assigned',
        assigneeId: devFeUser.id,
        reporterId: poUser.id,
        startDate: '2026-12-02',
        dueDate: '2026-12-10',
      }),
      TaskModel.create({
        workspaceId: primaryWs.id,
        folderId: primaryFolder.id,
        parentTaskId: otherFeature.id,
        title: 'Other Feature FE Subtask',
        deliveryArea: 'frontend',
        effort: 's',
        status: 'todo',
        priority: 'low',
        assignmentMode: 'assigned',
        assigneeId: devFeUser.id,
        reporterId: poUser.id,
        startDate: '2026-12-02',
        dueDate: '2026-12-10',
      }),
    ]);

    // Assign QA subtask under allowedFeature so qaUser also has ADR-043 access & QA readiness rights
    await TaskModel.create({
      workspaceId: primaryWs.id,
      folderId: primaryFolder.id,
      parentTaskId: allowedFeature.id,
      title: 'QA Checkout Verification Subtask',
      deliveryArea: 'qa',
      effort: 's',
      status: 'todo',
      priority: 'medium',
      assignmentMode: 'assigned',
      assigneeId: qaUser.id,
      reporterId: poUser.id,
      startDate: '2026-12-11',
      dueDate: '2026-12-18',
    });

    const reqRow = await RequirementModel.create({
      workspaceId: primaryWs.id,
      code: 'REQ-P8A-1',
      title: 'Checkout webhook authenticity',
      description: 'Verify webhook HMAC signatures.',
      status: 'active',
      createdBy: poUser.id,
    });
    criterion1 = await AcceptanceCriterionModel.create({
      workspaceId: primaryWs.id,
      requirementId: reqRow.id,
      sequence: 1,
      text: 'Invalid HMAC signature returns HTTP 401.',
      status: 'active',
      createdBy: poUser.id,
    });
    await TaskRequirementModel.bulkCreate([
      {
        workspaceId: primaryWs.id,
        taskId: allowedFeature.id,
        requirementId: reqRow.id,
        linkedBy: poUser.id,
      },
      {
        workspaceId: primaryWs.id,
        taskId: beAssignedSubtask.id,
        requirementId: reqRow.id,
        linkedBy: poUser.id,
      },
    ]);

    [inProgressBug, openBug] = await Promise.all([
      BugModel.create({
        workspaceId: primaryWs.id,
        featureTaskId: allowedFeature.id,
        requirementId: reqRow.id,
        assigneeId: devBeUser.id,
        createdBy: qaUser.id,
        title: 'Webhook rejects uppercase SHA-256 hex digest',
        severity: 'high',
        environment: 'staging',
        source: 'qa_test',
        status: 'in_progress',
        reproductionDetails: 'Send uppercase hex digest in X-Signature header.',
      }),
      BugModel.create({
        workspaceId: primaryWs.id,
        featureTaskId: allowedFeature.id,
        requirementId: reqRow.id,
        assigneeId: devBeUser.id,
        createdBy: qaUser.id,
        title: 'Open bug not yet moved to in_progress',
        severity: 'medium',
        environment: 'staging',
        source: 'qa_test',
        status: 'open',
        reproductionDetails: 'Open bug precondition test.',
      }),
    ]);

    const regRes = await fetch(`${issuerUrl}/reg`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_name: 'P8a MCP Client',
        redirect_uris: [REDIRECT_REGISTERED],
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
        scope: 'mcp',
      }),
    });
    assert.equal(regRes.status, 201);
    clientId = ((await regRes.json()) as { client_id: string }).client_id;

    [ownerToken, poToken, devBeToken, devBeSecondToken, devFeToken, qaToken, supportToken] =
      await Promise.all([
        mintToken(ownerUser),
        mintToken(poUser),
        mintToken(devBeUser),
        mintToken(devBeSecondUser),
        mintToken(devFeUser),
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
    const userIds = [
      ownerUser?.id,
      poUser?.id,
      devBeUser?.id,
      devBeSecondUser?.id,
      devFeUser?.id,
      qaUser?.id,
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

    const wsIds = [primaryWs?.id, otherWs?.id, archivedWs?.id].filter(Boolean);
    if (wsIds.length > 0) {
      await BugActivityModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await BugEvidenceLinkModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await BugResolutionEventModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await BugModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await FeatureReadinessReviewModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await SubtaskAcceptanceCheckModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskBlockerModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await TaskCommentModel.destroy({ where: { workspaceId: wsIds }, force: true });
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

  test('K4 tools/list filters P8a write tools per role, marks readOnlyHint false, and hides K6 tools (AC-8.3)', async () => {
    const inspectTools = async (token: string) =>
      withMcpClient(token, async (client) => {
        const listed = await client.listTools();
        const byName = new Map(listed.tools.map((t) => [t.name, t]));
        for (const tool of listed.tools) {
          for (const banned of FORBIDDEN_K6_FRAGMENTS) {
            assert.ok(!tool.name.includes(banned), `forbidden K6 fragment in ${tool.name}`);
          }
        }
        return byName;
      });

    const [ownerMap, poMap, devMap, qaMap, supportMap] = await Promise.all([
      inspectTools(ownerToken),
      inspectTools(poToken),
      inspectTools(devBeToken),
      inspectTools(qaToken),
      inspectTools(supportToken),
    ]);

    for (const writeName of [
      'add_comment',
      'open_blocker',
      'resolve_blocker',
      'update_subtask_status',
      'claim_subtask',
      'mark_acceptance_check',
      'submit_readiness_review',
      'record_bug_resolution',
    ]) {
      const tool = devMap.get(writeName);
      assert.ok(tool, `dev should see ${writeName}`);
      assert.equal(tool.annotations?.readOnlyHint, false);
      assert.equal(tool.annotations?.destructiveHint, false);
    }
    assert.ok(!devMap.has('release_subtask'));
    assert.ok(!devMap.has('reassign_subtask'));
    assert.ok(!devMap.has('add_bug_evidence_link'));

    assert.ok(poMap.has('release_subtask'));
    assert.ok(poMap.has('reassign_subtask'));
    assert.ok(!poMap.has('claim_subtask'));
    assert.ok(!poMap.has('mark_acceptance_check'));
    assert.ok(!poMap.has('submit_readiness_review'));
    assert.ok(!poMap.has('record_bug_resolution'));
    assert.ok(!poMap.has('add_bug_evidence_link'));

    assert.ok(ownerMap.has('release_subtask'));
    assert.ok(ownerMap.has('mark_acceptance_check'));
    assert.ok(ownerMap.has('add_bug_evidence_link'));
    assert.ok(!ownerMap.has('claim_subtask'));
    assert.ok(!ownerMap.has('record_bug_resolution'));

    assert.ok(qaMap.has('claim_subtask'));
    assert.ok(qaMap.has('submit_readiness_review'));
    assert.ok(qaMap.has('add_bug_evidence_link'));
    assert.ok(!qaMap.has('release_subtask'));
    assert.ok(!qaMap.has('mark_acceptance_check'));
    assert.ok(!qaMap.has('record_bug_resolution'));

    assert.deepEqual([...supportMap.keys()].sort(), [
      'add_ticket_note',
      'create_ticket',
      'get_my_profile',
      'get_my_work_queue',
      'get_ticket',
      'list_my_workspaces',
      'list_tickets',
      'update_ticket_status',
    ]);
  });

  test('claim_subtask (atomic + concurrent 409), release_subtask, and reassign_subtask enforce ADR-038 & record agent mcp audit (AC-8.1, AC-8.3)', async () => {
    // 1. FE Dev cannot claim a BE open subtask
    await withMcpClient(devFeToken, async (client) => {
      const denied = (await client.callTool({
        name: 'claim_subtask',
        arguments: {
          workspaceId: primaryWs.id,
          subtaskId: beOpenSubtask.id,
          expectedUpdatedAt: new Date(beOpenSubtask.updatedAt).toISOString(),
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(denied.isError, true);
      assert.match(denied.content[0]?.text ?? '', /^FORBIDDEN:/);
    });

    // 2. Concurrent Promise.all claim on beRaceSubtask: exactly 1 succeeds, 1 gets CONFLICT
    const raceTs = new Date(beRaceSubtask.updatedAt).toISOString();
    const [resA, resB] = (await Promise.all([
      withMcpClient(devBeToken, (client) =>
        client.callTool({
          name: 'claim_subtask',
          arguments: {
            workspaceId: primaryWs.id,
            subtaskId: beRaceSubtask.id,
            expectedUpdatedAt: raceTs,
          },
        }),
      ),
      withMcpClient(devBeSecondToken, (client) =>
        client.callTool({
          name: 'claim_subtask',
          arguments: {
            workspaceId: primaryWs.id,
            subtaskId: beRaceSubtask.id,
            expectedUpdatedAt: raceTs,
          },
        }),
      ),
    ])) as Array<{ isError?: boolean; content: Array<{ type: string; text?: string }> }>;

    const outcomes = [resA, resB];
    const wins = outcomes.filter((o) => !o.isError);
    const losses = outcomes.filter((o) => o.isError);
    assert.equal(wins.length, 1, 'exactly one concurrent claimer may win');
    assert.equal(losses.length, 1, 'second concurrent claimer must fail with 409 conflict');
    assert.match(losses[0].content[0]?.text ?? '', /^CONFLICT:/);

    const winnerTask = parseToolJson<Task>(wins[0]);
    assert.equal(winnerTask.assignmentMode, 'assigned');

    // 3. PO releases winner back to open queue (status preserved), stale timestamp -> CONFLICT
    await withMcpClient(poToken, async (client) => {
      const stale = (await client.callTool({
        name: 'release_subtask',
        arguments: {
          workspaceId: primaryWs.id,
          subtaskId: beRaceSubtask.id,
          expectedUpdatedAt: raceTs,
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(stale.isError, true);
      assert.match(stale.content[0]?.text ?? '', /^CONFLICT:/);

      const released = parseToolJson<Task>(
        (await client.callTool({
          name: 'release_subtask',
          arguments: {
            workspaceId: primaryWs.id,
            subtaskId: beRaceSubtask.id,
            expectedUpdatedAt: winnerTask.updatedAt,
          },
        })) as never,
      );
      assert.equal(released.assignmentMode, 'open');
      assert.equal(released.assigneeId, null);
      assert.equal(released.status, 'todo');

      // 4. PO reassigns released subtask to devBeSecondUser
      const reassigned = parseToolJson<Task>(
        (await client.callTool({
          name: 'reassign_subtask',
          arguments: {
            workspaceId: primaryWs.id,
            subtaskId: beRaceSubtask.id,
            assigneeId: devBeSecondUser.id,
            expectedUpdatedAt: released.updatedAt,
          },
        })) as never,
      );
      assert.equal(reassigned.assignmentMode, 'assigned');
      assert.equal(reassigned.assigneeId, devBeSecondUser.id);
    });

    // 5. Verify canonical TaskActivity audit rows contain actorType='agent', via='mcp', clientId
    const activities = await TaskActivityModel.findAll({
      where: {
        workspaceId: primaryWs.id,
        taskId: beRaceSubtask.id,
        action: ['task.claimed', 'task.released', 'task.reassigned'],
      },
      order: [['createdAt', 'ASC']],
    });
    assert.equal(activities.length, 3);
    for (const act of activities) {
      assert.equal(act.metadataJson?.actorType, 'agent');
      assert.equal(act.metadataJson?.via, 'mcp');
      assert.equal(act.metadataJson?.clientId, clientId);
    }
  });

  test('comment, blocker, AC check, and subtask status transitions follow ADR-043/ADR-045 & backend policy (AC-8.1, AC-8.3)', async () => {
    // 1. ADR-043 & ADR-049 on comments & blockers
    await withMcpClient(devBeToken, async (client) => {
      const deniedComment = (await client.callTool({
        name: 'add_comment',
        arguments: {
          workspaceId: primaryWs.id,
          taskId: otherFeature.id,
          body: 'Should fail on unrelated Feature',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(deniedComment.isError, true);
      assert.match(deniedComment.content[0]?.text ?? '', /^FORBIDDEN:/);

      const supportMentionDenied = (await client.callTool({
        name: 'add_comment',
        arguments: {
          workspaceId: primaryWs.id,
          taskId: beAssignedSubtask.id,
          body: 'Hello support',
          mentionedUserIds: [supportUser.id],
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(supportMentionDenied.isError, true);
      assert.match(supportMentionDenied.content[0]?.text ?? '', /^BAD_REQUEST:/);

      const comment = parseToolJson<TaskComment>(
        (await client.callTool({
          name: 'add_comment',
          arguments: {
            workspaceId: primaryWs.id,
            taskId: beAssignedSubtask.id,
            body: 'PR opened: https://github.com/oneilreyand/qlickhub/pull/202',
            handoffKind: 'ready_for_qa',
          },
        })) as never,
      );
      assert.equal(comment.handoffKind, 'ready_for_qa');

      const supportPicDenied = (await client.callTool({
        name: 'open_blocker',
        arguments: {
          workspaceId: primaryWs.id,
          taskId: beAssignedSubtask.id,
          category: 'clarification',
          description: 'Need PO signoff on header case sensitivity',
          picUserId: supportUser.id,
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(supportPicDenied.isError, true);
      assert.match(supportPicDenied.content[0]?.text ?? '', /^BAD_REQUEST:/);

      const blocker = parseToolJson<TaskBlocker>(
        (await client.callTool({
          name: 'open_blocker',
          arguments: {
            workspaceId: primaryWs.id,
            taskId: beAssignedSubtask.id,
            category: 'clarification',
            description: 'Need PO confirmation on retry backoff',
            picUserId: poUser.id,
          },
        })) as never,
      );
      assert.equal(blocker.picUserId, poUser.id);

      // Non-opener/non-PIC FE dev gets FORBIDDEN resolving devBe's blocker
      await withMcpClient(devFeToken, async (feClient) => {
        const denyResolve = (await feClient.callTool({
          name: 'resolve_blocker',
          arguments: {
            workspaceId: primaryWs.id,
            taskId: beAssignedSubtask.id,
            blockerId: blocker.id,
          },
        })) as { isError?: boolean; content: Array<{ text?: string }> };
        assert.equal(denyResolve.isError, true);
        assert.match(denyResolve.content[0]?.text ?? '', /^FORBIDDEN:/);
      });

      // PIC (PO) resolves blocker cleanly
      await withMcpClient(poToken, async (poClient) => {
        const resolved = parseToolJson<TaskBlocker>(
          (await poClient.callTool({
            name: 'resolve_blocker',
            arguments: {
              workspaceId: primaryWs.id,
              taskId: beAssignedSubtask.id,
              blockerId: blocker.id,
              resolutionNote: 'Confirmed exponential backoff 3x',
            },
          })) as never,
        );
        assert.ok(resolved.resolvedAt);
      });

      // 2. Acceptance Criterion check by assigned Dev vs unauthorized FE Dev
      await withMcpClient(devFeToken, async (feClient) => {
        const denyCheck = (await feClient.callTool({
          name: 'mark_acceptance_check',
          arguments: {
            workspaceId: primaryWs.id,
            subtaskId: beAssignedSubtask.id,
            criterionId: criterion1.id,
            checked: true,
          },
        })) as { isError?: boolean; content: Array<{ text?: string }> };
        assert.equal(denyCheck.isError, true);
        assert.match(denyCheck.content[0]?.text ?? '', /^FORBIDDEN:/);
      });

      const checked = parseToolJson<SubtaskAcceptanceChecksResponse>(
        (await client.callTool({
          name: 'mark_acceptance_check',
          arguments: {
            workspaceId: primaryWs.id,
            subtaskId: beAssignedSubtask.id,
            criterionId: criterion1.id,
            checked: true,
          },
        })) as never,
      );
      assert.equal(checked.checks.length, 1);
      assert.equal(checked.checks[0].acceptanceCriterionId, criterion1.id);

      // 3. Subtask status transitions (reject parent task, reject Dev direct done, allow todo->in_progress->in_review)
      const parentRejected = (await client.callTool({
        name: 'update_subtask_status',
        arguments: {
          workspaceId: primaryWs.id,
          subtaskId: allowedFeature.id,
          status: 'in_review',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(parentRejected.isError, true);
      assert.match(parentRejected.content[0]?.text ?? '', /^BAD_REQUEST:/);

      const directDoneRejected = (await client.callTool({
        name: 'update_subtask_status',
        arguments: {
          workspaceId: primaryWs.id,
          subtaskId: beAssignedSubtask.id,
          status: 'done',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(directDoneRejected.isError, true);
      assert.match(directDoneRejected.content[0]?.text ?? '', /^FORBIDDEN:/);

      const inProgress = parseToolJson<Task>(
        (await client.callTool({
          name: 'update_subtask_status',
          arguments: {
            workspaceId: primaryWs.id,
            subtaskId: beAssignedSubtask.id,
            status: 'in_progress',
          },
        })) as never,
      );
      assert.equal(inProgress.status, 'in_progress');

      const inReview = parseToolJson<Task>(
        (await client.callTool({
          name: 'update_subtask_status',
          arguments: {
            workspaceId: primaryWs.id,
            subtaskId: beAssignedSubtask.id,
            status: 'in_review',
          },
        })) as never,
      );
      assert.equal(inReview.status, 'in_review');
    });

    // QA requests changes with missing reviewNotes -> BAD_REQUEST, then with reviewNotes -> changes_requested
    await withMcpClient(qaToken, async (qaClient) => {
      const noNotes = (await qaClient.callTool({
        name: 'update_subtask_status',
        arguments: {
          workspaceId: primaryWs.id,
          subtaskId: beAssignedSubtask.id,
          status: 'changes_requested',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(noNotes.isError, true);
      assert.match(noNotes.content[0]?.text ?? '', /^BAD_REQUEST:/);

      const changesReq = parseToolJson<Task>(
        (await qaClient.callTool({
          name: 'update_subtask_status',
          arguments: {
            workspaceId: primaryWs.id,
            subtaskId: beAssignedSubtask.id,
            status: 'changes_requested',
            reviewNotes: 'Handle empty signature header cleanly',
          },
        })) as never,
      );
      assert.equal(changesReq.status, 'changes_requested');
    });

    // Verify atomic MCP audit trail on task_activity
    const taskAuditRows = await TaskActivityModel.findAll({
      where: { workspaceId: primaryWs.id, taskId: beAssignedSubtask.id },
    });
    const mcpActions = new Set(
      taskAuditRows
        .filter((row) => row.metadataJson?.via === 'mcp' && row.metadataJson?.actorType === 'agent')
        .map((row) => row.action),
    );
    assert.ok(mcpActions.has('subtask.comment_added'));
    assert.ok(mcpActions.has('subtask.blocker_opened'));
    assert.ok(mcpActions.has('subtask.blocker_resolved'));
    assert.ok(mcpActions.has('subtask.acceptance_checked'));
    assert.ok(mcpActions.has('subtask.status_updated'));
  });

  test('submit_readiness_review, record_bug_resolution, and add_bug_evidence_link enforce ownership & audit (AC-8.1, AC-8.3)', async () => {
    await withMcpClient(devBeToken, async (devClient) => {
      // Readiness review on allowedFeature succeeds
      const review = parseToolJson<FeatureReadinessReview>(
        (await devClient.callTool({
          name: 'submit_readiness_review',
          arguments: {
            workspaceId: primaryWs.id,
            featureTaskId: allowedFeature.id,
            recommendation: 'ready',
            notes: 'API contract and signature test vectors reviewed and feasible.',
          },
        })) as never,
      );
      assert.equal(review.reviewerRole, 'dev');
      assert.equal(review.recommendation, 'ready');

      // Readiness review on unrelated otherFeature fails FORBIDDEN
      const unrelatedReview = (await devClient.callTool({
        name: 'submit_readiness_review',
        arguments: {
          workspaceId: primaryWs.id,
          featureTaskId: otherFeature.id,
          recommendation: 'ready',
          notes: 'Not assigned',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(unrelatedReview.isError, true);
      assert.match(unrelatedReview.content[0]?.text ?? '', /^FORBIDDEN:/);

      // Bug not in_progress/reopened returns CONFLICT
      const notInProgress = (await devClient.callTool({
        name: 'record_bug_resolution',
        arguments: {
          workspaceId: primaryWs.id,
          bugId: openBug.id,
          candidateFingerprint: 'commit:abc123',
          resolutionNotes: 'Attempt on open bug',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(notInProgress.isError, true);
      assert.match(notInProgress.content[0]?.text ?? '', /^CONFLICT:/);

      // Assigned Dev resolves inProgressBug with HTTPS evidence link
      const resolution = parseToolJson<BugResolutionEvent>(
        (await devClient.callTool({
          name: 'record_bug_resolution',
          arguments: {
            workspaceId: primaryWs.id,
            bugId: inProgressBug.id,
            candidateFingerprint: 'commit:23529e38',
            resolutionNotes: 'Normalized SHA-256 signature comparison to lowercase.',
            evidenceLinks: [
              { url: 'https://github.com/oneilreyand/qlickhub/pull/202', label: 'Fix PR' },
            ],
          },
        })) as never,
      );
      assert.equal(resolution.sequence, 1);

      const updatedBug = await BugModel.findByPk(inProgressBug.id);
      assert.equal(updatedBug?.status, 'resolved');
    });

    // Unassigned FE Dev cannot resolve another Dev's Bug
    await withMcpClient(devFeToken, async (feClient) => {
      const denyBug = (await feClient.callTool({
        name: 'record_bug_resolution',
        arguments: {
          workspaceId: primaryWs.id,
          bugId: openBug.id,
          candidateFingerprint: 'commit:999',
          resolutionNotes: 'Unauthorized',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(denyBug.isError, true);
      assert.match(denyBug.content[0]?.text ?? '', /^FORBIDDEN:/);
    });

    // QA attaches standalone triage evidence link with BugActivity audit
    await withMcpClient(qaToken, async (qaClient) => {
      const evidence = parseToolJson<BugEvidenceLink>(
        (await qaClient.callTool({
          name: 'add_bug_evidence_link',
          arguments: {
            workspaceId: primaryWs.id,
            bugId: openBug.id,
            url: 'https://github.com/oneilreyand/qlickhub/actions/runs/1',
            label: 'Failing trace',
          },
        })) as never,
      );
      assert.equal(evidence.evidenceStage, 'triage');
    });

    const readinessAudit = await TaskActivityModel.findOne({
      where: {
        workspaceId: primaryWs.id,
        taskId: allowedFeature.id,
        action: 'feature.readiness.review_recorded',
      },
    });
    assert.equal(readinessAudit?.metadataJson?.actorType, 'agent');
    assert.equal(readinessAudit?.metadataJson?.via, 'mcp');
    assert.equal(readinessAudit?.metadataJson?.clientId, clientId);

    const bugAudits = await BugActivityModel.findAll({
      where: { workspaceId: primaryWs.id, bugId: [inProgressBug.id, openBug.id] },
    });
    assert.ok(bugAudits.length >= 2);
    for (const act of bugAudits) {
      assert.equal(act.metadata?.actorType, 'agent');
      assert.equal(act.metadata?.via, 'mcp');
      assert.equal(act.metadata?.clientId, clientId);
    }
  });

  test('archived Workspaces block writes and get_my_work_queue at service boundary without leaking nonmember workspaces', async () => {
    await withMcpClient(devBeToken, async (client) => {
      const archivedWrite = (await client.callTool({
        name: 'add_comment',
        arguments: {
          workspaceId: archivedWs.id,
          taskId: archivedFeature.id,
          body: 'Cannot write in archived Workspace',
        },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(archivedWrite.isError, true);
      assert.match(archivedWrite.content[0]?.text ?? '', /^CONFLICT:/);
      assert.equal(await TaskCommentModel.count({ where: { workspaceId: archivedWs.id } }), 0);

      const archivedQueue = (await client.callTool({
        name: 'get_my_work_queue',
        arguments: { workspaceId: archivedWs.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(archivedQueue.isError, true);
      assert.match(archivedQueue.content[0]?.text ?? '', /^CONFLICT:/);

      const nonMemberQueue = (await client.callTool({
        name: 'get_my_work_queue',
        arguments: { workspaceId: otherWs.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(nonMemberQueue.isError, true);
      assert.match(nonMemberQueue.content[0]?.text ?? '', /^FORBIDDEN:/);
      assert.ok(!(nonMemberQueue.content[0]?.text ?? '').includes(otherWs.name));
    });
  });
});
