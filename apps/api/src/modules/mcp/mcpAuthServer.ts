import { createHmac, generateKeyPairSync, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Express, RequestHandler } from 'express';
import Provider, { errors as oidcErrors } from 'oidc-provider';
import { UserModel } from '../../db/models/user.js';
import { readMcpOAuthConfig } from './mcpOAuthConfig.js';
import { McpOidcPostgresAdapter } from './mcpOidcPostgresAdapter.js';
import {
  createMcpOAuthRouter,
  type McpAuthRuntime,
  type McpOAuthGrantSummary,
  type McpOAuthRateLimiters,
  type McpOidcGrant,
  type McpOidcInteractionDetails,
} from './mcpOAuthRoutes.js';

function resolveDefaultAppLoginUrl(source: NodeJS.ProcessEnv = process.env): string {
  const raw = source.APP_URL?.trim() || 'http://localhost:3000';
  try {
    return new URL('/login', raw).href;
  } catch {
    return 'http://localhost:3000/login';
  }
}

function extractGrantScopes(payload: {
  openid?: { scope?: string };
  resources?: Record<string, string>;
}): string[] {
  const set = new Set<string>();
  if (typeof payload.openid?.scope === 'string') {
    for (const s of payload.openid.scope.split(/\s+/)) if (s) set.add(s);
  }
  if (payload.resources) {
    for (const value of Object.values(payload.resources)) {
      if (typeof value === 'string') {
        for (const s of value.split(/\s+/)) if (s) set.add(s);
      }
    }
  }
  return [...set];
}

/**
 * QLICKHUB-PRODUCT-MCP P1a (ADR-051):
 * Production OAuth 2.1 authorization server for MCP clients built on oidc-provider.
 *
 * Security invariants:
 * - Storage: `postgres` (`McpOidcPostgresAdapter` over `mcp_oauth_store`, RLS enabled) in Preview/Prod;
 *   `memory` allowed only in local development / unit tests.
 * - Fail-closed when `store === 'postgres'`: requires valid `cookieSecret` (>= 32 chars) and private
 *   EC P-256 `signingJwk` JSON so instances share deterministic cookie/CSRF/JWKS keys.
 * - PKCE S256-only, RFC 8252 loopback port matching scoped to this Provider's Client subclass,
 *   RFC 9207 `iss` parameter, strict resource indicator matching (`mcp` scope only), and CSRF HMAC
 *   + Origin verification on all interaction POST forms.
 * - Never calls `sessionManager.createSession` so web `MAX_CONCURRENT_SESSIONS` stays isolated.
 */
export interface McpAuthServerOptions {
  issuer: URL;
  resource: URL;
  cookieSecret?: string;
  signingJwk?: string;
  store?: 'memory' | 'postgres';
  accessTokenTtlSeconds?: number;
  appLoginUrl?: string;
  rateLimiters?: Partial<McpOAuthRateLimiters>;
}

export interface VerifiedMcpAccessToken {
  token: string;
  clientId: string;
  scopes: string[];
  expiresAt?: number;
  resource: URL;
  extra: { userId: string };
}

export class McpAccessTokenError extends Error {
  constructor(
    public readonly code: 'invalid_token',
    message: string,
  ) {
    super(message);
    this.name = 'McpAccessTokenError';
  }
}

export interface McpTokenVerifier {
  verifyAccessToken(token: string): Promise<VerifiedMcpAccessToken>;
}

export interface McpResourceRuntime {
  resourceUrl: URL;
  issuerUrl: URL;
  verifier: McpTokenVerifier;
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

function withoutLoopbackPort(value: string): string | undefined {
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' || !LOOPBACK_HOSTS.has(url.hostname)) return undefined;
    url.port = '';
    return url.href;
  } catch {
    return undefined;
  }
}

function resolveCookieSecret(options: McpAuthServerOptions): string {
  const secret = options.cookieSecret?.trim();
  if (secret && secret.length >= 32) return secret;
  if (options.store === 'postgres') {
    throw new Error(
      'MCP_OAUTH_COOKIE_SECRET (>=32 chars) is required when MCP_OAUTH_STORE is postgres.',
    );
  }
  return randomBytes(32).toString('hex');
}

function resolveSigningJwk(options: McpAuthServerOptions): Record<string, unknown> {
  const raw = options.signingJwk?.trim();
  if (raw) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('MCP_OAUTH_SIGNING_JWK must be valid JSON.');
    }
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      (parsed as Record<string, unknown>).kty !== 'EC' ||
      (parsed as Record<string, unknown>).crv !== 'P-256' ||
      typeof (parsed as Record<string, unknown>).d !== 'string'
    ) {
      throw new Error('MCP_OAUTH_SIGNING_JWK must be a private EC P-256 JWK.');
    }
    const jwk = parsed as Record<string, unknown>;
    return {
      ...jwk,
      use: typeof jwk.use === 'string' ? jwk.use : 'sig',
      alg: typeof jwk.alg === 'string' ? jwk.alg : 'ES256',
      kid: typeof jwk.kid === 'string' && jwk.kid ? jwk.kid : 'qlickhub-mcp-es256',
    };
  }
  if (options.store === 'postgres') {
    throw new Error('MCP_OAUTH_SIGNING_JWK is required when MCP_OAUTH_STORE is postgres.');
  }
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  return {
    ...privateKey.export({ format: 'jwk' }),
    use: 'sig',
    alg: 'ES256',
    kid: 'qlickhub-mcp-es256',
  };
}

function sameString(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function normalizeIssuerPath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed || '/oauth';
}

export function createMcpAuthServer(options: McpAuthServerOptions) {
  const resource = options.resource.href;
  const issuerPath = normalizeIssuerPath(options.issuer.pathname);
  const interactionPrefix = `${issuerPath}/interaction`;
  const cookieSecret = resolveCookieSecret(options);
  const signingJwk = resolveSigningJwk(options);

  const signValue = (scope: string, key: string): string =>
    createHmac('sha256', cookieSecret).update(`mcp-oauth:${scope}:${key}`).digest('hex');

  const verifySignedValue = (candidate: string, scope: string, key: string): boolean =>
    Boolean(candidate) && sameString(candidate, signValue(scope, key));

  const csrfTokenFor = (uid: string, promptName: string): string =>
    signValue('csrf', `${uid}:${promptName}`);

  const verifyCsrf = (
    candidate: string,
    origin: string | undefined,
    reqHost: string | undefined,
    protocol: string,
    uid: string,
    promptName: string,
  ): boolean => {
    if (origin) {
      const trusted =
        origin === options.issuer.origin ||
        (Boolean(reqHost) && origin === `${protocol}://${reqHost}`);
      if (!trusted) return false;
    }
    return verifySignedValue(candidate, 'csrf', `${uid}:${promptName}`);
  };

  const isHttpsIssuer = options.issuer.protocol === 'https:';
  const cookieSecurity = {
    httpOnly: true,
    sameSite: 'lax' as const,
    ...(isHttpsIssuer ? { secure: true } : {}),
  };

  const provider = new Provider(options.issuer.href, {
    ...(options.store === 'postgres' ? { adapter: McpOidcPostgresAdapter } : {}),
    clients: [],
    cookies: {
      keys: [cookieSecret],
      long: cookieSecurity,
      short: cookieSecurity,
    },
    jwks: { keys: [signingJwk] },
    findAccount: async (_ctx: unknown, id: string) => {
      const user = await UserModel.findByPk(id);
      return user ? { accountId: id, claims: async () => ({ sub: id }) } : undefined;
    },
    interactions: {
      url: (_ctx: unknown, interaction: { uid: string }) =>
        `${interactionPrefix}/${interaction.uid}`,
    },
    scopes: ['openid', 'offline_access', 'mcp'],
    responseTypes: ['code'],
    clientDefaults: {
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      id_token_signed_response_alg: 'ES256',
    },
    pkce: { required: () => true },
    rotateRefreshToken: true,
    // Ephemeral OIDC browser sessions last 10m and are cleared when switching accounts; keep
    // issued MCP access/refresh tokens governed by explicit token/grant TTLs & explicit revocation.
    expiresWithSession: async () => false,
    issueRefreshToken: async (_ctx: unknown, client: { grantTypeAllowed(t: string): boolean }) =>
      client.grantTypeAllowed('refresh_token'),
    ttl: {
      AccessToken: options.accessTokenTtlSeconds ?? 3600,
      AuthorizationCode: 60,
      Interaction: 600,
      Session: 600,
      Grant: 30 * 24 * 3600,
      RefreshToken: 30 * 24 * 3600,
    },
    features: {
      devInteractions: { enabled: false },
      registration: { enabled: true },
      revocation: { enabled: true },
      clientIdMetadataDocument: { enabled: true, ack: 'draft-03' },
      resourceIndicators: {
        enabled: true,
        defaultResource: async () => resource,
        useGrantedResource: async () => true,
        getResourceServerInfo: async (_ctx: unknown, indicator: string) => {
          if (indicator !== resource) throw new oidcErrors.InvalidTarget();
          return {
            scope: 'mcp',
            audience: resource,
            accessTokenTTL: options.accessTokenTtlSeconds ?? 3600,
            accessTokenFormat: 'opaque',
          };
        },
      },
    },
  });
  provider.proxy = true;

  // RFC 8252 §7.3: allow any loopback port for registered loopback redirect URIs.
  const clientProto = provider.Client.prototype as {
    redirectUriAllowed(value: string): boolean;
    redirectUris: string[];
  };
  const originalRedirectAllowed = clientProto.redirectUriAllowed;
  clientProto.redirectUriAllowed = function redirectUriAllowed(
    this: typeof clientProto,
    value: string,
  ) {
    if (originalRedirectAllowed.call(this, value)) return true;
    const candidate = withoutLoopbackPort(value);
    return (
      candidate !== undefined &&
      this.redirectUris.some((allowed) => withoutLoopbackPort(allowed) === candidate)
    );
  };

  const oidcCallback = provider.callback() as unknown as RequestHandler;
  const grantTtlSeconds = 30 * 24 * 3600;
  const memoryGrants = new Map<
    string,
    { accountId: string; clientId: string; scopes: string[]; expiresAt: number }
  >();

  const toClientSummary = async (
    grantId: string,
    clientId: string,
    scopes: string[],
    expiresAt: string | null,
  ): Promise<McpOAuthGrantSummary> => {
    const client = await provider.Client.find(clientId).catch(() => undefined);
    return {
      grantId,
      clientId,
      clientName: client?.clientName || clientId,
      isUnverifiedDcr: !clientId.startsWith('https://'),
      scopes,
      expiresAt,
    };
  };

  const runtime: McpAuthRuntime = {
    provider,
    issuerPath,
    interactionPrefix,
    isHttpsIssuer,
    appLoginUrl: options.appLoginUrl ?? resolveDefaultAppLoginUrl(),
    csrfTokenFor,
    verifyCsrf,
    signValue,
    verifySignedValue,
    oidcCallback,
    recordAccountGrant(accountId: string, clientId: string, grantId: string, grant: McpOidcGrant) {
      if (options.store === 'postgres') return;
      const scopes = extractGrantScopes(grant as unknown as {
        openid?: { scope?: string };
        resources?: Record<string, string>;
      });
      const expSeconds =
        typeof grant.exp === 'number' ? grant.exp : Math.floor(Date.now() / 1000) + grantTtlSeconds;
      memoryGrants.set(grantId, {
        accountId,
        clientId,
        scopes,
        expiresAt: expSeconds * 1000,
      });
    },
    async listAccountGrants(accountId: string): Promise<McpOAuthGrantSummary[]> {
      if (options.store === 'postgres') {
        const rows = await McpOidcPostgresAdapter.listGrantsByAccount(accountId);
        return Promise.all(
          rows.map((row) =>
            toClientSummary(
              row.id,
              String(row.payload.clientId ?? ''),
              extractGrantScopes(
                row.payload as { openid?: { scope?: string }; resources?: Record<string, string> },
              ),
              row.expiresAt ? row.expiresAt.toISOString() : null,
            ),
          ),
        );
      }
      const now = Date.now();
      const items: McpOAuthGrantSummary[] = [];
      for (const [grantId, entry] of memoryGrants.entries()) {
        if (entry.accountId !== accountId || entry.expiresAt <= now) continue;
        const found = await provider.Grant.find(grantId).catch(() => undefined);
        if (!found || found.accountId !== accountId) {
          memoryGrants.delete(grantId);
          continue;
        }
        items.push(
          await toClientSummary(
            grantId,
            entry.clientId,
            entry.scopes,
            new Date(entry.expiresAt).toISOString(),
          ),
        );
      }
      return items.sort((a, b) => (b.expiresAt ?? '').localeCompare(a.expiresAt ?? ''));
    },
    async revokeAccountGrant(accountId: string, grantId: string): Promise<boolean> {
      const grant = await provider.Grant.find(grantId).catch(() => undefined);
      if (!grant || grant.accountId !== accountId) return false;
      await Promise.all([
        provider.AccessToken.revokeByGrantId(grantId),
        provider.RefreshToken.revokeByGrantId(grantId),
        provider.AuthorizationCode.revokeByGrantId(grantId),
        grant.destroy(),
      ]);
      memoryGrants.delete(grantId);
      return true;
    },
    async clearInteractionSession(session?: McpOidcInteractionDetails['session']): Promise<void> {
      if (!session) return;
      const oidcSession = session.cookie
        ? await provider.Session.find(session.cookie).catch(() => undefined)
        : session.uid
          ? await provider.Session.findByUid(session.uid).catch(() => undefined)
          : undefined;
      await oidcSession?.destroy();
    },
    async destroyInteraction(uid: string): Promise<void> {
      const interaction = await provider.Interaction.find(uid).catch(() => undefined);
      await interaction?.destroy();
    },
  };

  const verifier: McpTokenVerifier = {
    async verifyAccessToken(token: string): Promise<VerifiedMcpAccessToken> {
      const accessToken = await provider.AccessToken.find(token);
      if (!accessToken || !accessToken.accountId) {
        throw new McpAccessTokenError('invalid_token', 'Invalid or expired access token.');
      }
      const rawAud = Array.isArray(accessToken.aud) ? accessToken.aud[0] : accessToken.aud;
      if (typeof rawAud !== 'string' || !rawAud) {
        throw new McpAccessTokenError('invalid_token', 'Access token is missing audience.');
      }
      let resourceUrl: URL;
      try {
        resourceUrl = new URL(rawAud);
      } catch {
        throw new McpAccessTokenError('invalid_token', 'Access token has invalid audience.');
      }
      const user = await UserModel.findByPk(accessToken.accountId);
      if (!user) throw new McpAccessTokenError('invalid_token', 'Account is no longer active.');
      return {
        token,
        clientId: accessToken.clientId,
        scopes: String(accessToken.scope ?? '')
          .split(' ')
          .filter(Boolean),
        expiresAt: accessToken.exp,
        resource: resourceUrl,
        extra: { userId: accessToken.accountId },
      };
    },
  };

  const router = createMcpOAuthRouter(() => runtime, options.rateLimiters);

  return { provider, router, verifier, issuerPath, runtime };
}

/**
 * Initializes the MCP OAuth runtime on an Express app when `MCP_OAUTH_ENABLED=true`.
 * Fails closed at startup when `store === 'postgres'` lacks `MCP_OAUTH_COOKIE_SECRET` or
 * `MCP_OAUTH_SIGNING_JWK`, while leaving startup unaffected when `MCP_OAUTH_ENABLED=false`.
 */
export function initMcpOAuthRuntime(
  app: Express,
  source: NodeJS.ProcessEnv = process.env,
): boolean {
  const config = readMcpOAuthConfig(source);
  if (!config.enabled) {
    app.locals.mcpAuthServer = undefined;
    app.locals.mcpResourceRuntime = undefined;
    return false;
  }
  const created = createMcpAuthServer({
    issuer: config.issuerUrl,
    resource: config.resourceUrl,
    cookieSecret: config.cookieSecret,
    signingJwk: config.signingJwk,
    store: config.store,
  });
  app.locals.mcpAuthServer = created.runtime;
  app.locals.mcpResourceRuntime = {
    resourceUrl: config.resourceUrl,
    issuerUrl: config.issuerUrl,
    verifier: created.verifier,
  } satisfies McpResourceRuntime;
  return true;
}
