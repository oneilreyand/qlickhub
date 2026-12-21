import {
  QaTestCycle,
  TestCase,
  TestCaseActivity,
  TestResult,
  TestResultEvidenceLink,
  TestResultEvidenceManifestItem,
  TestResultEvidenceManifestKind,
  TestRun,
  UpdateTestCaseInput,
} from '@qlick/contracts';
import type { Transaction } from 'sequelize';

import {
  QaTestCycleModel,
  TaskAttachmentModel,
  TaskModel,
  TestCaseActivityModel,
  TestCaseModel,
  TestCaseRequirementModel,
  TestResultEvidenceLinkModel,
  TestResultEvidenceManifestModel,
  TestResultEvidenceModel,
  TestResultModel,
  TestRunModel,
} from '../../../db/models/index.js';
import { iso } from '../../../utils/dateUtils.js';
import {
  formatEvidenceManifest,
  formatExternalEvidenceLink,
  formatTestRun,
} from '../testRunFormatter.js';

export type TestCaseWithLinks = TestCaseModel & { requirementLinks?: TestCaseRequirementModel[] };
export type EvidenceLinkWithAttachment = TestResultEvidenceModel & {
  attachment?: TaskAttachmentModel;
};
export type TestResultWithEvidence = TestResultModel & {
  evidenceLinks?: EvidenceLinkWithAttachment[];
  externalEvidenceLinks?: TestResultEvidenceLinkModel[];
  evidenceManifests?: TestResultEvidenceManifestModel[];
};
export type TestRunWithResult = TestRunModel & { result?: TestResultWithEvidence | null };

export interface QaScopeValidationResult {
  valid: boolean;
  errors: string[];
  missingRequirementIds: string[];
  featureTaskId: string | null;
  qaSubtask: TaskModel | null;
}

export const testCaseIncludes = [{ model: TestCaseRequirementModel, as: 'requirementLinks' }];

export const testRunIncludes = [
  {
    model: TestResultModel,
    as: 'result',
    include: [
      {
        model: TestResultEvidenceModel,
        as: 'evidenceLinks',
        include: [{ model: TaskAttachmentModel, as: 'attachment' }],
      },
      {
        model: TestResultEvidenceLinkModel,
        as: 'externalEvidenceLinks',
        where: { deduplicatedAt: null },
        required: false,
      },
      {
        model: TestResultEvidenceManifestModel,
        as: 'evidenceManifests',
        required: false,
      },
    ],
  },
];

export function snapshotTestCase(
  testCase: TestCaseModel,
  requirementIds: string[],
): Record<string, unknown> {
  return {
    externalReference: testCase.externalReference || null,
    title: testCase.title,
    description: testCase.description || null,
    testType: testCase.testType,
    priority: testCase.priority,
    preconditions: testCase.preconditions || null,
    steps: testCase.steps || [],
    expectedResult: testCase.expectedResult || null,
    testData: testCase.testData || null,
    scenarioKind: testCase.scenarioKind,
    criticalRisk: Boolean(testCase.criticalRisk),
    source: testCase.source,
    requirementIds,
  };
}

export function hasDefinitionChanges(input: UpdateTestCaseInput): boolean {
  return [
    input.externalReference,
    input.title,
    input.description,
    input.testType,
    input.priority,
    input.preconditions,
    input.steps,
    input.expectedResult,
    input.testData,
    input.scenarioKind,
    input.criticalRisk,
    input.requirementIds,
  ].some((value) => value !== undefined);
}

export function formatTestCase(testCase: TestCaseWithLinks): TestCase {
  return {
    id: testCase.id,
    workspaceId: testCase.workspaceId,
    externalReference: testCase.externalReference || null,
    title: testCase.title,
    description: testCase.description || null,
    testType: testCase.testType,
    priority: testCase.priority,
    status: testCase.status,
    preconditions: testCase.preconditions || null,
    steps: testCase.steps || [],
    expectedResult: testCase.expectedResult || null,
    testData: testCase.testData || null,
    scenarioKind: testCase.scenarioKind,
    criticalRisk: Boolean(testCase.criticalRisk),
    source: testCase.source,
    requirementIds: (testCase.requirementLinks || []).map((link) => link.requirementId),
    createdBy: testCase.createdBy,
    createdAt: iso(testCase.createdAt),
    updatedAt: iso(testCase.updatedAt),
  };
}

export function formatEvidenceLink(link: TestResultEvidenceLinkModel): TestResultEvidenceLink {
  return formatExternalEvidenceLink(link);
}

export function attachmentEvidenceMediaKind(
  attachment: TaskAttachmentModel,
): 'image' | 'video' | 'document' {
  const mimeType = attachment.mimeType.toLowerCase();
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  return 'document';
}

export function attachmentEvidencePreviewStatus(
  attachment: TaskAttachmentModel,
): 'ready' | 'unsupported' {
  const mediaKind = attachmentEvidenceMediaKind(attachment);
  return mediaKind === 'image' || mediaKind === 'video' ? 'ready' : 'unsupported';
}

export function buildEvidenceManifestSnapshot(
  attachments: TaskAttachmentModel[],
  externalLinks: TestResultEvidenceLinkModel[],
): TestResultEvidenceManifestItem[] {
  const attachmentItems: TestResultEvidenceManifestItem[] = attachments.map((attachment) => ({
    evidenceType: 'attachment',
    evidenceId: attachment.id,
    mediaKind: attachmentEvidenceMediaKind(attachment),
    previewStatus: attachmentEvidencePreviewStatus(attachment),
    provider:
      attachment.storageProvider === 'google_drive'
        ? 'authenticated_google_drive_attachment'
        : 'authenticated_attachment',
    fileName: attachment.fileName,
    url: null,
    normalizedUrl: null,
    taskId: attachment.taskId,
  }));
  const externalItems: TestResultEvidenceManifestItem[] = externalLinks.map((link) => ({
    evidenceType: 'external_link',
    evidenceId: link.id,
    mediaKind: link.mediaKind,
    previewStatus: link.previewStatus,
    provider: link.provider,
    fileName: null,
    url: link.url,
    normalizedUrl: link.normalizedUrl,
    taskId: null,
  }));
  return [...attachmentItems, ...externalItems];
}

export async function sealEvidenceManifest({
  workspaceId,
  testResultId,
  sequence,
  kind,
  reason,
  evidenceSnapshot,
  actorId,
  transaction,
}: {
  workspaceId: string;
  testResultId: string;
  sequence: number;
  kind: TestResultEvidenceManifestKind;
  reason?: string | null;
  evidenceSnapshot: TestResultEvidenceManifestItem[];
  actorId: string;
  transaction: Transaction;
}): Promise<TestResultEvidenceManifestModel> {
  return TestResultEvidenceManifestModel.create(
    {
      workspaceId,
      testResultId,
      sequence,
      kind,
      reason: kind === 'supplement' ? reason?.trim() || null : null,
      itemCount: evidenceSnapshot.length,
      imageCount: evidenceSnapshot.filter((item) => item.mediaKind === 'image').length,
      videoCount: evidenceSnapshot.filter((item) => item.mediaKind === 'video').length,
      readyCount: evidenceSnapshot.filter((item) => item.previewStatus === 'ready').length,
      evidenceSnapshot,
      sealedBy: actorId,
    },
    { transaction },
  );
}

export function formatResult(result: TestResultWithEvidence): TestResult {
  return {
    id: result.id,
    workspaceId: result.workspaceId,
    testRunId: result.testRunId,
    status: result.status,
    executorId: result.executorId,
    actualResult: result.actualResult || null,
    notes: result.notes || null,
    stepResults: result.stepResults ?? null,
    browser: result.browser || null,
    device: result.device || null,
    executedAt: iso(result.executedAt),
    evidence: (result.evidenceLinks || []).map((link) => ({
      attachmentId: link.attachmentId,
      taskId: link.attachment?.taskId || '00000000-0000-0000-0000-000000000000',
      fileName: link.attachment?.fileName || 'Evidence',
      mimeType: link.attachment?.mimeType || 'application/octet-stream',
      linkedBy: link.linkedBy,
      linkedAt: iso(link.linkedAt),
    })),

    evidenceLinks: (result.externalEvidenceLinks || []).map(formatEvidenceLink),
    evidenceManifests: (result.evidenceManifests || [])
      .slice()
      .sort((left, right) => left.sequence - right.sequence)
      .map(formatEvidenceManifest),
    createdAt: iso(result.createdAt),
  };
}

export function formatRun(run: TestRunWithResult): TestRun {
  return formatTestRun(run, run.result ? formatResult(run.result) : null);
}

export function formatQaTestCycle(cycle: QaTestCycleModel): QaTestCycle {
  return {
    id: cycle.id,
    workspaceId: cycle.workspaceId,
    featureTaskId: cycle.featureTaskId,
    qaSubtaskId: cycle.qaSubtaskId,
    readinessBaselineId: cycle.readinessBaselineId,
    candidateFingerprint: cycle.candidateFingerprint,
    build: cycle.build,
    environment: cycle.environment,
    status: cycle.status,
    ownerQaId: cycle.ownerQaId,
    createdAt: iso(cycle.createdAt),
    updatedAt: iso(cycle.updatedAt),
  };
}

export function formatActivity(activity: TestCaseActivityModel): TestCaseActivity {
  return {
    id: activity.id,
    workspaceId: activity.workspaceId,
    testCaseId: activity.testCaseId,
    testRunId: activity.testRunId || null,
    testResultId: activity.testResultId || null,
    testCaseVersionId: activity.testCaseVersionId || null,
    actorId: activity.actorId,
    action: activity.action,
    metadata: activity.metadata || null,
    createdAt: iso(activity.createdAt),
  };
}
