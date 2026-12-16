import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  getDeveloperReadinessMcp,
  getFeatureMcp,
  getLeaderDigestMcp,
  getLeaderPipelineMcp,
  getLeaderQualityMcp,
  getLeaderTimelineMcp,
  getMyWorkReportMcp,
  getQaWorkflowSummaryMcp,
  getRequirementsWithAcMcp,
  getSubtaskMcp,
  getTaskActivityMcp,
  getTestCaseMcp,
  listBlockersMcp,
  listCommentsMcp,
  listSubtasksMcp,
  listTaskRelationsMcp,
  listTestCasesMcp,
  listTestRunsMcp,
} from '../mcpReadService.js';

const validUuid = '00000000-0000-4000-8000-000000000001';
const actorId = '00000000-0000-4000-8000-000000000002';

describe('MCP P7 v2 read-tool input validation (no database)', () => {
  test('work report and task-scoped tools reject malformed UUIDs, unknown fields, and bad ranges before DB', async () => {
    await assert.rejects(
      () => getMyWorkReportMcp(actorId, { from: '2026-12-20', to: '2026-12-10' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => getMyWorkReportMcp(actorId, { from: '2026-01-01', to: '2026-06-01' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => getFeatureMcp(actorId, { workspaceId: 'bad', featureId: validUuid }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listSubtasksMcp(actorId, { workspaceId: validUuid, featureId: validUuid, limit: 500 }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => getSubtaskMcp(actorId, { workspaceId: validUuid, subtaskId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => getTaskActivityMcp(actorId, { workspaceId: validUuid, taskId: validUuid, extra: true }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listTaskRelationsMcp(actorId, { workspaceId: validUuid, taskId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => getRequirementsWithAcMcp(actorId, { workspaceId: 'bad', taskId: validUuid }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listCommentsMcp(actorId, { workspaceId: validUuid, taskId: validUuid, page: 0 }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listBlockersMcp(actorId, { workspaceId: validUuid, taskId: 'bad' }),
      /BAD_REQUEST:/,
    );
  });

  test('Developer, QA, and Leader tools reject malformed inputs before DB', async () => {
    await assert.rejects(
      () => getDeveloperReadinessMcp(actorId, { workspaceId: validUuid, taskId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => getQaWorkflowSummaryMcp(actorId, { workspaceId: 'bad', taskId: validUuid }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listTestCasesMcp(actorId, { workspaceId: validUuid, status: 'unknown' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => getTestCaseMcp(actorId, { workspaceId: validUuid, testCaseId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listTestRunsMcp(actorId, { workspaceId: 'bad', testCaseId: validUuid }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(() => getLeaderPipelineMcp(actorId, { week: 'invalid' }), /BAD_REQUEST:/);
    await assert.rejects(
      () => getLeaderTimelineMcp(actorId, { startDate: '2026-12-20', endDate: '2026-12-10' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => getLeaderQualityMcp(actorId, { timeframe: 'decade' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(() => getLeaderDigestMcp(actorId, { type: 'daily' }), /BAD_REQUEST:/);
  });
});
