import assert from 'node:assert';
import { before, describe, test } from 'node:test';
import { sequelize } from '../../../db/sequelize.js';
import {
  TaskActivityModel,
  TaskModel,
  UserModel,
  WorkspaceHolidayModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { getMyWorkReport } from '../../myWork/workReport.js';
import { getLeaderFlowMetrics } from '../flowMetrics.js';
import { getLeaderPipelineSummary } from '../leaderPipeline.js';
import { getLeaderTeamReport } from '../teamReport.js';

/**
 * ROLE-REPORTS P2b (AC-5.1, ADR-055) on PostgreSQL; no mocks. The clock is fixed at Wednesday
 * 2030-01-16, 10:00 in Jakarta; Tuesday 2030-01-15 is a holiday. Numbers worked out by hand.
 */
describe('Leader Hub punctuality / PostgreSQL Integration (ROLE-REPORTS P2b)', () => {
  const stamp = Date.now();
  const now = new Date('2030-01-16T03:00:00Z');
  const lastWeek = '2030-01-07';
  const users: Record<string, UserModel> = {};
  const features: Record<string, TaskModel> = {};
  let workspace: WorkspaceModel;

  const jan = (day: number) => `2030-01-${String(day).padStart(2, '0')}`;
  /** Noon in Jakarta. */
  const at = (day: number) => new Date(`${jan(day)}T05:00:00Z`);

  const feature = async (key: string) => {
    features[key] = await TaskModel.create({
      workspaceId: workspace.id,
      title: `${key} ${stamp}`,
      status: 'in_progress',
      priority: 'medium',
      reporterId: users.owner.id,
    });
  };
  /**
   * `moves` are the recorded status changes as [day of January, new status], a minute apart: two
   * changes never share one moment, otherwise which one came last would be up to the database.
   */
  const subtask = async (
    parent: string,
    title: string,
    assignee: 'dev' | 'qa',
    dueDay: number,
    status: 'todo' | 'in_review' | 'changes_requested' | 'done',
    moves: [number, string][] = [],
  ) => {
    const task = await TaskModel.create({
      workspaceId: workspace.id,
      parentTaskId: features[parent].id,
      deliveryArea: assignee === 'qa' ? 'qa' : 'backend',
      title: `${title} ${stamp}`,
      status,
      priority: 'medium',
      reporterId: users.owner.id,
      assigneeId: users[assignee].id,
      startDate: '2030-01-02',
      dueDate: jan(dueDay),
      effort: 's',
      completedAt: status === 'done' ? at(moves[moves.length - 1][0]) : null,
    });
    for (const [index, [day, next]] of moves.entries()) {
      const activity = await TaskActivityModel.create({
        workspaceId: workspace.id,
        taskId: task.id,
        actorId: users.owner.id,
        action: 'subtask.status_updated',
        metadataJson: { changes: { status: { old: null, new: next } } },
      });
      await sequelize.query(`UPDATE task_activity SET created_at = :at WHERE id = :id`, {
        replacements: { at: new Date(at(day).getTime() + index * 60_000), id: activity.id },
      });
    }
    return task;
  };

  before(async () => {
    await sequelize.authenticate();
    for (const key of ['owner', 'dev', 'qa'] as const) {
      users[key] = await UserModel.create({
        email: `${key}-rrleader-${stamp}@example.com`,
        passwordHash: 'hashed_pw',
        name: `RRLeader ${key} ${stamp}`,
        role: key === 'owner' ? 'admin' : key,
      });
    }
    workspace = await WorkspaceModel.create({
      name: `RRLeader ${stamp}`,
      slug: `rrleader-${stamp}`,
      ownerId: users.owner.id,
    });
    for (const key of ['owner', 'dev', 'qa'] as const) {
      await WorkspaceMemberModel.create({
        workspaceId: workspace.id,
        userId: users[key].id,
        role: key,
      });
    }
    await WorkspaceHolidayModel.create({
      workspaceId: workspace.id,
      holidayDate: jan(15),
      name: 'Libur',
      createdBy: users.owner.id,
    });
    for (const key of ['Refund', 'Kartu', 'Limit']) await feature(key);

    // Handed over on the due date, approved two days later: on time.
    await subtask('Refund', 'Dikirim tepat', 'dev', 8, 'done', [
      [8, 'in_review'],
      [10, 'done'],
    ]);
    // First hand-off in time, returned, handed over again after the due date: late.
    await subtask('Refund', 'Dikirim ulang', 'dev', 8, 'done', [
      [7, 'in_review'],
      [8, 'changes_requested'],
      [9, 'in_review'],
      [10, 'done'],
    ]);
    // No recorded hand-off: judged by completion, on time.
    await subtask('Refund', 'Tanpa catatan', 'dev', 10, 'done', [[10, 'done']]);
    await subtask('Refund', 'Uji refund', 'qa', 12, 'done', [[11, 'done']]);
    // Late hand-off on the 11th makes the QA Subtask due on the 10th late as well.
    await subtask('Kartu', 'Kirim telat', 'dev', 7, 'done', [
      [11, 'in_review'],
      [11, 'done'],
    ]);
    await subtask('Kartu', 'Uji kartu', 'qa', 10, 'done', [[12, 'done']]);
    // Still open: one waits for review, one was in review last week and came back since.
    await subtask('Limit', 'Menunggu review', 'dev', 11, 'in_review', [[10, 'in_review']]);
    await subtask('Limit', 'Dikembalikan', 'dev', 11, 'changes_requested', [
      [9, 'in_review'],
      [14, 'changes_requested'],
    ]);
    await subtask('Limit', 'Uji limit', 'qa', 14, 'todo');
  });

  test('AC-5.1: Laporan tim judges Developer work by its hand-off, per group', async () => {
    const report = await getLeaderTeamReport(
      users.owner.id,
      [workspace.id],
      'weekly',
      lastWeek,
      now,
    );
    assert.deepStrictEqual(report.subtasksDone, {
      count: 6,
      onTime: 3,
      late: 3,
      withoutDueDate: 0,
      onTimePercent: 50,
      developer: { onTime: 2, late: 2, percent: 50 },
      qa: { onTime: 1, late: 1, percent: 50 },
      lateAfterDeveloper: 1,
      submittedDateUnknown: 1,
    });
    assert.ok(!JSON.stringify(report.subtasksDone).includes(users.dev.name), 'no names');
  });

  test('AC-5.1: Alur & Kualitas and Laporan Saya count the same Subtasks the same way', async () => {
    const report = await getLeaderTeamReport(
      users.owner.id,
      [workspace.id],
      'weekly',
      lastWeek,
      now,
    );
    // The last seven days hold the same six finished Subtasks.
    const { onTime } = await getLeaderFlowMetrics([workspace.id], 'week', now);
    const { count, onTimePercent, ...groups } = report.subtasksDone;
    assert.strictEqual(count, 6);
    assert.deepStrictEqual(onTime, { ...groups, percent: onTimePercent });

    for (const [key, group] of [
      ['dev', report.subtasksDone.developer],
      ['qa', report.subtasksDone.qa],
    ] as const) {
      const own = await getMyWorkReport(users[key].id, { from: jan(7), to: jan(13) }, now);
      assert.deepStrictEqual(
        [own.counts.on_time, own.counts.finished_late],
        [group.onTime, group.late],
        key,
      );
    }
  });

  test('waiting for review: now by status, a past week by the recorded history', async () => {
    const past = await getLeaderTeamReport(users.owner.id, [workspace.id], 'weekly', lastWeek, now);
    // Up to Sunday the 13th: handed over on the 9th → the 10th and 11th = 2 working days.
    assert.deepStrictEqual(past.waitingReview, {
      count: 2,
      oldestWorkingDays: 2,
      features: [
        {
          featureId: features.Limit.id,
          title: features.Limit.title,
          workspaceName: workspace.name,
          count: 2,
          oldestWorkingDays: 2,
        },
      ],
    });
    const current = await getLeaderTeamReport(
      users.owner.id,
      [workspace.id],
      'weekly',
      undefined,
      now,
    );
    // Handed over on the 10th → the 11th, 14th, and 16th; the 15th is a holiday.
    assert.deepStrictEqual(
      [current.waitingReview.count, current.waitingReview.oldestWorkingDays],
      [1, 3],
    );
  });

  test('AC-5.1: Feature health names who the work waits for instead of calling it late', async () => {
    const { features: rows } = await getLeaderPipelineSummary(users.owner.id, [workspace.id], now);
    const limit = rows.find((row) => row.featureId === features.Limit.id)!;
    const messages = (code: string) =>
      limit.reasons.filter((row) => row.code === code).map((row) => row.message);
    assert.deepStrictEqual(messages('subtask_waiting').sort(), [
      `Subtask "Menunggu review ${stamp}" menunggu review QA sejak 10 Jan, tenggat 11 Jan`,
      `Subtask "Uji limit ${stamp}" menunggu Developer (1 dari 2 siap), tenggat 14 Jan`,
    ]);
    assert.deepStrictEqual(messages('subtask_late'), [
      `Subtask "Dikembalikan ${stamp}" lewat tenggat 11 Jan`,
    ]);
  });
});
