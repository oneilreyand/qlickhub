import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { getTicketMcp, listTicketsMcp } from '../mcpReadService.js';
import {
  addTicketNoteMcp,
  convertTicketToBugMcp,
  createTicketMcp,
  linkTicketBugMcp,
  updateTicketStatusMcp,
} from '../mcpWriteService.js';

const validUuid = '00000000-0000-4000-8000-000000000001';
const secondUuid = '00000000-0000-4000-8000-000000000002';
const actorId = '00000000-0000-4000-8000-000000000003';

describe('MCP P16 USER-TICKETS input validation (no database)', () => {
  test('ticket read tools reject invalid UUIDs, non-positive numbers, and extra fields before DB', async () => {
    await assert.rejects(() => listTicketsMcp(actorId, { workspaceId: 'bad' }), /BAD_REQUEST:/);
    await assert.rejects(
      () => listTicketsMcp(actorId, { workspaceId: validUuid, view: 'closed' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listTicketsMcp(actorId, { workspaceId: validUuid, extra: true }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => getTicketMcp(actorId, { workspaceId: validUuid, number: 0 }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => getTicketMcp(actorId, { workspaceId: validUuid, number: 1, extra: 1 }),
      /BAD_REQUEST:/,
    );
  });

  test('ticket write tools enforce AI-021 (no receivedAt), closeReason, XOR feature/productionFixes, and strict inputs before DB', async () => {
    await assert.rejects(
      () =>
        createTicketMcp(actorId, {
          workspaceId: validUuid,
          title: 'Login error',
          description: 'Crash on submit',
          severity: 'high',
          channel: 'whatsapp',
          receivedAt: '2026-12-21T10:00:00.000Z',
          reporterName: 'Andi',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        createTicketMcp(actorId, {
          workspaceId: validUuid,
          title: 'Login error',
          description: 'Crash on submit',
          severity: 'high',
          channel: 'whatsapp',
          reportedAt: 'not-a-date',
          reporterName: 'Andi',
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () =>
        updateTicketStatusMcp(actorId, {
          workspaceId: validUuid,
          number: 1,
          status: 'closed',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateTicketStatusMcp(actorId, {
          workspaceId: validUuid,
          number: 1,
          status: 'in_review',
          extra: true,
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () =>
        convertTicketToBugMcp(actorId, {
          workspaceId: validUuid,
          number: 1,
          severity: 'high',
          scope: 'in_scope',
          assigneeId: secondUuid,
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        convertTicketToBugMcp(actorId, {
          workspaceId: validUuid,
          number: 1,
          featureTaskId: secondUuid,
          useProductionFixes: true,
          severity: 'high',
          scope: 'in_scope',
          assigneeId: secondUuid,
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () =>
        linkTicketBugMcp(actorId, {
          workspaceId: validUuid,
          number: 1,
          bugId: 'bad',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        addTicketNoteMcp(actorId, {
          workspaceId: validUuid,
          number: 1,
          kind: 'email',
          body: 'hello',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        addTicketNoteMcp(actorId, {
          workspaceId: validUuid,
          number: 1,
          kind: 'note',
          body: '   ',
        }),
      /BAD_REQUEST:/,
    );
  });
});
