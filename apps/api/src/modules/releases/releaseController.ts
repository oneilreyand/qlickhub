import type { Response } from 'express';
import { z } from 'zod';
import {
  AddReleaseFeatureSchema,
  CreateReleaseSchema,
  ListReleasesQuerySchema,
  RecordReleaseQaDecisionSchema,
  RecordReleaseReleasedSchema,
  UpdateReleaseSchema,
} from '@qlick/contracts';
import type { AuthenticatedRequest } from '../../http/middleware/authenticate.js';
import { sendProblemDetails } from '../../http/problemDetails.js';
import { releaseService } from './releaseService.js';

export async function listReleases(req: AuthenticatedRequest, res: Response) {
  try {
    const query = ListReleasesQuerySchema.parse(req.query);
    const result = await releaseService.listReleases(
      req.params.workspaceId,
      req.user!.userId,
      query,
    );
    return res.status(200).json(result);
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function listEligibleReleaseFeatures(req: AuthenticatedRequest, res: Response) {
  try {
    const result = await releaseService.listEligibleFeatures(
      req.params.workspaceId,
      req.user!.userId,
    );
    return res.status(200).json(result);
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function getRelease(req: AuthenticatedRequest, res: Response) {
  try {
    const releaseId = z.string().uuid().parse(req.params.releaseId);
    const result = await releaseService.getRelease(
      req.params.workspaceId,
      req.user!.userId,
      releaseId,
    );
    return res.status(200).json(result);
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function createRelease(req: AuthenticatedRequest, res: Response) {
  try {
    const input = CreateReleaseSchema.parse(req.body);
    const result = await releaseService.createRelease(
      req.params.workspaceId,
      req.user!.userId,
      input,
    );
    return res.status(201).json(result);
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function updateRelease(req: AuthenticatedRequest, res: Response) {
  try {
    const releaseId = z.string().uuid().parse(req.params.releaseId);
    const input = UpdateReleaseSchema.parse(req.body);
    const result = await releaseService.updateRelease(
      req.params.workspaceId,
      req.user!.userId,
      releaseId,
      input,
    );
    return res.status(200).json(result);
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function addReleaseFeature(req: AuthenticatedRequest, res: Response) {
  try {
    const releaseId = z.string().uuid().parse(req.params.releaseId);
    const input = AddReleaseFeatureSchema.parse(req.body);
    const result = await releaseService.addFeature(
      req.params.workspaceId,
      req.user!.userId,
      releaseId,
      input,
    );
    return res.status(201).json(result);
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function removeReleaseFeature(req: AuthenticatedRequest, res: Response) {
  try {
    const releaseId = z.string().uuid().parse(req.params.releaseId);
    const featureTaskId = z.string().uuid().parse(req.params.featureTaskId);
    const result = await releaseService.removeFeature(
      req.params.workspaceId,
      req.user!.userId,
      releaseId,
      featureTaskId,
    );
    return res.status(200).json(result);
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function recordReleaseQaDecision(req: AuthenticatedRequest, res: Response) {
  try {
    const releaseId = z.string().uuid().parse(req.params.releaseId);
    const input = RecordReleaseQaDecisionSchema.parse(req.body);
    const result = await releaseService.recordQaDecision(
      req.params.workspaceId,
      req.user!.userId,
      releaseId,
      input,
    );
    return res.status(200).json(result);
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function recordReleasePoApproval(req: AuthenticatedRequest, res: Response) {
  try {
    const releaseId = z.string().uuid().parse(req.params.releaseId);
    const result = await releaseService.recordPoApproval(
      req.params.workspaceId,
      req.user!.userId,
      releaseId,
    );
    return res.status(200).json(result);
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function markReleaseReleased(req: AuthenticatedRequest, res: Response) {
  try {
    const releaseId = z.string().uuid().parse(req.params.releaseId);
    const input = RecordReleaseReleasedSchema.parse(req.body ?? {});
    const result = await releaseService.markReleased(
      req.params.workspaceId,
      req.user!.userId,
      releaseId,
      input,
    );
    return res.status(200).json(result);
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}
