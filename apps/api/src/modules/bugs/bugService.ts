import type { Transaction } from 'sequelize';
import type {
  BugActivity,
  BugEvidenceLink,
  BugResolutionEvent,
  BugRetestAttempt,
  BugRetestHistory,
  BugRetestRun,
  BugTriageOptions,
  BugWithContext,
  CreateBugEvidenceLinkInput,
  CreateBugInput,
  CreateBugResolutionEventInput,
  CreateBugRetestAttemptInput,
  CreateBugRetestRunInput,
  ListBugsQuery,
  ListMyBugsQuery,
  MyBugsResponse,
  ReopenBugInput,
  TriageBugInput,
  UpdateBugInput,
  UpdateBugProductionFollowUpInput,
} from '@qlick/contracts';
import type { BugModel } from '../../db/models/index.js';
import {
  getBug,
  getTriageOptions,
  listBugActivity,
  listBugs,
  listMyBugs,
} from './internal/bugQueries.js';
import {
  addBugEvidenceLink,
  createBug,
  createBugRecord,
  reopenBug,
  triageBug,
  updateBug,
  updateBugProductionFollowUp,
} from './internal/bugMutations.js';
import {
  applyRetestAttempt,
  createResolutionEvent,
  createRetestAttempt,
  createRetestRun,
  getRetestHistory,
} from './internal/bugRetest.js';

/**
 * Facade for Bug queries, lifecycle mutations, triage, evidence links, and contextual retests.
 * Internal logic lives in `./internal/` modules to keep each concern small and cohesive.
 */
class BugService {
  getRetestHistory(
    workspaceId: string,
    bugId: string,
    actorId: string,
  ): Promise<BugRetestHistory> {
    return getRetestHistory(workspaceId, bugId, actorId);
  }

  createResolutionEvent(
    actorId: string,
    input: CreateBugResolutionEventInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<BugResolutionEvent> {
    return createResolutionEvent(actorId, input, options);
  }

  createRetestRun(
    actorId: string,
    input: CreateBugRetestRunInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<BugRetestRun> {
    return createRetestRun(actorId, input, options);
  }

  createRetestAttempt(
    actorId: string,
    input: CreateBugRetestAttemptInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<BugRetestAttempt> {
    return createRetestAttempt(actorId, input, options);
  }

  applyRetestAttempt(
    actorId: string,
    input: CreateBugRetestAttemptInput,
    transaction: Transaction,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<BugRetestAttempt> {
    return applyRetestAttempt(actorId, input, transaction, options);
  }

  listBugs(
    workspaceId: string,
    actorId: string,
    query: ListBugsQuery = {},
    transaction?: Transaction,
  ): Promise<BugWithContext[]> {
    return listBugs(workspaceId, actorId, query, transaction);
  }

  listMyBugs(actorId: string, query: ListMyBugsQuery): Promise<MyBugsResponse> {
    return listMyBugs(actorId, query);
  }

  getBug(workspaceId: string, bugId: string, actorId: string): Promise<BugWithContext> {
    return getBug(workspaceId, bugId, actorId);
  }

  createBug(
    actorId: string,
    input: CreateBugInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<BugWithContext> {
    return createBug(actorId, input, options);
  }

  createBugRecord(
    actorId: string,
    input: CreateBugInput,
    transaction: Transaction,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<BugModel> {
    return createBugRecord(actorId, input, transaction, options);
  }

  getTriageOptions(actorId: string, workspaceId: string, bugId: string): Promise<BugTriageOptions> {
    return getTriageOptions(actorId, workspaceId, bugId);
  }

  triageBug(
    actorId: string,
    workspaceId: string,
    bugId: string,
    input: TriageBugInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<BugWithContext> {
    return triageBug(actorId, workspaceId, bugId, input, options);
  }

  reopenBug(
    actorId: string,
    input: ReopenBugInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<BugWithContext> {
    return reopenBug(actorId, input, options);
  }

  updateBug(
    actorId: string,
    input: UpdateBugInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<BugWithContext> {
    return updateBug(actorId, input, options);
  }

  updateProductionFollowUp(
    actorId: string,
    workspaceId: string,
    bugId: string,
    input: UpdateBugProductionFollowUpInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<BugWithContext> {
    return updateBugProductionFollowUp(actorId, workspaceId, bugId, input, options);
  }

  addBugEvidenceLink(
    actorId: string,
    workspaceId: string,
    bugId: string,
    input: CreateBugEvidenceLinkInput,
    kind: 'triage' | 'resolution' = 'triage',
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<BugEvidenceLink> {
    return addBugEvidenceLink(actorId, workspaceId, bugId, input, kind, options);
  }

  listBugActivity(workspaceId: string, bugId: string, actorId: string): Promise<BugActivity[]> {
    return listBugActivity(workspaceId, bugId, actorId);
  }
}

export const bugService = new BugService();
