import { Router, type Response } from 'express';
import { z } from 'zod';
import {
  LeaderFlowQuerySchema,
  LeaderQualityBoardQuerySchema,
  LeaderPipelineQuerySchema,
  LeaderWorkloadQuerySchema,
  LeaderBlockerBoardQuerySchema,
  LeaderTeamReportQuerySchema,
} from '@qlick/contracts';
import { authenticate, type AuthenticatedRequest } from '../../http/middleware/authenticate.js';
import { sendProblemDetails } from '../../http/problemDetails.js';
import { getLeaderPipelineSummary } from './leaderPipeline.js';
import { getLeaderFlowMetrics } from './flowMetrics.js';
import { getLeaderQualityBoard } from './qualityBoard.js';
import { getLeaderWorkload } from './workload.js';
import { getLeaderBlockerBoard } from './blockerBoard.js';
import { getLeaderFeatureDetail } from './featureDetail.js';
import { getLeaderTeamReport } from './teamReport.js';
import { ledWorkspaceIds, openLeaderStream, registerLeaderLiveHooks } from './leaderLiveUpdates.js';

/** LEADER-PIPELINE-HUB P1 (ADR-045): pipeline + health summary for leaders (Owner/Admin). */
export const leaderPipelineRoutes = Router();

leaderPipelineRoutes.use('/leader/pipeline', authenticate);
leaderPipelineRoutes.use('/leader/stream', authenticate);
leaderPipelineRoutes.use('/leader/flow', authenticate);
leaderPipelineRoutes.use('/leader/workload', authenticate);
leaderPipelineRoutes.use('/leader/blockers', authenticate);
leaderPipelineRoutes.use('/leader/features', authenticate);
leaderPipelineRoutes.use('/leader/quality-board', authenticate);
leaderPipelineRoutes.use('/leader/team-report', authenticate);
registerLeaderLiveHooks();

leaderPipelineRoutes.get('/leader/pipeline', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const parsed = LeaderPipelineQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendProblemDetails(res, parsed.error, {
        zodDetail: 'Filter Workspace atau minggu tidak valid.',
      });
    }
    const data = await getLeaderPipelineSummary(
      req.user!.userId,
      parsed.data.workspaceIds,
      new Date(),
      parsed.data.week,
    );
    return res.status(200).json({ data });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
});

// LEADER-PIPELINE-HUB P5: one SSE stream for every Workspace the user leads. Events say only
// which Workspace changed; the client reloads `/leader/pipeline`.
leaderPipelineRoutes.get('/leader/stream', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const workspaceIds = await ledWorkspaceIds(req.user!.userId);
    if (workspaceIds.length === 0) {
      throw new Error('FORBIDDEN: Leader Hub hanya untuk Owner atau Admin sebuah Workspace.');
    }
    const close = openLeaderStream(req.user!.userId, workspaceIds, res);
    req.on('close', close);
  } catch (error) {
    if (!res.headersSent) sendProblemDetails(res, error);
  }
});

// LEADER-PIPELINE-HUB P6: lead/cycle time, stage time, throughput and on-time rate.
leaderPipelineRoutes.get('/leader/flow', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const parsed = LeaderFlowQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendProblemDetails(res, parsed.error, {
        zodDetail: 'Filter metrik alur tidak valid.',
      });
    }
    const led = await ledWorkspaceIds(req.user!.userId);
    if (led.length === 0) {
      throw new Error('FORBIDDEN: Leader Hub hanya untuk Owner atau Admin sebuah Workspace.');
    }
    const requested = parsed.data.workspaceIds;
    const workspaceIds = requested.length ? requested.filter((id) => led.includes(id)) : led;
    const data = await getLeaderFlowMetrics(workspaceIds, parsed.data.timeframe);
    return res.status(200).json({ data });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
});

// LEADER-PIPELINE-HUB P10 (AC-10.1, AC-10.2): team and per-Feature quality, same window as /flow.
leaderPipelineRoutes.get(
  '/leader/quality-board',
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = LeaderQualityBoardQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        return sendProblemDetails(res, parsed.error, {
          zodDetail: 'Filter kualitas tidak valid.',
        });
      }
      const led = await ledWorkspaceIds(req.user!.userId);
      if (led.length === 0) {
        throw new Error('FORBIDDEN: Leader Hub hanya untuk Owner atau Admin sebuah Workspace.');
      }
      const requested = parsed.data.workspaceIds;
      const workspaceIds = requested.length ? requested.filter((id) => led.includes(id)) : led;
      const data = await getLeaderQualityBoard(
        req.user!.userId,
        workspaceIds,
        parsed.data.timeframe,
      );
      return res.status(200).json({ data });
    } catch (error) {
      return sendProblemDetails(res, error);
    }
  },
);

// LEADER-PIPELINE-HUB P8 (AC-8.1, AC-8.2): weekly load per member for the "Beban kerja" tab.
leaderPipelineRoutes.get('/leader/workload', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const parsed = LeaderWorkloadQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendProblemDetails(res, parsed.error, {
        zodDetail: 'Filter Workspace atau jumlah minggu tidak valid.',
      });
    }
    const led = await ledWorkspaceIds(req.user!.userId);
    if (led.length === 0) {
      throw new Error('FORBIDDEN: Leader Hub hanya untuk Owner atau Admin sebuah Workspace.');
    }
    const requested = parsed.data.workspaceIds;
    const workspaceIds = requested.length ? requested.filter((id) => led.includes(id)) : led;
    const data = await getLeaderWorkload(workspaceIds, parsed.data.weeks);
    return res.status(200).json({ data });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
});

// LEADER-PIPELINE-HUB P9 (AC-9.1, AC-9.2): open blockers, 30-day resolution and category pattern.
leaderPipelineRoutes.get('/leader/blockers', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const parsed = LeaderBlockerBoardQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendProblemDetails(res, parsed.error, { zodDetail: 'Filter Workspace tidak valid.' });
    }
    const data = await getLeaderBlockerBoard(req.user!.userId, parsed.data.workspaceIds);
    return res.status(200).json({ data });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
});

// LEADER-PIPELINE-HUB P12 (AC-12.1): one active Feature with stages, reasons and Subtasks.
leaderPipelineRoutes.get(
  '/leader/features/:featureId',
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = z.string().uuid().safeParse(req.params.featureId);
      if (!parsed.success) {
        throw new Error('NOT_FOUND: Feature tidak ditemukan di Workspace yang kamu pimpin.');
      }
      const data = await getLeaderFeatureDetail(req.user!.userId, parsed.data);
      return res.status(200).json({ data });
    } catch (error) {
      return sendProblemDetails(res, error);
    }
  },
);

// LEADER-PIPELINE-HUB P11 (AC-11.1, AC-11.2): weekly/monthly team report ("Laporan tim").
leaderPipelineRoutes.get(
  '/leader/team-report',
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const parsed = LeaderTeamReportQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        return sendProblemDetails(res, parsed.error, {
          zodDetail: 'Filter Workspace, periode atau tanggal laporan tidak valid.',
        });
      }
      const led = await ledWorkspaceIds(req.user!.userId);
      if (led.length === 0) {
        throw new Error('FORBIDDEN: Leader Hub hanya untuk Owner atau Admin sebuah Workspace.');
      }
      const requested = parsed.data.workspaceIds;
      const workspaceIds = requested.length ? requested.filter((id) => led.includes(id)) : led;
      const data = await getLeaderTeamReport(
        req.user!.userId,
        workspaceIds,
        parsed.data.period,
        parsed.data.date,
      );
      return res.status(200).json({ data });
    } catch (error) {
      return sendProblemDetails(res, error);
    }
  },
);
