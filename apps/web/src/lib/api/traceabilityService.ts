import { apiClient } from './apiClient';
import {
  WorkspaceTraceabilitySummary,
  ParentTaskDeliveryTrace,
  WorkspaceDeliveryTraceSummaries,
  RequirementTestCase,
} from '@qlick/contracts';

export const traceabilityService = {
  async listWorkspaceDeliveryTraceSummaries(
    workspaceId: string,
    featureTaskIds: string[],
  ): Promise<WorkspaceDeliveryTraceSummaries> {
    const res = await apiClient<{ summaries: WorkspaceDeliveryTraceSummaries }>(
      `/workspaces/${workspaceId}/delivery-trace-summary`,
      { params: { featureTaskIds: [...new Set(featureTaskIds)].join(',') } },
    );
    return res.summaries;
  },

  async getParentTaskDeliveryTrace(
    workspaceId: string,
    taskId: string,
  ): Promise<ParentTaskDeliveryTrace> {
    return await apiClient<ParentTaskDeliveryTrace>(
      `/workspaces/${workspaceId}/tasks/${taskId}/delivery-trace`,
    );
  },

  async getTraceabilitySummary(workspaceId: string): Promise<WorkspaceTraceabilitySummary> {
    return await apiClient<WorkspaceTraceabilitySummary>(`/workspaces/${workspaceId}/traceability`);
  },

  async listRequirementTestCases(
    workspaceId: string,
    requirementId: string,
  ): Promise<RequirementTestCase[]> {
    const res = await apiClient<{ testCases: RequirementTestCase[] }>(
      `/workspaces/${workspaceId}/requirements/${requirementId}/test-cases`,
    );
    return res.testCases || [];
  },
};
