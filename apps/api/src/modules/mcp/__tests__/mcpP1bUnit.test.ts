import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { OAuthError, OAuthErrorCode, type AuthInfo } from '@modelcontextprotocol/server';
import { createApp } from '../../../app.js';
import { createMcpRateLimiter } from '../../../http/middleware/rateLimit.js';
import { createVercelHandler } from '../../../http/vercelHandler.js';
import { McpAccessTokenError, type McpTokenVerifier } from '../mcpAuthServer.js';
import { createMcpRouter } from '../mcpRoutes.js';
import { principalOf, toSdkTokenVerifier } from '../mcpTokenVerifier.js';

function startHttp(handler: express.Express | ReturnType<typeof createVercelHandler>): Promise<{
  server: Server;
  baseUrl: string;
}> {
  return new Promise((resolve) => {
    const httpServer =
      'listen' in handler
        ? (handler as express.Express).listen(0, '127.0.0.1')
        : import('node:http').then(({ createServer }) =>
            createServer(handler).listen(0, '127.0.0.1'),
          );
    Promise.resolve(httpServer).then((srv) => {
      srv.once('listening', () => {
        const { port } = srv.address() as AddressInfo;
        resolve({ server: srv, baseUrl: `http://127.0.0.1:${port}` });
      });
    });
  });
}

describe('MCP P1b resource server & RFC 9728 unit checks (no database)', () => {
  test('/mcp and protected-resource metadata return 404 when MCP_OAUTH_ENABLED is false', async () => {
    const saved = process.env.MCP_OAUTH_ENABLED;
    delete process.env.MCP_OAUTH_ENABLED;
    const { server, baseUrl } = await startHttp(createApp());
    try {
      assert.equal(
        (await fetch(`${baseUrl}/.well-known/oauth-protected-resource/mcp`)).status,
        404,
      );
      assert.equal((await fetch(`${baseUrl}/.well-known/oauth-protected-resource`)).status, 404);
      assert.equal((await fetch(`${baseUrl}/mcp`, { method: 'POST', body: '{}' })).status, 404);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      if (saved !== undefined) process.env.MCP_OAUTH_ENABLED = saved;
    }
  });

  test('RFC 9728 metadata, RFC 6750 Bearer challenges (401/403), custom resource path, and 429 rate limiting', async () => {
    const customResource = new URL('https://api.example.com/v2/mcp');
    const issuerUrl = new URL('https://api.example.com/oauth');

    const verifier: McpTokenVerifier = {
      async verifyAccessToken(token: string) {
        if (token === 'wrong-scope') {
          return {
            token,
            clientId: 'client-1',
            scopes: ['openid'],
            resource: customResource,
            expiresAt: Math.floor(Date.now() / 1000) + 60,
            extra: { userId: '00000000-0000-4000-8000-000000000001' },
          };
        }
        if (token === 'missing-user') {
          throw new McpAccessTokenError('invalid_token', 'Access token missing account subject');
        }
        throw new McpAccessTokenError('invalid_token', 'Unknown or expired access token');
      },
    };

    const app = express();
    app.use(express.json());
    app.use(
      '/',
      createMcpRouter(
        () => ({ resourceUrl: customResource, issuerUrl, verifier }),
        undefined,
        createMcpRateLimiter({
          identifier: 'mcp-api',
          windowMs: 60_000,
          limit: 4,
          environment: 'development',
          vercelEnv: 'preview',
          store: 'memory',
        }),
      ),
    );

    const { server, baseUrl } = await startHttp(app);
    try {
      const metaRes = await fetch(`${baseUrl}/.well-known/oauth-protected-resource/v2/mcp`);
      assert.equal(metaRes.status, 200);
      assert.deepEqual(await metaRes.json(), {
        resource: 'https://api.example.com/v2/mcp',
        authorization_servers: ['https://api.example.com/oauth'],
        scopes_supported: ['mcp'],
        bearer_methods_supported: ['header'],
        resource_name: 'Qlick Hub',
      });

      const noAuth = await fetch(`${baseUrl}/v2/mcp`, { method: 'POST', body: '{}' });
      assert.equal(noAuth.status, 401);
      const wwwNoAuth = noAuth.headers.get('www-authenticate') ?? '';
      assert.match(wwwNoAuth, /^Bearer /);
      assert.match(
        wwwNoAuth,
        /resource_metadata="https:\/\/api\.example\.com\/\.well-known\/oauth-protected-resource\/v2\/mcp"/,
      );

      const badToken = await fetch(`${baseUrl}/v2/mcp`, {
        method: 'POST',
        headers: { authorization: 'Bearer invalid-tok', 'content-type': 'application/json' },
        body: '{}',
      });
      assert.equal(badToken.status, 401);
      assert.match(badToken.headers.get('www-authenticate') ?? '', /error="invalid_token"/);

      const insufficientScope = await fetch(`${baseUrl}/v2/mcp`, {
        method: 'POST',
        headers: { authorization: 'Bearer wrong-scope', 'content-type': 'application/json' },
        body: '{}',
      });
      assert.equal(insufficientScope.status, 403);
      const wwwScope = insufficientScope.headers.get('www-authenticate') ?? '';
      assert.match(wwwScope, /error="insufficient_scope"/);
      assert.match(wwwScope, /scope="mcp"/);

      const unauthHit4 = await fetch(`${baseUrl}/v2/mcp`, { method: 'POST', body: '{}' });
      assert.equal(unauthHit4.status, 401);

      const limited = await fetch(`${baseUrl}/v2/mcp`, { method: 'POST', body: '{}' });
      assert.equal(limited.status, 429);
      const limitedBody = (await limited.json()) as { code?: string };
      assert.equal(limitedBody.code, 'RATE_LIMITED');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  test('vercelHandler strips unambiguous ?path= capture on protected-resource metadata', async () => {
    const saved = { ...process.env };
    process.env.MCP_OAUTH_ENABLED = 'true';
    process.env.MCP_OAUTH_STORE = 'memory';
    process.env.MCP_OAUTH_RESOURCE_URL = 'http://localhost:4000/mcp';
    process.env.MCP_OAUTH_ISSUER_URL = 'http://localhost:4000/oauth';

    const { server, baseUrl } = await startHttp(createVercelHandler());
    try {
      const metaRes = await fetch(`${baseUrl}/.well-known/oauth-protected-resource/mcp?path=mcp`);
      assert.equal(metaRes.status, 200);
      assert.deepEqual(await metaRes.json(), {
        resource: 'http://localhost:4000/mcp',
        authorization_servers: ['http://localhost:4000/oauth'],
        scopes_supported: ['mcp'],
        bearer_methods_supported: ['header'],
        resource_name: 'Qlick Hub',
      });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      process.env = saved;
    }
  });

  test('principalOf and toSdkTokenVerifier enforce Qlick Hub identity and RFC 6750 errors', async () => {
    assert.throws(
      () => principalOf(undefined),
      (err: unknown) => err instanceof OAuthError && err.code === OAuthErrorCode.InvalidToken,
    );
    const missingExtra: AuthInfo = { token: 't', clientId: 'c', scopes: ['mcp'], extra: {} };
    assert.throws(
      () => principalOf(missingExtra),
      (err: unknown) => err instanceof OAuthError && err.code === OAuthErrorCode.InvalidToken,
    );
    assert.deepEqual(
      principalOf({ token: 't', clientId: 'c', scopes: ['mcp'], extra: { userId: 'u-1' } }),
      { userId: 'u-1' },
    );

    const adapted = toSdkTokenVerifier({
      async verifyAccessToken(token: string) {
        if (token === 'domain-fail') throw new McpAccessTokenError('invalid_token', 'Bad token');
        throw new Error('DB outage');
      },
    });
    await assert.rejects(
      () => adapted.verifyAccessToken('domain-fail'),
      (err: unknown) => err instanceof OAuthError && err.code === OAuthErrorCode.InvalidToken,
    );
    await assert.rejects(() => adapted.verifyAccessToken('unexpected'), /DB outage/);
  });
});
