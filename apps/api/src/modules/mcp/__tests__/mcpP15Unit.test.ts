import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  getEffortBaselineMcp,
  getLeaderBlockersMcp,
  getLeaderFeatureMcp,
  getLeaderFlowMcp,
  getLeaderQualityBoardMcp,
  getLeaderTeamReportMcp,
  getLeaderWorkloadMcp,
  getMyCapacityMcp,
  getQaAssuranceRolloutMcp,
  getWorkCalendarMcp,
  getWorkspaceMcp,
  listNotificationsMcp,
  listTaskAttachmentsMcp,
  listWorkspaceActivitiesMcp,
} from '../mcpReadService.js';
import {
  addMyTimeOffMcp,
  markAllNotificationsReadMcp,
  markNotificationReadMcp,
  updateMyCapacityMcp,
} from '../mcpWriteService.js';

const validUuid = '00000000-0000-4000-8000-000000000001';
const secondUuid = '00000000-0000-4000-8000-000000000002';
const actorId = '00000000-0000-4000-8000-000000000003';

describe('MCP P15 Leader Hub, Workspace Operational & Personal input validation (no database)', () => {
  test('P15 Leader and Workspace read tools reject malformed UUIDs, invalid windows, and extra fields before DB', async () => {
    await assert.rejects(
      () => getLeaderFlowMcp(actorId, { workspaceIds: ['bad'] }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => getLeaderQualityBoardMcp(actorId, { timeframe: 'yearly' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(() => getLeaderWorkloadMcp(actorId, { weeks: 12 }), /BAD_REQUEST:/);
    await assert.rejects(
      () => getLeaderBlockersMcp(actorId, { extra: true }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(() => getLeaderFeatureMcp(actorId, { featureId: 'bad' }), /BAD_REQUEST:/);
    await assert.rejects(
      () => getLeaderTeamReportMcp(actorId, { period: 'weekly', date: '2026-13-01' }),
      /BAD_REQUEST:/,
    );

    for (const fn of [
      getEffortBaselineMcp,
      getWorkspaceMcp,
      getQaAssuranceRolloutMcp,
      getWorkCalendarMcp,
    ]) {
      await assert.rejects(() => fn(actorId, { workspaceId: 'bad' }), /BAD_REQUEST:/);
      await assert.rejects(() => fn(actorId, { workspaceId: validUuid, extra: 1 }), /BAD_REQUEST:/);
    }

    await assert.rejects(
      () =>
        listWorkspaceActivitiesMcp(actorId, {
          workspaceId: validUuid,
          startDate: '2026-12-20',
          endDate: '2026-12-01',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listTaskAttachmentsMcp(actorId, { workspaceId: validUuid, taskId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(() => getMyCapacityMcp(actorId, { userId: validUuid }), /BAD_REQUEST:/);
    await assert.rejects(
      () => listNotificationsMcp(actorId, { workspaceId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listNotificationsMcp(actorId, { limit: 0 }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listTaskAttachmentsMcp(actorId, { workspaceId: validUuid, taskId: secondUuid, extra: 1 }),
      /BAD_REQUEST:/,
    );
  });

  test('P15 personal write tools reject userId (K9=a), reason, bad capacity, invalid dates, and AI-021 fields before DB', async () => {
    await assert.rejects(
      () => updateMyCapacityMcp(actorId, { weeklyPoints: 0 }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => updateMyCapacityMcp(actorId, { weeklyPoints: 201 }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => updateMyCapacityMcp(actorId, { weeklyPoints: 15, userId: validUuid }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => updateMyCapacityMcp(actorId, { weeklyPoints: 15, score: 100 }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () => addMyTimeOffMcp(actorId, { startDate: '2026-12-25', endDate: '2026-12-20' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        addMyTimeOffMcp(actorId, {
          startDate: '2026-12-20',
          endDate: '2026-12-22',
          reason: 'Holiday',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        addMyTimeOffMcp(actorId, {
          startDate: '2026-12-20',
          endDate: '2026-12-22',
          userId: validUuid,
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () => markNotificationReadMcp(actorId, { notificationId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => markAllNotificationsReadMcp(actorId, { workspaceId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => markAllNotificationsReadMcp(actorId, { extra: true }),
      /BAD_REQUEST:/,
    );
  });
});
