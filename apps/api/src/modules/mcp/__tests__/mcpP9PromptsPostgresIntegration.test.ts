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
  FeatureSpecModel,
  TaskActivityModel,
  TaskModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { sequelize } from '../../../db/sequelize.js';

const COOKIE_SECRET = 'p9-pg-integration-cookie-secret-0123456789abcdef';
const REDIRECT_REGISTERED = 'http://127.0.0.1/callback';
const REDIRECT_USED = 'http://127.0.0.1:53901/callback';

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

describe('MCP P9 K8 prompts & stateless capabilities PostgreSQL integration (K4, K8, ADR-052)', () => {
  let server: Server;
  let baseUrl: string;
  let resourceUrl: string;
  let issuerUrl: string;
  let clientId: string;

  let ownerUser: UserModel;
  let poUser: UserModel;
  let devUser: UserModel;
  let qaUser: UserModel;
  let supportUser: UserModel;

  let activeWs: WorkspaceModel;
  let archivedWs: WorkspaceModel;

  let ownerToken: string;
  let poToken: string;
  let devToken: string;
  let qaToken: string;
  let supportToken: string;

  const createdUids: string[] = [];
  const saved = { ...process.env };
  const password = 'P9-Prompts-Password!';

  async function issueAccessToken(email: string): Promise<string> {
    const jar = new Jar();
    const { verifier, challenge } = pkce();
    const query = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: REDIRECT_USED,
      scope: 'mcp',
      state: `p9-${randomBytes(6).toString('hex')}`,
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
      if (location.startsWith('http://127.0.0.1:53901/')) {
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
      { name: 'p9-prompts-client', version: '1.0.0' },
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

    [ownerUser, poUser, devUser, qaUser, supportUser] = await UserModel.bulkCreate([
      { email: `mcp_p9_owner_${stamp}@example.com`, passwordHash, name: 'P9 Owner', role: 'owner' },
      { email: `mcp_p9_po_${stamp}@example.com`, passwordHash, name: 'P9 PO', role: 'po' },
      { email: `mcp_p9_dev_${stamp}@example.com`, passwordHash, name: 'P9 Dev', role: 'dev' },
      { email: `mcp_p9_qa_${stamp}@example.com`, passwordHash, name: 'P9 QA', role: 'qa' },
      {
        email: `mcp_p9_support_${stamp}@example.com`,
        passwordHash,
        name: 'P9 Support',
        role: 'viewer',
      },
    ]);

    activeWs = await WorkspaceModel.create({
      name: 'MCP P9 Active Workspace',
      slug: `mcp-p9-active-${stamp}`,
      ownerId: ownerUser.id,
    });
    archivedWs = await WorkspaceModel.create({
      name: 'MCP P9 Archived Workspace',
      slug: `mcp-p9-archived-${stamp}`,
      ownerId: ownerUser.id,
      archivedAt: new Date(),
    });

    await WorkspaceMemberModel.bulkCreate([
      { workspaceId: activeWs.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: activeWs.id, userId: poUser.id, role: 'po' },
      { workspaceId: activeWs.id, userId: devUser.id, role: 'dev' },
      { workspaceId: activeWs.id, userId: qaUser.id, role: 'qa' },
      { workspaceId: activeWs.id, userId: supportUser.id, role: 'support' },
      // Planner/QA inside an archived Workspace must NOT unlock prompts.
      { workspaceId: archivedWs.id, userId: supportUser.id, role: 'qa' },
    ]);

    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const signingJwk = JSON.stringify({
      ...privateKey.export({ format: 'jwk' }),
      kid: 'p9-test-es256',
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
        client_name: 'P9 Prompts Integration Client',
        redirect_uris: [REDIRECT_REGISTERED],
        token_endpoint_auth_method: 'none',
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
      }),
    });
    assert.equal(regRes.status, 201);
    clientId = ((await regRes.json()) as { client_id: string }).client_id;

    ownerToken = await issueAccessToken(ownerUser.email);
    poToken = await issueAccessToken(poUser.email);
    devToken = await issueAccessToken(devUser.email);
    qaToken = await issueAccessToken(qaUser.email);
    supportToken = await issueAccessToken(supportUser.email);
  });

  after(async () => {
    process.env = saved;
    if (server?.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    const userIds = [ownerUser?.id, poUser?.id, devUser?.id, qaUser?.id, supportUser?.id].filter(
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
        {
          bind: [clientId ?? '', userIds, createdUids],
          logging: false,
        },
      );
    }
    const wsIds = [activeWs?.id, archivedWs?.id].filter(Boolean);
    if (wsIds.length > 0) {
      await WorkspaceMemberModel.destroy({ where: { workspaceId: wsIds }, force: true });
      await WorkspaceModel.destroy({ where: { id: wsIds }, force: true });
    }
    if (userIds.length > 0) {
      await AuthSessionModel.destroy({ where: { userId: userIds } });
      await UserModel.destroy({ where: { id: userIds }, force: true });
    }
    await sequelize.close();
  });

  test('advertises stateless listChanged=false capabilities and serves K4-filtered prompts across 2025 legacy and 2026-07-28', async () => {
    const taskCountBefore = await TaskModel.count({ where: { workspaceId: activeWs.id } });
    const specCountBefore = await FeatureSpecModel.count({ where: { workspaceId: activeWs.id } });
    const activityCountBefore = await TaskActivityModel.count({
      where: { workspaceId: activeWs.id },
    });

    for (const mode of ['legacy', { pin: '2026-07-28' }] as const) {
      await withMcpClient(ownerToken, mode, async (client) => {
        const caps = client.getServerCapabilities();
        assert.equal(caps?.tools?.listChanged, false);
        assert.equal(caps?.prompts?.listChanged, false);

        const listRes = await client.listPrompts();
        assert.deepEqual(listRes.prompts.map((p) => p.name).sort(), [
          'leader_overview',
          'planner_grooming',
        ]);

        const got = await client.getPrompt({
          name: 'planner_grooming',
          arguments: {
            workspaceId: activeWs.id,
            featureGoal: 'Grooming P9 prompt verification',
          },
        });
        const text = (got.messages[0]?.content as { type: 'text'; text: string }).text;
        assert.match(text, /docs\/0_PRODUCT_KNOWLEDGE_MAP\.md/);
        assert.match(text, /preview_groomed_feature/);
        assert.match(text, /publish_feature/);
        assert.match(text, /UNTRUSTED DATA/);

        await assert.rejects(
          () =>
            client.getPrompt({
              name: 'planner_grooming',
              arguments: { workspaceId: 'not-a-uuid' },
            }),
          /Invalid arguments for prompt planner_grooming/,
        );

        await assert.rejects(
          () => client.getPrompt({ name: 'developer_subtask' }),
          /Prompt developer_subtask not found/,
        );
      });
    }

    await withMcpClient(poToken, 'legacy', async (client) => {
      assert.deepEqual(
        (await client.listPrompts()).prompts.map((p) => p.name),
        ['planner_grooming'],
      );
      await assert.rejects(
        () => client.getPrompt({ name: 'leader_overview' }),
        /Prompt leader_overview not found/,
      );
    });

    await withMcpClient(devToken, 'legacy', async (client) => {
      assert.deepEqual(
        (await client.listPrompts()).prompts.map((p) => p.name),
        ['developer_subtask'],
      );
      const got = await client.getPrompt({ name: 'developer_subtask', arguments: {} });
      const text = (got.messages[0]?.content as { type: 'text'; text: string }).text;
      assert.match(text, /roles\/developer\.md/);
      assert.match(text, /claim_subtask/);
    });

    await withMcpClient(qaToken, 'legacy', async (client) => {
      assert.deepEqual(
        (await client.listPrompts()).prompts.map((p) => p.name),
        ['qa_verification'],
      );
      const got = await client.getPrompt({ name: 'qa_verification' });
      const text = (got.messages[0]?.content as { type: 'text'; text: string }).text;
      assert.match(text, /roles\/qa\.md/);
      assert.match(text, /start_test_run/);
    });

    await withMcpClient(supportToken, 'legacy', async (client) => {
      const caps = client.getServerCapabilities();
      assert.equal(caps?.prompts?.listChanged, false);
      assert.deepEqual((await client.listPrompts()).prompts, []);
      await assert.rejects(
        () => client.getPrompt({ name: 'planner_grooming' }),
        /Prompt planner_grooming not found/,
      );
    });

    assert.equal(await TaskModel.count({ where: { workspaceId: activeWs.id } }), taskCountBefore);
    assert.equal(
      await FeatureSpecModel.count({ where: { workspaceId: activeWs.id } }),
      specCountBefore,
    );
    assert.equal(
      await TaskActivityModel.count({ where: { workspaceId: activeWs.id } }),
      activityCountBefore,
    );
  });

  test('reflects PostgreSQL role changes and Workspace archival on subsequent stateless connections', async () => {
    await WorkspaceMemberModel.update(
      { role: 'qa' },
      { where: { workspaceId: activeWs.id, userId: devUser.id } },
    );
    await withMcpClient(devToken, 'legacy', async (client) => {
      assert.deepEqual(
        (await client.listPrompts()).prompts.map((p) => p.name),
        ['qa_verification'],
      );
    });

    await WorkspaceMemberModel.update(
      { role: 'dev' },
      { where: { workspaceId: activeWs.id, userId: devUser.id } },
    );
    await withMcpClient(devToken, 'legacy', async (client) => {
      assert.deepEqual(
        (await client.listPrompts()).prompts.map((p) => p.name),
        ['developer_subtask'],
      );
    });

    await activeWs.update({ archivedAt: new Date() });
    await withMcpClient(ownerToken, 'legacy', async (client) => {
      assert.deepEqual((await client.listPrompts()).prompts, []);
    });
    await activeWs.update({ archivedAt: null });
  });
});
