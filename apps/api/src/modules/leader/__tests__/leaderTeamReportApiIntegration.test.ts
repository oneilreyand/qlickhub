import assert from 'node:assert';
import type { Server } from 'node:http';
import { after, before, describe, test } from 'node:test';
import { LeaderTeamReportSchema, type LeaderTeamReport } from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  BugModel,
  QaSignOffModel,
  ReleaseDecisionModel,
  RequirementModel,
  TaskBlockerModel,
  TaskModel,
  UserModel,
  UserTimeOffModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';
import { addDays } from '../../myWork/workReportRules.js';
import { todayInTimeZone } from '../../workspaces/internal/workingDays.js';
import { reportPeriod, weekAfter } from '../teamReport.js';

/**
 * LEADER-PIPELINE-HUB P11 (AC-11.1) on PostgreSQL; no mocks. Every row sits on a known day of a
 * past week (12:00 WIB), so each number can be worked out by hand. The week ends at 00:00 WIB of
 * the next Monday: rows after that never count, and states (open blockers/bugs) are read there.
 */
describe('Leader team report HTTP / PostgreSQL Integration (LEADER-PIPELINE-HUB P11)', () => {
  const stamp = Date.now();
  // A full past week: the week holding the day 14 days ago (WIB).
  const today = todayInTimeZone('Asia/Jakarta', new Date());
  const week = reportPeriod('weekly', addDays(today, -14), today);
  const at = (offsetDays: number) => new Date(`${addDays(week.from, offsetDays)}T05:00:00Z`);
  let server: Server;
  let baseUrl: string;
  let wsA: WorkspaceModel;
  let wsB: WorkspaceModel;
  let topUp: TaskModel;
  let refund: TaskModel;
  const users: Record<string, UserModel> = {};
  const cookies: Record<string, string> = {};

  async function user(key: string, role: 'admin' | 'dev') {
    users[key] = await UserModel.create({
      email: `${key}-report-${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: `Report ${key}`,
      role,
    });
    const sessionId = await sessionManager.createSession(users[key].id, 'Report', '127.0.0.1');
    cookies[key] =
      `${accessTokenCookieName}=${signToken({ userId: users[key].id, email: users[key].email, role, sessionId })}`;
  }

  const setTime = (table: string, column: string, value: Date, id: string) =>
    sequelize.query(`UPDATE ${table} SET ${column} = :value WHERE id = :id`, {
      replacements: { value, id },
    });

  async function subtask(completedDay: number, dueDay: number | null) {
    const task = await TaskModel.create({
      workspaceId: wsA.id,
      parentTaskId: refund.id,
      deliveryArea: 'backend',
      title: `Subtask ${completedDay}/${dueDay ?? '-'}`,
      status: 'todo',
      priority: 'medium',
      reporterId: users.owner.id,
    } as never);
    await sequelize.query(
      `UPDATE tasks SET status = 'done', completed_at = :completed, start_date = :start, due_date = :due
        WHERE id = :id`,
      {
        replacements: {
          completed: at(completedDay),
          // Start and due dates come as a pair (DB rule).
          start: dueDay === null ? null : addDays(week.from, -1),
          due: dueDay === null ? null : addDays(week.from, dueDay),
          id: task.id,
        },
      },
    );
    return task;
  }

  async function blocker(task: TaskModel, openedDay: number, resolvedDay: number | null) {
    const row = await TaskBlockerModel.create({
      workspaceId: wsA.id,
      taskId: task.id,
      category: 'external',
      description: `Hambatan ${openedDay}`,
      picUserId: users.dev.id,
      openedBy: users.owner.id,
      openedAt: at(openedDay),
      resolvedAt: resolvedDay === null ? null : at(resolvedDay),
      resolvedBy: resolvedDay === null ? null : users.owner.id,
    } as never);
    return row;
  }

  async function bug(
    workspace: WorkspaceModel,
    feature: TaskModel,
    requirementId: string,
    severity: 'critical' | 'high' | 'medium',
    environment: 'staging' | 'production',
    createdDay: number,
    resolvedDay: number | null = null,
  ) {
    const row = await BugModel.create({
      workspaceId: workspace.id,
      featureTaskId: feature.id,
      requirementId,
      assigneeId: users.dev.id,
      title: `Bug ${severity} ${environment} ${createdDay}`,
      severity,
      status: resolvedDay === null ? 'open' : 'resolved',
      environment,
      reproductionDetails: 'Langkah',
      createdBy: workspace.id === wsA.id ? users.owner.id : users.dev.id,
      resolvedAt: resolvedDay === null ? null : at(resolvedDay),
    } as never);
    await setTime('bugs', 'created_at', at(createdDay), row.id);
    return row;
  }

  const get = (actor: string | null, path: string) =>
    fetch(`${baseUrl}${path}`, { headers: actor ? { Cookie: cookies[actor] } : {} });
  const report = async (path: string): Promise<LeaderTeamReport> => {
    const res = await get('owner', path);
    assert.strictEqual(res.status, 200, await res.clone().text());
    return LeaderTeamReportSchema.parse(((await res.json()) as { data: unknown }).data);
  };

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
      name: `Report A ${stamp}`,
      slug: `report-a-${stamp}`,
      ownerId: users.owner.id,
    });
    wsB = await WorkspaceModel.create({
      name: `Report B ${stamp}`,
      slug: `report-b-${stamp}`,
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
    topUp = await feature(wsA, 'Top-up', 'done');
    refund = await feature(wsA, 'Refund', 'in_progress');
    const hidden = await feature(wsB, 'Rahasia B', 'in_progress');
    const requirement = (workspace: WorkspaceModel) =>
      RequirementModel.create({
        workspaceId: workspace.id,
        code: `REQ-R-${workspace.slug}`,
        title: 'Laporan',
        createdBy: workspace.id === wsA.id ? users.owner.id : users.dev.id,
      } as never);
    const reqA = await requirement(wsA);
    const reqB = await requirement(wsB);

    // Release of Top-up on day 2; a production bug before it does not count, one after it does,
    // one after the week end does not.
    const signOff = await QaSignOffModel.create({
      workspaceId: wsA.id,
      featureTaskId: topUp.id,
      decision: 'approved',
      readinessSnapshot: {},
      signedBy: users.owner.id,
    } as never);
    await ReleaseDecisionModel.create({
      workspaceId: wsA.id,
      featureTaskId: topUp.id,
      qaSignOffId: signOff.id,
      decision: 'approved',
      readinessSnapshot: {},
      decidedBy: users.owner.id,
      // Append-only table: the decision time is set on insert.
      decidedAt: at(2),
    } as never);
    await bug(wsA, topUp, reqA.id, 'medium', 'production', 1);
    await bug(wsA, topUp, reqA.id, 'medium', 'production', 4);
    await bug(wsA, topUp, reqA.id, 'medium', 'production', 9);

    // Subtasks: on time, late, no due date; one done after the week.
    const s1 = await subtask(1, 2);
    const s2 = await subtask(3, 1);
    await subtask(3, null);
    await subtask(9, 9);

    // Blockers: two open at the week end, one resolved in the week, one opened after it.
    await blocker(s1, -2, null);
    await blocker(s2, 1, 10);
    await blocker(s2, 1, 3);
    await blocker(s1, 9, null);

    // Critical/high bugs open at the week end: C1 and C3 only.
    await bug(wsA, refund, reqA.id, 'critical', 'staging', 1); // C1 open
    await bug(wsA, refund, reqA.id, 'high', 'production', 1, 3); // fixed inside the week
    await bug(wsA, refund, reqA.id, 'high', 'production', 1, 10); // C3 fixed after the week
    await bug(wsA, refund, reqA.id, 'critical', 'staging', 9); // after the week
    await bug(wsB, hidden, reqB.id, 'critical', 'production', 1); // Workspace not led

    // The developer is off the whole week after.
    const next = weekAfter(week.to);
    await UserTimeOffModel.create({
      userId: users.dev.id,
      startDate: next.from,
      endDate: next.to,
      createdBy: users.owner.id,
    } as never);
  });

  after(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test('AC-11.1: cards and section facts for a past week', async () => {
    const data = await report(`/leader/team-report?workspaceIds=${wsA.id}&date=${week.from}`);

    assert.deepStrictEqual(data.period, {
      type: 'weekly',
      from: week.from,
      to: week.to,
      isCurrent: false,
      previousDate: addDays(week.from, -1),
      nextDate: addDays(week.to, 1),
    });
    assert.deepStrictEqual(
      data.released.map((row) => [row.featureId, row.productionBugsSinceRelease]),
      [[topUp.id, 1]],
    );
    assert.strictEqual(data.released[0]!.releasedAt, at(2).toISOString());
    assert.deepStrictEqual(data.subtasksDone, {
      count: 3,
      onTime: 1,
      late: 1,
      withoutDueDate: 1,
      onTimePercent: 50,
      developer: { onTime: 1, late: 1, percent: 50 },
      qa: { onTime: 0, late: 0, percent: null },
      lateAfterDeveloper: 0,
      // No status history here, so both are judged by completion.
      submittedDateUnknown: 2,
    });

    assert.strictEqual(data.blockedFeatures.length, 1);
    const blocked = data.blockedFeatures[0]!;
    assert.strictEqual(blocked.featureId, refund.id);
    assert.strictEqual(blocked.currentStage, null, 'stage is only known for the current period');
    assert.deepStrictEqual(
      blocked.blockers.map((item) => [item.description, item.ageDays, item.overThreeDays]),
      [
        ['Hambatan -2', 8, true],
        ['Hambatan 1', 5, true],
      ],
    );
    assert.strictEqual(blocked.blockers[0]!.picName, users.dev.name);
    assert.deepStrictEqual(data.blockersResolved, { count: 1, averageDays: 2 });

    assert.deepStrictEqual(
      data.openCriticalHighBugs.map((row) => row.title),
      ['Bug critical staging 1', 'Bug high production 1'],
    );
    assert.strictEqual(data.openCriticalHighBugs[1]!.environment, 'production');
    assert.deepStrictEqual(data.atRiskFeatures, []);

    const next = weekAfter(week.to);
    assert.strictEqual(data.nextWeek.from, next.from);
    assert.strictEqual(data.nextWeek.to, next.to);
    assert.deepStrictEqual(data.nextWeek.onLeave, [{ name: users.dev.name, area: 'developer' }]);

    const text = JSON.stringify(data);
    assert.ok(!text.includes('Rahasia B'));
    assert.ok(!text.includes(`Report B ${stamp}`));
  });

  test('AC-11.1: current week and month periods, navigation', async () => {
    const current = await report(`/leader/team-report?workspaceIds=${wsA.id}`);
    assert.strictEqual(current.period.isCurrent, true);
    assert.strictEqual(current.period.nextDate, null);
    assert.ok(current.period.from <= today && today <= current.period.to);
    // Now: Refund still has the blocker from before the week; the Ikhtisar stage is known.
    assert.ok(current.blockedFeatures.some((row) => row.featureId === refund.id));
    assert.ok(current.blockedFeatures.every((row) => row.currentStage !== null));

    const month = await report(
      `/leader/team-report?workspaceIds=${wsA.id}&period=monthly&date=${week.from}`,
    );
    assert.strictEqual(month.period.type, 'monthly');
    assert.strictEqual(month.period.from, `${week.from.slice(0, 7)}-01`);
    assert.ok(month.period.to.startsWith(week.from.slice(0, 7)));
    assert.strictEqual(month.period.previousDate, addDays(month.period.from, -1));

    // Unfiltered: still only led Workspaces.
    const unfiltered = await report(`/leader/team-report?date=${week.from}`);
    assert.ok(!JSON.stringify(unfiltered).includes('Rahasia B'));
  });

  test('access and validation', async () => {
    assert.strictEqual((await get(null, '/leader/team-report')).status, 401);
    const outsider = await UserModel.create({
      email: `outsider-report-${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: 'Outsider',
      role: 'dev',
    });
    const sessionId = await sessionManager.createSession(outsider.id, 'Report', '127.0.0.1');
    cookies.outsider = `${accessTokenCookieName}=${signToken({ userId: outsider.id, email: outsider.email, role: 'dev', sessionId })}`;
    assert.strictEqual((await get('outsider', '/leader/team-report')).status, 403);
    assert.strictEqual((await get('owner', '/leader/team-report?period=yearly')).status, 400);
    assert.strictEqual((await get('owner', '/leader/team-report?date=07-12-2026')).status, 400);
    const future = addDays(today, 14);
    assert.strictEqual((await get('owner', `/leader/team-report?date=${future}`)).status, 400);
  });

  test('pure rules: periods and the week after', () => {
    assert.deepStrictEqual(reportPeriod('weekly', '2026-11-04', '2026-12-07'), {
      from: '2026-11-02',
      to: '2026-11-08',
      isCurrent: false,
      previousDate: '2026-11-01',
      nextDate: '2026-11-09',
    });
    assert.deepStrictEqual(reportPeriod('weekly', '2026-12-07', '2026-12-07'), {
      from: '2026-12-07',
      to: '2026-12-13',
      isCurrent: true,
      previousDate: '2026-12-06',
      nextDate: null,
    });
    const february = reportPeriod('monthly', '2026-02-10', '2026-12-07');
    assert.strictEqual(february.from, '2026-02-01');
    assert.strictEqual(february.to, '2026-02-28');
    assert.strictEqual(reportPeriod('monthly', '2028-02-10', '2028-03-01').to, '2028-02-29');
    assert.throws(() => reportPeriod('weekly', '2026-12-14', '2026-12-07'), /BAD_REQUEST/);
    assert.deepStrictEqual(weekAfter('2026-11-08'), { from: '2026-11-09', to: '2026-11-15' });
    assert.deepStrictEqual(weekAfter('2026-11-30'), { from: '2026-11-30', to: '2026-12-06' });
  });
});
