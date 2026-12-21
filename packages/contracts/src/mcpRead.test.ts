import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  deriveMcpRoleCapabilities,
  McpGetAcceptanceChecksInputSchema,
  McpGetBugInputSchema,
  McpGetBugRetestHistoryInputSchema,
  McpGetBugTriageOptionsInputSchema,
  McpGetDeliveryTraceInputSchema,
  McpGetEffortBaselineInputSchema,
  McpGetFeatureHandoffsInputSchema,
  McpGetFeatureReadinessInputSchema,
  McpGetLeaderBlockersInputSchema,
  McpGetLeaderFeatureInputSchema,
  McpGetLeaderFlowInputSchema,
  McpGetLeaderPipelineInputSchema,
  McpGetLeaderQualityBoardInputSchema,
  McpGetLeaderTeamReportInputSchema,
  McpGetLeaderTimelineInputSchema,
  McpGetLeaderWorkloadInputSchema,
  McpGetMyCapacityInputSchema,
  McpGetMyWorkReportInputSchema,
  McpGetProductBriefInputSchema,
  McpGetQaAssuranceRolloutInputSchema,
  McpGetQaDocumentInputSchema,
  McpGetRequirementInputSchema,
  McpGetTaskTestExecutionsInputSchema,
  McpGetTestCaseActivityInputSchema,
  McpGetTestCaseVersionAcInputSchema,
  McpGetTicketInputSchema,
  McpGetWorkCalendarInputSchema,
  McpGetWorkspaceInputSchema,
  McpGetWorkspaceTraceabilityInputSchema,
  McpListAcceptanceCriteriaInputSchema,
  McpListBugActivityInputSchema,
  McpListBugsInputSchema,
  McpListFeatureSpecsInputSchema,
  McpListMyBugsInputSchema,
  McpListNotificationsInputSchema,
  McpListQaDocumentsInputSchema,
  McpListQaTestCyclesInputSchema,
  McpListReadinessFindingsInputSchema,
  McpListRequirementTestCasesInputSchema,
  McpListRequirementsInputSchema,
  McpListSpecQuestionsInputSchema,
  McpListSubtasksInputSchema,
  McpListTaskAttachmentsInputSchema,
  McpListTaskLinksInputSchema,
  McpListTasksInputSchema,
  McpListTestCaseVersionsInputSchema,
  McpListTicketsInputSchema,
  McpListWorkspaceActivitiesInputSchema,
  McpValidateTestScopeInputSchema,
} from './mcpRead.js';

describe('MCP P7 read contracts & K4 capability derivation', () => {
  test('deriveMcpRoleCapabilities unions active non-archived roles and grants support tickets only to authorized roles', () => {
    assert.deepEqual(deriveMcpRoleCapabilities([]), {
      hasNonSupportActiveMembership: false,
      hasOnlySupportMembership: false,
      isPlanner: false,
      isDeveloper: false,
      isQa: false,
      isLeader: false,
      canReadSupportTickets: false,
      canLinkTicketBugs: false,
    });

    // Archived memberships never unlock tools
    assert.deepEqual(
      deriveMcpRoleCapabilities([
        { role: 'owner', archived: true },
        { role: 'qa', archived: true },
        { role: 'support', archived: true },
        { role: 'dev', archived: false },
      ]),
      {
        hasNonSupportActiveMembership: true,
        hasOnlySupportMembership: false,
        isPlanner: false,
        isDeveloper: true,
        isQa: false,
        isLeader: false,
        canReadSupportTickets: false,
        canLinkTicketBugs: false,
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
        canReadSupportTickets: true,
        canLinkTicketBugs: true,
      },
    );

    // Owner/Admin unlocks Planner, Leader, and Ticket read + bug link
    assert.deepEqual(deriveMcpRoleCapabilities([{ role: 'admin', archived: false }]), {
      hasNonSupportActiveMembership: true,
      hasOnlySupportMembership: false,
      isPlanner: true,
      isDeveloper: false,
      isQa: false,
      isLeader: true,
      canReadSupportTickets: true,
      canLinkTicketBugs: true,
    });

    // PO alone never sees ticket tools (ADR-049)
    assert.deepEqual(deriveMcpRoleCapabilities([{ role: 'po', archived: false }]), {
      hasNonSupportActiveMembership: true,
      hasOnlySupportMembership: false,
      isPlanner: true,
      isDeveloper: false,
      isQa: false,
      isLeader: false,
      canReadSupportTickets: false,
      canLinkTicketBugs: false,
    });

    // Support-only users receive ONLY ticket read capability (not non-ticket tools or bug linking)
    assert.deepEqual(deriveMcpRoleCapabilities([{ role: 'support', archived: false }]), {
      hasNonSupportActiveMembership: false,
      hasOnlySupportMembership: true,
      isPlanner: false,
      isDeveloper: false,
      isQa: false,
      isLeader: false,
      canReadSupportTickets: true,
      canLinkTicketBugs: false,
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

  test('P11 bug read contracts enforce strict inputs, valid filters, and bounds', () => {
    const wsId = '11111111-1111-4111-8111-111111111111';
    const bugId = '22222222-2222-4222-8222-222222222222';
    const myBugs = McpListMyBugsInputSchema.parse({ scope: 'unset' });
    assert.equal(myBugs.limit, 200);
    assert.equal(McpListMyBugsInputSchema.safeParse({ limit: 501 }).success, false);
    assert.equal(McpListMyBugsInputSchema.safeParse({ unknown: true }).success, false);

    assert.equal(
      McpListBugsInputSchema.safeParse({ workspaceId: wsId, queue: 'assigned_work' }).success,
      true,
    );
    assert.equal(
      McpListBugsInputSchema.safeParse({ workspaceId: wsId, queue: 'invalid' }).success,
      false,
    );

    for (const schema of [
      McpGetBugInputSchema,
      McpGetBugTriageOptionsInputSchema,
      McpGetBugRetestHistoryInputSchema,
      McpListBugActivityInputSchema,
    ]) {
      assert.equal(schema.safeParse({ workspaceId: wsId, bugId }).success, true);
      assert.equal(schema.safeParse({ workspaceId: wsId, bugId, extra: 1 }).success, false);
    }
  });

  test('P12 task, link, and readiness read contracts enforce strict inputs and date filters', () => {
    const wsId = '11111111-1111-4111-8111-111111111111';
    const taskId = '22222222-2222-4222-8222-222222222222';
    const listParsed = McpListTasksInputSchema.parse({ workspaceId: wsId, rootOnly: true });
    assert.equal(listParsed.page, 1);
    assert.equal(listParsed.limit, 50);
    assert.equal(
      McpListTasksInputSchema.safeParse({
        workspaceId: wsId,
        startDate: '2026-12-20',
        endDate: '2026-12-10',
      }).success,
      false,
    );
    assert.equal(
      McpListTasksInputSchema.safeParse({ workspaceId: wsId, extra: true }).success,
      false,
    );

    assert.equal(
      McpGetAcceptanceChecksInputSchema.safeParse({ workspaceId: wsId, taskId }).success,
      true,
    );
    assert.equal(
      McpListTaskLinksInputSchema.safeParse({ workspaceId: wsId, taskId, extra: 1 }).success,
      false,
    );
    assert.equal(
      McpGetFeatureReadinessInputSchema.safeParse({ workspaceId: wsId, featureTaskId: taskId })
        .success,
      true,
    );
    assert.equal(
      McpListReadinessFindingsInputSchema.safeParse({
        workspaceId: wsId,
        featureTaskId: taskId,
        extra: 1,
      }).success,
      false,
    );
    const handoffs = McpGetFeatureHandoffsInputSchema.parse({
      workspaceId: wsId,
      featureTaskId: taskId,
    });
    assert.equal(handoffs.page, 1);
    assert.equal(handoffs.limit, 20);
  });

  test('P13a Feature Spec & Requirement read schemas enforce UUIDs and strictness', () => {
    const wsId = '00000000-0000-4000-8000-000000000001';
    const refId = '00000000-0000-4000-8000-000000000002';

    assert.equal(
      McpListFeatureSpecsInputSchema.safeParse({ workspaceId: wsId, featureTaskId: refId }).success,
      true,
    );
    assert.equal(
      McpListFeatureSpecsInputSchema.safeParse({ workspaceId: wsId, extra: 1 }).success,
      false,
    );
    assert.equal(
      McpListSpecQuestionsInputSchema.safeParse({ workspaceId: wsId, specId: refId }).success,
      true,
    );
    assert.equal(
      McpListRequirementsInputSchema.safeParse({ workspaceId: wsId }).success,
      true,
    );
    assert.equal(
      McpGetRequirementInputSchema.safeParse({ workspaceId: wsId, requirementId: refId }).success,
      true,
    );
    assert.equal(
      McpListAcceptanceCriteriaInputSchema.safeParse({
        workspaceId: wsId,
        requirementId: 'bad',
      }).success,
      false,
    );
  });

  test('P13b Product Brief, QA Document & Traceability read schemas enforce UUIDs and strictness', () => {
    const wsId = '00000000-0000-4000-8000-000000000001';
    const refId = '00000000-0000-4000-8000-000000000002';

    assert.equal(
      McpGetProductBriefInputSchema.safeParse({ workspaceId: wsId, taskId: refId }).success,
      true,
    );
    assert.equal(
      McpGetProductBriefInputSchema.safeParse({ workspaceId: wsId, taskId: refId, extra: 1 })
        .success,
      false,
    );
    assert.equal(
      McpListQaDocumentsInputSchema.safeParse({ workspaceId: wsId, folderId: refId }).success,
      true,
    );
    assert.equal(
      McpListQaDocumentsInputSchema.safeParse({ workspaceId: wsId, folderId: 'bad' }).success,
      false,
    );
    assert.equal(
      McpGetQaDocumentInputSchema.safeParse({ workspaceId: wsId, documentId: refId }).success,
      true,
    );
    assert.equal(
      McpGetWorkspaceTraceabilityInputSchema.safeParse({ workspaceId: wsId }).success,
      true,
    );
    assert.equal(
      McpGetDeliveryTraceInputSchema.safeParse({ workspaceId: wsId, taskId: refId }).success,
      true,
    );
    assert.equal(
      McpListRequirementTestCasesInputSchema.safeParse({
        workspaceId: wsId,
        requirementId: refId,
      }).success,
      true,
    );
    assert.equal(
      McpListRequirementTestCasesInputSchema.safeParse({
        workspaceId: wsId,
        requirementId: 'bad',
      }).success,
      false,
    );
  });

  test('P14 QA Test Management read schemas enforce UUIDs, requirementIds bounds, and strictness', () => {
    const wsId = '00000000-0000-4000-8000-000000000001';
    const refId = '00000000-0000-4000-8000-000000000002';
    const verId = '00000000-0000-4000-8000-000000000003';

    assert.equal(
      McpListQaTestCyclesInputSchema.safeParse({ workspaceId: wsId, featureTaskId: refId }).success,
      true,
    );
    assert.equal(
      McpListQaTestCyclesInputSchema.safeParse({
        workspaceId: wsId,
        featureTaskId: refId,
        qaSubtaskId: verId,
        extra: 1,
      }).success,
      false,
    );
    assert.equal(
      McpGetTestCaseVersionAcInputSchema.safeParse({
        workspaceId: wsId,
        testCaseId: refId,
        testCaseVersionId: verId,
      }).success,
      true,
    );
    assert.equal(
      McpGetTestCaseActivityInputSchema.safeParse({ workspaceId: wsId, testCaseId: refId }).success,
      true,
    );
    assert.equal(
      McpValidateTestScopeInputSchema.safeParse({
        workspaceId: wsId,
        requirementIds: [refId],
      }).success,
      true,
    );
    assert.equal(
      McpValidateTestScopeInputSchema.safeParse({
        workspaceId: wsId,
        requirementIds: [],
      }).success,
      false,
    );
  });

  test('P15 Leader Hub, Workspace Operational & Personal read schemas enforce strict inputs', () => {
    const wsId = '00000000-0000-4000-8000-000000000001';
    const refId = '00000000-0000-4000-8000-000000000002';

    assert.equal(
      McpGetLeaderFlowInputSchema.safeParse({ workspaceIds: [wsId], timeframe: 'quarter' })
        .success,
      true,
    );
    assert.equal(
      McpGetLeaderQualityBoardInputSchema.safeParse({ workspaceIds: ['bad'] }).success,
      false,
    );
    assert.equal(McpGetLeaderWorkloadInputSchema.safeParse({ weeks: 8 }).success, true);
    assert.equal(McpGetLeaderWorkloadInputSchema.safeParse({ weeks: 6 }).success, false);
    assert.equal(McpGetLeaderBlockersInputSchema.safeParse({}).success, true);
    assert.equal(McpGetLeaderFeatureInputSchema.safeParse({ featureId: refId }).success, true);
    assert.equal(
      McpGetLeaderTeamReportInputSchema.safeParse({
        period: 'monthly',
        date: '2026-12-01',
      }).success,
      true,
    );
    assert.equal(McpGetEffortBaselineInputSchema.safeParse({ workspaceId: wsId }).success, true);
    assert.equal(McpGetWorkspaceInputSchema.safeParse({ workspaceId: wsId }).success, true);
    assert.equal(
      McpListWorkspaceActivitiesInputSchema.safeParse({
        workspaceId: wsId,
        entityType: 'task',
        startDate: '2026-12-01',
        endDate: '2026-12-10',
        page: 1,
        limit: 20,
      }).success,
      true,
    );
    assert.equal(
      McpListWorkspaceActivitiesInputSchema.safeParse({
        workspaceId: wsId,
        startDate: '2026-12-10',
        endDate: '2026-12-01',
      }).success,
      false,
    );
    assert.equal(
      McpGetQaAssuranceRolloutInputSchema.safeParse({ workspaceId: wsId }).success,
      true,
    );
    assert.equal(McpGetWorkCalendarInputSchema.safeParse({ workspaceId: wsId }).success, true);
    assert.equal(
      McpListTaskAttachmentsInputSchema.safeParse({ workspaceId: wsId, taskId: refId }).success,
      true,
    );
    assert.equal(McpGetMyCapacityInputSchema.safeParse({}).success, true);
    assert.equal(McpGetMyCapacityInputSchema.safeParse({ userId: refId }).success, false);
    assert.equal(
      McpListNotificationsInputSchema.safeParse({ unreadOnly: true, limit: 10 }).success,
      true,
    );
    assert.equal(McpListNotificationsInputSchema.safeParse({ limit: 101 }).success, false);

    assert.equal(
      McpListTicketsInputSchema.safeParse({
        workspaceId: wsId,
        view: 'all',
        status: 'in_review',
        severity: 'high',
        channel: 'whatsapp',
        q: 'login',
      }).success,
      true,
    );
    assert.equal(
      McpListTicketsInputSchema.safeParse({ workspaceId: wsId, extra: true }).success,
      false,
    );
    assert.equal(McpGetTicketInputSchema.safeParse({ workspaceId: wsId, number: 1 }).success, true);
    assert.equal(
      McpGetTicketInputSchema.safeParse({ workspaceId: wsId, number: 0 }).success,
      false,
    );
  });
});
