import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { checkDatabaseConnection } from './db/sequelize.js';
import { getAppliedMigrationStatus } from './db/migrationStatus.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { workspaceRoutes } from './modules/workspaces/workspaceRoutes.js';
import { folderRoutes } from './modules/folders/folderRoutes.js';
import { taskRoutes } from './modules/tasks/taskRoutes.js';
import { requirementRoutes } from './modules/requirements/requirementRoutes.js';
import { qaDocumentRoutes } from './modules/qaDocuments/qaDocumentRoutes.js';
import { traceabilityRoutes } from './modules/traceability/traceabilityRoutes.js';
import { testManagementRoutes } from './modules/testManagement/testManagementRoutes.js';
import { bugRoutes } from './modules/bugs/bugRoutes.js';
import { ticketRoutes } from './modules/tickets/ticketRoutes.js';
import { releaseDecisionRoutes } from './modules/releaseDecisions/releaseDecisionRoutes.js';
import { notificationRoutes } from './modules/notifications/notificationRoutes.js';
import { cronRoutes } from './modules/cron/cronRoutes.js';
import { attachmentRoutes } from './modules/attachments/attachmentRoutes.js';
import { realtimeRoutes } from './modules/realtime/realtimeRoutes.js';
import { metaRoutes } from './modules/meta/metaRoutes.js';
import { workQueueRoutes } from './modules/workQueue/workQueueRoutes.js';
import { featureReadinessRoutes } from './modules/featureReadiness/featureReadinessRoutes.js';
import { featureSpecRoutes } from './modules/featureSpecs/featureSpecRoutes.js';
import { qrisSandboxRoutes } from './modules/qrisSandbox/qrisSandboxRoutes.js';
import { capacityRoutes } from './modules/capacity/capacityRoutes.js';
import { leaderRoutes } from './modules/leader/leaderRoutes.js';
import { memberAccessRoutes } from './modules/workspaces/memberAccessRoutes.js';
import { myWorkRoutes } from './modules/myWork/myWorkRoutes.js';
import { leaderPipelineRoutes } from './modules/leader/leaderPipelineRoutes.js';
import { corsOptions, enforceTrustedOrigin } from './http/middleware/origin.js';
import { apiRateLimiter } from './http/middleware/rateLimit.js';
import { assignRequestId, logServerError } from './http/errorLog.js';
import { rejectArchivedWorkspaceMutation } from './http/middleware/workspaceArchive.js';
import { configureProxyTrust } from './http/middleware/proxyTrust.js';
import { initMcpOAuthRuntime } from './modules/mcp/mcpAuthServer.js';
import { mcpOAuthRoutes } from './modules/mcp/mcpOAuthRoutes.js';
import { mcpRoutes } from './modules/mcp/mcpRoutes.js';

export const createApp = () => {
  const app = express();
  configureProxyTrust(app, Boolean(env.VERCEL));

  // Security & Middleware
  app.use(assignRequestId);
  app.use(helmet({ referrerPolicy: { policy: 'no-referrer' } }));
  app.use(cors(corsOptions));
  // ADR-051: Mount OAuth 2.1 routes before express.json and enforceTrustedOrigin because
  // oidc-provider parses its own token/DCR bodies and interaction POSTs verify HMAC CSRF + Origin.
  initMcpOAuthRuntime(app);
  app.use('/', mcpOAuthRoutes);
  app.use(express.json({ limit: '100kb' }));
  // ADR-040: scheduler routes authenticate with CRON_SECRET and have no browser origin, so they
  // are mounted before the origin check. Every other state-changing route stays behind it.
  app.use('/v1', cronRoutes);
  // ADR-051: MCP clients authenticate via OAuth 2.1 Bearer tokens, not browser cookies/Origin.
  app.use('/', mcpRoutes);
  app.use(enforceTrustedOrigin);

  // Health Check Endpoint (Includes PostgreSQL DB Check)
  app.get(['/health', '/v1/health'], async (_req: Request, res: Response) => {
    const dbHealth = await checkDatabaseConnection();
    const statusCode = dbHealth.connected ? 200 : 503;
    // ADR-039: latest applied migration name only, so CI can compare it with `main`.
    const migrations = dbHealth.connected ? await getAppliedMigrationStatus() : null;

    res.status(statusCode).json({
      status: dbHealth.connected ? 'ok' : 'degraded',
      service: 'authentication-api',
      timestamp: new Date().toISOString(),
      database: {
        status: dbHealth.connected ? 'connected' : 'disconnected',
        ...(env.NODE_ENV !== 'production' && dbHealth.message && { error: dbHealth.message }),
        ...(migrations && { migrations }),
      },
    });
  });

  // API Root Welcome Endpoint
  app.get('/v1', (_req: Request, res: Response) => {
    res.status(200).json({
      name: 'Authentication API',
      version: 'v1.0',
      docs: '/v1/health',
    });
  });

  // Authentication, Workspace, Folder & Task APIs
  app.use('/v1', apiRateLimiter);
  app.use('/v1', rejectArchivedWorkspaceMutation);
  app.use('/v1/auth', authRouter);
  app.use('/v1', workQueueRoutes);
  app.use('/v1', featureReadinessRoutes);
  app.use('/v1', featureSpecRoutes);
  app.use('/v1', capacityRoutes);
  app.use('/v1', leaderRoutes);
  app.use('/v1', memberAccessRoutes);
  app.use('/v1', myWorkRoutes);
  app.use('/v1', leaderPipelineRoutes);
  // USER-TICKETS: mounted before routers that guard every /workspaces/:workspaceId path, because
  // those deny `support` by default (ADR-049).
  app.use('/v1', ticketRoutes);
  app.use('/v1/workspaces', workspaceRoutes);
  app.use('/v1/workspaces/:workspaceId/folders', folderRoutes);
  app.use('/v1/projects/:projectId/folders', folderRoutes);
  app.use('/v1/workspaces/:workspaceId/tasks', taskRoutes);
  app.use('/v1', requirementRoutes);
  app.use('/v1', qaDocumentRoutes);
  app.use('/v1', attachmentRoutes);
  app.use('/v1', testManagementRoutes);
  app.use('/v1', qrisSandboxRoutes);
  app.use('/v1', traceabilityRoutes);
  app.use('/v1', bugRoutes);

  app.use('/v1', releaseDecisionRoutes);
  app.use('/v1', notificationRoutes);
  app.use('/v1', realtimeRoutes);
  app.use('/v1', metaRoutes);

  // 404 Route Handler
  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      type: 'https://api.qa-hub.com/errors/not-found',
      title: 'Not Found',
      status: 404,
      detail: 'The requested API route does not exist',
      code: 'NOT_FOUND',
    });
  });

  // Global Error Handler Middleware
  app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
    logServerError(err, req, 500, 'INTERNAL_SERVER_ERROR');
    res.status(500).json({
      type: 'https://api.qa-hub.com/errors/internal-error',
      title: 'Internal Server Error',
      status: 500,
      detail: env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
      code: 'INTERNAL_SERVER_ERROR',
    });
  });

  return app;
};
