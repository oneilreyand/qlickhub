import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  deriveMcpRoleCapabilities,
  McpGetLeaderPipelineInputSchema,
  McpGetLeaderTimelineInputSchema,
  McpGetMyWorkReportInputSchema,
  McpGetTaskTestExecutionsInputSchema,
  McpListSubtasksInputSchema,
  McpListTestCaseVersionsInputSchema,
} from './mcpRead.js';

describe('MCP P7 read contracts & K4 capability derivation', () => {
  test('deriveMcpRoleCapabilities unions active non-archived roles and excludes archived or support-only', () => {
    assert.deepEqual(deriveMcpRoleCapabilities([]), {
      hasNonSupportActiveMembership: false,
      hasOnlySupportMembership: false,
      isPlanner: false,
      isDeveloper: false,
      isQa: false,
      isLeader: false,
    });

    // Archived memberships never unlock tools
    assert.deepEqual(
      deriveMcpRoleCapabilities([
        { role: 'owner', archived: true },
        { role: 'qa', archived: true },
        { role: 'dev', archived: false },
      ]),
      {
        hasNonSupportActiveMembership: true,
        hasOnlySupportMembership: false,
        isPlanner: false,
        isDeveloper: true,
        isQa: false,
        isLeader: false,
      },
    );

    // Multi-role across different active Workspaces
    assert.deepEqual(
      deriveMcpRoleCapabilities([
        { role: 'po', archived: false },
        { role: 'qa', archived: false },
      ]),
      {
        hasNonSupportActiveMembership: true,
        hasOnlySupportMembership: false,
        isPlanner: true,
        isDeveloper: false,
        isQa: true,
        isLeader: false,
      },
    );

    // Owner/Admin unlocks both Planner and Leader
    assert.deepEqual(deriveMcpRoleCapabilities([{ role: 'admin', archived: false }]), {
      hasNonSupportActiveMembership: true,
      hasOnlySupportMembership: false,
      isPlanner: true,
      isDeveloper: false,
      isQa: false,
      isLeader: true,
    });

    // Support-only users do not receive task-domain capabilities
    assert.deepEqual(deriveMcpRoleCapabilities([{ role: 'support', archived: false }]), {
      hasNonSupportActiveMembership: false,
      hasOnlySupportMembership: true,
      isPlanner: false,
      isDeveloper: false,
      isQa: false,
      isLeader: false,
    });
  });

  test('McpGetMyWorkReportInputSchema enforces date ordering and 92-day max window', () => {
    const valid = McpGetMyWorkReportInputSchema.safeParse({
      from: '2026-12-01',
      to: '2026-12-31',
    });
    assert.equal(valid.success, true);

    const reversed = McpGetMyWorkReportInputSchema.safeParse({
      from: '2026-12-31',
      to: '2026-12-01',
    });
    assert.equal(reversed.success, false);

    const tooLong = McpGetMyWorkReportInputSchema.safeParse({
      from: '2026-01-01',
      to: '2026-06-01',
    });
    assert.equal(tooLong.success, false);
  });

  test('McpListSubtasksInputSchema and Leader inputs enforce bounds and defaults', () => {
    const subs = McpListSubtasksInputSchema.parse({
      workspaceId: '11111111-1111-4111-8111-111111111111',
      featureId: '22222222-2222-4222-8222-222222222222',
    });
    assert.equal(subs.page, 1);
    assert.equal(subs.limit, 50);

    const pipeline = McpGetLeaderPipelineInputSchema.parse({});
    assert.equal(pipeline.week, 'current');

    const badTimeline = McpGetLeaderTimelineInputSchema.safeParse({
      startDate: '2026-12-20',
      endDate: '2026-12-10',
    });
    assert.equal(badTimeline.success, false);

    assert.equal(
      McpGetTaskTestExecutionsInputSchema.safeParse({
        workspaceId: '11111111-1111-4111-8111-111111111111',
        taskId: '22222222-2222-4222-8222-222222222222',
      }).success,
      true,
    );
    assert.equal(
      McpListTestCaseVersionsInputSchema.safeParse({
        workspaceId: '11111111-1111-4111-8111-111111111111',
        testCaseId: '22222222-2222-4222-8222-222222222222',
        extra: true,
      }).success,
      false,
    );
  });
});
