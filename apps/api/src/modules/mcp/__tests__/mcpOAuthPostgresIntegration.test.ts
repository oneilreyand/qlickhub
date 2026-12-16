import assert from 'node:assert/strict';
import { createHash, createHmac, generateKeyPairSync, randomBytes, randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import bcrypt from 'bcryptjs';
import { QueryTypes, Sequelize } from 'sequelize';
import { createApp } from '../../../app.js';
import { env } from '../../../config/env.js';
import { AuthSessionModel, UserModel } from '../../../db/models/index.js';
import { sequelize } from '../../../db/sequelize.js';
import { PostgresRateLimiter } from '../../../http/middleware/postgresRateLimiter.js';
import { createMcpRateLimiter } from '../../../http/middleware/rateLimit.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';
import { createMcpAuthServer } from '../mcpAuthServer.js';
import { McpOidcPostgresAdapter } from '../mcpOidcPostgresAdapter.js';

const COOKIE_SECRET = 'p1a-pg-integration-cookie-secret-0123456789abcdef';
const RATE_LIMIT_SECRET = 'p1a-pg-integration-rate-limit-secret-0123456789';
const REDIRECT_REGISTERED = 'http://127.0.0.1/callback';
const REDIRECT_USED = 'http://127.0.0.1:51234/callback';

class Jar {
  private cookies = new Map<string, string>();
  constructor(initial: Record<string, string> = {}) {
    for (const [k, v] of Object.entries(initial)) this.cookies.set(k, v);
  }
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
  assert.ok(match, 'expected hidden _csrf input in interaction HTML');
  return match[1];
}

const pkce = () => {
  const verifier = randomBytes(32).toString('base64url');
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') };
};

describe('MCP P1a OAuth 2.1 + PG store + distributed rate limit integration (DATA-007, TEST-001)', () => {
  let server: Server;
  let baseUrl: string;
  let resourceUrl: string;
  let issuerUrl: string;
  let signingJwk: string;
  let user: UserModel;
  let browserSessionId: string;
  let secondDatabase: Sequelize;
  const saved = { ...process.env };
  const password = 'P1a-OAuth-Password!';
  const createdRateLimitKeys: string[] = [];
  const createdClientIds: string[] = [];
  const createdUids: string[] = [];

  before(async () => {
    const target = new URL(env.DATABASE_URL);
    assert.equal(env.NODE_ENV, 'test');
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(target.hostname));
    assert.match(target.pathname, /test/);
    await sequelize.authenticate();

    const [migrated] = await sequelize.query<{ present: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM "SequelizeMeta" WHERE name = '20261215000108-create-mcp-oauth-store.cjs'
       ) AS present`,
      { type: QueryTypes.SELECT, logging: false },
    );
    assert.equal(migrated.present, true, 'Run canonical test migrations first');

    secondDatabase = new Sequelize(env.DATABASE_URL, {
      dialect: 'postgres',
      logging: false,
      pool: { min: 0, max: 2 },
    });
    await secondDatabase.authenticate();

    const stamp = Date.now();
    user = await UserModel.create({
      email: `mcp_p1a_${stamp}@example.com`,
      passwordHash: await bcrypt.hash(password, 4),
      name: 'MCP P1a Tester',
      role: 'dev',
    });
    browserSessionId = await sessionManager.createSession(
      user.id,
      'P1a Browser Fixture',
      '127.0.0.1',
    );

    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    signingJwk = JSON.stringify({ ...privateKey.export({ format: 'jwk' }), kid: 'p1a-test-es256' });

    const tmpApp = express();
    server = tmpApp.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const port = (server.address() as AddressInfo).port;
    await new Promise<void>((resolve) => server.close(() => resolve()));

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
  });

  after(async () => {
    process.env = saved;
    if (server?.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    if (user || createdClientIds.length > 0 || createdUids.length > 0) {
      await sequelize.query(
        `DELETE FROM public.mcp_oauth_store
         WHERE id = ANY($1::text[])
            OR payload->>'clientId' = ANY($1::text[])
            OR payload->>'accountId' = $2
            OR grant_id IN (
              SELECT id FROM public.mcp_oauth_store
              WHERE model = 'Grant' AND payload->>'accountId' = $2
            )
            OR uid = ANY($3::text[])
            OR id LIKE 'live-%'
            OR id LIKE 'trigger-%'
            OR id LIKE 'expired%'`,
        { bind: [createdClientIds, user?.id ?? '', createdUids], logging: false },
      );
    }
    if (createdRateLimitKeys.length > 0) {
      await sequelize.query(
        'DELETE FROM public.link_preview_rate_limit_buckets WHERE identifier = ANY($1::text[])',
        { bind: [createdRateLimitKeys], logging: false },
      );
    }
    if (user) {
      await AuthSessionModel.destroy({ where: { userId: user.id } });
      await user.destroy({ force: true });
    }
    if (secondDatabase) await secondDatabase.close();
    await sequelize.close();
  });

  async function go(jar: Jar, url: string, init: RequestInit = {}) {
    const res = await fetch(new URL(url, baseUrl), {
      ...init,
      redirect: 'manual',
      headers: { ...(init.headers ?? {}), cookie: jar.header() },
    });
    jar.store(res);
    return res;
  }

  async function registerClient(name: string) {
    const res = await fetch(`${baseUrl}/oauth/reg`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_name: name,
        redirect_uris: [REDIRECT_REGISTERED],
        token_endpoint_auth_method: 'none',
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
      }),
    });
    assert.equal(res.status, 201, await res.clone().text());
    const clientId = ((await res.json()) as { client_id: string }).client_id;
    createdClientIds.push(clientId);
    return clientId;
  }

  async function authorize(
    jar: Jar,
    clientId: string,
    challenge: string,
    act: (uid: string, page: string, csrf: string) => Promise<Response>,
    onConsent?: (page: string) => void,
  ): Promise<URL> {
    const query = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: REDIRECT_USED,
      scope: 'mcp',
      state: 'p1a-state',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      resource: resourceUrl,
    });
    let res = await go(jar, `/oauth/auth?${query}`);
    for (let hop = 0; hop < 10; hop += 1) {
      const location = res.headers.get('location');
      assert.ok(location, `hop ${hop}: expected redirect, got ${res.status}`);
      if (location.startsWith('http://127.0.0.1:51234/')) return new URL(location);
      const match = /\/oauth\/interaction\/([^/?]+)$/.exec(new URL(location, baseUrl).pathname);
      if (match) {
        createdUids.push(match[1]);
        const pageRes = await go(jar, location);
        const page = await pageRes.text();
        const csrf = extractCsrf(page);
        if (page.includes('/confirm') && !page.includes('/login') && !page.includes('/continue')) {
          onConsent?.(page);
          res = await go(jar, `/oauth/interaction/${match[1]}/confirm`, {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ _csrf: csrf }),
          });
        } else {
          res = await act(match[1], page, csrf);
        }
        continue;
      }
      res = await go(jar, location);
    }
    throw new Error('authorization did not reach callback');
  }

  async function exchangeToken(params: Record<string, string>) {
    const res = await fetch(`${baseUrl}/oauth/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(params),
    });
    return { status: res.status, body: (await res.json()) as Record<string, string> };
  }

  test('mcp_oauth_store enforces Row Level Security and zero Supabase API grants (DATA-007)', async () => {
    const [sec] = await sequelize.query<{ rls: boolean; policies: number }>(
      `SELECT c.relrowsecurity AS rls,
              (SELECT count(*)::integer FROM pg_policy WHERE polrelid = c.oid) AS policies
       FROM pg_class c WHERE c.oid = 'public.mcp_oauth_store'::regclass`,
      { type: QueryTypes.SELECT, logging: false },
    );
    assert.deepEqual(sec, { rls: true, policies: 0 });
  });

  test('discovery advertises PKCE S256, CIMD, and iss parameter, and rejects plain PKCE', async () => {
    const meta = (await (
      await fetch(`${baseUrl}/.well-known/oauth-authorization-server/oauth`)
    ).json()) as {
      issuer: string;
      code_challenge_methods_supported: string[];
      client_id_metadata_document_supported: boolean;
      authorization_response_iss_parameter_supported: boolean;
      revocation_endpoint: string;
    };
    assert.equal(meta.issuer, issuerUrl);
    assert.deepEqual(meta.code_challenge_methods_supported, ['S256']);
    assert.equal(meta.client_id_metadata_document_supported, true);
    assert.equal(meta.authorization_response_iss_parameter_supported, true);
    assert.equal(meta.revocation_endpoint, `${issuerUrl}/token/revocation`);

    const clientId = await registerClient('PKCE Probe');
    const noPkce = await fetch(
      `${baseUrl}/oauth/auth?client_id=${encodeURIComponent(clientId)}&response_type=code&redirect_uri=${encodeURIComponent(REDIRECT_USED)}&scope=mcp`,
      { redirect: 'manual' },
    );
    assert.match(noPkce.headers.get('location') ?? '', /invalid_request|code_challenge/);

    const plainPkce = await fetch(
      `${baseUrl}/oauth/auth?client_id=${encodeURIComponent(clientId)}&response_type=code&redirect_uri=${encodeURIComponent(REDIRECT_USED)}&scope=mcp&code_challenge=abc&code_challenge_method=plain`,
      { redirect: 'manual' },
    );
    assert.match(plainPkce.headers.get('location') ?? '', /code_challenge_method|invalid_request/);
  });

  test('interaction forms reject missing CSRF and untrusted Origin, keep session quota intact, hash tokens in PG, and verify across instances', async () => {
    const clientId = await registerClient('Spoofed Display Name');
    const code = pkce();
    const sessionsBefore = await AuthSessionModel.count({ where: { userId: user.id } });
    const loginJar = new Jar();
    let capturedConsent = '';

    const callback = await authorize(
      loginJar,
      clientId,
      code.challenge,
      async (uid, page, csrf) => {
        assert.match(page, /Masuk ke Qlick Hub/);
        // Missing CSRF must fail 403 when interaction session cookie is present.
        const noCsrf = await go(loginJar, `/oauth/interaction/${uid}/login`, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded', origin: baseUrl },
          body: new URLSearchParams({ email: user.email, password }),
        });
        assert.equal(noCsrf.status, 403);
        // Untrusted cross-origin POST must fail 403.
        const badOrigin = await go(loginJar, `/oauth/interaction/${uid}/login`, {
          method: 'POST',
          headers: {
            'content-type': 'application/x-www-form-urlencoded',
            origin: 'https://evil.example',
          },
          body: new URLSearchParams({ _csrf: csrf, email: user.email, password }),
        });
        assert.equal(badOrigin.status, 403);
        // Wrong password returns 401.
        const badPass = await go(loginJar, `/oauth/interaction/${uid}/login`, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded', origin: baseUrl },
          body: new URLSearchParams({ _csrf: csrf, email: user.email, password: 'wrong-password' }),
        });
        assert.equal(badPass.status, 401);
        // Valid password login with matching Origin succeeds without adding an AuthSession row.
        return go(loginJar, `/oauth/interaction/${uid}/login`, {
          method: 'POST',
          headers: {
            'content-type': 'application/x-www-form-urlencoded',
            origin: baseUrl,
          },
          body: new URLSearchParams({ _csrf: csrf, email: user.email, password }),
        });
      },
      (html) => {
        capturedConsent = html;
      },
    );

    assert.equal(
      await AuthSessionModel.count({ where: { userId: user.id } }),
      sessionsBefore,
      'MCP password login must not create a web AuthSession row',
    );
    assert.ok(capturedConsent.includes(clientId), 'consent page must show client_id');
    assert.ok(capturedConsent.includes('DCR'), 'consent page must warn unverified DCR');
    assert.ok(capturedConsent.includes(REDIRECT_USED), 'consent page must show redirect_uri');
    assert.equal(callback.searchParams.get('iss'), issuerUrl);

    const authCode = callback.searchParams.get('code')!;
    const tok = await exchangeToken({
      grant_type: 'authorization_code',
      code: authCode,
      redirect_uri: REDIRECT_USED,
      client_id: clientId,
      code_verifier: code.verifier,
      resource: resourceUrl,
    });
    assert.equal(tok.status, 200);
    assert.ok(tok.body.access_token && tok.body.refresh_token);

    // Raw opaque tokens must never be persisted verbatim in id or JSONB payload.
    const rawMatches = await sequelize.query<{ count: number }>(
      `SELECT count(*)::integer AS count FROM public.mcp_oauth_store
       WHERE id IN (:a, :r, :c) OR payload::text LIKE :aLike OR payload::text LIKE :rLike`,
      {
        type: QueryTypes.SELECT,
        logging: false,
        replacements: {
          a: tok.body.access_token,
          r: tok.body.refresh_token,
          c: authCode,
          aLike: `%${tok.body.access_token}%`,
          rLike: `%${tok.body.refresh_token}%`,
        },
      },
    );
    assert.equal(rawMatches[0].count, 0);

    // Second independent server instance (simulating another Vercel instance) verifies & refreshes.
    const secondInstance = createMcpAuthServer({
      issuer: new URL(issuerUrl),
      resource: new URL(resourceUrl),
      cookieSecret: COOKIE_SECRET,
      signingJwk,
      store: 'postgres',
    });
    const verified = await secondInstance.verifier.verifyAccessToken(tok.body.access_token);
    assert.equal(verified.extra.userId, user.id);
    assert.equal(verified.resource.href, resourceUrl);
    assert.deepEqual(verified.scopes, ['mcp']);

    // Refresh token rotation & revocation.
    const rotated = await exchangeToken({
      grant_type: 'refresh_token',
      refresh_token: tok.body.refresh_token,
      client_id: clientId,
      resource: resourceUrl,
    });
    assert.equal(rotated.status, 200);
    assert.notEqual(rotated.body.refresh_token, tok.body.refresh_token);

    const oldReuse = await exchangeToken({
      grant_type: 'refresh_token',
      refresh_token: tok.body.refresh_token,
      client_id: clientId,
      resource: resourceUrl,
    });
    assert.equal(oldReuse.status, 400);

    const revoke = await fetch(`${baseUrl}/oauth/token/revocation`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: rotated.body.access_token, client_id: clientId }),
    });
    assert.equal(revoke.status, 200);
    await assert.rejects(() =>
      secondInstance.verifier.verifyAccessToken(rotated.body.access_token),
    );
  });

  test('browser cookie login reuses existing Qlick Hub session without adding sessions', async () => {
    const clientId = await registerClient('Browser Continue Client');
    const code = pkce();
    const browserToken = signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      sessionId: browserSessionId,
    });
    const jar = new Jar({ [accessTokenCookieName]: browserToken });
    const callback = await authorize(jar, clientId, code.challenge, async (uid, page, csrf) => {
      assert.match(page, /Lanjut sebagai MCP P1a Tester/);
      return go(jar, `/oauth/interaction/${uid}/continue`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ _csrf: csrf }),
      });
    });
    assert.ok(callback.searchParams.get('code'));
  });

  test('opportunistic upsert cleanup and purgeExpired remove expired rows without deleting live rows', async () => {
    const expiredId = `expired-${randomUUID()}`;
    const liveId = `live-${randomUUID()}`;
    await sequelize.query(
      `INSERT INTO public.mcp_oauth_store (model, id, payload, expires_at)
       VALUES ('Session', :expiredId, '{"k":"v"}'::jsonb, now() - interval '5 minutes'),
              ('Session', :liveId, '{"k":"v"}'::jsonb, now() + interval '1 hour')`,
      { logging: false, replacements: { expiredId, liveId } },
    );
    const adapter = new McpOidcPostgresAdapter('Session');
    await adapter.upsert(`trigger-${randomUUID()}`, { uid: randomUUID() }, 600);

    const [expiredRow] = await sequelize.query<{ count: number }>(
      `SELECT count(*)::integer AS count FROM public.mcp_oauth_store WHERE id = :expiredId`,
      { type: QueryTypes.SELECT, logging: false, replacements: { expiredId } },
    );
    const [liveRow] = await sequelize.query<{ count: number }>(
      `SELECT count(*)::integer AS count FROM public.mcp_oauth_store WHERE id = :liveId`,
      { type: QueryTypes.SELECT, logging: false, replacements: { liveId } },
    );
    assert.equal(expiredRow.count, 0, 'expired row should be pruned opportunistically');
    assert.equal(liveRow.count, 1, 'live row must remain intact');

    const anotherExpired = `expired2-${randomUUID()}`;
    await sequelize.query(
      `INSERT INTO public.mcp_oauth_store (model, id, payload, expires_at)
       VALUES ('Session', :anotherExpired, '{}'::jsonb, now() - interval '1 minute')`,
      { logging: false, replacements: { anotherExpired } },
    );
    const purged = await McpOidcPostgresAdapter.purgeExpired();
    assert.ok(purged >= 1);
  });

  test('distributed PostgreSQL rate limiter enforces 429 across two independent database pools', async () => {
    for (const ip of ['127.0.0.1', '::ffff:127.0.0.1', '::1']) {
      createdRateLimitKeys.push(
        createHmac('sha256', RATE_LIMIT_SECRET).update(`mcp-oauth-login:${ip}`).digest('hex'),
      );
    }

    const limiterPoolA = createMcpRateLimiter({
      identifier: 'mcp-oauth-login',
      windowMs: 60_000,
      limit: 3,
      enforce: true,
      store: 'postgres',
      identifierSecret: RATE_LIMIT_SECRET,
      distributedLimiter: new PostgresRateLimiter(sequelize, { limit: 3, windowMs: 60_000 }),
    });
    const limiterPoolB = createMcpRateLimiter({
      identifier: 'mcp-oauth-login',
      windowMs: 60_000,
      limit: 3,
      enforce: true,
      store: 'postgres',
      identifierSecret: RATE_LIMIT_SECRET,
      distributedLimiter: new PostgresRateLimiter(secondDatabase, { limit: 3, windowMs: 60_000 }),
    });

    const appA = express();
    appA.post('/probe', limiterPoolA, (_req, res) => res.status(401).json({ ok: false }));
    const appB = express();
    appB.post('/probe', limiterPoolB, (_req, res) => res.status(401).json({ ok: false }));

    const srvA = appA.listen(0, '127.0.0.1');
    const srvB = appB.listen(0, '127.0.0.1');
    await Promise.all([
      new Promise<void>((r) => srvA.once('listening', r)),
      new Promise<void>((r) => srvB.once('listening', r)),
    ]);
    try {
      const urlA = `http://127.0.0.1:${(srvA.address() as AddressInfo).port}/probe`;
      const urlB = `http://127.0.0.1:${(srvB.address() as AddressInfo).port}/probe`;
      assert.equal((await fetch(urlA, { method: 'POST' })).status, 401);
      assert.equal((await fetch(urlB, { method: 'POST' })).status, 401);
      assert.equal((await fetch(urlA, { method: 'POST' })).status, 401);
      const blocked = await fetch(urlB, { method: 'POST' });
      assert.equal(blocked.status, 429);
      const body = (await blocked.json()) as { code?: string };
      assert.equal(body.code, 'RATE_LIMITED');
    } finally {
      await Promise.all([
        new Promise<void>((r) => srvA.close(() => r())),
        new Promise<void>((r) => srvB.close(() => r())),
      ]);
    }
  });
});
