import { Router } from 'express';
import { authenticate } from '../../http/middleware/authenticate.js';
import { requireTaskReadAccess } from '../../http/middleware/requireTaskReadAccess.js';
import { requireWorkspaceMember } from '../../policies/workspacePolicy.js';
import {
  getTraceabilitySummary,
  getParentTaskDeliveryTrace,
  listWorkspaceDeliveryTraceSummaries,
  listRequirementTestCases,
} from './traceabilityController.js';

export const traceabilityRoutes = Router({ mergeParams: true });

traceabilityRoutes.use(authenticate);

// Traceability Matrix summary for workspace
traceabilityRoutes.get(
  '/workspaces/:workspaceId/traceability',
  requireWorkspaceMember(),
  getTraceabilitySummary,
);

traceabilityRoutes.get(
  '/workspaces/:workspaceId/delivery-trace-summary',
  requireWorkspaceMember(),
  listWorkspaceDeliveryTraceSummaries,
);

traceabilityRoutes.get(
  '/workspaces/:workspaceId/tasks/:taskId/delivery-trace',
  requireWorkspaceMember(),
  requireTaskReadAccess(),
  getParentTaskDeliveryTrace,
);

// Read-only: Test Cases are written through testManagementRoutes only (QA-001, QA-002).
traceabilityRoutes.get(
  '/workspaces/:workspaceId/requirements/:requirementId/test-cases',
  requireWorkspaceMember(),
  listRequirementTestCases,
);
