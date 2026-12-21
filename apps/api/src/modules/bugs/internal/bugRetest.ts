import { Op, type Transaction } from 'sequelize';
import type {
  BugEvidenceLink,
  BugResolutionEvent,
  BugRetestAttempt,
  BugRetestHistory,
  BugRetestRun,
  BugRetestTimelineAttempt,
  CreateBugResolutionEventInput,
  CreateBugRetestAttemptInput,
  CreateBugRetestRunInput,
} from '@qlick/contracts';
import { sequelize } from '../../../db/sequelize.js';
import {
  BugActivityModel,
  BugEvidenceLinkModel,
  BugModel,
  BugResolutionEventModel,
  BugRetestAttemptModel,
  FeatureReadinessBaselineRequirementModel,
  QaTestCycleModel,
  TaskAttachmentModel,
  TaskModel,
  TestCaseActivityModel,
  TestCaseModel,
  TestCaseVersionModel,
  TestResultEvidenceLinkModel,
  TestResultEvidenceManifestModel,
  TestResultEvidenceModel,
  TestResultModel,
  TestRunModel,
} from '../../../db/models/index.js';
import { normalizeEvidenceUrl } from '../../testManagement/evidenceNormalizer.js';
import { requireActiveMember } from '../../../db/repositories/workspaceMemberRepository.js';
import { iso } from '../../../utils/dateUtils.js';
import {
  formatEvidenceManifest,
  formatExternalEvidenceLink,
  formatTestRun,
} from '../../testManagement/testRunFormatter.js';
import { reliableNotificationOutboxService } from '../../notifications/reliableNotificationOutboxService.js';
import { assertBugReadable, formatBugEvidenceLink } from './bugFormatters.js';
import { listHighSeverityPlannerUserIds } from './bugValidation.js';

export async function getRetestHistory(
  workspaceId: string,
  bugId: string,
  actorId: string,
): Promise<BugRetestHistory> {
  const member = await requireActiveMember(workspaceId, actorId);
  const bug = await BugModel.findOne({ where: { id: bugId, workspaceId } });
  if (!bug) throw new Error('NOT_FOUND: Bug not found in this workspace.');
  await assertBugReadable(member.role, actorId, bug);
  const [events, attempts, resolutionEvidence] = await Promise.all([
    BugResolutionEventModel.findAll({
      where: { workspaceId, bugId },
      order: [['sequence', 'ASC']],
    }),
    BugRetestAttemptModel.findAll({
      where: { workspaceId, bugId },
      order: [['createdAt', 'ASC']],
    }),
    BugEvidenceLinkModel.findAll({
      where: {
        workspaceId,
        bugId,
        evidenceStage: 'resolution',
        resolutionEventId: { [Op.ne]: null },
        deduplicatedAt: null,
      },
      order: [['addedAt', 'ASC']],
    }),
  ]);
  const retestAttempts = await Promise.all(
    attempts.map(async (attempt): Promise<BugRetestTimelineAttempt> => {
      const [result, evidence, evidenceLinks, manifests] = await Promise.all([
        TestResultModel.findOne({ where: { id: attempt.testResultId, workspaceId } }),
        TestResultEvidenceModel.findAll({
          where: { testResultId: attempt.testResultId, workspaceId },
          include: [{ model: TaskAttachmentModel, as: 'attachment', required: false }],
        }),
        TestResultEvidenceLinkModel.findAll({
          where: { testResultId: attempt.testResultId, workspaceId, deduplicatedAt: null },
        }),
        TestResultEvidenceManifestModel.findAll({
          where: { testResultId: attempt.testResultId, workspaceId },
          order: [['sequence', 'ASC']],
        }),
      ]);
      if (!result)
        throw new Error('CONFLICT: Bug Retest Attempt references a missing Test Result.');
      return {
        id: attempt.id,
        workspaceId: attempt.workspaceId,
        bugId: attempt.bugId,
        resolutionEventId: attempt.resolutionEventId,
        testResultId: attempt.testResultId,
        outcome: attempt.outcome,
        attemptedBy: attempt.attemptedBy,
        attemptedAt: iso(attempt.createdAt),
        result: {
          id: result.id,
          workspaceId: result.workspaceId,
          testRunId: result.testRunId,
          status: result.status,
          executorId: result.executorId,
          actualResult: result.actualResult || null,
          notes: result.notes || null,
          executedAt: iso(result.executedAt),
          createdAt: iso(result.createdAt),
          evidence: evidence.map((link) => {
            const attachment = (
              link as TestResultEvidenceModel & { attachment?: TaskAttachmentModel }
            ).attachment;
            return {
              attachmentId: link.attachmentId,
              taskId: attachment?.taskId || bug.featureTaskId,
              fileName: attachment?.fileName || 'Evidence',
              mimeType: attachment?.mimeType || 'application/octet-stream',
              linkedBy: link.linkedBy,
              linkedAt: iso(link.linkedAt),
            };
          }),
          evidenceLinks: evidenceLinks.map(formatExternalEvidenceLink),
        },
        evidenceManifests: manifests.map(formatEvidenceManifest),
      };
    }),
  );
  const resolutionEvents = events.map((event) => ({
    id: event.id,
    workspaceId: event.workspaceId,
    bugId: event.bugId,
    sequence: event.sequence,
    candidateFingerprint: event.candidateFingerprint,
    resolutionNotes: event.resolutionNotes,
    resolvedBy: event.resolvedBy,
    resolvedAt: iso(event.createdAt),
  }));
  const attemptByResolutionId = new Map(
    retestAttempts.map((attempt) => [attempt.resolutionEventId, attempt]),
  );
  const evidenceByResolutionId = new Map<string, BugEvidenceLink[]>();
  for (const evidence of resolutionEvidence) {
    if (!evidence.resolutionEventId) continue;
    const links = evidenceByResolutionId.get(evidence.resolutionEventId) || [];
    links.push(formatBugEvidenceLink(evidence));
    evidenceByResolutionId.set(evidence.resolutionEventId, links);
  }

  return {
    resolutionEvents,
    retestAttempts,
    cycles: resolutionEvents.map((resolutionEvent) => ({
      sequence: resolutionEvent.sequence,
      resolutionEvent,
      evidenceLinks: evidenceByResolutionId.get(resolutionEvent.id) || [],
      retestAttempt: attemptByResolutionId.get(resolutionEvent.id) || null,
    })),
  };
}

export async function createResolutionEvent(
  actorId: string,
  input: CreateBugResolutionEventInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<BugResolutionEvent> {
  const normalizedEvidence = (input.evidenceLinks || []).map((evidence) => ({
    input: evidence,
    normalized: normalizeEvidenceUrl(evidence.url),
  }));
  if (
    new Set(normalizedEvidence.map(({ normalized }) => normalized.normalizedUrl)).size !==
    normalizedEvidence.length
  ) {
    throw new Error('BAD_REQUEST: Resolution evidence links must not contain duplicates.');
  }
  const result = await sequelize.transaction(async (transaction) => {
    const member = await requireActiveMember(input.workspaceId, actorId, transaction);
    const bug = await BugModel.findOne({
      where: { id: input.bugId, workspaceId: input.workspaceId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!bug) throw new Error('NOT_FOUND: Bug not found in this workspace.');
    if (member.role !== 'dev' || bug.assigneeId !== actorId)
      throw new Error('FORBIDDEN: Only the assigned Developer may record a Bug Resolution Event.');
    if (!['in_progress', 'reopened'].includes(bug.status))
      throw new Error('CONFLICT: Bug must be in progress before a resolution is recorded.');
    const previousStatus = bug.status;
    const count = await BugResolutionEventModel.count({
      where: { workspaceId: input.workspaceId, bugId: bug.id },
      transaction,
    });
    const event = await BugResolutionEventModel.create(
      {
        workspaceId: input.workspaceId,
        bugId: bug.id,
        sequence: count + 1,
        candidateFingerprint: input.candidateFingerprint,
        resolutionNotes: input.resolutionNotes,
        resolvedBy: actorId,
      },
      { transaction },
    );
    for (const { input: evidenceInput, normalized } of normalizedEvidence) {
      const existingLink = await BugEvidenceLinkModel.findOne({
        where: {
          workspaceId: input.workspaceId,
          bugId: bug.id,
          deduplicatedAt: null,
          [Op.or]: [{ normalizedUrl: normalized.normalizedUrl }, { url: evidenceInput.url }],
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (existingLink) {
        throw new Error('CONFLICT: This evidence link is already attached to this Bug.');
      }
      const evidenceLink = await BugEvidenceLinkModel.create(
        {
          workspaceId: input.workspaceId,
          bugId: bug.id,
          url: evidenceInput.url,
          provider: normalized.provider,
          mediaKind: normalized.mediaKind,
          label: evidenceInput.label || null,
          addedBy: actorId,
          normalizedUrl: normalized.normalizedUrl,
          previewStatus: normalized.previewStatus,
          evidenceStage: 'resolution',
          resolutionEventId: event.id,
        },
        { transaction },
      );
      await BugActivityModel.create(
        {
          workspaceId: input.workspaceId,
          bugId: bug.id,
          actorId,
          action: 'bug_updated',
          fromStatus: previousStatus,
          toStatus: previousStatus,
          metadata: {
            evidenceLinkId: evidenceLink.id,
            resolutionEventId: event.id,
            kind: 'resolution',
            url: evidenceInput.url,
            provider: normalized.provider,
            ...(options?.auditMetadata ?? {}),
          },
        },
        { transaction },
      );
    }
    await bug.update(
      {
        status: 'resolved',
        resolutionNotes: input.resolutionNotes,
        resolvedAt: new Date(),
        verifiedAt: null,
      },
      { transaction },
    );
    await BugActivityModel.create(
      {
        workspaceId: input.workspaceId,
        bugId: bug.id,
        actorId,
        action: 'bug_resolved',
        fromStatus: previousStatus,
        toStatus: 'resolved',
        metadata: {
          resolutionEventId: event.id,
          candidateFingerprint: input.candidateFingerprint,
          ...(options?.auditMetadata ?? {}),
        },
      },
      { transaction },
    );
    // E2E-SDLC-FLOW P2: only QA who can open this Feature (reporter + assigned QA subtasks),
    // not every QA in the Workspace, who would land on a page they may not read.
    const featureQaSubtasks = await TaskModel.findAll({
      where: {
        workspaceId: input.workspaceId,
        parentTaskId: bug.featureTaskId,
        deliveryArea: 'qa',
        assigneeId: { [Op.ne]: null },
      },
      attributes: ['assigneeId'],
      transaction,
    });
    const recipients = [
      bug.createdBy,
      ...featureQaSubtasks.map((task) => task.assigneeId),
    ].filter((recipientId): recipientId is string =>
      Boolean(recipientId && recipientId !== actorId),
    );
    await reliableNotificationOutboxService.enqueue(
      `bug-resolution:${event.id}`,
      [...new Set(recipients)].map((userId) => ({
        userId,
        workspaceId: input.workspaceId,
        taskId: bug.featureTaskId,
        actorId,
        type: 'bug_status_change',
        title: 'Bug Siap untuk Retest QA',
        message: `Developer menyelesaikan bug "${bug.title}" dan menunggu retest QA.`,
        payload: { bugId: bug.id, resolutionEventId: event.id, status: 'resolved' },
      })),
      transaction,
    );
    return {
      id: event.id,
      workspaceId: event.workspaceId,
      bugId: event.bugId,
      sequence: event.sequence,
      candidateFingerprint: event.candidateFingerprint,
      resolutionNotes: event.resolutionNotes,
      resolvedBy: event.resolvedBy,
      resolvedAt: iso(event.createdAt),
    };
  });
  void reliableNotificationOutboxService.dispatchDue(50);
  return result;
}

export async function createRetestRun(
  actorId: string,
  input: CreateBugRetestRunInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<BugRetestRun> {
  let pendingResolutionEventId: string | null = null;
  try {
    return await sequelize.transaction(async (transaction) => {
      const membership = await requireActiveMember(input.workspaceId, actorId, transaction);
      if (membership.role !== 'qa') {
        throw new Error('FORBIDDEN: Only the assigned QA member may start a Bug retest.');
      }
      const bug = await BugModel.findOne({
        where: { id: input.bugId, workspaceId: input.workspaceId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!bug) throw new Error('NOT_FOUND: Bug not found in this workspace.');
      if (bug.status !== 'resolved') {
        throw new Error('CONFLICT: Bug must have a pending Developer resolution before retest.');
      }
      const resolution = await BugResolutionEventModel.findOne({
        where: { workspaceId: input.workspaceId, bugId: bug.id },
        order: [['sequence', 'DESC']],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!resolution) {
        throw new Error('CONFLICT: Bug has no Resolution Event to retest.');
      }
      pendingResolutionEventId = resolution.id;

      const existingRun = await TestRunModel.findOne({
        where: {
          workspaceId: input.workspaceId,
          retestBugId: bug.id,
          retestResolutionEventId: resolution.id,
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (existingRun) {
        if (existingRun.executorId !== actorId) {
          throw new Error('FORBIDDEN: This retest Run belongs to another QA executor.');
        }
        if (existingRun.status !== 'in_progress') {
          throw new Error(
            'CONFLICT: The contextual retest Result for this resolution is already recorded.',
          );
        }
        return {
          bugId: bug.id,
          resolutionEventId: resolution.id,
          qaSubtaskId: existingRun.qaSubtaskId!,
          reused: true,
          testRun: formatTestRun(existingRun),
        };
      }

      const originatingResult = bug.testResultId
        ? await TestResultModel.findOne({
            where: { id: bug.testResultId, workspaceId: input.workspaceId },
            transaction,
            lock: transaction.LOCK.UPDATE,
          })
        : null;
      const originatingRun = originatingResult
        ? await TestRunModel.findOne({
            where: { id: originatingResult.testRunId, workspaceId: input.workspaceId },
            transaction,
            lock: transaction.LOCK.UPDATE,
          })
        : null;
      if (
        !originatingRun?.featureTaskId ||
        !originatingRun.qaSubtaskId ||
        !originatingRun.testCaseVersionId
      ) {
        throw new Error(
          'CONFLICT: Legacy Bug evidence has no deterministic scoped Run for contextual retest.',
        );
      }
      if (originatingRun.featureTaskId !== bug.featureTaskId) {
        throw new Error('CONFLICT: Originating Run does not belong to this Bug Feature.');
      }

      const [qaSubtask, testCase, testCaseVersion, cycle] = await Promise.all([
        TaskModel.findOne({
          where: {
            id: originatingRun.qaSubtaskId,
            workspaceId: input.workspaceId,
            parentTaskId: bug.featureTaskId,
            deliveryArea: 'qa',
            assigneeId: actorId,
          },
          transaction,
          lock: transaction.LOCK.UPDATE,
        }),
        TestCaseModel.findOne({
          where: {
            id: originatingRun.testCaseId,
            workspaceId: input.workspaceId,
            status: 'active',
          },
          transaction,
          lock: transaction.LOCK.UPDATE,
        }),
        TestCaseVersionModel.findOne({
          where: {
            id: originatingRun.testCaseVersionId,
            workspaceId: input.workspaceId,
            testCaseId: originatingRun.testCaseId,
            lifecycleStatus: 'active',
          },
          transaction,
          lock: transaction.LOCK.UPDATE,
        }),
        QaTestCycleModel.findOne({
          where: {
            workspaceId: input.workspaceId,
            featureTaskId: bug.featureTaskId,
            qaSubtaskId: originatingRun.qaSubtaskId,
            candidateFingerprint: resolution.candidateFingerprint,
            ownerQaId: actorId,
            status: 'in_progress',
          },
          order: [['createdAt', 'DESC']],
          transaction,
          lock: transaction.LOCK.UPDATE,
        }),
      ]);
      if (!qaSubtask) {
        throw new Error(
          'FORBIDDEN: Only the current assignee of the originating QA Subtask may start this retest.',
        );
      }
      if (!testCase || !testCaseVersion) {
        throw new Error(
          'CONFLICT: Contextual retest requires the originating Test Case and revision to remain active.',
        );
      }
      if (!cycle) {
        throw new Error(
          `CONFLICT: Create an in-progress Test Cycle for candidate "${resolution.candidateFingerprint}" in the QA Desk before starting this retest.`,
        );
      }

      const baselineRequirements = await FeatureReadinessBaselineRequirementModel.findAll({
        where: {
          workspaceId: input.workspaceId,
          baselineId: cycle.readinessBaselineId,
        },
        attributes: ['requirementId'],
        transaction,
      });
      const baselineRequirementIds = new Set(
        baselineRequirements.map((requirement) => requirement.requirementId),
      );
      const versionRequirementIds = Array.isArray(testCaseVersion.definitionSnapshot.requirementIds)
        ? testCaseVersion.definitionSnapshot.requirementIds.filter(
            (value): value is string => typeof value === 'string',
          )
        : [];
      if (
        versionRequirementIds.length === 0 ||
        versionRequirementIds.some((requirementId) => !baselineRequirementIds.has(requirementId))
      ) {
        throw new Error(
          'CONFLICT: The originating Test Case revision is outside the matching Test Cycle baseline.',
        );
      }

      const run = await TestRunModel.create(
        {
          workspaceId: input.workspaceId,
          testCaseId: originatingRun.testCaseId,
          featureTaskId: bug.featureTaskId,
          qaSubtaskId: qaSubtask.id,
          testCycleId: cycle.id,
          testCaseVersionId: testCaseVersion.id,
          readinessBaselineId: cycle.readinessBaselineId,
          candidateFingerprint: cycle.candidateFingerprint,
          retestBugId: bug.id,
          retestResolutionEventId: resolution.id,
          build: cycle.build,
          environment: cycle.environment,
          status: 'in_progress',
          executorId: actorId,
        },
        { transaction },
      );
      await TestCaseActivityModel.create(
        {
          workspaceId: input.workspaceId,
          testCaseId: run.testCaseId,
          testRunId: run.id,
          actorId,
          action: 'test_run_started',
          metadata: {
            featureTaskId: bug.featureTaskId,
            qaSubtaskId: qaSubtask.id,
            testCycleId: cycle.id,
            testCaseVersionId: testCaseVersion.id,
            readinessBaselineId: cycle.readinessBaselineId,
            candidateFingerprint: cycle.candidateFingerprint,
            build: cycle.build,
            environment: cycle.environment,
            bugId: bug.id,
            resolutionEventId: resolution.id,
            contextualRetest: true,
            ...(options?.auditMetadata ?? {}),
          },
        },
        { transaction },
      );
      return {
        bugId: bug.id,
        resolutionEventId: resolution.id,
        qaSubtaskId: qaSubtask.id,
        reused: false,
        testRun: formatTestRun(run),
      };
    });
  } catch (error: unknown) {
    if (
      (error as { name?: string })?.name === 'SequelizeUniqueConstraintError' &&
      pendingResolutionEventId
    ) {
      const existingRun = await TestRunModel.findOne({
        where: {
          workspaceId: input.workspaceId,
          retestResolutionEventId: pendingResolutionEventId,
        },
      });
      if (
        existingRun?.executorId === actorId &&
        existingRun.qaSubtaskId &&
        existingRun.status === 'in_progress'
      ) {
        return {
          bugId: input.bugId,
          resolutionEventId: pendingResolutionEventId,
          qaSubtaskId: existingRun.qaSubtaskId,
          reused: true,
          testRun: formatTestRun(existingRun),
        };
      }
      if (existingRun) {
        throw new Error(
          'CONFLICT: The contextual retest Result is already recorded for this resolution.',
          { cause: error },
        );
      }
    }
    throw error;
  }
}

/**
 * E2E-SDLC-FLOW P3: also called by `recordTestResult` inside its own transaction, so a contextual
 * retest Result and its Retest Attempt (Bug verified/reopened) are stored together or not at all.
 */
export async function applyRetestAttempt(
  actorId: string,
  input: CreateBugRetestAttemptInput,
  transaction: Transaction,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<BugRetestAttempt> {
  const member = await requireActiveMember(input.workspaceId, actorId, transaction);
  if (member.role !== 'qa') {
    throw new Error('FORBIDDEN: Only QA may create a Bug Retest Attempt.');
  }
  const bug = await BugModel.findOne({
    where: { id: input.bugId, workspaceId: input.workspaceId },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!bug) throw new Error('NOT_FOUND: Bug not found in this workspace.');
  const resolution = await BugResolutionEventModel.findOne({
    where: { workspaceId: input.workspaceId, bugId: bug.id },
    order: [['sequence', 'DESC']],
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!resolution) throw new Error('CONFLICT: Bug has no Resolution Event to retest.');
  const existingAttempt = await BugRetestAttemptModel.findOne({
    where: {
      workspaceId: input.workspaceId,
      bugId: bug.id,
      resolutionEventId: resolution.id,
    },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (existingAttempt) {
    if (existingAttempt.testResultId !== input.testResultId) {
      throw new Error('CONFLICT: This Resolution Event already has a different Retest Result.');
    }
    return {
      id: existingAttempt.id,
      workspaceId: existingAttempt.workspaceId,
      bugId: existingAttempt.bugId,
      resolutionEventId: existingAttempt.resolutionEventId,
      testResultId: existingAttempt.testResultId,
      outcome: existingAttempt.outcome,
      attemptedBy: existingAttempt.attemptedBy,
      attemptedAt: iso(existingAttempt.createdAt),
    };
  }
  if (bug.status !== 'resolved') {
    throw new Error('CONFLICT: Bug must have a pending Developer resolution before retest.');
  }
  const result = await TestResultModel.findOne({
    where: { id: input.testResultId, workspaceId: input.workspaceId },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  const run = result
    ? await TestRunModel.findOne({
        where: { id: result.testRunId, workspaceId: input.workspaceId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      })
    : null;
  if (
    !result ||
    !run ||
    !run.testCycleId ||
    !run.qaSubtaskId ||
    run.featureTaskId !== bug.featureTaskId ||
    run.candidateFingerprint !== resolution.candidateFingerprint
  ) {
    throw new Error(
      'CONFLICT: Retest Result must be a scoped Result for this Feature and resolution candidate.',
    );
  }
  if (run.retestBugId !== bug.id || run.retestResolutionEventId !== resolution.id) {
    throw new Error(
      'CONFLICT: Retest Result must come from the contextual Run created for this Bug resolution.',
    );
  }
  const qaSubtask = await TaskModel.findOne({
    where: {
      id: run.qaSubtaskId,
      workspaceId: input.workspaceId,
      parentTaskId: bug.featureTaskId,
      deliveryArea: 'qa',
      assigneeId: actorId,
    },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!qaSubtask || result.executorId !== actorId) {
    throw new Error(
      'FORBIDDEN: Only the assigned QA executor of the Retest Result may finalize this attempt.',
    );
  }
  const manifest = await TestResultEvidenceManifestModel.findOne({
    where: {
      workspaceId: input.workspaceId,
      testResultId: result.id,
      kind: 'initial',
    },
    transaction,
  });
  if (!manifest || manifest.readyCount < 1 || manifest.imageCount + manifest.videoCount < 1) {
    throw new Error('CONFLICT: Retest Result requires a sealed previewable Evidence Manifest.');
  }
  if (result.status === 'skipped') {
    throw new Error('BAD_REQUEST: A skipped Result cannot determine a Bug Retest Attempt.');
  }
  const outcome = result.status === 'passed' ? 'verified' : 'reopened';
  const attempt = await BugRetestAttemptModel.create(
    {
      workspaceId: input.workspaceId,
      bugId: bug.id,
      resolutionEventId: resolution.id,
      testResultId: result.id,
      outcome,
      attemptedBy: actorId,
    },
    { transaction },
  );
  await bug.update(
    {
      status: outcome,
      verifiedAt: outcome === 'verified' ? new Date() : null,
      resolvedAt: outcome === 'reopened' ? null : bug.resolvedAt,
    },
    { transaction },
  );
  await BugActivityModel.create(
    {
      workspaceId: input.workspaceId,
      bugId: bug.id,
      actorId,
      action: outcome === 'verified' ? 'bug_verified' : 'bug_reopened',
      fromStatus: 'resolved',
      toStatus: outcome,
      metadata: {
        retestAttemptId: attempt.id,
        testResultId: result.id,
        resolutionEventId: resolution.id,
        ...(options?.auditMetadata ?? {}),
      },
    },
    { transaction },
  );
  const plannerIds =
    outcome === 'reopened' && (bug.severity === 'critical' || bug.severity === 'high')
      ? await listHighSeverityPlannerUserIds(input.workspaceId, transaction)
      : [];
  const recipients = [bug.assigneeId, bug.createdBy, ...plannerIds].filter(
    (recipientId): recipientId is string => Boolean(recipientId && recipientId !== actorId),
  );
  await reliableNotificationOutboxService.enqueue(
    `bug-retest:${attempt.id}`,
    [...new Set(recipients)].map((userId) => ({
      userId,
      workspaceId: input.workspaceId,
      taskId: bug.featureTaskId,
      actorId,
      type: 'bug_status_change',
      title: outcome === 'verified' ? 'Bug Terverifikasi QA' : 'Bug Dibuka Kembali QA',
      message:
        outcome === 'verified'
          ? `QA memverifikasi bug "${bug.title}" sebagai selesai.`
          : `QA membuka kembali bug "${bug.title}" setelah retest gagal/terblokir.`,
      payload: { bugId: bug.id, retestAttemptId: attempt.id, status: outcome },
    })),
    transaction,
  );
  return {
    id: attempt.id,
    workspaceId: attempt.workspaceId,
    bugId: attempt.bugId,
    resolutionEventId: attempt.resolutionEventId,
    testResultId: attempt.testResultId,
    outcome: attempt.outcome,
    attemptedBy: attempt.attemptedBy,
    attemptedAt: iso(attempt.createdAt),
  };
}

export async function createRetestAttempt(
  actorId: string,
  input: CreateBugRetestAttemptInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<BugRetestAttempt> {
  const result = await sequelize.transaction((transaction) =>
    applyRetestAttempt(actorId, input, transaction, options),
  );
  void reliableNotificationOutboxService.dispatchDue(50);
  return result;
}
