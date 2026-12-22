import { Op, type Transaction } from 'sequelize';
import type {
  BugEvidenceLink,
  BugScope,
  BugSource,
  BugStatus,
  BugWithContext,
  CreateBugEvidenceLinkInput,
  CreateBugInput,
  ReopenBugInput,
  TriageBugInput,
  UpdateBugInput,
  UpdateBugProductionFollowUpInput,
} from '@qlick/contracts';
import { sequelize } from '../../../db/sequelize.js';
import {
  BugActivityModel,
  BugEvidenceLinkModel,
  BugModel,
  BugResolutionEventModel,
  WorkspaceMemberModel,
} from '../../../db/models/index.js';
import {
  assertBugStatusTransition,
  assertCanAddBugEvidence,
  assertCanCreateBug,
  assertCanReopenVerifiedBug,
  assertCanTriageBug,
  assertCanUpdateBug,
} from '../../../policies/bugPolicy.js';
import { isPlanner } from '../../../policies/shared.js';
import { normalizeEvidenceUrl } from '../../testManagement/evidenceNormalizer.js';
import { requireActiveMember } from '../../../db/repositories/workspaceMemberRepository.js';
import { assertTaskAccessForActor } from '../../tasks/internal/taskAccess.js';
import { reliableNotificationOutboxService } from '../../notifications/reliableNotificationOutboxService.js';
import { resolveProductionBugProductReleaseId } from '../../releases/releaseService.js';
import { activityForTransition, formatBugEvidenceLink } from './bugFormatters.js';
import { getBug } from './bugQueries.js';
import {
  assertDeveloperAssignee,
  assertFollowUpTestCaseOnFeature,
  assertProductionBugFollowUpComplete,
  assertRequirementOnFeature,
  assertValidBugTrace,
  listHighSeverityPlannerUserIds,
} from './bugValidation.js';

/**
 * Creates the Bug inside the caller's transaction (USER-TICKETS TK-P2 links it to a ticket in the
 * same transaction). Callers dispatch the notification outbox after commit.
 */
export async function createBugRecord(
  actorId: string,
  input: CreateBugInput,
  transaction: Transaction,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<BugModel> {
  const membership = await requireActiveMember(input.workspaceId, actorId, transaction);
  // ADR-048: every Bug records its source. Legacy callers that omit it keep the old meaning.
  const source: BugSource =
    input.source || (input.environment === 'production' ? 'production' : 'qa_test');
  assertCanCreateBug(membership.role, source);
  const needsTriage = source === 'dev_finding';
  const status: BugStatus = needsTriage ? 'needs_triage' : 'open';
  const requirementId = input.requirementId || null;
  const assigneeId = input.assigneeId || null;

  if (!needsTriage) {
    // QA-012 (ADR-054): QA decides at creation whether the Bug is inside the release scope.
    if (!input.scope) {
      throw new Error('BAD_REQUEST: Choose a scope (in scope or out of scope) for this Bug.');
    }
    if (!assigneeId) {
      throw new Error('BAD_REQUEST: An assignee Developer is required for this Bug.');
    }
    if (!requirementId && source !== 'production' && source !== 'user_ticket') {
      throw new Error('BAD_REQUEST: A Requirement is required for this Bug.');
    }
  }

  const featureTask = await assertValidBugTrace({ ...input, requirementId, source }, transaction);
  if (membership.role === 'dev') {
    // AUTH-013: a Developer may only log a finding on a Feature they may read.
    await assertTaskAccessForActor(input.workspaceId, featureTask, actorId, membership.role);
  }
  if (assigneeId) {
    await assertDeveloperAssignee(input.workspaceId, assigneeId, transaction);
  }

  const productReleaseId = await resolveProductionBugProductReleaseId(
    input.workspaceId,
    input.featureTaskId,
    source,
    input.productReleaseId,
    transaction,
  );

  const created = await BugModel.create(
    {
      workspaceId: input.workspaceId,
      featureTaskId: input.featureTaskId,
      requirementId,
      testResultId: input.testResultId || null,
      environment: input.environment || 'staging',
      assigneeId,
      title: input.title,
      severity: input.severity,
      status,
      source,
      scope: needsTriage ? null : input.scope || null,
      releaseId: input.releaseId || null,
      productReleaseId,
      reproductionDetails: input.reproductionDetails,
      createdBy: actorId,
    },
    { transaction },
  );

  await BugActivityModel.bulkCreate(
    [
      {
        workspaceId: input.workspaceId,
        bugId: created.id,
        actorId,
        action: 'bug_created',
        toStatus: status,
        metadata: {
          featureTaskId: input.featureTaskId,
          requirementId,
          testResultId: input.testResultId,
          severity: input.severity,
          source,
          ...(!needsTriage && input.scope ? { scope: input.scope } : {}),
          environment: input.environment || 'staging',
          ...(input.releaseId ? { releaseId: input.releaseId } : {}),
          ...(productReleaseId ? { productReleaseId } : {}),
          ...(options?.auditMetadata ?? {}),
        },
      },
      ...(assigneeId
        ? [
            {
              workspaceId: input.workspaceId,
              bugId: created.id,
              actorId,
              action: 'bug_assigned' as const,
              metadata: { assigneeId, ...(options?.auditMetadata ?? {}) },
            },
          ]
        : []),
    ],
    { transaction },
  );

  if (needsTriage) {
    // Nothing is assigned yet: tell the Workspace's QA that a finding waits for triage.
    const qaMembers = await WorkspaceMemberModel.findAll({
      where: { workspaceId: input.workspaceId, role: 'qa' },
      attributes: ['userId'],
      transaction,
    });
    await reliableNotificationOutboxService.enqueue(
      `bug-created:${created.id}`,
      [...new Set(qaMembers.map((member) => member.userId))]
        .filter((userId) => userId !== actorId)
        .map((userId) => ({
          userId,
          workspaceId: input.workspaceId,
          taskId: input.featureTaskId,
          actorId,
          type: 'bug_created' as const,
          title: 'Temuan Developer perlu triase',
          message: `Bug "${input.title}" dicatat Developer dan menunggu triase QA.`,
          payload: { bugId: created.id, featureTaskId: input.featureTaskId },
        })),
      transaction,
    );
    return created;
  }

  const plannerIds =
    input.severity === 'critical' || input.severity === 'high'
      ? await listHighSeverityPlannerUserIds(input.workspaceId, transaction)
      : [];
  const recipients = [assigneeId, ...plannerIds].filter(
    (recipientId): recipientId is string => Boolean(recipientId) && recipientId !== actorId,
  );
  const notificationType = input.severity === 'critical' ? 'bug_critical' : 'bug_created';
  await reliableNotificationOutboxService.enqueue(
    `bug-created:${created.id}`,
    [...new Set(recipients)].map((userId) => ({
      userId,
      workspaceId: input.workspaceId,
      taskId: input.featureTaskId,
      actorId,
      type: notificationType,
      title:
        notificationType === 'bug_critical' ? '🚨 Bug Kritis Terdeteksi' : 'Laporan Bug Baru',
      message:
        notificationType === 'bug_critical'
          ? `Bug "${input.title}" ditandai sebagai SEVERITY CRITICAL.`
          : `Bug baru "${input.title}" perlu ditangani.`,
      payload: { bugId: created.id, featureTaskId: input.featureTaskId || '' },
    })),
    transaction,
  );

  return created;
}

export async function createBug(
  actorId: string,
  input: CreateBugInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<BugWithContext> {
  const bug = await sequelize.transaction((transaction) =>
    createBugRecord(actorId, input, transaction, options),
  );

  const result = await getBug(input.workspaceId, bug.id, actorId);
  void reliableNotificationOutboxService.dispatchDue(50);

  return result;
}

/**
 * BUG-SOURCES BI-P2 (ADR-048, QA-011): QA/Owner/Admin accept a `needs_triage` Bug into the fix
 * flow (`open`, final severity, Developer, Requirement) or reject it as a duplicate or not a
 * bug. Every outcome is audited as `bug_triaged`.
 */
export async function triageBug(
  actorId: string,
  workspaceId: string,
  bugId: string,
  input: TriageBugInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<BugWithContext> {
  await sequelize.transaction(async (transaction) => {
    const membership = await requireActiveMember(workspaceId, actorId, transaction);
    assertCanTriageBug(membership.role);
    const bug = await BugModel.findOne({
      where: { id: bugId, workspaceId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!bug) throw new Error('NOT_FOUND: Bug not found in this workspace.');
    if (bug.status !== 'needs_triage') {
      throw new Error('CONFLICT: Only a Bug waiting for triage can be triaged.');
    }

    const now = new Date();
    const triage = { triagedBy: actorId, triagedAt: now };
    let toStatus: BugStatus;
    let metadata: Record<string, unknown>;
    let recipients: string[];
    let title: string;
    let message: string;

    if (input.outcome === 'accept') {
      const requirementId = input.requirementId || null;
      if (!requirementId && bug.source !== 'production' && bug.source !== 'user_ticket') {
        throw new Error('BAD_REQUEST: A Requirement is required to accept this Bug.');
      }
      if (requirementId) {
        await assertRequirementOnFeature(workspaceId, bug.featureTaskId, requirementId, transaction);
      }
      await assertDeveloperAssignee(workspaceId, input.assigneeId, transaction);
      toStatus = 'open';
      metadata = {
        outcome: 'accept',
        severity: input.severity,
        previousSeverity: bug.severity,
        scope: input.scope,
        assigneeId: input.assigneeId,
        requirementId,
      };
      await bug.update(
        {
          status: 'open',
          severity: input.severity,
          scope: input.scope,
          assigneeId: input.assigneeId,
          requirementId,
          ...triage,
        },
        { transaction },
      );
      recipients = [input.assigneeId, bug.createdBy];
      title = 'Bug diterima triase';
      message = `Bug "${bug.title}" diterima QA dan siap diperbaiki.`;
    } else if (input.outcome === 'duplicate') {
      if (input.duplicateOfBugId === bug.id) {
        throw new Error('BAD_REQUEST: A Bug cannot duplicate itself.');
      }
      const original = await BugModel.findOne({
        where: { id: input.duplicateOfBugId, workspaceId },
        attributes: ['id', 'featureTaskId', 'status'],
        transaction,
      });
      if (!original || original.featureTaskId !== bug.featureTaskId) {
        throw new Error('BAD_REQUEST: The original Bug must be on the same Feature.');
      }
      if (original.status === 'rejected' || original.status === 'needs_triage') {
        throw new Error('BAD_REQUEST: The original Bug must already be accepted.');
      }
      toStatus = 'rejected';
      const note = input.note?.trim() || null;
      metadata = { outcome: 'duplicate', duplicateOfBugId: original.id, note };
      await bug.update(
        {
          status: 'rejected',
          triageOutcome: 'duplicate',
          duplicateOfBugId: original.id,
          triageNote: note,
          ...triage,
        },
        { transaction },
      );
      recipients = [bug.createdBy];
      title = 'Bug ditandai duplikat';
      message = `Bug "${bug.title}" ditandai duplikat oleh QA.`;
    } else {
      toStatus = 'rejected';
      const note = input.note.trim();
      metadata = { outcome: 'not_a_bug', note };
      await bug.update(
        { status: 'rejected', triageOutcome: 'not_a_bug', triageNote: note, ...triage },
        { transaction },
      );
      recipients = [bug.createdBy];
      title = 'Bug ditolak triase';
      message = `Bug "${bug.title}" dinilai bukan bug: ${note}`;
    }

    const activity = await BugActivityModel.create(
      {
        workspaceId,
        bugId: bug.id,
        actorId,
        action: 'bug_triaged',
        fromStatus: 'needs_triage',
        toStatus,
        metadata: {
          ...metadata,
          ...(options?.auditMetadata ?? {}),
        },
      },
      { transaction },
    );
    await reliableNotificationOutboxService.enqueue(
      `bug-triage:${activity.id}`,
      [...new Set(recipients)]
        .filter((userId) => userId !== actorId)
        .map((userId) => ({
          userId,
          workspaceId,
          taskId: bug.featureTaskId,
          actorId,
          type: 'bug_status_change' as const,
          title,
          message,
          payload: { bugId: bug.id, status: toStatus, activityId: activity.id },
        })),
      transaction,
    );
  });
  void reliableNotificationOutboxService.dispatchDue(50);
  return getBug(workspaceId, bugId, actorId);
}

/**
 * QA/Owner/Admin reopens a previously verified Bug when a finding regresses.
 */
export async function reopenBug(
  actorId: string,
  input: ReopenBugInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<BugWithContext> {
  await sequelize.transaction(async (transaction) => {
    const membership = await requireActiveMember(input.workspaceId, actorId, transaction);
    assertCanReopenVerifiedBug(membership.role);
    const bug = await BugModel.findOne({
      where: { id: input.bugId, workspaceId: input.workspaceId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!bug) throw new Error('NOT_FOUND: Bug not found in this workspace.');
    if (bug.status !== 'verified') {
      throw new Error('CONFLICT: Only a verified Bug can be reopened this way.');
    }
    const latestResolution = await BugResolutionEventModel.findOne({
      where: { workspaceId: input.workspaceId, bugId: bug.id },
      order: [['sequence', 'DESC']],
      transaction,
    });
    await bug.update({ status: 'reopened', verifiedAt: null, resolvedAt: null }, { transaction });
    const activity = await BugActivityModel.create(
      {
        workspaceId: input.workspaceId,
        bugId: bug.id,
        actorId,
        action: 'bug_reopened',
        fromStatus: 'verified',
        toStatus: 'reopened',
        metadata: {
          reason: input.reason.trim(),
          kind: 'reopened_after_verification',
          resolutionEventId: latestResolution?.id ?? null,
          ...(options?.auditMetadata ?? {}),
        },
      },
      { transaction },
    );
    const plannerIds =
      bug.severity === 'critical' || bug.severity === 'high'
        ? await listHighSeverityPlannerUserIds(input.workspaceId, transaction)
        : [];
    const recipients = [bug.assigneeId, bug.createdBy, ...plannerIds].filter(
      (recipientId): recipientId is string => Boolean(recipientId && recipientId !== actorId),
    );
    await reliableNotificationOutboxService.enqueue(
      `bug-reopen:${activity.id}`,
      [...new Set(recipients)].map((userId) => ({
        userId,
        workspaceId: input.workspaceId,
        taskId: bug.featureTaskId,
        actorId,
        type: 'bug_status_change',
        title: 'Bug Dibuka Kembali QA',
        message: `QA membuka kembali bug "${bug.title}" setelah terverifikasi: ${input.reason.trim()}`,
        payload: { bugId: bug.id, status: 'reopened', activityId: activity.id },
      })),
      transaction,
    );
  });
  void reliableNotificationOutboxService.dispatchDue(50);
  return getBug(input.workspaceId, input.bugId, actorId);
}

export async function updateBug(
  actorId: string,
  input: UpdateBugInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<BugWithContext> {
  await sequelize.transaction(async (transaction) => {
    const membership = await requireActiveMember(input.workspaceId, actorId, transaction);
    const bug = await BugModel.findOne({
      where: { id: input.bugId, workspaceId: input.workspaceId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!bug) throw new Error('NOT_FOUND: Bug not found in this workspace.');

    assertCanUpdateBug(membership.role, actorId, bug.assigneeId, input);

    if (input.assigneeId && input.assigneeId !== bug.assigneeId) {
      await assertDeveloperAssignee(input.workspaceId, input.assigneeId, transaction);
    }

    if (input.status) {
      assertBugStatusTransition(membership.role, bug.status, input.status);
      if (input.status === 'resolved' && !input.resolutionNotes?.trim()) {
        throw new Error('BAD_REQUEST: Resolution notes are required when resolving a Bug.');
      }
    }

    const previousStatus = bug.status;
    const previousAssigneeId = bug.assigneeId;
    const previousScope = bug.scope ?? null;
    const changedFields: string[] = [];
    const update: Partial<{
      assigneeId: string;
      title: string;
      severity: typeof bug.severity;
      scope: BugScope;
      reproductionDetails: string;
      status: BugStatus;
      resolutionNotes: string | null;
      resolvedAt: Date | null;
      verifiedAt: Date | null;
    }> = {};

    for (const field of [
      'assigneeId',
      'title',
      'severity',
      'scope',
      'reproductionDetails',
      'resolutionNotes',
    ] as const) {
      if (input[field] !== undefined && input[field] !== bug[field]) {
        (update as Record<string, unknown>)[field] = input[field];
        changedFields.push(field);
      }
    }

    if (input.status) {
      update.status = input.status;
      changedFields.push('status');
      if (input.status === 'resolved') {
        update.resolvedAt = new Date();
        update.verifiedAt = null;
      } else if (input.status === 'verified') {
        assertProductionBugFollowUpComplete(bug);
        update.verifiedAt = new Date();
      } else if (input.status === 'reopened') {
        update.resolvedAt = null;
        update.verifiedAt = null;
      }
    }

    await bug.update(update, { transaction });

    if (input.assigneeId && input.assigneeId !== previousAssigneeId) {
      await BugActivityModel.create(
        {
          workspaceId: input.workspaceId,
          bugId: bug.id,
          actorId,
          action: 'bug_assigned',
          metadata: {
            previousAssigneeId,
            assigneeId: input.assigneeId,
            ...(options?.auditMetadata ?? {}),
          },
        },
        { transaction },
      );
    }

    if (input.status) {
      const nextStatus = input.status;
      const statusMetadata =
        nextStatus === 'resolved'
          ? { resolutionNotes: input.resolutionNotes, ...(options?.auditMetadata ?? {}) }
          : options?.auditMetadata
            ? { ...options.auditMetadata }
            : null;
      const statusActivity = await BugActivityModel.create(
        {
          workspaceId: input.workspaceId,
          bugId: bug.id,
          actorId,
          action: activityForTransition(nextStatus),
          fromStatus: previousStatus,
          toStatus: nextStatus,
          metadata: statusMetadata,
        },
        { transaction },
      );

      const needStakeholders =
        nextStatus === 'resolved' ||
        (nextStatus === 'reopened' && (bug.severity === 'critical' || bug.severity === 'high'));
      const stakeholderMembers = needStakeholders
        ? await WorkspaceMemberModel.findAll({
            where: { workspaceId: input.workspaceId },
            attributes: ['userId', 'role'],
            transaction,
          })
        : [];
      const recipients = [
        bug.assigneeId,
        bug.createdBy,
        ...(nextStatus === 'resolved'
          ? stakeholderMembers
              .filter((member) => member.role === 'qa')
              .map((member) => member.userId)
          : []),
        ...(nextStatus === 'reopened' && (bug.severity === 'critical' || bug.severity === 'high')
          ? stakeholderMembers
              .filter((member) => isPlanner(member.role))
              .map((member) => member.userId)
          : []),
      ].filter((recipientId): recipientId is string =>
        Boolean(recipientId && recipientId !== actorId),
      );
      await reliableNotificationOutboxService.enqueue(
        `bug-status:${statusActivity.id}`,
        [...new Set(recipients)].map((userId) => ({
          userId,
          workspaceId: input.workspaceId,
          taskId: bug.featureTaskId,
          actorId,
          type: 'bug_status_change',
          title: 'Status Bug Diperbarui',
          message: `Bug "${bug.title}" berubah menjadi ${nextStatus.replace('_', ' ').toUpperCase()}.`,
          payload: { bugId: bug.id, status: nextStatus, activityId: statusActivity.id },
        })),
        transaction,
      );
    }

    const metadataChangedFields = changedFields.filter(
      (field) =>
        ![
          'assigneeId',
          'status',
          ...(input.status === 'resolved' ? ['resolutionNotes'] : []),
        ].includes(field),
    );

    if (metadataChangedFields.length > 0) {
      await BugActivityModel.create(
        {
          workspaceId: input.workspaceId,
          bugId: bug.id,
          actorId,
          action: 'bug_updated',
          fromStatus: bug.status,
          toStatus: bug.status,
          metadata: {
            changedFields: metadataChangedFields,
            ...(input.severity ? { severity: input.severity } : {}),
            ...(input.scope ? { scope: input.scope, previousScope } : {}),
            ...(input.title ? { title: input.title } : {}),
            ...(options?.auditMetadata ?? {}),
          },
        },
        { transaction },
      );
    }
  });

  const updated = await getBug(input.workspaceId, input.bugId, actorId);
  if (input.status) void reliableNotificationOutboxService.dispatchDue(50);

  return updated;
}

export async function addBugEvidenceLink(
  actorId: string,
  workspaceId: string,
  bugId: string,
  input: CreateBugEvidenceLinkInput,
  kind: 'triage' | 'resolution' = 'triage',
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<BugEvidenceLink> {
  const membership = await requireActiveMember(workspaceId, actorId);
  const bug = await BugModel.findOne({ where: { id: bugId, workspaceId } });
  if (!bug) throw new Error('NOT_FOUND: Bug not found in this workspace.');

  assertCanAddBugEvidence(membership.role, actorId, bug.assigneeId, kind);
  if (kind === 'resolution') {
    throw new Error(
      'BAD_REQUEST: Resolution evidence must be submitted with a Developer Resolution Event.',
    );
  }

  const normalized = normalizeEvidenceUrl(input.url);

  const existingLink = await BugEvidenceLinkModel.findOne({
    where: {
      bugId,
      deduplicatedAt: null,
      [Op.or]: [{ normalizedUrl: normalized.normalizedUrl }, { url: input.url }],
    },
  });
  if (existingLink) {
    throw new Error('CONFLICT: This evidence link is already attached to this Bug.');
  }

  try {
    const created = await sequelize.transaction(async (transaction) => {
      const link = await BugEvidenceLinkModel.create(
        {
          workspaceId,
          bugId,
          url: input.url,
          provider: normalized.provider,
          mediaKind: normalized.mediaKind,
          label: input.label || null,
          addedBy: actorId,
          normalizedUrl: normalized.normalizedUrl,
          previewStatus: normalized.previewStatus,
          evidenceStage: 'triage',
          resolutionEventId: null,
        },
        { transaction },
      );

      await BugActivityModel.create(
        {
          workspaceId,
          bugId,
          actorId,
          action: 'bug_updated',
          fromStatus: bug.status,
          toStatus: bug.status,
          metadata: {
            evidenceLinkId: link.id,
            kind,
            url: input.url,
            provider: normalized.provider,
            ...(options?.auditMetadata ?? {}),
          },
        },
        { transaction },
      );

      return link;
    });

    return formatBugEvidenceLink(created);
  } catch (err: unknown) {
    if ((err as { name?: string })?.name === 'SequelizeUniqueConstraintError') {
      throw new Error('CONFLICT: This evidence link is already attached to this Bug.', {
        cause: err,
      });
    }
    throw err;
  }
}

/**
 * QA-KPI-DATA KD-P2 (`AC-4.1`, `AC-4.2`): records escape cause, note, follow-up Test Case, and
 * affected user count for `production` / `user_ticket` Bugs (400 for other sources).
 */
export async function updateBugProductionFollowUp(
  actorId: string,
  workspaceId: string,
  bugId: string,
  input: UpdateBugProductionFollowUpInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<BugWithContext> {
  await sequelize.transaction(async (transaction) => {
    const membership = await requireActiveMember(workspaceId, actorId, transaction);
    if (!['owner', 'admin', 'qa'].includes(membership.role)) {
      throw new Error(
        'FORBIDDEN: Only Owner, Admin, or QA may update production Bug follow-up data.',
      );
    }
    const bug = await BugModel.findOne({
      where: { id: bugId, workspaceId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!bug) throw new Error('NOT_FOUND: Bug not found in this workspace.');
    if (bug.source !== 'production' && bug.source !== 'user_ticket') {
      throw new Error(
        'BAD_REQUEST: Production follow-up fields are only allowed for production or user_ticket Bugs.',
      );
    }
    if (input.followUpTestCaseId) {
      await assertFollowUpTestCaseOnFeature(
        workspaceId,
        bug.featureTaskId,
        input.followUpTestCaseId,
        transaction,
      );
    }

    const nextNote = input.escapeCauseNote?.trim() || null;
    const nextFollowUpTestCaseId = input.followUpTestCaseId ?? null;
    const nextAffectedUserCount = input.affectedUserCount ?? null;
    await bug.update(
      {
        escapeCause: input.escapeCause,
        escapeCauseNote: nextNote,
        followUpTestCaseId: nextFollowUpTestCaseId,
        affectedUserCount: nextAffectedUserCount,
      },
      { transaction },
    );
    await BugActivityModel.create(
      {
        workspaceId,
        bugId: bug.id,
        actorId,
        action: 'bug_updated',
        fromStatus: bug.status,
        toStatus: bug.status,
        metadata: {
          kind: 'production_follow_up',
          escapeCause: input.escapeCause,
          escapeCauseNote: nextNote,
          followUpTestCaseId: nextFollowUpTestCaseId,
          affectedUserCount: nextAffectedUserCount,
          ...(options?.auditMetadata ?? {}),
        },
      },
      { transaction },
    );
  });

  return getBug(workspaceId, bugId, actorId);
}
