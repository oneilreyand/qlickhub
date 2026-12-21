import type {
  CorrectFeaturePrdQaMilestoneInput,
  FeaturePrdQaMilestoneResponse,
} from '@qlick/contracts';
import { apiClient } from './apiClient';

export const prdQaService = {
  async getMilestone(
    workspaceId: string,
    featureTaskId: string,
  ): Promise<FeaturePrdQaMilestoneResponse> {
    return apiClient<FeaturePrdQaMilestoneResponse>(
      `/workspaces/${workspaceId}/features/${featureTaskId}/prd-qa`,
    );
  },

  async markReceived(
    workspaceId: string,
    featureTaskId: string,
  ): Promise<FeaturePrdQaMilestoneResponse> {
    return apiClient<FeaturePrdQaMilestoneResponse>(
      `/workspaces/${workspaceId}/features/${featureTaskId}/prd-qa/received`,
      { method: 'POST' },
    );
  },

  async markReviewed(
    workspaceId: string,
    featureTaskId: string,
  ): Promise<FeaturePrdQaMilestoneResponse> {
    return apiClient<FeaturePrdQaMilestoneResponse>(
      `/workspaces/${workspaceId}/features/${featureTaskId}/prd-qa/reviewed`,
      { method: 'POST' },
    );
  },

  async correctMilestone(
    workspaceId: string,
    featureTaskId: string,
    input: CorrectFeaturePrdQaMilestoneInput,
  ): Promise<FeaturePrdQaMilestoneResponse> {
    return apiClient<FeaturePrdQaMilestoneResponse>(
      `/workspaces/${workspaceId}/features/${featureTaskId}/prd-qa/correction`,
      { method: 'PUT', body: JSON.stringify(input) },
    );
  },
};
