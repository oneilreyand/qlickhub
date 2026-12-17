import { Router } from 'express';
import { authenticate } from '../../http/middleware/authenticate.js';
import { requireTaskReadAccess } from '../../http/middleware/requireTaskReadAccess.js';
import { requireWorkspaceMember } from '../../policies/workspacePolicy.js';
import { PLANNER_ROLES } from '../../policies/shared.js';
import {
  cancelQaSignOff,
  cancelReleaseDecision,
  createQaSignOff,
  createReleaseDecision,
  listFeatureReleaseRecords,
  listWorkspaceReleaseReadiness,
} from './releaseDecisionController.js';

export const releaseDecisionRoutes = Router({ mergeParams: true });

releaseDecisionRoutes.use(authenticate);

releaseDecisionRoutes.get(
  '/workspaces/:workspaceId/release-readiness',
  requireWorkspaceMember(),
  listWorkspaceReleaseReadiness,
);

releaseDecisionRoutes.get(
  '/workspaces/:workspaceId/features/:featureTaskId/release-records',
  requireWorkspaceMember(),
  requireTaskReadAccess('featureTaskId'),
  listFeatureReleaseRecords,
);
releaseDecisionRoutes.post(
  '/workspaces/:workspaceId/features/:featureTaskId/qa-sign-offs',
  requireWorkspaceMember(['qa']),
  createQaSignOff,
);
releaseDecisionRoutes.post(
  '/workspaces/:workspaceId/features/:featureTaskId/qa-sign-offs/:qaSignOffId/cancellation',
  requireWorkspaceMember(['owner', 'admin', 'qa']),
  cancelQaSignOff,
);
releaseDecisionRoutes.post(
  '/workspaces/:workspaceId/features/:featureTaskId/release-decisions',
  requireWorkspaceMember(PLANNER_ROLES),
  createReleaseDecision,
);
releaseDecisionRoutes.post(
  '/workspaces/:workspaceId/features/:featureTaskId/release-decisions/:releaseDecisionId/cancellation',
  requireWorkspaceMember(PLANNER_ROLES),
  cancelReleaseDecision,
);
