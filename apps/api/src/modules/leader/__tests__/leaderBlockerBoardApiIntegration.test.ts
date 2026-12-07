import assert from 'node:assert';
import type { Server } from 'node:http';
import { after, before, describe, test } from 'node:test';
import { LeaderBlockerBoardSchema } from '@qlick/contracts';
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

/**
 * LEADER-PIPELINE-HUB P9 (AC-9.1, AC-9.2) on PostgreSQL; no mocks. Ages are set explicitly so
 * the numbers can be worked out by hand.
 */
describe('Leader blocker board HTTP / PostgreSQL Integration (LEADER-PIPELINE-HUB P9)', () => {
  const stamp = Date.now();
  const HOUR = 60 * 60 * 1000;
  let server: Server;
  let baseUrl: string;
  let wsA: WorkspaceModel;
  let wsB: WorkspaceModel;
  const users: Record<string, UserModel> = {};
  const cookies: Record<string, string> = {};
  const hiddenDescription = `Rahasia B ${stamp}`;

  async function member(key: string, workspace: WorkspaceModel, role: 'owner' | 'dev') {
    if (!users[key]) {
      users[key] = await UserModel.create({
        email: `${key}-blockers-${stamp}@example.com`,
        passwordHash: 'hashed_pw',
        name: `Blockers ${key}`,
        role: role === 'owner' ? 'admin' : role,
      });
      const sessionId = await sessionManager.createSession(users[key].id, 'Blockers', '127.0.0.1');
      cookies[key] =
        `${accessTokenCookieName}=${signToken({ userId: users[key].id, email: users[key].email, role: users[key].role, sessionId })}`;
    }
    await WorkspaceMemberModel.create({ workspaceId: workspace.id, userId: users[key].id, role });
  }

  async function blocker(
    workspace: WorkspaceModel,
    taskId: string,
    category: 'clarification' | 'dependency' | 'external',
    description: string,
    openedHoursAgo: number,
    resolvedHoursAgo?: number,
  ) {
    const now = Date.now();
    const row = await TaskBlockerModel.create({
      workspaceId: workspace.id,
      taskId,
      category,
      description,
      picUserId: users.dev.id,
      openedBy: users.dev.id,
    });
    await row.update({
      openedAt: new Date(now - openedHoursAgo * HOUR),
      ...(resolvedHoursAgo !== undefined
        ? { resolvedAt: new Date(now - resolvedHoursAgo * HOUR), resolvedBy: users.dev.id }
        : {}),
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
    const seed = await UserModel.create({
      email: `seed-blockers-${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Seed',
      role: 'admin',
    });
    wsA = await WorkspaceModel.create({
      name: `A Blockers ${stamp}`,
      slug: `a-blockers-${stamp}`,
      ownerId: seed.id,
    });
    wsB = await WorkspaceModel.create({
      name: `B Blockers ${stamp}`,
      slug: `b-blockers-${stamp}`,
      ownerId: seed.id,
    });
    await member('owner', wsA, 'owner');
    await member('dev', wsA, 'dev');
    await member('dev', wsB, 'dev');

    const makeFeature = async (workspace: WorkspaceModel, title: string) => {
      const feature = await TaskModel.create({
        workspaceId: workspace.id,
        title,
        status: 'in_progress',
        priority: 'medium',
        reporterId: users.owner?.id ?? seed.id,
      });
      const subtask = await TaskModel.create({
        workspaceId: workspace.id,
        parentTaskId: feature.id,
        deliveryArea: 'backend',
        title: `${title} API`,
        status: 'in_progress',
        priority: 'medium',
        reporterId: feature.reporterId,
        assigneeId: users.dev.id,
      });
      return { feature, subtask };
    };
    const a = await makeFeature(wsA, `Refund ${stamp}`);
    const b = await makeFeature(wsB, `Feature B ${stamp}`);

    // Open in A: 100 h (> 72 h) and 20 h → average (100 + 20) / 2 / 24 = 2.5 days.
    await blocker(wsA, a.subtask.id, 'external', `Sandbox bank ${stamp}`, 100);
    await blocker(wsA, a.subtask.id, 'clarification', `Aturan retensi ${stamp}`, 20);
    // Resolved in A within 30 days: 48 h and 24 h to resolve → average 1.5 days.
    await blocker(wsA, a.subtask.id, 'clarification', `Lama 1 ${stamp}`, 96, 48);
    await blocker(wsA, a.subtask.id, 'dependency', `Lama 2 ${stamp}`, 72, 48);
    // Opened 40 days ago and resolved 35 days ago: outside every 30-day number.
    await blocker(wsA, a.subtask.id, 'dependency', `Sangat lama ${stamp}`, 40 * 24, 35 * 24);
    // Workspace B is not led: never counted, never shown.
    await blocker(wsB, b.subtask.id, 'external', hiddenDescription, 10);
  });

  after(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test('AC-9.1/AC-9.2: open list, > 3 days, ages, 30-day resolution and category pattern', async () => {
    const response = await fetch(`${baseUrl}/leader/blockers?workspaceIds=${wsA.id}`, {
      headers: { Cookie: cookies.owner },
    });
    assert.strictEqual(response.status, 200);
    const text = await response.text();
    const data = LeaderBlockerBoardSchema.parse(JSON.parse(text).data);

    assert.deepStrictEqual(
      data.open.map((b) => [b.description, b.overThreeDays, b.ageDays]),
      [
        [`Sandbox bank ${stamp}`, true, 4],
        [`Aturan retensi ${stamp}`, false, 0],
      ],
    );
    assert.strictEqual(data.open[0].featureTitle, `Refund ${stamp}`);
    assert.strictEqual(data.open[0].taskTitle, `Refund ${stamp} API`);
    assert.deepStrictEqual(data.stats, {
      open: 2,
      openWorkspaceCount: 1,
      overThreeDays: 1,
      averageOpenAgeDays: 2.5,
      resolvedLast30Days: 2,
      averageResolutionDays: 1.5,
    });
    // Opened in the last 30 days: external 1, clarification 2, dependency 1 (the 40-day one is out).
    assert.deepStrictEqual(data.pattern30Days, [
      { category: 'clarification', count: 2 },
      { category: 'dependency', count: 1 },
      { category: 'external', count: 1 },
    ]);
    assert.ok(!text.includes(hiddenDescription), 'Workspaces not led never leak');
  });

  test('Owner/Admin only: Developer 403, anonymous 401, bad filter 400', async () => {
    const denied = await fetch(`${baseUrl}/leader/blockers`, { headers: { Cookie: cookies.dev } });
    assert.strictEqual(denied.status, 403);
    const anonymous = await fetch(`${baseUrl}/leader/blockers`);
    assert.strictEqual(anonymous.status, 401);
    const invalid = await fetch(`${baseUrl}/leader/blockers?workspaceIds=bukan-uuid`, {
      headers: { Cookie: cookies.owner },
    });
    assert.strictEqual(invalid.status, 400);
  });
});
