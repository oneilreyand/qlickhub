import {
  type CorrectFeaturePrdQaMilestoneInput,
  type FeaturePrdQaMilestone,
  type FeaturePrdQaMilestoneResponse,
} from '@qlick/contracts';
import {
  FeaturePrdQaMilestoneModel,
  TaskActivityModel,
  TaskModel,
  UserModel,
} from '../../db/models/index.js';
import { requireActiveMember } from '../../db/repositories/workspaceMemberRepository.js';
import { sequelize } from '../../db/sequelize.js';
import { ADMIN_ROLES } from '../../policies/shared.js';
import { iso } from '../../utils/dateUtils.js';
import { assertTaskAccessForActor } from '../tasks/internal/taskAccess.js';

/**
 * QA-KPI-DATA KD-P2 (`AC-5.1`–`AC-5.3`, `ADR-054`, `AUTH-013`, `AI-021`):
 * Server-stamped PRD receipt/review milestones by QA on a root Feature, with reason-audited
 * date corrections restricted exclusively to Owner/Admin (never exposed to MCP).
 */

async function loadRootFeature(workspaceId: string, featureTaskId: string) {
  const feature = await TaskModel.findOne({
    where: { id: featureTaskId, workspaceId },
    attributes: ['id', 'parentTaskId', 'assigneeId', 'reporterId'],
  });
  if (!feature) {
    throw new Error('NOT_FOUND: Feature not found in this workspace.');
  }
  if (feature.parentTaskId) {
    throw new Error('BAD_REQUEST: PRD QA milestones apply only to root Feature tasks.');
  }
  return feature;
}

async function formatMilestone(
  row: FeaturePrdQaMilestoneModel | null,
): Promise<FeaturePrdQaMilestone | null> {
  if (!row) return null;
  const userIds = [row.receivedBy, ...(row.reviewedBy ? [row.reviewedBy] : [])];
  const users = await UserModel.findAll({
    where: { id: [...new Set(userIds)] },
    attributes: ['id', 'name', 'email'],
    paranoid: false,
  });
  const byId = new Map(users.map((user) => [user.id, user.name || user.email]));
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    featureTaskId: row.featureTaskId,
    receivedAt: iso(row.receivedAt),
    receivedBy: { id: row.receivedBy, name: byId.get(row.receivedBy) || 'Anggota' },
    reviewedAt: row.reviewedAt ? iso(row.reviewedAt) : null,
    reviewedBy: row.reviewedBy
      ? { id: row.reviewedBy, name: byId.get(row.reviewedBy) || 'Anggota' }
      : null,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

class PrdQaService {
  async getMilestone(
    workspaceId: string,
    featureTaskId: string,
    actorId: string,
  ): Promise<FeaturePrdQaMilestoneResponse> {
    const membership = await requireActiveMember(workspaceId, actorId);
    const feature = await loadRootFeature(workspaceId, featureTaskId);
    await assertTaskAccessForActor(workspaceId, feature, actorId, membership.role);
    const row = await FeaturePrdQaMilestoneModel.findOne({
      where: { workspaceId, featureTaskId },
    });
    return { milestone: await formatMilestone(row) };
  }

  async markReceived(
    workspaceId: string,
    featureTaskId: string,
    actorId: string,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<FeaturePrdQaMilestoneResponse> {
    const row = await sequelize.transaction(async (transaction) => {
      const membership = await requireActiveMember(workspaceId, actorId, transaction);
      if (membership.role !== 'qa') {
        throw new Error('FORBIDDEN: Only QA members can mark a PRD as received.');
      }
      const feature = await TaskModel.findOne({
        where: { id: featureTaskId, workspaceId },
        attributes: ['id', 'parentTaskId', 'assigneeId', 'reporterId'],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!feature) {
        throw new Error('NOT_FOUND: Feature not found in this workspace.');
      }
      if (feature.parentTaskId) {
        throw new Error('BAD_REQUEST: PRD QA milestones apply only to root Feature tasks.');
      }
      await assertTaskAccessForActor(workspaceId, feature, actorId, membership.role);

      const existing = await FeaturePrdQaMilestoneModel.findOne({
        where: { workspaceId, featureTaskId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (existing) {
        throw new Error('CONFLICT: Tanggal PRD diterima sudah tercatat untuk Feature ini.');
      }

      const now = new Date();
      const created = await FeaturePrdQaMilestoneModel.create(
        {
          workspaceId,
          featureTaskId,
          receivedAt: now,
          receivedBy: actorId,
        },
        { transaction },
      );
      await TaskActivityModel.create(
        {
          workspaceId,
          taskId: featureTaskId,
          actorId,
          action: 'prd_qa_received',
          metadataJson: {
            receivedAt: iso(now),
            ...(options?.auditMetadata ?? {}),
          },
        },
        { transaction },
      );
      return created;
    });

    return { milestone: await formatMilestone(row) };
  }

  async markReviewed(
    workspaceId: string,
    featureTaskId: string,
    actorId: string,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<FeaturePrdQaMilestoneResponse> {
    const row = await sequelize.transaction(async (transaction) => {
      const membership = await requireActiveMember(workspaceId, actorId, transaction);
      if (membership.role !== 'qa') {
        throw new Error('FORBIDDEN: Only QA members can mark a PRD as reviewed.');
      }
      const feature = await TaskModel.findOne({
        where: { id: featureTaskId, workspaceId },
        attributes: ['id', 'parentTaskId', 'assigneeId', 'reporterId'],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!feature) {
        throw new Error('NOT_FOUND: Feature not found in this workspace.');
      }
      if (feature.parentTaskId) {
        throw new Error('BAD_REQUEST: PRD QA milestones apply only to root Feature tasks.');
      }
      await assertTaskAccessForActor(workspaceId, feature, actorId, membership.role);

      const existing = await FeaturePrdQaMilestoneModel.findOne({
        where: { workspaceId, featureTaskId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!existing) {
        throw new Error(
          'CONFLICT: Catat "PRD diterima" terlebih dahulu sebelum menandai PRD sudah direview.',
        );
      }
      if (existing.reviewedAt) {
        throw new Error('CONFLICT: Tanggal PRD sudah direview sudah tercatat untuk Feature ini.');
      }

      const now = new Date();
      if (now.getTime() < existing.receivedAt.getTime()) {
        throw new Error(
          'CONFLICT: Tanggal PRD sudah direview tidak boleh sebelum tanggal PRD diterima.',
        );
      }
      await existing.update({ reviewedAt: now, reviewedBy: actorId }, { transaction });
      await TaskActivityModel.create(
        {
          workspaceId,
          taskId: featureTaskId,
          actorId,
          action: 'prd_qa_reviewed',
          metadataJson: {
            reviewedAt: iso(now),
            ...(options?.auditMetadata ?? {}),
          },
        },
        { transaction },
      );
      return existing;
    });

    return { milestone: await formatMilestone(row) };
  }

  async correctMilestone(
    workspaceId: string,
    featureTaskId: string,
    actorId: string,
    input: CorrectFeaturePrdQaMilestoneInput,
  ): Promise<FeaturePrdQaMilestoneResponse> {
    const row = await sequelize.transaction(async (transaction) => {
      const membership = await requireActiveMember(workspaceId, actorId, transaction);
      if (!ADMIN_ROLES.includes(membership.role)) {
        throw new Error('FORBIDDEN: Only Owner or Admin can correct PRD QA milestone dates.');
      }
      const existing = await FeaturePrdQaMilestoneModel.findOne({
        where: { workspaceId, featureTaskId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!existing) {
        throw new Error('NOT_FOUND: Milestone PRD QA belum tercatat untuk Feature ini.');
      }

      const nextDate = new Date(input.value);
      if (Number.isNaN(nextDate.getTime())) {
        throw new Error('BAD_REQUEST: Tanggal koreksi tidak valid.');
      }
      if (nextDate.getTime() > Date.now()) {
        throw new Error('BAD_REQUEST: Tanggal koreksi tidak boleh di masa depan.');
      }

      let previousValue: string;
      if (input.field === 'received_at') {
        if (existing.reviewedAt && nextDate.getTime() > existing.reviewedAt.getTime()) {
          throw new Error(
            'BAD_REQUEST: Tanggal PRD diterima tidak boleh melewati tanggal PRD sudah direview.',
          );
        }
        previousValue = iso(existing.receivedAt);
        await existing.update({ receivedAt: nextDate }, { transaction });
      } else {
        if (!existing.reviewedAt) {
          throw new Error('CONFLICT: Tanggal PRD sudah direview belum tercatat.');
        }
        if (nextDate.getTime() < existing.receivedAt.getTime()) {
          throw new Error(
            'BAD_REQUEST: Tanggal PRD sudah direview tidak boleh sebelum tanggal PRD diterima.',
          );
        }
        previousValue = iso(existing.reviewedAt);
        await existing.update({ reviewedAt: nextDate }, { transaction });
      }

      await TaskActivityModel.create(
        {
          workspaceId,
          taskId: featureTaskId,
          actorId,
          action: 'prd_qa_milestone_corrected',
          metadataJson: {
            field: input.field,
            previousValue,
            nextValue: iso(nextDate),
            reason: input.reason.trim(),
          },
        },
        { transaction },
      );
      return existing;
    });

    return { milestone: await formatMilestone(row) };
  }
}

export const prdQaService = new PrdQaService();
