import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../../../app.js';
import {
  BugActivityModel,
  BugModel,
  FeaturePrdQaMilestoneModel,
  NotificationOutboxModel,
  RequirementModel,
  TaskActivityModel,
  TaskModel,
  TaskRequirementModel,
  TestCaseModel,
  TestCaseRequirementModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { sequelize } from '../../../db/sequelize.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';
import { assertProductionBugFollowUpComplete } from '../internal/bugValidation.js';
import {
  markPrdReceivedMcp,
  markPrdReviewedMcp,
  updateBugKpiFieldsMcp,
} from '../../mcp/mcpWriteService.js';

/**
 * QA-KPI-DATA KD-P2 (ADR-054, QA-012, AI-021, DATA-007) against PostgreSQL:
 * - Production/user_ticket Bug escape follow-up fields, source CHECK, Feature TC scoping, and
 *   verified-blocking guard (AC-4.1–AC-4.3).
 * - Server-stamped PRD QA milestones by QA + reason-audited Owner/Admin corrections (AC-5.1–AC-5.3).
 * - MCP tools `update_bug_kpi_fields`, `mark_prd_received`, `mark_prd_reviewed` with agent audit (AC-7.1–AC-7.2).
 */
describe('QA-KPI-DATA KD-P2 HTTP API & MCP Integration Tests', () => {
  let server: Server;
  let baseUrl = '';
  let workspace: WorkspaceModel;
  let featureA: TaskModel;
  let featureB: TaskModel;
  let reqA: RequirementModel;
  let reqB: RequirementModel;
  let tcA: TestCaseModel;
  let tcB: TestCaseModel;
  let prodBug: BugModel;
  let ticketBug: BugModel;
  let qaBug: BugModel;

  const users: Record<'owner' | 'admin' | 'po' | 'qa' | 'dev', UserModel> = {} as never;
  const cookies: Record<keyof typeof users, string> = {} as never;

  async function authCookie(user: UserModel): Promise<string> {
    const sid = await sessionManager.createSession(user.id, 'QaKpiDataP2', '127.0.0.1');
    const token = signToken({ userId: user.id, email: user.email, role: user.role, sessionId: sid });
    return `${accessTokenCookieName}=${token}`;
  }

  async function api(
    method: 'GET' | 'POST' | 'PUT',
    path: string,
    cookie: string,
    body?: Record<string, unknown>,
  ): Promise<{ status: number; json: Record<string, unknown> }> {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    return { status: res.status, json: text ? (JSON.parse(text) as Record<string, unknown>) : {} };
  }

  before(async () => {
    await sequelize.authenticate();
    server = createApp().listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const port = (server.address() as AddressInfo).port;
    baseUrl = `http://127.0.0.1:${port}/v1`;

    const stamp = Date.now();
    const roles: Array<keyof typeof users> = ['owner', 'admin', 'po', 'qa', 'dev'];
    await Promise.all(
      roles.map(async (role) => {
        users[role] = await UserModel.create({
          email: `qa_kpi_p2_${role}_${stamp}@example.com`,
          passwordHash: 'hash',
          name: `KD-P2 ${role.toUpperCase()}`,
          role,
        });
        cookies[role] = await authCookie(users[role]);
      }),
    );

    workspace = await WorkspaceModel.create({
      name: `KD-P2 Workspace ${stamp}`,
      slug: `kd-p2-${stamp}`,
      ownerId: users.owner.id,
    });

    await WorkspaceMemberModel.bulkCreate(
      roles.map((role) => ({ workspaceId: workspace.id, userId: users[role].id, role })),
    );

    [featureA, featureB] = await Promise.all([
      TaskModel.create({
        workspaceId: workspace.id,
        title: 'KD-P2 Feature A',
        description: 'Checkout',
        status: 'in_progress',
        reporterId: users.po.id,
      }),
      TaskModel.create({
        workspaceId: workspace.id,
        title: 'KD-P2 Feature B',
        description: 'Reporting',
        status: 'in_progress',
        reporterId: users.po.id,
      }),
    ]);

    // Assign QA a subtask on Feature A to satisfy AUTH-013 (ADR-043) while keeping Feature B off-limits.
    await TaskModel.create({
      workspaceId: workspace.id,
      parentTaskId: featureA.id,
      deliveryArea: 'qa',
      title: 'QA Review Feature A',
      description: 'Review PRD and test cases',
      status: 'todo',
      assigneeId: users.qa.id,
      reporterId: users.po.id,
    });

    [reqA, reqB] = await Promise.all([
      RequirementModel.create({
        workspaceId: workspace.id,
        code: `KD2A-${stamp % 10000}`,
        title: 'Req Feature A',
        description: 'Desc A',
        createdBy: users.po.id,
      }),
      RequirementModel.create({
        workspaceId: workspace.id,
        code: `KD2B-${stamp % 10000}`,
        title: 'Req Feature B',
        description: 'Desc B',
        createdBy: users.po.id,
      }),
    ]);

    await TaskRequirementModel.bulkCreate([
      { workspaceId: workspace.id, taskId: featureA.id, requirementId: reqA.id, linkedBy: users.po.id },
      { workspaceId: workspace.id, taskId: featureB.id, requirementId: reqB.id, linkedBy: users.po.id },
    ]);

    [tcA, tcB] = await Promise.all([
      TestCaseModel.create({
        workspaceId: workspace.id,
        title: 'TC Feature A',
        steps: ['Step 1'],
        status: 'active',
        createdBy: users.qa.id,
      }),
      TestCaseModel.create({
        workspaceId: workspace.id,
        title: 'TC Feature B',
        steps: ['Step 1'],
        status: 'active',
        createdBy: users.qa.id,
      }),
    ]);

    await TestCaseRequirementModel.bulkCreate([
      { workspaceId: workspace.id, testCaseId: tcA.id, requirementId: reqA.id, linkedBy: users.qa.id },
      { workspaceId: workspace.id, testCaseId: tcB.id, requirementId: reqB.id, linkedBy: users.qa.id },
    ]);

    [prodBug, ticketBug, qaBug] = await Promise.all([
      BugModel.create({
        workspaceId: workspace.id,
        featureTaskId: featureA.id,
        requirementId: reqA.id,
        title: 'Production escape bug',
        severity: 'critical',
        scope: 'in_scope',
        environment: 'production',
        source: 'production',
        status: 'resolved',
        resolvedAt: new Date(),
        reproductionDetails: 'Fails in prod',
        createdBy: users.qa.id,
        assigneeId: users.dev.id,
      }),
      BugModel.create({
        workspaceId: workspace.id,
        featureTaskId: featureA.id,
        requirementId: null,
        title: 'User ticket bug',
        severity: 'high',
        scope: 'in_scope',
        environment: 'production',
        source: 'user_ticket',
        status: 'open',
        reproductionDetails: 'Customer report',
        createdBy: users.qa.id,
        assigneeId: users.dev.id,
      }),
      BugModel.create({
        workspaceId: workspace.id,
        featureTaskId: featureA.id,
        requirementId: reqA.id,
        title: 'Staging QA bug',
        severity: 'medium',
        scope: 'in_scope',
        environment: 'staging',
        source: 'qa_test',
        status: 'open',
        reproductionDetails: 'Staging issue',
        createdBy: users.qa.id,
        assigneeId: users.dev.id,
      }),
    ]);
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    if (workspace?.id) {
      await NotificationOutboxModel.destroy({ where: { workspaceId: workspace.id }, force: true });
      await FeaturePrdQaMilestoneModel.destroy({ where: { workspaceId: workspace.id }, force: true });
      await BugActivityModel.destroy({ where: { workspaceId: workspace.id }, force: true });
      await BugModel.destroy({ where: { workspaceId: workspace.id }, force: true });
      await TestCaseRequirementModel.destroy({ where: { workspaceId: workspace.id }, force: true });
      await TestCaseModel.destroy({ where: { workspaceId: workspace.id }, force: true });
      await TaskRequirementModel.destroy({ where: { workspaceId: workspace.id }, force: true });
      await RequirementModel.destroy({ where: { workspaceId: workspace.id }, force: true });
      await TaskActivityModel.destroy({ where: { workspaceId: workspace.id }, force: true });
      await TaskModel.destroy({ where: { workspaceId: workspace.id }, force: true });
      await WorkspaceMemberModel.unscoped().destroy({ where: { workspaceId: workspace.id }, force: true });
      await WorkspaceModel.destroy({ where: { id: workspace.id }, force: true });
    }
    const userIds = Object.values(users).map((u) => u?.id).filter(Boolean);
    if (userIds.length > 0) {
      await UserModel.destroy({ where: { id: userIds }, force: true });
    }
    await sequelize.close();
  });

  test('AC-4.1/4.2/4.3: production follow-up validation, Feature TC scoping, DB CHECK, and verified block', async () => {
    // Non-production Bug rejected (400)
    const nonProd = await api(
      'PUT',
      `/workspaces/${workspace.id}/bugs/${qaBug.id}/production-follow-up`,
      cookies.qa,
      { escapeCause: 'outside_qa_scope', affectedUserCount: 3 },
    );
    assert.equal(nonProd.status, 400);

    // PO and Dev rejected (403)
    const devAttempt = await api(
      'PUT',
      `/workspaces/${workspace.id}/bugs/${prodBug.id}/production-follow-up`,
      cookies.dev,
      { escapeCause: 'outside_qa_scope' },
    );
    assert.equal(devAttempt.status, 403);
    const poAttempt = await api(
      'PUT',
      `/workspaces/${workspace.id}/bugs/${prodBug.id}/production-follow-up`,
      cookies.po,
      { escapeCause: 'outside_qa_scope' },
    );
    assert.equal(poAttempt.status, 403);

    // Missing followUpTestCaseId for no_test_case rejected (400)
    const missingTc = await api(
      'PUT',
      `/workspaces/${workspace.id}/bugs/${prodBug.id}/production-follow-up`,
      cookies.qa,
      { escapeCause: 'no_test_case' },
    );
    assert.equal(missingTc.status, 400);

    // Cross-Feature Test Case rejected (400)
    const wrongTc = await api(
      'PUT',
      `/workspaces/${workspace.id}/bugs/${prodBug.id}/production-follow-up`,
      cookies.qa,
      { escapeCause: 'no_test_case', followUpTestCaseId: tcB.id },
    );
    assert.equal(wrongTc.status, 400);

    // Missing note for other rejected (400)
    const missingNote = await api(
      'PUT',
      `/workspaces/${workspace.id}/bugs/${prodBug.id}/production-follow-up`,
      cookies.qa,
      { escapeCause: 'other' },
    );
    assert.equal(missingNote.status, 400);

    // Verified guard blocks incomplete production Bug (CONFLICT) while ignoring qa_test & rejected
    assert.throws(() => assertProductionBugFollowUpComplete(prodBug), /CONFLICT:/);
    assert.doesNotThrow(() => assertProductionBugFollowUpComplete(qaBug));

    // Valid follow-up saves and logs bug_updated activity
    const saved = await api(
      'PUT',
      `/workspaces/${workspace.id}/bugs/${prodBug.id}/production-follow-up`,
      cookies.qa,
      {
        escapeCause: 'no_test_case',
        escapeCauseNote: 'Added checkout timeout case',
        followUpTestCaseId: tcA.id,
        affectedUserCount: 25,
      },
    );
    assert.equal(saved.status, 200);
    const bugJson = saved.json.bug as Record<string, unknown>;
    assert.equal(bugJson.escapeCause, 'no_test_case');
    assert.equal(bugJson.followUpTestCaseId, tcA.id);
    assert.equal(bugJson.affectedUserCount, 25);

    const reloaded = await BugModel.findByPk(prodBug.id);
    assert.ok(reloaded);
    assert.doesNotThrow(() => assertProductionBugFollowUpComplete(reloaded));

    const activity = await BugActivityModel.findOne({
      where: { bugId: prodBug.id, action: 'bug_updated' },
      order: [['createdAt', 'DESC']],
    });
    assert.equal(activity?.metadata?.kind, 'production_follow_up');
    assert.equal(activity?.metadata?.affectedUserCount, 25);

    // DB CHECK rejects follow-up fields on qa_test Bug
    await assert.rejects(() => qaBug.update({ escapeCause: 'outside_qa_scope' }));

    // MCP update_bug_kpi_fields updates user_ticket Bug with agent mcp audit
    const mcpUpdated = await updateBugKpiFieldsMcp(
      users.owner.id,
      {
        workspaceId: workspace.id,
        bugId: ticketBug.id,
        severity: 'critical',
        escapeCause: 'other',
        escapeCauseNote: 'External gateway blip',
        affectedUserCount: 7,
      },
      { clientId: 'kd-p2-test-client' },
    );
    assert.equal(mcpUpdated.severity, 'critical');
    assert.equal(mcpUpdated.escapeCause, 'other');
    assert.equal(mcpUpdated.affectedUserCount, 7);

    const mcpActivity = await BugActivityModel.findOne({
      where: { bugId: ticketBug.id, action: 'bug_updated' },
      order: [['createdAt', 'DESC']],
    });
    assert.equal(mcpActivity?.metadata?.actorType, 'agent');
    assert.equal(mcpActivity?.metadata?.via, 'mcp');
    assert.equal(mcpActivity?.metadata?.clientId, 'kd-p2-test-client');
  });

  test('AC-5.1/5.2/5.3/7.1: PRD QA server-stamped milestones, sequence 409, Owner/Admin correction audit, and MCP tools', async () => {
    // Initially empty (Feature A readable via assigned QA subtask; Feature B denied under AUTH-013)
    const empty = await api(
      'GET',
      `/workspaces/${workspace.id}/features/${featureA.id}/prd-qa`,
      cookies.qa,
    );
    assert.equal(empty.status, 200);
    assert.equal(empty.json.milestone, null);

    const deniedUnassigned = await api(
      'GET',
      `/workspaces/${workspace.id}/features/${featureB.id}/prd-qa`,
      cookies.qa,
    );
    assert.equal(deniedUnassigned.status, 403);

    // Cannot review before received (409)
    const earlyReview = await api(
      'POST',
      `/workspaces/${workspace.id}/features/${featureA.id}/prd-qa/reviewed`,
      cookies.qa,
    );
    assert.equal(earlyReview.status, 409);

    // PO / Owner cannot mark received (403)
    const poReceived = await api(
      'POST',
      `/workspaces/${workspace.id}/features/${featureA.id}/prd-qa/received`,
      cookies.po,
    );
    assert.equal(poReceived.status, 403);
    const ownerReceived = await api(
      'POST',
      `/workspaces/${workspace.id}/features/${featureA.id}/prd-qa/received`,
      cookies.owner,
    );
    assert.equal(ownerReceived.status, 403);

    // QA marks received via MCP (AC-7.1) -> server timestamp + audit
    const received = await markPrdReceivedMcp(
      users.qa.id,
      { workspaceId: workspace.id, featureTaskId: featureA.id },
      { clientId: 'kd-p2-qa-agent' },
    );
    assert.ok(received.milestone?.receivedAt);
    assert.equal(received.milestone?.reviewedAt, null);

    // Duplicate received rejected (409)
    const dupReceived = await api(
      'POST',
      `/workspaces/${workspace.id}/features/${featureA.id}/prd-qa/received`,
      cookies.qa,
    );
    assert.equal(dupReceived.status, 409);

    // QA marks reviewed via MCP -> server timestamp + audit
    const reviewed = await markPrdReviewedMcp(
      users.qa.id,
      { workspaceId: workspace.id, featureTaskId: featureA.id },
      { clientId: 'kd-p2-qa-agent' },
    );
    assert.ok(reviewed.milestone?.reviewedAt);

    // Duplicate reviewed rejected (409)
    const dupReviewed = await api(
      'POST',
      `/workspaces/${workspace.id}/features/${featureA.id}/prd-qa/reviewed`,
      cookies.qa,
    );
    assert.equal(dupReviewed.status, 409);

    // QA and PO cannot correct milestone dates (403)
    const qaCorrect = await api(
      'PUT',
      `/workspaces/${workspace.id}/features/${featureA.id}/prd-qa/correction`,
      cookies.qa,
      {
        field: 'received_at',
        value: '2026-12-01T08:00:00.000Z',
        reason: 'Should be denied',
      },
    );
    assert.equal(qaCorrect.status, 403);

    // Future date rejected (400)
    const futureDate = new Date(Date.now() + 86_400_000).toISOString();
    const futureCorrect = await api(
      'PUT',
      `/workspaces/${workspace.id}/features/${featureA.id}/prd-qa/correction`,
      cookies.owner,
      { field: 'received_at', value: futureDate, reason: 'Future attempt' },
    );
    assert.equal(futureCorrect.status, 400);

    // Owner corrects received_at with mandatory reason -> task_activity records old, new, reason
    const corrected = await api(
      'PUT',
      `/workspaces/${workspace.id}/features/${featureA.id}/prd-qa/correction`,
      cookies.owner,
      {
        field: 'received_at',
        value: '2026-12-01T08:00:00.000Z',
        reason: 'Diterima via email sehari sebelumnya',
      },
    );
    assert.equal(corrected.status, 200);
    const milestone = corrected.json.milestone as { receivedAt: string };
    assert.equal(milestone.receivedAt, '2026-12-01T08:00:00.000Z');

    // reviewed_at < received_at rejected (400)
    const badOrder = await api(
      'PUT',
      `/workspaces/${workspace.id}/features/${featureA.id}/prd-qa/correction`,
      cookies.admin,
      {
        field: 'reviewed_at',
        value: '2026-11-30T08:00:00.000Z',
        reason: 'Invalid order',
      },
    );
    assert.equal(badOrder.status, 400);

    const activities = await TaskActivityModel.findAll({
      where: { taskId: featureA.id },
      order: [['createdAt', 'ASC']],
    });
    const receivedAct = activities.find((a) => a.action === 'prd_qa_received');
    const reviewedAct = activities.find((a) => a.action === 'prd_qa_reviewed');
    const correctedAct = activities.find((a) => a.action === 'prd_qa_milestone_corrected');
    assert.equal(receivedAct?.metadataJson?.via, 'mcp');
    assert.equal(receivedAct?.metadataJson?.actorType, 'agent');
    assert.equal(reviewedAct?.metadataJson?.via, 'mcp');
    assert.equal(correctedAct?.metadataJson?.field, 'received_at');
    assert.equal(correctedAct?.metadataJson?.nextValue, '2026-12-01T08:00:00.000Z');
    assert.equal(correctedAct?.metadataJson?.reason, 'Diterima via email sehari sebelumnya');
  });
});
