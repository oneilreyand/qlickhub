import { Router } from 'express';
import { authenticate } from '../../http/middleware/authenticate.js';
import { requireTaskReadAccess } from '../../http/middleware/requireTaskReadAccess.js';
import { validateWorkspaceId } from '../../http/middleware/validateParams.js';
import { requireWorkspaceMember } from '../../policies/workspacePolicy.js';
import { getFeatureHandoffs, getRoleAwareWorkQueue } from './workQueueController.js';

export const workQueueRoutes = Router({ mergeParams: true });

workQueueRoutes.use(authenticate);
workQueueRoutes.get(
  '/workspaces/:workspaceId/my-work-queue',
  validateWorkspaceId,
  requireWorkspaceMember(),
  getRoleAwareWorkQueue,
);

workQueueRoutes.get(
  '/workspaces/:workspaceId/features/:featureTaskId/handoffs',
  validateWorkspaceId,
  requireWorkspaceMember(),
  requireTaskReadAccess('featureTaskId'),
  getFeatureHandoffs,
);
