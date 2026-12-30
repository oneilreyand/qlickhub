import { Router } from 'express';
import { authenticate } from '../../http/middleware/authenticate.js';
import { requireTaskReadAccess } from '../../http/middleware/requireTaskReadAccess.js';
import { requireWorkspaceMember } from '../../policies/workspacePolicy.js';
import { ADMIN_ROLES, PLANNER_ROLES } from '../../policies/shared.js';
import {
  createFeatureReadinessBaseline,
  createFeatureReadinessReview,
  createRequirementFinding,
  addRequirementFindingClarification,
  addRequirementFindingTriagePosition,
  changeRequirementFindingStatus,
  getFeatureReadiness,
  getRequirementFindings,
  recordRequirementFindingGovernanceDecision,
} from './featureReadinessController.js';

export const featureReadinessRoutes = Router({ mergeParams: true });

featureReadinessRoutes.use(authenticate);

featureReadinessRoutes.get(
  '/workspaces/:workspaceId/features/:featureTaskId/readiness',
  requireWorkspaceMember(),
  requireTaskReadAccess('featureTaskId'),
  getFeatureReadiness,
);
featureReadinessRoutes.post(
  '/workspaces/:workspaceId/features/:featureTaskId/readiness/reviews',
  requireWorkspaceMember(['dev', 'qa']),
  requireTaskReadAccess('featureTaskId'),
  createFeatureReadinessReview,
);
featureReadinessRoutes.post(
  '/workspaces/:workspaceId/features/:featureTaskId/readiness/baselines',
  requireWorkspaceMember(PLANNER_ROLES),
  createFeatureReadinessBaseline,
);

featureReadinessRoutes.get(
  '/workspaces/:workspaceId/features/:featureTaskId/readiness/findings',
  requireWorkspaceMember(),
  requireTaskReadAccess('featureTaskId'),
  getRequirementFindings,
);
featureReadinessRoutes.post(
  '/workspaces/:workspaceId/features/:featureTaskId/readiness/findings',
  requireWorkspaceMember(),
  requireTaskReadAccess('featureTaskId'),
  createRequirementFinding,
);
featureReadinessRoutes.post(
  '/workspaces/:workspaceId/features/:featureTaskId/readiness/findings/:findingId/clarifications',
  requireWorkspaceMember(),
  requireTaskReadAccess('featureTaskId'),
  addRequirementFindingClarification,
);
featureReadinessRoutes.post(
  '/workspaces/:workspaceId/features/:featureTaskId/readiness/findings/:findingId/triage-positions',
  requireWorkspaceMember(),
  requireTaskReadAccess('featureTaskId'),
  addRequirementFindingTriagePosition,
);
featureReadinessRoutes.post(
  '/workspaces/:workspaceId/features/:featureTaskId/readiness/findings/:findingId/governance-decisions',
  requireWorkspaceMember(ADMIN_ROLES),
  recordRequirementFindingGovernanceDecision,
);
featureReadinessRoutes.post(
  '/workspaces/:workspaceId/features/:featureTaskId/readiness/findings/:findingId/status-events',
  requireWorkspaceMember(PLANNER_ROLES),
  changeRequirementFindingStatus,
);
