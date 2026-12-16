import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { checkAssignmentConflict, findAvailableAssignees } from '../mcpGroomingService.js';

const validUuid = '00000000-0000-4000-8000-000000000001';
const actorId = '00000000-0000-4000-8000-000000000002';

describe('MCP P6 assignment-helper input validation (no database)', () => {
  test('findAvailableAssignees rejects invalid workspaceId, unknown deliveryArea, half-date pairs, and inverted dates before touching DB', async () => {
    await assert.rejects(
      () => findAvailableAssignees(actorId, { workspaceId: 'bad-id', deliveryArea: 'backend' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => findAvailableAssignees(actorId, { workspaceId: validUuid, deliveryArea: 'design' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        findAvailableAssignees(actorId, {
          workspaceId: validUuid,
          deliveryArea: 'backend',
          startDate: '2026-12-10',
        }),
      /BAD_REQUEST:.*dueDate/,
    );
    await assert.rejects(
      () =>
        findAvailableAssignees(actorId, {
          workspaceId: validUuid,
          deliveryArea: 'backend',
          startDate: '2026-12-15',
          dueDate: '2026-12-10',
        }),
      /BAD_REQUEST:/,
    );
  });

  test('checkAssignmentConflict rejects malformed UUIDs or inverted schedules before touching DB', async () => {
    await assert.rejects(
      () =>
        checkAssignmentConflict(actorId, {
          workspaceId: validUuid,
          assigneeId: 'not-a-uuid',
          startDate: '2026-12-10',
          dueDate: '2026-12-12',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        checkAssignmentConflict(actorId, {
          workspaceId: validUuid,
          assigneeId: actorId,
          startDate: '2026-12-20',
          dueDate: '2026-12-12',
          excludeSubtaskId: 'bad-subtask-id',
        }),
      /BAD_REQUEST:/,
    );
  });
});
