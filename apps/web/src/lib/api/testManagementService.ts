import type {
  RemindPoResponse,
  CommitTestCaseImportInput,
  AddTestResultEvidenceSupplementInput,
  CreateQaTestCycleInput,
  CreateTestCaseInput,
  CreateTestResultInput,
  CreateTestRunInput,
  ListTestCasesQuery,
  TaskTestExecutionWorkspace,
  TestCase,
  TestCaseScopeValidationResult,
  TestCaseImportAudit,
  TestCaseImportPreviewResponse,
  GoogleSheetImportFile,
  UpdateImportRowRequirementInput,
  UpdateImportRowRequirementResponse,
  TestCaseImportResult,
  TestResultEvidenceLink,
  TestRun,
  TestCaseVersionCoverageSummary,
  TestCaseVersionAcceptanceCriteriaResponse,
  TestCaseVersionAcceptanceCriterionMapping,
  QaTestCycle,
  QaWorkflowSummary,
  DeveloperReadiness,
  UpdateTestCaseInput,
} from '@qlick/contracts';
import { apiClient } from './apiClient';

export const testManagementService = {
  /** REQ-6 / AC-6.1 QA-DESK-SIMPLIFY: notify the PO that the Feature still needs its baseline. */
  async remindPo(workspaceId: string, featureTaskId: string): Promise<RemindPoResponse> {
    return apiClient<RemindPoResponse>(
      `/workspaces/${workspaceId}/features/${featureTaskId}/remind-po`,
      { method: 'POST' },
    );
  },
  async getTaskTestExecutions(
    workspaceId: string,
    taskId: string,
  ): Promise<TaskTestExecutionWorkspace> {
    const response = await apiClient<{ executionWorkspace: TaskTestExecutionWorkspace }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/test-executions`,
    );
    return response.executionWorkspace;
  },

  async getQaWorkflowSummary(workspaceId: string, qaSubtaskId: string): Promise<QaWorkflowSummary> {
    const response = await apiClient<{ summary: QaWorkflowSummary }>(
      `/workspaces/${workspaceId}/tasks/${qaSubtaskId}/qa-workflow-summary`,
    );
    return response.summary;
  },

  /** E2E-SDLC-FLOW P3 (ADR-041): Developer readiness for a QA subtask, computed by the API. */
  async getDeveloperReadiness(
    workspaceId: string,
    qaSubtaskId: string,
  ): Promise<DeveloperReadiness> {
    const response = await apiClient<{ readiness: DeveloperReadiness }>(
      `/workspaces/${workspaceId}/tasks/${qaSubtaskId}/developer-readiness`,
    );
    return response.readiness;
  },

  async listTestCases(workspaceId: string, query?: ListTestCasesQuery): Promise<TestCase[]> {
    const params: Record<string, string> = {};
    if (query?.status) params.status = query.status;
    if (query?.requirementId) params.requirementId = query.requirementId;
    if (query?.search) params.search = query.search;

    const response = await apiClient<{ testCases: TestCase[] }>(
      `/workspaces/${workspaceId}/test-cases`,
      { params },
    );
    return response.testCases;
  },

  async getTestCase(workspaceId: string, testCaseId: string): Promise<TestCase> {
    const response = await apiClient<{ testCase: TestCase }>(
      `/workspaces/${workspaceId}/test-cases/${testCaseId}`,
    );
    return response.testCase;
  },

  async listTestCaseVersionCoverage(
    workspaceId: string,
    testCaseId: string,
  ): Promise<TestCaseVersionCoverageSummary[]> {
    const response = await apiClient<{ versions: TestCaseVersionCoverageSummary[] }>(
      `/workspaces/${workspaceId}/test-cases/${testCaseId}/versions`,
    );
    return response.versions;
  },

  async listTestCaseVersionAcceptanceCriteria(
    workspaceId: string,
    testCaseId: string,
    testCaseVersionId: string,
  ): Promise<TestCaseVersionAcceptanceCriteriaResponse> {
    // The API wraps the payload as `{ acceptanceCriterionMappings }`.
    const response = await apiClient<{
      acceptanceCriterionMappings: TestCaseVersionAcceptanceCriteriaResponse;
    }>(
      `/workspaces/${workspaceId}/test-cases/${testCaseId}/versions/${testCaseVersionId}/acceptance-criteria`,
    );
    return response.acceptanceCriterionMappings;
  },

  async replaceTestCaseVersionAcceptanceCriteria(
    workspaceId: string,
    testCaseId: string,
    testCaseVersionId: string,
    mappings: TestCaseVersionAcceptanceCriterionMapping[],
  ): Promise<TestCaseVersionAcceptanceCriteriaResponse> {
    const response = await apiClient<{
      acceptanceCriterionMappings: TestCaseVersionAcceptanceCriteriaResponse;
    }>(
      `/workspaces/${workspaceId}/test-cases/${testCaseId}/versions/${testCaseVersionId}/acceptance-criteria`,
      { method: 'PUT', body: JSON.stringify({ mappings }) },
    );
    return response.acceptanceCriterionMappings;
  },

  async listQaTestCycles(
    workspaceId: string,
    featureTaskId: string,
    qaSubtaskId?: string,
  ): Promise<QaTestCycle[]> {
    const params: Record<string, string> = { featureTaskId };
    if (qaSubtaskId) params.qaSubtaskId = qaSubtaskId;
    const response = await apiClient<{ testCycles: QaTestCycle[] }>(
      `/workspaces/${workspaceId}/qa-test-cycles`,
      { params },
    );
    return response.testCycles;
  },

  async createQaTestCycle(
    workspaceId: string,
    input: Omit<CreateQaTestCycleInput, 'workspaceId'>,
  ): Promise<QaTestCycle> {
    const response = await apiClient<{ testCycle: QaTestCycle }>(
      `/workspaces/${workspaceId}/qa-test-cycles`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return response.testCycle;
  },

  async validateTestCaseScope(
    workspaceId: string,
    requirementIds: string[],
    qaSubtaskId?: string,
  ): Promise<TestCaseScopeValidationResult> {
    return apiClient<TestCaseScopeValidationResult>(
      `/workspaces/${workspaceId}/test-cases/validate-scope`,
      { method: 'POST', body: JSON.stringify({ requirementIds, qaSubtaskId }) },
    );
  },

  async createTestCase(
    workspaceId: string,
    input: Omit<CreateTestCaseInput, 'workspaceId'>,
  ): Promise<TestCase> {
    const response = await apiClient<{ testCase: TestCase }>(
      `/workspaces/${workspaceId}/test-cases`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return response.testCase;
  },

  async updateTestCase(
    workspaceId: string,
    testCaseId: string,
    input: Omit<UpdateTestCaseInput, 'workspaceId' | 'testCaseId'>,
  ): Promise<TestCase> {
    const response = await apiClient<{ testCase: TestCase }>(
      `/workspaces/${workspaceId}/test-cases/${testCaseId}`,
      { method: 'PATCH', body: JSON.stringify(input) },
    );
    return response.testCase;
  },

  async deleteTestCase(workspaceId: string, testCaseId: string): Promise<void> {
    await apiClient<unknown>(`/workspaces/${workspaceId}/test-cases/${testCaseId}`, {
      method: 'DELETE',
    });
  },

  async createTestRun(
    workspaceId: string,
    testCaseId: string,
    input: Omit<CreateTestRunInput, 'workspaceId' | 'testCaseId'>,
  ): Promise<TestRun> {
    const response = await apiClient<{ testRun: TestRun }>(
      `/workspaces/${workspaceId}/test-cases/${testCaseId}/runs`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return response.testRun;
  },

  async recordTestResult(
    workspaceId: string,
    testCaseId: string,
    testRunId: string,
    input: Pick<
      CreateTestResultInput,
      | 'status'
      | 'actualResult'
      | 'notes'
      | 'evidenceAttachmentIds'
      | 'evidenceLinks'
      | 'stepResults'
      | 'browser'
      | 'device'
    >,
  ): Promise<TestRun> {
    const response = await apiClient<{ testRun: TestRun }>(
      `/workspaces/${workspaceId}/test-cases/${testCaseId}/runs/${testRunId}/results`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return response.testRun;
  },

  async addTestResultEvidenceLink(
    workspaceId: string,
    testCaseId: string,
    testRunId: string,
    input: AddTestResultEvidenceSupplementInput,
  ): Promise<TestResultEvidenceLink> {
    const response = await apiClient<{ evidenceLink: TestResultEvidenceLink }>(
      `/workspaces/${workspaceId}/test-cases/${testCaseId}/runs/${testRunId}/evidence-links`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return response.evidenceLink;
  },

  // Import operations
  async downloadTemplate(workspaceId: string): Promise<string> {
    const res = await fetch(`/v1/workspaces/${workspaceId}/test-cases/template`, {
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Failed to download CSV template');
    return res.text();
  },

  async previewImport(
    workspaceId: string,
    fileName: string,
    fileContent?: string,
    fileBase64?: string,
    sheetName?: string,
    columnMapping?: Record<string, string>,
    qaSubtaskId?: string,
  ): Promise<TestCaseImportPreviewResponse> {
    const response = await apiClient<{ preview: TestCaseImportPreviewResponse }>(
      `/workspaces/${workspaceId}/test-cases/import/preview`,
      {
        method: 'POST',
        body: JSON.stringify({
          fileName,
          fileContent,
          fileBase64,
          sheetName,
          columnMapping,
          qaSubtaskId,
        }),
      },
    );
    return response.preview;
  },

  /** Mengambil satu tab Google Sheets (akses "siapa saja yang memiliki link") sebagai CSV. */
  async fetchGoogleSheetForImport(
    workspaceId: string,
    url: string,
  ): Promise<GoogleSheetImportFile> {
    const response = await apiClient<{ file: GoogleSheetImportFile }>(
      `/workspaces/${workspaceId}/test-cases/import/google-sheet`,
      { method: 'POST', body: JSON.stringify({ url }) },
    );
    return response.file;
  },

  async updateImportRowRequirement(
    workspaceId: string,
    input: UpdateImportRowRequirementInput,
  ): Promise<UpdateImportRowRequirementResponse> {
    return apiClient<UpdateImportRowRequirementResponse>(
      `/workspaces/${workspaceId}/test-cases/import/row-requirement`,
      { method: 'POST', body: JSON.stringify(input) },
    );
  },

  async commitImport(
    workspaceId: string,
    input: Omit<CommitTestCaseImportInput, 'workspaceId'>,
  ): Promise<TestCaseImportResult> {
    const response = await apiClient<{ result: TestCaseImportResult }>(
      `/workspaces/${workspaceId}/test-cases/import/commit`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
    return response.result;
  },

  async listImportAudits(workspaceId: string): Promise<TestCaseImportAudit[]> {
    const response = await apiClient<{ audits: TestCaseImportAudit[] }>(
      `/workspaces/${workspaceId}/test-cases/import/audits`,
    );
    return response.audits;
  },

  async downloadErrorReport(workspaceId: string, importId: string): Promise<string> {
    const res = await fetch(
      `/v1/workspaces/${workspaceId}/test-cases/import/audits/${importId}/errors`,
      {
        credentials: 'include',
      },
    );
    if (!res.ok) throw new Error('Failed to download error report CSV');
    return res.text();
  },
};
