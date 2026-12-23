import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { Server } from 'node:http';
import {
  ParentTaskDeliveryTraceSchema,
  WorkspaceDeliveryTraceSummariesSchema,
} from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { captureSql } from '../../../db/__tests__/captureSql.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  AcceptanceCriterionModel,
  FeatureReadinessBaselineModel,
  QaDocumentModel,
  QaDocumentVersionModel,
  QaTestCycleModel,
  RequirementModel,
  RequirementTestCaseModel,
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

describe('Batched Delivery Trace Summaries API Integration Tests (BATCH-DELIVERY-TRACE)', () => {
  let appServer: Server;
  let baseUrl: string;
  let ownerUser: UserModel;
  let devUser: UserModel;
  let qaUser: UserModel;
  let supportUser: UserModel;
  let outsiderUser: UserModel;
  let workspace: WorkspaceModel;
  let foreignWorkspace: WorkspaceModel;
  let ownerCookie: string;
  let devCookie: string;
  let supportCookie: string;
  let outsiderCookie: string;
  const featureIds: string[] = [];
  let unassignedFeatureId: string;
  let emptyFeatureId: string;

  async function createAuthCookie(user: UserModel): Promise<string> {
    const sessionId = await sessionManager.createSession(
      user.id,
      'BatchDeliveryTraceTest',
      '127.0.0.1',
    );
    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      sessionId,
    });
    return `${accessTokenCookieName}=${token}`;
  }

  before(async () => {
    await sequelize.authenticate();

    const app = createApp();
    await new Promise<void>((resolve) => {
      appServer = app.listen(0, () => {
        const address = appServer.address();
        if (typeof address === 'object' && address) {
          baseUrl = `http://localhost:${address.port}/v1`;
        }
        resolve();
      });
    });

    const timestamp = Date.now();
    ownerUser = await UserModel.create({
      email: `batch_trace_owner_${timestamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Batch Trace Owner',
      role: 'owner',
    });
    devUser = await UserModel.create({
      email: `batch_trace_dev_${timestamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Batch Trace Dev',
      role: 'dev',
    });
    qaUser = await UserModel.create({
      email: `batch_trace_qa_${timestamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Batch Trace QA',
      role: 'qa',
    });
    supportUser = await UserModel.create({
      email: `batch_trace_support_${timestamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Batch Trace Support',
      role: 'dev',
    });
    outsiderUser = await UserModel.create({
      email: `batch_trace_outsider_${timestamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Batch Trace Outsider',
      role: 'owner',
    });

    workspace = await WorkspaceModel.create({
      name: 'Batch Trace Workspace',
      slug: `batch-trace-${timestamp}`,
      ownerId: ownerUser.id,
    });
    foreignWorkspace = await WorkspaceModel.create({
      name: 'Foreign Batch Trace Workspace',
      slug: `foreign-batch-trace-${timestamp}`,
      ownerId: outsiderUser.id,
    });

    await WorkspaceMemberModel.bulkCreate([
      { workspaceId: workspace.id, userId: ownerUser.id, role: 'owner' },
      { workspaceId: workspace.id, userId: devUser.id, role: 'dev' },
      { workspaceId: workspace.id, userId: qaUser.id, role: 'qa' },
      { workspaceId: workspace.id, userId: supportUser.id, role: 'support' },
      { workspaceId: foreignWorkspace.id, userId: outsiderUser.id, role: 'owner' },
    ]);

    const brief = await QaDocumentModel.create({
      workspaceId: workspace.id,
      title: 'Batch Trace Brief',
      docType: 'product_brief',
      status: 'approved',
      createdBy: ownerUser.id,
      ownerId: ownerUser.id,
      currentVersion: 1,
    } as never);
    const briefVersion = await QaDocumentVersionModel.create({
      workspaceId: workspace.id,
      documentId: brief.id,
      version: 1,
      title: brief.title,
      contentMarkdown: 'Batch trace brief.',
      createdBy: ownerUser.id,
    } as never);

    // Build 5 Features with rich combinations: legacy + versioned test cases, linked/unlinked subtasks, blocked->failed.
    for (let i = 0; i < 5; i += 1) {
      const isAssignedToDev = i === 0;
      const isEmpty = i === 4;
      const feature = await TaskModel.create({
        workspaceId: workspace.id,
        title: `Batch Feature ${i + 1}`,
        status: 'in_progress',
        priority: 'medium',
        reporterId: ownerUser.id,
      });
      featureIds.push(feature.id);
      if (i === 1) unassignedFeatureId = feature.id;
      if (isEmpty) {
        emptyFeatureId = feature.id;
        continue;
      }

      const devSubtask = await TaskModel.create({
        workspaceId: workspace.id,
        parentTaskId: feature.id,
        title: `Dev Subtask ${i + 1}`,
        deliveryArea: 'backend',
        status: 'in_progress',
        priority: 'medium',
        reporterId: ownerUser.id,
        assigneeId: isAssignedToDev ? devUser.id : null,
      });
      const qaSubtask = await TaskModel.create({
        workspaceId: workspace.id,
        parentTaskId: feature.id,
        title: `QA Subtask ${i + 1}`,
        deliveryArea: 'qa',
        status: 'in_progress',
        priority: 'medium',
        reporterId: ownerUser.id,
        assigneeId: qaUser.id,
      });
      // Unlinked mobile subtask to prove unlinkedSubtasks parity
      await TaskModel.create({
        workspaceId: workspace.id,
        parentTaskId: feature.id,
        title: `Unlinked Mobile Subtask ${i + 1}`,
        deliveryArea: 'mobile',
        status: 'todo',
        priority: 'low',
        reporterId: ownerUser.id,
      });

      const req = await RequirementModel.create({
        workspaceId: workspace.id,
        code: `BT-REQ-${i + 1}`,
        title: `Requirement ${i + 1}`,
        description: `Desc ${i + 1}`,
        status: 'active',
        createdBy: ownerUser.id,
      });
      await AcceptanceCriterionModel.create({
        workspaceId: workspace.id,
        requirementId: req.id,
        sequence: 1,
        text: `AC ${i + 1}`,
        status: 'active',
        createdBy: ownerUser.id,
      });
      await TaskRequirementModel.bulkCreate([
        {
          workspaceId: workspace.id,
          taskId: feature.id,
          requirementId: req.id,
          linkedBy: ownerUser.id,
        },
        {
          workspaceId: workspace.id,
          taskId: devSubtask.id,
          requirementId: req.id,
          linkedBy: ownerUser.id,
        },
      ]);

      // A leftover requirement_test_cases row must not count as coverage or as a result.
      await RequirementTestCaseModel.create({
        workspaceId: workspace.id,
        requirementId: req.id,
        title: `Legacy TC ${i + 1}`,
        testType: 'manual',
        status: i % 2 === 0 ? 'passed' : 'skipped',
        createdBy: qaUser.id,
      });

      // Versioned QA Desk test case (active + draft ignored)
      const activeCase = await TestCaseModel.create({
        workspaceId: workspace.id,
        title: `Versioned Active TC ${i + 1}`,
        description: 'Active case',
        testType: 'e2e',
        priority: 'medium',
        steps: ['Step 1'],
        expectedResult: 'Expected',
        status: 'active',
        createdBy: qaUser.id,
      });
      const version = await TestCaseVersionModel.create({
        workspaceId: workspace.id,
        testCaseId: activeCase.id,
        revision: 1,
        lifecycleStatus: 'active',
        definitionSnapshot: {
          title: activeCase.title,
          steps: ['Step 1'],
          expectedResult: 'Expected',
        },
        authoredBy: qaUser.id,
        publishedBy: qaUser.id,
        publishedAt: new Date(),
        origin: 'native_revision',
      } as never);
      const draftCase = await TestCaseModel.create({
        workspaceId: workspace.id,
        title: `Versioned Draft TC ${i + 1}`,
        description: 'Draft case excluded',
        testType: 'manual',
        priority: 'medium',
        steps: ['Step 1'],
        expectedResult: 'Expected',
        status: 'draft',
        createdBy: qaUser.id,
      });
      await TestCaseRequirementModel.bulkCreate([
        {
          workspaceId: workspace.id,
          testCaseId: activeCase.id,
          requirementId: req.id,
          linkedBy: qaUser.id,
        },
        {
          workspaceId: workspace.id,
          testCaseId: draftCase.id,
          requirementId: req.id,
          linkedBy: qaUser.id,
        },
      ]);

      const baseline = await FeatureReadinessBaselineModel.create({
        workspaceId: workspace.id,
        featureTaskId: feature.id,
        sequence: 1,
        productBriefVersionId: briefVersion.id,
        snapshot: { schemaVersion: 1, integrationFixture: true },
        establishedBy: ownerUser.id,
      } as never);
      const cycle = await QaTestCycleModel.create({
        workspaceId: workspace.id,
        featureTaskId: feature.id,
        qaSubtaskId: qaSubtask.id,
        readinessBaselineId: baseline.id,
        candidateFingerprint: `candidate:batch-trace-${i + 1}`,
        build: `build-${i + 1}`,
        environment: 'staging',
        status: 'in_progress',
        ownerQaId: qaUser.id,
      } as never);

      const run = await TestRunModel.create({
        workspaceId: workspace.id,
        featureTaskId: feature.id,
        qaSubtaskId: qaSubtask.id,
        testCycleId: cycle.id,
        testCaseId: activeCase.id,
        testCaseVersionId: version.id,
        readinessBaselineId: baseline.id,
        candidateFingerprint: cycle.candidateFingerprint,
        build: `build-${i + 1}`,
        environment: 'staging',
        status: 'completed',
        executorId: qaUser.id,
        completedAt: new Date(),
      });
      await TestResultModel.create({
        workspaceId: workspace.id,
        testRunId: run.id,
        status: i === 0 ? 'blocked' : 'passed',
        actualResult: 'Integration test result',
        executorId: qaUser.id,
      });
    }

    ownerCookie = await createAuthCookie(ownerUser);
    devCookie = await createAuthCookie(devUser);
    supportCookie = await createAuthCookie(supportUser);
    outsiderCookie = await createAuthCookie(outsiderUser);
  });

  after(async () => {
    if (appServer) {
      await new Promise<void>((resolve) => appServer.close(() => resolve()));
    }
  });

  test('returns exact structural and execution parity with single-feature delivery-trace', async () => {
    const missingId = '00000000-0000-4000-8000-000000000999';
    const batchRes = await fetch(
      `${baseUrl}/workspaces/${workspace.id}/delivery-trace-summary?featureTaskIds=${[...featureIds, missingId].join(',')}`,
      { headers: { Cookie: ownerCookie } },
    );
    assert.equal(batchRes.status, 200);
    const body = (await batchRes.json()) as { summaries: unknown };
    const parsed = WorkspaceDeliveryTraceSummariesSchema.parse(body.summaries);
    assert.equal(parsed.workspaceId, workspace.id);
    assert.equal(parsed.items.length, 6);

    for (const featureId of featureIds) {
      const singleRes = await fetch(
        `${baseUrl}/workspaces/${workspace.id}/tasks/${featureId}/delivery-trace`,
        { headers: { Cookie: ownerCookie } },
      );
      assert.equal(singleRes.status, 200);
      const single = ParentTaskDeliveryTraceSchema.parse(await singleRes.json());
      const item = parsed.items.find((entry) => entry.featureTaskId === featureId);
      assert.ok(item);
      assert.equal(item.status, 'ok');
      assert.deepEqual(item.structural, single.structural);
      assert.deepEqual(item.execution, single.execution);
    }

    const firstItem = parsed.items.find((entry) => entry.featureTaskId === featureIds[0]);
    assert.equal(firstItem?.execution?.totalTestCases, 1);
    assert.equal(firstItem?.execution?.passedTestCases, 0);

    const emptyItem = parsed.items.find((entry) => entry.featureTaskId === emptyFeatureId);
    assert.equal(emptyItem?.structural?.totalRequirements, 0);
    const missingItem = parsed.items.find((entry) => entry.featureTaskId === missingId);
    assert.deepEqual(missingItem, {
      featureTaskId: missingId,
      status: 'not_found',
      structural: null,
      execution: null,
    });
  });

  test('executes a constant bounded number of SQL queries regardless of Feature count (PERF-001)', async () => {
    const oneFeatureCapture = await captureSql(() =>
      fetch(
        `${baseUrl}/workspaces/${workspace.id}/delivery-trace-summary?featureTaskIds=${featureIds[0]}`,
        { headers: { Cookie: ownerCookie } },
      ),
    );
    assert.equal(oneFeatureCapture.result.status, 200);

    const fiveFeaturesCapture = await captureSql(() =>
      fetch(
        `${baseUrl}/workspaces/${workspace.id}/delivery-trace-summary?featureTaskIds=${featureIds.join(',')}`,
        { headers: { Cookie: ownerCookie } },
      ),
    );
    assert.equal(fiveFeaturesCapture.result.status, 200);

    const countSelects = (statements: string[]) =>
      statements
        .map((sql) => sql.replace(/^Executing \([^)]*\):\s*/, '').trimStart())
        .filter((sql) => sql.startsWith('SELECT')).length;

    const selectCountOne = countSelects(oneFeatureCapture.statements);
    const selectCountFive = countSelects(fiveFeaturesCapture.statements);

    assert.ok(
      selectCountOne > 0,
      `Expected at least 1 SELECT statement for 1 Feature, got ${selectCountOne}`,
    );
    assert.equal(
      selectCountFive,
      selectCountOne,
      `Query count must stay constant for 1 vs 5 Features (1=${selectCountOne}, 5=${selectCountFive})`,
    );
  });

  test('enforces AUTH-013 per Feature for dev and blocks outsider/support members', async () => {
    const missingId = '00000000-0000-4000-8000-000000000999';
    const devRes = await fetch(
      `${baseUrl}/workspaces/${workspace.id}/delivery-trace-summary?featureTaskIds=${[featureIds[0], unassignedFeatureId, missingId].join(',')}`,
      { headers: { Cookie: devCookie } },
    );
    assert.equal(devRes.status, 200);
    const devParsed = WorkspaceDeliveryTraceSummariesSchema.parse(
      ((await devRes.json()) as { summaries: unknown }).summaries,
    );
    assert.equal(devParsed.items[0].status, 'ok');
    assert.ok(devParsed.items[0].structural);
    // Blocked versioned test result counts as failed (parity with delivery-trace).
    assert.equal(devParsed.items[0].execution?.failedTestCases, 1);

    // Unassigned Feature and unknown UUID both return forbidden with null counts (no leakage).
    assert.deepEqual(devParsed.items[1], {
      featureTaskId: unassignedFeatureId,
      status: 'forbidden',
      structural: null,
      execution: null,
    });
    assert.deepEqual(devParsed.items[2], {
      featureTaskId: missingId,
      status: 'forbidden',
      structural: null,
      execution: null,
    });

    const supportRes = await fetch(
      `${baseUrl}/workspaces/${workspace.id}/delivery-trace-summary?featureTaskIds=${featureIds[0]}`,
      { headers: { Cookie: supportCookie } },
    );
    assert.equal(supportRes.status, 403);

    const outsiderRes = await fetch(
      `${baseUrl}/workspaces/${workspace.id}/delivery-trace-summary?featureTaskIds=${featureIds[0]}`,
      { headers: { Cookie: outsiderCookie } },
    );
    assert.equal(outsiderRes.status, 403);
  });

  test('rejects empty, malformed, and oversized featureTaskIds queries with 400', async () => {
    const emptyRes = await fetch(`${baseUrl}/workspaces/${workspace.id}/delivery-trace-summary`, {
      headers: { Cookie: ownerCookie },
    });
    assert.equal(emptyRes.status, 400);

    const invalidRes = await fetch(
      `${baseUrl}/workspaces/${workspace.id}/delivery-trace-summary?featureTaskIds=not-a-uuid`,
      { headers: { Cookie: ownerCookie } },
    );
    assert.equal(invalidRes.status, 400);

    const tooManyIds = Array.from(
      { length: 101 },
      (_, idx) => `00000000-0000-4000-8000-${String(idx).padStart(12, '0')}`,
    );
    const oversizedRes = await fetch(
      `${baseUrl}/workspaces/${workspace.id}/delivery-trace-summary?featureTaskIds=${tooManyIds.join(',')}`,
      { headers: { Cookie: ownerCookie } },
    );
    assert.equal(oversizedRes.status, 400);
  });
});
