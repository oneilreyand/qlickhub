import assert from 'node:assert';
import { before, describe, test } from 'node:test';
import { sequelize } from '../../../db/sequelize.js';
import {
  BugModel,
  TaskModel,
  UserModel,
  WorkspaceHolidayModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { getMyWorkReport } from '../../myWork/workReport.js';
import { getLeaderPipelineSummary } from '../leaderPipeline.js';
import { getLeaderWorkload } from '../workload.js';

/**
 * ROLE-WORKLOAD WL-1 (ADR-056) on PostgreSQL; no mocks. The clock is fixed at Tuesday 2030-01-08,
 * 10:00 in Jakarta, and Friday 2030-01-11 is a holiday, so three working days (9 of 15 points) are
 * left in the week. Numbers worked out by hand.
 */
describe('Role workload / PostgreSQL Integration (ROLE-WORKLOAD WL-1)', () => {
  const stamp = Date.now();
  const now = new Date('2030-01-08T03:00:00Z');
  const users: Record<string, UserModel> = {};
  const tasks: Record<string, TaskModel> = {};
  let led: WorkspaceModel;
  let other: WorkspaceModel;

  const addUser = async (key: string) => {
    users[key] = await UserModel.create({
      email: `${key}-roleload-${stamp}@example.com`,
      passwordHash: 'hashed_pw',
      name: `RoleLoad ${key} ${stamp}`,
      role: key === 'owner' ? 'admin' : key.startsWith('qa') ? 'qa' : 'dev',
    });
    return users[key];
  };
  const join = (workspace: WorkspaceModel, key: string, role: 'owner' | 'dev' | 'qa') =>
    WorkspaceMemberModel.create({ workspaceId: workspace.id, userId: users[key].id, role });
  const workspace = async (key: string, holidays: string[]) => {
    const row = await WorkspaceModel.create({
      name: `${key} RoleLoad ${stamp}`,
      slug: `${key.toLowerCase()}-roleload-${stamp}`,
      ownerId: users.owner.id,
    });
    for (const holidayDate of holidays) {
      await WorkspaceHolidayModel.create({
        workspaceId: row.id,
        holidayDate,
        name: 'Libur',
        createdBy: users.owner.id,
      });
    }
    return row;
  };
  const feature = async (key: string, home: WorkspaceModel) => {
    tasks[key] = await TaskModel.create({
      workspaceId: home.id,
      title: `Feature ${key} ${stamp}`,
      status: 'in_progress',
      priority: 'medium',
      reporterId: users.owner.id,
    });
  };
  const subtask = async (
    key: string,
    parent: string,
    assignee: string,
    over: Partial<{
      status: 'todo' | 'in_progress' | 'in_review' | 'changes_requested' | 'done';
      effort: 's' | 'm' | 'l' | 'xl';
      startDate: string;
      dueDate: string;
      deliveryArea: 'backend' | 'qa';
    }>,
  ) => {
    tasks[key] = await TaskModel.create({
      workspaceId: tasks[parent].workspaceId,
      parentTaskId: tasks[parent].id,
      deliveryArea: 'backend',
      title: `${key} ${stamp}`,
      status: 'todo',
      priority: 'medium',
      reporterId: users.owner.id,
      assigneeId: users[assignee].id,
      startDate: '2030-01-07',
      dueDate: '2030-01-10',
      effort: 'm',
      ...over,
    });
  };

  const cellsOf = async (key: string, at = now) => {
    const report = await getLeaderWorkload([led.id], 4, at);
    const member = report.members.find((row) => row.userId === users[key].id)!;
    return { report, member, week: member.weeks[0] };
  };

  before(async () => {
    await sequelize.authenticate();
    await addUser('owner');
    await addUser('dev');
    await addUser('dev2');
    await addUser('qa');
    led = await workspace('A', ['2030-01-11']);
    other = await workspace('B', ['2030-01-11']);
    await join(led, 'owner', 'owner');
    await join(led, 'dev', 'dev');
    await join(other, 'dev', 'dev');
    await join(led, 'dev2', 'dev');
    await join(led, 'qa', 'qa');

    await feature('main', led);
    await feature('hidden', other);
    await feature('ready', led);
    await feature('waits', led);
    // dev: 8 overdue + 2 this week in the other Workspace; handed over and finished work is out.
    await subtask('overdue', 'main', 'dev', {
      status: 'in_progress',
      effort: 'xl',
      startDate: '2030-01-02',
      dueDate: '2030-01-04',
    });
    await subtask('handedOver', 'main', 'dev', { status: 'in_review', effort: 'l' });
    await subtask('finished', 'main', 'dev', { status: 'done', effort: 'l' });
    await subtask('elsewhere', 'hidden', 'dev', { effort: 's', startDate: '2030-01-08' });
    // qa: 3 ready to test; 5 wait for a Developer Subtask that is not handed over.
    await subtask('devReady', 'ready', 'dev2', { status: 'in_review' });
    await subtask('qaReady', 'ready', 'qa', { deliveryArea: 'qa' });
    await subtask('devOpen', 'waits', 'dev2', {
      startDate: '2030-01-14',
      dueDate: '2030-01-15',
    });
    await subtask('qaWaits', 'waits', 'qa', { deliveryArea: 'qa', effort: 'l' });
  });

  test('AC-1.2 / AC-1.3: overdue work counts, handed-over work does not, the holiday cuts capacity', async () => {
    // dev: (8 + 2) ÷ 9 = 111%. Next week nothing is planned.
    const { member, report } = await cellsOf('dev');
    assert.deepStrictEqual(
      member.weeks.map((week) => week.percent),
      [111, 0, 0, 0],
    );
    // "Lihat kerjaan" names the overdue Subtask; the other Workspace stays a count (AUTH-011).
    assert.deepStrictEqual(
      member.subtasks.filter((row) => row.isOverdue).map((row) => row.id),
      [tasks.overdue.id],
    );
    assert.strictEqual(member.otherWorkspaceSubtaskCount, 1);
    assert.ok(!JSON.stringify(report).includes(tasks.elsewhere.title));
  });

  test('AC-1.4: QA work waiting for Developers is counted apart until it is handed over', async () => {
    const before = (await cellsOf('qa')).week;
    assert.deepStrictEqual([before.percent, before.waitingForDeveloperCount], [33, 1]);

    await tasks.devOpen.update({ status: 'in_review' });
    const after = (await cellsOf('qa')).week;
    assert.deepStrictEqual([after.percent, after.waitingForDeveloperCount], [89, 0]);
    await tasks.devOpen.update({ status: 'todo' });
  });

  test('AC-1.5: Beban kerja, Ikhtisar, Feature health, and Laporan Saya agree', async () => {
    const { week } = await cellsOf('dev');
    const summary = await getLeaderPipelineSummary(users.owner.id, [led.id], now);
    const inPanel = summary.teamLoad.members.find((row) => row.userId === users.dev.id)!;
    assert.strictEqual(inPanel.percent, week.percent);
    const reasons = summary.features.find((row) => row.featureId === tasks.main.id)!.reasons;
    assert.ok(
      reasons.some(
        (row) => row.code === 'assignee_over_capacity' && row.message.includes(`${week.percent}%`),
      ),
    );

    for (const key of ['dev', 'qa']) {
      const { load } = await getMyWorkReport(
        users[key].id,
        { from: '2030-01-08', to: '2030-01-13' },
        now,
      );
      assert.deepStrictEqual([load.today, load.holidayDates], ['2030-01-08', ['2030-01-11']]);
      const days = load.days.filter((day) => !load.holidayDates.includes(day.date));
      const mean = days.reduce((sum, day) => sum + day.totalPercent, 0) / days.length;
      const seen = (await cellsOf(key)).week.percent;
      assert.ok(Math.abs(mean - seen) <= 1, `${key}: ${mean} in Laporan Saya, ${seen} for leaders`);
    }
    const own = await getMyWorkReport(users.qa.id, { from: '2030-01-08', to: '2030-01-13' }, now);
    assert.deepStrictEqual(own.load.waitingForDeveloperTaskIds, [tasks.qaWaits.id]);
  });

  test('AC-1.2: handed-over work leaves the load; returned work moves to Perbaikan (WL-2)', async () => {
    await tasks.overdue.update({ status: 'in_review' });
    assert.strictEqual((await cellsOf('dev')).week.percent, 22);
    await tasks.overdue.update({ status: 'changes_requested' });
    const { member, week } = await cellsOf('dev');
    assert.deepStrictEqual([week.percent, member.fixes.returned], [22, 1]);
    const { load } = await getMyWorkReport(
      users.dev.id,
      { from: '2030-01-08', to: '2030-01-13' },
      now,
    );
    assert.deepStrictEqual(load.returnedTaskIds, [tasks.overdue.id]);
    // "Changes requested" on a QA Subtask is unfinished work: nobody returned it to QA. Three of
    // its four days are left: 3 × 3/4 ÷ 9.
    await tasks.qaReady.update({ status: 'changes_requested' });
    const qa = await cellsOf('qa');
    assert.deepStrictEqual([qa.week.percent, qa.member.fixes.returned], [25, 0]);
    await tasks.qaReady.update({ status: 'todo' });
    await tasks.overdue.update({ status: 'in_progress' });
  });

  test('AC-1.6: a new Critical Bug does not change the load', async () => {
    await BugModel.create({
      workspaceId: led.id,
      featureTaskId: tasks.main.id,
      requirementId: null,
      environment: 'production',
      assigneeId: users.dev.id,
      source: 'production',
      title: `Bug Critical ${stamp}`,
      severity: 'critical',
      status: 'open',
      reproductionDetails: 'Langkah',
      createdBy: users.qa.id,
    });
    const { member, week } = await cellsOf('dev');
    assert.deepStrictEqual([week.percent, member.fixes.bugs], [111, 1]);
  });

  test('on Saturday "this week" is the coming one and unfinished work is in it', async () => {
    const { report, week } = await cellsOf('dev', new Date('2030-01-12T03:00:00Z'));
    assert.strictEqual(report.weeks[0].from, '2030-01-14');
    // 8 + 2, both overdue by now, on a full week: 10 ÷ 15.
    assert.strictEqual(week.percent, 67);
  });

  test('AC-1.7: queries do not grow with people or weeks', async () => {
    const { options } = sequelize as unknown as { options: { logging: unknown } };
    const countQueries = async (weeks: number) => {
      let count = 0;
      const previous = options.logging;
      options.logging = () => {
        count += 1;
      };
      try {
        await getLeaderWorkload([led.id], weeks, now);
      } finally {
        options.logging = previous;
      }
      return count;
    };
    const small = await countQueries(4);
    assert.ok(small > 0);
    assert.strictEqual(await countQueries(8), small);
    for (const key of ['dev3', 'dev4', 'dev5']) {
      await addUser(key);
      await join(led, key, 'dev');
      await subtask(`task-${key}`, 'main', key, {});
    }
    assert.strictEqual(await countQueries(4), small);
  });
});
