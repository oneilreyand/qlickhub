import assert from 'node:assert';
import type { Server } from 'node:http';
import { after, before, describe, test } from 'node:test';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  AcceptanceCriterionModel,
  BugModel,
  QaDocumentModel,
  QaDocumentVersionModel,
  RequirementModel,
  TaskCreationPermissionModel,
  TaskDocumentModel,
  TaskModel,
  TaskRequirementModel,
  TestCaseModel,
  TestCaseRequirementModel,
  TestCaseVersionModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceMemberSpecialtyModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { CreateTaskSchema } from '@qlick/contracts';
import { taskService } from '../taskService.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';

/**
 * AUTH-021 and FLOW-014 (ADR-063): work is changed by the person responsible for it, and a Subtask
 * reaches Done only through review. Real HTTP and PostgreSQL, no mocks.
 */
describe('Work mutations follow responsibility (AUTH-021, FLOW-014, ADR-063)', () => {
  const stamp = Date.now();
  let server: Server;
  let baseUrl: string;
  let workspace: WorkspaceModel;
  let feature: TaskModel;
  let requirement: RequirementModel;
  let criterion: AcceptanceCriterionModel;
  let brief: QaDocumentModel;
  const users: Record<string, UserModel> = {};
  const cookies: Record<string, string> = {};

  type Role = 'owner' | 'admin' | 'po' | 'dev' | 'qa';

  async function createMember(key: string, role: Role) {
    const user = await UserModel.create({
      email: `${key}-mutation-${stamp}@example.com`.toLowerCase(),
      passwordHash: 'hashed_pw',
      name: `Mutation ${key}`,
      role: role === 'owner' ? 'admin' : role,
    });
    users[key] = user;
    if (workspace) {
      const member = await WorkspaceMemberModel.create({
        workspaceId: workspace.id,
        userId: user.id,
        role,
      });
      if (role === 'dev') {
        await WorkspaceMemberSpecialtyModel.create({
          workspaceId: workspace.id,
          workspaceMemberId: member.id,
          specialty: 'backend',
          createdBy: users.owner.id,
        } as never);
      }
    }
    const sessionId = await sessionManager.createSession(user.id, 'Mutation', '127.0.0.1');
    cookies[key] =
      `${accessTokenCookieName}=${signToken({ userId: user.id, email: user.email, role: user.role, sessionId })}`;
    return user;
  }

  async function call(actor: string, method: string, path: string, body?: unknown) {
    const response = await fetch(`${baseUrl}/workspaces/${workspace.id}${path}`, {
      method,
      headers: {
        Cookie: cookies[actor],
        Origin: 'http://localhost:3000',
        'Content-Type': 'application/json',
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    return { status: response.status, text, json: () => JSON.parse(text) as Record<string, any> };
  }

  async function expectStatus(
    actor: string,
    status: number,
    method: string,
    path: string,
    body?: unknown,
  ) {
    const res = await call(actor, method, path, body);
    assert.strictEqual(
      res.status,
      status,
      `${actor} ${method} ${path} ${JSON.stringify(body)}: ${res.text.slice(0, 240)}`,
    );
    return res;
  }

  const createSubtask = (values: Record<string, unknown>) =>
    TaskModel.create({
      workspaceId: workspace.id,
      parentTaskId: feature.id,
      title: `Subtask ${stamp}`,
      deliveryArea: 'backend',
      status: 'todo',
      priority: 'medium',
      reporterId: users.po.id,
      ...values,
    } as never);

  async function createDraft(createdBy: string, requirementId?: string) {
    const testCase = await TestCaseModel.create({
      workspaceId: workspace.id,
      title: `Draf ${stamp}`,
      testType: 'e2e',
      status: 'draft',
      createdBy,
    } as never);
    if (requirementId) {
      await TestCaseRequirementModel.create({
        workspaceId: workspace.id,
        testCaseId: testCase.id,
        requirementId,
        linkedBy: createdBy,
      } as never);
    }
    const version = await TestCaseVersionModel.create({
      workspaceId: workspace.id,
      testCaseId: testCase.id,
      revision: 1,
      lifecycleStatus: 'draft',
      definitionSnapshot: {
        requirementIds: requirementId ? [requirementId] : [],
        title: testCase.title,
      },
      authoredBy: createdBy,
    } as never);
    return { testCase, version };
  }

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
      name: `Mutation ${stamp}`,
      slug: `mutation-${stamp}`,
      ownerId: owner.id,
    });
    await WorkspaceMemberModel.create({
      workspaceId: workspace.id,
      userId: owner.id,
      role: 'owner',
    });
    await createMember('admin', 'admin');
    await createMember('po', 'po');
    await createMember('dev', 'dev');
    await createMember('qa', 'qa');
    await createMember('otherQa', 'qa');

    feature = await TaskModel.create({
      workspaceId: workspace.id,
      title: `Feature ${stamp}`,
      status: 'todo',
      priority: 'medium',
      reporterId: users.po.id,
    });
    await createSubtask({ deliveryArea: 'qa', assigneeId: users.qa.id, title: 'QA Feature' });
    // The other QA works in the same Workspace, on a different Feature.
    const otherFeature = await TaskModel.create({
      workspaceId: workspace.id,
      title: `Feature lain ${stamp}`,
      status: 'todo',
      priority: 'medium',
      reporterId: users.po.id,
    });
    await createSubtask({
      parentTaskId: otherFeature.id,
      deliveryArea: 'qa',
      assigneeId: users.otherQa.id,
    });
    requirement = await RequirementModel.create({
      workspaceId: workspace.id,
      code: `REQ-M-${stamp}`,
      title: 'Requirement',
      status: 'active',
      createdBy: users.po.id,
    } as never);
    criterion = await AcceptanceCriterionModel.create({
      workspaceId: workspace.id,
      requirementId: requirement.id,
      sequence: 1,
      text: 'Kriteria',
      status: 'active',
      createdBy: users.po.id,
    } as never);
    await TaskRequirementModel.create({
      workspaceId: workspace.id,
      taskId: feature.id,
      requirementId: requirement.id,
      linkedBy: users.po.id,
    } as never);
    brief = await QaDocumentModel.create({
      workspaceId: workspace.id,
      title: 'Brief',
      docType: 'product_brief',
      status: 'approved',
      ownerId: users.po.id,
      currentVersion: 1,
      createdBy: users.po.id,
    } as never);
    await QaDocumentVersionModel.create({
      workspaceId: workspace.id,
      documentId: brief.id,
      version: 1,
      title: 'Brief',
      contentMarkdown: 'Brief',
      inScope: [],
      outScope: [],
      acceptanceCriteria: [],
      createdBy: users.po.id,
    } as never);
    await TaskDocumentModel.create({
      workspaceId: workspace.id,
      taskId: feature.id,
      documentId: brief.id,
      linkType: 'primary_prd',
      linkedBy: users.po.id,
    } as never);
  });

  after(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test('AC-1 only a QA holding a QA Subtask in the Feature reviews its Developer work (K9, RFA-030)', async () => {
    const subtask = await createSubtask({
      status: 'in_review',
      assigneeId: users.dev.id,
      description: 'Asli',
    });
    const path = `/tasks/${subtask.id}`;
    await expectStatus('otherQa', 403, 'PATCH', path, { description: 'Ditimpa' });
    await expectStatus('otherQa', 403, 'PATCH', path, {
      status: 'changes_requested',
      reviewNotes: 'Bukan Feature saya',
    });
    await expectStatus('otherQa', 403, 'PATCH', `${path}/status`, { status: 'done' });
    await expectStatus('otherQa', 403, 'POST', `${path}/complete`, { status: 'done' });
    await subtask.reload();
    assert.strictEqual(subtask.status, 'in_review');
    assert.strictEqual(subtask.description, 'Asli');
    assert.strictEqual(subtask.reviewedBy, null);

    await expectStatus('qa', 200, 'PATCH', path, {
      status: 'changes_requested',
      reviewNotes: 'Perbaiki',
    });
    await subtask.reload();
    await subtask.update({ status: 'in_review' });
    await expectStatus('qa', 200, 'PATCH', path, { status: 'done' });
    await subtask.reload();
    assert.strictEqual(subtask.reviewedBy, users.qa.id);
  });

  test('AC-1 a canceled QA Subtask gives no review right', async () => {
    const canceled = await createSubtask({
      deliveryArea: 'qa',
      assigneeId: users.otherQa.id,
      status: 'canceled',
    });
    const subtask = await createSubtask({ status: 'in_review', assigneeId: users.dev.id });
    await expectStatus('otherQa', 403, 'PATCH', `/tasks/${subtask.id}`, { status: 'done' });
    await canceled.destroy();
  });

  test('AC-2 only the QA of the Feature edits its draft Test Cases (K9, RFA-067)', async () => {
    const { testCase, version } = await createDraft(users.qa.id, requirement.id);
    const mapping = {
      mappings: [{ acceptanceCriterionId: criterion.id, mappingStatus: 'mapped' }],
    };
    const criteriaPath = `/test-cases/${testCase.id}/versions/${version.id}/acceptance-criteria`;
    await expectStatus('otherQa', 403, 'PATCH', `/test-cases/${testCase.id}`, { title: 'Diganti' });
    await expectStatus('otherQa', 403, 'PUT', criteriaPath, mapping);
    await expectStatus('qa', 200, 'PATCH', `/test-cases/${testCase.id}`, { title: 'Judul baru' });
    await expectStatus('qa', 200, 'PUT', criteriaPath, mapping);
  });

  test('AC-2 a draft without a Feature belongs to its author', async () => {
    const { testCase } = await createDraft(users.otherQa.id);
    await expectStatus('qa', 403, 'PATCH', `/test-cases/${testCase.id}`, { title: 'Diganti' });
    await expectStatus('otherQa', 200, 'PATCH', `/test-cases/${testCase.id}`, {
      title: 'Milik saya',
    });
  });

  test('AC-3 the Product Brief changes only through its own path (RFA-074)', async () => {
    const link = `/tasks/${feature.id}/documents/${brief.id}`;
    await expectStatus('otherQa', 403, 'DELETE', link);
    await expectStatus('qa', 400, 'DELETE', link);
    await expectStatus('owner', 400, 'DELETE', link);
    await expectStatus('owner', 400, 'POST', `/documents/${brief.id}/versions`, {
      title: 'Brief',
      contentMarkdown: 'Diam-diam diganti',
    });
    assert.strictEqual(await TaskDocumentModel.count({ where: { documentId: brief.id } }), 1);
    await brief.reload();
    assert.strictEqual(brief.currentVersion, 1);
  });

  test('AC-3 QA links documents only on a Feature they work on', async () => {
    const document = await QaDocumentModel.create({
      workspaceId: workspace.id,
      title: 'Rencana uji',
      docType: 'test_plan',
      status: 'draft',
      ownerId: users.otherQa.id,
      currentVersion: 1,
      createdBy: users.otherQa.id,
    } as never);
    const path = `/tasks/${feature.id}/documents`;
    await expectStatus('otherQa', 403, 'POST', path, { documentId: document.id });
    await expectStatus('qa', 201, 'POST', path, { documentId: document.id });
    await expectStatus('otherQa', 403, 'DELETE', `${path}/${document.id}`);
    await expectStatus('qa', 200, 'DELETE', `${path}/${document.id}`);
  });

  test('AC-4 a Subtask is never created past its start (RFA-031)', async () => {
    for (const deliveryArea of ['backend', 'qa']) {
      for (const status of ['in_review', 'changes_requested', 'done']) {
        await expectStatus('po', 400, 'POST', `/tasks/${feature.id}/subtasks`, {
          title: 'Langsung jadi',
          deliveryArea,
          status,
        });
      }
    }
    await expectStatus('po', 201, 'POST', `/tasks/${feature.id}/subtasks`, {
      title: 'Mulai dari awal',
      deliveryArea: 'backend',
    });
  });

  test('AC-4 a Planner approves Developer work only from review (RFA-031)', async () => {
    const subtask = await createSubtask({ assigneeId: users.dev.id });
    for (const status of ['todo', 'in_progress', 'changes_requested'] as const) {
      await subtask.update({ status });
      for (const actor of ['po', 'admin', 'owner']) {
        await expectStatus(actor, 409, 'PATCH', `/tasks/${subtask.id}`, { status: 'done' });
        await expectStatus(actor, 409, 'POST', `/tasks/${subtask.id}/complete`, { status: 'done' });
      }
    }
    await subtask.update({ status: 'in_review' });
    await expectStatus('po', 200, 'PATCH', `/tasks/${subtask.id}`, { status: 'done' });
    // Canceling stays possible at any stage.
    const canceled = await createSubtask({ assigneeId: users.dev.id });
    await expectStatus('po', 200, 'POST', `/tasks/${canceled.id}/complete`, { status: 'canceled' });
  });

  test('AC-5 the assignee of finished work is fixed on every path (RFA-032)', async () => {
    await createMember('dev2', 'dev');
    for (const status of ['done', 'canceled'] as const) {
      const subtask = await createSubtask({ assigneeId: users.dev.id, status });
      const path = `/tasks/${subtask.id}`;
      await expectStatus('po', 409, 'PATCH', path, { assigneeId: users.dev2.id });
      await expectStatus('po', 409, 'PATCH', path, { assigneeId: null });
      await expectStatus('po', 200, 'PATCH', path, {
        assigneeId: users.dev.id,
        priority: 'high',
      });
      await subtask.reload();
      assert.strictEqual(subtask.assigneeId, users.dev.id);
    }
  });

  test('AC-5 a reopened Subtask can change its assignee (RFA-032)', async () => {
    await createMember('dev3', 'dev');
    const subtask = await createSubtask({ assigneeId: users.dev.id, status: 'done' });
    const path = `/tasks/${subtask.id}`;
    await expectStatus('po', 200, 'PATCH', path, { status: 'in_progress' });
    await expectStatus('po', 200, 'PATCH', path, { assigneeId: users.dev3.id });
    await subtask.reload();
    assert.strictEqual(subtask.assigneeId, users.dev3.id);
  });

  test('FLOW-001 returned work goes back to review only after the Developer starts the fix (RFA-191)', async () => {
    const subtask = await createSubtask({ assigneeId: users.dev.id, status: 'in_review' });
    const path = `/tasks/${subtask.id}`;
    await expectStatus('po', 200, 'PATCH', path, {
      status: 'changes_requested',
      reviewNotes: 'Tolak NIK dengan spasi di depan',
    });
    await expectStatus('dev', 403, 'PATCH', path, { status: 'in_review' });
    await expectStatus('dev', 200, 'PATCH', path, { status: 'in_progress' });
    await expectStatus('dev', 200, 'PATCH', path, { status: 'in_review' });
    await subtask.reload();
    // The note stays on the Subtask so the Developer and the reviewer can read it while it is fixed.
    assert.strictEqual(subtask.reviewNotes, 'Tolak NIK dengan spasi di depan');
  });

  test('FLOW-014 a Planner reopens finished and canceled work with a reason (RFA-190)', async () => {
    for (const [from, to] of [
      ['done', 'in_progress'],
      ['canceled', 'todo'],
    ] as const) {
      const subtask = await createSubtask({ assigneeId: users.dev.id, status: from });
      await expectStatus('dev', 403, 'PATCH', `/tasks/${subtask.id}`, { status: to });
      await expectStatus('po', 200, 'PATCH', `/tasks/${subtask.id}`, {
        status: to,
        reviewNotes: 'Ganti pelaksana',
      });
      await subtask.reload();
      assert.strictEqual(subtask.status, to);
      assert.strictEqual(subtask.reviewNotes, 'Ganti pelaksana');
    }
  });

  test('AC-6 only a QA member can be given a QA Subtask (RFA-033)', async () => {
    const subtask = await createSubtask({ deliveryArea: 'qa', assigneeId: users.qa.id });
    for (const key of ['po', 'admin', 'owner', 'dev']) {
      const assigneeId = users[key].id;
      await expectStatus('owner', 400, 'POST', `/tasks/${feature.id}/subtasks`, {
        title: 'Uji',
        deliveryArea: 'qa',
        assigneeId,
        allowRoleMismatch: true,
        roleMismatchReason: 'Darurat',
      });
      await expectStatus('po', 400, 'PATCH', `/tasks/${subtask.id}`, { assigneeId });
      await subtask.reload();
      await expectStatus('po', 400, 'POST', `/tasks/${subtask.id}/reassign`, {
        assigneeId,
        expectedUpdatedAt: subtask.updatedAt.toISOString(),
      });
    }
    await expectStatus('po', 200, 'PATCH', `/tasks/${subtask.id}`, {
      assigneeId: users.otherQa.id,
    });
    await subtask.destroy();
  });

  test('AC-7 a role changes only after open work has moved (K12, RFA-179)', async () => {
    await createMember('leaving', 'qa');
    const member = `/members/${users.leaving.id}`;
    const subtask = await createSubtask({ deliveryArea: 'qa', assigneeId: users.leaving.id });
    for (const body of [
      { role: 'dev', specialties: ['backend'] },
      { role: 'support' },
      { role: 'po' },
      { role: 'admin' },
    ]) {
      const res = await expectStatus('owner', 409, 'PATCH', member, body);
      assert.ok(res.text.includes('1'), 'the answer says how much work is left');
    }
    await subtask.update({ assigneeId: users.qa.id });
    const bug = await BugModel.create({
      workspaceId: workspace.id,
      featureTaskId: feature.id,
      requirementId: requirement.id,
      title: 'Bug terbuka',
      reproductionDetails: 'Langkah.',
      severity: 'high',
      status: 'open',
      source: 'qa_test',
      createdBy: users.qa.id,
      assigneeId: users.leaving.id,
    } as never);
    await expectStatus('owner', 409, 'PATCH', member, { role: 'support' });
    await bug.update({ assigneeId: users.dev.id });
    // Finished work does not hold a role.
    await createSubtask({ deliveryArea: 'qa', assigneeId: users.leaving.id, status: 'done' });
    await expectStatus('owner', 200, 'PATCH', member, { role: 'support' });
  });

  test('AC-7 inviting an expired member back with another role follows the same rule', async () => {
    const user = await createMember('returning', 'qa');
    await createSubtask({ deliveryArea: 'qa', assigneeId: user.id });
    await WorkspaceMemberModel.update(
      { expiresAt: new Date(Date.now() - 60_000) },
      { where: { userId: user.id } },
    );
    const invite = (role: string) => ({
      email: user.email,
      assignments: [
        {
          workspaceId: workspace.id,
          role,
          specialties: role === 'dev' ? ['backend'] : [],
        },
      ],
    });
    await expectStatus('owner', 409, 'POST', '/members', invite('dev'));
    await expectStatus('owner', 201, 'POST', '/members', invite('qa'));
  });

  test('AC-8 limiting access warns about open work and keeps the name visible (K12)', async () => {
    const user = await createMember('temporary', 'dev');
    await createSubtask({ assigneeId: user.id });
    const overview = await fetch(`${baseUrl}/me/member-access`, {
      headers: { Cookie: cookies.owner },
    });
    const body = (await overview.json()) as Record<string, any>;
    const people = (body.data ?? body).people as Array<Record<string, any>>;
    const membership = people
      .find((person) => person.userId === user.id)!
      .memberships.find((item: Record<string, unknown>) => item.workspaceId === workspace.id);
    assert.strictEqual(membership.openWorkCount, 1);

    const path = '/members/former-assignees';
    const empty = (await expectStatus('po', 200, 'GET', path)).json();
    assert.ok(
      !JSON.stringify(empty).includes(user.id),
      'an active member is not a former assignee',
    );
    await WorkspaceMemberModel.update(
      { expiresAt: new Date(Date.now() - 60_000) },
      { where: { userId: user.id } },
    );
    const listed = (await expectStatus('po', 200, 'GET', path)).json();
    assert.deepStrictEqual(
      listed.data.find((item: Record<string, unknown>) => item.userId === user.id),
      { userId: user.id, name: user.name },
    );
  });

  test('AC-9 permission to create Tasks always ends, 30 days by default (K13, RFA-002)', async () => {
    const path = '/task-creation-permissions';
    const DAY = 86_400_000;
    for (const body of [{ userId: users.qa.id }, { userId: users.qa.id, expiresAt: null }]) {
      await expectStatus('owner', 201, 'POST', path, body);
      const permission = await TaskCreationPermissionModel.findOne({
        where: { workspaceId: workspace.id, userId: users.qa.id },
      });
      const days = (permission!.expiresAt!.getTime() - Date.now()) / DAY;
      assert.ok(days > 29.9 && days <= 30, `ends in ${days} days`);
    }
    for (const expiresAt of [new Date(Date.now() - DAY).toISOString(), 'besok']) {
      await expectStatus('owner', 400, 'POST', path, { userId: users.qa.id, expiresAt });
    }
    const chosen = new Date(Date.now() + 5 * DAY).toISOString();
    await expectStatus('owner', 201, 'POST', path, { userId: users.qa.id, expiresAt: chosen });
  });

  test('AC-9 a permission from before the rule ends 30 days after it was last given', async () => {
    const grant = await TaskCreationPermissionModel.create({
      workspaceId: workspace.id,
      userId: users.dev.id,
      grantedBy: users.owner.id,
      expiresAt: null,
    });
    const create = () =>
      taskService.createTask(
        users.dev.id,
        CreateTaskSchema.parse({ workspaceId: workspace.id, title: 'Ide Developer' }),
      );
    await create();
    const list = (await expectStatus('owner', 200, 'GET', '/task-creation-permissions')).text;
    const end = new Date(grant.updatedAt.getTime() + 30 * 86_400_000).toISOString();
    assert.ok(list.includes(end), 'the list shows when it ends');

    await sequelize.query(
      "UPDATE task_creation_permissions SET updated_at = NOW() - INTERVAL '31 days' WHERE id = :id",
      { replacements: { id: grant.id } },
    );
    await assert.rejects(create, /FORBIDDEN: Only Product Owner, Admin, or Owner can create tasks/);
  });

  test('AC-10 only the QA of the Feature uses its daily PO reminder (RFA-041)', async () => {
    await expectStatus('otherQa', 403, 'POST', `/features/${feature.id}/remind-po`, {});
  });
});
