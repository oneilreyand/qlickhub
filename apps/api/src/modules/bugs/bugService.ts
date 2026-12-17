import { Op, QueryTypes, type Transaction, type WhereOptions } from 'sequelize';
import type {
  Bug,
  BugActivity,
  BugActivityAction,
  BugEvidenceLink,
  BugScope,
  BugSource,
  BugTriageOptions,
  TriageBugInput,
  WorkspaceRole,
  ListMyBugsQuery,
  MyBugsResponse,
  BugStatus,
  BugWithContext,
  CreateBugEvidenceLinkInput,
  CreateBugInput,
  ListBugsQuery,
  UpdateBugInput,
  CreateBugResolutionEventInput,
  CreateBugRetestAttemptInput,
  BugResolutionEvent,
  BugRetestAttempt,
  BugRetestHistory,
  BugRetestRun,
  BugRetestTimelineAttempt,
  CreateBugRetestRunInput,
  ReopenBugInput,
  TestRun,
} from '@qlick/contracts';
import { sequelize } from '../../db/sequelize.js';
import {
  BugActivityModel,
  SupportTicketModel,
  TicketBugLinkModel,
  BugEvidenceLinkModel,
  BugModel,
  BugResolutionEventModel,
  BugRetestAttemptModel,
  AcceptanceCriterionModel,
  ReleaseDecisionCancellationModel,
  ReleaseDecisionModel,
  FeatureReadinessBaselineRequirementModel,
  QaTestCycleModel,
  RequirementModel,
  TaskAttachmentModel,
  TaskModel,
  TaskRequirementModel,
  TestCaseRequirementModel,
  TestCaseActivityModel,
  TestCaseModel,
  TestCaseVersionModel,
  TestCaseVersionAcceptanceCriterionModel,
  TestResultEvidenceLinkModel,
  TestResultEvidenceModel,
  TestResultEvidenceManifestModel,
  TestResultModel,
  TestRunModel,
  UserModel,
  WorkspaceMemberModel,
} from '../../db/models/index.js';
import {
  assertBugStatusTransition,
  assertCanReopenVerifiedBug,
  assertCanTriageBug,
  assertCanAddBugEvidence,
  assertCanCreateBug,
  assertCanReadBug,
  assertCanUpdateBug,
} from '../../policies/bugPolicy.js';
import { normalizeEvidenceUrl } from '../testManagement/evidenceNormalizer.js';
import { requireActiveMember } from '../../db/repositories/workspaceMemberRepository.js';
import { iso } from '../../utils/dateUtils.js';
import { reliableNotificationOutboxService } from '../notifications/reliableNotificationOutboxService.js';
import {
  assertTaskAccessForActor,
  readableFeatureIdsForActor,
} from '../tasks/internal/taskAccess.js';

function formatBug(bug: BugModel): Bug {
  return {
    id: bug.id,
    workspaceId: bug.workspaceId,
    featureTaskId: bug.featureTaskId,
    requirementId: bug.requirementId || null,
    testResultId: bug.testResultId || null,
    environment: bug.environment || 'staging',
    assigneeId: bug.assigneeId || null,
    title: bug.title,
    severity: bug.severity,
    status: bug.status,
    source: bug.source || 'qa_test',
    scope: bug.scope || null,
    releaseId: bug.releaseId || null,
    triageOutcome: bug.triageOutcome || null,
    duplicateOfBugId: bug.duplicateOfBugId || null,
    triageNote: bug.triageNote || null,
    triagedBy: bug.triagedBy || null,
    triagedAt: bug.triagedAt ? iso(bug.triagedAt) : null,
    reproductionDetails: bug.reproductionDetails,
    resolutionNotes: bug.resolutionNotes || null,
    createdBy: bug.createdBy,
    resolvedAt: bug.resolvedAt ? iso(bug.resolvedAt) : null,
    verifiedAt: bug.verifiedAt ? iso(bug.verifiedAt) : null,
    createdAt: iso(bug.createdAt),
    updatedAt: iso(bug.updatedAt),
  };
}

function formatBugEvidenceLink(link: BugEvidenceLinkModel): BugEvidenceLink {
  return {
    id: link.id,
    workspaceId: link.workspaceId,
    bugId: link.bugId,
    url: link.url,
    provider: link.provider,
    mediaKind: link.mediaKind,
    label: link.label || null,
    addedBy: link.addedBy,
    addedAt: iso(link.addedAt),
    normalizedUrl: link.normalizedUrl,
    previewStatus: link.previewStatus,
    evidenceStage: link.evidenceStage,
    resolutionEventId: link.resolutionEventId || null,
  };
}

function formatContextualRetestRun(run: TestRunModel): TestRun {
  return {
    id: run.id,
    workspaceId: run.workspaceId,
    testCaseId: run.testCaseId,
    featureTaskId: run.featureTaskId || null,
    qaSubtaskId: run.qaSubtaskId || null,
    testCycleId: run.testCycleId || null,
    testCaseVersionId: run.testCaseVersionId || null,
    readinessBaselineId: run.readinessBaselineId || null,
    candidateFingerprint: run.candidateFingerprint || null,
    retestBugId: run.retestBugId || null,
    retestResolutionEventId: run.retestResolutionEventId || null,
    build: run.build,
    environment: run.environment,
    status: run.status,
    executorId: run.executorId,
    startedAt: iso(run.startedAt),
    completedAt: run.completedAt ? iso(run.completedAt) : null,
    result: null,
    createdAt: iso(run.createdAt),
  };
}

type ContextualBugModel = BugModel & {
  featureTask?: TaskModel;
  requirement?: RequirementModel;
  assignee?: UserModel;
  originatingTestResult?: TestResultModel & {
    run?: TestRunModel & { testCaseVersion?: TestCaseVersionModel };
    evidenceLinks?: (TestResultEvidenceModel & { attachment?: TaskAttachmentModel })[];
    externalEvidenceLinks?: TestResultEvidenceLinkModel[];
  };
  externalEvidenceLinks?: BugEvidenceLinkModel[];
};

const bugContextIncludes = [
  { model: TaskModel, as: 'featureTask', attributes: ['id', 'title'], required: false },
  {
    model: RequirementModel,
    as: 'requirement',
    attributes: ['id', 'code', 'title'],
    required: false,
  },
  { model: UserModel, as: 'assignee', attributes: ['id', 'name', 'email'], required: false },
  {
    model: TestResultModel,
    as: 'originatingTestResult',
    attributes: ['id', 'status', 'actualResult', 'executedAt'],
    required: false,
    include: [
      {
        model: TestRunModel,
        as: 'run',
        attributes: ['id', 'testCaseId', 'qaSubtaskId', 'build', 'environment'],
        required: false,
        include: [
          {
            model: TestCaseVersionModel,
            as: 'testCaseVersion',
            attributes: ['id', 'revision', 'definitionSnapshot'],
            required: false,
          },
        ],
      },
      {
        model: TestResultEvidenceModel,
        as: 'evidenceLinks',
        include: [{ model: TaskAttachmentModel, as: 'attachment', required: false }],
        required: false,
      },
      {
        model: TestResultEvidenceLinkModel,
        as: 'externalEvidenceLinks',
        where: { deduplicatedAt: null },
        required: false,
      },
    ],
  },
  {
    model: BugEvidenceLinkModel,
    as: 'externalEvidenceLinks',
    where: { deduplicatedAt: null },
    required: false,
  },
];

function formatBugWithContext(bug: ContextualBugModel): BugWithContext {
  const featureTask = bug.featureTask;
  const requirement = bug.requirement;
  const assignee = bug.assignee;
  const result = bug.originatingTestResult;
  const testRun = result?.run;
  const testCaseVersion = testRun?.testCaseVersion;
  const snapshot = testCaseVersion?.definitionSnapshot || {};
  const snapshotText = (key: string): string | null =>
    typeof snapshot[key] === 'string' ? snapshot[key] : null;
  const snapshotSteps = Array.isArray(snapshot.steps)
    ? snapshot.steps.filter((step): step is string => typeof step === 'string')
    : [];
  const snapshotRequirementIds = Array.isArray(snapshot.requirementIds)
    ? snapshot.requirementIds.filter((id): id is string => typeof id === 'string')
    : [];

  return {
    ...formatBug(bug),
    featureTask: {
      id: featureTask?.id || bug.featureTaskId,
      title: featureTask?.title || 'Feature Task',
    },
    requirement: bug.requirementId
      ? {
          id: requirement?.id || bug.requirementId,
          code: requirement?.code || 'REQ',
          title: requirement?.title || 'Requirement',
        }
      : null,
    assignee: bug.assigneeId
      ? {
          id: assignee?.id || bug.assigneeId,
          name: assignee?.name || 'Assigned Developer',
          email: assignee?.email || '',
        }
      : null,
    originatingTestResult:
      result || bug.testResultId
        ? {
            id: result?.id || bug.testResultId || '00000000-0000-0000-0000-000000000000',
            status: result?.status || 'failed',
            actualResult: result?.actualResult || null,
            executedAt: iso(result?.executedAt || bug.createdAt),
            evidence: (result?.evidenceLinks || []).map((link) => ({
              attachmentId: link.attachmentId,
              taskId: link.attachment?.taskId || '00000000-0000-0000-0000-000000000000',
              fileName: link.attachment?.fileName || 'Evidence',
              mimeType: link.attachment?.mimeType || 'application/octet-stream',
              linkedBy: link.linkedBy,
              linkedAt: iso(link.linkedAt),
            })),
            evidenceLinks: (result?.externalEvidenceLinks || []).map((link) => ({
              id: link.id,
              workspaceId: link.workspaceId,
              testResultId: link.testResultId,
              url: link.url,
              provider: link.provider,
              mediaKind: link.mediaKind,
              label: link.label || null,
              addedBy: link.addedBy,
              addedAt: iso(link.addedAt),
              normalizedUrl: link.normalizedUrl,
              previewStatus: link.previewStatus,
            })),
            testRun: {
              id: testRun?.id || '00000000-0000-0000-0000-000000000000',
              testCaseId: testRun?.testCaseId || '00000000-0000-0000-0000-000000000000',
              build: testRun?.build || 'N/A',
              environment: testRun?.environment || bug.environment || 'staging',
              qaSubtaskId: testRun?.qaSubtaskId || null,
              qaAssigneeId: null,
            },
          }
        : null,
    originatingTestCase: testCaseVersion
      ? {
          availability: 'available',
          versionId: testCaseVersion?.id || null,
          revision: testCaseVersion?.revision || null,
          title: testCaseVersion ? snapshotText('title') : null,
          preconditions: testCaseVersion ? snapshotText('preconditions') : null,
          steps: testCaseVersion ? snapshotSteps : [],
          expectedResult: testCaseVersion ? snapshotText('expectedResult') : null,
          testData: testCaseVersion ? snapshotText('testData') : null,
          requirementIds: testCaseVersion ? snapshotRequirementIds : [],
          acceptanceCriteria: [],
        }
      : null,
    bugEvidenceLinks: (bug.externalEvidenceLinks || []).map(formatBugEvidenceLink),
  };
}

async function formatBugsWithContext(
  bugs: ContextualBugModel[],
  transaction?: Transaction,
): Promise<BugWithContext[]> {
  const formatted = bugs.map(formatBugWithContext);
  const originQaSubtaskIds = [
    ...new Set(
      formatted
        .map((bug) => bug.originatingTestResult?.testRun.qaSubtaskId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  if (originQaSubtaskIds.length > 0) {
    const qaSubtasks = await TaskModel.findAll({
      where: { id: originQaSubtaskIds },
      attributes: ['id', 'assigneeId'],
      transaction,
    });
    const assigneeBySubtask = new Map(qaSubtasks.map((task) => [task.id, task.assigneeId]));
    for (const bug of formatted) {
      const run = bug.originatingTestResult?.testRun;
      if (run?.qaSubtaskId) run.qaAssigneeId = assigneeBySubtask.get(run.qaSubtaskId) || null;
    }
  }
  const versionIds = formatted
    .map((bug) => bug.originatingTestCase?.versionId)
    .filter((versionId): versionId is string => Boolean(versionId));
  if (versionIds.length === 0) return formatted;

  const mappings = await TestCaseVersionAcceptanceCriterionModel.findAll({
    where: { testCaseVersionId: [...new Set(versionIds)] },
    include: [
      {
        model: AcceptanceCriterionModel,
        as: 'acceptanceCriterion',
        attributes: ['id', 'requirementId', 'sequence', 'text', 'status'],
        required: true,
      },
    ],
    transaction,
  });
  const criteriaByVersion = new Map<
    string,
    NonNullable<BugWithContext['originatingTestCase']>['acceptanceCriteria']
  >();
  for (const mapping of mappings as Array<
    TestCaseVersionAcceptanceCriterionModel & { acceptanceCriterion?: AcceptanceCriterionModel }
  >) {
    const criterion = mapping.acceptanceCriterion;
    if (!criterion) continue;
    const criteria = criteriaByVersion.get(mapping.testCaseVersionId) || [];
    criteria.push({
      id: criterion.id,
      requirementId: criterion.requirementId,
      sequence: criterion.sequence,
      text: criterion.text,
      status: criterion.status,
      mappingStatus: mapping.mappingStatus,
      exclusionReason: mapping.exclusionReason || null,
    });
    criteriaByVersion.set(mapping.testCaseVersionId, criteria);
  }
  return formatted.map((bug) => ({
    ...bug,
    originatingTestCase: bug.originatingTestCase
      ? {
          ...bug.originatingTestCase,
          acceptanceCriteria: criteriaByVersion.get(bug.originatingTestCase.versionId || '') || [],
        }
      : null,
  }));
}

function formatActivity(activity: BugActivityModel): BugActivity {
  return {
    id: activity.id,
    workspaceId: activity.workspaceId,
    bugId: activity.bugId,
    actorId: activity.actorId,
    action: activity.action,
    fromStatus: activity.fromStatus || null,
    toStatus: activity.toStatus || null,
    metadata: activity.metadata || null,
    createdAt: iso(activity.createdAt),
  };
}

function activityForTransition(nextStatus: BugStatus): BugActivityAction {
  if (nextStatus === 'in_progress') return 'bug_work_started';
  if (nextStatus === 'resolved') return 'bug_resolved';
  if (nextStatus === 'reopened') return 'bug_reopened';
  if (nextStatus === 'verified') return 'bug_verified';
  return 'bug_updated';
}

/**
 * AUTH-013 for Bugs: a Developer outside the assignee/reporter pair may still read a Bug on a
 * Feature they may read (BUG-SOURCES BI-P3).
 */
/**
 * USER-TICKETS TK-P2 (AC-3.2): the tickets linked to a Bug, without reporter data (name, contact,
 * customer ID), so any reader of the Bug may see why users complained.
 */
async function ticketSummaryForBug(bugId: string): Promise<NonNullable<BugWithContext['tickets']>> {
  const links = await TicketBugLinkModel.findAll({ where: { bugId }, attributes: ['ticketId'] });
  if (links.length === 0) return { count: 0, items: [] };
  const tickets = await SupportTicketModel.findAll({
    where: { id: links.map((link) => link.ticketId) },
    attributes: ['number', 'title', 'description', 'channel'],
    order: [['number', 'ASC']],
  });
  return {
    count: tickets.length,
    items: tickets.map((ticket) => ({
      number: ticket.number,
      title: ticket.title,
      description: ticket.description,
      channel: ticket.channel,
    })),
  };
}

async function assertBugReadable(
  role: WorkspaceRole,
  actorId: string,
  bug: { workspaceId: string; featureTaskId: string; assigneeId: string | null; createdBy: string },
): Promise<void> {
  if (role !== 'dev' || bug.assigneeId === actorId || bug.createdBy === actorId) return;
  const readable = await readableFeatureIdsForActor(bug.workspaceId, actorId);
  assertCanReadBug(role, actorId, bug, readable.includes(bug.featureTaskId));
}

export class BugService {
  async getRetestHistory(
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
            evidenceLinks: evidenceLinks.map((link) => ({
              id: link.id,
              workspaceId: link.workspaceId,
              testResultId: link.testResultId,
              url: link.url,
              provider: link.provider,
              mediaKind: link.mediaKind,
              label: link.label || null,
              addedBy: link.addedBy,
              addedAt: iso(link.addedAt),
              normalizedUrl: link.normalizedUrl,
              previewStatus: link.previewStatus,
            })),
          },
          evidenceManifests: manifests.map((manifest) => ({
            id: manifest.id,
            workspaceId: manifest.workspaceId,
            testResultId: manifest.testResultId,
            sequence: manifest.sequence,
            kind: manifest.kind,
            reason: manifest.reason || null,
            itemCount: manifest.itemCount,
            imageCount: manifest.imageCount,
            videoCount: manifest.videoCount,
            readyCount: manifest.readyCount,
            evidenceSnapshot: manifest.evidenceSnapshot as any,
            sealedBy: manifest.sealedBy,
            sealedAt: iso(manifest.sealedAt),
          })),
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
  async createResolutionEvent(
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
        throw new Error(
          'FORBIDDEN: Only the assigned Developer may record a Bug Resolution Event.',
        );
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

  async createRetestRun(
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
            testRun: formatContextualRetestRun(existingRun),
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
        const versionRequirementIds = Array.isArray(
          testCaseVersion.definitionSnapshot.requirementIds,
        )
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
          testRun: formatContextualRetestRun(run),
        };
      });
    } catch (error: any) {
      if (error?.name === 'SequelizeUniqueConstraintError' && pendingResolutionEventId) {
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
            testRun: formatContextualRetestRun(existingRun),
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

  async createRetestAttempt(
    actorId: string,
    input: CreateBugRetestAttemptInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<BugRetestAttempt> {
    const result = await sequelize.transaction((transaction) =>
      this.applyRetestAttempt(actorId, input, transaction, options),
    );
    void reliableNotificationOutboxService.dispatchDue(50);
    return result;
  }

  /**
   * E2E-SDLC-FLOW P3: also called by `recordTestResult` inside its own transaction, so a contextual
   * retest Result and its Retest Attempt (Bug verified/reopened) are stored together or not at all.
   */
  async applyRetestAttempt(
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
    const stakeholderMembers = await WorkspaceMemberModel.findAll({
      where: { workspaceId: input.workspaceId },
      attributes: ['userId', 'role'],
      transaction,
    });
    const recipients = [
      bug.assigneeId,
      bug.createdBy,
      ...(outcome === 'reopened' && (bug.severity === 'critical' || bug.severity === 'high')
        ? stakeholderMembers
            .filter((member) => ['po', 'owner', 'admin'].includes(member.role))
            .map((member) => member.userId)
        : []),
    ].filter((recipientId): recipientId is string =>
      Boolean(recipientId && recipientId !== actorId),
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
  async listBugs(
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
    const finalizedResolutionIds = new Set(
      finalAttempts.map((attempt) => attempt.resolutionEventId),
    );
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
  async listMyBugs(actorId: string, query: ListMyBugsQuery): Promise<MyBugsResponse> {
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

  async getBug(workspaceId: string, bugId: string, actorId: string): Promise<BugWithContext> {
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

  async createBug(
    actorId: string,
    input: CreateBugInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<BugWithContext> {
    const bug = await sequelize.transaction((transaction) =>
      this.createBugRecord(actorId, input, transaction, options),
    );

    const result = await this.getBug(input.workspaceId, bug.id, actorId);
    void reliableNotificationOutboxService.dispatchDue(50);

    return result;
  }

  /**
   * Creates the Bug inside the caller's transaction (USER-TICKETS TK-P2 links it to a ticket in the
   * same transaction). Callers dispatch the notification outbox after commit.
   */
  async createBugRecord(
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

    const featureTask = await this.assertValidTrace(
      { ...input, requirementId, source },
      transaction,
    );
    if (membership.role === 'dev') {
      // AUTH-013: a Developer may only log a finding on a Feature they may read.
      await assertTaskAccessForActor(input.workspaceId, featureTask, actorId, membership.role);
    }
    if (assigneeId) {
      await this.assertDeveloperAssignee(input.workspaceId, assigneeId, transaction);
    }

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

    const stakeholderMembers = await WorkspaceMemberModel.findAll({
      where: {
        workspaceId: input.workspaceId,
        role: {
          [Op.in]:
            input.severity === 'critical' || input.severity === 'high'
              ? ['po', 'owner', 'admin']
              : ['dev', 'qa'],
        },
      },
      attributes: ['userId', 'role'],
      transaction,
    });
    const recipients = [
      assigneeId,
      ...(input.severity === 'critical' || input.severity === 'high'
        ? stakeholderMembers
            .filter((member) => ['po', 'owner', 'admin'].includes(member.role))
            .map((member) => member.userId)
        : []),
    ].filter(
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

  /**
   * QA/Owner/Admin membuka kembali Bug yang sudah Terverifikasi karena temuan muncul lagi.
   * Alasan wajib dan dicatat di aktivitas supaya Developer yang ditugaskan melihatnya.
   */
  /**
   * BUG-SOURCES (QA-011): Requirement choices for triaging a `needs_triage` Bug. Uses the same
   * Feature + Subtask scope as {@link assertRequirementOnFeature}, and returns code and title only,
   * so a QA outside the Feature can triage without task read access (AUTH-013).
   */
  async getTriageOptions(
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
    const subtasks = await TaskModel.findAll({
      where: { workspaceId, parentTaskId: bug.featureTaskId },
      attributes: ['id'],
    });
    const links = await TaskRequirementModel.findAll({
      where: {
        workspaceId,
        taskId: [bug.featureTaskId, ...subtasks.map((subtask) => subtask.id)],
      },
      attributes: ['requirementId'],
    });
    const requirementIds = [...new Set(links.map((link) => link.requirementId))];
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

  /**
   * BUG-SOURCES BI-P2 (ADR-048, QA-011): QA/Owner/Admin accept a `needs_triage` Bug into the fix
   * flow (`open`, final severity, Developer, Requirement) or reject it as a duplicate or not a
   * bug. Every outcome is audited as `bug_triaged`.
   */
  async triageBug(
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
          await this.assertRequirementOnFeature(
            workspaceId,
            bug.featureTaskId,
            requirementId,
            transaction,
          );
        }
        await this.assertDeveloperAssignee(workspaceId, input.assigneeId, transaction);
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
    return this.getBug(workspaceId, bugId, actorId);
  }

  async reopenBug(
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
      const stakeholderMembers = await WorkspaceMemberModel.findAll({
        where: { workspaceId: input.workspaceId },
        attributes: ['userId', 'role'],
        transaction,
      });
      const recipients = [
        bug.assigneeId,
        bug.createdBy,
        ...(bug.severity === 'critical' || bug.severity === 'high'
          ? stakeholderMembers
              .filter((member) => ['po', 'owner', 'admin'].includes(member.role))
              .map((member) => member.userId)
          : []),
      ].filter((recipientId): recipientId is string =>
        Boolean(recipientId && recipientId !== actorId),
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
    return this.getBug(input.workspaceId, input.bugId, actorId);
  }

  async updateBug(actorId: string, input: UpdateBugInput): Promise<BugWithContext> {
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
        await this.assertDeveloperAssignee(input.workspaceId, input.assigneeId, transaction);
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
            metadata: { previousAssigneeId, assigneeId: input.assigneeId },
          },
          { transaction },
        );
      }

      let statusActivity: BugActivityModel | null = null;
      if (input.status) {
        const nextStatus = input.status;
        statusActivity = await BugActivityModel.create(
          {
            workspaceId: input.workspaceId,
            bugId: bug.id,
            actorId,
            action: activityForTransition(nextStatus),
            fromStatus: previousStatus,
            toStatus: nextStatus,
            metadata: nextStatus === 'resolved' ? { resolutionNotes: input.resolutionNotes } : null,
          },
          { transaction },
        );

        const stakeholderMembers = await WorkspaceMemberModel.findAll({
          where: { workspaceId: input.workspaceId },
          attributes: ['userId', 'role'],
          transaction,
        });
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
                .filter((member) => ['po', 'owner', 'admin'].includes(member.role))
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
            payload: { bugId: bug.id, status: nextStatus, activityId: statusActivity!.id },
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
            },
          },
          { transaction },
        );
      }
    });

    const updated = await this.getBug(input.workspaceId, input.bugId, actorId);
    if (input.status) void reliableNotificationOutboxService.dispatchDue(50);

    return updated;
  }

  async addBugEvidenceLink(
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
    } catch (err: any) {
      if (err.name === 'SequelizeUniqueConstraintError') {
        throw new Error('CONFLICT: This evidence link is already attached to this Bug.', {
          cause: err,
        });
      }
      throw err;
    }
  }

  async listBugActivity(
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

  private async assertValidTrace(
    input: CreateBugInput & { requirementId: string | null; source: BugSource },
    transaction: Transaction,
  ): Promise<TaskModel> {
    const featureTask = await TaskModel.findOne({
      where: { id: input.featureTaskId, workspaceId: input.workspaceId },
      transaction,
    });
    if (!featureTask) throw new Error('BAD_REQUEST: Feature task not found in this workspace.');
    if (featureTask.parentTaskId) {
      throw new Error('BAD_REQUEST: Bugs must link to the root Feature task, not a subtask.');
    }

    if (input.releaseId) {
      await this.assertReleaseReference(input, transaction);
    }

    if (!input.requirementId) {
      if (input.testResultId) {
        throw new Error('BAD_REQUEST: A Bug opened from a Test Result needs a Requirement.');
      }
      return featureTask;
    }

    await this.assertRequirementOnFeature(
      input.workspaceId,
      featureTask.id,
      input.requirementId,
      transaction,
    );

    if (input.testResultId) {
      const testResult = await TestResultModel.findOne({
        where: { id: input.testResultId, workspaceId: input.workspaceId },
        include: [
          {
            model: TestRunModel,
            as: 'run',
            attributes: ['id', 'testCaseId'],
            required: true,
          },
        ],
        transaction,
      });
      if (!testResult) throw new Error('NOT_FOUND: Test Result not found in this workspace.');
      if (!['failed', 'blocked'].includes(testResult.status)) {
        throw new Error(
          'BAD_REQUEST: Bugs can only be opened from failed or blocked Test Results.',
        );
      }

      const testCaseId = (testResult as TestResultModel & { run: TestRunModel }).run.testCaseId;
      const testCaseReqLink = await TestCaseRequirementModel.findOne({
        where: {
          workspaceId: input.workspaceId,
          testCaseId,
          requirementId: input.requirementId,
        },
        transaction,
      });
      if (!testCaseReqLink) {
        throw new Error(
          'BAD_REQUEST: The originating Test Result does not cover the selected Requirement.',
        );
      }
    }
    return featureTask;
  }

  /**
   * PRD §7 (decided at G2): a production Bug may point at an approved, not cancelled release
   * decision on the same Feature. Remapped when the SIMPLE-UI P7a release entity exists.
   */
  private async assertReleaseReference(
    input: {
      workspaceId: string;
      featureTaskId: string;
      releaseId?: string | null;
      source: BugSource;
    },
    transaction: Transaction,
  ) {
    if (input.source !== 'production') {
      throw new Error('BAD_REQUEST: Only production Bugs may reference a release.');
    }
    const release = (await ReleaseDecisionModel.findOne({
      where: { id: input.releaseId!, workspaceId: input.workspaceId },
      include: [{ model: ReleaseDecisionCancellationModel, as: 'cancellation', required: false }],
      transaction,
    })) as
      (ReleaseDecisionModel & { cancellation?: ReleaseDecisionCancellationModel | null }) | null;
    if (
      !release ||
      release.featureTaskId !== input.featureTaskId ||
      release.decision !== 'approved' ||
      release.cancellation
    ) {
      throw new Error(
        'BAD_REQUEST: The release must be an approved, not cancelled release decision on the same Feature.',
      );
    }
  }

  /** The Requirement exists in the Workspace and is linked to the Feature or one of its Subtasks. */
  private async assertRequirementOnFeature(
    workspaceId: string,
    featureTaskId: string,
    requirementId: string,
    transaction: Transaction,
  ) {
    const requirement = await RequirementModel.findOne({
      where: { id: requirementId, workspaceId },
      transaction,
    });
    if (!requirement) throw new Error('BAD_REQUEST: Requirement not found in this workspace.');
    const subtasks = await TaskModel.findAll({
      where: { workspaceId, parentTaskId: featureTaskId },
      attributes: ['id'],
      transaction,
    });
    const taskReqLink = await TaskRequirementModel.findOne({
      where: {
        workspaceId,
        taskId: [featureTaskId, ...subtasks.map((subtask) => subtask.id)],
        requirementId,
      },
      transaction,
    });
    if (!taskReqLink) {
      throw new Error('BAD_REQUEST: The specified Requirement is not scoped to this Feature.');
    }
  }

  private async assertDeveloperAssignee(
    workspaceId: string,
    assigneeId: string,
    transaction: Transaction,
  ) {
    const assigneeMembership = await WorkspaceMemberModel.findOne({
      where: { workspaceId, userId: assigneeId },
      transaction,
    });
    if (!assigneeMembership) {
      throw new Error('NOT_FOUND: Assignee is not a member of this workspace.');
    }
    if (assigneeMembership.role !== 'dev') {
      throw new Error('BAD_REQUEST: Bugs can only be assigned to Developer members.');
    }
  }
}

export const bugService = new BugService();
