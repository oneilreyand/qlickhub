import type { Response } from 'express';
import { z } from 'zod';
import {
  CreateBugEvidenceLinkSchema,
  CreateBugSchema,
  ListBugsQuerySchema,
  UpdateBugSchema,
  CreateBugResolutionEventSchema,
  CreateBugRetestAttemptSchema,
  CreateBugRetestRunSchema,
  ReopenBugSchema,
  TriageBugSchema,
  UpdateBugProductionFollowUpSchema,
  ListMyBugsQuerySchema,
} from '@qlick/contracts';
import type { AuthenticatedRequest } from '../../http/middleware/authenticate.js';
import { bugService } from './bugService.js';
import { sendProblemDetails } from '../../http/problemDetails.js';

export async function listBugs(req: AuthenticatedRequest, res: Response) {
  try {
    const query = ListBugsQuerySchema.parse(req.query);
    const bugs = await bugService.listBugs(req.params.workspaceId, req.user!.userId, query);
    return res.status(200).json({ bugs });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function getBug(req: AuthenticatedRequest, res: Response) {
  try {
    const bugId = z.string().uuid().parse(req.params.bugId);
    const bug = await bugService.getBug(req.params.workspaceId, bugId, req.user!.userId);
    return res.status(200).json({ bug });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function createBug(req: AuthenticatedRequest, res: Response) {
  try {
    const input = CreateBugSchema.parse({ ...req.body, workspaceId: req.params.workspaceId });
    const bug = await bugService.createBug(req.user!.userId, input);
    return res.status(201).json({ bug });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function updateBug(req: AuthenticatedRequest, res: Response) {
  try {
    const input = UpdateBugSchema.parse({
      ...req.body,
      workspaceId: req.params.workspaceId,
      bugId: req.params.bugId,
    });
    const bug = await bugService.updateBug(req.user!.userId, input);
    return res.status(200).json({ bug });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}
export async function createBugResolutionEvent(req: AuthenticatedRequest, res: Response) {
  try {
    const input = CreateBugResolutionEventSchema.parse({
      ...req.body,
      workspaceId: req.params.workspaceId,
      bugId: req.params.bugId,
    });
    const resolutionEvent = await bugService.createResolutionEvent(req.user!.userId, input);
    return res.status(201).json({ resolutionEvent });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}
export async function createBugRetestAttempt(req: AuthenticatedRequest, res: Response) {
  try {
    const input = CreateBugRetestAttemptSchema.parse({
      ...req.body,
      workspaceId: req.params.workspaceId,
      bugId: req.params.bugId,
    });
    const retestAttempt = await bugService.createRetestAttempt(req.user!.userId, input);
    return res.status(201).json({ retestAttempt });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}
export async function reopenBug(req: AuthenticatedRequest, res: Response) {
  try {
    const input = ReopenBugSchema.parse({
      ...req.body,
      workspaceId: req.params.workspaceId,
      bugId: req.params.bugId,
    });
    const bug = await bugService.reopenBug(req.user!.userId, input);
    return res.status(200).json({ bug });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}
export async function getBugTriageOptions(req: AuthenticatedRequest, res: Response) {
  try {
    const options = await bugService.getTriageOptions(
      req.user!.userId,
      req.params.workspaceId,
      z.string().uuid().parse(req.params.bugId),
    );
    return res.status(200).json(options);
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}
export async function triageBug(req: AuthenticatedRequest, res: Response) {
  try {
    const input = TriageBugSchema.parse(req.body);
    const bug = await bugService.triageBug(
      req.user!.userId,
      req.params.workspaceId,
      z.string().uuid().parse(req.params.bugId),
      input,
    );
    return res.status(200).json({ bug });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}
export async function createBugRetestRun(req: AuthenticatedRequest, res: Response) {
  try {
    const input = CreateBugRetestRunSchema.parse({
      workspaceId: req.params.workspaceId,
      bugId: req.params.bugId,
    });
    const retestRun = await bugService.createRetestRun(req.user!.userId, input);
    return res.status(retestRun.reused ? 200 : 201).json({ retestRun });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}
export async function getBugRetestHistory(req: AuthenticatedRequest, res: Response) {
  try {
    const history = await bugService.getRetestHistory(
      req.params.workspaceId,
      z.string().uuid().parse(req.params.bugId),
      req.user!.userId,
    );
    return res.status(200).json({ history });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function addBugEvidenceLink(req: AuthenticatedRequest, res: Response) {
  try {
    const input = CreateBugEvidenceLinkSchema.parse({
      ...req.body,
      workspaceId: req.params.workspaceId,
      bugId: req.params.bugId,
    });
    const kind = req.query.kind === 'resolution' ? 'resolution' : 'triage';
    const evidenceLink = await bugService.addBugEvidenceLink(
      req.user!.userId,
      req.params.workspaceId,
      req.params.bugId,
      input,
      kind,
    );
    return res.status(201).json({ evidenceLink });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function listBugActivity(req: AuthenticatedRequest, res: Response) {
  try {
    const bugId = z.string().uuid().parse(req.params.bugId);
    const activity = await bugService.listBugActivity(
      req.params.workspaceId,
      bugId,
      req.user!.userId,
    );
    return res.status(200).json({ activity });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function listMyBugs(req: AuthenticatedRequest, res: Response) {
  try {
    const query = ListMyBugsQuerySchema.parse(req.query);
    return res.status(200).json(await bugService.listMyBugs(req.user!.userId, query));
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function updateBugProductionFollowUp(req: AuthenticatedRequest, res: Response) {
  try {
    const bugId = z.string().uuid().parse(req.params.bugId);
    const input = UpdateBugProductionFollowUpSchema.parse(req.body);
    const bug = await bugService.updateProductionFollowUp(
      req.user!.userId,
      req.params.workspaceId,
      bugId,
      input,
    );
    return res.status(200).json({ bug });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}
