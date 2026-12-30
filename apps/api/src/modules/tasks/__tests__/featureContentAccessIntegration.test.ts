import assert from 'node:assert';
import type { Server } from 'node:http';
import type { Response as ExpressResponse } from 'express';
import { after, before, describe, test } from 'node:test';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  AcceptanceCriterionModel,
  FeatureReadinessBaselineModel,
  FeatureSpecModel,
  NotificationModel,
  QaDocumentModel,
  QaDocumentVersionModel,
  QaTestCycleModel,
  QrisSandboxTransactionModel,
  RequirementModel,
  TaskActivityModel,
  TaskDocumentModel,
  TaskModel,
  TaskRequirementModel,
  TestCaseActivityModel,
  TestCaseModel,
  TestCaseRequirementModel,
  TestCaseVersionModel,
  TestRunModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { realtimeEventBus } from '../../../services/realtimeEventBus.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';
import { loadFeatureReadScope } from '../internal/featureContentAccess.js';
import {
  getQaDocumentMcp,
  getRequirementMcp,
  listQaDocumentsMcp,
  listRequirementsMcp,
  listWorkspaceActivitiesMcp,
} from '../../mcp/mcpReadService.js';

/**
 * AUTH-013 / ADR-062: Feature content follows Feature access on every door, not only on the
 * task-scoped routes. Everything that belongs to Feature A carries MARKER; an outsider (a Developer
 * or QA member who only works on Feature B) must never receive it. No mocks.
 */
describe('Feature content access on Workspace-level doors (AUTH-013, ADR-062)', () => {
  const stamp = Date.now();
  const MARKER = `ISI-FEATURE-A-${stamp}`;
  const FREE = `TANPA-FEATURE-${stamp}`;
  const OUTSIDERS = ['devB', 'qaB'] as const;
  const INSIDERS = ['devA', 'qaA'] as const;

  let server: Server;
  let baseUrl: string;
  let workspace: WorkspaceModel;
  let featureA: TaskModel;
  let featureB: TaskModel;
  let subtaskA: TaskModel;
  let subtaskB: TaskModel;
  let requirementA: RequirementModel;
  let sharedRequirement: RequirementModel;
  let freeRequirement: RequirementModel;
  let documentA: QaDocumentModel;
  let freeDocument: QaDocumentModel;
  let specA: FeatureSpecModel;
  let testCaseA: TestCaseModel;
  let sharedTestCase: TestCaseModel;
  let runA: TestRunModel;
  let sandboxA: QrisSandboxTransactionModel;
  const users: Record<string, UserModel> = {};
  const cookies: Record<string, string> = {};

  async function createMember(key: string, role: 'owner' | 'po' | 'dev' | 'qa') {
    const user = await UserModel.create({
      email: `${key}-content-${stamp}@example.com`.toLowerCase(),
      passwordHash: 'hashed_pw',
      name: `Content ${key}`,
      role: role === 'owner' ? 'admin' : role,
    });
    users[key] = user;
    if (workspace) {
      await WorkspaceMemberModel.create({ workspaceId: workspace.id, userId: user.id, role });
    }
    const sessionId = await sessionManager.createSession(user.id, 'ContentAccess', '127.0.0.1');
    cookies[key] =
      `${accessTokenCookieName}=${signToken({ userId: user.id, email: user.email, role: user.role, sessionId })}`;
    return user;
  }

  async function call(actor: string, path: string, method = 'GET', body?: unknown) {
    const response = await fetch(`${baseUrl}/workspaces/${workspace.id}/${path}`, {
      method,
      headers: {
        Cookie: cookies[actor],
        Origin: 'http://localhost:3000',
        'Content-Type': 'application/json',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, text: await response.text() };
  }

  /** The outsider is refused; people on the Feature and Planners still get the content. */
  async function assertRefused(path: string, insiders: readonly string[] = INSIDERS) {
    for (const actor of OUTSIDERS) {
      const res = await call(actor, path);
      assert.ok(!res.text.includes(MARKER), `${actor} must not receive Feature A from ${path}`);
      assert.strictEqual(res.status, 403, `${actor} ${path}`);
    }
    for (const actor of ['po', ...insiders]) {
      const res = await call(actor, path);
      assert.strictEqual(res.status, 200, `${actor} ${path}: ${res.text.slice(0, 200)}`);
    }
  }

  /** The list still answers, without anything of Feature A for the outsider. */
  async function assertFiltered(path: string) {
    for (const actor of OUTSIDERS) {
      const res = await call(actor, path);
      assert.strictEqual(res.status, 200, `${actor} ${path}`);
      assert.ok(!res.text.includes(MARKER), `${actor} must not receive Feature A from ${path}`);
    }
    for (const actor of ['po', ...INSIDERS]) {
      const res = await call(actor, path);
      assert.strictEqual(res.status, 200, `${actor} ${path}`);
      assert.ok(res.text.includes(MARKER), `${actor} must still receive Feature A from ${path}`);
    }
  }

  const createTask = (values: Record<string, unknown>) =>
    TaskModel.create({
      workspaceId: workspace.id,
      status: 'todo',
      priority: 'medium',
      reporterId: users.po.id,
      ...values,
    } as never);

  before(async () => {
    await sequelize.authenticate();
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address();
        if (typeof address === 'object' && address) {
          baseUrl = `http://localhost:${address.port}/v1`;
        }
        resolve();
      });
    });

    const owner = await createMember('owner', 'owner');
    workspace = await WorkspaceModel.create({
      name: `Content Access ${stamp}`,
      slug: `content-access-${stamp}`,
      ownerId: owner.id,
    });
    await WorkspaceMemberModel.create({
      workspaceId: workspace.id,
      userId: owner.id,
      role: 'owner',
    });
    await createMember('po', 'po');
    for (const key of ['devA', 'devB']) await createMember(key, 'dev');
    for (const key of ['qaA', 'qaB']) await createMember(key, 'qa');

    const dates = { startDate: '2030-01-07', dueDate: '2030-01-11' };
    featureA = await createTask({ title: `${MARKER} feature` });
    featureB = await createTask({ title: `Feature B ${stamp}` });
    subtaskA = await createTask({
      title: `${MARKER} subtask dev`,
      parentTaskId: featureA.id,
      deliveryArea: 'backend',
      assigneeId: users.devA.id,
      ...dates,
    });
    const qaSubtaskA = await createTask({
      title: `${MARKER} subtask qa`,
      parentTaskId: featureA.id,
      deliveryArea: 'qa',
      assigneeId: users.qaA.id,
      ...dates,
    });
    subtaskB = await createTask({
      title: `Subtask dev B ${stamp}`,
      parentTaskId: featureB.id,
      deliveryArea: 'backend',
      assigneeId: users.devB.id,
      ...dates,
    });
    await createTask({
      title: `Subtask qa B ${stamp}`,
      parentTaskId: featureB.id,
      deliveryArea: 'qa',
      assigneeId: users.qaB.id,
      ...dates,
    });

    const createRequirement = (code: string, title: string) =>
      RequirementModel.create({
        workspaceId: workspace.id,
        code: `${code}-${stamp}`,
        title,
        status: 'active',
        createdBy: users.po.id,
      } as never);
    requirementA = await createRequirement('REQ-A', `${MARKER} requirement`);
    sharedRequirement = await createRequirement('REQ-S', `Requirement bersama ${stamp}`);
    freeRequirement = await createRequirement('REQ-F', `${FREE} requirement`);
    await AcceptanceCriterionModel.create({
      workspaceId: workspace.id,
      requirementId: requirementA.id,
      sequence: 1,
      text: `${MARKER} kriteria`,
      status: 'active',
      createdBy: users.po.id,
    } as never);
    for (const [taskId, requirementId] of [
      [subtaskA.id, requirementA.id],
      [featureA.id, sharedRequirement.id],
      [featureB.id, sharedRequirement.id],
    ]) {
      await TaskRequirementModel.create({
        workspaceId: workspace.id,
        taskId,
        requirementId,
        linkedBy: users.po.id,
      } as never);
    }

    const createDocument = async (title: string) => {
      const document = await QaDocumentModel.create({
        workspaceId: workspace.id,
        title,
        docType: 'test_plan',
        status: 'draft',
        ownerId: users.po.id,
        currentVersion: 1,
        createdBy: users.po.id,
      } as never);
      await QaDocumentVersionModel.create({
        workspaceId: workspace.id,
        documentId: document.id,
        version: 1,
        title,
        contentMarkdown: title,
        inScope: [],
        outScope: [],
        acceptanceCriteria: [],
        createdBy: users.po.id,
      } as never);
      return document;
    };
    documentA = await createDocument(`${MARKER} dokumen`);
    freeDocument = await createDocument(`${FREE} dokumen`);
    await TaskDocumentModel.create({
      workspaceId: workspace.id,
      taskId: featureA.id,
      documentId: documentA.id,
      linkType: 'reference',
      linkedBy: users.po.id,
    } as never);

    specA = await FeatureSpecModel.create({
      workspaceId: workspace.id,
      featureTaskId: featureA.id,
      plan: { title: `${MARKER} plan`, idea: `${MARKER} ide` },
      createdBy: users.po.id,
      updatedBy: users.po.id,
    } as never);

    const createTestCase = async (title: string, requirementId: string) => {
      const testCase = await TestCaseModel.create({
        workspaceId: workspace.id,
        title,
        testType: 'e2e',
        status: 'active',
        createdBy: users.po.id,
      } as never);
      await TestCaseRequirementModel.create({
        workspaceId: workspace.id,
        testCaseId: testCase.id,
        requirementId,
        linkedBy: users.po.id,
      } as never);
      return testCase;
    };
    testCaseA = await createTestCase(`${MARKER} test case`, requirementA.id);
    sharedTestCase = await createTestCase(`Test case bersama ${stamp}`, sharedRequirement.id);
    const baseline = await FeatureReadinessBaselineModel.create({
      workspaceId: workspace.id,
      featureTaskId: featureA.id,
      sequence: 1,
      productBriefVersionId: (await QaDocumentVersionModel.findOne({
        where: { documentId: documentA.id },
      }))!.id,
      snapshot: { schemaVersion: 1, integrationFixture: true },
      establishedBy: users.po.id,
    } as never);
    const scope = {
      workspaceId: workspace.id,
      featureTaskId: featureA.id,
      qaSubtaskId: qaSubtaskA.id,
      readinessBaselineId: baseline.id,
      candidateFingerprint: `${MARKER} kandidat`,
      build: `${MARKER} build`,
      environment: 'staging',
      status: 'in_progress',
    };
    const cycle = await QaTestCycleModel.create({ ...scope, ownerQaId: users.qaA.id } as never);
    const createRun = async (testCase: TestCaseModel, requirementId: string) => {
      const version = await TestCaseVersionModel.create({
        workspaceId: workspace.id,
        testCaseId: testCase.id,
        revision: 1,
        lifecycleStatus: 'active',
        definitionSnapshot: { requirementIds: [requirementId], title: testCase.title },
        authoredBy: users.po.id,
        publishedBy: users.po.id,
        publishedAt: new Date(),
      } as never);
      return TestRunModel.create({
        ...scope,
        testCaseId: testCase.id,
        testCaseVersionId: version.id,
        testCycleId: cycle.id,
        executorId: users.qaA.id,
        startedAt: new Date(),
      } as never);
    };
    runA = await createRun(testCaseA, requirementA.id);
    await createRun(sharedTestCase, sharedRequirement.id);
    await TestCaseActivityModel.create({
      workspaceId: workspace.id,
      testCaseId: testCaseA.id,
      testRunId: runA.id,
      actorId: users.qaA.id,
      action: 'test_run_started',
      metadata: { note: `${MARKER} aktivitas uji` },
    } as never);
    sandboxA = await QrisSandboxTransactionModel.create({
      workspaceId: workspace.id,
      testRunId: runA.id,
      testCaseId: testCaseA.id,
      idempotencyKey: `${MARKER}-qris`,
      amountMinor: 0,
      currency: 'IDR',
      status: 'pending',
      createdBy: users.qaA.id,
    } as never);
    await TaskActivityModel.create({
      workspaceId: workspace.id,
      taskId: subtaskA.id,
      actorId: users.po.id,
      action: 'subtask.updated',
      metadataJson: { title: `${MARKER} aktivitas` },
    } as never);
  });

  after(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test('AC-7 Workspace activity hides Features the reader is not on (RFA-010)', async () => {
    await assertFiltered('activities?limit=100');
    await assertFiltered('activities?entityType=task&limit=100');
    await assertFiltered('activities?entityType=test_case&limit=100');
    // Paging counts only what the reader may see, so the total gives nothing away either.
    const total = async (actor: string) =>
      (
        JSON.parse((await call(actor, 'activities?entityType=task&limit=100')).text) as {
          data: { total: number };
        }
      ).data.total;
    assert.strictEqual(await total('devB'), 0);
  });

  test('AC-7 task list filters cannot reach another Feature (RFA-016)', async () => {
    await assertRefused(`tasks?parentTaskId=${featureA.id}`);
    for (const query of [
      `assigneeId=${users.devA.id}`,
      `assigneeId=${users.devA.id}&includeSubtasks=true`,
      `rootOnly=true&search=${encodeURIComponent(MARKER)}`,
    ]) {
      for (const actor of OUTSIDERS) {
        const res = await call(actor, `tasks?${query}`);
        assert.strictEqual(res.status, 200, `${actor} ${query}`);
        assert.ok(!res.text.includes(MARKER), `${actor} ${query}`);
      }
    }
    const colleague = await call('qaA', `tasks?assigneeId=${users.devA.id}`);
    assert.ok(colleague.text.includes(MARKER), 'a colleague on the same Feature stays visible');
    const own = await call('devB', 'tasks');
    assert.ok(own.text.includes(subtaskB.id), 'own work stays visible');
  });

  test('AC-8 Requirements follow the Features that use them (RFA-026)', async () => {
    await assertFiltered('requirements');
    await assertRefused(`requirements/${requirementA.id}`);
    await assertRefused(`requirements/${requirementA.id}/acceptance-criteria`);
    await assertRefused(`requirements/${requirementA.id}/test-cases`);
    // Shared by both Features: readable, but without the other Feature's title or status.
    for (const actor of OUTSIDERS) {
      const res = await call(actor, `requirements/${sharedRequirement.id}`);
      assert.strictEqual(res.status, 200, actor);
      assert.ok(!res.text.includes(MARKER), `${actor} shared Requirement`);
      assert.ok(res.text.includes(featureB.id), `${actor} keeps the own Feature link`);
    }
    const planner = await call('po', `requirements/${sharedRequirement.id}`);
    assert.ok(planner.text.includes(MARKER), 'a Planner sees every linked Feature');
    // Not used by any Feature: nothing to protect.
    assert.strictEqual((await call('devB', `requirements/${freeRequirement.id}`)).status, 200);
  });

  test('AC-8 documents follow the Features they are linked to (RFA-072)', async () => {
    await assertFiltered('documents');
    await assertRefused(`documents/${documentA.id}`);
    assert.strictEqual((await call('devB', `documents/${freeDocument.id}`)).status, 200);
  });

  test('AC-8 the Feature Spec and its questions follow the Feature (RFA-025, K6)', async () => {
    await assertFiltered('feature-specs');
    await assertRefused(`feature-specs?featureTaskId=${featureA.id}`);
    await assertRefused(`feature-specs/${specA.id}`);
    await assertRefused(`feature-specs/${specA.id}/questions`);
  });

  test('AC-8 the traceability matrix shows only readable Features (RFA-173)', async () => {
    await assertFiltered('traceability');
  });

  test('AC-9 Test Cases, runs, activity and sandbox follow the Feature (RFA-073, RFA-082)', async () => {
    await assertFiltered('test-cases');
    await assertRefused(`test-cases/${testCaseA.id}`);
    await assertRefused(`test-cases/${testCaseA.id}/runs`);
    await assertRefused(`test-cases/${testCaseA.id}/activity`);
    await assertRefused(`qa-test-cycles?featureTaskId=${featureA.id}`);
    await assertRefused(`qa-sandbox/qris/transactions/${sandboxA.id}`);
    // A shared Test Case is readable; its runs on the other Feature are not.
    for (const actor of OUTSIDERS) {
      const res = await call(actor, `test-cases/${sharedTestCase.id}/runs`);
      assert.strictEqual(res.status, 200, actor);
      assert.ok(!res.text.includes(MARKER), `${actor} shared Test Case runs`);
    }
    const insider = await call('qaA', `test-cases/${sharedTestCase.id}/runs`);
    assert.ok(insider.text.includes(MARKER));
  });

  test('AC-9 combined release readiness refuses Features the reader is not on (RFA-095)', async () => {
    await assertRefused(`release-readiness?featureTaskIds=${featureA.id}`);
    await assertRefused(`release-readiness?featureTaskIds=${featureA.id},${featureB.id}`, []);
  });

  test('AC-10 commenting needs read access (K7, RFA-008)', async () => {
    const created = await call('qaA', `tasks/${subtaskA.id}/comments`, 'POST', {
      body: `${MARKER} komentar`,
    });
    assert.strictEqual(created.status, 201, created.text.slice(0, 200));
    for (const actor of OUTSIDERS) {
      const res = await call(actor, `tasks/${subtaskA.id}/comments`, 'POST', { body: 'halo' });
      assert.strictEqual(res.status, 403, `${actor} create comment`);
    }
  });

  test('AC-10 readiness findings need read access (RFA-056)', async () => {
    const finding = {
      requirementId: requirementA.id,
      category: 'missing_flow',
      severity: 'critical',
      summary: 'Temuan dari luar Feature',
      details: 'Rincian temuan dari orang di luar Feature.',
      proposedCause: 'requirement_definition',
    };
    for (const actor of OUTSIDERS) {
      const res = await call(actor, `features/${featureA.id}/readiness/findings`, 'POST', finding);
      assert.strictEqual(res.status, 403, `${actor} create finding: ${res.text.slice(0, 160)}`);
    }
  });

  test('AC-11 the live comment stream reaches only people who may read the task (RFA-046)', async () => {
    const received: Record<string, string> = {};
    const clientIds: string[] = [];
    const listen = (key: string) => {
      received[key] = '';
      const clientId = `content-${key}-${stamp}`;
      clientIds.push(clientId);
      realtimeEventBus.registerClient({
        clientId,
        workspaceId: workspace.id,
        userId: users[key].id,
        res: {
          write: (chunk: string) => {
            received[key] += chunk;
            return true;
          },
        } as unknown as ExpressResponse,
      });
    };
    await createMember('devRemoved', 'dev');
    await createMember('devToSupport', 'dev');
    for (const key of ['devRemoved', 'devToSupport']) {
      await createTask({
        title: `${MARKER} ${key}`,
        parentTaskId: featureA.id,
        deliveryArea: 'backend',
        assigneeId: users[key].id,
      });
    }
    const listeners = ['owner', 'po', 'devA', 'qaA', 'devB', 'qaB', 'devRemoved', 'devToSupport'];
    listeners.forEach(listen);
    // Both keep their tab open while their access changes.
    await TaskModel.update({ assigneeId: null }, { where: { assigneeId: users.devRemoved.id } });
    await WorkspaceMemberModel.destroy({ where: { userId: users.devRemoved.id } });
    await WorkspaceMemberModel.update(
      { role: 'support' },
      { where: { userId: users.devToSupport.id } },
    );

    try {
      const text = `${MARKER} komentar langsung`;
      const created = await call('po', `tasks/${subtaskA.id}/comments`, 'POST', { body: text });
      assert.strictEqual(created.status, 201);
      const commentId = (JSON.parse(created.text) as { data?: { id: string }; id?: string }).data
        ?.id;
      assert.ok(commentId, created.text.slice(0, 200));
      const edited = await call('po', `tasks/${subtaskA.id}/comments/${commentId}`, 'PATCH', {
        body: `${MARKER} komentar diubah`,
      });
      assert.strictEqual(edited.status, 200);
      const removed = await call('po', `tasks/${subtaskA.id}/comments/${commentId}`, 'DELETE');
      assert.ok(removed.status < 300);

      for (const key of ['owner', 'po', 'devA', 'qaA']) {
        for (const event of ['created', 'updated', 'deleted']) {
          assert.ok(received[key].includes(`discussion:comment_${event}`), `${key} ${event}`);
        }
        assert.ok(received[key].includes(text), `${key} receives the text`);
      }
      for (const key of ['devB', 'qaB', 'devRemoved', 'devToSupport']) {
        assert.ok(
          !received[key].includes('discussion:comment_'),
          `${key} receives no comment event`,
        );
        assert.ok(!received[key].includes(MARKER), `${key} receives no content`);
      }
    } finally {
      clientIds.forEach((clientId) => realtimeEventBus.removeClient(clientId));
    }
  });

  test('AC-11 a mention never delivers the text to someone who may not read the task', async () => {
    const created = await call('po', `tasks/${subtaskA.id}/comments`, 'POST', {
      body: `${MARKER} tolong dicek`,
      mentionedUserIds: [users.devB.id, users.qaA.id],
    });
    assert.strictEqual(created.status, 201, created.text.slice(0, 200));
    const notificationsOf = async (key: string) =>
      JSON.stringify(
        await NotificationModel.findAll({
          where: { workspaceId: workspace.id, userId: users[key].id },
          raw: true,
        }),
      );
    assert.ok((await notificationsOf('qaA')).includes('tolong dicek'));
    const outsider = await notificationsOf('devB');
    assert.ok(!outsider.includes(MARKER), 'no title or text of the task');
    assert.ok(outsider.includes('menyebut Anda'), 'the person still learns about the mention');
    assert.ok(!outsider.includes(subtaskA.id), 'no link that ends in a refusal');
  });

  test('AC-12 the team timeline shows load and dates, titles only when readable (K8)', async () => {
    const path = 'capacity/timeline?startDate=2030-01-01&endDate=2030-01-31';
    for (const actor of OUTSIDERS) {
      const res = await call(actor, path);
      assert.strictEqual(res.status, 200);
      assert.ok(!res.text.includes(MARKER), `${actor} timeline title`);
      const body = JSON.parse(res.text) as {
        members?: Array<{ userId: string; scheduledSubtasks: Array<Record<string, unknown>> }>;
        data?: {
          members: Array<{ userId: string; scheduledSubtasks: Array<Record<string, unknown>> }>;
        };
      };
      const member = (body.members ?? body.data!.members).find((m) => m.userId === users.devA.id);
      assert.strictEqual(member?.scheduledSubtasks.length, 1, `${actor} still sees the load`);
      assert.strictEqual(member?.scheduledSubtasks[0].startDate, '2030-01-07');
      assert.strictEqual(member?.scheduledSubtasks[0].isRedacted, true);
    }
    for (const actor of ['owner', 'po', ...INSIDERS]) {
      assert.ok((await call(actor, path)).text.includes(MARKER), `${actor} timeline title`);
    }
  });

  test('AC-7 a role without a rule sees nothing', async () => {
    const scope = await loadFeatureReadScope(workspace.id, users.po.id, 'support');
    assert.strictEqual(scope?.size, 0);
  });

  test('AC-13 MCP uses the same rule as the web (RFA-010, RFA-026, RFA-072)', async () => {
    const workspaceId = workspace.id;
    for (const actor of OUTSIDERS) {
      const id = users[actor].id;
      await assert.rejects(
        getRequirementMcp(id, { workspaceId, requirementId: requirementA.id }),
        /FORBIDDEN/,
      );
      await assert.rejects(
        getQaDocumentMcp(id, { workspaceId, documentId: documentA.id }),
        /FORBIDDEN/,
      );
      for (const list of [
        await listRequirementsMcp(id, { workspaceId }),
        await listQaDocumentsMcp(id, { workspaceId }),
        await listWorkspaceActivitiesMcp(id, { workspaceId, limit: 100 }),
      ]) {
        assert.ok(!JSON.stringify(list).includes(MARKER), actor);
      }
    }
    const insider = await getRequirementMcp(users.devA.id, {
      workspaceId,
      requirementId: requirementA.id,
    });
    assert.strictEqual(insider.requirement.id, requirementA.id);
  });
});
