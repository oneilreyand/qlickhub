import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  getBugMcp,
  getBugRetestHistoryMcp,
  getBugTriageOptionsMcp,
  listBugActivityMcp,
  listBugsMcp,
  listMyBugsMcp,
} from '../mcpReadService.js';
import { updateBugMcp } from '../mcpWriteService.js';

const validUuid = '00000000-0000-4000-8000-000000000001';
const actorId = '00000000-0000-4000-8000-000000000002';

describe('MCP P11 Bug Read & Edit tool input validation (no database)', () => {
  test('bug read tools reject malformed UUIDs, invalid queues/filters, and extra fields before DB', async () => {
    await assert.rejects(
      () => listMyBugsMcp(actorId, { limit: 0 }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listMyBugsMcp(actorId, { workspaceId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listMyBugsMcp(actorId, { extra: true }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listBugsMcp(actorId, { workspaceId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listBugsMcp(actorId, { workspaceId: validUuid, queue: 'invalid' }),
      /BAD_REQUEST:/,
    );
    for (const fn of [getBugMcp, getBugTriageOptionsMcp, getBugRetestHistoryMcp, listBugActivityMcp]) {
      await assert.rejects(() => fn(actorId, { workspaceId: validUuid, bugId: 'bad' }), /BAD_REQUEST:/);
      await assert.rejects(
        () => fn(actorId, { workspaceId: validUuid, bugId: validUuid, extra: 1 }),
        /BAD_REQUEST:/,
      );
    }
  });

  test('update_bug rejects empty updates, blank strings, KPI fields, and extra fields before DB', async () => {
    await assert.rejects(
      () => updateBugMcp(actorId, { workspaceId: validUuid, bugId: validUuid }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => updateBugMcp(actorId, { workspaceId: validUuid, bugId: validUuid, title: '   ' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateBugMcp(actorId, {
          workspaceId: validUuid,
          bugId: validUuid,
          title: 'Valid',
          confirmed: true,
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateBugMcp(actorId, {
          workspaceId: validUuid,
          bugId: validUuid,
          scope: 'partial',
        }),
      /BAD_REQUEST:/,
    );
  });
});
