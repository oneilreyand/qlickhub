import assert from 'node:assert';
import type { Server } from 'node:http';
import { after, before, describe, test } from 'node:test';
import { LeaderFeatureDetailSchema, LeaderPipelineSummarySchema } from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  TaskBlockerModel,
  TaskModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';
import { addDays } from '../../myWork/workReportRules.js';
import { todayInTimeZone } from '../../workspaces/internal/workingDays.js';

/** LEADER-PIPELINE-HUB P12 (AC-12.1) on PostgreSQL; no mocks. */
describe('Leader Feature detail HTTP / PostgreSQL Integration (LEADER-PIPELINE-HUB P12)', () => {
  const stamp = Date.now();
  let server: Server;
  let baseUrl: string;
  let wsA: WorkspaceModel;
  let wsB: WorkspaceModel;
  let feature: TaskModel;
  let featureB: TaskModel;
  const sub: Record<string, TaskModel> = {};
  const users: Record<string, UserModel> = {};
  const cookies: Record<string, string> = {};
  const today = todayInTimeZone('Asia/Jakarta', new Date());

  async function member(
    key: string,
    workspace: WorkspaceModel,
    role: 'owner' | 'po' | 'dev',
    name = `Detail ${key}`,
  ) {
    if (!users[key]) {
      users[key] = await UserModel.create({
        email: `${key}-detail-${stamp}@example.com`,
        passwordHash: 'hashed_pw',
        name,
        role: role === 'owner' ? 'admin' : role,
      });
      const sessionId = await sessionManager.createSession(users[key].id, 'Detail', '127.0.0.1');
      cookies[key] =
        `${accessTokenCookieName}=${signToken({ userId: users[key].id, email: users[key].email, role: users[key].role, sessionId })}`;
    }
    await WorkspaceMemberModel.create({ workspaceId: workspace.id, userId: users[key].id, role });
  }

  const subtask = (
    key: string,
    parent: TaskModel,
    title: string,
    status: 'todo' | 'in_progress' | 'done',
    dates: [string, string] | null,
  ) =>
    TaskModel.create({
      workspaceId: parent.workspaceId,
      parentTaskId: parent.id,
      deliveryArea: 'backend',
      title,
      status,
      priority: 'medium',
      reporterId: users.po.id,
      assigneeId: users.dev.id,
      startDate: dates?.[0] ?? null,
      dueDate: dates?.[1] ?? null,
      effort: 'm',
      ...(status === 'done' ? { completedAt: new Date() } : {}),
    }).then((task) => (sub[key] = task));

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
    const seed = await UserModel.create({
      email: `seed-detail-${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Seed',
      role: 'admin',
    });
    wsA = await WorkspaceModel.create({
      name: `A Detail ${stamp}`,
      slug: `a-detail-${stamp}`,
      ownerId: seed.id,
    });
    wsB = await WorkspaceModel.create({
      name: `B Detail ${stamp}`,
      slug: `b-detail-${stamp}`,
      ownerId: seed.id,
    });
    await member('owner', wsA, 'owner');
    await member('po', wsA, 'po', `Sari ${stamp}`);
    await member('po', wsB, 'po');
    await member('dev', wsA, 'dev', `Rina ${stamp}`);

    feature = await TaskModel.create({
      workspaceId: wsA.id,
      title: `Refund otomatis ${stamp}`,
      status: 'in_progress',
      priority: 'medium',
      reporterId: users.po.id,
      startDate: addDays(today, -14),
      dueDate: addDays(today, 10),
    });
    await subtask('blocked', feature, `API refund ${stamp}`, 'in_progress', [
      addDays(today, -2),
      addDays(today, 3),
    ]);
    await subtask('late', feature, `Webhook ${stamp}`, 'in_progress', [
      addDays(today, -5),
      addDays(today, -1),
    ]);
    await subtask('unscheduled', feature, `Uji end-to-end ${stamp}`, 'todo', null);
    await subtask('done', feature, `Skema ${stamp}`, 'done', [
      addDays(today, -9),
      addDays(today, -7),
    ]);
    await TaskBlockerModel.create({
      workspaceId: wsA.id,
      taskId: sub.blocked.id,
      category: 'external',
      description: `Sandbox bank ${stamp}`,
      picUserId: users.dev.id,
      openedBy: users.dev.id,
    });

    featureB = await TaskModel.create({
      workspaceId: wsB.id,
      title: `Rahasia B ${stamp}`,
      status: 'in_progress',
      priority: 'medium',
      reporterId: users.po.id,
    });
  });

  after(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test('AC-12.1: header, stages and reasons match the Ikhtisar; Subtasks with notes', async () => {
    const [detailResponse, pipelineResponse] = await Promise.all([
      fetch(`${baseUrl}/leader/features/${feature.id}`, { headers: { Cookie: cookies.owner } }),
      fetch(`${baseUrl}/leader/pipeline?workspaceIds=${wsA.id}`, {
        headers: { Cookie: cookies.owner },
      }),
    ]);
    assert.strictEqual(detailResponse.status, 200);
    const detail = LeaderFeatureDetailSchema.parse(
      ((await detailResponse.json()) as { data: unknown }).data,
    );
    const pipeline = LeaderPipelineSummarySchema.parse(
      ((await pipelineResponse.json()) as { data: unknown }).data,
    );
    const row = pipeline.features.find((f) => f.featureId === feature.id)!;

    assert.strictEqual(detail.feature.title, `Refund otomatis ${stamp}`);
    assert.strictEqual(detail.feature.workspaceName, `A Detail ${stamp}`);
    assert.strictEqual(detail.feature.ownerName, `Sari ${stamp}`);
    assert.strictEqual(detail.feature.ownerRole, 'po');
    assert.strictEqual(detail.feature.targetDate, addDays(today, 10));
    assert.strictEqual(detail.feature.health, row.health);
    assert.strictEqual(detail.feature.currentStage, row.currentStage);
    assert.deepStrictEqual(detail.feature.stages, row.stages);
    assert.deepStrictEqual(detail.reasons, row.reasons);
    const cell = row.stages[row.currentStage];
    if (cell && (cell.state === 'active' || cell.state === 'held')) {
      assert.strictEqual(detail.feature.currentStageSince, addDays(today, -cell.days));
    }
    assert.ok(detail.reasons.some((reason) => reason.code === 'open_blocker'));

    const notes = new Map(detail.subtasks.map((s) => [s.title, [s.note, s.assigneeName]]));
    assert.deepStrictEqual(notes.get(`API refund ${stamp}`), ['blocked', `Rina ${stamp}`]);
    assert.deepStrictEqual(notes.get(`Webhook ${stamp}`), ['late', `Rina ${stamp}`]);
    assert.deepStrictEqual(notes.get(`Uji end-to-end ${stamp}`), ['unscheduled', `Rina ${stamp}`]);
    assert.deepStrictEqual(notes.get(`Skema ${stamp}`), ['done', `Rina ${stamp}`]);
    assert.deepStrictEqual(
      detail.openBlockers.map((b) => b.description),
      [`Sandbox bank ${stamp}`],
    );
  });

  test('Owner/Admin only; Features outside led Workspaces look missing', async () => {
    const notLed = await fetch(`${baseUrl}/leader/features/${featureB.id}`, {
      headers: { Cookie: cookies.owner },
    });
    assert.strictEqual(notLed.status, 404);
    assert.ok(!(await notLed.text()).includes(`Rahasia B ${stamp}`));
    const subtaskId = await fetch(`${baseUrl}/leader/features/${sub.blocked.id}`, {
      headers: { Cookie: cookies.owner },
    });
    assert.strictEqual(subtaskId.status, 404, 'a Subtask id is not a Feature');
    const invalid = await fetch(`${baseUrl}/leader/features/bukan-uuid`, {
      headers: { Cookie: cookies.owner },
    });
    assert.strictEqual(invalid.status, 404);
    const developer = await fetch(`${baseUrl}/leader/features/${feature.id}`, {
      headers: { Cookie: cookies.dev },
    });
    assert.strictEqual(developer.status, 403);
    const anonymous = await fetch(`${baseUrl}/leader/features/${feature.id}`);
    assert.strictEqual(anonymous.status, 401);
  });
});
