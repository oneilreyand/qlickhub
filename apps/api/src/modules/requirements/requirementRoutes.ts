import { Router } from 'express';
import { authenticate } from '../../http/middleware/authenticate.js';
import { requireTaskReadAccess } from '../../http/middleware/requireTaskReadAccess.js';
import { requireWorkspaceMember } from '../../policies/workspacePolicy.js';
import { PLANNER_ROLES } from '../../policies/shared.js';
import {
  listWorkspaceRequirements,
  getRequirementDetail,
  createRequirement,
  updateRequirement,
  listAcceptanceCriteria,
  createAcceptanceCriterion,
  updateAcceptanceCriterion,
  listTaskRequirements,
  linkRequirementToTask,
  unlinkRequirementFromTask,
  bulkCorrectTaskRequirements,
} from './requirementController.js';

export const requirementRoutes = Router({ mergeParams: true });

requirementRoutes.use(authenticate);

// Workspace level requirement management
requirementRoutes.get(
  '/workspaces/:workspaceId/requirements',
  requireWorkspaceMember(),
  listWorkspaceRequirements,
);

requirementRoutes.get(
  '/workspaces/:workspaceId/requirements/:requirementId',
  requireWorkspaceMember(),
  getRequirementDetail,
);

requirementRoutes.post(
  '/workspaces/:workspaceId/requirements',
  requireWorkspaceMember(PLANNER_ROLES),
  createRequirement,
);

requirementRoutes.patch(
  '/workspaces/:workspaceId/requirements/:requirementId',
  requireWorkspaceMember(PLANNER_ROLES),
  updateRequirement,
);

requirementRoutes.get(
  '/workspaces/:workspaceId/requirements/:requirementId/acceptance-criteria',
  requireWorkspaceMember(),
  listAcceptanceCriteria,
);

requirementRoutes.post(
  '/workspaces/:workspaceId/requirements/:requirementId/acceptance-criteria',
  requireWorkspaceMember(PLANNER_ROLES),
  createAcceptanceCriterion,
);

requirementRoutes.patch(
  '/workspaces/:workspaceId/requirements/:requirementId/acceptance-criteria/:criterionId',
  requireWorkspaceMember(PLANNER_ROLES),
  updateAcceptanceCriterion,
);

// Task requirement linking
requirementRoutes.get(
  '/workspaces/:workspaceId/tasks/:taskId/requirements',
  requireWorkspaceMember(),
  requireTaskReadAccess(),
  listTaskRequirements,
);

requirementRoutes.post(
  '/workspaces/:workspaceId/tasks/:taskId/requirements',
  requireWorkspaceMember(PLANNER_ROLES),
  linkRequirementToTask,
);

requirementRoutes.post(
  '/workspaces/:workspaceId/tasks/:taskId/requirements/bulk-correction',
  requireWorkspaceMember(PLANNER_ROLES),
  bulkCorrectTaskRequirements,
);

requirementRoutes.delete(
  '/workspaces/:workspaceId/tasks/:taskId/requirements/:requirementId',
  requireWorkspaceMember(PLANNER_ROLES),
  unlinkRequirementFromTask,
);
