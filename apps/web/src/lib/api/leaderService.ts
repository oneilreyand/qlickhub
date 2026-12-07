import {
  LeaderWorkspacesResponseSchema,
  LeaderWorkloadSchema,
  LeaderBlockerBoardSchema,
  LeaderFeatureDetailSchema,
  LeaderQualityBoardSchema,
  LeaderTeamReportSchema,
  type LeaderWorkspacesResponse,
  type LeaderTeamReport,
  type LeaderTeamReportPeriod,
  type LeaderWorkload,
  type LeaderBlockerBoard,
  type LeaderFeatureDetail,
  type LeaderQualityBoard,
  type LeaderPipelineSummary,
  type LeaderPipelineWeek,
  type LeaderFlowMetrics,
  type LeaderMetricsTimeframe,
  type TaskBlockerPingResult,
} from '@qlick/contracts';
import { apiClient } from './apiClient';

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

  /** LEADER-PIPELINE-HUB P9: open blockers, 30-day resolution and category pattern. */
  async getBlockerBoard(workspaceIds?: string[]): Promise<LeaderBlockerBoard> {
    const params: Record<string, string> = {};
    if (workspaceIds?.length) params.workspaceIds = workspaceIds.join(',');
    const res = await apiClient<{ data: LeaderBlockerBoard }>('/leader/blockers', { params });
    return LeaderBlockerBoardSchema.parse(res.data);
  },

  /** LEADER-PIPELINE-HUB P10: team and per-Feature quality (AC-10.1, AC-10.2). */
  async getQualityBoard(
    workspaceIds: string[] | undefined,
    timeframe: LeaderMetricsTimeframe,
  ): Promise<LeaderQualityBoard> {
    const params: Record<string, string> = { timeframe };
    if (workspaceIds?.length) params.workspaceIds = workspaceIds.join(',');
    const res = await apiClient<{ data: LeaderQualityBoard }>('/leader/quality-board', { params });
    return LeaderQualityBoardSchema.parse(res.data);
  },

  /** LEADER-PIPELINE-HUB P12: one Feature in a led Workspace (AC-12.1). */
  async getFeatureDetail(featureId: string): Promise<LeaderFeatureDetail> {
    const res = await apiClient<{ data: LeaderFeatureDetail }>(
      `/leader/features/${encodeURIComponent(featureId)}`,
    );
    return LeaderFeatureDetailSchema.parse(res.data);
  },

  /** LEADER-PIPELINE-HUB P8: weekly load per member (AC-8.1, AC-8.2). */
  async getWorkload(workspaceIds: string[] | undefined, weeks: 4 | 8 = 4): Promise<LeaderWorkload> {
    const params: Record<string, string> = {};
    if (workspaceIds?.length) params.workspaceIds = workspaceIds.join(',');
    if (weeks !== 4) params.weeks = String(weeks);
    const res = await apiClient<{ data: LeaderWorkload }>('/leader/workload', { params });
    return LeaderWorkloadSchema.parse(res.data);
  },

  /** LEADER-PIPELINE-HUB P11: weekly/monthly team report (AC-11.1). `date` is any day inside it. */
  async getTeamReport(
    workspaceIds: string[] | undefined,
    period: LeaderTeamReportPeriod,
    date?: string,
  ): Promise<LeaderTeamReport> {
    const params: Record<string, string> = { period };
    if (workspaceIds?.length) params.workspaceIds = workspaceIds.join(',');
    if (date) params.date = date;
    const res = await apiClient<{ data: LeaderTeamReport }>('/leader/team-report', { params });
    return LeaderTeamReportSchema.parse(res.data);
  },
};
