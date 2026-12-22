import type { Transaction } from 'sequelize';
import type {
  Bug,
  BugActivity,
  BugActivityAction,
  BugEvidenceLink,
  BugStatus,
  BugWithContext,
  WorkspaceRole,
} from '@qlick/contracts';
import {
  AcceptanceCriterionModel,
  BugActivityModel,
  BugEvidenceLinkModel,
  BugModel,
  RequirementModel,
  SupportTicketModel,
  TaskAttachmentModel,
  TaskModel,
  TestCaseVersionAcceptanceCriterionModel,
  TestCaseVersionModel,
  TestResultEvidenceLinkModel,
  TestResultEvidenceModel,
  TestResultModel,
  TestRunModel,
  TicketBugLinkModel,
  UserModel,
} from '../../../db/models/index.js';
import { assertCanReadBug } from '../../../policies/bugPolicy.js';
import { iso } from '../../../utils/dateUtils.js';
import { formatExternalEvidenceLink } from '../../testManagement/testRunFormatter.js';
import { readableFeatureIdsForActor } from '../../tasks/internal/taskAccess.js';

export type ContextualBugModel = BugModel & {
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

export const bugContextIncludes = [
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

export function formatBug(bug: BugModel): Bug {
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
    escapeCause: bug.escapeCause || null,
    escapeCauseNote: bug.escapeCauseNote || null,
    followUpTestCaseId: bug.followUpTestCaseId || null,
    affectedUserCount: bug.affectedUserCount ?? null,
    releaseId: bug.releaseId || null,
    productReleaseId: bug.productReleaseId || null,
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

export function formatBugEvidenceLink(link: BugEvidenceLinkModel): BugEvidenceLink {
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
            evidenceLinks: (result?.externalEvidenceLinks || []).map(formatExternalEvidenceLink),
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

export async function formatBugsWithContext(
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

export function formatActivity(activity: BugActivityModel): BugActivity {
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

export function activityForTransition(nextStatus: BugStatus): BugActivityAction {
  if (nextStatus === 'in_progress') return 'bug_work_started';
  if (nextStatus === 'resolved') return 'bug_resolved';
  if (nextStatus === 'reopened') return 'bug_reopened';
  if (nextStatus === 'verified') return 'bug_verified';
  return 'bug_updated';
}

/**
 * USER-TICKETS TK-P2 (AC-3.2): the tickets linked to a Bug, without reporter data (name, contact,
 * customer ID), so any reader of the Bug may see why users complained.
 */
export async function ticketSummaryForBug(
  bugId: string,
): Promise<NonNullable<BugWithContext['tickets']>> {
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

/**
 * AUTH-013 for Bugs: a Developer outside the assignee/reporter pair may still read a Bug on a
 * Feature they may read (BUG-SOURCES BI-P3).
 */
export async function assertBugReadable(
  role: WorkspaceRole,
  actorId: string,
  bug: { workspaceId: string; featureTaskId: string; assigneeId: string | null; createdBy: string },
): Promise<void> {
  if (role !== 'dev' || bug.assigneeId === actorId || bug.createdBy === actorId) return;
  const readable = await readableFeatureIdsForActor(bug.workspaceId, actorId);
  assertCanReadBug(role, actorId, bug, readable.includes(bug.featureTaskId));
}
