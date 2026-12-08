import assert from 'node:assert';
import type { Server } from 'node:http';
import { after, before, describe, test } from 'node:test';
import { LeaderWorkloadSchema } from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  TaskModel,
  UserCapacityModel,
  UserModel,
  UserTimeOffModel,
  WorkspaceMemberModel,
  WorkspaceMemberSpecialtyModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';
import { addDays } from '../../myWork/workReportRules.js';
import { currentWeek } from '../teamLoad.js';

/**
 * LEADER-PIPELINE-HUB P8 (AC-8.1, AC-8.2) on PostgreSQL; no mocks. Numbers worked out by hand:
 * dev has capacity 10 points/week (2/day), qa the default 15 (3/day).
 */
describe('Leader workload HTTP / PostgreSQL Integration (LEADER-PIPELINE-HUB P8)', () => {
  const stamp = Date.now();
  let server: Server;
  let baseUrl: string;
  let wsA: WorkspaceModel;
  let wsB: WorkspaceModel;
  const users: Record<string, UserModel> = {};
  const cookies: Record<string, string> = {};
  const week = currentWeek('Asia/Jakarta', new Date());
  const nextMonday = addDays(week.from, 7);
  const hiddenTitle = `Rahasia B ${stamp}`;

  async function member(
    key: string,
    workspace: WorkspaceModel,
    role: 'owner' | 'po' | 'dev' | 'qa',
  ) {
    if (!users[key]) {
      const user = await UserModel.create({
        email: `${key}-workload-${stamp}@example.com`,
        passwordHash: 'hashed_pw',
        name: `Workload ${key}`,
        role: role === 'owner' ? 'admin' : role,
      });
      const sessionId = await sessionManager.createSession(user.id, 'Workload', '127.0.0.1');
      cookies[key] =
        `${accessTokenCookieName}=${signToken({ userId: user.id, email: user.email, role: user.role, sessionId })}`;
      users[key] = user;
    }
    return WorkspaceMemberModel.create({ workspaceId: workspace.id, userId: users[key].id, role });
  }

  const subtask = (
    parent: TaskModel,
    title: string,
    assignee: string,
    effort: 'm' | 'l' | 'xl' | null,
    startDate: string,
    dueDate: string,
  ) =>
    TaskModel.create({
      workspaceId: parent.workspaceId,
      parentTaskId: parent.id,
      deliveryArea: 'backend',
      title,
      status: 'in_progress',
      priority: 'medium',
      reporterId: users.owner.id,
      assigneeId: users[assignee].id,
      startDate,
      dueDate,
      effort,
    });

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
      email: `seed-workload-${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Seed',
      role: 'admin',
    });
    wsA = await WorkspaceModel.create({
      name: `A Workload ${stamp}`,
      slug: `a-workload-${stamp}`,
      ownerId: seed.id,
    });
    wsB = await WorkspaceModel.create({
      name: `B Workload ${stamp}`,
      slug: `b-workload-${stamp}`,
      ownerId: seed.id,
    });
    await member('owner', wsA, 'owner');
    const devA = await member('dev', wsA, 'dev');
    await member('dev', wsB, 'dev');
    await member('qa', wsA, 'qa');
    await member('idlepo', wsA, 'po');
    await member('other', wsB, 'po');
    await WorkspaceMemberSpecialtyModel.create({
      workspaceId: wsA.id,
      workspaceMemberId: devA.id,
      specialty: 'backend',
      createdBy: users.owner.id,
    });
    await UserCapacityModel.create({ userId: users.dev.id, weeklyPoints: 10 });
    // qa is away the whole of next week → "Cuti".
    await UserTimeOffModel.create({
      userId: users.qa.id,
      startDate: nextMonday,
      endDate: addDays(nextMonday, 6),
    });

    const featureA = await TaskModel.create({
      workspaceId: wsA.id,
      title: `Feature A ${stamp}`,
      status: 'in_progress',
      priority: 'medium',
      reporterId: users.owner.id,
    });
    const featureB = await TaskModel.create({
      workspaceId: wsB.id,
      title: `Feature B ${stamp}`,
      status: 'in_progress',
      priority: 'medium',
      reporterId: users.other.id,
    });
    const friday = addDays(week.from, 4);
    // Week 1: dev XL (8) in A → 8/10 = 80%. Week 2: dev L (5) in B (not led) → 50%.
    await subtask(featureA, `API A ${stamp}`, 'dev', 'xl', week.from, friday);
    await subtask(featureB, hiddenTitle, 'dev', 'l', nextMonday, addDays(nextMonday, 4));
    // qa: M (3) this week → 3/15 = 20%; one Subtask without effort this week.
    await subtask(featureA, `QA A ${stamp}`, 'qa', 'm', week.from, friday);
    await subtask(featureA, `QA tanpa effort ${stamp}`, 'qa', null, week.from, friday);
  });

  after(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test('AC-8.1: members × 4 weeks in points vs capacity, time off, and "Lihat kerjaan"', async () => {
    const response = await fetch(`${baseUrl}/leader/workload?workspaceIds=${wsA.id}`, {
      headers: { Cookie: cookies.owner },
    });
    assert.strictEqual(response.status, 200);
    const text = await response.text();
    const data = LeaderWorkloadSchema.parse(JSON.parse(text).data);

    assert.deepStrictEqual(
      data.weeks.map((w) => w.from),
      [0, 7, 14, 21].map((days) => addDays(week.from, days)),
    );
    const byName = new Map(data.members.map((m) => [m.name, m]));
    assert.ok(!byName.has('Workload owner'), 'leaders without work are not listed');
    assert.ok(!byName.has('Workload idlepo'), 'Product Owners without work are not listed (U4)');

    const dev = byName.get('Workload dev')!;
    assert.strictEqual(dev.area, 'backend');
    assert.strictEqual(dev.workspaceCount, 2);
    assert.deepStrictEqual(
      dev.weeks.map((w) => w.percent),
      [80, 50, 0, 0],
    );
    // Only the Subtask from the led Workspace is named; the other is counted.
    assert.deepStrictEqual(
      dev.subtasks.map((s) => s.title),
      [`API A ${stamp}`],
    );
    assert.strictEqual(dev.subtasks[0].featureTitle, `Feature A ${stamp}`);
    assert.strictEqual(dev.otherWorkspaceSubtaskCount, 1);
    assert.ok(!text.includes(hiddenTitle), 'titles from Workspaces not led never leak');

    const qa = byName.get('Workload qa')!;
    assert.deepStrictEqual(
      qa.weeks.map((w) => [w.percent, w.onLeave, w.unmeasuredCount]),
      [
        [20, false, 1],
        [0, true, 0],
        [0, false, 0],
        [0, false, 0],
      ],
    );

    // AC-8.2: Subtasks without effort are reported as a count, not as 0.
    assert.strictEqual(data.unmeasuredSubtaskCount, 1);
    assert.deepStrictEqual(
      data.areas.map((a) => [a.key, a.percent]),
      [
        ['backend', 80],
        ['qa', 20],
      ],
    );
  });

  test('weeks=8 returns eight weeks; other values are rejected; non-leaders get 403', async () => {
    const eight = await fetch(`${baseUrl}/leader/workload?weeks=8`, {
      headers: { Cookie: cookies.owner },
    });
    assert.strictEqual(eight.status, 200);
    const data = LeaderWorkloadSchema.parse(((await eight.json()) as { data: unknown }).data);
    assert.strictEqual(data.weeks.length, 8);
    for (const member of data.members) assert.strictEqual(member.weeks.length, 8);

    const invalid = await fetch(`${baseUrl}/leader/workload?weeks=5`, {
      headers: { Cookie: cookies.owner },
    });
    assert.strictEqual(invalid.status, 400);

    const denied = await fetch(`${baseUrl}/leader/workload`, { headers: { Cookie: cookies.dev } });
    assert.strictEqual(denied.status, 403);

    const anonymous = await fetch(`${baseUrl}/leader/workload`);
    assert.strictEqual(anonymous.status, 401);
  });
});
