import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  getPlannerFeatureSpec,
  listPlannerFeatureFolders,
  previewGroomedFeature,
} from '../mcpGroomingService.js';

const actorId = '00000000-0000-4000-8000-000000000001';
const validUuid = '00000000-0000-4000-8000-000000000002';

describe('MCP P2 grooming tool input validation (no database)', () => {
  test('listPlannerFeatureFolders rejects non-UUID workspaceId with structured BAD_REQUEST', async () => {
    await assert.rejects(() => listPlannerFeatureFolders(actorId, { workspaceId: 'invalid-ws' }), {
      message: /^BAD_REQUEST: workspaceId:/,
    });
  });

  test('getPlannerFeatureSpec rejects invalid workspaceId or specId with structured BAD_REQUEST', async () => {
    await assert.rejects(
      () => getPlannerFeatureSpec(actorId, { workspaceId: validUuid, specId: 'bad-spec' }),
      { message: /^BAD_REQUEST: specId:/ },
    );
  });

  test('previewGroomedFeature rejects invalid folderId, unknown priority, or malformed assigneeId before touching DB', async () => {
    await assert.rejects(
      () => previewGroomedFeature(actorId, { workspaceId: validUuid, folderId: 'bad-folder' }),
      { message: /^BAD_REQUEST: folderId:/ },
    );
    await assert.rejects(
      () =>
        previewGroomedFeature(actorId, {
          workspaceId: validUuid,
          plan: { priority: 'critical' },
        }),
      { message: /^BAD_REQUEST: plan\.priority:/ },
    );
    await assert.rejects(
      () =>
        previewGroomedFeature(actorId, {
          workspaceId: validUuid,
          tasks: {
            subtasks: [{ key: 'S1', assigneeId: 'not-a-uuid' }],
          },
        }),
      { message: /^BAD_REQUEST: tasks\.subtasks\.0\.assigneeId:/ },
    );
  });
});
