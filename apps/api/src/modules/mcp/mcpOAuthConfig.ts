export type McpOAuthStoreKind = 'memory' | 'postgres';

export interface McpOAuthConfig {
  enabled: boolean;
  /** Public URL of the protected MCP resource (used as RFC 8707/9728 resource identifier). */
  resourceUrl: URL;
  /** Public OAuth 2.1 issuer URL (default `${resourceOrigin}/oauth`). */
  issuerUrl: URL;
  store: McpOAuthStoreKind;
  cookieSecret?: string;
  signingJwk?: string;
}

function defaultOrigin(source: NodeJS.ProcessEnv, isProduction: boolean): string {
  if (source.VERCEL_ENV === 'preview' && source.VERCEL_URL?.trim()) {
    return `https://${source.VERCEL_URL.trim()}`;
  }
  if (source.VERCEL_ENV === 'production' && source.VERCEL_PROJECT_PRODUCTION_URL?.trim()) {
    return `https://${source.VERCEL_PROJECT_PRODUCTION_URL.trim()}`;
  }
  if ((isProduction || source.VERCEL_ENV === 'production') && source.APP_URL?.trim()) {
    return source.APP_URL.trim();
  }
  const port = source.PORT?.trim() || '4000';
  return `http://localhost:${port}`;
}

export function readMcpOAuthConfig(source: NodeJS.ProcessEnv = process.env): McpOAuthConfig {
  const enabled = source.MCP_OAUTH_ENABLED === 'true';
  const isProduction = source.NODE_ENV === 'production';
  const requiresPostgresStore =
    isProduction || source.VERCEL_ENV === 'production' || source.VERCEL_ENV === 'preview';

  let store: McpOAuthStoreKind;
  if (source.MCP_OAUTH_STORE === 'postgres') {
    store = 'postgres';
  } else if (source.MCP_OAUTH_STORE === 'memory') {
    if (enabled && requiresPostgresStore) {
      throw new Error('MCP_OAUTH_STORE=postgres is required in Preview and Production.');
    }
    store = 'memory';
  } else {
    store = requiresPostgresStore ? 'postgres' : 'memory';
  }

  const fallbackOrigin = defaultOrigin(source, isProduction);
  const resourceUrl = new URL(
    source.MCP_OAUTH_RESOURCE_URL?.trim() || new URL('/mcp', fallbackOrigin).href,
  );
  const issuerUrl = new URL(
    source.MCP_OAUTH_ISSUER_URL?.trim() || new URL('/oauth', resourceUrl).href,
  );
  const rawCookieSecret = source.MCP_OAUTH_COOKIE_SECRET?.trim();
  const cookieSecret =
    rawCookieSecret && rawCookieSecret.length >= 32 ? rawCookieSecret : undefined;
  const signingJwk = source.MCP_OAUTH_SIGNING_JWK?.trim() || undefined;

  return {
    enabled,
    resourceUrl,
    issuerUrl,
    store,
    cookieSecret,
    signingJwk,
  };
}
