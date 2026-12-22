import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, randomBytes } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import bcrypt from 'bcryptjs';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createApp } from '../../../app.js';
import { env } from '../../../config/env.js';
import {
  AuthSessionModel,
  TaskModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { sequelize } from '../../../db/sequelize.js';

const COOKIE_SECRET = 'p1b-pg-integration-cookie-secret-0123456789abcdef';
const REDIRECT_REGISTERED = 'http://127.0.0.1/callback';
const REDIRECT_USED = 'http://127.0.0.1:52345/callback';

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

describe('MCP P1b /mcp resource server, K4 tools & PostgreSQL RBAC integration (AUTH-001, TEST-001)', () => {
  let server: Server;
  let baseUrl: string;
  let resourceUrl: string;
  let issuerUrl: string;
  let ownerUser: UserModel;
  let devUser: UserModel;
  let memberWs: WorkspaceModel;
  let otherWs: WorkspaceModel;
  let expiredWs: WorkspaceModel;
  let archivedWs: WorkspaceModel;
  let clientId: string;
  let ownerAccessToken: string;
  let devAccessToken: string;
  const createdUids: string[] = [];
  const saved = { ...process.env };
  const password = 'P1b-OAuth-Password!';

  async function issueAccessToken(email: string): Promise<string> {
    const jar = new Jar();
    const { verifier, challenge } = pkce();
    const query = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: REDIRECT_USED,
      scope: 'mcp',
      state: `p1b-${randomBytes(6).toString('hex')}`,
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
      if (location.startsWith('http://127.0.0.1:52345/')) {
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
    mode: 'legacy' | { pin: '2026-07-28' },
    fn: (client: Client) => Promise<T>,
  ): Promise<T> {
    const client = new Client(
      { name: 'p1b-integration-client', version: '1.0.0' },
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

    const stamp = Date.now();
    const passwordHash = await bcrypt.hash(password, 4);
    ownerUser = await UserModel.create({
      email: `mcp_p1b_owner_${stamp}@example.com`,
      passwordHash,
      name: 'MCP P1b Owner',
      role: 'owner',
    });
    devUser = await UserModel.create({
      email: `mcp_p1b_dev_${stamp}@example.com`,
      passwordHash,
      name: 'MCP P1b Dev',
      role: 'dev',
    });

    memberWs = await WorkspaceModel.create({
      name: 'MCP P1b Shared Workspace',
      slug: `mcp-p1b-shared-${stamp}`,
      ownerId: ownerUser.id,
    });
    otherWs = await WorkspaceModel.create({
      name: 'MCP P1b Secret Owner Workspace',
      slug: `mcp-p1b-other-${stamp}`,
      ownerId: ownerUser.id,
    });
    expiredWs = await WorkspaceModel.create({
      name: 'MCP P1b Expired Membership Workspace',
      slug: `mcp-p1b-expired-${stamp}`,
      ownerId: ownerUser.id,
    });
    archivedWs = await WorkspaceModel.create({
      name: 'MCP P1b Archived Workspace',
      slug: `mcp-p1b-archived-${stamp}`,
      ownerId: ownerUser.id,
      archivedAt: new Date(),
    });

    await WorkspaceMemberModel.bulkCreate([
      { workspaceId: memberWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: memberWs.id, userId: devUser.id, role: 'dev' },
      { workspaceId: otherWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: expiredWs.id, userId: ownerUser.id, role: 'owner' },
      {
        workspaceId: expiredWs.id,
        userId: devUser.id,
        role: 'dev',
        expiresAt: new Date(Date.now() - 60_000),
      },
      { workspaceId: archivedWs.id, userId: ownerUser.id, role: 'owner' },
      // Planner role ONLY inside an archived Workspace must NOT expose list_my_planner_workspaces.
      { workspaceId: archivedWs.id, userId: devUser.id, role: 'po' },
    ]);

    await TaskModel.create({
      workspaceId: memberWs.id,
      title: 'MCP P1b Feature Item',
      reporterId: ownerUser.id,
      status: 'todo',
    });

    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const signingJwk = JSON.stringify({
      ...privateKey.export({ format: 'jwk' }),
      kid: 'p1b-test-es256',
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
        client_name: 'P1b Integration Client',
        redirect_uris: [REDIRECT_REGISTERED],
        token_endpoint_auth_method: 'none',
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
      }),
    });
    assert.equal(regRes.status, 201);
    clientId = ((await regRes.json()) as { client_id: string }).client_id;

    const ownerSessionsBefore = await AuthSessionModel.count({ where: { userId: ownerUser.id } });
    const devSessionsBefore = await AuthSessionModel.count({ where: { userId: devUser.id } });

    ownerAccessToken = await issueAccessToken(ownerUser.email);
    devAccessToken = await issueAccessToken(devUser.email);

    // SP-4: OAuth password login & MCP requests must not consume web AuthSession quota.
    assert.equal(
      await AuthSessionModel.count({ where: { userId: ownerUser.id } }),
      ownerSessionsBefore,
    );
    assert.equal(
      await AuthSessionModel.count({ where: { userId: devUser.id } }),
      devSessionsBefore,
    );
  });

  after(async () => {
    process.env = saved;
    if (server?.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    const userIds = [ownerUser?.id, devUser?.id].filter(Boolean);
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
    const wsIds = [memberWs?.id, otherWs?.id, expiredWs?.id, archivedWs?.id].filter(Boolean);
    if (wsIds.length > 0) {
      await TaskModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkspaceMemberModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkspaceModel.destroy({ where: { id: wsIds }, force: true });
    }
    if (userIds.length > 0) {
      await AuthSessionModel.destroy({ where: { userId: userIds } });
      await UserModel.destroy({ where: { id: userIds }, force: true });
    }
    await sequelize.close();
  });

  test('RFC 9728 metadata points clients to /oauth and unauthenticated /mcp returns 401 bearer challenge', async () => {
    const metaA = await fetch(`${baseUrl}/.well-known/oauth-protected-resource/mcp`);
    const metaB = await fetch(`${baseUrl}/.well-known/oauth-protected-resource`);
    assert.equal(metaA.status, 200);
    assert.equal(metaB.status, 200);
    const body = (await metaA.json()) as {
      resource: string;
      authorization_servers: string[];
      scopes_supported: string[];
    };
    assert.equal(body.resource, resourceUrl);
    assert.deepEqual(body.authorization_servers, [issuerUrl]);
    assert.deepEqual(body.scopes_supported, ['mcp']);
    assert.deepEqual(await metaB.json(), body);

    const unauth = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    assert.equal(unauth.status, 401);
    assert.match(
      unauth.headers.get('www-authenticate') ?? '',
      new RegExp(`resource_metadata="${baseUrl}/\\.well-known/oauth-protected-resource/mcp"`),
    );
  });

  test('owner sees all 118 P1b+P2+P3+P6+P7+P8a+P8b+P11+P12+P13a+P13b+P15+P16+KD-P2+KD-P3 tools (no Dev/QA-only tools), reads profile/workspaces/queue, and excludes archived planner workspaces (2025 legacy + 2026-07-28)', async () => {
    for (const mode of ['legacy', { pin: '2026-07-28' }] as const) {
      await withMcpClient(ownerAccessToken, mode, async (client) => {
        const listed = await client.listTools();
        const names = listed.tools.map((t) => t.name).sort();
        assert.deepEqual(names, [
          'add_bug_evidence_link',
          'add_comment',
          'add_my_time_off',
          'add_qa_document_version',
          'add_task_link',
          'add_ticket_note',
          'answer_spec_question',
          'apply_feature_spec',
          'archive_folder',
          'bulk_correct_task_requirements',
          'check_assignment_conflict',
          'clarify_readiness_finding',
          'complete_task',
          'convert_ticket_to_bug',
          'create_acceptance_criterion',
          'create_bug',
          'create_feature_spec',
          'create_folder',
          'create_qa_document',
          'create_readiness_finding',
          'create_requirement',
          'create_requirement_test_case',
          'create_subtask',
          'create_task',
          'create_task_relation',
          'create_ticket',
          'find_available_assignees',
          'get_acceptance_checks',
          'get_bug',
          'get_bug_retest_history',
          'get_bug_triage_options',
          'get_delivery_trace',
          'get_effort_baseline',
          'get_feature',
          'get_feature_handoffs',
          'get_feature_readiness',
          'get_feature_spec',
          'get_leader_blockers',
          'get_leader_digest',
          'get_leader_feature',
          'get_leader_flow',
          'get_leader_pipeline',
          'get_leader_quality',
          'get_leader_quality_board',
          'get_leader_team_report',
          'get_leader_timeline',
          'get_leader_workload',
          'get_my_capacity',
          'get_my_profile',
          'get_my_work_queue',
          'get_my_work_report',
          'get_product_brief',
          'get_qa_assurance_rollout',
          'get_qa_document',
          'get_release',
          'get_requirement',
          'get_requirements_with_ac',
          'get_subtask',
          'get_task_activity',
          'get_ticket',
          'get_work_calendar',
          'get_workspace',
          'get_workspace_traceability',
          'link_ticket_bug',
          'list_acceptance_criteria',
          'list_blockers',
          'list_bug_activity',
          'list_bugs',
          'list_comments',
          'list_feature_folders',
          'list_feature_specs',
          'list_my_bugs',
          'list_my_planner_workspaces',
          'list_my_workspaces',
          'list_notifications',
          'list_qa_documents',
          'list_readiness_findings',
          'list_releases',
          'list_requirement_test_cases',
          'list_requirements',
          'list_spec_questions',
          'list_subtasks',
          'list_task_attachments',
          'list_task_links',
          'list_task_relations',
          'list_tasks',
          'list_tickets',
          'list_workspace_activities',
          'mark_acceptance_check',
          'mark_all_notifications_read',
          'mark_notification_read',
          'move_folder',
          'move_task',
          'open_blocker',
          'preview_groomed_feature',
          'publish_feature',
          'reassign_subtask',
          'release_subtask',
          'remind_po',
          'reopen_bug',
          'resolve_blocker',
          'resolve_readiness_finding',
          'triage_bug',
          'triage_readiness_finding',
          'update_acceptance_criterion',
          'update_bug',
          'update_bug_kpi_fields',
          'update_comment',
          'update_feature_spec_section',
          'update_folder',
          'update_my_capacity',
          'update_product_brief',
          'update_requirement',
          'update_requirement_test_case',
          'update_subtask_status',
          'update_task',
          'update_task_link',
          'update_ticket_status',
        ]);

        const profile = parseToolJson<{ id: string; name: string; email: string }>(
          (await client.callTool({ name: 'get_my_profile', arguments: {} })) as never,
        );
        assert.deepEqual(profile, {
          id: ownerUser.id,
          name: 'MCP P1b Owner',
          email: ownerUser.email,
        });

        const allWs = parseToolJson<
          Array<{ id: string; name: string; role: string; archived: boolean }>
        >((await client.callTool({ name: 'list_my_workspaces', arguments: {} })) as never);
        const byId = new Map(allWs.map((w) => [w.id, w]));
        assert.equal(byId.get(memberWs.id)?.archived, false);
        assert.equal(byId.get(otherWs.id)?.archived, false);
        assert.equal(byId.get(archivedWs.id)?.archived, true);

        const plannerWs = parseToolJson<Array<{ id: string; name: string; role: string }>>(
          (await client.callTool({ name: 'list_my_planner_workspaces', arguments: {} })) as never,
        );
        const plannerIds = plannerWs.map((w) => w.id);
        assert.ok(plannerIds.includes(memberWs.id));
        assert.ok(plannerIds.includes(otherWs.id));
        assert.ok(!plannerIds.includes(archivedWs.id), 'archived workspace must be excluded');

        const queue = parseToolJson<{
          workspaceId: string;
          membershipRole: string;
          queueRole: string;
          buckets: unknown[];
        }>(
          (await client.callTool({
            name: 'get_my_work_queue',
            arguments: { workspaceId: memberWs.id },
          })) as never,
        );
        assert.equal(queue.workspaceId, memberWs.id);
        assert.equal(queue.membershipRole, 'owner');
        assert.equal(queue.queueRole, 'planner');
        assert.ok(Array.isArray(queue.buckets));

        const invalidUuid = (await client.callTool({
          name: 'get_my_work_queue',
          arguments: { workspaceId: 'not-a-uuid' },
        })) as { isError?: boolean; content: Array<{ text?: string }> };
        assert.equal(invalidUuid.isError, true);
        assert.match(
          invalidUuid.content[0]?.text ?? '',
          /Input validation error:.*workspaceId|^BAD_REQUEST:/,
        );
      });
    }
  });

  test('dev sees K4-filtered tools (shared + developer readiness), excludes other/expired workspaces, and refuses nonmember workspace access cleanly', async () => {
    await withMcpClient(devAccessToken, 'legacy', async (client) => {
      const names = (await client.listTools()).tools.map((t) => t.name).sort();
      assert.deepEqual(names, [
        'add_comment',
        'add_my_time_off',
        'claim_subtask',
        'clarify_readiness_finding',
        'complete_task',
        'create_bug',
        'create_readiness_finding',
        'get_acceptance_checks',
        'get_bug',
        'get_bug_retest_history',
        'get_delivery_trace',
        'get_developer_readiness',
        'get_effort_baseline',
        'get_feature',
        'get_feature_handoffs',
        'get_feature_readiness',
        'get_my_capacity',
        'get_my_profile',
        'get_my_work_queue',
        'get_my_work_report',
        'get_product_brief',
        'get_qa_assurance_rollout',
        'get_qa_document',
        'get_release',
        'get_requirement',
        'get_requirements_with_ac',
        'get_subtask',
        'get_task_activity',
        'get_work_calendar',
        'get_workspace',
        'get_workspace_traceability',
        'list_acceptance_criteria',
        'list_blockers',
        'list_bug_activity',
        'list_bugs',
        'list_comments',
        'list_feature_specs',
        'list_my_bugs',
        'list_my_workspaces',
        'list_notifications',
        'list_qa_documents',
        'list_readiness_findings',
        'list_releases',
        'list_requirement_test_cases',
        'list_requirements',
        'list_spec_questions',
        'list_subtasks',
        'list_task_attachments',
        'list_task_links',
        'list_task_relations',
        'list_tasks',
        'list_workspace_activities',
        'mark_acceptance_check',
        'mark_all_notifications_read',
        'mark_notification_read',
        'open_blocker',
        'record_bug_resolution',
        'resolve_blocker',
        'submit_readiness_review',
        'triage_readiness_finding',
        'update_bug',
        'update_comment',
        'update_my_capacity',
        'update_subtask_status',
        'update_task',
      ]);

      const workspaces = parseToolJson<Array<{ id: string; name: string; role: string }>>(
        (await client.callTool({ name: 'list_my_workspaces', arguments: {} })) as never,
      );
      const ids = workspaces.map((w) => w.id);
      assert.ok(ids.includes(memberWs.id));
      assert.ok(!ids.includes(otherWs.id), 'nonmember workspace must not appear');
      assert.ok(!ids.includes(expiredWs.id), 'expired membership workspace must not appear');

      const allowedQueue = parseToolJson<{
        workspaceId: string;
        membershipRole: string;
        queueRole: string;
        buckets: unknown[];
      }>(
        (await client.callTool({
          name: 'get_my_work_queue',
          arguments: { workspaceId: memberWs.id },
        })) as never,
      );
      assert.equal(allowedQueue.workspaceId, memberWs.id);
      assert.equal(allowedQueue.membershipRole, 'dev');
      assert.equal(allowedQueue.queueRole, 'developer');
      assert.ok(Array.isArray(allowedQueue.buckets));

      const denied = (await client.callTool({
        name: 'get_my_work_queue',
        arguments: { workspaceId: otherWs.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(denied.isError, true);
      const deniedMsg = denied.content[0]?.text ?? '';
      assert.match(deniedMsg, /^FORBIDDEN:/);
      assert.ok(!deniedMsg.includes(otherWs.name), 'must not leak nonmember workspace title');
    });
  });

  test('live role changes, offboarding, and token revocation take effect immediately on persisted PostgreSQL state', async () => {
    // 1. Promote devUser to 'po' in memberWs -> K4 immediately exposes list_my_planner_workspaces.
    await WorkspaceMemberModel.update(
      { role: 'po' },
      { where: { workspaceId: memberWs.id, userId: devUser.id } },
    );
    await withMcpClient(devAccessToken, 'legacy', async (client) => {
      const names = (await client.listTools()).tools.map((t) => t.name);
      assert.ok(names.includes('list_my_planner_workspaces'));
    });

    // 2. Downgrade devUser back to 'dev' -> list_my_planner_workspaces disappears with same token.
    await WorkspaceMemberModel.update(
      { role: 'dev' },
      { where: { workspaceId: memberWs.id, userId: devUser.id } },
    );
    await withMcpClient(devAccessToken, 'legacy', async (client) => {
      const names = (await client.listTools()).tools.map((t) => t.name);
      assert.ok(!names.includes('list_my_planner_workspaces'));
    });

    // 3. Remove devUser from memberWs -> same access token is refused by service authorization.
    await WorkspaceMemberModel.destroy({
      where: { workspaceId: memberWs.id, userId: devUser.id },
      force: true,
    });
    await withMcpClient(devAccessToken, 'legacy', async (client) => {
      const afterOffboard = (await client.callTool({
        name: 'get_my_work_queue',
        arguments: { workspaceId: memberWs.id },
      })) as { isError?: boolean; content: Array<{ text?: string }> };
      assert.equal(afterOffboard.isError, true);
      assert.match(afterOffboard.content[0]?.text ?? '', /^FORBIDDEN:/);
    });

    // 4. Revoke ownerAccessToken via /oauth/token/revocation -> immediate 401 invalid_token on /mcp.
    const revokeRes = await fetch(`${baseUrl}/oauth/token/revocation`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: ownerAccessToken, client_id: clientId }),
    });
    assert.equal(revokeRes.status, 200);

    const postRevoke = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${ownerAccessToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    assert.equal(postRevoke.status, 401);
    assert.match(postRevoke.headers.get('www-authenticate') ?? '', /error="invalid_token"/);
  });
});
