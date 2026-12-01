import {
  LeaderWorkspacesResponseSchema,
  LeaderTimelineResponseSchema,
  LeaderQualityMetricsResponseSchema,
  LeaderReportDigestResponseSchema,
  type LeaderWorkspacesResponse,
  type LeaderTimelineResponse,
  type LeaderQualityMetricsResponse,
  type LeaderReportDigestResponse,
  type LeaderTimelineQuery,
  type LeaderPipelineSummary,
  type LeaderPipelineWeek,
  type LeaderFlowMetrics,
  type LeaderMetricsTimeframe,
  type TaskBlockerPingResult,
} from '@qlick/contracts';
import { apiClient } from './apiClient';

export interface LeaderQualityQuery {
  workspaceIds?: string[];
  /** P6: window for the bugs counted; the backend defaults to 30 days. */
  timeframe?: LeaderMetricsTimeframe;
  startDate?: string;
  endDate?: string;
  assigneeId?: string;
}

export interface LeaderDigestQuery {
  workspaceIds?: string[];
  period?: 'weekly' | 'monthly';
  startDate?: string;
  endDate?: string;
}

export const leaderService = {
  /** LEADER-PIPELINE-HUB P1/P3/P4: pipeline, health, open blockers and team load. */
  async getPipeline(
    workspaceIds?: string[],
    week: LeaderPipelineWeek = 'current',
  ): Promise<LeaderPipelineSummary> {
    const params: Record<string, string> = {};
    if (workspaceIds?.length) params.workspaceIds = workspaceIds.join(',');
    if (week !== 'current') params.week = week;
    const res = await apiClient<{ data: LeaderPipelineSummary }>('/leader/pipeline', { params });
    return res.data;
  },

  /** P6: lead/cycle time, stage time, throughput and on-time rate. */
  async getFlow(
    workspaceIds: string[] | undefined,
    timeframe: LeaderMetricsTimeframe,
  ): Promise<LeaderFlowMetrics> {
    const params: Record<string, string> = { timeframe };
    if (workspaceIds?.length) params.workspaceIds = workspaceIds.join(',');
    const res = await apiClient<{ data: LeaderFlowMetrics }>('/leader/flow', { params });
    return res.data;
  },

  async pingBlockerPic(
    workspaceId: string,
    taskId: string,
    blockerId: string,
  ): Promise<TaskBlockerPingResult> {
    const res = await apiClient<{ data: TaskBlockerPingResult }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/blockers/${blockerId}/ping`,
      { method: 'POST' },
    );
    return res.data;
  },

  async getWorkspaces(): Promise<LeaderWorkspacesResponse> {
    const response = await apiClient<unknown>('/leader/workspaces', {
      method: 'GET',
    });
    return LeaderWorkspacesResponseSchema.parse(response);
  },

  async getTimeline(query: LeaderTimelineQuery = {}): Promise<LeaderTimelineResponse> {
    const params: Record<string, string> = {};
    if (query.workspaceIds) {
      params.workspaceIds = Array.isArray(query.workspaceIds)
        ? query.workspaceIds.join(',')
        : query.workspaceIds;
    }
    if (query.startDate) params.startDate = query.startDate;
    if (query.endDate) params.endDate = query.endDate;
    if (query.specialty && query.specialty !== 'all') params.specialty = query.specialty;
    if (query.assigneeId) params.assigneeId = query.assigneeId;

    const response = await apiClient<unknown>('/leader/timeline', {
      method: 'GET',
      params,
    });
    return LeaderTimelineResponseSchema.parse(response);
  },

  async getQuality(query: LeaderQualityQuery = {}): Promise<LeaderQualityMetricsResponse> {
    const params: Record<string, string> = {};
    if (query.workspaceIds) {
      params.workspaceIds = Array.isArray(query.workspaceIds)
        ? query.workspaceIds.join(',')
        : query.workspaceIds;
    }
    if (query.startDate) params.startDate = query.startDate;
    if (query.endDate) params.endDate = query.endDate;
    if (query.assigneeId) params.assigneeId = query.assigneeId;
    if (query.timeframe) params.timeframe = query.timeframe;

    const response = await apiClient<unknown>('/leader/quality', {
      method: 'GET',
      params,
    });
    return LeaderQualityMetricsResponseSchema.parse(response);
  },

  async getDigest(query: LeaderDigestQuery = {}): Promise<LeaderReportDigestResponse> {
    const params: Record<string, string> = {};
    if (query.workspaceIds) {
      params.workspaceIds = Array.isArray(query.workspaceIds)
        ? query.workspaceIds.join(',')
        : query.workspaceIds;
    }
    if (query.period) params.period = query.period;
    if (query.startDate) params.startDate = query.startDate;
    if (query.endDate) params.endDate = query.endDate;

    const response = await apiClient<unknown>('/leader/digest', {
      method: 'GET',
      params,
    });
    return LeaderReportDigestResponseSchema.parse(response);
  },
};
