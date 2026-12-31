import { Op } from 'sequelize';
import {
  AddTestResultEvidenceSupplementInput,
  CreateTestResultInput,
  CreateTestRunInput,
  MAX_EVIDENCE_ATTACHMENTS,
  MAX_EVIDENCE_LINKS,
  TestCaseActivity,
  TestResultEvidenceLink,
  TestRun,
} from '@qlick/contracts';

import { sequelize } from '../../../db/sequelize.js';
import {
  QaTestCycleModel,
  TaskAttachmentModel,
  TaskModel,
  TaskRequirementModel,
  TestCaseActivityModel,
  TestCaseModel,
  TestCaseRequirementModel,
  TestCaseVersionModel,
  TestResultEvidenceLinkModel,
  TestResultEvidenceManifestModel,
  TestResultEvidenceModel,
  TestResultModel,
  TestRunModel,
  UserModel,
} from '../../../db/models/index.js';
import {
  assertCanAddTestResultEvidence,
  assertCanExecuteTestRun,
  assertCanReadTestManagement,
} from '../../../policies/testManagementPolicy.js';
import { normalizeEvidenceUrl } from '../evidenceNormalizer.js';
import { fcmService } from '../../../services/fcmService.js';
import { requireActiveMember } from '../../../db/repositories/workspaceMemberRepository.js';
import { isRunReadable, loadFeatureReadScope } from '../../tasks/internal/featureContentAccess.js';
import { assertTestCaseReadable } from './testCaseService.js';
import { developerReadinessForOne } from '../developerReadiness.js';
import { bugService } from '../../bugs/bugService.js';
import {
  type TestRunWithResult,
  attachmentEvidencePreviewStatus,
  buildEvidenceManifestSnapshot,
  formatActivity,
  formatEvidenceLink,
  formatRun,
  sealEvidenceManifest,
  testRunIncludes,
} from './testManagementFormatters.js';
import {
  assertTestCaseVersionWithinBaseline,
  findAssignedQaSubtaskForUpdate,
} from './testManagementValidation.js';

async function findRun(
  workspaceId: string,
  testCaseId: string,
  runId: string,
): Promise<TestRunWithResult | null> {
  return TestRunModel.findOne({
    where: { id: runId, workspaceId, testCaseId },
    include: testRunIncludes,
  }) as Promise<TestRunWithResult | null>;
}

export async function createTestRun(
  actorId: string,
  input: CreateTestRunInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<TestRun> {
  const run = await sequelize.transaction(async (transaction) => {
    const membership = await requireActiveMember(input.workspaceId, actorId, transaction);
    assertCanExecuteTestRun(membership.role);

    const [testCase, cycle, qaSubtask, testCaseVersion] = await Promise.all([
      TestCaseModel.findOne({
        where: { id: input.testCaseId, workspaceId: input.workspaceId, status: 'active' },
        transaction,
        lock: transaction.LOCK.UPDATE,
      }),
      QaTestCycleModel.findOne({
        where: { id: input.testCycleId, workspaceId: input.workspaceId },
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
      TestCaseVersionModel.findOne({
        where: {
          id: input.testCaseVersionId,
          workspaceId: input.workspaceId,
          testCaseId: input.testCaseId,
          lifecycleStatus: 'active',
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      }),
    ]);
    if (!testCase) {
      throw new Error('NOT_FOUND: Active Test Case not found in this workspace.');
    }
    if (!qaSubtask) {
      throw new Error(
        'FORBIDDEN: Only the assigned QA member may execute this Feature QA Subtask.',
      );
    }
    if (!testCaseVersion) {
      throw new Error(
        'CONFLICT: An active Test Case revision is required for a new scoped Test Run.',
      );
    }
    if (!cycle || cycle.status !== 'in_progress' || cycle.ownerQaId !== actorId) {
      throw new Error('CONFLICT: An in-progress Test Cycle owned by the assigned QA is required.');
    }
    if (
      cycle.featureTaskId !== input.featureTaskId ||
      cycle.qaSubtaskId !== input.qaSubtaskId ||
      cycle.candidateFingerprint !== input.candidateFingerprint ||
      cycle.build !== input.build ||
      cycle.environment !== input.environment
    ) {
      throw new Error(
        'CONFLICT: Test Run scope must exactly match the selected Test Cycle candidate, build, and environment.',
      );
    }

    // ADR-041: Pass/Fail is recorded only after the Developer work this QA subtask covers is in
    // review or done. Enforced here, not only in the browser (E2E-SDLC-FLOW P3).
    const readiness = await developerReadinessForOne(input.workspaceId, qaSubtask, transaction);
    if (readiness.total > 0 && !readiness.isReadyToTest) {
      throw new Error(
        `CONFLICT: Developer work is not ready to test (${readiness.ready} of ${readiness.total} Developer subtasks in review or done). Waiting for: ${readiness.pending
          .map((task) => task.title)
          .join(', ')
          .slice(0, 300)}.`,
      );
    }

    await assertTestCaseVersionWithinBaseline({
      workspaceId: input.workspaceId,
      baselineId: cycle.readinessBaselineId,
      testCaseVersion,
      errorMessage:
        'CONFLICT: Test Case revision Requirements must all belong to the Test Cycle readiness baseline.',
      transaction,
    });

    const created = await TestRunModel.create(
      {
        workspaceId: input.workspaceId,
        testCaseId: input.testCaseId,
        featureTaskId: input.featureTaskId,
        qaSubtaskId: input.qaSubtaskId,
        testCycleId: input.testCycleId,
        testCaseVersionId: input.testCaseVersionId,
        readinessBaselineId: cycle.readinessBaselineId,
        candidateFingerprint: input.candidateFingerprint,
        build: input.build,
        environment: input.environment,
        status: 'in_progress',
        executorId: actorId,
      },
      { transaction },
    );

    await TestCaseActivityModel.create(
      {
        workspaceId: input.workspaceId,
        testCaseId: input.testCaseId,
        testRunId: created.id,
        actorId,
        action: 'test_run_started',
        metadata: {
          featureTaskId: input.featureTaskId,
          qaSubtaskId: input.qaSubtaskId,
          testCycleId: input.testCycleId,
          testCaseVersionId: input.testCaseVersionId,
          readinessBaselineId: cycle.readinessBaselineId,
          candidateFingerprint: input.candidateFingerprint,
          build: input.build,
          environment: input.environment,
          ...(options?.auditMetadata ?? {}),
        },
      },
      { transaction },
    );

    return created;
  });

  return formatRun(run as TestRunWithResult);
}

export async function recordTestResult(
  actorId: string,
  input: CreateTestResultInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<TestRun> {
  const evidenceAttachmentIds = [...new Set(input.evidenceAttachmentIds || [])];
  if (evidenceAttachmentIds.length !== (input.evidenceAttachmentIds || []).length) {
    throw new Error('BAD_REQUEST: Evidence references must not contain duplicates.');
  }

  if (evidenceAttachmentIds.length > MAX_EVIDENCE_ATTACHMENTS) {
    throw new Error(
      `BAD_REQUEST: Evidence attachments cannot exceed ${MAX_EVIDENCE_ATTACHMENTS} files.`,
    );
  }

  const evidenceLinksInput = input.evidenceLinks || [];
  if (evidenceLinksInput.length > MAX_EVIDENCE_LINKS) {
    throw new Error(`BAD_REQUEST: Evidence links cannot exceed ${MAX_EVIDENCE_LINKS} links.`);
  }

  await sequelize.transaction(async (transaction) => {
    const membership = await requireActiveMember(input.workspaceId, actorId, transaction);
    assertCanExecuteTestRun(membership.role);

    const run = await TestRunModel.findOne({
      where: {
        id: input.testRunId,
        workspaceId: input.workspaceId,
        testCaseId: input.testCaseId,
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!run) {
      throw new Error('NOT_FOUND: Test Run not found for this Test Case and workspace.');
    }
    if (run.status !== 'in_progress') {
      throw new Error('CONFLICT: This Test Run is already finalized and cannot be overwritten.');
    }

    const existingResult = await TestResultModel.findOne({
      where: { workspaceId: input.workspaceId, testRunId: input.testRunId },
      transaction,
    });
    if (existingResult) {
      throw new Error('CONFLICT: This Test Run already has an immutable Result.');
    }

    const isScopedRun = Boolean(run.testCycleId);
    if (isScopedRun && run.executorId !== actorId) {
      throw new Error(
        'FORBIDDEN: Only the assigned QA executor may finalize this scoped Test Run.',
      );
    }
    if (isScopedRun && input.status === 'skipped' && !input.notes?.trim()) {
      throw new Error(
        'BAD_REQUEST: A scoped skipped Test Result requires a non-empty reason in notes.',
      );
    }

    if (['failed', 'blocked'].includes(input.status) && !input.actualResult?.trim()) {
      throw new Error(
        'BAD_REQUEST: A failed or blocked Test Result requires a non-empty actual result.',
      );
    }

    let attachments: TaskAttachmentModel[] = [];
    if (evidenceAttachmentIds.length > 0) {
      attachments = await TaskAttachmentModel.findAll({
        where: {
          workspaceId: input.workspaceId,
          id: evidenceAttachmentIds,
          category: 'qa_evidence',
        },
        transaction,
      });
      if (attachments.length !== evidenceAttachmentIds.length) {
        throw new Error('BAD_REQUEST: Evidence must reference QA evidence in this workspace.');
      }

      // Validate task-scoping: attachments must belong to the feature task or subtasks associated with this test case
      const tcReqs = await TestCaseRequirementModel.findAll({
        where: { workspaceId: input.workspaceId, testCaseId: input.testCaseId },
        attributes: ['requirementId'],
        transaction,
      });
      const reqIds = tcReqs.map((r) => r.requirementId);

      if (reqIds.length === 0) {
        throw new Error(
          'BAD_REQUEST: Evidence attachment provenance cannot be verified because this Test Case has no Requirement mapping.',
        );
      }

      const taskReqs = await TaskRequirementModel.findAll({
        where: { workspaceId: input.workspaceId, requirementId: reqIds },
        attributes: ['taskId'],
        transaction,
      });
      const linkedTaskIds = taskReqs.map((tr) => tr.taskId);

      if (linkedTaskIds.length === 0) {
        throw new Error(
          'BAD_REQUEST: Evidence attachment provenance cannot be verified because the mapped Requirement has no Feature Task.',
        );
      }

      const linkedTasks = await TaskModel.findAll({
        where: { workspaceId: input.workspaceId, id: linkedTaskIds },
        attributes: ['id', 'parentTaskId'],
        transaction,
      });
      const featureTaskIds = [...new Set(linkedTasks.map((t) => t.parentTaskId || t.id))];

      if (featureTaskIds.length === 0) {
        throw new Error(
          'BAD_REQUEST: Evidence attachment Feature Task scope could not be resolved.',
        );
      }

      const scopedFeatureTaskIds = run.featureTaskId ? [run.featureTaskId] : featureTaskIds;
      const allScopedTasks = await TaskModel.findAll({
        where: {
          workspaceId: input.workspaceId,
          [Op.or]: [{ id: scopedFeatureTaskIds }, { parentTaskId: scopedFeatureTaskIds }],
        },
        attributes: ['id'],
        transaction,
      });
      const allowedTaskIds = new Set(allScopedTasks.map((t) => t.id));

      for (const att of attachments) {
        if (!allowedTaskIds.has(att.taskId)) {
          throw new Error(
            `BAD_REQUEST: Attachment "${att.fileName}" does not belong to the Feature Task or Subtasks associated with this Test Case.`,
          );
        }
      }
    }

    const normalizedEvidenceLinks = evidenceLinksInput.map((link) => ({
      link,
      normalized: normalizeEvidenceUrl(link.url),
    }));
    const seenNormalized = new Set<string>();
    for (const { normalized } of normalizedEvidenceLinks) {
      if (seenNormalized.has(normalized.normalizedUrl)) {
        throw new Error('CONFLICT: Duplicate evidence link detected in test result payload.');
      }
      seenNormalized.add(normalized.normalizedUrl);
    }

    if (isScopedRun && ['passed', 'failed', 'blocked'].includes(input.status)) {
      const hasPreviewableAttachment = attachments.some(
        (attachment) => attachmentEvidencePreviewStatus(attachment) === 'ready',
      );
      const hasPreviewableLink = normalizedEvidenceLinks.some(
        ({ normalized }) =>
          (normalized.mediaKind === 'image' || normalized.mediaKind === 'video') &&
          normalized.previewStatus === 'ready',
      );
      if (!hasPreviewableAttachment && !hasPreviewableLink) {
        throw new Error(
          'BAD_REQUEST: Scoped passed, failed, and blocked Results require at least one previewable image or video evidence item.',
        );
      }
    }

    const executedAt = new Date();
    const result = await TestResultModel.create(
      {
        workspaceId: input.workspaceId,
        testRunId: input.testRunId,
        status: input.status,
        executorId: actorId,
        actualResult: input.actualResult || null,
        notes: input.notes || null,
        stepResults: input.stepResults && input.stepResults.length > 0 ? input.stepResults : null,
        browser: input.browser || null,
        device: input.device || null,
        executedAt,
      },
      { transaction },
    );

    if (evidenceAttachmentIds.length > 0) {
      await TestResultEvidenceModel.bulkCreate(
        evidenceAttachmentIds.map((attachmentId) => ({
          workspaceId: input.workspaceId,
          testResultId: result.id,
          attachmentId,
          linkedBy: actorId,
        })),
        { transaction },
      );
    }

    const createdExternalEvidenceLinks: TestResultEvidenceLinkModel[] = [];
    if (normalizedEvidenceLinks.length > 0) {
      for (const { link, normalized } of normalizedEvidenceLinks) {
        try {
          const createdExternalEvidenceLink = await TestResultEvidenceLinkModel.create(
            {
              workspaceId: input.workspaceId,
              testResultId: result.id,
              url: link.url,
              provider: normalized.provider,
              mediaKind: normalized.mediaKind,
              label: link.label || null,
              addedBy: actorId,
              normalizedUrl: normalized.normalizedUrl,
              previewStatus: normalized.previewStatus,
            },
            { transaction },
          );
          createdExternalEvidenceLinks.push(createdExternalEvidenceLink);
        } catch (err: unknown) {
          if ((err as { name?: string })?.name === 'SequelizeUniqueConstraintError') {
            throw new Error(
              'CONFLICT: This evidence link is already attached to this Test Result.',
              { cause: err },
            );
          }
          throw err;
        }
      }
    }

    let initialManifest: TestResultEvidenceManifestModel | null = null;
    if (isScopedRun) {
      initialManifest = await sealEvidenceManifest({
        workspaceId: input.workspaceId,
        testResultId: result.id,
        sequence: 1,
        kind: 'initial',
        evidenceSnapshot: buildEvidenceManifestSnapshot(attachments, createdExternalEvidenceLinks),
        actorId,
        transaction,
      });
    }

    await run.update({ status: 'completed', completedAt: executedAt }, { transaction });

    if (run.retestBugId) {
      // E2E-SDLC-FLOW P3: the Retest Attempt is part of the same write as its Result.
      await bugService.applyRetestAttempt(
        actorId,
        { workspaceId: input.workspaceId, bugId: run.retestBugId, testResultId: result.id },
        transaction,
        options,
      );
    }

    await TestCaseActivityModel.create(
      {
        workspaceId: input.workspaceId,
        testCaseId: input.testCaseId,
        testRunId: input.testRunId,
        testResultId: result.id,
        actorId,
        action: 'test_result_recorded',
        metadata: {
          build: run.build,
          environment: run.environment,
          status: input.status,
          evidenceAttachmentIds,
          evidenceLinksCount: evidenceLinksInput.length,
          evidenceManifestId: initialManifest?.id || null,
          evidenceManifestSequence: initialManifest?.sequence || null,
          ...(options?.auditMetadata ?? {}),
        },
      },
      { transaction },
    );
  });

  const completedRun = await findRun(input.workspaceId, input.testCaseId, input.testRunId);
  if (!completedRun) {
    throw new Error('NOT_FOUND: Completed Test Run could not be reloaded.');
  }

  if (input.status === 'failed' || input.status === 'blocked') {
    Promise.all([
      TestCaseModel.findByPk(input.testCaseId, { attributes: ['id', 'title'] }),
      UserModel.findByPk(actorId, { attributes: ['id', 'name', 'email'] }),
      TestCaseRequirementModel.findAll({
        where: { workspaceId: input.workspaceId, testCaseId: input.testCaseId },
        attributes: ['requirementId'],
      }),
    ])
      .then(async ([testCase, actor, testCaseRequirements]) => {
        if (testCase && testCaseRequirements.length > 0) {
          const tasks = await TaskModel.findAll({
            where: { workspaceId: input.workspaceId },
            include: [
              {
                model: TaskRequirementModel,
                as: 'requirementLinks',
                attributes: [],
                required: true,
                where: {
                  workspaceId: input.workspaceId,
                  requirementId: testCaseRequirements.map((link) => link.requirementId),
                },
              },
            ],
            attributes: ['id', 'title', 'assigneeId', 'reporterId'],
          });
          const testerName = actor?.name || actor?.email || 'QA Tester';
          const uniqueTasks = [...new Map(tasks.map((task) => [task.id, task])).values()];
          await Promise.all(
            uniqueTasks.map(async (task) => {
              const recipients = [task.assigneeId, task.reporterId].filter((id): id is string =>
                Boolean(id && id !== actorId),
              );
              if (recipients.length > 0) {
                await fcmService.sendTestFailureNotification({
                  recipientUserIds: Array.from(new Set(recipients)),
                  testerName,
                  testerId: actorId,
                  testCaseTitle: testCase.title,
                  taskTitle: task.title,
                  taskId: task.id,
                  workspaceId: input.workspaceId,
                  status: input.status as 'failed' | 'blocked',
                });
              }
            }),
          );
        }
      })
      .catch(() => {});
  }

  return formatRun(completedRun);
}

export async function addTestResultEvidenceLink(
  actorId: string,
  workspaceId: string,
  testCaseId: string,
  testRunId: string,
  input: AddTestResultEvidenceSupplementInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<TestResultEvidenceLink> {
  const normalized = normalizeEvidenceUrl(input.url);

  try {
    const created = await sequelize.transaction(async (transaction) => {
      const membership = await requireActiveMember(workspaceId, actorId, transaction);
      assertCanAddTestResultEvidence(membership.role);

      // Locking the Run serializes supplements and lets the sequence remain
      // strictly append-only even if two QA actions arrive at once.
      const run = await TestRunModel.findOne({
        where: { id: testRunId, workspaceId, testCaseId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!run) {
        throw new Error('NOT_FOUND: Finalized Test Result not found for this Run.');
      }
      if (run.testCycleId && run.executorId !== actorId) {
        throw new Error(
          'FORBIDDEN: Only the assigned QA executor may supplement this scoped Test Result.',
        );
      }
      const result = await TestResultModel.findOne({
        where: { workspaceId, testRunId: run.id },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!result) {
        throw new Error('NOT_FOUND: Finalized Test Result not found for this Run.');
      }

      const existingLink = await TestResultEvidenceLinkModel.findOne({
        where: {
          testResultId: result.id,
          deduplicatedAt: null,
          [Op.or]: [{ normalizedUrl: normalized.normalizedUrl }, { url: input.url }],
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (existingLink) {
        throw new Error('CONFLICT: This evidence link is already attached to this Test Result.');
      }

      const link = await TestResultEvidenceLinkModel.create(
        {
          workspaceId,
          testResultId: result.id,
          url: input.url,
          provider: normalized.provider,
          mediaKind: normalized.mediaKind,
          label: input.label || null,
          addedBy: actorId,
          normalizedUrl: normalized.normalizedUrl,
          previewStatus: normalized.previewStatus,
        },
        { transaction },
      );

      let supplementManifest: TestResultEvidenceManifestModel | null = null;
      if (run.testCycleId) {
        const latestManifest = await TestResultEvidenceManifestModel.findOne({
          where: { workspaceId, testResultId: result.id },
          order: [['sequence', 'DESC']],
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        if (!latestManifest) {
          throw new Error(
            'CONFLICT: Scoped Test Result has no sealed initial Evidence Manifest. Create a new Test Run instead.',
          );
        }
        supplementManifest = await sealEvidenceManifest({
          workspaceId,
          testResultId: result.id,
          sequence: latestManifest.sequence + 1,
          kind: 'supplement',
          reason: input.reason,
          evidenceSnapshot: buildEvidenceManifestSnapshot([], [link]),
          actorId,
          transaction,
        });
      }

      await TestCaseActivityModel.create(
        {
          workspaceId,
          testCaseId,
          testRunId,
          testResultId: result.id,
          actorId,
          action: 'test_evidence_link_added',
          metadata: {
            evidenceLinkId: link.id,
            url: input.url,
            provider: normalized.provider,
            evidenceManifestId: supplementManifest?.id || null,
            evidenceManifestSequence: supplementManifest?.sequence || null,
            supplementReason: input.reason,
            ...(options?.auditMetadata ?? {}),
          },
        },
        { transaction },
      );

      return link;
    });

    return formatEvidenceLink(created);
  } catch (err: unknown) {
    if ((err as { name?: string })?.name === 'SequelizeUniqueConstraintError') {
      throw new Error('CONFLICT: This evidence link is already attached to this Test Result.', {
        cause: err,
      });
    }
    throw err;
  }
}

export async function listTestRuns(
  workspaceId: string,
  testCaseId: string,
  actorId: string,
): Promise<TestRun[]> {
  const membership = await requireActiveMember(workspaceId, actorId);
  assertCanReadTestManagement(membership.role);

  const testCase = await TestCaseModel.findOne({ where: { id: testCaseId, workspaceId } });
  if (!testCase) {
    throw new Error('NOT_FOUND: Test Case not found in this workspace.');
  }
  const scope = await loadFeatureReadScope(workspaceId, actorId, membership.role);
  await assertTestCaseReadable(workspaceId, testCase, scope, actorId);

  const runs = await TestRunModel.findAll({
    where: { workspaceId, testCaseId },
    include: testRunIncludes,
    order: [['startedAt', 'ASC']],
  });
  return runs
    .filter((run) => isRunReadable(scope, run, actorId))
    .map((run) => formatRun(run as TestRunWithResult));
}

export async function listTestCaseActivity(
  workspaceId: string,
  testCaseId: string,
  actorId: string,
): Promise<TestCaseActivity[]> {
  const membership = await requireActiveMember(workspaceId, actorId);
  assertCanReadTestManagement(membership.role);

  const testCase = await TestCaseModel.findOne({ where: { id: testCaseId, workspaceId } });
  if (!testCase) {
    throw new Error('NOT_FOUND: Test Case not found in this workspace.');
  }
  const scope = await loadFeatureReadScope(workspaceId, actorId, membership.role);
  await assertTestCaseReadable(workspaceId, testCase, scope, actorId);

  const activity = await TestCaseActivityModel.findAll({
    where: { workspaceId, testCaseId },
    order: [['createdAt', 'ASC']],
  });
  if (scope === null) return activity.map(formatActivity);
  // Runs of a Feature the reader is not on stay out, including what happened in them.
  const runs = await TestRunModel.findAll({
    where: { workspaceId, testCaseId },
    attributes: ['id', 'featureTaskId', 'executorId'],
  });
  const hiddenRunIds = new Set(
    runs.filter((run) => !isRunReadable(scope, run, actorId)).map((run) => run.id),
  );
  return activity
    .filter((item) => !item.testRunId || !hiddenRunIds.has(item.testRunId))
    .map(formatActivity);
}
