import type { NextFunction, Request, Response } from 'express';
import { sendProblem } from '../problemDetails.js';
import { UUID_PATTERN } from '../../utils/validation.js';

/**
 * Rejects malformed `:workspaceId` route parameters with RFC 9457 `400 Bad Request`
 * before downstream membership or database queries run.
 */
export function validateWorkspaceId(
  req: Request,
  res: Response,
  next: NextFunction,
): Response | void {
  const workspaceId = req.params.workspaceId;
  if (typeof workspaceId !== 'string' || !UUID_PATTERN.test(workspaceId)) {
    return sendProblem(
      res,
      400,
      'Bad Request',
      'Workspace ID must be a valid UUID.',
      'BAD_REQUEST',
    );
  }
  return next();
}
