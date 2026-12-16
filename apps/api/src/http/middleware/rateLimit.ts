import { createHmac } from 'node:crypto';
import { Redis } from '@upstash/redis';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import type { RequestHandler } from 'express';
import { env } from '../../config/env.js';
import { DistributedRateLimiter, DistributedRateLimitStore } from './distributedRateLimitStore.js';
import { ExactSlidingWindowRateLimiter } from './exactSlidingWindowRateLimiter.js';
import { PostgresRateLimiter } from './postgresRateLimiter.js';
import { sequelize } from '../../db/sequelize.js';

const rateLimitMessage = {
  code: 'RATE_LIMITED',
  message: 'Too many requests. Please try again later.',
};

// Keep the existing per-minute throughput while shortening the maximum wait a user sees.
export const API_RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
export const API_RATE_LIMIT_PRODUCTION_MAX = 100;
export const LOGIN_RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
export const LOGIN_RATE_LIMIT_PRODUCTION_MAX = 3;

export const apiRateLimiter = rateLimit({
  windowMs: API_RATE_LIMIT_WINDOW_MS,
  limit: env.NODE_ENV === 'production' ? API_RATE_LIMIT_PRODUCTION_MAX : 10000,
  skip: () => env.NODE_ENV === 'test',
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  identifier: 'api',
  message: rateLimitMessage,
}) as unknown as RequestHandler;

export const loginRateLimiter = rateLimit({
  windowMs: LOGIN_RATE_LIMIT_WINDOW_MS,
  limit: env.NODE_ENV === 'production' ? LOGIN_RATE_LIMIT_PRODUCTION_MAX : 1000,
  skip: () => env.NODE_ENV !== 'production',
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  identifier: 'login',
  skipSuccessfulRequests: true,
  message: rateLimitMessage,
}) as unknown as RequestHandler;

// Credential recovery (audit E4): limit unauthenticated forgot/reset attempts per client IP to slow
// email flooding and reset-token guessing. Responses stay generic; only the 429 reveals throttling.
export const FORGOT_PASSWORD_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const FORGOT_PASSWORD_RATE_LIMIT_PRODUCTION_MAX = 5;
export const RESET_PASSWORD_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const RESET_PASSWORD_RATE_LIMIT_PRODUCTION_MAX = 10;

export interface CredentialRecoveryRateLimiterOptions {
  identifier: 'forgot-password' | 'reset-password';
  windowMs: number;
  productionLimit: number;
  environment?: 'development' | 'production' | 'test';
}

export function createCredentialRecoveryRateLimiter(
  options: CredentialRecoveryRateLimiterOptions,
): RequestHandler {
  const environment = options.environment ?? env.NODE_ENV;
  const enforced =
    environment === 'production' || env.VERCEL_ENV === 'preview' || env.VERCEL_ENV === 'production';
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.productionLimit,
    skip: () => !enforced,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    identifier: options.identifier,
    message: {
      code: 'RATE_LIMITED',
      message: 'Too many password recovery attempts. Please wait before trying again.',
    },
  }) as unknown as RequestHandler;
}

export const forgotPasswordRateLimiter = createCredentialRecoveryRateLimiter({
  identifier: 'forgot-password',
  windowMs: FORGOT_PASSWORD_RATE_LIMIT_WINDOW_MS,
  productionLimit: FORGOT_PASSWORD_RATE_LIMIT_PRODUCTION_MAX,
});

export const resetPasswordRateLimiter = createCredentialRecoveryRateLimiter({
  identifier: 'reset-password',
  windowMs: RESET_PASSWORD_RATE_LIMIT_WINDOW_MS,
  productionLimit: RESET_PASSWORD_RATE_LIMIT_PRODUCTION_MAX,
});

/**
 * Strict rate limiter for notification utility endpoints (/test, /check-deadlines).
 * Identifies user via `req.user.userId` (populated by `authenticate` middleware)
 * so the limit is per-user, not per-IP. Allows 5 requests per minute.
 */
export const notificationRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  limit: env.NODE_ENV === 'production' ? 15 : 1000,
  skip: () => env.NODE_ENV === 'test',
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  identifier: 'notification',
  keyGenerator: (req) => {
    // Use authenticated userId for per-user rate limiting; fallback to IP
    const user = (req as typeof req & { user?: { userId?: string } }).user;
    return user?.userId || ipKeyGenerator(req.ip || 'unknown');
  },
  message: {
    code: 'RATE_LIMITED',
    message: 'Too many requests to this endpoint. Please wait before trying again.',
  },
}) as unknown as RequestHandler;

export const DEFAULT_LINK_PREVIEW_RATE_LIMIT = 30;
export const DEFAULT_LINK_PREVIEW_WINDOW_MS = 60 * 1000;

export interface LinkPreviewRateLimiterOptions {
  windowMs?: number;
  limit?: number;
  skip?: (req: any, res: any) => boolean;
  environment?: 'development' | 'production' | 'test';
  store?: 'memory' | 'upstash' | 'postgres';
  distributedLimiter?: DistributedRateLimiter;
  identifierSecret?: string;
  onStoreFailure?: () => void;
}

const UPSTASH_TIMEOUT_MS = 750;

function createUpstashLimiter(limit: number, windowMs: number): DistributedRateLimiter {
  const redis = new Redis({
    url: env.UPSTASH_REDIS_REST_URL!,
    token: env.UPSTASH_REDIS_REST_TOKEN!,
  });
  return new ExactSlidingWindowRateLimiter(redis, {
    limit,
    windowMs,
    timeoutMs: UPSTASH_TIMEOUT_MS,
  });
}

function opaqueRateLimitKey(rawIdentifier: string, secret: string): string {
  return createHmac('sha256', secret).update(rawIdentifier).digest('hex');
}

/**
 * Factory to create link preview rate limiter instances.
 * Enables behavioral testing without mutating production instances or global state.
 */
export function createLinkPreviewRateLimiter(
  options: LinkPreviewRateLimiterOptions = {},
): RequestHandler {
  const environment = options.environment ?? env.NODE_ENV;
  const windowMs = options.windowMs ?? DEFAULT_LINK_PREVIEW_WINDOW_MS;
  const limit =
    options.limit ??
    (environment === 'production' || env.VERCEL_ENV === 'preview' || env.VERCEL_ENV === 'production'
      ? DEFAULT_LINK_PREVIEW_RATE_LIMIT
      : 500);
  const storeType = options.store ?? env.LINK_PREVIEW_RATE_LIMIT_STORE;
  const identifierSecret = options.identifierSecret ?? env.RATE_LIMIT_KEY_SECRET;
  const distributedLimiter =
    storeType === 'upstash'
      ? (options.distributedLimiter ?? createUpstashLimiter(limit, windowMs))
      : storeType === 'postgres'
        ? (options.distributedLimiter ?? new PostgresRateLimiter(sequelize, { limit, windowMs }))
        : undefined;

  if (storeType !== 'memory' && !identifierSecret) {
    throw new Error('RATE_LIMIT_KEY_SECRET is required for the distributed rate limiter.');
  }

  return rateLimit({
    windowMs,
    limit,
    skip: options.skip ?? (() => environment === 'test'),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    identifier: 'link-preview',
    keyGenerator: (req) => {
      const user = (req as typeof req & { user?: { userId?: string } }).user;
      const rawIdentifier = user?.userId
        ? `user:${user.userId}`
        : `ip:${ipKeyGenerator(req.ip || 'unknown')}`;
      return storeType !== 'memory'
        ? opaqueRateLimitKey(rawIdentifier, identifierSecret!)
        : rawIdentifier;
    },
    ...(distributedLimiter
      ? {
          store: new DistributedRateLimitStore(distributedLimiter, {
            onProviderFailure:
              options.onStoreFailure ??
              (() => {
                console.warn(
                  '[RateLimit] Distributed link-preview store unavailable; using local fallback.',
                );
              }),
          }),
        }
      : {}),
    message: {
      code: 'RATE_LIMITED',
      message: 'Too many link preview requests. Please wait before trying again.',
    },
  }) as unknown as RequestHandler;
}

/**
 * Production rate limiter for link preview and URL metadata resolution endpoint (/v1/meta/link-preview).
 * Allows 30 requests per minute per authenticated user (or IP fallback).
 */
export const linkPreviewRateLimiter = createLinkPreviewRateLimiter();

export type McpRateLimiterIdentifier =
  'mcp-oauth-login' | 'mcp-oauth-register' | 'mcp-oauth-endpoint' | 'mcp-api';

export interface McpRateLimiterOptions {
  identifier: McpRateLimiterIdentifier;
  windowMs: number;
  limit: number;
  skipSuccessfulRequests?: boolean;
  /** Override enforcement check (defaults to NODE_ENV=production or VERCEL_ENV=preview/production). */
  enforce?: boolean;
  environment?: 'development' | 'production' | 'test';
  vercelEnv?: string;
  store?: 'memory' | 'postgres';
  distributedLimiter?: DistributedRateLimiter;
  identifierSecret?: string;
  onStoreFailure?: () => void;
}

/**
 * Distributed PostgreSQL rate limiter for MCP & OAuth endpoints (ADR-051).
 * Reuses `PostgresRateLimiter` + `DistributedRateLimitStore` in Preview and Production so limits
 * share counters across serverless instances; stays active in Vercel Preview even if NODE_ENV !== 'production'.
 */
export function createMcpRateLimiter(options: McpRateLimiterOptions): RequestHandler {
  const environment = options.environment ?? env.NODE_ENV;
  const vercelEnv = options.vercelEnv ?? env.VERCEL_ENV;
  const enforced =
    options.enforce ??
    (environment === 'production' || vercelEnv === 'preview' || vercelEnv === 'production');
  const storeType = options.store ?? (enforced ? 'postgres' : 'memory');
  const identifierSecret = options.identifierSecret ?? env.RATE_LIMIT_KEY_SECRET;

  if (storeType === 'postgres' && !identifierSecret) {
    throw new Error('RATE_LIMIT_KEY_SECRET is required for the distributed MCP rate limiter.');
  }

  const distributedLimiter =
    storeType === 'postgres'
      ? (options.distributedLimiter ??
        new PostgresRateLimiter(sequelize, {
          limit: options.limit,
          windowMs: options.windowMs,
        }))
      : undefined;

  return rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    skip: () => !enforced,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    identifier: options.identifier,
    skipSuccessfulRequests: options.skipSuccessfulRequests ?? false,
    keyGenerator: (req) => {
      const rawIdentifier = `${options.identifier}:${ipKeyGenerator(req.ip || 'unknown')}`;
      return storeType === 'postgres'
        ? opaqueRateLimitKey(rawIdentifier, identifierSecret!)
        : rawIdentifier;
    },
    ...(distributedLimiter
      ? {
          store: new DistributedRateLimitStore(distributedLimiter, {
            onProviderFailure:
              options.onStoreFailure ??
              (() => {
                console.warn(
                  `[RateLimit] Distributed ${options.identifier} store unavailable; using local fallback.`,
                );
              }),
          }),
        }
      : {}),
    message: rateLimitMessage,
  }) as unknown as RequestHandler;
}

export const oauthLoginRateLimiter = createMcpRateLimiter({
  identifier: 'mcp-oauth-login',
  windowMs: 5 * 60 * 1000,
  limit: 10,
});

export const oauthRegisterRateLimiter = createMcpRateLimiter({
  identifier: 'mcp-oauth-register',
  windowMs: 15 * 60 * 1000,
  limit: 10,
});

export const oauthEndpointRateLimiter = createMcpRateLimiter({
  identifier: 'mcp-oauth-endpoint',
  windowMs: 5 * 60 * 1000,
  limit: 60,
});

export const mcpApiRateLimiter = createMcpRateLimiter({
  identifier: 'mcp-api',
  windowMs: 5 * 60 * 1000,
  limit: 120,
});
