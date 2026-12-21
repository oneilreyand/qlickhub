import { Router } from 'express';
import { authenticate } from '../../http/middleware/authenticate.js';
import { requireWorkspaceMember } from '../../policies/workspacePolicy.js';
import { PLANNER_ROLES } from '../../policies/shared.js';
import {
  featureSpecAiUserRateLimiter,
  featureSpecAiWorkspaceRateLimiter,
} from './featureSpecAiRateLimit.js';
import {
  answerFeatureSpecQuestion,
  applyFeatureSpec,
  createFeatureSpec,
  generateFeatureSpecPlan,
  generateFeatureSpecPrd,
  generateFeatureSpecTasks,
  generateFeatureSpecQuestions,
  getFeatureSpec,
  listFeatureSpecQuestions,
  listFeatureSpecs,
  saveFeatureSpecSection,
} from './featureSpecController.js';
import {
  correctPrdQaMilestone,
  getPrdQaMilestone,
  markPrdQaReceived,
  markPrdQaReviewed,
} from './prdQaController.js';

export const featureSpecRoutes = Router({ mergeParams: true });

featureSpecRoutes.use(authenticate);

featureSpecRoutes.post(
  '/workspaces/:workspaceId/feature-specs',
  requireWorkspaceMember(PLANNER_ROLES),
  createFeatureSpec,
);
featureSpecRoutes.get(
  '/workspaces/:workspaceId/feature-specs',
  requireWorkspaceMember(),
  listFeatureSpecs,
);
featureSpecRoutes.get(
  '/workspaces/:workspaceId/feature-specs/:specId',
  requireWorkspaceMember(),
  getFeatureSpec,
);
featureSpecRoutes.put(
  '/workspaces/:workspaceId/feature-specs/:specId/sections/:section',
  requireWorkspaceMember(PLANNER_ROLES),
  saveFeatureSpecSection,
);
featureSpecRoutes.post(
  '/workspaces/:workspaceId/feature-specs/:specId/apply',
  requireWorkspaceMember(PLANNER_ROLES),
  applyFeatureSpec,
);

// P5b (AC-5.4): AI Plan. AI calls are rate limited per user and per workspace.
featureSpecRoutes.get(
  '/workspaces/:workspaceId/feature-specs/:specId/questions',
  requireWorkspaceMember(),
  listFeatureSpecQuestions,
);
featureSpecRoutes.post(
  '/workspaces/:workspaceId/feature-specs/:specId/questions',
  requireWorkspaceMember(PLANNER_ROLES),
  featureSpecAiUserRateLimiter,
  featureSpecAiWorkspaceRateLimiter,
  generateFeatureSpecQuestions,
);
featureSpecRoutes.patch(
  '/workspaces/:workspaceId/feature-specs/:specId/questions/:questionId',
  requireWorkspaceMember(PLANNER_ROLES),
  answerFeatureSpecQuestion,
);
featureSpecRoutes.post(
  '/workspaces/:workspaceId/feature-specs/:specId/generate/plan',
  requireWorkspaceMember(PLANNER_ROLES),
  featureSpecAiUserRateLimiter,
  featureSpecAiWorkspaceRateLimiter,
  generateFeatureSpecPlan,
);

// P5c (AC-5.5): AI PRD, same two-layer rate limit as the AI Plan.
featureSpecRoutes.post(
  '/workspaces/:workspaceId/feature-specs/:specId/generate/prd',
  requireWorkspaceMember(PLANNER_ROLES),
  featureSpecAiUserRateLimiter,
  featureSpecAiWorkspaceRateLimiter,
  generateFeatureSpecPrd,
);

// P5d-1 (AC-5.6): AI Tasks, same two-layer rate limit as the AI Plan and PRD.
featureSpecRoutes.post(
  '/workspaces/:workspaceId/feature-specs/:specId/generate/tasks',
  requireWorkspaceMember(PLANNER_ROLES),
  featureSpecAiUserRateLimiter,
  featureSpecAiWorkspaceRateLimiter,
  generateFeatureSpecTasks,
);

// QA-KPI-DATA KD-P2 (AC-5.1–AC-5.3, ADR-054, AI-021): server-stamped PRD QA milestones.
featureSpecRoutes.get(
  '/workspaces/:workspaceId/features/:featureTaskId/prd-qa',
  requireWorkspaceMember(),
  getPrdQaMilestone,
);
featureSpecRoutes.post(
  '/workspaces/:workspaceId/features/:featureTaskId/prd-qa/received',
  requireWorkspaceMember(['qa']),
  markPrdQaReceived,
);
featureSpecRoutes.post(
  '/workspaces/:workspaceId/features/:featureTaskId/prd-qa/reviewed',
  requireWorkspaceMember(['qa']),
  markPrdQaReviewed,
);
featureSpecRoutes.put(
  '/workspaces/:workspaceId/features/:featureTaskId/prd-qa/correction',
  requireWorkspaceMember(['owner', 'admin']),
  correctPrdQaMilestone,
);
