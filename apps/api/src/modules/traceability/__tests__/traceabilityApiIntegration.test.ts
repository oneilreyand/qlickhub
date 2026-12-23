import assert from 'node:assert';
import { test, describe, before, after } from 'node:test';
import type { Server } from 'node:http';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  UserModel,
  WorkspaceModel,
  WorkspaceMemberModel,
  TaskModel,
  RequirementModel,
  TaskRequirementModel,
  RequirementTestCaseModel,
  QaDocumentModel,
  TaskDocumentModel,
} from '../../../db/models/index.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';
import { traceabilityService } from '../traceabilityService.js';
import { createTestCaseFixture } from './testCaseFixture.js';

describe('Traceability & QA Test Case Integration Tests', () => {
  let userA: UserModel;
  let workspace1: WorkspaceModel;
  let task1: TaskModel;
  let req1: RequirementModel;
  let req2: RequirementModel;
  let baseUrl: string;
  let server: Server;
  let cookie: string;
  let doc1: QaDocumentModel;

  before(async () => {
    await sequelize.authenticate();

    userA = await UserModel.create({
      email: `trace_owner_${Date.now()}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Traceability Owner User',
    });

    workspace1 = await WorkspaceModel.create({
      name: 'Traceability Workspace One',
      slug: `trace-ws-one-${Date.now()}`,
      ownerId: userA.id,
    });

    await WorkspaceMemberModel.create({
      workspaceId: workspace1.id,
      userId: userA.id,
      role: 'owner',
    });

    task1 = await TaskModel.create({
      workspaceId: workspace1.id,
      title: 'Auth Implementation Task',
      status: 'in_progress',
      priority: 'high',
      reporterId: userA.id,
    });

    req1 = await RequirementModel.create({
      workspaceId: workspace1.id,
      code: 'REQ-AUTH-001',
      title: 'OAuth2 Authentication Flow',
      description: 'Requirement for secure login',
      createdBy: userA.id,
    });

    req2 = await RequirementModel.create({
      workspaceId: workspace1.id,
      code: 'REQ-AUTH-002',
      title: 'Session expiry',
      createdBy: userA.id,
    });

    doc1 = await QaDocumentModel.create({
      workspaceId: workspace1.id,
      title: 'Auth Master Strategy',
      docType: 'test_strategy',
      currentVersion: 1,
      createdBy: userA.id,
    });

    // Link requirement to task
    await TaskRequirementModel.create({
      workspaceId: workspace1.id,
      taskId: task1.id,
      requirementId: req1.id,
      linkedBy: userA.id,
    });

    // Link document to task
    await TaskDocumentModel.create({
      workspaceId: workspace1.id,
      taskId: task1.id,
      documentId: doc1.id,
      linkedBy: userA.id,
    });

    const qaSubtask = await TaskModel.create({
      workspaceId: workspace1.id,
      parentTaskId: task1.id,
      deliveryArea: 'qa',
      title: 'Test authentication',
      status: 'in_progress',
      priority: 'high',
      reporterId: userA.id,
      assigneeId: userA.id,
    });
    const createTestCase = await createTestCaseFixture({
      workspaceId: workspace1.id,
      featureTaskId: task1.id,
      qaSubtaskId: qaSubtask.id,
      actorId: userA.id,
    });
    await createTestCase({
      title: 'Login returns a token',
      requirementIds: [req1.id, req2.id],
      result: 'passed',
    });
    await createTestCase({
      title: 'Expired token is rejected',
      requirementIds: [req1.id],
      result: 'failed',
    });
    await createTestCase({
      title: 'Draft is not coverage',
      requirementIds: [req1.id],
      status: 'draft',
    });
    // Leftover row in the retired table: it claims a pass that no Test Run proves.
    await RequirementTestCaseModel.create({
      workspaceId: workspace1.id,
      requirementId: req2.id,
      title: 'Unproven pass',
      testType: 'manual',
      status: 'passed',
      createdBy: userA.id,
    });

    const sessionId = await sessionManager.createSession(userA.id, 'TraceabilityTest', '127.0.0.1');
    cookie = `${accessTokenCookieName}=${signToken({
      userId: userA.id,
      email: userA.email,
      role: userA.role,
      sessionId,
    })}`;
    await new Promise<void>((resolve) => {
      server = createApp().listen(0, resolve);
    });
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    baseUrl = `http://127.0.0.1:${address.port}/v1`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await sequelize.close();
  });

  test('lists active QA Test Cases of a Requirement with their latest run status', async () => {
    const list = await traceabilityService.listRequirementTestCases(
      workspace1.id,
      req1.id,
      userA.id,
    );
    assert.deepStrictEqual(
      list.map((testCase) => [testCase.title, testCase.status]),
      [
        ['Login returns a token', 'passed'],
        ['Expired token is rejected', 'failed'],
      ],
    );
  });

  test('builds the Workspace matrix from QA Test Cases and counts a shared Test Case once', async () => {
    const summary = await traceabilityService.getWorkspaceTraceabilityMatrix(
      workspace1.id,
      userA.id,
    );
    assert.strictEqual(summary.totalRequirements, 2);
    assert.strictEqual(summary.totalTestCases, 2);
    assert.strictEqual(summary.passRatePercent, 50);

    const [first, second] = summary.matrix;
    assert.strictEqual(first.requirement.code, 'REQ-AUTH-001');
    assert.strictEqual(first.tasks[0].title, 'Auth Implementation Task');
    assert.strictEqual(first.qaDocuments[0].title, 'Auth Master Strategy');
    assert.strictEqual(first.testCases.length, 2);
    assert.strictEqual(first.coverageStatus, 'failing');
    assert.deepStrictEqual(
      second.testCases.map((testCase) => testCase.title),
      ['Login returns a token'],
    );
  });

  test('has no route that writes a Test Case or a result outside Test Management', async () => {
    const legacy = await RequirementTestCaseModel.findOne({ where: { requirementId: req2.id } });
    const requirementPath = `/workspaces/${workspace1.id}/requirements/${req1.id}/test-cases`;
    const attempts = [
      ['POST', requirementPath, { title: 'Bypass', status: 'passed' }],
      ['PATCH', `${requirementPath}/${legacy!.id}`, { status: 'failed' }],
      [
        'PATCH',
        `/workspaces/${workspace1.id}/requirement-test-cases/${legacy!.id}`,
        { status: 'failed' },
      ],
    ] as const;
    for (const [method, path, body] of attempts) {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      assert.strictEqual(response.status, 404, `${method} ${path}`);
    }
    const rows = await RequirementTestCaseModel.findAll({ where: { workspaceId: workspace1.id } });
    assert.deepStrictEqual(
      rows.map((row) => row.status),
      ['passed'],
    );
  });
});
