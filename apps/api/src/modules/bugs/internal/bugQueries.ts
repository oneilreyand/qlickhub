import { Op, QueryTypes, type Transaction, type WhereOptions } from 'sequelize';
import type {
  BugActivity,
  BugTriageOptions,
  BugWithContext,
  ListBugsQuery,
  ListMyBugsQuery,
  MyBugsResponse,
  WorkspaceRole,
} from '@qlick/contracts';
import { sequelize } from '../../../db/sequelize.js';
import {
  BugActivityModel,
  BugModel,
  BugResolutionEventModel,
  BugRetestAttemptModel,
  RequirementModel,
  TaskModel,
} from '../../../db/models/index.js';
import { assertCanTriageBug } from '../../../policies/bugPolicy.js';
import { requireActiveMember } from '../../../db/repositories/workspaceMemberRepository.js';
import { readableFeatureIdsForActor } from '../../tasks/internal/taskAccess.js';
import {
  assertBugReadable,
  bugContextIncludes,
  ContextualBugModel,
  formatActivity,
  formatBugsWithContext,
  ticketSummaryForBug,
} from './bugFormatters.js';
import { listFeatureScopedRequirementIds } from './bugValidation.js';

export async function listBugs(
  workspaceId: string,
  actorId: string,
  query: ListBugsQuery = {},
  transaction?: Transaction,
): Promise<BugWithContext[]> {
  const membership = await requireActiveMember(workspaceId, actorId, transaction);
  const where: WhereOptions = { workspaceId };

  if (query.featureTaskId) where.featureTaskId = query.featureTaskId;
  if (query.requirementId) where.requirementId = query.requirementId;
  if (query.testResultId) where.testResultId = query.testResultId;
  if (query.assigneeId) where.assigneeId = query.assigneeId;
  if (query.status) where.status = query.status;
  if (query.environment) where.environment = query.environment;
  if (query.source) where.source = query.source;
  if (query.severity) where.severity = query.severity;
  if (query.scope) where.scope = query.scope === 'unset' ? null : query.scope;

  if (query.queue === 'assigned_work') {
    if (membership.role !== 'dev') {
      throw new Error('FORBIDDEN: Only Developers have an assigned work queue.');
    }
    where.assigneeId = actorId;
    where.status = { [Op.in]: ['open', 'reopened', 'in_progress'] };
  } else if (query.queue === 'retest') {
    if (membership.role !== 'qa') {
      throw new Error('FORBIDDEN: Only QA can access the actionable retest queue.');
    }
    where.status = 'resolved';
  }

  if (membership.role === 'dev' && !query.queue) {
    // A Developer sees Bugs assigned to them and the findings they logged (BI-P1).
    if (query.assigneeId) {
      where.assigneeId = actorId;
    } else {
      // Assigned, logged by them, or on a Feature they may read (AUTH-013, BI-P3).
      const readableFeatureIds = await readableFeatureIdsForActor(workspaceId, actorId);
      Object.assign(where, {
        [Op.or]: [
          { assigneeId: actorId },
          { createdBy: actorId },
          ...(readableFeatureIds.length ? [{ featureTaskId: readableFeatureIds }] : []),
        ],
      });
    }
  }

  const bugs = await BugModel.findAll({
    where,
    include: bugContextIncludes,
    order: [['createdAt', 'DESC']],
    transaction,
  });

  if (query.queue !== 'retest' || bugs.length === 0) {
    return formatBugsWithContext(bugs as ContextualBugModel[], transaction);
  }

  const qaSubtaskIds = bugs
    .map((bug) => (bug as ContextualBugModel).originatingTestResult?.run?.qaSubtaskId || null)
    .filter((qaSubtaskId): qaSubtaskId is string => Boolean(qaSubtaskId));
  const assignedQaSubtasks = qaSubtaskIds.length
    ? await TaskModel.findAll({
        where: {
          workspaceId,
          id: qaSubtaskIds,
          deliveryArea: 'qa',
          assigneeId: actorId,
        },
        attributes: ['id'],
        transaction,
      })
    : [];
  const assignedQaSubtaskIds = new Set(assignedQaSubtasks.map((task) => task.id));

  const resolutionEvents = await BugResolutionEventModel.findAll({
    where: { workspaceId, bugId: bugs.map((bug) => bug.id) },
    order: [
      ['bugId', 'ASC'],
      ['sequence', 'DESC'],
    ],
    transaction,
  });
  const latestResolutionByBug = new Map<string, BugResolutionEventModel>();
  for (const event of resolutionEvents) {
    if (!latestResolutionByBug.has(event.bugId)) latestResolutionByBug.set(event.bugId, event);
  }
  const finalAttempts = await BugRetestAttemptModel.findAll({
    where: {
      workspaceId,
      resolutionEventId: [...latestResolutionByBug.values()].map((event) => event.id),
    },
    attributes: ['resolutionEventId'],
    transaction,
  });
  const finalizedResolutionIds = new Set(finalAttempts.map((attempt) => attempt.resolutionEventId));
  return formatBugsWithContext(
    bugs
      .filter((bug) => {
        const latest = latestResolutionByBug.get(bug.id);
        const qaSubtaskId = (bug as ContextualBugModel).originatingTestResult?.run?.qaSubtaskId;
        return (
          latest &&
          qaSubtaskId &&
          assignedQaSubtaskIds.has(qaSubtaskId) &&
          !finalizedResolutionIds.has(latest.id)
        );
      })
      .map((bug) => bug as ContextualBugModel),
    transaction,
  );
}

/**
 * Bug Hub (BUG-SOURCES BI-P3, AC-4.1): Bugs from every Workspace where the caller is an active
 * member, filtered by the same read rule as a single Bug (AUTH-013 for Developers).
 */
export async function listMyBugs(actorId: string, query: ListMyBugsQuery): Promise<MyBugsResponse> {
  const memberships = await sequelize.query<{ id: string; name: string; role: WorkspaceRole }>(
    `SELECT w.id, w.name, m.role
       FROM workspace_members m
       JOIN workspaces w ON w.id = m.workspace_id AND w.archived_at IS NULL
      WHERE m.user_id = :actorId AND m.deleted_at IS NULL AND m.role <> 'support'
        AND (m.expires_at IS NULL OR m.expires_at > now())`,
    { type: QueryTypes.SELECT, replacements: { actorId } },
  );
  if (query.workspaceId && !memberships.some((ws) => ws.id === query.workspaceId)) {
    throw new Error('FORBIDDEN: You are not an active member of this workspace.');
  }
  const scoped = query.workspaceId
    ? memberships.filter((ws) => ws.id === query.workspaceId)
    : memberships;
  const triageWorkspaceIds = scoped
    .filter((ws) => ['owner', 'admin', 'qa'].includes(ws.role))
    .map((ws) => ws.id);
  if (scoped.length === 0)
    return { bugs: [], counts: { needsTriage: 0, all: 0 }, triageWorkspaceIds };

  const scopes: WhereOptions[] = [];
  for (const ws of scoped) {
    if (ws.role !== 'dev') {
      scopes.push({ workspaceId: ws.id });
      continue;
    }
    const readableFeatureIds = await readableFeatureIdsForActor(ws.id, actorId);
    scopes.push({
      workspaceId: ws.id,
      [Op.or]: [
        { assigneeId: actorId },
        { createdBy: actorId },
        ...(readableFeatureIds.length ? [{ featureTaskId: readableFeatureIds }] : []),
      ],
    });
  }
  const filters: WhereOptions = {
    ...(query.featureTaskId ? { featureTaskId: query.featureTaskId } : {}),
    ...(query.source ? { source: query.source } : {}),
    ...(query.severity ? { severity: query.severity } : {}),
    ...(query.scope ? { scope: query.scope === 'unset' ? null : query.scope } : {}),
    ...(query.environment ? { environment: query.environment } : {}),
  };
  const base: WhereOptions = { [Op.and]: [{ [Op.or]: scopes }, filters] };

  const [bugs, needsTriage, all] = await Promise.all([
    BugModel.findAll({
      where: { [Op.and]: [base, query.status ? { status: query.status } : {}] },
      include: bugContextIncludes,
      // The triage queue is worked oldest first; other views show the newest first.
      order: [['createdAt', query.status === 'needs_triage' ? 'ASC' : 'DESC']],
      limit: query.limit,
    }),
    BugModel.count({ where: { [Op.and]: [base, { status: 'needs_triage' }] } }),
    BugModel.count({ where: base }),
  ]);
  const names = new Map(scoped.map((ws) => [ws.id, ws.name]));
  const formatted = await formatBugsWithContext(bugs as ContextualBugModel[]);
  return {
    bugs: formatted.map((bug) => ({
      ...bug,
      workspace: { id: bug.workspaceId, name: names.get(bug.workspaceId) || '' },
    })),
    counts: { needsTriage, all },
    triageWorkspaceIds,
  };
}

export async function getBug(
  workspaceId: string,
  bugId: string,
  actorId: string,
): Promise<BugWithContext> {
  const membership = await requireActiveMember(workspaceId, actorId);
  const bug = await BugModel.findOne({
    where: { id: bugId, workspaceId },
    include: bugContextIncludes,
  });
  if (!bug) throw new Error('NOT_FOUND: Bug not found in this workspace.');

  await assertBugReadable(membership.role, actorId, bug);
  const [formatted] = await formatBugsWithContext([bug as ContextualBugModel]);
  return { ...formatted, tickets: await ticketSummaryForBug(bug.id) };
}

/**
 * BUG-SOURCES (QA-011): Requirement choices for triaging a `needs_triage` Bug. Uses the same
 * Feature + Subtask scope as `assertRequirementOnFeature`, and returns code and title only,
 * so a QA outside the Feature can triage without task read access (AUTH-013).
 */
export async function getTriageOptions(
  actorId: string,
  workspaceId: string,
  bugId: string,
): Promise<BugTriageOptions> {
  const membership = await requireActiveMember(workspaceId, actorId);
  assertCanTriageBug(membership.role);
  const bug = await BugModel.findOne({
    where: { id: bugId, workspaceId },
    attributes: ['id', 'status', 'featureTaskId'],
  });
  if (!bug) throw new Error('NOT_FOUND: Bug not found in this workspace.');
  if (bug.status !== 'needs_triage') {
    throw new Error('CONFLICT: Only a Bug waiting for triage can be triaged.');
  }
  const requirementIds = await listFeatureScopedRequirementIds(workspaceId, bug.featureTaskId);
  if (requirementIds.length === 0) return { requirements: [] };
  const requirements = await RequirementModel.findAll({
    where: { workspaceId, id: requirementIds },
    attributes: ['id', 'code', 'title'],
    order: [
      ['code', 'ASC'],
      ['id', 'ASC'],
    ],
  });
  return {
    requirements: requirements.map((requirement) => ({
      id: requirement.id,
      code: requirement.code,
      title: requirement.title,
    })),
  };
}

export async function listBugActivity(
  workspaceId: string,
  bugId: string,
  actorId: string,
): Promise<BugActivity[]> {
  const membership = await requireActiveMember(workspaceId, actorId);
  const bug = await BugModel.findOne({ where: { id: bugId, workspaceId } });
  if (!bug) throw new Error('NOT_FOUND: Bug not found in this workspace.');

  await assertBugReadable(membership.role, actorId, bug);

  const activity = await BugActivityModel.findAll({
    where: { workspaceId, bugId },
    order: [['createdAt', 'ASC']],
  });
  return activity.map(formatActivity);
}
