import assert from 'node:assert';
import { before, describe, test } from 'node:test';
import { LeaderWorkloadSchema } from '@qlick/contracts';
import { sequelize } from '../../../db/sequelize.js';
import {
  BugModel,
  BugResolutionEventModel,
  BugRetestAttemptModel,
  TaskModel,
  TestCaseModel,
  TestResultModel,
  TestRunModel,
  UserModel,
  UserTimeOffModel,
  WorkspaceHolidayModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { getLeaderPipelineSummary } from '../leaderPipeline.js';
import { getLeaderWorkload } from '../workload.js';

/**
 * ROLE-WORKLOAD WL-2 (ADR-056 butir 6) on PostgreSQL; no mocks. The clock is fixed at Tuesday
 * 2030-01-08, 10:00 in Jakarta, and Friday 2030-01-11 is a holiday everywhere, so 9 of 15 points
 * are left. The leader leads Payment and Mobile; Rahasia belongs to someone else.
 */
describe('Role workload labels / PostgreSQL Integration (ROLE-WORKLOAD WL-2)', () => {
  const stamp = Date.now();
  const now = new Date('2030-01-08T03:00:00Z');
  const users: Record<string, UserModel> = {};
  const spaces: Record<string, WorkspaceModel> = {};
  const tasks: Record<string, TaskModel> = {};
  const secret = `Rahasia ${stamp}`;

  const addSubtask = async (
    key: string,
    parent: string,
    assignee: string,
    over: Partial<Parameters<typeof TaskModel.create>[0]> = {},
  ) => {
    tasks[key] = await TaskModel.create({
      workspaceId: tasks[parent].workspaceId,
      parentTaskId: tasks[parent].id,
      deliveryArea: 'backend',
      title: `${parent === 'hidden' ? secret : 'Subtask'} ${key}`,
      status: 'todo',
      priority: 'medium',
      reporterId: users.owner.id,
      assigneeId: users[assignee].id,
      startDate: '2030-01-08',
      dueDate: '2030-01-10',
      effort: 'm',
      ...over,
    });
  };
  const moved = (key: string, actor: string, from: string, to: string, at: string) =>
    sequelize.query(
      `INSERT INTO task_activity (id, workspace_id, task_id, actor_id, action, metadata_json, created_at)
       VALUES (gen_random_uuid(), :workspaceId, :taskId, :actorId, 'subtask.status_updated',
               CAST(:metadata AS jsonb), :at)`,
      {
        replacements: {
          workspaceId: tasks[key].workspaceId,
          taskId: tasks[key].id,
          actorId: users[actor].id,
          metadata: JSON.stringify({ changes: { status: { old: from, new: to } } }),
          at,
        },
      },
    );
  const setCreatedAt = (table: 'bugs' | 'bug_retest_attempts', id: string, at: string) =>
    sequelize.query(`UPDATE ${table} SET created_at = :at WHERE id = :id`, {
      replacements: { id, at },
    });
  const addBug = async (
    title: string,
    severity: 'critical' | 'low',
    createdAt: string,
    over: Partial<Parameters<typeof BugModel.create>[0]> = {},
  ) => {
    const bug = await BugModel.create({
      workspaceId: spaces.payment.id,
      featureTaskId: tasks.refund.id,
      requirementId: null,
      environment: 'production',
      source: 'production',
      assigneeId: users.bayu.id,
      title,
      severity,
      status: 'open',
      reproductionDetails: 'Langkah',
      createdBy: users.rani.id,
      ...over,
    });
    await setCreatedAt('bugs', bug.id, createdAt);
    return bug;
  };

  const workload = (keys = ['payment', 'mobile'], weeks = 4) =>
    getLeaderWorkload(
      keys.map((key) => spaces[key].id),
      weeks,
      now,
    );
  const memberOf = async (key: string, keys?: string[]) =>
    (await workload(keys)).members.find((row) => row.userId === users[key].id)!;

  before(async () => {
    await sequelize.authenticate();
    for (const [key, role] of [
      ['owner', 'admin'],
      ['stranger', 'admin'],
      ['po', 'po'],
      ['bayu', 'dev'],
      ['sari', 'dev'],
      ['cuti', 'dev'],
      ['rani', 'qa'],
      ['tio', 'qa'],
    ] as const) {
      users[key] = await UserModel.create({
        email: `${key}-labels-${stamp}@example.com`,
        passwordHash: 'hashed_pw',
        name: `${key} ${stamp}`,
        role,
      });
    }
    for (const [key, name, owner] of [
      ['mobile', `Mobile ${stamp}`, 'owner'],
      ['payment', `Payment ${stamp}`, 'owner'],
      ['hidden', secret, 'stranger'],
    ] as const) {
      spaces[key] = await WorkspaceModel.create({
        name,
        slug: `${key}-labels-${stamp}`,
        ownerId: users[owner].id,
      });
      await WorkspaceHolidayModel.create({
        workspaceId: spaces[key].id,
        holidayDate: '2030-01-11',
        name: 'Libur',
        createdBy: users[owner].id,
      });
    }
    for (const [space, key, role] of [
      ['payment', 'owner', 'owner'],
      ['mobile', 'owner', 'owner'],
      ['payment', 'po', 'po'],
      ['payment', 'bayu', 'dev'],
      ['mobile', 'bayu', 'dev'],
      ['hidden', 'bayu', 'dev'],
      ['payment', 'sari', 'dev'],
      ['payment', 'cuti', 'dev'],
      ['payment', 'rani', 'qa'],
      ['hidden', 'rani', 'qa'],
      ['payment', 'tio', 'qa'],
    ] as const) {
      await WorkspaceMemberModel.create({
        workspaceId: spaces[space].id,
        userId: users[key].id,
        role,
      });
    }
    for (const [key, space] of [
      ['refund', 'payment'],
      ['riwayat', 'mobile'],
      ['hidden', 'hidden'],
    ] as const) {
      tasks[key] = await TaskModel.create({
        workspaceId: spaces[space].id,
        title: key === 'hidden' ? `${secret} Feature` : `Feature ${key}`,
        status: 'in_progress',
        priority: 'medium',
        reporterId: users.owner.id,
      });
    }
    // bayu: 5 in Payment, 3 in Mobile, 2 in the hidden Workspace = 10 of 9 points.
    await addSubtask('api', 'refund', 'bayu', { effort: 'l' });
    await addSubtask('list', 'riwayat', 'bayu');
    await addSubtask('elsewhere', 'hidden', 'bayu', { effort: 's' });
    // Fri 4, Mon 7, Tue 8 = 3 working days; Tue 8 itself = 0.
    await addBug('Saldo ganda', 'critical', '2030-01-03T03:00:00Z');
    await addBug('Salah ketik', 'low', '2030-01-08T02:00:00Z');
    // Two QA hold Refund; rani also holds a Feature in the hidden Workspace.
    await addSubtask('ujiRani', 'refund', 'rani', { deliveryArea: 'qa' });
    await addSubtask('ujiTio', 'refund', 'tio', { deliveryArea: 'qa', effort: null });
    await addSubtask('ujiHidden', 'hidden', 'rani', { deliveryArea: 'qa', effort: null });
    await addSubtask('sent', 'refund', 'sari', { status: 'in_review' });
    await moved('sent', 'sari', 'in_progress', 'in_review', '2030-01-02T03:00:00Z');
    await addSubtask('sentHidden', 'hidden', 'bayu', { status: 'in_review' });
    await moved('sentHidden', 'bayu', 'in_progress', 'in_review', '2030-01-07T03:00:00Z');
    await UserTimeOffModel.create({
      userId: users.cuti.id,
      startDate: '2030-01-07',
      endDate: '2030-01-11',
    });
  });

  test('AC-2.1: the label comes with its reason and the people who need help come first', async () => {
    const data = LeaderWorkloadSchema.parse(await workload());
    const rows = data.members.map((row) => [row.userId, row.status.level, row.status.message]);
    assert.deepStrictEqual(rows, [
      [users.bayu.id, 'needs_help', 'Beban 111% dan bug Critical menunggu 3 hari kerja'],
      [users.rani.id, 'needs_help', 'Review tertua menunggu 4 hari kerja'],
      [users.tio.id, 'needs_help', 'Review tertua menunggu 4 hari kerja'],
      [users.sari.id, 'safe', 'Dalam batas aman'],
      [users.cuti.id, 'on_leave', 'Cuti di semua hari kerja yang tersisa'],
    ]);
    // 10 of 18 points: cuti has no capacity left. QA: sari's work is handed over, bayu's is not.
    assert.deepStrictEqual(data.groups, [
      { role: 'developer', memberCount: 3, percent: 56, safeLimit: 80 },
      { role: 'qa', memberCount: 2, percent: 0, safeLimit: 60 },
    ]);
    assert.deepStrictEqual(data.thisWeek, {
      isUpcoming: false,
      workingDaysLeft: ['2030-01-08', '2030-01-09', '2030-01-10'],
      holidays: ['2030-01-11'],
    });
  });

  test('AC-2.3: the percent per Workspace adds up; a Workspace not led has no name or title', async () => {
    const both = await memberOf('bayu');
    assert.deepStrictEqual(
      both.workspaces.map((row) => [row.workspaceName, row.percent]),
      [
        [`Payment ${stamp}`, 56],
        [`Mobile ${stamp}`, 33],
        [null, 22],
      ],
    );
    assert.strictEqual(
      both.workspaces.reduce((sum, row) => sum + row.percent, 0),
      both.weeks[0].percent,
    );
    // With one Workspace selected the rest is one row without a name, and the total is the same.
    const one = await memberOf('bayu', ['payment']);
    assert.deepStrictEqual(
      [one.weeks[0].percent, one.workspaces.map((row) => [row.workspaceName, row.percent])],
      [
        111,
        [
          [`Payment ${stamp}`, 56],
          [null, 56],
        ],
      ],
    );
    const text = JSON.stringify(await workload());
    assert.ok(!text.includes(secret) && !text.includes(spaces.hidden.id));
  });

  test('AC-2.2: queue counts equal their rows plus the ones in other Workspaces', async () => {
    const bayu = await memberOf('bayu');
    assert.deepStrictEqual(bayu.fixes, {
      bugs: 2,
      returned: 0,
      worst: { severity: 'critical', count: 1 },
      oldestWorkingDays: 3,
    });
    assert.deepStrictEqual(
      bayu.queue.map((row) => [row.title, row.since, row.waitingWorkingDays]),
      [
        ['Saldo ganda', '2030-01-03', 3],
        ['Salah ketik', '2030-01-08', 0],
      ],
    );
    const rani = await memberOf('rani');
    assert.deepStrictEqual(rani.checks, {
      reviews: 2,
      retests: 0,
      shared: 1,
      oldestWorkingDays: 4,
    });
    assert.deepStrictEqual(
      [rani.queue.map((row) => [row.title, row.sharedBy]), rani.otherWorkspaceQueueCount],
      [[['Subtask sent', 2]], 1],
    );
  });

  test('"Uji ulang" counts retests and later review rounds of this week only', async () => {
    assert.strictEqual((await memberOf('rani')).repeatChecks, 0);
    // First round by tio last week, second round by rani on Monday: one repeat for rani.
    await moved('api', 'tio', 'in_review', 'changes_requested', '2030-01-04T03:00:00Z');
    await moved('api', 'rani', 'in_review', 'changes_requested', '2030-01-07T03:00:00Z');
    // A first review this week is not a repeat.
    await moved('list', 'tio', 'in_review', 'done', '2030-01-07T03:00:00Z');
    const testCase = await TestCaseModel.create({
      workspaceId: spaces.payment.id,
      title: `Saldo ${stamp}`,
      testType: 'e2e',
      status: 'active',
      createdBy: users.rani.id,
    });
    for (const at of ['2030-01-08T01:00:00Z', '2030-01-04T01:00:00Z']) {
      const run = await TestRunModel.create({
        workspaceId: spaces.payment.id,
        testCaseId: testCase.id,
        build: 'b1',
        environment: 'staging',
        status: 'completed',
        executorId: users.rani.id,
        completedAt: new Date(at),
      });
      const outcome = await TestResultModel.create({
        workspaceId: spaces.payment.id,
        testRunId: run.id,
        status: 'passed',
        executorId: users.rani.id,
      } as never);
      const bug = await addBug(`Selesai ${at}`, 'low', at, {
        status: 'verified',
        resolutionNotes: 'Diperbaiki.',
        resolvedAt: new Date(at),
        verifiedAt: new Date(at),
      });
      const resolution = await BugResolutionEventModel.create({
        workspaceId: spaces.payment.id,
        bugId: bug.id,
        sequence: 1,
        candidateFingerprint: 'commit:1',
        resolutionNotes: 'Diperbaiki.',
        resolvedBy: users.bayu.id,
      });
      const attempt = await BugRetestAttemptModel.create({
        workspaceId: spaces.payment.id,
        bugId: bug.id,
        resolutionEventId: resolution.id,
        testResultId: outcome.id,
        outcome: 'verified',
        attemptedBy: users.rani.id,
      });
      await setCreatedAt('bug_retest_attempts', attempt.id, at);
    }
    assert.strictEqual((await memberOf('rani')).repeatChecks, 2);
    assert.strictEqual((await memberOf('tio')).repeatChecks, 0);
  });

  test('Ikhtisar shows the same label; another week is judged on its plan only', async () => {
    const summary = (week: 'current' | 'next') =>
      getLeaderPipelineSummary(users.owner.id, [spaces.payment.id, spaces.mobile.id], now, week);
    const inPanel = (await summary('current')).teamLoad.members;
    for (const member of (await workload()).members) {
      const seen = inPanel.find((row) => row.userId === member.userId)!;
      assert.deepStrictEqual(seen.status, member.status);
    }
    const next = (await summary('next')).teamLoad.members;
    assert.ok(next.every((row) => row.status.level === 'safe'));
  });

  test('a PO appears only while they carry work, in a group of their own', async () => {
    assert.strictEqual(await memberOf('po'), undefined);
    await addSubtask('poWork', 'refund', 'po', { status: 'changes_requested' });
    const po = await memberOf('po');
    assert.deepStrictEqual(
      [po.role, po.weeks[0].percent, po.fixes.returned],
      ['other', 0, 1],
      'returned work has no percent, yet it does not disappear',
    );
    await tasks.poWork.destroy({ force: true });
  });
});
