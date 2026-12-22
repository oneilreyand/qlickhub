import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  deriveMcpRoleCapabilities,
  MCP_P8A_TOOL_VISIBILITY,
  MCP_P8B_TOOL_VISIBILITY,
  MCP_P11_TOOL_VISIBILITY,
  MCP_P12_TOOL_VISIBILITY,
  MCP_P13A_TOOL_VISIBILITY,
  MCP_P13B_TOOL_VISIBILITY,
  MCP_KPI_DATA_P2_TOOL_VISIBILITY,
  MCP_P14_TOOL_VISIBILITY,
  MCP_P15_TOOL_VISIBILITY,
  MCP_P16_TOOL_VISIBILITY,
  MCP_WRITE_TOOL_VISIBILITY,
  McpAddBugEvidenceLinkInputSchema,
  McpAddCommentInputSchema,
  McpAddMyTimeOffInputSchema,
  McpAddQaDocumentVersionInputSchema,
  McpAddTaskLinkInputSchema,
  McpAddTestEvidenceLinkInputSchema,
  McpAddTicketNoteInputSchema,
  McpAnswerSpecQuestionInputSchema,
  McpApplyFeatureSpecInputSchema,
  McpArchiveFolderInputSchema,
  McpBulkCorrectTaskRequirementsInputSchema,
  McpClaimSubtaskInputSchema,
  McpClarifyReadinessFindingInputSchema,
  McpCompleteQaReviewInputSchema,
  McpCompleteTaskInputSchema,
  McpConvertTicketToBugInputSchema,
  McpCreateAcceptanceCriterionInputSchema,
  McpCreateBugInputSchema,
  McpCreateFeatureSpecInputSchema,
  McpCreateFolderInputSchema,
  McpCreateQaDocumentInputSchema,
  McpCreateQaTestCycleInputSchema,
  McpCreateReadinessFindingInputSchema,
  McpCreateRequirementInputSchema,
  McpCreateRequirementTestCaseInputSchema,
  McpCreateSubtaskInputSchema,
  McpCreateTaskInputSchema,
  McpCreateTaskRelationInputSchema,
  McpCreateTestCaseInputSchema,
  McpCreateTicketInputSchema,
  McpLinkTicketBugInputSchema,
  McpMarkAcceptanceCheckInputSchema,
  McpMarkAllNotificationsReadInputSchema,
  McpMarkNotificationReadInputSchema,
  McpMarkPrdMilestoneInputSchema,
  McpMoveFolderInputSchema,
  McpMoveTaskInputSchema,
  McpOpenBlockerInputSchema,
  McpReassignSubtaskInputSchema,
  McpRecordBugResolutionInputSchema,
  McpRecordBugRetestInputSchema,
  McpRecordTestResultInputSchema,
  McpReleaseSubtaskInputSchema,
  McpRemindPoInputSchema,
  McpReopenBugInputSchema,
  McpResolveBlockerInputSchema,
  McpResolveReadinessFindingInputSchema,
  McpStartBugRetestRunInputSchema,
  McpStartTestRunInputSchema,
  McpSubmitReadinessReviewInputSchema,
  McpTriageBugInputSchema,
  McpTriageReadinessFindingInputSchema,
  McpUpdateAcceptanceCriterionInputSchema,
  McpUpdateBugInputSchema,
  McpUpdateBugKpiFieldsInputSchema,
  McpUpdateCommentInputSchema,
  McpUpdateFeatureSpecSectionInputSchema,
  McpUpdateFolderInputSchema,
  McpUpdateMyCapacityInputSchema,
  McpUpdateProductBriefInputSchema,
  McpUpdateRequirementInputSchema,
  McpUpdateRequirementTestCaseInputSchema,
  McpUpdateSubtaskStatusInputSchema,
  McpUpdateTaskInputSchema,
  McpUpdateTaskLinkInputSchema,
  MCP_KPI_DATA_TOOL_VISIBILITY,
  McpUpdateTestCaseInputSchema,
  McpUpdateTestCaseVersionAcInputSchema,
  McpUpdateTicketStatusInputSchema,
  TASK_DESCRIPTION_MAX_LENGTH,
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
    assert.equal(MCP_WRITE_TOOL_VISIBILITY.length, 69);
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

  test('P12: Task/Links/Readiness enforce K10=a, K6 exclusions, https links, and strict inputs', () => {
    const p12NamesFor = (roles: Parameters<typeof deriveMcpRoleCapabilities>[0]) => {
      const caps = deriveMcpRoleCapabilities(roles);
      return MCP_P12_TOOL_VISIBILITY.filter((t) => t.isVisible(caps)).map((t) => t.name);
    };
    assert.deepEqual(p12NamesFor([{ role: 'support' }]), []);
    assert.deepEqual(p12NamesFor([{ role: 'po', archived: true }]), []);

    const devTools = p12NamesFor([{ role: 'dev' }]);
    assert.ok(devTools.includes('update_task'));
    assert.ok(devTools.includes('create_readiness_finding'));
    assert.ok(!devTools.includes('add_task_link'), 'K10=a keeps task links Planner-only');
    assert.ok(!devTools.includes('update_task_link'), 'K10=a keeps task links Planner-only');
    assert.ok(!devTools.includes('create_subtask'));
    assert.ok(!devTools.includes('remind_po'));
    assert.ok(!devTools.includes('complete_qa_review'));

    const qaTools = p12NamesFor([{ role: 'qa' }]);
    assert.ok(qaTools.includes('complete_qa_review'));
    assert.ok(qaTools.includes('create_task'));
    assert.ok(qaTools.includes('remind_po'));
    assert.ok(!qaTools.includes('add_task_link'));
    assert.ok(!qaTools.includes('resolve_readiness_finding'));

    const poTools = p12NamesFor([{ role: 'po' }]);
    assert.ok(poTools.includes('add_task_link'));
    assert.ok(poTools.includes('update_task_link'));
    assert.ok(poTools.includes('create_subtask'));
    assert.ok(poTools.includes('resolve_readiness_finding'));
    assert.ok(!poTools.includes('complete_qa_review'));

    assert.throws(() =>
      McpCreateTaskInputSchema.parse({ workspaceId: UUID_1, title: 'Feature', deliveryArea: 'backend' }),
    );
    assert.throws(() =>
      McpCreateSubtaskInputSchema.parse({
        workspaceId: UUID_1,
        parentTaskId: UUID_2,
        deliveryArea: 'backend',
        title: 'Subtask',
        startDate: '2026-12-01',
        dueDate: '2026-12-05',
      }),
    );
    assert.throws(() => McpUpdateTaskInputSchema.parse({ workspaceId: UUID_1, taskId: UUID_2 }));

    // The MCP tools follow the same description limit as the REST API.
    const atLimit = 'a'.repeat(TASK_DESCRIPTION_MAX_LENGTH);
    for (const parse of [
      (description: string) =>
        McpCreateTaskInputSchema.safeParse({ workspaceId: UUID_1, title: 'Feature', description }),
      (description: string) =>
        McpCreateSubtaskInputSchema.safeParse({
          workspaceId: UUID_1,
          parentTaskId: UUID_2,
          deliveryArea: 'qa',
          title: 'Subtask',
          description,
        }),
      (description: string) =>
        McpUpdateTaskInputSchema.safeParse({ workspaceId: UUID_1, taskId: UUID_2, description }),
    ]) {
      assert.equal(parse(atLimit).success, true);
      assert.equal(parse(`${atLimit}a`).success, false);
    }
    assert.throws(() =>
      McpAddTaskLinkInputSchema.parse({
        workspaceId: UUID_1,
        taskId: UUID_2,
        title: 'Insecure',
        url: 'http://example.com/spec',
      }),
    );
    assert.equal(
      McpAddTaskLinkInputSchema.parse({
        workspaceId: UUID_1,
        taskId: UUID_2,
        title: 'Figma Design',
        url: 'https://www.figma.com/file/abc',
        linkType: 'figma',
      }).linkType,
      'figma',
    );
    assert.throws(() =>
      McpUpdateTaskLinkInputSchema.parse({ workspaceId: UUID_1, taskId: UUID_2, linkId: UUID_1 }),
    );
    assert.equal(
      McpRemindPoInputSchema.safeParse({ workspaceId: UUID_1, featureTaskId: UUID_2, extra: true })
        .success,
      false,
    );
    assert.equal(
      McpCreateTaskRelationInputSchema.safeParse({
        workspaceId: UUID_1,
        taskId: UUID_2,
        targetTaskId: UUID_1,
        type: 'blocks',
      }).success,
      true,
    );
    assert.equal(
      McpResolveReadinessFindingInputSchema.safeParse({
        workspaceId: UUID_1,
        featureTaskId: UUID_2,
        findingId: UUID_1,
        action: 'resolved',
        reason: 'AC clarified with PO',
      }).success,
      true,
    );
    assert.equal(
      McpMoveTaskInputSchema.safeParse({
        workspaceId: UUID_1,
        taskId: UUID_2,
        targetFolderId: null,
      }).success,
      true,
    );
    assert.equal(
      McpCompleteTaskInputSchema.safeParse({
        workspaceId: UUID_1,
        taskId: UUID_2,
        status: 'done',
      }).success,
      true,
    );
    assert.equal(
      McpCompleteQaReviewInputSchema.safeParse({
        workspaceId: UUID_1,
        taskId: UUID_2,
        approveSubtaskIds: [UUID_1],
      }).success,
      true,
    );
    assert.equal(
      McpUpdateCommentInputSchema.safeParse({
        workspaceId: UUID_1,
        taskId: UUID_2,
        commentId: UUID_1,
        body: 'Edited comment',
      }).success,
      true,
    );
    assert.equal(
      McpCreateReadinessFindingInputSchema.safeParse({
        workspaceId: UUID_1,
        featureTaskId: UUID_2,
        requirementId: UUID_1,
        category: 'ambiguous_rule',
        severity: 'high',
        summary: 'Missing timeout edge case',
        details: 'Clarify behavior when upstream times out.',
        proposedCause: 'requirement_definition',
      }).success,
      true,
    );
    assert.equal(
      McpClarifyReadinessFindingInputSchema.safeParse({
        workspaceId: UUID_1,
        featureTaskId: UUID_2,
        findingId: UUID_1,
        message: 'Timeout is 5 seconds.',
      }).success,
      true,
    );
    assert.equal(
      McpTriageReadinessFindingInputSchema.safeParse({
        workspaceId: UUID_1,
        featureTaskId: UUID_2,
        findingId: UUID_1,
        classification: 'requirement_definition',
        rationale: 'Need explicit SLA wording.',
      }).success,
      true,
    );
  });

  test('P13a Planner-only write schemas block delete action (K6), empty updates, and extra fields', () => {
    const devCaps = deriveMcpRoleCapabilities([{ role: 'dev' }]);
    const qaCaps = deriveMcpRoleCapabilities([{ role: 'qa' }]);
    const poCaps = deriveMcpRoleCapabilities([{ role: 'po' }]);

    assert.equal(MCP_P13A_TOOL_VISIBILITY.length, 13);
    assert.equal(MCP_WRITE_TOOL_VISIBILITY.length, 69);
    assert.equal(
      MCP_P13A_TOOL_VISIBILITY.every((entry) => entry.isVisible(poCaps)),
      true,
    );
    assert.equal(
      MCP_P13A_TOOL_VISIBILITY.some((entry) => entry.isVisible(devCaps) || entry.isVisible(qaCaps)),
      false,
    );

    assert.equal(
      McpCreateFolderInputSchema.safeParse({ workspaceId: UUID_1, name: 'Q1 Release' }).success,
      true,
    );
    assert.equal(
      McpUpdateFolderInputSchema.safeParse({ workspaceId: UUID_1, folderId: UUID_2 }).success,
      false,
    );
    assert.equal(
      McpMoveFolderInputSchema.safeParse({ workspaceId: UUID_1, folderId: UUID_2, position: 0 })
        .success,
      true,
    );
    assert.equal(
      McpArchiveFolderInputSchema.parse({ workspaceId: UUID_1, folderId: UUID_2 }).archive,
      true,
    );
    assert.equal(
      McpCreateFeatureSpecInputSchema.safeParse({
        workspaceId: UUID_1,
        title: 'SSO SAML',
        idea: 'Allow enterprise SSO login.',
      }).success,
      true,
    );
    assert.equal(
      McpUpdateFeatureSpecSectionInputSchema.safeParse({
        workspaceId: UUID_1,
        specId: UUID_2,
        section: 'plan',
        version: 1,
        content: { goal: 'Enterprise login' },
      }).success,
      true,
    );
    assert.equal(
      McpAnswerSpecQuestionInputSchema.safeParse({
        workspaceId: UUID_1,
        specId: UUID_2,
        questionId: UUID_3,
        answer: 'SAML 2.0 only.',
      }).success,
      true,
    );
    assert.equal(
      McpApplyFeatureSpecInputSchema.safeParse({
        workspaceId: UUID_1,
        specId: UUID_2,
        version: 3,
        idempotencyKey: 'apply-p13a-1',
      }).success,
      true,
    );
    assert.equal(
      McpCreateRequirementInputSchema.safeParse({ workspaceId: UUID_1, title: 'Enforce SAML' })
        .success,
      true,
    );
    assert.equal(
      McpUpdateRequirementInputSchema.safeParse({ workspaceId: UUID_1, requirementId: UUID_2 })
        .success,
      false,
    );
    assert.equal(
      McpCreateAcceptanceCriterionInputSchema.safeParse({
        workspaceId: UUID_1,
        requirementId: UUID_2,
        text: 'Invalid assertion returns 401.',
      }).success,
      true,
    );
    assert.equal(
      McpUpdateAcceptanceCriterionInputSchema.safeParse({
        workspaceId: UUID_1,
        requirementId: UUID_2,
        criterionId: UUID_3,
      }).success,
      false,
    );
    assert.equal(
      McpBulkCorrectTaskRequirementsInputSchema.safeParse({
        workspaceId: UUID_1,
        taskId: UUID_2,
        requirementIds: [UUID_3],
        action: 'deprecate',
      }).success,
      true,
    );
    assert.equal(
      McpBulkCorrectTaskRequirementsInputSchema.safeParse({
        workspaceId: UUID_1,
        taskId: UUID_2,
        requirementIds: [UUID_3],
        action: 'delete',
      }).success,
      false,
    );
  });

  test('P13b Product Brief, QA Document & Traceability schemas enforce role visibility and strict inputs', () => {
    const ownerCaps = deriveMcpRoleCapabilities([{ role: 'owner' }]);
    const poCaps = deriveMcpRoleCapabilities([{ role: 'po' }]);
    const devCaps = deriveMcpRoleCapabilities([{ role: 'dev' }]);
    const qaCaps = deriveMcpRoleCapabilities([{ role: 'qa' }]);
    const visibilityByName = new Map(MCP_P13B_TOOL_VISIBILITY.map((e) => [e.name, e]));

    assert.equal(MCP_P13B_TOOL_VISIBILITY.length, 5);
    assert.equal(visibilityByName.get('update_product_brief')?.isVisible(poCaps), true);
    assert.equal(visibilityByName.get('update_product_brief')?.isVisible(qaCaps), false);
    assert.equal(visibilityByName.get('create_qa_document')?.isVisible(ownerCaps), true);
    assert.equal(visibilityByName.get('create_qa_document')?.isVisible(qaCaps), true);
    assert.equal(visibilityByName.get('create_qa_document')?.isVisible(poCaps), false);
    assert.equal(visibilityByName.get('add_qa_document_version')?.isVisible(qaCaps), true);
    assert.equal(visibilityByName.get('add_qa_document_version')?.isVisible(poCaps), false);
    assert.equal(visibilityByName.get('create_requirement_test_case')?.isVisible(poCaps), true);
    assert.equal(visibilityByName.get('create_requirement_test_case')?.isVisible(qaCaps), true);
    assert.equal(visibilityByName.get('update_requirement_test_case')?.isVisible(devCaps), false);

    assert.equal(
      McpUpdateProductBriefInputSchema.safeParse({
        workspaceId: UUID_1,
        taskId: UUID_2,
        title: 'Checkout Brief',
        contentMarkdown: '# Overview\nIdempotent retry.',
      }).success,
      true,
    );
    assert.equal(
      McpCreateQaDocumentInputSchema.safeParse({
        workspaceId: UUID_1,
        title: 'Test Plan v1',
        docType: 'product_brief',
        contentMarkdown: '# Plan',
      }).success,
      false,
    );
    assert.equal(
      McpCreateQaDocumentInputSchema.safeParse({
        workspaceId: UUID_1,
        title: 'Test Plan v1',
        docType: 'test_plan',
        contentMarkdown: '   ',
      }).success,
      false,
    );
    assert.equal(
      McpAddQaDocumentVersionInputSchema.safeParse({
        workspaceId: UUID_1,
        documentId: UUID_2,
        contentMarkdown: '# Updated plan',
      }).success,
      true,
    );
    assert.equal(
      McpCreateRequirementTestCaseInputSchema.safeParse({
        workspaceId: UUID_1,
        requirementId: UUID_2,
        title: '   ',
      }).success,
      false,
    );
    assert.equal(
      McpUpdateRequirementTestCaseInputSchema.safeParse({
        workspaceId: UUID_1,
        testCaseId: UUID_2,
        status: 'passed',
        executionDetails: 'Verified on staging.',
      }).success,
      true,
    );
  });

  test('P14 QA Test Case version AC schema enforces QA-only visibility and exclusion reason rules', () => {
    const ownerCaps = deriveMcpRoleCapabilities([{ role: 'owner' }]);
    const poCaps = deriveMcpRoleCapabilities([{ role: 'po' }]);
    const devCaps = deriveMcpRoleCapabilities([{ role: 'dev' }]);
    const qaCaps = deriveMcpRoleCapabilities([{ role: 'qa' }]);

    assert.equal(MCP_P14_TOOL_VISIBILITY.length, 1);
    assert.equal(MCP_P14_TOOL_VISIBILITY[0]?.isVisible(qaCaps), true);
    assert.equal(MCP_P14_TOOL_VISIBILITY[0]?.isVisible(ownerCaps), false);
    assert.equal(MCP_P14_TOOL_VISIBILITY[0]?.isVisible(poCaps), false);
    assert.equal(MCP_P14_TOOL_VISIBILITY[0]?.isVisible(devCaps), false);

    assert.equal(
      McpUpdateTestCaseVersionAcInputSchema.safeParse({
        workspaceId: UUID_1,
        testCaseId: UUID_2,
        testCaseVersionId: UUID_3,
        mappings: [{ acceptanceCriterionId: UUID_1, mappingStatus: 'mapped' }],
      }).success,
      true,
    );
    assert.equal(
      McpUpdateTestCaseVersionAcInputSchema.safeParse({
        workspaceId: UUID_1,
        testCaseId: UUID_2,
        testCaseVersionId: UUID_3,
        mappings: [{ acceptanceCriterionId: UUID_1, mappingStatus: 'excluded' }],
      }).success,
      false,
    );
    assert.equal(
      McpUpdateTestCaseVersionAcInputSchema.safeParse({
        workspaceId: UUID_1,
        testCaseId: UUID_2,
        testCaseVersionId: UUID_3,
        mappings: [],
      }).success,
      false,
    );
  });

  test('P15 personal capacity & notification write schemas enforce K9=a, K4 visibility, and strict inputs', () => {
    const ownerCaps = deriveMcpRoleCapabilities([{ role: 'owner' }]);
    const poCaps = deriveMcpRoleCapabilities([{ role: 'po' }]);
    const devCaps = deriveMcpRoleCapabilities([{ role: 'dev' }]);
    const qaCaps = deriveMcpRoleCapabilities([{ role: 'qa' }]);
    const supportCaps = deriveMcpRoleCapabilities([{ role: 'support' }]);
    const archivedCaps = deriveMcpRoleCapabilities([{ role: 'owner', archived: true }]);

    assert.equal(MCP_P15_TOOL_VISIBILITY.length, 4);
    assert.equal(MCP_WRITE_TOOL_VISIBILITY.length, 69);
    for (const caps of [ownerCaps, poCaps, devCaps, qaCaps]) {
      assert.equal(
        MCP_P15_TOOL_VISIBILITY.every((entry) => entry.isVisible(caps)),
        true,
      );
    }
    assert.equal(
      MCP_P15_TOOL_VISIBILITY.some((entry) => entry.isVisible(supportCaps) || entry.isVisible(archivedCaps)),
      false,
    );

    assert.equal(McpUpdateMyCapacityInputSchema.safeParse({ weeklyPoints: 20 }).success, true);
    assert.equal(McpUpdateMyCapacityInputSchema.safeParse({ weeklyPoints: null }).success, true);
    assert.equal(
      McpUpdateMyCapacityInputSchema.safeParse({ weeklyPoints: 20, userId: UUID_1 }).success,
      false,
    );
    assert.equal(
      McpAddMyTimeOffInputSchema.safeParse({ startDate: '2026-12-22', endDate: '2026-12-24' })
        .success,
      true,
    );
    assert.equal(
      McpAddMyTimeOffInputSchema.safeParse({
        startDate: '2026-12-24',
        endDate: '2026-12-22',
      }).success,
      false,
    );
    assert.equal(
      McpAddMyTimeOffInputSchema.safeParse({
        startDate: '2026-12-22',
        endDate: '2026-12-24',
        reason: 'Vacation',
      }).success,
      false,
    );
    assert.equal(
      McpMarkNotificationReadInputSchema.safeParse({ notificationId: UUID_1 }).success,
      true,
    );
    assert.equal(
      McpMarkAllNotificationsReadInputSchema.safeParse({ workspaceId: UUID_1 }).success,
      true,
    );
    assert.equal(
      McpMarkAllNotificationsReadInputSchema.safeParse({ extra: true }).success,
      false,
    );
  });

  test('P16 ticket write schemas enforce K4 visibility (ADR-049), AI-021 reportedAt, and domain refinements', () => {
    const ownerCaps = deriveMcpRoleCapabilities([{ role: 'owner' }]);
    const qaCaps = deriveMcpRoleCapabilities([{ role: 'qa' }]);
    const supportCaps = deriveMcpRoleCapabilities([{ role: 'support' }]);
    const poCaps = deriveMcpRoleCapabilities([{ role: 'po' }]);
    const devCaps = deriveMcpRoleCapabilities([{ role: 'dev' }]);
    const archivedSupportCaps = deriveMcpRoleCapabilities([{ role: 'support', archived: true }]);

    assert.equal(MCP_P16_TOOL_VISIBILITY.length, 5);
    assert.equal(MCP_WRITE_TOOL_VISIBILITY.length, 69);

    const namesFor = (caps: ReturnType<typeof deriveMcpRoleCapabilities>) =>
      MCP_P16_TOOL_VISIBILITY.filter((entry) => entry.isVisible(caps)).map((entry) => entry.name);

    assert.deepEqual(namesFor(ownerCaps), [
      'create_ticket',
      'update_ticket_status',
      'add_ticket_note',
      'convert_ticket_to_bug',
      'link_ticket_bug',
    ]);
    assert.deepEqual(namesFor(qaCaps), namesFor(ownerCaps));
    assert.deepEqual(namesFor(supportCaps), [
      'create_ticket',
      'update_ticket_status',
      'add_ticket_note',
    ]);
    assert.deepEqual(namesFor(poCaps), []);
    assert.deepEqual(namesFor(devCaps), []);
    assert.deepEqual(namesFor(archivedSupportCaps), []);

    assert.deepEqual(
      findAgentForbiddenInputFields(Object.keys(McpCreateTicketInputSchema.shape)),
      [],
    );
    assert.equal(
      McpCreateTicketInputSchema.safeParse({
        workspaceId: UUID_1,
        title: 'Checkout gagal',
        description: 'Error 500 saat bayar',
        severity: 'high',
        channel: 'whatsapp',
        reportedAt: ISO_TS,
        reporterName: 'Budi',
        customerRef: 'CUS-100',
      }).success,
      true,
    );
    assert.equal(
      McpCreateTicketInputSchema.safeParse({
        workspaceId: UUID_1,
        title: 'Checkout gagal',
        description: 'Error 500 saat bayar',
        severity: 'high',
        channel: 'whatsapp',
        receivedAt: ISO_TS,
        reporterName: 'Budi',
      }).success,
      false,
    );
    assert.equal(
      McpUpdateTicketStatusInputSchema.safeParse({
        workspaceId: UUID_1,
        number: 1,
        status: 'closed',
      }).success,
      false,
    );
    assert.equal(
      McpUpdateTicketStatusInputSchema.safeParse({
        workspaceId: UUID_1,
        number: 1,
        status: 'closed',
        closeReason: 'Duplikat',
      }).success,
      true,
    );
    assert.equal(
      McpConvertTicketToBugInputSchema.safeParse({
        workspaceId: UUID_1,
        number: 1,
        featureTaskId: UUID_2,
        useProductionFixes: true,
        severity: 'high',
        scope: 'in_scope',
        assigneeId: UUID_3,
      }).success,
      false,
    );
    assert.equal(
      McpConvertTicketToBugInputSchema.safeParse({
        workspaceId: UUID_1,
        number: 1,
        useProductionFixes: true,
        severity: 'high',
        scope: 'in_scope',
        assigneeId: UUID_3,
      }).success,
      true,
    );
    assert.equal(
      McpLinkTicketBugInputSchema.safeParse({
        workspaceId: UUID_1,
        number: 1,
        bugId: UUID_2,
      }).success,
      true,
    );
    assert.equal(
      McpAddTicketNoteInputSchema.safeParse({
        workspaceId: UUID_1,
        number: 1,
        kind: 'note',
        body: 'Sedang dicek CS',
      }).success,
      true,
    );
  });

  test('QA-KPI-DATA KD-P2 write schemas enforce AI-021, escape-cause rules, and K4 visibility', () => {
    const ownerCaps = deriveMcpRoleCapabilities([{ role: 'owner' }]);
    const qaCaps = deriveMcpRoleCapabilities([{ role: 'qa' }]);
    const poCaps = deriveMcpRoleCapabilities([{ role: 'po' }]);
    const devCaps = deriveMcpRoleCapabilities([{ role: 'dev' }]);
    const supportCaps = deriveMcpRoleCapabilities([{ role: 'support' }]);

    assert.equal(MCP_KPI_DATA_P2_TOOL_VISIBILITY.length, 3);
    assert.equal(MCP_WRITE_TOOL_VISIBILITY.length, 69);

    const namesFor = (caps: ReturnType<typeof deriveMcpRoleCapabilities>) =>
      MCP_KPI_DATA_P2_TOOL_VISIBILITY.filter((entry) => entry.isVisible(caps)).map(
        (entry) => entry.name,
      );

    assert.deepEqual(namesFor(qaCaps), [
      'update_bug_kpi_fields',
      'mark_prd_received',
      'mark_prd_reviewed',
    ]);
    assert.deepEqual(namesFor(ownerCaps), ['update_bug_kpi_fields']);
    assert.deepEqual(namesFor(poCaps), []);
    assert.deepEqual(namesFor(devCaps), []);
    assert.deepEqual(namesFor(supportCaps), []);

    assert.deepEqual(
      findAgentForbiddenInputFields(Object.keys(McpUpdateBugKpiFieldsInputSchema._def.schema.shape)),
      [],
    );
    assert.deepEqual(
      findAgentForbiddenInputFields(Object.keys(McpMarkPrdMilestoneInputSchema.shape)),
      [],
    );
    assert.equal(
      McpMarkPrdMilestoneInputSchema.safeParse({
        workspaceId: UUID_1,
        featureTaskId: UUID_2,
        receivedAt: ISO_TS,
      }).success,
      false,
    );
    assert.equal(
      McpUpdateBugKpiFieldsInputSchema.safeParse({
        workspaceId: UUID_1,
        bugId: UUID_2,
        escapeCause: 'no_test_case',
      }).success,
      false,
    );
    assert.equal(
      McpUpdateBugKpiFieldsInputSchema.safeParse({
        workspaceId: UUID_1,
        bugId: UUID_2,
        escapeCause: 'no_test_case',
        followUpTestCaseId: UUID_3,
        affectedUserCount: 12,
      }).success,
      true,
    );
    assert.equal(
      McpUpdateBugKpiFieldsInputSchema.safeParse({
        workspaceId: UUID_1,
        bugId: UUID_2,
        escapeCause: 'other',
      }).success,
      false,
    );
    assert.equal(
      McpUpdateBugKpiFieldsInputSchema.safeParse({
        workspaceId: UUID_1,
        bugId: UUID_2,
        affectedUserCount: 5,
      }).success,
      false,
    );
  });
});
