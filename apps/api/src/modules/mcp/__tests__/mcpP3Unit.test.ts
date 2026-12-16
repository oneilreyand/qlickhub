import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { publishGroomedFeature } from '../mcpGroomingService.js';
import { clientIdOf } from '../mcpTokenVerifier.js';

const actorId = '00000000-0000-4000-8000-000000000001';
const validWsId = '00000000-0000-4000-8000-000000000002';

describe('MCP P3 publish_feature input validation & verifier metadata (no database)', () => {
  test('publishGroomedFeature rejects invalid workspaceId or blank idempotencyKey before touching DB', async () => {
    await assert.rejects(
      () =>
        publishGroomedFeature(actorId, {
          workspaceId: 'bad-ws',
          idempotencyKey: 'k1',
          plan: {},
          prd: {},
          tasks: {},
        }),
      { message: /^BAD_REQUEST: workspaceId:/ },
    );

    await assert.rejects(
      () =>
        publishGroomedFeature(actorId, {
          workspaceId: validWsId,
          idempotencyKey: '   ',
          plan: {},
          prd: {},
          tasks: {},
        }),
      { message: /^BAD_REQUEST: idempotencyKey:/ },
    );
  });

  test('clientIdOf extracts non-empty OAuth clientId without altering principalOf contract', () => {
    assert.equal(clientIdOf(undefined), undefined);
    assert.equal(
      clientIdOf({ token: 't', clientId: '', scopes: ['mcp'], extra: { userId: actorId } }),
      undefined,
    );
    assert.equal(
      clientIdOf({
        token: 't',
        clientId: 'client-p3',
        scopes: ['mcp'],
        extra: { userId: actorId },
      }),
      'client-p3',
    );
  });
});
