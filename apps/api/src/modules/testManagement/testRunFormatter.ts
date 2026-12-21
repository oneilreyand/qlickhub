import type {
  TestResult,
  TestResultEvidenceLink,
  TestResultEvidenceManifest,
  TestResultEvidenceManifestItem,
  TestRun,
} from '@qlick/contracts';
import type {
  TestResultEvidenceLinkModel,
  TestResultEvidenceManifestModel,
  TestRunModel,
} from '../../db/models/index.js';
import { iso } from '../../utils/dateUtils.js';

/**
 * Formats a persisted `TestResultEvidenceLinkModel` row into the shared contract shape.
 * Shared across `testManagementService` and `bugService` to avoid duplicate mappers.
 */
export function formatExternalEvidenceLink(
  link: TestResultEvidenceLinkModel,
): TestResultEvidenceLink {
  return {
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
  };
}

/**
 * Formats a persisted `TestRunModel` row into the shared `TestRun` contract shape.
 * Kept in its own leaf module so both `testManagementService` and `bugService` reuse it
 * without introducing a circular import.
 */
export function formatTestRun(run: TestRunModel, result: TestResult | null = null): TestRun {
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
    result,
    createdAt: iso(run.createdAt),
  };
}

/**
 * Formats a persisted `TestResultEvidenceManifestModel` row into the shared contract shape.
 * Shared across `testManagementService` and `bugs` to avoid duplicate mappers.
 */
export function formatEvidenceManifest(
  manifest: TestResultEvidenceManifestModel,
): TestResultEvidenceManifest {
  return {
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
    evidenceSnapshot: manifest.evidenceSnapshot as TestResultEvidenceManifestItem[],
    sealedBy: manifest.sealedBy,
    sealedAt: iso(manifest.sealedAt),
  };
}
