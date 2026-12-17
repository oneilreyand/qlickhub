import type { Response } from 'express';
import {
  AssignmentConflictPreviewInputSchema,
  TeamCapacityTimelineQuerySchema,
} from '@qlick/contracts';
import type { ZodType, ZodTypeDef } from 'zod';
import { capacityService } from './capacityService.js';
import type { WorkspaceRequest } from '../../policies/workspacePolicy.js';
import { sendProblemDetails } from '../../http/problemDetails.js';

async function handleCapacityRequest<TOutput, TResult>(
  req: WorkspaceRequest,
  res: Response,
  schema: ZodType<TOutput, ZodTypeDef, unknown>,
  rawInput: unknown,
  handler: (workspaceId: string, actorId: string, input: TOutput) => Promise<TResult>,
  fallbackDetail: string,
): Promise<Response> {
  const actorId = req.user?.userId;
  const workspaceId = req.params.workspaceId;

  if (!actorId) {
    return sendProblemDetails(res, new Error('UNAUTHORIZED: Authentication required.'));
  }

  const parseResult = schema.safeParse(rawInput);
  if (!parseResult.success) {
    return sendProblemDetails(res, parseResult.error, {
      zodDetail: parseResult.error.errors[0]?.message || 'Invalid input data.',
    });
  }

  try {
    const data = await handler(workspaceId, actorId, parseResult.data);
    return res.status(200).json(data);
  } catch (error) {
    return sendProblemDetails(res, error, { fallbackDetail });
  }
}

export async function previewAssignmentConflict(
  req: WorkspaceRequest,
  res: Response,
): Promise<Response> {
  return handleCapacityRequest(
    req,
    res,
    AssignmentConflictPreviewInputSchema,
    { ...req.body, workspaceId: req.params.workspaceId },
    (workspaceId, actorId, input) =>
      capacityService.previewAssignmentConflict(workspaceId, actorId, input),
    'An error occurred while calculating workload conflict.',
  );
}

export async function getTeamTimeline(req: WorkspaceRequest, res: Response): Promise<Response> {
  return handleCapacityRequest(
    req,
    res,
    TeamCapacityTimelineQuerySchema,
    { ...req.query, workspaceId: req.params.workspaceId },
    (workspaceId, actorId, input) =>
      capacityService.getTeamCapacityTimeline(workspaceId, actorId, input),
    'An error occurred while retrieving team capacity timeline.',
  );
}
