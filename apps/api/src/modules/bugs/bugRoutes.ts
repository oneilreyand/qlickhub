import { Router } from 'express';
import { authenticate } from '../../http/middleware/authenticate.js';
import { requireWorkspaceMember } from '../../policies/workspacePolicy.js';
import {
  addBugEvidenceLink,
  createBug,
  getBug,
  listBugActivity,
  listBugs,
  updateBug,
  createBugResolutionEvent,
  createBugRetestAttempt,
  createBugRetestRun,
  getBugRetestHistory,
  reopenBug,
  triageBug,
  updateBugProductionFollowUp,
  getBugTriageOptions,
  listMyBugs,
} from './bugController.js';

export const bugRoutes = Router({ mergeParams: true });

bugRoutes.use(authenticate);

// Bug Hub across the caller's Workspaces (BUG-SOURCES BI-P3); reads follow AUTH-013.
bugRoutes.get('/me/bugs', listMyBugs);
bugRoutes.get('/workspaces/:workspaceId/bugs', requireWorkspaceMember(), listBugs);
// A Developer may only log a `dev_finding`; bugService enforces source, status and AUTH-013.
bugRoutes.post(
  '/workspaces/:workspaceId/bugs',
  requireWorkspaceMember(['owner', 'admin', 'qa', 'dev']),
  createBug,
);
bugRoutes.get('/workspaces/:workspaceId/bugs/:bugId', requireWorkspaceMember(), getBug);
bugRoutes.patch(
  '/workspaces/:workspaceId/bugs/:bugId',
  requireWorkspaceMember(['owner', 'admin', 'qa', 'dev']),
  updateBug,
);
// QA-KPI-DATA KD-P2 (AC-4.1, AC-4.2): escape follow-up fields for production/user_ticket Bugs.
bugRoutes.put(
  '/workspaces/:workspaceId/bugs/:bugId/production-follow-up',
  requireWorkspaceMember(['owner', 'admin', 'qa']),
  updateBugProductionFollowUp,
);
bugRoutes.post(
  '/workspaces/:workspaceId/bugs/:bugId/resolution-events',
  requireWorkspaceMember(['dev']),
  createBugResolutionEvent,
);
bugRoutes.post(
  '/workspaces/:workspaceId/bugs/:bugId/retest-attempts',
  requireWorkspaceMember(['qa']),
  createBugRetestAttempt,
);
// BUG-SOURCES (QA-011): Requirement choices for triage, without Feature read access (AUTH-013).
bugRoutes.get(
  '/workspaces/:workspaceId/bugs/:bugId/triage-options',
  requireWorkspaceMember(['owner', 'admin', 'qa']),
  getBugTriageOptions,
);
// BUG-SOURCES BI-P2: QA/Owner/Admin accept or reject a `needs_triage` Bug (ADR-048, QA-011).
bugRoutes.post(
  '/workspaces/:workspaceId/bugs/:bugId/triage',
  requireWorkspaceMember(['owner', 'admin', 'qa']),
  triageBug,
);
bugRoutes.post(
  '/workspaces/:workspaceId/bugs/:bugId/reopen',
  requireWorkspaceMember(['owner', 'admin', 'qa']),
  reopenBug,
);
bugRoutes.post(
  '/workspaces/:workspaceId/bugs/:bugId/retest-runs',
  requireWorkspaceMember(['qa']),
  createBugRetestRun,
);
bugRoutes.get(
  '/workspaces/:workspaceId/bugs/:bugId/retest-history',
  requireWorkspaceMember(),
  getBugRetestHistory,
);
bugRoutes.post(
  '/workspaces/:workspaceId/bugs/:bugId/evidence-links',
  requireWorkspaceMember(['owner', 'admin', 'qa', 'dev']),
  addBugEvidenceLink,
);
bugRoutes.get(
  '/workspaces/:workspaceId/bugs/:bugId/activity',
  requireWorkspaceMember(),
  listBugActivity,
);
