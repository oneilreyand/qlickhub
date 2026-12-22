import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  computeReleaseGateOk,
  CreateReleaseSchema,
  McpGetReleaseInputSchema,
  McpListReleasesInputSchema,
  RecordReleaseQaDecisionSchema,
  UpdateReleaseSchema,
} from './index.js';

describe('QA-KPI-DATA KD-P3 release contracts & gate Q3 (AI-021, RELEASE-005)', () => {
  test('computeReleaseGateOk returns null before release, true only for Go <= releasedAt, false otherwise', () => {
    const decided = '2026-12-20T10:00:00.000Z';
    const releasedAfter = '2026-12-20T11:00:00.000Z';
    const releasedExact = '2026-12-20T10:00:00.000Z';
    const releasedBefore = '2026-12-20T09:00:00.000Z';

    assert.equal(computeReleaseGateOk({ releasedAt: null, qaDecision: 'go', qaDecidedAt: decided }), null);
    assert.equal(computeReleaseGateOk({ releasedAt: releasedAfter, qaDecision: 'go', qaDecidedAt: decided }), true);
    assert.equal(computeReleaseGateOk({ releasedAt: releasedExact, qaDecision: 'go', qaDecidedAt: decided }), true);
    assert.equal(computeReleaseGateOk({ releasedAt: releasedBefore, qaDecision: 'go', qaDecidedAt: decided }), false);
    assert.equal(computeReleaseGateOk({ releasedAt: releasedAfter, qaDecision: 'no_go', qaDecidedAt: decided }), false);
    assert.equal(computeReleaseGateOk({ releasedAt: releasedAfter, qaDecision: null, qaDecidedAt: null }), false);
    assert.equal(computeReleaseGateOk({ releasedAt: releasedAfter, qaDecision: 'go', qaDecidedAt: null }), false);
  });

  test('RecordReleaseQaDecisionSchema requires note for no_go and rejects extra fields', () => {
    assert.equal(RecordReleaseQaDecisionSchema.safeParse({ decision: 'go' }).success, true);
    assert.equal(RecordReleaseQaDecisionSchema.safeParse({ decision: 'no_go' }).success, false);
    assert.equal(
      RecordReleaseQaDecisionSchema.safeParse({ decision: 'no_go', note: '   ' }).success,
      false,
    );
    assert.equal(
      RecordReleaseQaDecisionSchema.safeParse({ decision: 'no_go', note: 'Blocker checkout' }).success,
      true,
    );
    assert.equal(
      RecordReleaseQaDecisionSchema.safeParse({ decision: 'go', gateOk: true }).success,
      false,
    );
  });

  test('Create/Update/MCP release schemas reject gateOk and KPI inputs strictly', () => {
    const wsId = '11111111-1111-4111-8111-111111111111';
    const relId = '22222222-2222-4222-8222-222222222222';
    assert.equal(
      CreateReleaseSchema.safeParse({
        version: 'v1.0.0',
        environment: 'production',
        plannedReleaseDate: '2026-12-30',
        qaCoordinatorId: relId,
        gateOk: true,
      }).success,
      false,
    );
    assert.equal(UpdateReleaseSchema.safeParse({ status: 'released' }).success, false);
    assert.equal(UpdateReleaseSchema.safeParse({ status: 'cancelled' }).success, true);
    assert.equal(McpListReleasesInputSchema.safeParse({ workspaceId: wsId, gateOk: true }).success, false);
    assert.equal(McpListReleasesInputSchema.safeParse({ workspaceId: wsId, status: 'released' }).success, true);
    assert.equal(
      McpGetReleaseInputSchema.safeParse({ workspaceId: wsId, releaseId: relId, kpiScore: 100 }).success,
      false,
    );
  });
});
