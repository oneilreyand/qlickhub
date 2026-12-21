import type {
  AddTestResultEvidenceSupplementInput,
  CreateQaTestCycleInput,
  CreateTestCaseInput,
  CreateTestResultInput,
  CreateTestRunInput,
  ListQaTestCyclesQuery,
  ListTestCasesQuery,
  QaTestCycle,
  QaWorkflowSummary,
  RemindPoResponse,
  ReplaceTestCaseVersionAcceptanceCriteriaInput,
  TaskTestExecutionWorkspace,
  TestCase,
  TestCaseActivity,
  TestCaseScopeValidationResult,
  TestCaseVersionAcceptanceCriteriaResponse,
  TestCaseVersionCoverageSummary,
  TestResultEvidenceLink,
  TestRun,
  UpdateTestCaseInput,
  ValidateTestCaseScopeInput,
} from '@qlick/contracts';

import {
  snapshotTestCase,
  type QaScopeValidationResult,
} from './internal/testManagementFormatters.js';
import {
  createQaTestCycle,
  getQaWorkflowSummary,
  listQaTestCycles,
  remindPo,
} from './internal/testCycleService.js';
import {
  createTestCase,
  deleteTestCase,
  getTaskTestExecutions,
  getTestCase,
  listTestCaseVersionAcceptanceCriteria,
  listTestCaseVersionCoverage,
  listTestCases,
  replaceTestCaseVersionAcceptanceCriteria,
  updateTestCase,
  validateTestCaseScope,
} from './internal/testCaseService.js';
import {
  addTestResultEvidenceLink,
  createTestRun,
  listTestCaseActivity,
  listTestRuns,
  recordTestResult,
} from './internal/testExecutionService.js';

export { snapshotTestCase, type QaScopeValidationResult };

class TestManagementService {
  listQaTestCycles(
    workspaceId: string,
    actorId: string,
    query: ListQaTestCyclesQuery,
  ): Promise<QaTestCycle[]> {
    return listQaTestCycles(workspaceId, actorId, query);
  }

  getQaWorkflowSummary(
    workspaceId: string,
    qaSubtaskId: string,
    actorId: string,
  ): Promise<QaWorkflowSummary> {
    return getQaWorkflowSummary(workspaceId, qaSubtaskId, actorId);
  }

  createQaTestCycle(actorId: string, input: CreateQaTestCycleInput): Promise<QaTestCycle> {
    return createQaTestCycle(actorId, input);
  }

  listTestCaseVersionCoverage(
    workspaceId: string,
    testCaseId: string,
    actorId: string,
  ): Promise<TestCaseVersionCoverageSummary[]> {
    return listTestCaseVersionCoverage(workspaceId, testCaseId, actorId);
  }

  replaceTestCaseVersionAcceptanceCriteria(
    actorId: string,
    input: ReplaceTestCaseVersionAcceptanceCriteriaInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<TestCaseVersionAcceptanceCriteriaResponse> {
    return replaceTestCaseVersionAcceptanceCriteria(actorId, input, options);
  }

  listTestCaseVersionAcceptanceCriteria(
    workspaceId: string,
    testCaseId: string,
    testCaseVersionId: string,
    actorId: string,
  ): Promise<TestCaseVersionAcceptanceCriteriaResponse> {
    return listTestCaseVersionAcceptanceCriteria(workspaceId, testCaseId, testCaseVersionId, actorId);
  }

  getTaskTestExecutions(
    workspaceId: string,
    taskId: string,
    actorId: string,
  ): Promise<TaskTestExecutionWorkspace> {
    return getTaskTestExecutions(workspaceId, taskId, actorId);
  }

  listTestCases(
    workspaceId: string,
    actorId: string,
    query?: ListTestCasesQuery,
  ): Promise<TestCase[]> {
    return listTestCases(workspaceId, actorId, query);
  }

  getTestCase(workspaceId: string, testCaseId: string, actorId: string): Promise<TestCase> {
    return getTestCase(workspaceId, testCaseId, actorId);
  }

  createTestCase(
    actorId: string,
    input: CreateTestCaseInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<TestCase> {
    return createTestCase(actorId, input, options);
  }

  updateTestCase(
    actorId: string,
    input: UpdateTestCaseInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<TestCase> {
    return updateTestCase(actorId, input, options);
  }

  createTestRun(
    actorId: string,
    input: CreateTestRunInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<TestRun> {
    return createTestRun(actorId, input, options);
  }

  recordTestResult(
    actorId: string,
    input: CreateTestResultInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<TestRun> {
    return recordTestResult(actorId, input, options);
  }

  addTestResultEvidenceLink(
    actorId: string,
    workspaceId: string,
    testCaseId: string,
    testRunId: string,
    input: AddTestResultEvidenceSupplementInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<TestResultEvidenceLink> {
    return addTestResultEvidenceLink(actorId, workspaceId, testCaseId, testRunId, input, options);
  }

  listTestRuns(workspaceId: string, testCaseId: string, actorId: string): Promise<TestRun[]> {
    return listTestRuns(workspaceId, testCaseId, actorId);
  }

  listTestCaseActivity(
    workspaceId: string,
    testCaseId: string,
    actorId: string,
  ): Promise<TestCaseActivity[]> {
    return listTestCaseActivity(workspaceId, testCaseId, actorId);
  }

  validateTestCaseScope(
    workspaceId: string,
    actorId: string,
    input: ValidateTestCaseScopeInput,
  ): Promise<TestCaseScopeValidationResult> {
    return validateTestCaseScope(workspaceId, actorId, input);
  }

  deleteTestCase(workspaceId: string, testCaseId: string, actorId: string): Promise<void> {
    return deleteTestCase(workspaceId, testCaseId, actorId);
  }

  remindPo(
    workspaceId: string,
    featureTaskId: string,
    actorId: string,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<RemindPoResponse> {
    return remindPo(workspaceId, featureTaskId, actorId, options);
  }
}

export const testManagementService = new TestManagementService();
