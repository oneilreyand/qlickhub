import { Router } from 'express';
import { authenticate } from '../../http/middleware/authenticate.js';
import { requireWorkspaceMember } from '../../policies/workspacePolicy.js';
import {
  addReleaseFeature,
  createRelease,
  getRelease,
  listEligibleReleaseFeatures,
  listReleases,
  markReleaseReleased,
  recordReleasePoApproval,
  recordReleaseQaDecision,
  removeReleaseFeature,
  updateRelease,
} from './releaseController.js';

export const releaseRoutes = Router({ mergeParams: true });

releaseRoutes.use(authenticate);

// QA-KPI-DATA KD-P3 (RELEASE-005, ADR-054): product-level Releases per Workspace.
releaseRoutes.get('/workspaces/:workspaceId/releases', requireWorkspaceMember(), listReleases);
releaseRoutes.get(
  '/workspaces/:workspaceId/releases/eligible-features',
  requireWorkspaceMember(['owner', 'admin', 'qa']),
  listEligibleReleaseFeatures,
);
releaseRoutes.post(
  '/workspaces/:workspaceId/releases',
  requireWorkspaceMember(['owner', 'admin', 'qa']),
  createRelease,
);
releaseRoutes.get(
  '/workspaces/:workspaceId/releases/:releaseId',
  requireWorkspaceMember(),
  getRelease,
);
releaseRoutes.patch(
  '/workspaces/:workspaceId/releases/:releaseId',
  requireWorkspaceMember(['owner', 'admin', 'qa']),
  updateRelease,
);
releaseRoutes.post(
  '/workspaces/:workspaceId/releases/:releaseId/features',
  requireWorkspaceMember(['owner', 'admin', 'qa']),
  addReleaseFeature,
);
releaseRoutes.delete(
  '/workspaces/:workspaceId/releases/:releaseId/features/:featureTaskId',
  requireWorkspaceMember(['owner', 'admin', 'qa']),
  removeReleaseFeature,
);
releaseRoutes.post(
  '/workspaces/:workspaceId/releases/:releaseId/qa-decision',
  requireWorkspaceMember(['qa']),
  recordReleaseQaDecision,
);
releaseRoutes.post(
  '/workspaces/:workspaceId/releases/:releaseId/po-approval',
  requireWorkspaceMember(['owner', 'admin', 'po']),
  recordReleasePoApproval,
);
releaseRoutes.post(
  '/workspaces/:workspaceId/releases/:releaseId/released',
  requireWorkspaceMember(['owner', 'admin', 'qa']),
  markReleaseReleased,
);
