import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { describe, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { createApp } from '../../../app.js';
import { createMcpRateLimiter } from '../../../http/middleware/rateLimit.js';
import { createVercelHandler } from '../../../http/vercelHandler.js';
import { createMcpAuthServer } from '../mcpAuthServer.js';
import {
  consentPage,
  continueAsPage,
  grantsLoginRequiredPage,
  grantsPage,
} from '../mcpInteractionViews.js';
import { readMcpOAuthConfig } from '../mcpOAuthConfig.js';
import { hashOidcStorageId } from '../mcpOidcPostgresAdapter.js';

describe('MCP P1a OAuth config & runtime defaults (no database)', () => {
  test('is disabled by default and requires postgres store in Preview/Production when enabled', () => {
    const disabled = readMcpOAuthConfig({});
    assert.equal(disabled.enabled, false);
    assert.equal(disabled.store, 'memory');
    assert.equal(disabled.resourceUrl.href, 'http://localhost:4000/mcp');
    assert.equal(disabled.issuerUrl.href, 'http://localhost:4000/oauth');

    const preview = readMcpOAuthConfig({
      MCP_OAUTH_ENABLED: 'true',
      VERCEL_ENV: 'preview',
      VERCEL_URL: 'qlickhub-preview.vercel.app',
    });
    assert.equal(preview.enabled, true);
    assert.equal(preview.store, 'postgres');
    assert.equal(preview.resourceUrl.href, 'https://qlickhub-preview.vercel.app/mcp');
    assert.equal(preview.issuerUrl.href, 'https://qlickhub-preview.vercel.app/oauth');

    assert.throws(
      () =>
        readMcpOAuthConfig({
          MCP_OAUTH_ENABLED: 'true',
          MCP_OAUTH_STORE: 'memory',
          VERCEL_ENV: 'preview',
        }),
      /MCP_OAUTH_STORE=postgres/,
    );
    assert.throws(
      () =>
        readMcpOAuthConfig({
          MCP_OAUTH_ENABLED: 'true',
          MCP_OAUTH_STORE: 'memory',
          NODE_ENV: 'production',
        }),
      /MCP_OAUTH_STORE=postgres/,
    );
  });

  test('/oauth and discovery return 404 when MCP_OAUTH_ENABLED is false', async () => {
    const saved = process.env.MCP_OAUTH_ENABLED;
    delete process.env.MCP_OAUTH_ENABLED;
    const server = createApp().listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));
    try {
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      assert.equal(
        (await fetch(`${base}/.well-known/oauth-authorization-server/oauth`)).status,
        404,
      );
      assert.equal((await fetch(`${base}/oauth/reg`, { method: 'POST' })).status, 404);
      assert.equal((await fetch(`${base}/oauth/interaction/nonexistent`)).status, 404);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      if (saved !== undefined) process.env.MCP_OAUTH_ENABLED = saved;
    }
  });
});

describe('MCP P1a OAuth security hardening (no database)', () => {
  test('postgres store fails closed without cookieSecret or valid EC P-256 signingJwk', () => {
    const issuer = new URL('http://localhost:4000/oauth');
    const resource = new URL('http://localhost:4000/mcp');
    const cookieSecret = 'p1a-cookie-secret-0123456789abcdef0123456789';
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const privateJwk = JSON.stringify({
      ...privateKey.export({ format: 'jwk' }),
      kid: 'shared-test-key',
    });
    const publicOnlyJwk = JSON.stringify(publicKey.export({ format: 'jwk' }));

    assert.throws(
      () => createMcpAuthServer({ issuer, resource, store: 'postgres', signingJwk: privateJwk }),
      /MCP_OAUTH_COOKIE_SECRET/,
    );
    assert.throws(
      () => createMcpAuthServer({ issuer, resource, store: 'postgres', cookieSecret }),
      /MCP_OAUTH_SIGNING_JWK/,
    );
    assert.throws(
      () =>
        createMcpAuthServer({
          issuer,
          resource,
          store: 'postgres',
          cookieSecret,
          signingJwk: 'not-json',
        }),
      /valid JSON/,
    );
    assert.throws(
      () =>
        createMcpAuthServer({
          issuer,
          resource,
          store: 'postgres',
          cookieSecret,
          signingJwk: publicOnlyJwk,
        }),
      /private EC P-256 JWK/,
    );
  });

  test('configured signingJwk is reused identically across server instances', async () => {
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const jwkObj = { ...privateKey.export({ format: 'jwk' }), kid: 'shared-p1a-key' };
    const signingJwk = JSON.stringify(jwkObj);
    const cookieSecret = 'p1a-cookie-secret-0123456789abcdef0123456789';
    const issuer = new URL('http://localhost:4000/oauth');
    const resource = new URL('http://localhost:4000/mcp');

    const a = createMcpAuthServer({ issuer, resource, cookieSecret, signingJwk });
    const b = createMcpAuthServer({ issuer, resource, cookieSecret, signingJwk });

    const fetchJwks = async (router: express.Router) => {
      const app = express();
      app.use(router);
      const server = app.listen(0, '127.0.0.1');
      await new Promise<void>((resolve) => server.once('listening', resolve));
      try {
        const res = await fetch(
          `http://127.0.0.1:${(server.address() as AddressInfo).port}/oauth/jwks`,
        );
        return (await res.json()) as { keys: Array<{ kid: string; x: string; y: string }> };
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    };

    const jwksA = await fetchJwks(a.router);
    const jwksB = await fetchJwks(b.router);
    assert.equal(jwksA.keys[0].kid, 'shared-p1a-key');
    assert.equal(jwksA.keys[0].x, jwkObj.x);
    assert.equal(jwksA.keys[0].y, jwkObj.y);
    assert.deepEqual(jwksA.keys[0], jwksB.keys[0]);
  });

  test('verifyAccessToken rejects missing or invalid aud with invalid_token', async () => {
    const { provider, verifier } = createMcpAuthServer({
      issuer: new URL('http://localhost:4000/oauth'),
      resource: new URL('http://localhost:4000/mcp'),
    });
    const originalFind = provider.AccessToken.find;
    try {
      provider.AccessToken.find = async () => ({
        accountId: '00000000-0000-4000-8000-000000000001',
        clientId: 'c1',
        scope: 'mcp',
        exp: Math.floor(Date.now() / 1000) + 60,
        aud: undefined,
      });
      await assert.rejects(() => verifier.verifyAccessToken('tok'), /missing audience/);
      provider.AccessToken.find = async () => ({
        accountId: '00000000-0000-4000-8000-000000000001',
        clientId: 'c1',
        scope: 'mcp',
        exp: Math.floor(Date.now() / 1000) + 60,
        aud: 'not-a-valid-url',
      });
      await assert.rejects(() => verifier.verifyAccessToken('tok'), /invalid audience/);
    } finally {
      provider.AccessToken.find = originalFind;
    }
  });

  test('MCP rate limiter enforces 429 in Vercel Preview and fails closed without RATE_LIMIT_KEY_SECRET', async () => {
    assert.throws(
      () =>
        createMcpRateLimiter({
          identifier: 'mcp-oauth-register',
          windowMs: 60_000,
          limit: 2,
          store: 'postgres',
          identifierSecret: '',
        }),
      /RATE_LIMIT_KEY_SECRET/,
    );

    const app = express();
    app.post(
      '/probe',
      createMcpRateLimiter({
        identifier: 'mcp-oauth-login',
        windowMs: 60_000,
        limit: 2,
        environment: 'development',
        vercelEnv: 'preview',
        store: 'memory',
      }),
      (_req, res) => res.status(401).json({ ok: false }),
    );
    const server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));
    try {
      const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/probe`;
      assert.equal((await fetch(url, { method: 'POST' })).status, 401);
      assert.equal((await fetch(url, { method: 'POST' })).status, 401);
      assert.equal((await fetch(url, { method: 'POST' })).status, 429);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  test('interaction routes set referrer-policy: same-origin and strict CSP headers', async () => {
    const { router } = createMcpAuthServer({
      issuer: new URL('http://localhost:4000/oauth'),
      resource: new URL('http://localhost:4000/mcp'),
    });
    const app = express();
    app.use(router);
    const server: Server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));
    try {
      const res = await fetch(
        `http://127.0.0.1:${(server.address() as AddressInfo).port}/oauth/interaction/nonexistent`,
      );
      assert.equal(res.status, 400);
      assert.equal(res.headers.get('referrer-policy'), 'same-origin');
      assert.match(res.headers.get('content-security-policy') ?? '', /form-action 'self' https:/);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  test('HTTPS issuer sets Secure; HttpOnly; SameSite=Lax cookies behind proxy', async () => {
    const { router } = createMcpAuthServer({
      issuer: new URL('https://preview.example/oauth'),
      resource: new URL('https://preview.example/mcp'),
    });
    const app = express();
    app.set('trust proxy', 1);
    app.use(router);
    const server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));
    try {
      const port = (server.address() as AddressInfo).port;
      const regRes = await fetch(`http://127.0.0.1:${port}/oauth/reg`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-proto': 'https' },
        body: JSON.stringify({
          redirect_uris: ['https://preview.example/cb'],
          token_endpoint_auth_method: 'none',
          grant_types: ['authorization_code', 'refresh_token'],
          response_types: ['code'],
        }),
      });
      assert.equal(regRes.status, 201);
      const { client_id } = (await regRes.json()) as { client_id: string };
      const authUrl = new URL(`http://127.0.0.1:${port}/oauth/auth`);
      authUrl.searchParams.set('client_id', client_id);
      authUrl.searchParams.set('redirect_uri', 'https://preview.example/cb');
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('scope', 'openid mcp');
      authUrl.searchParams.set('code_challenge', 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
      authUrl.searchParams.set('code_challenge_method', 'S256');
      const authRes = await fetch(authUrl, {
        redirect: 'manual',
        headers: { 'x-forwarded-proto': 'https', host: 'preview.example' },
      });
      assert.equal(authRes.status, 303);
      const cookies = authRes.headers.getSetCookie();
      assert.ok(cookies.length >= 2);
      for (const cookie of cookies) {
        assert.match(cookie, /;\s*httponly/i);
        assert.match(cookie, /;\s*samesite=lax/i);
        assert.match(cookie, /;\s*secure/i);
      }
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  test('hashOidcStorageId hashes secret token models only', () => {
    const raw = 'secret-opaque-token-value';
    for (const model of ['AccessToken', 'RefreshToken', 'AuthorizationCode']) {
      const hashed = hashOidcStorageId(model, raw);
      assert.match(hashed, /^sha256:[0-9a-f]{64}$/);
      assert.ok(!hashed.includes(raw));
    }
    assert.equal(hashOidcStorageId('Client', 'client-id-123'), 'client-id-123');
    assert.equal(hashOidcStorageId('Grant', 'grant-id-123'), 'grant-id-123');
  });

  test('vercelHandler strips unambiguous :path* capture on /oauth/ and well-known routes', async () => {
    const saved = { ...process.env };
    process.env.MCP_OAUTH_ENABLED = 'true';
    process.env.MCP_OAUTH_STORE = 'memory';
    process.env.MCP_OAUTH_RESOURCE_URL = 'http://localhost:4000/mcp';
    process.env.MCP_OAUTH_ISSUER_URL = 'http://localhost:4000/oauth';
    const handler = createVercelHandler();
    const server = (await import('node:http')).createServer(handler).listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));
    try {
      const port = (server.address() as AddressInfo).port;
      const metaRes = await fetch(
        `http://127.0.0.1:${port}/.well-known/oauth-authorization-server/oauth?path=oauth`,
      );
      assert.equal(metaRes.status, 200);
      const jwksRes = await fetch(`http://127.0.0.1:${port}/oauth/jwks?path=jwks`);
      assert.equal(jwksRes.status, 200);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      process.env = saved;
    }
  });
});

describe('MCP P10 OAuth multi-account views & grant endpoints (no database)', () => {
  test('continueAsPage and consentPage render switch-account action and grants pages escape HTML safely', () => {
    const client = {
      name: '<script>Client</script>',
      clientId: 'client-123',
      isUnverifiedDcr: true,
    };
    const cont = continueAsPage('uid-1', client, 'Owner <One>', 'csrf-tok');
    assert.match(cont, /action="\/oauth\/interaction\/uid-1\/switch"/);
    assert.match(cont, /Masuk dengan akun lain/);
    assert.ok(!cont.includes('<script>Client</script>'));

    const consent = consentPage({
      uid: 'uid-2',
      client,
      userName: 'Owner <One>',
      redirectUri: 'http://127.0.0.1/cb',
      scopes: ['mcp'],
      csrfToken: 'csrf-2',
    });
    assert.match(consent, /action="\/oauth\/interaction\/uid-2\/switch"/);
    assert.match(consent, /Masuk dengan akun lain/);
    assert.match(consent, /href="\/oauth\/grants"/);

    const unauth = grantsLoginRequiredPage('https://app.example/login?next=1');
    assert.match(unauth, /href="https:\/\/app\.example\/login\?next=1"/);

    const emptyGrants = grantsPage({
      userName: 'QA <User>',
      grants: [],
      csrfToken: 'csrf-g',
      revoked: true,
    });
    assert.match(emptyGrants, /Koneksi agent berhasil dicabut/);
    assert.match(emptyGrants, /Belum ada koneksi agent MCP aktif/);
    assert.ok(!emptyGrants.includes('QA <User>'));

    const withGrants = grantsPage({
      userName: 'QA User',
      grants: [
        {
          grantId: 'grant-1',
          clientId: 'https://claude.ai/client.json',
          clientName: 'Claude',
          isUnverifiedDcr: false,
          scopes: ['openid', 'mcp'],
          expiresAt: '2027-01-01T00:00:00.000Z',
        },
      ],
      csrfToken: 'csrf-g2',
      notFound: true,
    });
    assert.match(withGrants, /action="\/oauth\/grants\/revoke"/);
    assert.match(withGrants, /name="grantId" value="grant-1"/);
    assert.match(withGrants, /Koneksi agent tidak ditemukan/);
  });

  test('/oauth/grants returns 404 when disabled and 401 with strict CSP/no-store when unauthenticated', async () => {
    const saved = { ...process.env };
    delete process.env.MCP_OAUTH_ENABLED;
    const disabledServer = createApp().listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => disabledServer.once('listening', resolve));
    try {
      const base = `http://127.0.0.1:${(disabledServer.address() as AddressInfo).port}`;
      assert.equal((await fetch(`${base}/oauth/grants`)).status, 404);
      assert.equal((await fetch(`${base}/oauth/grants/revoke`, { method: 'POST' })).status, 404);
      assert.equal((await fetch(`${base}/oauth/interaction/uid/switch`, { method: 'POST' })).status, 404);
    } finally {
      await new Promise<void>((resolve) => disabledServer.close(() => resolve()));
      if (saved.MCP_OAUTH_ENABLED !== undefined) {
        process.env.MCP_OAUTH_ENABLED = saved.MCP_OAUTH_ENABLED;
      }
    }

    const { router } = createMcpAuthServer({
      issuer: new URL('http://localhost:4000/oauth'),
      resource: new URL('http://localhost:4000/mcp'),
      appLoginUrl: 'http://localhost:3000/login',
    });
    const app = express();
    app.use(router);
    const server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));
    try {
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      const grantsRes = await fetch(`${base}/oauth/grants`);
      assert.equal(grantsRes.status, 401);
      assert.equal(grantsRes.headers.get('cache-control'), 'no-store');
      assert.equal(grantsRes.headers.get('referrer-policy'), 'same-origin');
      assert.match(grantsRes.headers.get('content-security-policy') ?? '', /default-src 'none'/);
      assert.match(await grantsRes.text(), /http:\/\/localhost:3000\/login/);

      const revokeRes = await fetch(`${base}/oauth/grants/revoke`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grantId: 'grant-1', _csrf: 'bad' }),
      });
      assert.equal(revokeRes.status, 401);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
