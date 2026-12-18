import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  getAcceptanceChecksMcp,
  getFeatureHandoffsMcp,
  getFeatureReadinessMcp,
  listReadinessFindingsMcp,
  listTaskLinksMcp,
  listTasksMcp,
} from '../mcpReadService.js';
import {
  addTaskLinkMcp,
  clarifyReadinessFindingMcp,
  completeQaReviewMcp,
  completeTaskMcp,
  createReadinessFindingMcp,
  createSubtaskMcp,
  createTaskMcp,
  createTaskRelationMcp,
  moveTaskMcp,
  remindPoMcp,
  resolveReadinessFindingMcp,
  triageReadinessFindingMcp,
  updateCommentMcp,
  updateTaskLinkMcp,
  updateTaskMcp,
} from '../mcpWriteService.js';

const validUuid = '00000000-0000-4000-8000-000000000001';
const secondUuid = '00000000-0000-4000-8000-000000000002';
const actorId = '00000000-0000-4000-8000-000000000003';

describe('MCP P12 Task, Links & Readiness tool input validation (no database)', () => {
  test('P12 read tools reject malformed UUIDs, conflicting dates, invalid enums, and extra fields before DB', async () => {
    await assert.rejects(() => listTasksMcp(actorId, { workspaceId: 'bad' }), /BAD_REQUEST:/);
    await assert.rejects(
      () =>
        listTasksMcp(actorId, {
          workspaceId: validUuid,
          datePreset: 'today',
          startDate: '2026-12-01',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listTasksMcp(actorId, { workspaceId: validUuid, limit: 101 }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listTasksMcp(actorId, { workspaceId: validUuid, extra: true }),
      /BAD_REQUEST:/,
    );

    for (const fn of [getAcceptanceChecksMcp, listTaskLinksMcp]) {
      await assert.rejects(
        () => fn(actorId, { workspaceId: validUuid, taskId: 'bad' }),
        /BAD_REQUEST:/,
      );
      await assert.rejects(
        () => fn(actorId, { workspaceId: validUuid, taskId: validUuid, extra: 1 }),
        /BAD_REQUEST:/,
      );
    }

    for (const fn of [getFeatureReadinessMcp, listReadinessFindingsMcp]) {
      await assert.rejects(
        () => fn(actorId, { workspaceId: validUuid, featureTaskId: 'bad' }),
        /BAD_REQUEST:/,
      );
      await assert.rejects(
        () => fn(actorId, { workspaceId: validUuid, featureTaskId: validUuid, extra: 1 }),
        /BAD_REQUEST:/,
      );
    }

    await assert.rejects(
      () => getFeatureHandoffsMcp(actorId, { workspaceId: validUuid, featureTaskId: validUuid, limit: 51 }),
      /BAD_REQUEST:/,
    );
  });

  test('P12 task CRUD/move/review/comment/relation/link tools validate inputs strictly before DB', async () => {
    await assert.rejects(
      () => createTaskMcp(actorId, { workspaceId: validUuid, title: '  ' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        createTaskMcp(actorId, {
          workspaceId: validUuid,
          title: 'Paired check',
          startDate: '2026-12-01',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        createTaskMcp(actorId, {
          workspaceId: validUuid,
          title: 'Extra check',
          kpiValue: 100,
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () =>
        createSubtaskMcp(actorId, {
          workspaceId: validUuid,
          parentTaskId: secondUuid,
          deliveryArea: 'backend',
          title: 'Scheduled missing effort',
          startDate: '2026-12-01',
          dueDate: '2026-12-02',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        createSubtaskMcp(actorId, {
          workspaceId: validUuid,
          parentTaskId: secondUuid,
          deliveryArea: 'backend',
          title: 'Duplicate reqs',
          requirementIds: [validUuid, validUuid],
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () => updateTaskMcp(actorId, { workspaceId: validUuid, taskId: secondUuid }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateTaskMcp(actorId, {
          workspaceId: validUuid,
          taskId: secondUuid,
          releaseDate: '2026-12-30',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        moveTaskMcp(actorId, {
          workspaceId: validUuid,
          taskId: secondUuid,
          targetFolderId: 'bad',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        completeTaskMcp(actorId, {
          workspaceId: validUuid,
          taskId: secondUuid,
          status: 'todo',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        completeQaReviewMcp(actorId, {
          workspaceId: validUuid,
          taskId: secondUuid,
          approveSubtaskIds: ['bad'],
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateCommentMcp(actorId, {
          workspaceId: validUuid,
          taskId: secondUuid,
          commentId: validUuid,
          body: '   ',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        createTaskRelationMcp(actorId, {
          workspaceId: validUuid,
          taskId: secondUuid,
          targetTaskId: validUuid,
          type: 'unknown',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        addTaskLinkMcp(actorId, {
          workspaceId: validUuid,
          taskId: secondUuid,
          title: 'HTTP link',
          url: 'http://example.com/spec',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateTaskLinkMcp(actorId, {
          workspaceId: validUuid,
          taskId: secondUuid,
          linkId: validUuid,
        }),
      /BAD_REQUEST:/,
    );
  });

  test('P12 readiness finding & remind_po tools reject invalid enums, blanks, and extra fields before DB', async () => {
    await assert.rejects(
      () =>
        createReadinessFindingMcp(actorId, {
          workspaceId: validUuid,
          featureTaskId: secondUuid,
          requirementId: validUuid,
          category: 'bad',
          severity: 'high',
          summary: 'Gap',
          details: 'Missing flow',
          proposedCause: 'unknown',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        clarifyReadinessFindingMcp(actorId, {
          workspaceId: validUuid,
          featureTaskId: secondUuid,
          findingId: validUuid,
          message: '   ',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        triageReadinessFindingMcp(actorId, {
          workspaceId: validUuid,
          featureTaskId: secondUuid,
          findingId: validUuid,
          classification: 'shared',
          rationale: '   ',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        resolveReadinessFindingMcp(actorId, {
          workspaceId: validUuid,
          featureTaskId: secondUuid,
          findingId: validUuid,
          action: 'closed',
          reason: 'done',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        remindPoMcp(actorId, {
          workspaceId: validUuid,
          featureTaskId: 'bad',
        }),
      /BAD_REQUEST:/,
    );
  });
});
