import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  deriveMcpRoleCapabilities,
  MCP_P8A_TOOL_VISIBILITY,
  MCP_P8B_TOOL_VISIBILITY,
  MCP_P11_TOOL_VISIBILITY,
  MCP_WRITE_TOOL_VISIBILITY,
  McpAddBugEvidenceLinkInputSchema,
  McpAddCommentInputSchema,
  McpAddTestEvidenceLinkInputSchema,
  McpClaimSubtaskInputSchema,
  McpCreateBugInputSchema,
  McpCreateQaTestCycleInputSchema,
  McpCreateTestCaseInputSchema,
  McpMarkAcceptanceCheckInputSchema,
  McpOpenBlockerInputSchema,
  McpReassignSubtaskInputSchema,
  McpRecordBugResolutionInputSchema,
  McpRecordBugRetestInputSchema,
  McpRecordTestResultInputSchema,
  McpReleaseSubtaskInputSchema,
  McpReopenBugInputSchema,
  McpResolveBlockerInputSchema,
  McpStartBugRetestRunInputSchema,
  McpStartTestRunInputSchema,
  McpSubmitReadinessReviewInputSchema,
  McpTriageBugInputSchema,
  McpUpdateBugInputSchema,
  McpUpdateSubtaskStatusInputSchema,
  MCP_KPI_DATA_TOOL_VISIBILITY,
  McpUpdateTestCaseInputSchema,
  findAgentForbiddenInputFields,
} from './index.js';

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const UUID_2 = '22222222-2222-4222-8222-222222222222';
const UUID_3 = '33333333-3333-4333-8333-333333333333';
const ISO_TS = '2026-12-16T10:00:00.000Z';

describe('MCP P8a v3 write contracts & K4 visibility map', () => {
  test('validates strict write inputs and rejects missing/extra/insecure fields', () => {
    const comment = McpAddCommentInputSchema.parse({
      workspaceId: UUID_1,
      taskId: UUID_2,
      body: '  Ready for QA verification  ',
      handoffKind: 'ready_for_qa',
    });
    assert.equal(comment.body, 'Ready for QA verification');
    assert.deepEqual(comment.mentionedUserIds, []);
    assert.throws(() =>
      McpAddCommentInputSchema.parse({
        workspaceId: UUID_1,
        taskId: UUID_2,
        body: '   ',
      }),
    );
    assert.throws(() =>
      McpAddCommentInputSchema.parse({
        workspaceId: UUID_1,
        taskId: UUID_2,
        body: 'ok',
        confirmed: true,
      }),
    );

    const blocker = McpOpenBlockerInputSchema.parse({
      workspaceId: UUID_1,
      taskId: UUID_2,
      category: 'clarification',
      description: 'Menunggu approval spec API pembayaran',
      picUserId: UUID_3,
    });
    assert.equal(blocker.category, 'clarification');

    const resolved = McpResolveBlockerInputSchema.parse({
      workspaceId: UUID_1,
      taskId: UUID_2,
      blockerId: UUID_3,
      resolutionNote: 'Spec disetujui PO',
    });
    assert.equal(resolved.resolutionNote, 'Spec disetujui PO');

    assert.equal(
      McpUpdateSubtaskStatusInputSchema.parse({
        workspaceId: UUID_1,
        subtaskId: UUID_2,
        status: 'in_review',
      }).status,
      'in_review',
    );
    assert.equal(
      McpClaimSubtaskInputSchema.parse({
        workspaceId: UUID_1,
        subtaskId: UUID_2,
        expectedUpdatedAt: ISO_TS,
      }).expectedUpdatedAt,
      ISO_TS,
    );
    assert.equal(
      McpReleaseSubtaskInputSchema.parse({
        workspaceId: UUID_1,
        subtaskId: UUID_2,
        expectedUpdatedAt: ISO_TS,
      }).subtaskId,
      UUID_2,
    );
    assert.equal(
      McpReassignSubtaskInputSchema.parse({
        workspaceId: UUID_1,
        subtaskId: UUID_2,
        assigneeId: UUID_3,
        expectedUpdatedAt: ISO_TS,
      }).assigneeId,
      UUID_3,
    );
    assert.equal(
      McpMarkAcceptanceCheckInputSchema.parse({
        workspaceId: UUID_1,
        subtaskId: UUID_2,
        criterionId: UUID_3,
        checked: true,
      }).checked,
      true,
    );
  });

  test('enforces readiness review severity pairing and HTTPS URLs on bug tools', () => {
    assert.throws(() =>
      McpSubmitReadinessReviewInputSchema.parse({
        workspaceId: UUID_1,
        featureTaskId: UUID_2,
        recommendation: 'changes_requested',
        notes: 'AC belum lengkap',
      }),
    );
    assert.throws(() =>
      McpSubmitReadinessReviewInputSchema.parse({
        workspaceId: UUID_1,
        featureTaskId: UUID_2,
        recommendation: 'ready',
        notes: 'Siap dikerjakan',
        concernSeverity: 'high',
      }),
    );
    assert.equal(
      McpSubmitReadinessReviewInputSchema.parse({
        workspaceId: UUID_1,
        featureTaskId: UUID_2,
        recommendation: 'changes_requested',
        notes: 'Perlu klarifikasi skenario gagal',
        concernSeverity: 'medium',
      }).concernSeverity,
      'medium',
    );

    assert.throws(() =>
      McpRecordBugResolutionInputSchema.parse({
        workspaceId: UUID_1,
        bugId: UUID_2,
        candidateFingerprint: 'sha256:abc',
        resolutionNotes: 'Fixed race condition',
        evidenceLinks: [{ url: 'http://insecure.example.com/log' }],
      }),
    );
    assert.throws(() =>
      McpAddBugEvidenceLinkInputSchema.parse({
        workspaceId: UUID_1,
        bugId: UUID_2,
        url: 'http://insecure.example.com/trace.png',
      }),
    );
    assert.equal(
      McpRecordBugResolutionInputSchema.parse({
        workspaceId: UUID_1,
        bugId: UUID_2,
        candidateFingerprint: 'commit:23529e38',
        resolutionNotes: 'Fixed OAuth race',
        evidenceLinks: [{ url: 'https://github.com/oneilreyand/qlickhub/pull/202' }],
      }).evidenceLinks.length,
      1,
    );
  });

  test('K4 tool visibility maps each role accurately and hides all write tools from support-only or archived roles', () => {
    const namesFor = (roles: Parameters<typeof deriveMcpRoleCapabilities>[0]) => {
      const caps = deriveMcpRoleCapabilities(roles);
      return MCP_P8A_TOOL_VISIBILITY.filter((t) => t.isVisible(caps))
        .map((t) => t.name)
        .sort();
    };

    assert.deepEqual(namesFor([{ role: 'support' }, { role: 'dev', archived: true }]), []);

    assert.deepEqual(namesFor([{ role: 'dev' }]), [
      'add_comment',
      'claim_subtask',
      'mark_acceptance_check',
      'open_blocker',
      'record_bug_resolution',
      'resolve_blocker',
      'submit_readiness_review',
      'update_subtask_status',
    ]);

    assert.deepEqual(namesFor([{ role: 'po' }]), [
      'add_comment',
      'open_blocker',
      'reassign_subtask',
      'release_subtask',
      'resolve_blocker',
      'update_subtask_status',
    ]);

    assert.deepEqual(namesFor([{ role: 'qa' }]), [
      'add_bug_evidence_link',
      'add_comment',
      'claim_subtask',
      'open_blocker',
      'resolve_blocker',
      'submit_readiness_review',
      'update_subtask_status',
    ]);

    assert.deepEqual(namesFor([{ role: 'owner' }]), [
      'add_bug_evidence_link',
      'add_comment',
      'mark_acceptance_check',
      'open_blocker',
      'reassign_subtask',
      'release_subtask',
      'resolve_blocker',
      'update_subtask_status',
    ]);
  });

  test('P8b QA & Bug schemas enforce strict inputs, HTTPS links, and triage branch rules', () => {
    assert.equal(
      McpCreateQaTestCycleInputSchema.parse({
        workspaceId: UUID_1,
        featureTaskId: UUID_2,
        qaSubtaskId: UUID_3,
        candidateFingerprint: 'commit:600809f6',
        build: '1.8.0',
        environment: 'staging',
      }).build,
      '1.8.0',
    );
    assert.throws(() =>
      McpCreateTestCaseInputSchema.parse({
        workspaceId: UUID_1,
        title: 'Verify webhook HMAC',
        requirementIds: [UUID_2],
        confirmed: true,
      }),
    );
    assert.equal(
      McpStartTestRunInputSchema.parse({
        workspaceId: UUID_1,
        testCaseId: UUID_2,
        featureTaskId: UUID_2,
        qaSubtaskId: UUID_3,
        testCycleId: UUID_1,
        testCaseVersionId: UUID_3,
        candidateFingerprint: 'commit:600809f6',
        build: '1.8.0',
        environment: 'staging',
      }).environment,
      'staging',
    );
    assert.throws(() =>
      McpRecordTestResultInputSchema.parse({
        workspaceId: UUID_1,
        testCaseId: UUID_2,
        testRunId: UUID_3,
        status: 'passed',
        evidenceLinks: [{ url: 'http://insecure.example.com/shot.png' }],
      }),
    );
    assert.throws(() =>
      McpRecordTestResultInputSchema.parse({
        workspaceId: UUID_1,
        testCaseId: UUID_2,
        testRunId: UUID_3,
        status: 'passed',
        confirmed: true,
      }),
    );
    assert.throws(() =>
      McpAddTestEvidenceLinkInputSchema.parse({
        workspaceId: UUID_1,
        testCaseId: UUID_2,
        testRunId: UUID_3,
        url: 'https://loom.com/share/abc123',
        reason: '   ',
      }),
    );
    assert.equal(
      McpCreateBugInputSchema.parse({
        workspaceId: UUID_1,
        featureTaskId: UUID_2,
        title: 'Duplicate retry fails',
        reproductionDetails: 'Call publish twice.',
        source: 'dev_finding',
      }).severity,
      'high',
    );

    assert.throws(() =>
      McpTriageBugInputSchema.parse({
        workspaceId: UUID_1,
        bugId: UUID_2,
        outcome: 'accept',
        severity: 'high',
      }),
    );
    assert.throws(() =>
      McpTriageBugInputSchema.parse({
        workspaceId: UUID_1,
        bugId: UUID_2,
        outcome: 'duplicate',
      }),
    );
    assert.throws(() =>
      McpTriageBugInputSchema.parse({
        workspaceId: UUID_1,
        bugId: UUID_2,
        outcome: 'not_a_bug',
      }),
    );
    assert.equal(
      McpTriageBugInputSchema.parse({
        workspaceId: UUID_1,
        bugId: UUID_2,
        outcome: 'accept',
        severity: 'critical',
        scope: 'in_scope',
        assigneeId: UUID_3,
        requirementId: UUID_1,
      }).outcome,
      'accept',
    );
    // QA-012: accept without a scope is refused.
    assert.throws(() =>
      McpTriageBugInputSchema.parse({
        workspaceId: UUID_1,
        bugId: UUID_2,
        outcome: 'accept',
        severity: 'critical',
        assigneeId: UUID_3,
        requirementId: UUID_1,
      }),
    );

    assert.equal(
      McpStartBugRetestRunInputSchema.parse({ workspaceId: UUID_1, bugId: UUID_2 }).bugId,
      UUID_2,
    );
    assert.equal(
      McpRecordBugRetestInputSchema.parse({
        workspaceId: UUID_1,
        bugId: UUID_2,
        testResultId: UUID_3,
      }).testResultId,
      UUID_3,
    );
    assert.throws(() =>
      McpReopenBugInputSchema.parse({
        workspaceId: UUID_1,
        bugId: UUID_2,
        reason: '   ',
      }),
    );
  });

  test('K4 P8b visibility exposes QA workflow tools to QA and Bug triage/create per policy', () => {
    const p8bNamesFor = (roles: Parameters<typeof deriveMcpRoleCapabilities>[0]) => {
      const caps = deriveMcpRoleCapabilities(roles);
      return MCP_P8B_TOOL_VISIBILITY.filter((t) => t.isVisible(caps))
        .map((t) => t.name)
        .sort();
    };

    assert.deepEqual(p8bNamesFor([{ role: 'support' }, { role: 'qa', archived: true }]), []);
    assert.deepEqual(p8bNamesFor([{ role: 'po' }]), []);
    assert.deepEqual(p8bNamesFor([{ role: 'dev' }]), ['create_bug']);
    assert.deepEqual(p8bNamesFor([{ role: 'owner' }]), ['create_bug', 'reopen_bug', 'triage_bug']);
    assert.deepEqual(p8bNamesFor([{ role: 'qa' }]), [
      'add_test_evidence_link',
      'create_bug',
      'create_qa_test_cycle',
      'create_test_case',
      'record_bug_retest',
      'record_test_result',
      'reopen_bug',
      'start_bug_retest_run',
      'start_test_run',
      'triage_bug',
    ]);
    assert.equal(MCP_WRITE_TOOL_VISIBILITY.length, 23);
  });

  test('P11: update_bug enforces strict fields and K4 visibility (QA/Leader/Dev, not PO or support)', () => {
    const p11NamesFor = (roles: Parameters<typeof deriveMcpRoleCapabilities>[0]) => {
      const caps = deriveMcpRoleCapabilities(roles);
      return MCP_P11_TOOL_VISIBILITY.filter((t) => t.isVisible(caps)).map((t) => t.name);
    };
    assert.deepEqual(p11NamesFor([{ role: 'po' }, { role: 'support' }]), []);
    assert.deepEqual(p11NamesFor([{ role: 'qa', archived: true }]), []);
    assert.deepEqual(p11NamesFor([{ role: 'owner' }]), ['update_bug']);
    assert.deepEqual(p11NamesFor([{ role: 'qa' }]), ['update_bug']);
    assert.deepEqual(p11NamesFor([{ role: 'dev' }]), ['update_bug']);

    assert.throws(() => McpUpdateBugInputSchema.parse({ workspaceId: UUID_1, bugId: UUID_2 }));
    assert.throws(() =>
      McpUpdateBugInputSchema.parse({
        workspaceId: UUID_1,
        bugId: UUID_2,
        title: 'Valid title',
        kpiScore: 1,
      }),
    );
    assert.equal(
      McpUpdateBugInputSchema.parse({
        workspaceId: UUID_1,
        bugId: UUID_2,
        status: 'in_progress',
        resolutionNotes: '  Investigating  ',
      }).resolutionNotes,
      'Investigating',
    );
  });

  test('QA-KPI-DATA: update_test_case is QA-only and AI-021 refuses KPI-figure inputs', () => {
    const kpiNamesFor = (roles: Parameters<typeof deriveMcpRoleCapabilities>[0]) => {
      const caps = deriveMcpRoleCapabilities(roles);
      return MCP_KPI_DATA_TOOL_VISIBILITY.filter((t) => t.isVisible(caps)).map((t) => t.name);
    };
    assert.deepEqual(kpiNamesFor([{ role: 'qa' }]), ['update_test_case']);
    assert.deepEqual(kpiNamesFor([{ role: 'dev' }, { role: 'po' }, { role: 'owner' }]), []);
    assert.throws(() =>
      McpUpdateTestCaseInputSchema.parse({ workspaceId: UUID_1, testCaseId: UUID_2, score: 4 }),
    );
    assert.equal(
      McpUpdateTestCaseInputSchema.parse({
        workspaceId: UUID_1,
        testCaseId: UUID_2,
        criticalRisk: true,
      }).criticalRisk,
      true,
    );
    assert.deepEqual(
      findAgentForbiddenInputFields(Object.keys(McpUpdateTestCaseInputSchema._def.schema.shape)),
      [],
    );
  });
});
