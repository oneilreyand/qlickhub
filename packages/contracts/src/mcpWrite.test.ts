import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  deriveMcpRoleCapabilities,
  MCP_P8A_TOOL_VISIBILITY,
  McpAddBugEvidenceLinkInputSchema,
  McpAddCommentInputSchema,
  McpClaimSubtaskInputSchema,
  McpMarkAcceptanceCheckInputSchema,
  McpOpenBlockerInputSchema,
  McpReassignSubtaskInputSchema,
  McpRecordBugResolutionInputSchema,
  McpReleaseSubtaskInputSchema,
  McpResolveBlockerInputSchema,
  McpSubmitReadinessReviewInputSchema,
  McpUpdateSubtaskStatusInputSchema,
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
});
