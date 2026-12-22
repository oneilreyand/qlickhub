import type {
  AddReleaseFeatureInput,
  CreateReleaseInput,
  ListReleasesQuery,
  ListReleasesResponse,
  RecordReleaseQaDecisionInput,
  RecordReleaseReleasedInput,
  ReleaseDetailResponse,
  UpdateReleaseInput,
} from '@qlick/contracts';
import { apiClient } from './apiClient';

export interface EligibleReleaseFeatureOption {
  id: string;
  title: string;
  decidedAt: string;
}

export const releaseService = {
  async listReleases(
    workspaceId: string,
    query: ListReleasesQuery = {},
  ): Promise<ListReleasesResponse> {
    const params = new URLSearchParams();
    if (query.status) params.set('status', query.status);
    if (query.environment) params.set('environment', query.environment);
    const qs = params.toString();
    return apiClient<ListReleasesResponse>(
      `/workspaces/${workspaceId}/releases${qs ? `?${qs}` : ''}`,
    );
  },

  async listEligibleFeatures(
    workspaceId: string,
  ): Promise<{ features: EligibleReleaseFeatureOption[] }> {
    return apiClient<{ features: EligibleReleaseFeatureOption[] }>(
      `/workspaces/${workspaceId}/releases/eligible-features`,
    );
  },

  async getRelease(workspaceId: string, releaseId: string): Promise<ReleaseDetailResponse> {
    return apiClient<ReleaseDetailResponse>(`/workspaces/${workspaceId}/releases/${releaseId}`);
  },

  async createRelease(
    workspaceId: string,
    input: CreateReleaseInput,
  ): Promise<ReleaseDetailResponse> {
    return apiClient<ReleaseDetailResponse>(`/workspaces/${workspaceId}/releases`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async updateRelease(
    workspaceId: string,
    releaseId: string,
    input: UpdateReleaseInput,
  ): Promise<ReleaseDetailResponse> {
    return apiClient<ReleaseDetailResponse>(`/workspaces/${workspaceId}/releases/${releaseId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  async addFeature(
    workspaceId: string,
    releaseId: string,
    input: AddReleaseFeatureInput,
  ): Promise<ReleaseDetailResponse> {
    return apiClient<ReleaseDetailResponse>(
      `/workspaces/${workspaceId}/releases/${releaseId}/features`,
      { method: 'POST', body: JSON.stringify(input) },
    );
  },

  async removeFeature(
    workspaceId: string,
    releaseId: string,
    featureTaskId: string,
  ): Promise<ReleaseDetailResponse> {
    return apiClient<ReleaseDetailResponse>(
      `/workspaces/${workspaceId}/releases/${releaseId}/features/${featureTaskId}`,
      { method: 'DELETE' },
    );
  },

  async recordQaDecision(
    workspaceId: string,
    releaseId: string,
    input: RecordReleaseQaDecisionInput,
  ): Promise<ReleaseDetailResponse> {
    return apiClient<ReleaseDetailResponse>(
      `/workspaces/${workspaceId}/releases/${releaseId}/qa-decision`,
      { method: 'POST', body: JSON.stringify(input) },
    );
  },

  async recordPoApproval(workspaceId: string, releaseId: string): Promise<ReleaseDetailResponse> {
    return apiClient<ReleaseDetailResponse>(
      `/workspaces/${workspaceId}/releases/${releaseId}/po-approval`,
      { method: 'POST' },
    );
  },

  async markReleased(
    workspaceId: string,
    releaseId: string,
    input: RecordReleaseReleasedInput = {},
  ): Promise<ReleaseDetailResponse> {
    return apiClient<ReleaseDetailResponse>(
      `/workspaces/${workspaceId}/releases/${releaseId}/released`,
      { method: 'POST', body: JSON.stringify(input) },
    );
  },
};
