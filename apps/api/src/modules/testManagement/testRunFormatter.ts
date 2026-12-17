import type { TestResult, TestRun } from '@qlick/contracts';
import type { TestRunModel } from '../../db/models/index.js';
import { iso } from '../../utils/dateUtils.js';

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
