import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  addBugEvidenceLinkMcp,
  addCommentMcp,
  claimSubtaskMcp,
  markAcceptanceCheckMcp,
  openBlockerMcp,
  reassignSubtaskMcp,
  recordBugResolutionMcp,
  releaseSubtaskMcp,
  resolveBlockerMcp,
  submitReadinessReviewMcp,
  updateSubtaskStatusMcp,
} from '../mcpWriteService.js';

const validUuid = '00000000-0000-4000-8000-000000000001';
const actorId = '00000000-0000-4000-8000-000000000002';
const isoTs = '2026-12-16T10:00:00.000Z';

describe('MCP P8a v3 write-tool input validation (no database)', () => {
  test('comment, blocker, status, and assignment tools reject malformed inputs before DB', async () => {
    await assert.rejects(
      () => addCommentMcp(actorId, { workspaceId: 'bad', taskId: validUuid, body: 'hi' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => addCommentMcp(actorId, { workspaceId: validUuid, taskId: validUuid, body: '  ' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        addCommentMcp(actorId, {
          workspaceId: validUuid,
          taskId: validUuid,
          body: 'hi',
          confirmed: true,
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        openBlockerMcp(actorId, {
          workspaceId: validUuid,
          taskId: validUuid,
          category: 'clarification',
          description: 'no',
          picUserId: validUuid,
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        resolveBlockerMcp(actorId, {
          workspaceId: validUuid,
          taskId: validUuid,
          blockerId: 'bad',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateSubtaskStatusMcp(actorId, {
          workspaceId: validUuid,
          subtaskId: validUuid,
          status: 'unknown_status',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        claimSubtaskMcp(actorId, {
          workspaceId: validUuid,
          subtaskId: validUuid,
          expectedUpdatedAt: 'not-iso',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        releaseSubtaskMcp(actorId, {
          workspaceId: validUuid,
          subtaskId: 'bad',
          expectedUpdatedAt: isoTs,
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        reassignSubtaskMcp(actorId, {
          workspaceId: validUuid,
          subtaskId: validUuid,
          assigneeId: 'bad',
          expectedUpdatedAt: isoTs,
        }),
      /BAD_REQUEST:/,
    );
  });

  test('AC check, readiness review, and bug write tools reject malformed inputs before DB', async () => {
    await assert.rejects(
      () =>
        markAcceptanceCheckMcp(actorId, {
          workspaceId: validUuid,
          subtaskId: validUuid,
          criterionId: validUuid,
          checked: 'yes',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        submitReadinessReviewMcp(actorId, {
          workspaceId: validUuid,
          featureTaskId: validUuid,
          recommendation: 'changes_requested',
          notes: 'Missing error boundary',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        recordBugResolutionMcp(actorId, {
          workspaceId: validUuid,
          bugId: validUuid,
          candidateFingerprint: 'sha256:abc',
          resolutionNotes: 'Fixed',
          evidenceLinks: [{ url: 'http://insecure.example.com/trace' }],
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        addBugEvidenceLinkMcp(actorId, {
          workspaceId: validUuid,
          bugId: validUuid,
          url: 'http://insecure.example.com/log',
        }),
      /BAD_REQUEST:/,
    );
  });
});
