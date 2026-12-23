import assert from 'node:assert';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import type {
  LeaderQueueItem,
  ReadinessSnapshotV2,
  RoleAwareWorkQueue,
  WorkQueueBucketCode,
} from '@qlick/contracts';
import { FeatureHandoffPageSchema, RoleAwareWorkQueueSchema } from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  BugModel,
  BugResolutionEventModel,
  FeatureReadinessBaselineModel,
  QaSignOffModel,
  QaDocumentModel,
  QaDocumentVersionModel,
  QaTestCycleModel,
  ReleaseDecisionModel,
  RequirementModel,
  TaskCommentMentionModel,
  TaskCommentModel,
  TaskModel,
  TaskRequirementModel,
  TestCaseModel,
  TestCaseRequirementModel,
  TestCaseVersionModel,
  TestResultModel,
  TestRunModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';
import { getLeaderWorkload } from '../../leader/workload.js';

describe('Role-aware My Tasks queue HTTP/PostgreSQL integration (AGY-6.1)', () => {
  let server: Server;
  let baseUrl: string;
  let owner: UserModel;
  let po: UserModel;
  let dev: UserModel;
  let qa: UserModel;
  let outsider: UserModel;
  let workspaceA: WorkspaceModel;
  let workspaceB: WorkspaceModel;
  let requirementFeature: TaskModel;
  let timelineFeature: TaskModel;
  let releaseFeature: TaskModel;
  let signOffFeature: TaskModel;
  let deliveryFeature: TaskModel;
  let assignedSubtask: TaskModel;
  let blockedSubtask: TaskModel;
  let qaSubtask: TaskModel;
  let reviewSubtask: TaskModel;
  let devBug: BugModel;
  let resolvedBug: BugModel;
  let actionableRetestBug: BugModel;
  let poCookie: string;
  let devCookie: string;
  let qaCookie: string;
  let outsiderCookie: string;

  async function authCookie(user: UserModel): Promise<string> {
    const sessionId = await sessionManager.createSession(
      user.id,
      'WorkQueueIntegration',
      '127.0.0.1',
    );
    const token = signToken({ userId: user.id, email: user.email, role: user.role, sessionId });
    return `${accessTokenCookieName}=${token}`;
  }

  function snapshot(feature: TaskModel): ReadinessSnapshotV2 {
    const capturedAt = new Date().toISOString();
    return {
      schemaVersion: 2,
      capturedAt,
      featureTask: {
        id: feature.id,
        title: feature.title,
        status: feature.status,
        updatedAt: feature.updatedAt.toISOString(),
      },
      subtasks: { total: 0, completed: 0 },
      development: { total: 0, completed: 0 },
      requirements: { total: 1, coveredByActiveTestCases: 1 },
      testExecution: {
        totalTestCases: 1,
        passed: 1,
        failed: 0,
        blocked: 0,
        skipped: 0,
        unexecuted: 0,
      },
      bugs: {
        total: 0,
        open: 0,
        inProgress: 0,
        resolved: 0,
        verified: 0,
        reopened: 0,
        criticalOrHighUnverified: 0,
      },
      qaSignOff: null,
      evaluation: {
        ready: false,
        failedGateCodes: ['qa_sign_off'],
        gates: [
          {
            code: 'requirement_coverage',
            label: 'Requirement coverage',
            status: 'passed',
            reason: 'Requirement is covered.',
          },
          {
            code: 'latest_test_results',
            label: 'Latest Test Run results',
            status: 'passed',
            reason: 'Latest result passed.',
          },
          {
            code: 'critical_high_bugs',
            label: 'Critical/High bugs',
            status: 'passed',
            reason: 'No release-blocking Bugs remain.',
          },
          {
            code: 'development_completion',
            label: 'Development completion',
            status: 'passed',
            reason: 'Development is complete.',
          },
          {
            code: 'qa_sign_off',
            label: 'QA Sign-off',
            status: 'failed',
            reason: 'No QA Sign-off is recorded.',
          },
        ],
      },
    };
  }

  function bucketMap(queue: RoleAwareWorkQueue) {
    return new Map(queue.buckets.map((bucket) => [bucket.code, bucket]));
  }

  async function fetchQueue(workspaceId: string, cookie: string) {
    return fetch(`${baseUrl}/workspaces/${workspaceId}/my-work-queue`, {
      headers: { Cookie: cookie },
    });
  }

  before(async () => {
    await sequelize.authenticate();
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address();
        if (typeof address === 'object' && address) baseUrl = `http://localhost:${address.port}/v1`;
        resolve();
      });
    });

    const stamp = Date.now();
    owner = await UserModel.create({
      email: `queue_owner_${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Queue Owner',
      role: 'owner',
    });
    po = await UserModel.create({
      email: `queue_po_${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Queue PO',
      role: 'po',
    });
    dev = await UserModel.create({
      email: `queue_dev_${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Queue Dev',
      role: 'dev',
    });
    qa = await UserModel.create({
      email: `queue_qa_${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Queue QA',
      role: 'qa',
    });
    outsider = await UserModel.create({
      email: `queue_outsider_${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Other Owner',
      role: 'owner',
    });
    workspaceA = await WorkspaceModel.create({
      name: 'Role Queue Workspace A',
      slug: `role-queue-a-${stamp}`,
      ownerId: owner.id,
    });
    workspaceB = await WorkspaceModel.create({
      name: 'Role Queue Workspace B',
      slug: `role-queue-b-${stamp}`,
      ownerId: outsider.id,
    });
    await WorkspaceMemberModel.bulkCreate([
      { workspaceId: workspaceA.id, userId: owner.id, role: 'owner' },
      { workspaceId: workspaceA.id, userId: po.id, role: 'po' },
      { workspaceId: workspaceA.id, userId: dev.id, role: 'dev' },
      { workspaceId: workspaceA.id, userId: qa.id, role: 'qa' },
      { workspaceId: workspaceB.id, userId: outsider.id, role: 'owner' },
    ]);

    const scheduled = { startDate: '2099-01-01', dueDate: '2099-01-31' };
    requirementFeature = await TaskModel.create({
      workspaceId: workspaceA.id,
      title: 'Define account recovery Requirement',
      status: 'in_progress',
      priority: 'high',
      reporterId: po.id,
      ...scheduled,
    });
    timelineFeature = await TaskModel.create({
      workspaceId: workspaceA.id,
      title: 'Schedule account recovery delivery',
      status: 'in_progress',
      priority: 'medium',
      reporterId: po.id,
    });
    releaseFeature = await TaskModel.create({
      workspaceId: workspaceA.id,
      title: 'Decide account recovery release',
      status: 'in_review',
      priority: 'urgent',
      reporterId: po.id,
      ...scheduled,
    });
    signOffFeature = await TaskModel.create({
      workspaceId: workspaceA.id,
      title: 'Certify password reset flow',
      status: 'in_review',
      priority: 'high',
      reporterId: po.id,
      ...scheduled,
    });
    deliveryFeature = await TaskModel.create({
      workspaceId: workspaceA.id,
      title: 'Deliver authentication recovery',
      status: 'in_progress',
      priority: 'high',
      reporterId: po.id,
      ...scheduled,
    });

    assignedSubtask = await TaskModel.create({
      workspaceId: workspaceA.id,
      parentTaskId: deliveryFeature.id,
      deliveryArea: 'backend',
      title: 'Implement recovery token API',
      status: 'todo',
      priority: 'high',
      reporterId: po.id,
      assigneeId: dev.id,
      startDate: '2099-01-10',
      dueDate: '2099-01-10',
    });
    blockedSubtask = await TaskModel.create({
      workspaceId: workspaceA.id,
      parentTaskId: deliveryFeature.id,
      deliveryArea: 'frontend',
      title: 'Correct recovery form validation',
      status: 'changes_requested',
      priority: 'urgent',
      reporterId: po.id,
      assigneeId: dev.id,
      reviewNotes: 'Preserve server validation messages.',
      startDate: '2099-01-09',
      dueDate: '2099-01-09',
    });
    qaSubtask = await TaskModel.create({
      workspaceId: workspaceA.id,
      parentTaskId: deliveryFeature.id,
      deliveryArea: 'qa',
      title: 'Execute recovery regression',
      status: 'in_progress',
      priority: 'high',
      reporterId: po.id,
      assigneeId: qa.id,
      startDate: '2099-01-12',
      dueDate: '2099-01-12',
    });
    reviewSubtask = await TaskModel.create({
      workspaceId: workspaceA.id,
      parentTaskId: deliveryFeature.id,
      deliveryArea: 'backend',
      title: 'Review recovery audit trail',
      status: 'in_review',
      priority: 'medium',
      reporterId: po.id,
      assigneeId: dev.id,
      startDate: '2099-01-13',
      dueDate: '2099-01-13',
    });

    const requirement = await RequirementModel.create({
      workspaceId: workspaceA.id,
      code: `REQ-QUEUE-${stamp}`,
      title: 'Account recovery is secure',
      status: 'active',
      createdBy: po.id,
    });
    await TaskRequirementModel.bulkCreate(
      [timelineFeature, releaseFeature, signOffFeature, deliveryFeature].map((feature) => ({
        workspaceId: workspaceA.id,
        taskId: feature.id,
        requirementId: requirement.id,
        linkedBy: po.id,
      })),
    );

    const testCase = await TestCaseModel.create({
      workspaceId: workspaceA.id,
      title: 'Account recovery regression',
      testType: 'e2e',
      status: 'active',
      createdBy: po.id,
    });
    await TestCaseRequirementModel.create({
      workspaceId: workspaceA.id,
      testCaseId: testCase.id,
      requirementId: requirement.id,
      linkedBy: po.id,
    });
    const testCaseVersion = await TestCaseVersionModel.create({
      workspaceId: workspaceA.id,
      testCaseId: testCase.id,
      revision: 1,
      lifecycleStatus: 'active',
      definitionSnapshot: { fixture: 'work-queue-scoped-retest' },
      authoredBy: qa.id,
      publishedBy: po.id,
      publishedAt: new Date(),
    });
    const brief = await QaDocumentModel.create({
      workspaceId: workspaceA.id,
      title: 'Queue scoped retest baseline',
      docType: 'product_brief',
      status: 'approved',
      createdBy: po.id,
      ownerId: po.id,
      currentVersion: 1,
    });
    const briefVersion = await QaDocumentVersionModel.create({
      workspaceId: workspaceA.id,
      documentId: brief.id,
      version: 1,
      title: brief.title,
      contentMarkdown: 'Persisted baseline for the queue integration fixture.',
      createdBy: po.id,
    });
    const baseline = await FeatureReadinessBaselineModel.create({
      workspaceId: workspaceA.id,
      featureTaskId: deliveryFeature.id,
      sequence: 1,
      productBriefVersionId: briefVersion.id,
      snapshot: { schemaVersion: 1, fixture: 'work-queue-scoped-retest' } as any,
      establishedBy: po.id,
    });
    const retestCycle = await QaTestCycleModel.create({
      workspaceId: workspaceA.id,
      featureTaskId: deliveryFeature.id,
      qaSubtaskId: qaSubtask.id,
      readinessBaselineId: baseline.id,
      candidateFingerprint: 'commit:queue-retest-1',
      build: 'recovery-2026.08.22.2',
      environment: 'staging',
      status: 'in_progress',
      ownerQaId: qa.id,
    });
    const contextualRun = await TestRunModel.create({
      workspaceId: workspaceA.id,
      testCaseId: testCase.id,
      featureTaskId: deliveryFeature.id,
      qaSubtaskId: qaSubtask.id,
      testCycleId: retestCycle.id,
      testCaseVersionId: testCaseVersion.id,
      readinessBaselineId: baseline.id,
      candidateFingerprint: retestCycle.candidateFingerprint,
      build: retestCycle.build,
      environment: retestCycle.environment,
      status: 'completed',
      executorId: qa.id,
      completedAt: new Date(),
    });
    const contextualFailedResult = await TestResultModel.create({
      workspaceId: workspaceA.id,
      testRunId: contextualRun.id,
      status: 'failed',
      executorId: qa.id,
      actualResult: 'The resolved defect still needs its formal retest.',
    });
    const run = await TestRunModel.create({
      workspaceId: workspaceA.id,
      testCaseId: testCase.id,
      build: 'recovery-2026.08.22.1',
      environment: 'staging',
      status: 'completed',
      executorId: qa.id,
      completedAt: new Date(),
    });
    const failedResult = await TestResultModel.create({
      workspaceId: workspaceA.id,
      testRunId: run.id,
      status: 'failed',
      executorId: qa.id,
      actualResult: 'Token reuse remained possible.',
    });
    devBug = await BugModel.create({
      workspaceId: workspaceA.id,
      featureTaskId: deliveryFeature.id,
      requirementId: requirement.id,
      testResultId: failedResult.id,
      assigneeId: dev.id,
      title: 'Recovery token can be reused',
      severity: 'critical',
      status: 'open',
      reproductionDetails: 'Complete recovery and replay the token.',
      createdBy: qa.id,
    });
    resolvedBug = await BugModel.create({
      workspaceId: workspaceA.id,
      featureTaskId: deliveryFeature.id,
      requirementId: requirement.id,
      testResultId: failedResult.id,
      assigneeId: dev.id,
      title: 'Recovery audit event omitted IP address',
      severity: 'high',
      status: 'resolved',
      reproductionDetails: 'Complete recovery and inspect the audit event.',
      resolutionNotes: 'Added the request IP address.',
      resolvedAt: new Date(),
      createdBy: qa.id,
    });
    actionableRetestBug = await BugModel.create({
      workspaceId: workspaceA.id,
      featureTaskId: deliveryFeature.id,
      requirementId: requirement.id,
      testResultId: contextualFailedResult.id,
      assigneeId: dev.id,
      title: 'Scoped recovery audit event retest',
      severity: 'high',
      status: 'resolved',
      reproductionDetails: 'Complete recovery and verify the persisted audit event.',
      resolutionNotes: 'The audit event now records the request IP address.',
      resolvedAt: new Date(),
      createdBy: qa.id,
    });
    await BugResolutionEventModel.create({
      workspaceId: workspaceA.id,
      bugId: actionableRetestBug.id,
      sequence: 1,
      candidateFingerprint: retestCycle.candidateFingerprint,
      resolutionNotes: actionableRetestBug.resolutionNotes!,
      resolvedBy: dev.id,
    });

    await QaSignOffModel.create({
      workspaceId: workspaceA.id,
      featureTaskId: releaseFeature.id,
      decision: 'approved',
      notes: 'Regression passed.',
      readinessSnapshot: snapshot(releaseFeature),
      signedBy: qa.id,
    });

    const foreignFeature = await TaskModel.create({
      workspaceId: workspaceB.id,
      title: 'Foreign Workspace Feature',
      status: 'in_progress',
      priority: 'urgent',
      reporterId: outsider.id,
    });
    await TaskModel.create({
      workspaceId: workspaceB.id,
      parentTaskId: foreignFeature.id,
      deliveryArea: 'backend',
      title: 'Foreign Workspace Subtask',
      status: 'todo',
      priority: 'urgent',
      reporterId: outsider.id,
      assigneeId: outsider.id,
    });

    poCookie = await authCookie(po);
    devCookie = await authCookie(dev);
    qaCookie = await authCookie(qa);
    outsiderCookie = await authCookie(outsider);
  });

  after(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    for (const workspace of [workspaceA, workspaceB]) {
      if (!workspace) continue;
      await ReleaseDecisionModel.destroy({ where: { workspaceId: workspace.id } });
      await QaSignOffModel.destroy({ where: { workspaceId: workspace.id } });
      await BugResolutionEventModel.destroy({ where: { workspaceId: workspace.id } });
      await BugModel.destroy({ where: { workspaceId: workspace.id } });
      await TestResultModel.destroy({ where: { workspaceId: workspace.id } });
      await TestRunModel.destroy({ where: { workspaceId: workspace.id } });
      await QaTestCycleModel.destroy({ where: { workspaceId: workspace.id } });
      await FeatureReadinessBaselineModel.destroy({ where: { workspaceId: workspace.id } });
      await QaDocumentVersionModel.destroy({ where: { workspaceId: workspace.id } });
      await QaDocumentModel.destroy({ where: { workspaceId: workspace.id } });
      await TestCaseVersionModel.destroy({ where: { workspaceId: workspace.id } });
      await TestCaseRequirementModel.destroy({ where: { workspaceId: workspace.id } });
      await TestCaseModel.destroy({ where: { workspaceId: workspace.id } });
      await TaskRequirementModel.destroy({ where: { workspaceId: workspace.id } });
      await TaskModel.destroy({ where: { workspaceId: workspace.id }, force: true });
      await RequirementModel.destroy({ where: { workspaceId: workspace.id } });
      await WorkspaceModel.destroy({ where: { id: workspace.id } });
    }
    for (const user of [owner, po, dev, qa, outsider]) {
      if (user) await UserModel.destroy({ where: { id: user.id } });
    }
  });

  test('returns all planner buckets with persisted Requirement, decision, and timeline reasons', async () => {
    const response = await fetchQueue(workspaceA.id, poCookie);
    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { queue: RoleAwareWorkQueue };
    const queue = RoleAwareWorkQueueSchema.parse(body.queue);
    const buckets = bucketMap(queue);

    assert.strictEqual(queue.membershipRole, 'po');
    assert.strictEqual(queue.queueRole, 'planner');
    assert.deepStrictEqual(
      queue.buckets.map((entry) => entry.code),
      [
        'po_requirement_work',
        'po_release_decision',
        'po_timeline_work',
        'waiting_on_others',
      ] satisfies WorkQueueBucketCode[],
    );
    const waiting = buckets.get('waiting_on_others')?.items ?? [];
    const waitingDelivery = waiting.find((item) => item.subjectId === deliveryFeature.id);
    assert.ok(waitingDelivery, 'Feature in Developer hands is listed as waiting');
    assert.strictEqual(waitingDelivery.workState, 'read_only');
    assert.strictEqual(waitingDelivery.nextAction.code, 'view_context');
    assert.deepStrictEqual(waitingDelivery.waitingOn, {
      role: 'developer',
      label: 'Menunggu Developer',
    });
    assert.ok(
      !waiting.some((item) => item.subjectId === requirementFeature.id),
      'Feature with PO work is not duplicated as waiting',
    );
    assert.ok(
      !waiting.some((item) => item.subjectId === releaseFeature.id),
      'Feature with a pending Release Decision is not waiting',
    );
    assert.ok(
      buckets
        .get('po_requirement_work')
        ?.items.some(
          (item) =>
            item.subjectId === requirementFeature.id && item.nextAction.code === 'add_requirement',
        ),
    );
    assert.ok(
      buckets
        .get('po_release_decision')
        ?.items.some(
          (item) =>
            item.subjectId === releaseFeature.id &&
            item.nextAction.code === 'record_release_decision',
        ),
    );
    assert.ok(
      buckets
        .get('po_timeline_work')
        ?.items.some(
          (item) =>
            item.subjectId === timelineFeature.id && item.nextAction.code === 'schedule_feature',
        ),
    );
  });

  test('returns only the Developer own assigned, feedback, and Bug-fix buckets', async () => {
    const response = await fetchQueue(workspaceA.id, devCookie);
    assert.strictEqual(response.status, 200);
    const queue = RoleAwareWorkQueueSchema.parse(
      ((await response.json()) as { queue: RoleAwareWorkQueue }).queue,
    );
    const buckets = bucketMap(queue);

    assert.strictEqual(queue.queueRole, 'developer');
    assert.ok(
      buckets.get('dev_assigned_work')?.items.some((item) => item.subjectId === assignedSubtask.id),
    );
    // UXP-4a: reasons are Indonesian labels, never raw enum values.
    assert.strictEqual(
      buckets.get('dev_assigned_work')?.items.find((item) => item.subjectId === assignedSubtask.id)
        ?.reason,
      'Subtask Backend ini ditugaskan kepada Anda dan belum dikerjakan.',
    );
    assert.strictEqual(
      buckets.get('dev_bug_fix')?.items.find((item) => item.subjectId === devBug.id)?.reason,
      'Bug tingkat kritis ditugaskan kepada Anda dan terbuka.',
    );
    assert.ok(
      buckets
        .get('dev_blocked_work')
        ?.items.some(
          (item) =>
            item.subjectId === blockedSubtask.id &&
            item.reason.includes('Preserve server validation messages'),
        ),
    );
    assert.deepStrictEqual(
      buckets.get('dev_bug_fix')?.items.map((item) => item.subjectId),
      [devBug.id],
    );
    // ADR-038 (P5g-2) adds the Developer/QA "available_to_claim" bucket; no planner/QA bucket leaks.
    assert.ok(
      queue.buckets.every(
        (entry) =>
          entry.code.startsWith('dev_') ||
          entry.code === 'waiting_on_others' ||
          entry.code === 'available_to_claim',
      ),
    );
    assert.ok(
      queue.buckets
        .flatMap((entry) => entry.items)
        .every((item) => item.title !== 'Foreign Workspace Subtask'),
    );
  });

  test('lists Developer work held by QA under "waiting on others" without work actions (AC-4.3)', async () => {
    const response = await fetchQueue(workspaceA.id, devCookie);
    assert.strictEqual(response.status, 200);
    const queue = RoleAwareWorkQueueSchema.parse(
      ((await response.json()) as { queue: RoleAwareWorkQueue }).queue,
    );
    const waiting = bucketMap(queue).get('waiting_on_others');

    assert.deepStrictEqual(
      waiting?.items.map((item) => item.subjectId).sort(),
      [reviewSubtask.id, resolvedBug.id, actionableRetestBug.id].sort(),
    );
    assert.ok(
      waiting?.items.every(
        (item) =>
          item.workState === 'read_only' &&
          item.nextAction.code === 'view_context' &&
          item.waitingOn?.role === 'qa',
      ),
    );
    assert.ok(
      !waiting?.items.some(
        (item) => item.subjectId === assignedSubtask.id || item.subjectId === blockedSubtask.id,
      ),
      'work the Developer still holds must stay in the work buckets',
    );
    const workBuckets = queue.buckets.filter((entry) => entry.code !== 'waiting_on_others');
    assert.ok(
      !workBuckets
        .flatMap((entry) => entry.items)
        .some((item) => item.subjectId === reviewSubtask.id),
    );
  });

  test('returns only capability-scoped QA work and hides sign-off until the QA subtask is done', async () => {
    const response = await fetchQueue(workspaceA.id, qaCookie);
    assert.strictEqual(response.status, 200);
    const queue = RoleAwareWorkQueueSchema.parse(
      ((await response.json()) as { queue: RoleAwareWorkQueue }).queue,
    );
    const buckets = bucketMap(queue);

    assert.strictEqual(queue.queueRole, 'qa');
    // E2E-SDLC-FLOW P2 (K5): QA work is only the QA's own QA subtasks, each opening itself; a
    // Developer subtask in review is no longer a separate card that redirects elsewhere.
    const qaItems = buckets.get('qa_test_work')?.items || [];
    const qaTaskIds = qaItems.map((item) => item.subjectId);
    assert.ok(qaTaskIds.includes(qaSubtask.id));
    assert.ok(!qaTaskIds.includes(reviewSubtask.id));
    const ownQaSubtasks = await TaskModel.findAll({
      where: { workspaceId: workspaceA.id, assigneeId: qa.id, deliveryArea: 'qa' },
    });
    assert.ok(qaTaskIds.every((id) => ownQaSubtasks.some((task) => task.id === id)));
    const qaCard = qaItems.find((item) => item.subjectId === qaSubtask.id);
    assert.strictEqual(qaCard?.title, qaSubtask.title);
    assert.strictEqual(qaCard?.featureTaskId, deliveryFeature.id);
    // ADR-041: no Requirement links on these subtasks, so readiness covers the whole Feature.
    assert.strictEqual(
      qaCard?.reason,
      'Menunggu Developer: 1 dari 3 subtask Developer siap diuji.',
    );
    assert.deepStrictEqual(
      buckets.get('qa_retest_work')?.items.map((item) => item.subjectId),
      [actionableRetestBug.id],
    );
    assert.ok(
      !buckets.get('qa_retest_work')?.items.some((item) => item.subjectId === resolvedBug.id),
    );
    assert.ok(
      !buckets.get('qa_sign_off')?.items.some((item) => item.subjectId === deliveryFeature.id),
      'sign-off card must not duplicate a QA subtask that is still being worked',
    );
    assert.ok(
      !buckets.get('qa_sign_off')?.items.some((item) => item.subjectId === signOffFeature.id),
    );
    assert.ok(
      queue.buckets.flatMap((entry) => entry.items).every((item) => Boolean(item.workState)),
    );
  });

  test('Leader Hub counts the same fixes and retests as Tugas Saya (ROLE-WORKLOAD AC-2.2)', async () => {
    const { members } = await getLeaderWorkload([workspaceA.id], 4);
    const queueOf = (user: UserModel, kind: LeaderQueueItem['kind']) =>
      members
        .find((member) => member.userId === user.id)!
        .queue.filter((item) => item.kind === kind)
        .map((item) => item.id)
        .sort();
    const ownQueue = async (cookie: string, code: string) => {
      const response = await fetchQueue(workspaceA.id, cookie);
      const { queue } = (await response.json()) as { queue: RoleAwareWorkQueue };
      return queue.buckets
        .find((bucket) => bucket.code === code)!
        .items.map((item) => item.subjectId)
        .sort();
    };
    const fixes = await ownQueue(devCookie, 'dev_bug_fix');
    assert.ok(fixes.length > 0);
    assert.deepStrictEqual(queueOf(dev, 'bug'), fixes);
    const returned = await ownQueue(devCookie, 'dev_blocked_work');
    assert.ok(returned.length > 0);
    assert.deepStrictEqual(queueOf(dev, 'returned'), returned);
    // Another resolved Bug has no QA Subtask behind it, so nobody has it as a retest.
    assert.deepStrictEqual(await ownQueue(qaCookie, 'qa_retest_work'), [actionableRetestBug.id]);
    assert.deepStrictEqual(queueOf(qa, 'retest'), [actionableRetestBug.id]);
  });

  test('lists QA work held by Developers under "waiting on others" without work actions (AC-4.3)', async () => {
    const response = await fetchQueue(workspaceA.id, qaCookie);
    assert.strictEqual(response.status, 200);
    const queue = RoleAwareWorkQueueSchema.parse(
      ((await response.json()) as { queue: RoleAwareWorkQueue }).queue,
    );
    const waiting = bucketMap(queue).get('waiting_on_others');

    assert.deepStrictEqual(
      waiting?.items.map((item) => item.subjectId).sort(),
      [devBug.id, blockedSubtask.id].sort(),
    );
    assert.ok(
      waiting?.items.every(
        (item) =>
          item.workState === 'read_only' &&
          item.nextAction.code === 'view_context' &&
          item.waitingOn?.role === 'developer',
      ),
    );
    assert.ok(
      !waiting?.items.some((item) => item.subjectId === resolvedBug.id),
      'a resolved Bug is QA work (retest), not waiting',
    );
  });

  test('shows Developer readiness on the QA subtask card: Feature-wide, then per Requirement (ADR-041)', async () => {
    const second = await TaskModel.create({
      workspaceId: workspaceA.id,
      parentTaskId: deliveryFeature.id,
      deliveryArea: 'frontend',
      title: 'Review recovery screen',
      status: 'in_review',
      priority: 'medium',
      reporterId: po.id,
      assigneeId: dev.id,
      startDate: '2099-01-13',
      dueDate: '2099-01-13',
    });
    const scopedRequirement = await RequirementModel.create({
      workspaceId: workspaceA.id,
      code: `REQ-SCOPE-${Date.now()}`,
      title: 'Recovery screen only',
      status: 'active',
      createdBy: po.id,
    });
    const qaCardReason = async () => {
      const response = await fetchQueue(workspaceA.id, qaCookie);
      const queue = RoleAwareWorkQueueSchema.parse(
        ((await response.json()) as { queue: RoleAwareWorkQueue }).queue,
      );
      const cards = (bucketMap(queue).get('qa_test_work')?.items ?? []).filter(
        (item) => item.featureTaskId === deliveryFeature.id,
      );
      assert.deepStrictEqual(
        cards.map((item) => item.subjectId),
        [qaSubtask.id],
      );
      return cards[0].reason;
    };
    try {
      assert.strictEqual(
        await qaCardReason(),
        'Menunggu Developer: 2 dari 4 subtask Developer siap diuji.',
      );
      // Link the QA subtask and one in-review Developer subtask to the same Requirement: the QA
      // subtask no longer waits for unrelated Developer work.
      await TaskRequirementModel.bulkCreate(
        [qaSubtask.id, second.id].map((taskId) => ({
          workspaceId: workspaceA.id,
          taskId,
          requirementId: scopedRequirement.id,
          linkedBy: po.id,
        })),
      );
      assert.strictEqual(
        await qaCardReason(),
        'Siap diuji: 1 dari 1 subtask Developer untuk requirement subtask ini sudah dikirim ke QA.',
      );
    } finally {
      await TaskRequirementModel.destroy({ where: { requirementId: scopedRequirement.id } });
      await scopedRequirement.destroy({ force: true });
      await second.destroy({ force: true });
    }
  });

  test('shows the handoff sender and latest message on queue items for each role (AC-4.2)', async () => {
    const feedback = await TaskCommentModel.create({
      workspaceId: workspaceA.id,
      taskId: blockedSubtask.id,
      authorId: qa.id,
      handoffKind: 'review_feedback',
      body: 'Pesan error server hilang di form.',
    });
    const ready = await TaskCommentModel.create({
      workspaceId: workspaceA.id,
      taskId: reviewSubtask.id,
      authorId: dev.id,
      handoffKind: 'ready_for_qa',
      body: 'Siap diuji; cek jejak audit pemulihan.',
    });
    const untagged = await TaskCommentModel.create({
      workspaceId: workspaceA.id,
      taskId: reviewSubtask.id,
      authorId: dev.id,
      body: 'Komentar biasa tanpa penanda.',
    });
    try {
      const devQueue = RoleAwareWorkQueueSchema.parse(
        (
          (await (await fetchQueue(workspaceA.id, devCookie)).json()) as {
            queue: RoleAwareWorkQueue;
          }
        ).queue,
      );
      const blocked = bucketMap(devQueue)
        .get('dev_blocked_work')
        ?.items.find((item) => item.subjectId === blockedSubtask.id);
      assert.strictEqual(blocked?.sender?.id, qa.id);
      assert.strictEqual(blocked?.sender?.name, qa.name);
      assert.strictEqual(blocked?.lastMessage?.id, feedback.id);
      assert.strictEqual(blocked?.lastMessage?.threadRootId, feedback.id);
      assert.strictEqual(blocked?.lastMessage?.kind, 'review_feedback');
      assert.strictEqual(blocked?.lastMessage?.body, 'Pesan error server hilang di form.');

      const qaQueue = RoleAwareWorkQueueSchema.parse(
        (
          (await (await fetchQueue(workspaceA.id, qaCookie)).json()) as {
            queue: RoleAwareWorkQueue;
          }
        ).queue,
      );
      // The QA card is the QA subtask; the Developer's "ready for QA" message on a sibling
      // subtask is shown on it as a fresh thread (E2E-SDLC-FLOW P2).
      const card = bucketMap(qaQueue)
        .get('qa_test_work')
        ?.items.find((item) => item.subjectId === qaSubtask.id);
      assert.strictEqual(card?.sender?.id, dev.id);
      assert.strictEqual(card?.lastMessage?.id, ready.id);
      assert.strictEqual(card?.lastMessage?.kind, 'ready_for_qa');
      assert.strictEqual(card?.lastMessage?.threadRootId, null);
      assert.notStrictEqual(
        card?.lastMessage?.id,
        untagged.id,
        'untagged comments are not handoffs',
      );
    } finally {
      await feedback.destroy({ force: true });
      await ready.destroy({ force: true });
      await untagged.destroy({ force: true });
    }
  });

  test('lists the Feature handoff history newest first with pagination and "Untukmu" (AC-4.5)', async () => {
    const at = (minute: number) => new Date(Date.UTC(2099, 0, 1, 0, minute));
    const question = await TaskCommentModel.create({
      workspaceId: workspaceA.id,
      taskId: assignedSubtask.id,
      authorId: qa.id,
      handoffKind: 'question',
      body: 'Apakah token kedaluwarsa dicek?',
      createdAt: at(1),
    });
    const ready = await TaskCommentModel.create({
      workspaceId: workspaceA.id,
      taskId: reviewSubtask.id,
      authorId: dev.id,
      handoffKind: 'ready_for_qa',
      body: 'Siap diuji.',
      createdAt: at(2),
    });
    await TaskCommentMentionModel.create({
      commentId: ready.id,
      userId: qa.id,
      workspaceId: workspaceA.id,
    });
    const answer = await TaskCommentModel.create({
      workspaceId: workspaceA.id,
      taskId: reviewSubtask.id,
      authorId: qa.id,
      parentCommentId: ready.id,
      handoffKind: 'answer',
      body: 'Terima kasih, kucek sekarang.',
      createdAt: at(3),
    });
    const untagged = await TaskCommentModel.create({
      workspaceId: workspaceA.id,
      taskId: reviewSubtask.id,
      authorId: dev.id,
      body: 'Komentar biasa.',
      createdAt: at(4),
    });
    const otherFeature = await TaskCommentModel.create({
      workspaceId: workspaceA.id,
      taskId: releaseFeature.id,
      authorId: qa.id,
      handoffKind: 'question',
      body: 'Feature lain.',
      createdAt: at(5),
    });
    const fetchHandoffs = async (cookie: string, query = '', featureId = deliveryFeature.id) =>
      fetch(`${baseUrl}/workspaces/${workspaceA.id}/features/${featureId}/handoffs${query}`, {
        headers: { Cookie: cookie },
      });
    try {
      const devResponse = await fetchHandoffs(devCookie);
      assert.strictEqual(devResponse.status, 200);
      const devPage = FeatureHandoffPageSchema.parse(await devResponse.json());
      assert.deepStrictEqual(
        devPage.items.map((item) => item.id),
        [answer.id, ready.id, question.id],
      );
      assert.strictEqual(devPage.total, 3);
      assert.deepStrictEqual(
        devPage.items.map((item) => item.forYou),
        [true, false, true],
        'Developer: reply to own message and message on assigned subtask are for them',
      );
      assert.strictEqual(devPage.items[0].author.name, qa.name);
      assert.strictEqual(devPage.items[0].taskTitle, reviewSubtask.title);

      const qaPage = FeatureHandoffPageSchema.parse(await (await fetchHandoffs(qaCookie)).json());
      assert.deepStrictEqual(
        qaPage.items.map((item) => item.forYou),
        [false, true, false],
        'QA: only the mentioned message is for them',
      );

      const second = FeatureHandoffPageSchema.parse(
        await (await fetchHandoffs(devCookie, '?page=2&limit=2')).json(),
      );
      assert.deepStrictEqual(
        second.items.map((item) => item.id),
        [question.id],
      );
      assert.strictEqual(second.total, 3);

      assert.strictEqual((await fetchHandoffs(devCookie, '?limit=500')).status, 400);
      assert.strictEqual((await fetchHandoffs(devCookie, '', assignedSubtask.id)).status, 404);
      assert.strictEqual((await fetchHandoffs(outsiderCookie)).status, 403);
    } finally {
      await TaskCommentMentionModel.destroy({ where: { commentId: ready.id } });
      for (const comment of [answer, ready, question, untagged, otherFeature]) {
        await comment.destroy({ force: true });
      }
    }
  });

  test('falls back to the review notes when no tagged handoff comment exists', async () => {
    const queue = RoleAwareWorkQueueSchema.parse(
      ((await (await fetchQueue(workspaceA.id, devCookie)).json()) as { queue: RoleAwareWorkQueue })
        .queue,
    );
    const blocked = bucketMap(queue)
      .get('dev_blocked_work')
      ?.items.find((item) => item.subjectId === blockedSubtask.id);
    assert.strictEqual(blocked?.lastMessage?.id, null);
    assert.strictEqual(blocked?.lastMessage?.kind, 'review_feedback');
    assert.strictEqual(blocked?.lastMessage?.body, 'Preserve server validation messages.');
  });

  test('enforces membership before returning queue data and keeps Workspaces isolated', async () => {
    const forbidden = await fetchQueue(workspaceA.id, outsiderCookie);
    assert.strictEqual(forbidden.status, 403);

    const foreign = await fetchQueue(workspaceB.id, outsiderCookie);
    assert.strictEqual(foreign.status, 200);
    const queue = RoleAwareWorkQueueSchema.parse(
      ((await foreign.json()) as { queue: RoleAwareWorkQueue }).queue,
    );
    const titles = queue.buckets.flatMap((entry) => entry.items).map((item) => item.title);
    assert.ok(titles.includes('Foreign Workspace Feature'));
    assert.ok(!titles.includes(requirementFeature.title));
    assert.ok(!titles.includes(devBug.title));

    const invalidWorkspace = await fetchQueue('not-a-workspace-id', poCookie);
    assert.strictEqual(invalidWorkspace.status, 400);
  });
});
