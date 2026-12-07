import assert from 'node:assert';
import type { Server } from 'node:http';
import { after, before, describe, test } from 'node:test';
import { LeaderQualityBoardSchema, LeaderPipelineSummarySchema } from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  BugModel,
  RequirementModel,
  TaskActivityModel,
  TaskModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';
import { qualityFeatureStatus, weekRange } from '../qualityBoard.js';

/**
 * LEADER-PIPELINE-HUB P10 (AC-10.1, AC-10.2) on PostgreSQL; no mocks. Dates are set explicitly
 * so every number can be worked out by hand.
 */
describe('Leader quality board HTTP / PostgreSQL Integration (LEADER-PIPELINE-HUB P10)', () => {
  const stamp = Date.now();
  const DAY = 86_400_000;
  const ago = (days: number) => new Date(Date.now() - days * DAY);
  let server: Server;
  let baseUrl: string;
  let wsA: WorkspaceModel;
  let wsB: WorkspaceModel;
  let active: TaskModel;
  let done: TaskModel;
  const users: Record<string, UserModel> = {};
  const cookies: Record<string, string> = {};

  async function user(key: string, role: 'admin' | 'dev') {
    users[key] = await UserModel.create({
      email: `${key}-quality-${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: `Quality ${key}`,
      role,
    });
    const sessionId = await sessionManager.createSession(users[key].id, 'Quality', '127.0.0.1');
    cookies[key] =
      `${accessTokenCookieName}=${signToken({ userId: users[key].id, email: users[key].email, role, sessionId })}`;
  }

  async function bug(
    workspace: WorkspaceModel,
    feature: TaskModel,
    requirementId: string,
    environment: 'staging' | 'production',
    status: 'open' | 'resolved' | 'verified' | 'reopened',
    daysAgo: number,
  ) {
    const row = await BugModel.create({
      workspaceId: workspace.id,
      featureTaskId: feature.id,
      requirementId,
      assigneeId: users.dev.id,
      title: `Bug ${environment} ${status} ${daysAgo}`,
      severity: 'medium',
      status,
      environment,
      reproductionDetails: 'Langkah',
      createdBy: workspace.id === wsA.id ? users.owner.id : users.dev.id,
      // DB rule: resolved_at only for resolved/verified, verified_at only for verified.
      resolvedAt: status === 'resolved' || status === 'verified' ? ago(daysAgo - 1) : null,
      verifiedAt: status === 'verified' ? ago(daysAgo - 1) : null,
    } as never);
    await sequelize.query(`UPDATE bugs SET created_at = :at WHERE id = :id`, {
      replacements: { at: ago(daysAgo), id: row.id },
    });
  }

  async function doneSubtask(parent: TaskModel, history: string[]) {
    const task = await TaskModel.create({
      workspaceId: parent.workspaceId,
      parentTaskId: parent.id,
      deliveryArea: 'backend',
      title: `Selesai ${history.join('-') || 'tanpa-histori'}`,
      status: 'todo',
      priority: 'medium',
      reporterId: users.owner.id,
    } as never);
    await sequelize.query(
      `UPDATE tasks SET status = 'done', created_at = :created, completed_at = :completed WHERE id = :id`,
      { replacements: { created: ago(10), completed: ago(2), id: task.id } },
    );
    for (const [index, status] of history.entries()) {
      const activity = await TaskActivityModel.create({
        workspaceId: parent.workspaceId,
        taskId: task.id,
        actorId: users.owner.id,
        action: 'subtask.status_updated',
        metadataJson: { changes: { status: { old: null, new: status } } },
      });
      await sequelize.query(`UPDATE task_activity SET created_at = :at WHERE id = :id`, {
        replacements: { at: ago(9 - index), id: activity.id },
      });
    }
  }

  const get = (actor: string | null, path: string) =>
    fetch(`${baseUrl}${path}`, { headers: actor ? { Cookie: cookies[actor] } : {} });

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
    await user('owner', 'admin');
    await user('dev', 'dev');
    wsA = await WorkspaceModel.create({
      name: `Quality A ${stamp}`,
      slug: `quality-a-${stamp}`,
      ownerId: users.owner.id,
    });
    wsB = await WorkspaceModel.create({
      name: `Quality B ${stamp}`,
      slug: `quality-b-${stamp}`,
      ownerId: users.dev.id,
    });
    await WorkspaceMemberModel.bulkCreate([
      { workspaceId: wsA.id, userId: users.owner.id, role: 'owner' },
      { workspaceId: wsA.id, userId: users.dev.id, role: 'dev' },
      { workspaceId: wsB.id, userId: users.dev.id, role: 'owner' },
    ]);
    const feature = (workspace: WorkspaceModel, title: string, status: 'in_progress' | 'done') =>
      TaskModel.create({
        workspaceId: workspace.id,
        title: `${title} ${stamp}`,
        status,
        priority: 'medium',
        reporterId: workspace.id === wsA.id ? users.owner.id : users.dev.id,
      } as never);
    active = await feature(wsA, 'Refund', 'in_progress');
    done = await feature(wsA, 'Top-up', 'done');
    const hidden = await feature(wsB, 'Rahasia B', 'in_progress');
    const requirement = (workspace: WorkspaceModel) =>
      RequirementModel.create({
        workspaceId: workspace.id,
        code: `REQ-Q-${workspace.slug}`,
        title: 'Kualitas',
        createdBy: workspace.id === wsA.id ? users.owner.id : users.dev.id,
      } as never);
    const reqA = await requirement(wsA);
    const reqB = await requirement(wsB);

    // Last 30 days in A: staging 4, production 2.
    await bug(wsA, active, reqA.id, 'staging', 'reopened', 3); // fixed, reopened
    await bug(wsA, active, reqA.id, 'staging', 'resolved', 5); // fixed
    await bug(wsA, active, reqA.id, 'staging', 'open', 6);
    await bug(wsA, active, reqA.id, 'production', 'open', 1);
    await bug(wsA, done, reqA.id, 'staging', 'verified', 12); // fixed
    await bug(wsA, done, reqA.id, 'production', 'resolved', 20); // fixed
    // 40 days ago: only in "Semua".
    await bug(wsA, active, reqA.id, 'staging', 'open', 40);
    // Workspace B is not led: never counted.
    await bug(wsB, hidden, reqB.id, 'production', 'open', 2);

    // Done Subtasks in the window: one first pass, one revised, one without history.
    await doneSubtask(active, ['in_progress', 'in_review', 'done']);
    await doneSubtask(active, ['in_progress', 'changes_requested', 'in_progress', 'done']);
    await doneSubtask(done, []);
  });

  after(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test('AC-10.1: team cards and bugs per week for the chosen period', async () => {
    const res = await get('owner', `/leader/quality-board?workspaceIds=${wsA.id}`);
    assert.strictEqual(res.status, 200);
    const board = LeaderQualityBoardSchema.parse(((await res.json()) as { data: unknown }).data);

    assert.strictEqual(board.timeframe, 'month');
    assert.strictEqual(board.stagingBugs, 4);
    assert.strictEqual(board.productionBugs, 2);
    assert.deepStrictEqual(board.defectEscape, { count: 2, of: 6, percent: 33.3 });
    assert.deepStrictEqual(board.reopen, { count: 1, of: 4, percent: 25 });
    assert.deepStrictEqual(board.firstPass, { count: 1, of: 2, percent: 50, withoutHistory: 1 });

    const totals = board.bugsByWeek.reduce(
      (sum, week) => ({
        staging: sum.staging + week.staging,
        production: sum.production + week.production,
      }),
      { staging: 0, production: 0 },
    );
    assert.deepStrictEqual(totals, { staging: 4, production: 2 });
    assert.ok(board.bugsByWeek.length >= 5 && board.bugsByWeek.length <= 6);
    for (const [index, week] of board.bugsByWeek.entries()) {
      assert.strictEqual(new Date(`${week.weekStart}T00:00:00Z`).getUTCDay(), 1);
      if (index > 0) {
        const previous = new Date(`${board.bugsByWeek[index - 1]!.weekStart}T00:00:00Z`);
        assert.strictEqual(
          new Date(`${week.weekStart}T00:00:00Z`).getTime() - previous.getTime(),
          7 * DAY,
        );
      }
    }

    const all = LeaderQualityBoardSchema.parse(
      (
        (await (
          await get('owner', `/leader/quality-board?workspaceIds=${wsA.id}&timeframe=all`)
        ).json()) as {
          data: unknown;
        }
      ).data,
    );
    assert.strictEqual(all.stagingBugs, 5);
    assert.strictEqual(all.productionBugs, 2);
    assert.strictEqual(all.from, null);
  });

  test('AC-10.2: per Feature, not per person; stage matches the Ikhtisar', async () => {
    const board = LeaderQualityBoardSchema.parse(
      (
        (await (await get('owner', `/leader/quality-board?workspaceIds=${wsA.id}`)).json()) as {
          data: unknown;
        }
      ).data,
    );
    const pipeline = LeaderPipelineSummarySchema.parse(
      (
        (await (await get('owner', `/leader/pipeline?workspaceIds=${wsA.id}`)).json()) as {
          data: unknown;
        }
      ).data,
    );
    const activeStage = pipeline.features.find((f) => f.featureId === active.id)?.currentStage;
    assert.ok(activeStage);

    assert.deepStrictEqual(
      board.features.map((row) => ({
        id: row.featureId,
        staging: row.stagingBugs,
        production: row.productionBugs,
        reopened: row.reopenedBugs,
        status: row.status,
        stage: row.currentStage,
      })),
      [
        {
          id: active.id,
          staging: 3,
          production: 1,
          reopened: 1,
          status: 'active',
          stage: activeStage,
        },
        { id: done.id, staging: 1, production: 1, reopened: 0, status: 'done', stage: null },
      ],
    );
    assert.strictEqual(board.features[0]!.workspaceName, wsA.name);
    const text = JSON.stringify(board);
    assert.ok(!text.includes('Rahasia B'));
    assert.ok(!text.includes(users.dev.id), 'no per-person data');

    // Unfiltered: still only led Workspaces.
    const unfiltered = LeaderQualityBoardSchema.parse(
      ((await (await get('owner', '/leader/quality-board')).json()) as { data: unknown }).data,
    );
    assert.ok(!JSON.stringify(unfiltered).includes('Rahasia B'));
  });

  test('access and validation', async () => {
    assert.strictEqual((await get(null, '/leader/quality-board')).status, 401);
    const outsider = await UserModel.create({
      email: `outsider-quality-${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Outsider',
      role: 'dev',
    });
    const sessionId = await sessionManager.createSession(outsider.id, 'Quality', '127.0.0.1');
    cookies.outsider = `${accessTokenCookieName}=${signToken({ userId: outsider.id, email: outsider.email, role: 'dev', sessionId })}`;
    assert.strictEqual((await get('outsider', '/leader/quality-board')).status, 403);
    assert.strictEqual((await get('owner', '/leader/quality-board?timeframe=year')).status, 400);
  });

  test('pure rules: row status and week range', () => {
    assert.strictEqual(qualityFeatureStatus('in_progress', null), 'active');
    assert.strictEqual(qualityFeatureStatus('done', null), 'done');
    assert.strictEqual(qualityFeatureStatus('done', '2026-11-01T00:00:00.000Z'), 'released');
    assert.strictEqual(qualityFeatureStatus('canceled', '2026-11-01T00:00:00.000Z'), 'canceled');
    assert.deepStrictEqual(weekRange('2026-11-04', '2026-11-20'), [
      '2026-11-02',
      '2026-11-09',
      '2026-11-16',
    ]);
    assert.strictEqual(weekRange('2025-01-01', '2026-12-03').length, 13);
    assert.strictEqual(weekRange('2025-01-01', '2026-12-03').at(-1), '2026-11-30');
  });
});
