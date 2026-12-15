import express, {
  Router,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from 'express';
import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import { errors as oidcErrors } from 'oidc-provider';
import { UserModel } from '../../db/models/user.js';
import { accessTokenFromRequest, verifyToken } from '../auth/jwt.js';
import { sessionManager } from '../auth/sessionManager.js';
import {
  oauthEndpointRateLimiter,
  oauthLoginRateLimiter,
  oauthRegisterRateLimiter,
} from '../../http/middleware/rateLimit.js';
import {
  consentPage,
  continueAsPage,
  loginPage,
  type InteractionClientDisplay,
} from './mcpInteractionViews.js';

export interface McpOAuthRateLimiters {
  login: RequestHandler;
  register: RequestHandler;
  endpoint: RequestHandler;
}

export interface McpOidcGrant {
  addOIDCScope(scope: string): void;
  addResourceScope(resource: string, scope: string): void;
  save(): Promise<string>;
}

export interface McpOidcInteractionDetails {
  uid: string;
  grantId?: string;
  params: Record<string, unknown>;
  session?: { accountId?: string };
  prompt: { name: string; details: Record<string, unknown> };
}

export interface McpOidcProvider {
  interactionDetails(req: Request, res: Response): Promise<McpOidcInteractionDetails>;
  interactionFinished(
    req: Request,
    res: Response,
    result: Record<string, unknown>,
    options: { mergeWithLastSubmission: boolean },
  ): Promise<void>;
  Client: {
    find(clientId: string): Promise<{ clientName?: string } | undefined>;
  };
  Grant: {
    new (params: { accountId: string; clientId: string }): McpOidcGrant;
    find(grantId: string): Promise<McpOidcGrant | undefined>;
  };
}

export interface McpAuthRuntime {
  provider: McpOidcProvider;
  issuerPath: string;
  interactionPrefix: string;
  csrfTokenFor(uid: string, promptName: string): string;
  verifyCsrf(
    candidate: string,
    origin: string | undefined,
    reqHost: string | undefined,
    protocol: string,
    uid: string,
    promptName: string,
  ): boolean;
  oidcCallback: RequestHandler;
}

function requestedScopesOf(details: {
  params?: Record<string, unknown>;
  prompt?: { details?: Record<string, unknown> };
}): string[] {
  const set = new Set<string>();
  const missingOidc = details.prompt?.details?.missingOIDCScope;
  if (Array.isArray(missingOidc)) {
    for (const s of missingOidc) if (typeof s === 'string' && s) set.add(s);
  }
  const missingResources = details.prompt?.details?.missingResourceScopes;
  if (missingResources && typeof missingResources === 'object') {
    for (const list of Object.values(missingResources as Record<string, unknown>)) {
      if (Array.isArray(list)) {
        for (const s of list) if (typeof s === 'string' && s) set.add(s);
      }
    }
  }
  if (set.size === 0 && typeof details.params?.scope === 'string') {
    for (const s of details.params.scope.split(/\s+/)) if (s) set.add(s);
  }
  return [...set];
}

async function browserSessionUser(req: Request): Promise<UserModel | null> {
  const token = accessTokenFromRequest(req);
  if (!token) return null;
  try {
    const payload = verifyToken(token);
    if (!payload.sessionId) return null;
    const check = await sessionManager.isSessionActive(payload.userId, payload.sessionId);
    if (!check.active) return null;
    const user = await UserModel.findByPk(payload.userId);
    return user && user.role === payload.role ? user : null;
  } catch {
    return null;
  }
}

async function clientDisplay(
  provider: McpOidcProvider,
  clientId: string,
): Promise<InteractionClientDisplay> {
  const client = await provider.Client.find(clientId).catch(() => undefined);
  return {
    name: client?.clientName || clientId,
    clientId,
    isUnverifiedDcr: !clientId.startsWith('https://'),
  };
}

function interactionSecurityHeaders(_req: Request, res: Response, next: NextFunction): void {
  // Override helmet's strict `no-referrer` so same-origin browser form POSTs send a genuine Origin,
  // and allow form-action redirects back to client HTTPS or localhost loopback redirect URIs.
  res.set('referrer-policy', 'same-origin');
  res.set(
    'content-security-policy',
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https: http://127.0.0.1:* http://localhost:* http://[::1]:*; frame-ancestors 'none'; base-uri 'none'",
  );
  next();
}

function csrfCandidateFrom(req: Request): string {
  const body = req.body as Record<string, unknown> | undefined;
  return typeof body?._csrf === 'string' ? body._csrf : '';
}

function hasValidInteractionCsrf(
  runtime: McpAuthRuntime,
  req: Request,
  uid: string,
  promptName: string,
): boolean {
  return runtime.verifyCsrf(
    csrfCandidateFrom(req),
    req.get('origin'),
    req.get('host'),
    req.protocol,
    uid,
    promptName,
  );
}

/**
 * Mounts the OAuth 2.1 authorization server endpoints under `/` when an active `McpAuthRuntime`
 * is present; passes through (`next()`) when MCP OAuth is disabled so standard 404 applies.
 */
export function createMcpOAuthRouter(
  resolveServer: (req: Request) => McpAuthRuntime | undefined = (req) =>
    req.app.locals.mcpAuthServer as McpAuthRuntime | undefined,
  rateLimiterOverrides?: Partial<McpOAuthRateLimiters>,
): Router {
  const router = Router();
  const limiters: McpOAuthRateLimiters = {
    login: rateLimiterOverrides?.login ?? oauthLoginRateLimiter,
    register: rateLimiterOverrides?.register ?? oauthRegisterRateLimiter,
    endpoint: rateLimiterOverrides?.endpoint ?? oauthEndpointRateLimiter,
  };
  const form = express.urlencoded({ extended: false, limit: '10kb' });

  const withRuntime =
    (handler: (runtime: McpAuthRuntime, req: Request, res: Response) => Promise<void>) =>
    (req: Request, res: Response, next: NextFunction) => {
      const runtime = resolveServer(req);
      if (!runtime) {
        next();
        return;
      }
      handler(runtime, req, res).catch((err) => {
        if (err instanceof oidcErrors.SessionNotFound) {
          res
            .status(400)
            .send(
              'Sesi login OAuth tidak ditemukan atau sudah kedaluwarsa. Ulangi dari client MCP Anda.',
            );
          return;
        }
        next(err);
      });
    };

  const guardEnabled =
    (middleware: RequestHandler): RequestHandler =>
    (req, res, next) => {
      if (!resolveServer(req)) {
        next();
        return;
      }
      middleware(req, res, next);
    };

  router.use(
    '/oauth/interaction',
    guardEnabled(limiters.endpoint),
    guardEnabled(interactionSecurityHeaders),
  );

  router.get(
    '/oauth/interaction/:uid',
    withRuntime(async (runtime, req, res) => {
      const details = await runtime.provider.interactionDetails(req, res);
      const clientId = String(details.params.client_id ?? '');
      const client = await clientDisplay(runtime.provider, clientId);
      const csrfToken = runtime.csrfTokenFor(details.uid, details.prompt.name);
      res.set('cache-control', 'no-store');
      if (details.prompt.name === 'login') {
        const user = await browserSessionUser(req);
        res.send(
          user
            ? continueAsPage(details.uid, client, user.name, csrfToken, runtime.interactionPrefix)
            : loginPage(details.uid, client, csrfToken, undefined, runtime.interactionPrefix),
        );
        return;
      }
      const user = await UserModel.findByPk(details.session?.accountId);
      res.send(
        consentPage({
          uid: details.uid,
          client,
          userName: user?.name ?? 'akun ini',
          redirectUri: String(details.params.redirect_uri ?? ''),
          scopes: requestedScopesOf(details),
          csrfToken,
          interactionPrefix: runtime.interactionPrefix,
        }),
      );
    }),
  );

  router.post(
    '/oauth/interaction/:uid/continue',
    guardEnabled(form),
    withRuntime(async (runtime, req, res) => {
      const details = await runtime.provider.interactionDetails(req, res);
      if (!hasValidInteractionCsrf(runtime, req, details.uid, details.prompt.name)) {
        res.status(403).send('Invalid CSRF token.');
        return;
      }
      const user = await browserSessionUser(req);
      if (!user) {
        res.redirect(303, `${runtime.interactionPrefix}/${req.params.uid}`);
        return;
      }
      await runtime.provider.interactionFinished(
        req,
        res,
        { login: { accountId: user.id } },
        { mergeWithLastSubmission: false },
      );
    }),
  );

  router.post(
    '/oauth/interaction/:uid/login',
    guardEnabled(limiters.login),
    guardEnabled(form),
    withRuntime(async (runtime, req, res) => {
      const details = await runtime.provider.interactionDetails(req, res);
      if (!hasValidInteractionCsrf(runtime, req, details.uid, details.prompt.name)) {
        res.status(403).send('Invalid CSRF token.');
        return;
      }
      const body = req.body as Record<string, unknown> | undefined;
      const email = String(body?.email ?? '').trim();
      const password = String(body?.password ?? '');
      const user = email
        ? await UserModel.findOne({ where: { email: { [Op.iLike]: email } }, paranoid: false })
        : null;
      const ok = Boolean(
        user &&
        !user.deletedAt &&
        user.passwordHash &&
        (await bcrypt.compare(password, user.passwordHash)),
      );
      if (!ok || !user) {
        const clientId = String(details.params.client_id ?? '');
        res
          .status(401)
          .send(
            loginPage(
              details.uid,
              await clientDisplay(runtime.provider, clientId),
              runtime.csrfTokenFor(details.uid, details.prompt.name),
              'Email atau password salah.',
              runtime.interactionPrefix,
            ),
          );
        return;
      }
      // Do not call sessionManager.createSession: MCP OAuth stays isolated from web session quotas.
      await runtime.provider.interactionFinished(
        req,
        res,
        { login: { accountId: user.id } },
        { mergeWithLastSubmission: false },
      );
    }),
  );

  router.post(
    '/oauth/interaction/:uid/confirm',
    guardEnabled(form),
    withRuntime(async (runtime, req, res) => {
      const details = await runtime.provider.interactionDetails(req, res);
      if (!hasValidInteractionCsrf(runtime, req, details.uid, details.prompt.name)) {
        res.status(403).send('Invalid CSRF token.');
        return;
      }
      const { prompt, params, session } = details;
      if (prompt.name !== 'consent' || !session?.accountId) {
        res.status(400).send('Interaction is not waiting for consent.');
        return;
      }
      const clientId = String(params.client_id ?? '');
      const grant = details.grantId
        ? await runtime.provider.Grant.find(details.grantId)
        : new runtime.provider.Grant({ accountId: session.accountId, clientId });
      if (!grant) {
        res.status(400).send('OAuth grant could not be loaded.');
        return;
      }
      const missingOIDCScope = prompt.details.missingOIDCScope as string[] | undefined;
      if (missingOIDCScope?.length) grant.addOIDCScope(missingOIDCScope.join(' '));
      const missingResourceScopes = prompt.details.missingResourceScopes as
        Record<string, string[]> | undefined;
      for (const [indicator, scopes] of Object.entries(missingResourceScopes ?? {})) {
        grant.addResourceScope(indicator, scopes.join(' '));
      }
      const grantId = await grant.save();
      await runtime.provider.interactionFinished(
        req,
        res,
        { consent: { grantId } },
        { mergeWithLastSubmission: true },
      );
    }),
  );

  router.post(
    '/oauth/interaction/:uid/abort',
    guardEnabled(form),
    withRuntime(async (runtime, req, res) => {
      const details = await runtime.provider.interactionDetails(req, res);
      if (!hasValidInteractionCsrf(runtime, req, details.uid, details.prompt.name)) {
        res.status(403).send('Invalid CSRF token.');
        return;
      }
      await runtime.provider.interactionFinished(
        req,
        res,
        { error: 'access_denied', error_description: 'User denied access.' },
        { mergeWithLastSubmission: false },
      );
    }),
  );

  // RFC 8414 path-inserted authorization server metadata for MCP clients.
  router.get('/.well-known/oauth-authorization-server/oauth', (req, res, next) => {
    const runtime = resolveServer(req);
    if (!runtime || runtime.issuerPath !== '/oauth') {
      next();
      return;
    }
    req.url = '/.well-known/openid-configuration';
    req.originalUrl = `${runtime.issuerPath}/.well-known/openid-configuration`;
    runtime.oidcCallback(req, res, next);
  });

  // Dynamic issuerPath fallback for tests or non-default issuer paths, plus distributed throttling.
  router.use((req, res, next) => {
    const runtime = resolveServer(req);
    if (!runtime) {
      next();
      return;
    }
    const discoveryPath = `/.well-known/oauth-authorization-server${runtime.issuerPath}`;
    if (req.method === 'GET' && req.path === discoveryPath) {
      req.url = '/.well-known/openid-configuration';
      req.originalUrl = `${runtime.issuerPath}/.well-known/openid-configuration`;
      runtime.oidcCallback(req, res, next);
      return;
    }
    const prefix = `${runtime.issuerPath}/`;
    if (req.path !== runtime.issuerPath && !req.path.startsWith(prefix)) {
      next();
      return;
    }
    const subPath = req.path.slice(runtime.issuerPath.length) || '/';
    const forwardToOidc = () => {
      const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
      req.url = `${subPath}${qs}`;
      runtime.oidcCallback(req, res, next);
    };
    const forwardAfterLimit = (err?: unknown) => {
      if (err) {
        next(err);
        return;
      }
      forwardToOidc();
    };
    if (req.method === 'POST' && subPath === '/reg') {
      limiters.register(req, res, forwardAfterLimit);
      return;
    }
    if (subPath === '/auth' || subPath === '/token') {
      limiters.endpoint(req, res, forwardAfterLimit);
      return;
    }
    forwardToOidc();
  });

  return router;
}

export const mcpOAuthRoutes = createMcpOAuthRouter();
