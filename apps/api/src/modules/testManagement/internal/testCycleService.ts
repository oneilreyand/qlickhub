import { Op } from 'sequelize';
import {
  CreateQaTestCycleInput,
  ListQaTestCyclesQuery,
  QaTestCycle,
  QaWorkflowSummary,
  RemindPoResponse,
} from '@qlick/contracts';

import { sequelize } from '../../../db/sequelize.js';
import {
  FeatureReadinessBaselineModel,
  QaTestCycleModel,
  TaskActivityModel,
  TaskModel,
  WorkspaceMemberModel,
} from '../../../db/models/index.js';
import { ADMIN_ROLES } from '../../../policies/shared.js';
import {
  assertCanExecuteTestRun,
  assertCanReadTestManagement,
} from '../../../policies/testManagementPolicy.js';
import { requireActiveMember } from '../../../db/repositories/workspaceMemberRepository.js';
import {
  assertFeatureReadable,
  loadFeatureReadScope,
} from '../../tasks/internal/featureContentAccess.js';
import { evaluateQaCompletionGate } from '../../releaseDecisions/qaEvidenceCompletionGate.js';
import { reliableNotificationOutboxService } from '../../notifications/reliableNotificationOutboxService.js';
import { featureReadinessService } from '../../featureReadiness/featureReadinessService.js';
import { formatQaTestCycle } from './testManagementFormatters.js';
import { findAssignedQaSubtaskForUpdate } from './testManagementValidation.js';

export async function listQaTestCycles(
  workspaceId: string,
  actorId: string,
  query: ListQaTestCyclesQuery,
): Promise<QaTestCycle[]> {
  const membership = await requireActiveMember(workspaceId, actorId);
  assertCanReadTestManagement(membership.role);
  assertFeatureReadable(
    await loadFeatureReadScope(workspaceId, actorId, membership.role),
    query.featureTaskId,
  );
  const where: Record<string, string> = { workspaceId, featureTaskId: query.featureTaskId };
  if (query.qaSubtaskId) where.qaSubtaskId = query.qaSubtaskId;
  const cycles = await QaTestCycleModel.findAll({
    where,
    order: [
      ['createdAt', 'DESC'],
      ['id', 'DESC'],
    ],
  });
  return cycles.map(formatQaTestCycle);
}

export async function getQaWorkflowSummary(
  workspaceId: string,
  qaSubtaskId: string,
  actorId: string,
): Promise<QaWorkflowSummary> {
  return sequelize.transaction(async (transaction) => {
    const membership = await requireActiveMember(workspaceId, actorId, transaction);
    assertCanExecuteTestRun(membership.role);
    const qaSubtask = await TaskModel.findOne({
      where: {
        id: qaSubtaskId,
        workspaceId,
        deliveryArea: 'qa',
        assigneeId: actorId,
        parentTaskId: { [Op.ne]: null },
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!qaSubtask) {
      throw new Error('FORBIDDEN: Only the assigned QA member can read this workflow summary.');
    }
    const feature = await TaskModel.findOne({
      where: { id: qaSubtask.parentTaskId!, workspaceId, parentTaskId: null },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!feature) throw new Error('NOT_FOUND: Parent Feature not found in this workspace.');
    const cycle = await QaTestCycleModel.findOne({
      where: {
        workspaceId,
        featureTaskId: feature.id,
        qaSubtaskId: qaSubtask.id,
        ownerQaId: actorId,
        status: { [Op.in]: ['planned', 'in_progress'] },
      },
      order: [
        ['createdAt', 'DESC'],
        ['id', 'DESC'],
      ],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    const latestBaseline = await FeatureReadinessBaselineModel.findOne({
      where: { workspaceId, featureTaskId: feature.id },
      order: [
        ['sequence', 'DESC'],
        ['establishedAt', 'DESC'],
      ],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!cycle) {
      if (!latestBaseline) {
        const blockerReason = await featureReadinessService.getBaselineMissingReason(
          workspaceId,
          feature.id,
          { transaction },
        );
        return {
          workspaceId,
          featureTaskId: feature.id,
          qaSubtaskId: qaSubtask.id,
          featureTitle: feature.title,
          qaSubtaskTitle: qaSubtask.title,
          qaSubtaskStatus: qaSubtask.status,
          testCycle: null,
          blockers: ['feature_baseline_missing'],
          blockerReason: blockerReason || 'Menunggu PO menyetujui Brief Feature',
          isBaselineSuperseded: false,
          nextAction: { code: 'await_baseline', label: 'Menunggu Kesiapan Feature' },
        };
      }
      return {
        workspaceId,
        featureTaskId: feature.id,
        qaSubtaskId: qaSubtask.id,
        featureTitle: feature.title,
        qaSubtaskTitle: qaSubtask.title,
        qaSubtaskStatus: qaSubtask.status,
        testCycle: null,
        blockers: ['qa_test_cycle_missing'],
        blockerReason: null,
        isBaselineSuperseded: false,
        nextAction: { code: 'create_test_cycle', label: 'Tetapkan Versi Uji' },
      };
    }

    const isBaselineSuperseded = Boolean(
      latestBaseline &&
      cycle.readinessBaselineId &&
      latestBaseline.id !== cycle.readinessBaselineId,
    );

    const gate = await evaluateQaCompletionGate(
      workspaceId,
      feature.id,
      qaSubtask.id,
      actorId,
      transaction,
      cycle.id,
    );
    const blockers = gate.failedGateCodes;
    const nextAction = blockers.includes('scoped_run_in_progress')
      ? { code: 'record_test_result' as const, label: 'Catat Hasil Pengujian' }
      : blockers.includes('scoped_result_missing')
        ? { code: 'execute_test_cases' as const, label: 'Jalankan Test Case' }
        : blockers.includes('unverified_bug')
          ? { code: 'resolve_bug_retest' as const, label: 'Selesaikan Retest Bug' }
          : blockers.length > 0
            ? { code: 'execute_test_cases' as const, label: 'Lengkapi Bukti Pengujian' }
            : qaSubtask.status !== 'done'
              ? { code: 'complete_qa_subtask' as const, label: 'Selesaikan Eksekusi QA' }
              : { code: 'record_qa_sign_off' as const, label: 'Catat Persetujuan QA' };
    return {
      workspaceId,
      featureTaskId: feature.id,
      qaSubtaskId: qaSubtask.id,
      featureTitle: feature.title,
      qaSubtaskTitle: qaSubtask.title,
      qaSubtaskStatus: qaSubtask.status,
      testCycle: formatQaTestCycle(cycle),
      blockers,
      blockerReason: null,
      isBaselineSuperseded,
      nextAction,
    };
  });
}

export async function createQaTestCycle(
  actorId: string,
  input: CreateQaTestCycleInput,
): Promise<QaTestCycle> {
  return sequelize.transaction(async (transaction) => {
    const membership = await requireActiveMember(input.workspaceId, actorId, transaction);
    assertCanExecuteTestRun(membership.role);
    const [featureTask, qaSubtask, initialBaseline] = await Promise.all([
      TaskModel.findOne({
        where: { id: input.featureTaskId, workspaceId: input.workspaceId, parentTaskId: null },
        transaction,
        lock: transaction.LOCK.UPDATE,
      }),
      findAssignedQaSubtaskForUpdate(
        input.workspaceId,
        input.featureTaskId,
        input.qaSubtaskId,
        actorId,
        transaction,
      ),
      FeatureReadinessBaselineModel.findOne({
        where: { workspaceId: input.workspaceId, featureTaskId: input.featureTaskId },
        order: [['sequence', 'DESC']],
        transaction,
        lock: transaction.LOCK.UPDATE,
      }),
    ]);
    let baseline = initialBaseline;
    if (!featureTask) throw new Error('NOT_FOUND: Root Feature not found in this workspace.');
    if (!qaSubtask) {
      throw new Error('FORBIDDEN: Only the assigned QA member may create this Feature Test Cycle.');
    }
    if (!baseline) {
      await featureReadinessService.ensureAutoBaseline(
        input.workspaceId,
        input.featureTaskId,
        actorId,
        { transaction },
      );
      baseline = await FeatureReadinessBaselineModel.findOne({
        where: { workspaceId: input.workspaceId, featureTaskId: input.featureTaskId },
        order: [['sequence', 'DESC']],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
    }
    if (!baseline) {
      throw new Error(
        'CONFLICT: A persisted Feature Readiness Baseline is required before creating a scoped Test Cycle.',
      );
    }
    // E2E-SDLC-FLOW P3 (K3): a QA subtask has one open cycle. Older open cycles stay as history,
    // marked superseded, so results and retests always land in the newest candidate.
    await QaTestCycleModel.update(
      { status: 'superseded' },
      {
        where: {
          workspaceId: input.workspaceId,
          qaSubtaskId: input.qaSubtaskId,
          status: { [Op.in]: ['planned', 'in_progress'] },
        },
        transaction,
      },
    );
    const created = await QaTestCycleModel.create(
      {
        workspaceId: input.workspaceId,
        featureTaskId: input.featureTaskId,
        qaSubtaskId: input.qaSubtaskId,
        readinessBaselineId: baseline.id,
        candidateFingerprint: input.candidateFingerprint,
        build: input.build,
        environment: input.environment,
        status: 'in_progress',
        ownerQaId: actorId,
      },
      { transaction },
    );
    return formatQaTestCycle(created);
  });
}

export async function remindPo(
  workspaceId: string,
  featureTaskId: string,
  actorId: string,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<RemindPoResponse> {
  const result = await sequelize.transaction(async (transaction) => {
    const membership = await requireActiveMember(workspaceId, actorId, transaction);
    const featureTask = await TaskModel.findOne({
      where: { id: featureTaskId, workspaceId, parentTaskId: null },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!featureTask) {
      throw new Error('NOT_FOUND: Root Feature task not found in this workspace.');
    }
    // One reminder a day is shared by the Feature, so someone outside it must not use it up.
    assertFeatureReadable(
      await loadFeatureReadScope(workspaceId, actorId, membership.role, transaction),
      featureTaskId,
    );

    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const lastReminder = await TaskActivityModel.findOne({
      where: {
        workspaceId,
        taskId: featureTaskId,
        action: 'feature_po_reminded',
        createdAt: { [Op.gte]: twentyFourHoursAgo },
      },
      order: [['createdAt', 'DESC']],
      transaction,
    });

    if (lastReminder) {
      throw new Error(
        'TOO_MANY_REQUESTS: Pengingat sudah dikirim dalam 24 jam terakhir. Silakan tunggu sebelum mengingatkan kembali.',
      );
    }

    let poMembers = await WorkspaceMemberModel.findAll({
      where: { workspaceId, role: 'po' },
      attributes: ['userId'],
      transaction,
    });
    if (poMembers.length === 0) {
      poMembers = await WorkspaceMemberModel.findAll({
        where: { workspaceId, role: { [Op.in]: ADMIN_ROLES } },
        attributes: ['userId'],
        transaction,
      });
    }

    const recipientUserIds = poMembers.map((m) => m.userId).filter((userId) => userId !== actorId);

    const now = new Date();
    const outboxIds = await reliableNotificationOutboxService.enqueue(
      `remind-po:${featureTaskId}:${now.getTime()}`,
      recipientUserIds.map((userId) => ({
        userId,
        workspaceId,
        taskId: featureTaskId,
        actorId,
        type: 'status_change' as const,
        title: 'Pengingat: Kesiapan Feature Dibutuhkan',
        message: `QA mengingatkan bahwa Feature "${featureTask.title}" membutuhkan persetujuan Product Brief dan kelengkapan Requirement agar pengujian dapat dimulai.`,
        payload: {
          featureTaskId,
          action: 'remind_po_feature_readiness',
        },
      })),
      transaction,
    );

    await TaskActivityModel.create(
      {
        workspaceId,
        taskId: featureTaskId,
        actorId,
        action: 'feature_po_reminded',
        metadataJson: {
          remindedAt: now.toISOString(),
          remindedBy: actorId,
          recipientCount: recipientUserIds.length,
          ...(options?.auditMetadata ?? {}),
        },
      },
      { transaction },
    );

    return {
      outboxIds,
      response: {
        success: true,
        message: 'Pengingat berhasil dikirim ke Product Owner',
        remindedAt: now.toISOString(),
      },
    };
  });

  if (result.outboxIds.length > 0) {
    void reliableNotificationOutboxService.dispatch(result.outboxIds);
  }

  return result.response;
}
