import type { Response } from 'express';
import { z } from 'zod';
import { CorrectFeaturePrdQaMilestoneSchema } from '@qlick/contracts';
import type { AuthenticatedRequest } from '../../http/middleware/authenticate.js';
import { sendProblemDetails } from '../../http/problemDetails.js';
import { prdQaService } from './prdQaService.js';

export async function getPrdQaMilestone(req: AuthenticatedRequest, res: Response) {
  try {
    const featureTaskId = z.string().uuid().parse(req.params.featureTaskId);
    const result = await prdQaService.getMilestone(
      req.params.workspaceId,
      featureTaskId,
      req.user!.userId,
    );
    return res.status(200).json(result);
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function markPrdQaReceived(req: AuthenticatedRequest, res: Response) {
  try {
    const featureTaskId = z.string().uuid().parse(req.params.featureTaskId);
    const result = await prdQaService.markReceived(
      req.params.workspaceId,
      featureTaskId,
      req.user!.userId,
    );
    return res.status(201).json(result);
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function markPrdQaReviewed(req: AuthenticatedRequest, res: Response) {
  try {
    const featureTaskId = z.string().uuid().parse(req.params.featureTaskId);
    const result = await prdQaService.markReviewed(
      req.params.workspaceId,
      featureTaskId,
      req.user!.userId,
    );
    return res.status(200).json(result);
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function correctPrdQaMilestone(req: AuthenticatedRequest, res: Response) {
  try {
    const featureTaskId = z.string().uuid().parse(req.params.featureTaskId);
    const input = CorrectFeaturePrdQaMilestoneSchema.parse(req.body);
    const result = await prdQaService.correctMilestone(
      req.params.workspaceId,
      featureTaskId,
      req.user!.userId,
      input,
    );
    return res.status(200).json(result);
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}
