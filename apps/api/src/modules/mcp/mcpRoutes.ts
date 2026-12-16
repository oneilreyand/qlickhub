import {
  Router,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from 'express';
import {
  bearerAuthChallengeResponse,
  createMcpHandler,
  getOAuthProtectedResourceMetadataUrl,
  verifyBearerToken,
  type AuthInfo,
  type OAuthTokenVerifier,
} from '@modelcontextprotocol/server';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { mcpApiRateLimiter } from '../../http/middleware/rateLimit.js';
import type { McpResourceRuntime } from './mcpAuthServer.js';
import { buildMcpServer } from './mcpServerFactory.js';
import { toSdkTokenVerifier } from './mcpTokenVerifier.js';

export type McpAuthenticatedRequest = Request & { auth?: AuthInfo };

const REQUIRED_SCOPES = ['mcp'];

async function sendWebResponse(res: Response, response: globalThis.Response): Promise<void> {
  res.status(response.status);
  response.headers.forEach((value, key) => res.setHeader(key, value));
  res.send(Buffer.from(await response.arrayBuffer()));
}

function sendProtectedResourceMetadata(res: Response, resourceUrl: URL, issuerUrl: URL): void {
  res.json({
    resource: resourceUrl.href,
    authorization_servers: [issuerUrl.href],
    scopes_supported: REQUIRED_SCOPES,
    bearer_methods_supported: ['header'],
    resource_name: 'Qlick Hub',
  });
}

function defaultResolveRuntime(req: Request): McpResourceRuntime | undefined {
  return req.app.locals.mcpResourceRuntime as McpResourceRuntime | undefined;
}

/**
 * Mounts the stateless `/mcp` resource server and RFC 9728 protected resource metadata endpoint
 * (`QLICKHUB-PRODUCT-MCP` P1b). Passes through (`next()`) when MCP OAuth is disabled.
 */
export function createMcpRouter(
  resolveRuntime: (req: Request) => McpResourceRuntime | undefined = defaultResolveRuntime,
  verifierOverride?: OAuthTokenVerifier,
  rateLimiter: RequestHandler = mcpApiRateLimiter,
): Router {
  const router = Router();
  const handler = createMcpHandler(buildMcpServer, { legacy: 'stateless', responseMode: 'json' });
  const nodeHandler = toNodeHandler(handler);

  const guardEnabled =
    (middleware: RequestHandler): RequestHandler =>
    (req, res, next) => {
      if (!resolveRuntime(req)) {
        next();
        return;
      }
      middleware(req, res, next);
    };

  const handleMcp = async (req: McpAuthenticatedRequest, res: Response, next: NextFunction) => {
    const runtime = resolveRuntime(req);
    if (!runtime) {
      next();
      return;
    }
    const resourceMetadataUrl = getOAuthProtectedResourceMetadataUrl(runtime.resourceUrl);
    const verifier = verifierOverride ?? toSdkTokenVerifier(runtime.verifier);
    try {
      req.auth = await verifyBearerToken(req.get('authorization'), {
        verifier,
        expectedResource: runtime.resourceUrl,
        resourceMetadataUrl,
        requiredScopes: REQUIRED_SCOPES,
      });
    } catch (error) {
      await sendWebResponse(
        res,
        bearerAuthChallengeResponse(error, {
          resourceMetadataUrl,
          requiredScopes: REQUIRED_SCOPES,
        }),
      );
      return;
    }
    try {
      await nodeHandler(req, res, req.body);
    } catch (error) {
      next(error);
    }
  };

  router.get('/.well-known/oauth-protected-resource/mcp', (req, res, next) => {
    const runtime = resolveRuntime(req);
    if (!runtime || runtime.resourceUrl.pathname !== '/mcp') {
      next();
      return;
    }
    sendProtectedResourceMetadata(res, runtime.resourceUrl, runtime.issuerUrl);
  });

  router.get('/.well-known/oauth-protected-resource', (req, res, next) => {
    const runtime = resolveRuntime(req);
    if (!runtime || runtime.resourceUrl.pathname !== '/mcp') {
      next();
      return;
    }
    sendProtectedResourceMetadata(res, runtime.resourceUrl, runtime.issuerUrl);
  });

  router.all('/mcp', guardEnabled(rateLimiter), (req, res, next) => {
    const runtime = resolveRuntime(req);
    if (!runtime || runtime.resourceUrl.pathname !== '/mcp') {
      next();
      return;
    }
    void handleMcp(req as McpAuthenticatedRequest, res, next);
  });

  // Dynamic fallback for non-default resourceUrl paths in isolated tests.
  router.use((req, res, next) => {
    const runtime = resolveRuntime(req);
    if (!runtime || runtime.resourceUrl.pathname === '/mcp') {
      next();
      return;
    }
    const metadataPath = new URL(getOAuthProtectedResourceMetadataUrl(runtime.resourceUrl))
      .pathname;
    if (req.method === 'GET' && req.path === metadataPath) {
      sendProtectedResourceMetadata(res, runtime.resourceUrl, runtime.issuerUrl);
      return;
    }
    if (req.path === runtime.resourceUrl.pathname) {
      rateLimiter(req, res, (err) => {
        if (err) {
          next(err);
          return;
        }
        void handleMcp(req as McpAuthenticatedRequest, res, next);
      });
      return;
    }
    next();
  });

  return router;
}

export const mcpRoutes = createMcpRouter();
