import { Response } from 'express';
import { ZodError } from 'zod';
import { ProblemDetail, ProblemDetailSchema } from '@qlick/contracts';
import { logServerError } from './errorLog.js';

export interface ProblemDetailsOptions {
  zodCode?: string;
  zodDetail?: string;
  conflictCode?: string;
  uniqueCode?: string;
  uniqueDetail?: string;
  uniqueStatus?: number;
  fallbackCode?: string;
  fallbackStatus?: number;
  fallbackDetail?: string;
  typeUri?: string;
}

const RFC9457_TYPE = 'https://tools.ietf.org/html/rfc9457';

const IMMUTABLE_TRIGGER_MESSAGE = /\bimmutable\b/i;

/**
 * PostgreSQL immutability triggers (RAISE EXCEPTION, SQLSTATE P0001) protect versioned audit
 * records. When one fires, the request conflicts with stored history; it is not a server fault.
 */
function isImmutableRecordTriggerError(err: unknown): boolean {
  if (!(err instanceof Error) || err.name !== 'SequelizeDatabaseError') return false;
  const parent = (err as Error & { parent?: { code?: string; message?: string } }).parent;
  if (parent?.code !== 'P0001') return false;
  return IMMUTABLE_TRIGGER_MESSAGE.test(parent.message || err.message);
}

/**
 * Transforms any caught error or unknown value into a strictly validated
 * RFC 9457 ProblemDetail object according to @qlick/contracts.
 */
export function toProblemDetail(err: unknown, options?: ProblemDetailsOptions): ProblemDetail {
  const typeUri = options?.typeUri || RFC9457_TYPE;

  if (err instanceof ZodError) {
    const formattedIssues =
      err.errors && err.errors.length > 0
        ? err.errors
            .map((e) => (e.path.length > 0 ? `${e.path.join('.')}: ${e.message}` : e.message))
            .join('; ')
        : 'Input validation failed';

    const problem: ProblemDetail = {
      type: typeUri,
      title: 'Validation Error',
      status: 400,
      detail: options?.zodDetail || formattedIssues,
      code: options?.zodCode || 'BAD_REQUEST',
      errors: err.errors.map((e) => ({
        field: e.path.join('.') || 'body',
        message: e.message,
      })),
    };
    return ProblemDetailSchema.parse(problem);
  }

  if (
    (err as { name?: string })?.name === 'SequelizeUniqueConstraintError' ||
    (err as { name?: string })?.name === 'UniqueConstraintError'
  ) {
    const problem: ProblemDetail = {
      type: typeUri,
      title: 'Bad Request',
      status: options?.uniqueStatus || 400,
      detail:
        options?.uniqueDetail ||
        (err instanceof Error
          ? err.message
          : 'A unique Requirement or Acceptance Criterion value already exists in this workspace.'),
      code: options?.uniqueCode || 'BAD_REQUEST',
    };
    return ProblemDetailSchema.parse(problem);
  }

  if (isImmutableRecordTriggerError(err)) {
    const problem: ProblemDetail = {
      type: typeUri,
      title: 'Conflict',
      status: 409,
      detail:
        'Data ini sudah terkunci untuk menjaga riwayat pengujian dan tidak dapat diubah langsung. Muat ulang halaman lalu coba lagi; bila perlu, buat revisi baru.',
      code: options?.conflictCode || 'CONFLICT',
    };
    return ProblemDetailSchema.parse(problem);
  }

  if (err instanceof Error) {
    const msg = err.message;
    const prefixMappings: Array<{ prefix: string; status: number; title: string; code: string }> = [
      { prefix: 'NOT_FOUND:', status: 404, title: 'Not Found', code: 'NOT_FOUND' },
      { prefix: 'BAD_REQUEST:', status: 400, title: 'Bad Request', code: 'BAD_REQUEST' },
      { prefix: 'FORBIDDEN:', status: 403, title: 'Forbidden', code: 'FORBIDDEN' },
      {
        prefix: 'CONFLICT:',
        status: 409,
        title: 'Conflict',
        code: options?.conflictCode || 'CONFLICT',
      },
      { prefix: 'UNAUTHORIZED:', status: 401, title: 'Unauthorized', code: 'UNAUTHORIZED' },
      {
        prefix: 'UNPROCESSABLE_ENTITY:',
        status: 422,
        title: 'Unprocessable Entity',
        code: 'UNPROCESSABLE_ENTITY',
      },
      {
        prefix: 'TOO_MANY_REQUESTS:',
        status: 429,
        title: 'Too Many Requests',
        code: 'TOO_MANY_REQUESTS',
      },
    ];

    for (const mapping of prefixMappings) {
      if (msg.startsWith(mapping.prefix)) {
        const problem: ProblemDetail = {
          type: typeUri,
          title: mapping.title,
          status: mapping.status,
          detail: msg.slice(mapping.prefix.length).trim(),
          code: mapping.code,
        };
        return ProblemDetailSchema.parse(problem);
      }
    }
  }

  const problem: ProblemDetail = {
    type: typeUri,
    title: 'Internal Server Error',
    status: options?.fallbackStatus || 500,
    detail:
      err instanceof Error
        ? err.message
        : options?.fallbackDetail || 'An unexpected error occurred',
    code: options?.fallbackCode || 'INTERNAL_SERVER_ERROR',
  };
  return ProblemDetailSchema.parse(problem);
}

/**
 * Sends a canonical RFC 9457 Problem Details response to Express Response.
 */
export function sendProblemDetails(
  res: Response,
  err: unknown,
  options?: ProblemDetailsOptions,
): Response {
  const problem = toProblemDetail(err, options);
  if (problem.status >= 500) {
    // Audit F2: every server fault leaves one structured log line; internal messages stay out of
    // Production responses (the client receives the request id header instead).
    logServerError(err, res.req, problem.status, problem.code ?? 'INTERNAL_SERVER_ERROR');
    if (process.env.NODE_ENV === 'production') {
      return res.status(problem.status).json({ ...problem, detail: 'Internal server error' });
    }
  }
  return res.status(problem.status).json(problem);
}

/**
 * Sends a canonical RFC 9457 Problem Details response with explicit HTTP status, title,
 * detail, and machine-readable code (for non-exception guard/route responses).
 */
export function sendProblem(
  res: Response,
  status: number,
  title: string,
  detail: string,
  code: string,
): Response {
  const problem = ProblemDetailSchema.parse({
    type: RFC9457_TYPE,
    title,
    status,
    detail,
    code,
  });
  return res.status(status).json(problem);
}

/**
 * Legacy alias supporting `(err, res, options)` parameter order.
 * New code should call `sendProblemDetails(res, err, options)` directly;
 * kept until `problemDetails.test.ts` and external consumers retire it.
 */
export function formatProblemDetails(
  err: unknown,
  res: Response,
  options?: ProblemDetailsOptions,
): Response {
  return sendProblemDetails(res, err, options);
}
