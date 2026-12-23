import assert from 'node:assert';
import type { Server } from 'node:http';
import { after, before, describe, test } from 'node:test';
import {
  MyWorkReportSchema,
  type MyWorkReport,
  type ReportRole,
  type ReportRoleSection,
} from '@qlick/contracts';
import { createApp } from '../../../app.js';
import { sequelize } from '../../../db/sequelize.js';
import {
  AcceptanceCriterionModel,
  BugModel,
  BugResolutionEventModel,
  FeatureReadinessBaselineModel,
  FeatureReadinessBaselineRequirementModel,
  QaDocumentModel,
  QaDocumentVersionModel,
  QaSignOffModel,
  QaTestCycleModel,
  ReleaseDecisionModel,
  ReleaseFeatureModel,
  ReleaseModel,
  RequirementModel,
  TaskBlockerModel,
  TaskCommentMentionModel,
  TaskCommentModel,
  TaskDocumentModel,
  TaskModel,
  TaskRequirementModel,
  TestCaseModel,
  TestCaseRequirementModel,
  TestCaseVersionAcceptanceCriterionModel,
  TestCaseVersionModel,
  TestResultEvidenceManifestModel,
  TestResultModel,
  TestRunModel,
  UserModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { accessTokenCookieName, signToken } from '../../auth/jwt.js';
import { sessionManager } from '../../auth/sessionManager.js';
import { evaluateQaCompletionGate } from '../../releaseDecisions/qaEvidenceCompletionGate.js';
import { getLeaderWorkload } from '../../leader/workload.js';
import { getMyWorkReport } from '../workReport.js';

/**
 * ROLE-REPORTS (ADR-055) on PostgreSQL; no mocks. "Now" is Tuesday 2026-12-22, 15:00 in Jakarta, so
 * dates and working days are worked out by hand: Fri 18 → Tue 22 is 2 working days.
 */
const NOW = new Date('2026-12-22T08:00:00Z');
const PERIOD = { from: '2026-12-21', to: '2027-01-03' };

describe('Laporan Saya per role / PostgreSQL integration (ROLE-REPORTS)', () => {
  const stamp = Date.now();
  let server: Server;
  let baseUrl: string;
  let ws: WorkspaceModel;
  let other: WorkspaceModel;
  const users: Record<string, UserModel> = {};
  const task: Record<string, TaskModel> = {};
  const bug: Record<string, BugModel> = {};
  let requirement: RequirementModel;
  let testCases: TestCaseModel[];
  let versions: TestCaseVersionModel[];
  let cycle: QaTestCycleModel;

  type TaskValues = Partial<Parameters<typeof TaskModel.create>[0]>;

  async function feature(key: string, title: string, over: TaskValues = {}, workspace = ws) {
    task[key] = await TaskModel.create({
      workspaceId: workspace.id,
      title,
      status: 'in_progress',
      priority: 'medium',
      reporterId: users.owner.id,
      ...over,
    });
    return task[key];
  }

  async function subtask(key: string, parent: string, title: string, over: TaskValues = {}) {
    task[key] = await TaskModel.create({
      workspaceId: task[parent].workspaceId,
      parentTaskId: task[parent].id,
      deliveryArea: 'backend',
      title,
      status: 'in_progress',
      priority: 'medium',
      reporterId: users.po.id,
      assigneeId: users.dev.id,
      ...over,
    });
    return task[key];
  }

  /** Recorded status change, the same shape the task lifecycle writes. */
  async function moved(key: string, from: string, to: string, at: string, actor = users.dev) {
    await sequelize.query(
      `INSERT INTO task_activity (id, workspace_id, task_id, actor_id, action, metadata_json, created_at)
       VALUES (gen_random_uuid(), :workspaceId, :taskId, :actorId, 'subtask.status_updated',
               CAST(:metadata AS jsonb), :at)`,
      {
        replacements: {
          workspaceId: task[key].workspaceId,
          taskId: task[key].id,
          actorId: actor.id,
          metadata: JSON.stringify({ changes: { status: { old: from, new: to } } }),
          at,
        },
      },
    );
  }

  const setCreatedAt = (
    table: 'bugs' | 'bug_resolution_events' | 'task_comments',
    id: string,
    at: string,
  ) =>
    sequelize.query(`UPDATE ${table} SET created_at = :at WHERE id = :id`, {
      replacements: { id, at },
    });

  async function question(key: string, author: UserModel, body: string, at: string) {
    const row = await TaskCommentModel.create({
      workspaceId: task[key].workspaceId,
      taskId: task[key].id,
      authorId: author.id,
      body,
      handoffKind: 'question',
    });
    await setCreatedAt('task_comments', row.id, at);
    return row;
  }

  async function newBug(key: string, featureKey: string, over: Partial<BugModel>) {
    bug[key] = await BugModel.create({
      workspaceId: ws.id,
      featureTaskId: task[featureKey].id,
      requirementId: requirement.id,
      title: key,
      severity: 'medium',
      status: 'open',
      reproductionDetails: 'Langkah uji.',
      createdBy: users.qa.id,
      assigneeId: users.dev.id,
      ...over,
    } as never);
    return bug[key];
  }

  const report = (user: string, over: Partial<typeof PERIOD & { workspaceId: string }> = {}) =>
    getMyWorkReport(users[user].id, { ...PERIOD, ...over }, NOW);
  const section = (data: MyWorkReport, role: ReportRole): ReportRoleSection => {
    const found = data.roleSections.find((row) => row.role === role);
    assert.ok(found, `section ${role} missing`);
    return found;
  };
  const item = (data: MyWorkReport, key: string) => {
    const found = data.items.find((row) => row.taskId === task[key].id);
    assert.ok(found, `${key} missing`);
    return found;
  };
  const codes = (rows: { code: string; title: string }[]) =>
    rows.map((row) => `${row.code}: ${row.title}`);
  const cards = (value: ReportRoleSection) =>
    Object.fromEntries(value.cards.map((card) => [card.key, card.value]));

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
    for (const [key, name] of [
      ['owner', 'Olivia Owner'],
      ['po', 'Lina PO'],
      ['dev', 'Bayu Dev'],
      ['dev2', 'Sari Dev'],
      ['qa', 'Rani QA'],
      ['qa2', 'Tio QA'],
      ['support', 'Sisi Support'],
    ]) {
      users[key] = await UserModel.create({
        email: `${key}-roles-${stamp}@example.com`,
        passwordHash: 'hashed_pw',
        name,
        role: 'dev',
      });
    }
    ws = await WorkspaceModel.create({
      name: `Payment ${stamp}`,
      slug: `payment-${stamp}`,
      ownerId: users.owner.id,
    });
    other = await WorkspaceModel.create({
      name: `Rahasia ${stamp}`,
      slug: `rahasia-${stamp}`,
      ownerId: users.owner.id,
    });
    await WorkspaceMemberModel.bulkCreate([
      { workspaceId: ws.id, userId: users.owner.id, role: 'owner' },
      { workspaceId: ws.id, userId: users.po.id, role: 'po' },
      { workspaceId: ws.id, userId: users.dev.id, role: 'dev' },
      { workspaceId: ws.id, userId: users.dev2.id, role: 'dev' },
      { workspaceId: ws.id, userId: users.qa.id, role: 'qa' },
      { workspaceId: ws.id, userId: users.qa2.id, role: 'qa' },
      { workspaceId: ws.id, userId: users.support.id, role: 'support' },
      { workspaceId: other.id, userId: users.owner.id, role: 'owner' },
    ]);
    requirement = await RequirementModel.create({
      workspaceId: ws.id,
      code: `REQ-${stamp}`,
      title: 'Refund tercatat benar',
      status: 'active',
      createdBy: users.po.id,
    });

    // Refund: late Feature, still with the Developer; one blocker, one critical Bug.
    await feature('refund', 'Refund otomatis', { startDate: '2026-12-01', dueDate: '2026-12-21' });
    await subtask('apiRefund', 'refund', 'API refund', {
      status: 'changes_requested',
      startDate: '2026-12-16',
      dueDate: '2026-12-21',
      effort: 'm',
      reviewNotes: 'Nominal salah saat transaksi dibatalkan sebagian.',
    });
    await moved('apiRefund', 'in_progress', 'in_review', '2026-12-18T03:00:00Z');
    await moved('apiRefund', 'in_review', 'changes_requested', '2026-12-21T03:00:00Z', users.qa);
    await subtask('sync', 'refund', 'Sinkron status refund', {
      startDate: '2026-12-17',
      dueDate: '2026-12-21',
    });
    await TaskBlockerModel.create({
      workspaceId: ws.id,
      taskId: task.sync.id,
      category: 'access',
      description: 'Akses sandbox bank belum diberikan',
      picUserId: users.owner.id,
      openedBy: users.dev.id,
      openedAt: new Date('2026-12-18T02:00:00Z'),
    });
    await subtask('qaRefund', 'refund', 'Uji refund', {
      deliveryArea: 'qa',
      assigneeId: users.qa.id,
      status: 'todo',
      startDate: '2026-12-18',
      dueDate: '2026-12-21',
    });

    // Account: handed over before the due date, approved work and a question to the Planner.
    await feature('account', 'Fondasi akun', { startDate: '2026-12-01', dueDate: '2026-12-28' });
    await subtask('auth', 'account', 'Auth dan hak akses', {
      status: 'in_review',
      startDate: '2026-12-17',
      dueDate: '2026-12-20',
      effort: 'm',
    });
    await moved('auth', 'in_progress', 'in_review', '2026-12-18T08:00:00Z');
    await subtask('lateHandover', 'account', 'Ekspor akun', {
      status: 'in_review',
      startDate: '2026-12-10',
      dueDate: '2026-12-15',
    });
    await moved('lateHandover', 'in_progress', 'in_review', '2026-12-17T08:00:00Z');
    // Sent on time, approved after the due date.
    await subtask('approvedLate', 'account', 'Validasi nominal', {
      status: 'done',
      startDate: '2026-12-15',
      dueDate: '2026-12-18',
      completedAt: new Date('2026-12-21T03:00:00Z'),
    });
    await moved('approvedLate', 'in_progress', 'in_review', '2026-12-18T03:00:00Z');
    await moved('approvedLate', 'in_review', 'done', '2026-12-21T03:00:00Z', users.qa);
    // Sent on time, returned, sent again after the due date: the last hand-off counts.
    await subtask('resent', 'account', 'Batas harian', {
      status: 'done',
      startDate: '2026-12-15',
      dueDate: '2026-12-18',
      completedAt: new Date('2026-12-22T03:00:00Z'),
    });
    await moved('resent', 'in_progress', 'in_review', '2026-12-17T03:00:00Z');
    await moved('resent', 'in_review', 'changes_requested', '2026-12-18T03:00:00Z', users.qa);
    await moved('resent', 'in_progress', 'in_review', '2026-12-21T03:00:00Z');
    await moved('resent', 'in_review', 'done', '2026-12-22T03:00:00Z', users.qa);
    // No recorded hand-off: judged by completion, with a note.
    await subtask('legacy', 'account', 'Data lama', {
      status: 'done',
      startDate: '2026-12-15',
      dueDate: '2026-12-23',
      completedAt: new Date('2026-12-22T01:00:00Z'),
    });
    await subtask('later', 'account', 'Dikerjakan nanti', {
      status: 'todo',
      startDate: '2026-12-28',
      dueDate: '2026-12-28',
    });
    await subtask('soon', 'account', 'Layar riwayat', {
      status: 'todo',
      startDate: '2026-12-22',
      dueDate: '2026-12-23',
    });
    await subtask('qaAccount', 'account', 'Uji fondasi akun', {
      deliveryArea: 'qa',
      assigneeId: users.qa.id,
      status: 'in_progress',
      startDate: '2026-12-21',
      dueDate: '2026-12-24',
    });
    await question(
      'auth',
      users.dev,
      'Apakah PO boleh mengundang anggota?\nBerapa lama token berlaku?',
      '2026-12-17T10:00:00Z',
    );
    const answered = await question('auth', users.dev, 'Sudah dijawab', '2026-12-16T10:00:00Z');
    const reply = await TaskCommentModel.create({
      workspaceId: ws.id,
      taskId: task.auth.id,
      authorId: users.po.id,
      parentCommentId: answered.id,
      body: 'Ya, boleh.',
      handoffKind: 'answer',
    });
    await setCreatedAt('task_comments', reply.id, '2026-12-21T04:00:00Z');
    // QA asks the Developer who owns the Subtask: the Developer's turn, not the Planner's.
    const toDev = await question('apiRefund', users.qa, 'Kode error apa?', '2026-12-21T05:00:00Z');
    await TaskCommentMentionModel.create({
      commentId: toDev.id,
      userId: users.dev.id,
      workspaceId: ws.id,
    });

    await newBug('critical', 'refund', { severity: 'critical', assigneeId: users.dev2.id });
    await setCreatedAt('bugs', bug.critical.id, '2026-12-17T03:00:00Z');
    await newBug('mine', 'refund', { severity: 'high' });
    await setCreatedAt('bugs', bug.mine.id, '2026-12-21T03:00:00Z');
    await newBug('triage', 'refund', { status: 'needs_triage', source: 'dev_finding' } as never);

    // A second Developer's work nobody else may see in their own lists.
    await subtask('someoneElse', 'refund', 'Kerjaan Sari', {
      assigneeId: users.dev2.id,
      status: 'done',
      startDate: '2026-12-15',
      dueDate: '2026-12-21',
      completedAt: new Date('2026-12-18T03:00:00Z'),
    });
    await moved('someoneElse', 'in_progress', 'in_review', '2026-12-17T03:00:00Z', users.dev2);

    // Ready for release: one Feature outside any Release, one already in a Release.
    for (const [key, title] of [
      ['struk', 'Struk digital'],
      ['banner', 'Promo banner'],
    ]) {
      await feature(key, title, {
        status: 'done',
        startDate: '2026-12-01',
        dueDate: '2026-12-21',
        completedAt: new Date('2026-12-21T06:00:00Z'),
      });
      const signOff = await QaSignOffModel.create({
        workspaceId: ws.id,
        featureTaskId: task[key].id,
        decision: 'approved',
        readinessSnapshot: { schemaVersion: 2 } as never,
        signedBy: users.qa.id,
        signedAt: new Date('2026-12-18T06:00:00Z'),
      });
      await ReleaseDecisionModel.create({
        workspaceId: ws.id,
        featureTaskId: task[key].id,
        qaSignOffId: signOff.id,
        decision: 'approved',
        readinessSnapshot: { schemaVersion: 2 } as never,
        decidedBy: users.po.id,
        decidedAt: new Date('2026-12-21T06:00:00Z'),
      });
    }
    const release = await ReleaseModel.create({
      workspaceId: ws.id,
      version: `2026.12.${stamp % 1000}`,
      environment: 'production',
      plannedReleaseDate: '2026-12-29',
      qaCoordinatorId: users.qa.id,
      createdBy: users.po.id,
    } as never);
    await ReleaseFeatureModel.create({
      workspaceId: ws.id,
      releaseId: release.id,
      featureTaskId: task.banner.id,
      addedBy: users.po.id,
    });

    await feature(
      'secret',
      'Feature rahasia',
      { dueDate: '2026-12-21', startDate: '2026-12-01' },
      other,
    );
  });

  after(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test('AC-1 – AC-4: Developer work is judged by its last hand-off to QA', async () => {
    const data = await report('dev');
    const auth = item(data, 'auth');
    assert.deepStrictEqual(
      [auth.punctuality, auth.submittedDate, auth.daysLate, auth.waitingOn?.role],
      ['waiting_on_others', '2026-12-18', null, 'qa'],
    );
    const handedOverLate = item(data, 'lateHandover');
    assert.deepStrictEqual(
      [handedOverLate.punctuality, handedOverLate.daysLate, handedOverLate.reasons],
      ['waiting_on_others', 2, ['submitted_late']],
    );
    assert.strictEqual(item(data, 'approvedLate').punctuality, 'on_time');
    assert.deepStrictEqual(
      [item(data, 'resent').punctuality, item(data, 'resent').daysLate],
      ['finished_late', 3],
    );
    assert.deepStrictEqual(
      [item(data, 'legacy').punctuality, item(data, 'legacy').reasons],
      ['on_time', ['submitted_date_unknown']],
    );
    assert.deepStrictEqual([...new Set(data.items.map((row) => row.role))], ['developer']);
    assert.deepStrictEqual(
      [item(data, 'apiRefund').punctuality, item(data, 'apiRefund').daysLate],
      ['late', 1],
      'returned by QA: back in the hands of the Developer',
    );
  });

  test('AC-6: counts equal the rows for all seven categories', async () => {
    for (const user of ['dev', 'qa', 'po']) {
      const data = await report(user);
      assert.strictEqual(Object.keys(data.counts).length, 7);
      for (const [key, value] of Object.entries(data.counts)) {
        const rows = data.items.filter((row) => row.punctuality === key);
        assert.strictEqual(value, rows.length, `${user} ${key}`);
      }
      MyWorkReportSchema.parse(data);
    }
  });

  test('Developer: own turn first with the QA note; waiting names who holds it', async () => {
    const dev = section(await report('dev'), 'developer');
    assert.deepStrictEqual(codes(dev.actions), [
      'fix_review: API refund',
      'fix_bug: mine',
      'answer_question: API refund',
      'start_subtask: Layar riwayat',
    ]);
    const [fix] = dev.actions;
    assert.strictEqual(fix.note, 'Nominal salah saat transaksi dibatalkan sebagian.');
    assert.deepStrictEqual([fix.daysLate, fix.since], [1, '2026-12-21']);
    assert.deepStrictEqual(codes(dev.waiting).sort(), [
      'answer: Auth dan hak akses',
      'blocker: Sinkron status refund',
      'qa_review: Auth dan hak akses',
      'qa_review: Ekspor akun',
    ]);
    const blocker = dev.waiting.find((row) => row.code === 'blocker')!;
    assert.deepStrictEqual(
      [blocker.personName, blocker.workingDaysSince, blocker.note],
      ['Olivia Owner', 2, 'Akses sandbox bank belum diberikan'],
    );
    const review = dev.waiting.find(
      (row) => row.title === 'Auth dan hak akses' && row.code === 'qa_review',
    )!;
    assert.deepStrictEqual([review.since, review.workingDaysSince], ['2026-12-18', 2]);
    const asked = dev.waiting.find((row) => row.code === 'answer')!;
    assert.strictEqual(
      asked.note,
      'Apakah PO boleh mengundang anggota? Berapa lama token berlaku?',
      'only the unanswered message is listed',
    );
    assert.deepStrictEqual(cards(dev), { late: 2, at_risk: 1, waiting: 4, on_time: 2 });
    assert.strictEqual(dev.cards.find((card) => card.key === 'on_time')!.total, 3);
    assert.strictEqual(dev.completed.find((row) => row.key === 'subtasks')!.count, 3);
    assert.ok(!codes(dev.actions).some((row) => row.includes('Dikerjakan nanti')));
  });

  test('Every open entry is in exactly one list', async () => {
    for (const [user, role] of [
      ['dev', 'developer'],
      ['qa', 'qa'],
      ['po', 'planner'],
    ] as const) {
      const value = section(await report(user), role);
      const ids = [...value.actions, ...value.waiting].map((row) => row.id);
      assert.strictEqual(new Set(ids).size, ids.length, role);
    }
  });

  test('QA: reviews open the own QA Subtask; work not handed over waits and is not late', async () => {
    const data = await report('qa');
    const qa = section(data, 'qa');
    const waitingForDev = item(data, 'qaRefund');
    assert.deepStrictEqual(
      [waitingForDev.punctuality, waitingForDev.waitingOn],
      ['waiting_on_others', { role: 'developer', ready: 1, total: 3 }],
    );
    const reviews = qa.actions.filter((row) => row.code === 'review_subtask');
    assert.deepStrictEqual(
      reviews.map((row) => [row.title, row.subjectId, row.personName, row.workingDaysSince]),
      [
        ['Ekspor akun', task.qaAccount.id, 'Bayu Dev', 3],
        ['Auth dan hak akses', task.qaAccount.id, 'Bayu Dev', 2],
      ],
      'longest wait first',
    );
    assert.deepStrictEqual(codes(qa.waiting), [
      'developer_ready: Uji refund',
      'developer_ready: Uji fondasi akun',
      'developer_fix: critical',
      'developer_fix: mine',
      'developer_fix: API refund',
      'answer: API refund',
    ]);
    assert.strictEqual(qa.triageWaiting, 1);
    const done = Object.fromEntries(qa.completed.map((row) => [row.key, row.count]));
    assert.deepStrictEqual(done, { test_results: 0, reviews: 3, retests: 0, sign_offs: 0 });
    // The other QA holds no QA Subtask here, so sees no Developer work (AUTH-013).
    const idle = section(await report('qa2'), 'qa');
    assert.deepStrictEqual([idle.actions, idle.waiting, idle.testProgress], [[], [], []]);
  });

  test('Planner: decisions, questions, progress and who holds each Feature', async () => {
    const po = section(await report('po'), 'planner');
    const asked = po.actions.filter((row) => row.code === 'answer_question');
    assert.deepStrictEqual(
      asked.map((row) => [row.title, row.personName, row.since]),
      [['Auth dan hak akses', 'Bayu Dev', '2026-12-17']],
      'the question QA asked the Developer is not a Planner action',
    );
    assert.ok(codes(po.actions).includes('complete_requirement: Refund otomatis'));
    const refund = po.featureProgress.find((row) => row.featureId === task.refund.id)!;
    assert.deepStrictEqual(
      [refund.punctuality, refund.daysLate, refund.developer, refund.qa, refund.holder],
      ['late', 1, { done: 1, total: 3 }, { done: 0, total: 1 }, 'developer'],
    );
    assert.deepStrictEqual(
      refund.attention.map((row) => `${row.code}:${row.count}`),
      [
        'open_blocker:1',
        'severe_bug:2',
        'unanswered_question:1',
        'requirement_incomplete:1',
        'subtask_late:2',
      ],
    );
    const account = po.featureProgress.find((row) => row.featureId === task.account.id)!;
    assert.strictEqual(account.punctuality, 'at_risk');
    assert.deepStrictEqual(
      po.readyForRelease.map((row) => [row.title, row.approvedDate]),
      [['Struk digital', '2026-12-21']],
    );
    const values = cards(po);
    assert.deepStrictEqual(
      [
        values.needs_action,
        values.features_late,
        values.features_at_risk,
        values.ready_for_release,
      ],
      [po.actions.length, 1, 1, 1],
    );
    const done = Object.fromEntries(po.completed.map((row) => [row.key, row.count]));
    assert.deepStrictEqual(done, { features: 2, release_decisions: 2, answers: 1 });
    assert.ok(!JSON.stringify(po).includes('Feature rahasia'));
  });

  test('Owner: Planner section with the blocker they are PIC of, across their Workspaces', async () => {
    const data = await report('owner');
    assert.deepStrictEqual(
      data.roleSections.map((row) => row.role),
      ['planner'],
    );
    const owner = section(data, 'planner');
    const blocker = owner.actions.find((row) => row.code === 'resolve_blocker')!;
    assert.deepStrictEqual(
      [blocker.title, blocker.subjectId],
      ['Sinkron status refund', task.sync.id],
    );
    assert.ok(owner.featureProgress.some((row) => row.featureId === task.secret.id));
    const one = section(await report('owner', { workspaceId: ws.id }), 'planner');
    assert.ok(one.featureProgress.every((row) => row.workspaceId === ws.id));

    // An Owner who executes a Subtask gets the Developer section as well.
    const own = await subtask('ownerWork', 'account', 'Kerjaan Owner', {
      assigneeId: users.owner.id,
      startDate: '2026-12-21',
      dueDate: '2026-12-28',
    });
    const both = await report('owner');
    assert.deepStrictEqual(
      both.roleSections.map((row) => row.role),
      ['planner', 'developer'],
    );
    assert.deepStrictEqual(codes(section(both, 'developer').actions), [
      'continue_subtask: Kerjaan Owner',
    ]);
    await own.destroy({ force: true });
  });

  test('Leader Hub shows the same waiting work and ages as Laporan Saya (ROLE-WORKLOAD AC-2.2)', async () => {
    const { members } = await getLeaderWorkload([ws.id, other.id], 4, NOW);
    const pairs = [
      ['dev', 'developer', 'fix_bug', 'bug'],
      ['dev', 'developer', 'fix_review', 'returned'],
      ['qa', 'qa', 'review_subtask', 'review'],
      ['qa', 'qa', 'retest_bug', 'retest'],
    ] as const;
    for (const [user, role, code, kind] of pairs) {
      const own = section(await report(user), role)
        .actions.filter((row) => row.code === code)
        .map((row) => [row.id, row.title, row.severity, row.since, row.workingDaysSince])
        .sort();
      const seen = members
        .find((member) => member.userId === users[user].id)!
        .queue.filter((item) => item.kind === kind)
        .map((item) => [item.id, item.title, item.severity, item.since, item.waitingWorkingDays])
        .sort();
      if (kind !== 'retest') assert.ok(own.length > 0, `${code} has a row to compare`);
      assert.deepStrictEqual(seen, own, `${user}: ${kind}`);
    }
  });

  test('Support has no section; the endpoint returns only the caller’s report', async () => {
    assert.deepStrictEqual((await report('support')).roleSections, []);
    const cookie = async (user: UserModel) => {
      const sessionId = await sessionManager.createSession(user.id, 'RoleReports', '127.0.0.1');
      return `${accessTokenCookieName}=${signToken({ userId: user.id, email: user.email, role: user.role, sessionId })}`;
    };
    const url = `${baseUrl}/me/work-report?from=${PERIOD.from}&to=${PERIOD.to}`;
    assert.strictEqual((await fetch(url)).status, 401);
    const response = await fetch(url, { headers: { Cookie: await cookie(users.dev2) } });
    assert.strictEqual(response.status, 200);
    const { data } = (await response.json()) as { data: MyWorkReport };
    assert.deepStrictEqual(
      data.roleSections.map((row) => row.role),
      ['developer'],
    );
    const text = JSON.stringify(data.roleSections);
    assert.ok(!text.includes('Auth dan hak akses'), 'work of another Developer');
    assert.ok(!text.includes('Apakah PO boleh'), 'discussion of a task they may not read');
  });

  test('QA progress stays in step with the QA completion gate', async () => {
    const hold = async () =>
      section(await report('qa'), 'qa').testProgress.find(
        (row) => row.qaSubtaskId === task.qaCard.id,
      )!;
    const gate = () =>
      sequelize.transaction((transaction) =>
        evaluateQaCompletionGate(ws.id, task.card.id, task.qaCard.id, users.qa.id, transaction),
      );
    await feature('card', 'Kartu tersimpan', { startDate: '2026-12-01', dueDate: '2026-12-29' });
    await subtask('devCard', 'card', 'API kartu', {
      startDate: '2026-12-14',
      dueDate: '2026-12-21',
    });
    await subtask('qaCard', 'card', 'Uji kartu', {
      deliveryArea: 'qa',
      assigneeId: users.qa.id,
      startDate: '2026-12-22',
      dueDate: '2026-12-28',
    });
    const cardRequirement = await RequirementModel.create({
      workspaceId: ws.id,
      code: `REQ-CARD-${stamp}`,
      title: 'Kartu bisa disimpan',
      status: 'active',
      createdBy: users.po.id,
    });
    await TaskRequirementModel.create({
      workspaceId: ws.id,
      taskId: task.card.id,
      requirementId: cardRequirement.id,
      linkedBy: users.po.id,
    });
    const criteria = await AcceptanceCriterionModel.bulkCreate(
      [1, 2].map((sequence) => ({
        workspaceId: ws.id,
        requirementId: cardRequirement.id,
        sequence,
        text: `AC ${sequence}`,
        status: 'active' as const,
        createdBy: users.po.id,
      })),
    );
    testCases = [];
    versions = [];
    for (const index of [0, 1]) {
      const testCase = await TestCaseModel.create({
        workspaceId: ws.id,
        title: `TC kartu ${index}`,
        testType: 'e2e',
        status: 'active',
        createdBy: users.qa.id,
      });
      await TestCaseRequirementModel.create({
        workspaceId: ws.id,
        testCaseId: testCase.id,
        requirementId: cardRequirement.id,
        linkedBy: users.qa.id,
      });
      const version = await TestCaseVersionModel.create({
        workspaceId: ws.id,
        testCaseId: testCase.id,
        revision: 1,
        lifecycleStatus: 'active',
        definitionSnapshot: { fixture: 'role-reports' },
        authoredBy: users.qa.id,
        publishedBy: users.qa.id,
        publishedAt: new Date(),
      });
      await TestCaseVersionAcceptanceCriterionModel.create({
        workspaceId: ws.id,
        testCaseVersionId: version.id,
        acceptanceCriterionId: criteria[index].id,
        mappingStatus: 'mapped',
        mappedBy: users.qa.id,
      });
      testCases.push(testCase);
      versions.push(version);
    }

    let row = await hold();
    assert.deepStrictEqual(
      [row.hold, row.testCases, row.untestedCriteria],
      [{ code: 'waiting_developer', count: 1 }, { done: 0, total: 2 }, 2],
    );

    await task.devCard.update({ status: 'in_review' });
    await moved('devCard', 'in_progress', 'in_review', '2026-12-21T03:00:00Z');
    const brief = await QaDocumentModel.create({
      workspaceId: ws.id,
      title: 'Brief kartu',
      docType: 'product_brief',
      status: 'draft',
      createdBy: users.po.id,
      ownerId: users.po.id,
      currentVersion: 1,
    });
    await TaskDocumentModel.create({
      workspaceId: ws.id,
      taskId: task.card.id,
      documentId: brief.id,
      linkType: 'primary_prd',
      linkedBy: users.po.id,
    } as never);
    assert.strictEqual((await hold()).hold.code, 'brief_not_approved');
    assert.ok(
      codes(section(await report('qa'), 'qa').waiting).includes('brief_approval: Uji kartu'),
    );
    assert.ok(
      codes(section(await report('po'), 'planner').actions).includes(
        'approve_brief: Kartu tersimpan',
      ),
    );

    await brief.update({ status: 'approved' });
    assert.strictEqual((await hold()).hold.code, 'cycle_not_started');
    assert.deepStrictEqual((await gate()).failedGateCodes, ['qa_test_cycle_missing']);

    const briefVersion = await QaDocumentVersionModel.create({
      workspaceId: ws.id,
      documentId: brief.id,
      version: 1,
      title: brief.title,
      contentMarkdown: 'Baseline.',
      createdBy: users.po.id,
    });
    const baseline = await FeatureReadinessBaselineModel.create({
      workspaceId: ws.id,
      featureTaskId: task.card.id,
      sequence: 1,
      productBriefVersionId: briefVersion.id,
      snapshot: { schemaVersion: 1 } as never,
      establishedBy: users.po.id,
    });
    await FeatureReadinessBaselineRequirementModel.create({
      workspaceId: ws.id,
      baselineId: baseline.id,
      requirementId: cardRequirement.id,
    });
    cycle = await QaTestCycleModel.create({
      workspaceId: ws.id,
      featureTaskId: task.card.id,
      qaSubtaskId: task.qaCard.id,
      readinessBaselineId: baseline.id,
      candidateFingerprint: 'commit:card-1',
      build: 'card-1',
      environment: 'staging',
      status: 'in_progress',
      ownerQaId: users.qa.id,
    });
    assert.deepStrictEqual((await hold()).hold, { code: 'tests_remaining', count: 2 });
    assert.ok((await gate()).failedGateCodes.includes('scoped_result_missing'));

    const runCase = async (index: number, status: 'passed' | 'failed', withEvidence: boolean) => {
      const run = await TestRunModel.create({
        workspaceId: ws.id,
        testCaseId: testCases[index].id,
        featureTaskId: task.card.id,
        qaSubtaskId: task.qaCard.id,
        testCycleId: cycle.id,
        testCaseVersionId: versions[index].id,
        readinessBaselineId: baseline.id,
        candidateFingerprint: cycle.candidateFingerprint,
        build: cycle.build,
        environment: cycle.environment,
        status: 'completed',
        executorId: users.qa.id,
        completedAt: new Date(),
      });
      const outcome = await TestResultModel.create({
        workspaceId: ws.id,
        testRunId: run.id,
        status,
        executorId: users.qa.id,
        executedAt: new Date('2026-12-22T05:00:00Z'),
      } as never);
      if (withEvidence) {
        await TestResultEvidenceManifestModel.create({
          workspaceId: ws.id,
          testResultId: outcome.id,
          sequence: 1,
          kind: 'initial',
          itemCount: 1,
          imageCount: 1,
          videoCount: 0,
          readyCount: 1,
          evidenceSnapshot: [],
          sealedBy: users.qa.id,
        } as never);
      }
    };
    await runCase(0, 'passed', true);
    await runCase(1, 'failed', true);
    row = await hold();
    assert.deepStrictEqual(
      [row.hold, row.failed, row.testCases.done, row.untestedCriteria],
      [{ code: 'tests_failed', count: 1 }, 1, 2, 0],
    );
    assert.deepStrictEqual((await gate()).failedGateCodes, ['scoped_result_not_passed']);

    await runCase(1, 'passed', false);
    assert.deepStrictEqual((await hold()).hold, { code: 'evidence_missing', count: 1 });
    assert.deepStrictEqual((await gate()).failedGateCodes, ['evidence_manifest_missing']);

    const cardBug = await BugModel.create({
      workspaceId: ws.id,
      featureTaskId: task.card.id,
      requirementId: cardRequirement.id,
      title: 'Kartu ganda',
      severity: 'low',
      status: 'resolved',
      reproductionDetails: 'Simpan dua kali.',
      resolutionNotes: 'Kunci unik.',
      resolvedAt: new Date(),
      createdBy: users.qa.id,
      assigneeId: users.dev.id,
    } as never);
    await BugResolutionEventModel.create({
      workspaceId: ws.id,
      bugId: cardBug.id,
      sequence: 1,
      candidateFingerprint: cycle.candidateFingerprint,
      resolutionNotes: 'Kunci unik.',
      resolvedBy: users.dev.id,
    });
    await runCase(1, 'passed', true);
    assert.deepStrictEqual((await hold()).hold, { code: 'bugs_unverified', count: 1 });
    assert.deepStrictEqual((await gate()).failedGateCodes, ['unverified_bug']);

    await cardBug.update({
      status: 'rejected',
      triageOutcome: 'not_a_bug',
      triageNote: 'Bukan Bug.',
      resolvedAt: null,
    } as never);
    assert.strictEqual((await gate()).ready, true);
    assert.strictEqual((await hold()).hold.code, 'ready_to_sign_off');
    const qa = section(await report('qa'), 'qa');
    assert.ok(codes(qa.actions).includes('record_sign_off: Uji kartu'));
    assert.strictEqual(qa.completed.find((entry) => entry.key === 'test_results')!.count, 4);

    await QaSignOffModel.create({
      workspaceId: ws.id,
      featureTaskId: task.card.id,
      qaSubtaskId: task.qaCard.id,
      testCycleId: cycle.id,
      decision: 'approved',
      readinessSnapshot: { schemaVersion: 2 } as never,
      signedBy: users.qa.id,
      signedAt: new Date('2026-12-22T06:00:00Z'),
    } as never);
    row = await hold();
    assert.deepStrictEqual([row.hold.code, row.signedOffDate], ['signed_off', '2026-12-22']);
    const po = section(await report('po'), 'planner');
    const decision = po.actions.find((entry) => entry.code === 'decide_release')!;
    assert.deepStrictEqual(
      [decision.title, decision.since, decision.detail],
      ['Kartu tersimpan', '2026-12-22', null],
    );
  });
});
