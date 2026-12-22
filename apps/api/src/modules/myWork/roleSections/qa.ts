import type { ReportAction, ReportRoleSection, ReportWaiting } from '@qlick/contracts';
import { bugService } from '../../bugs/bugService.js';
import {
  byUrgency,
  emptySection,
  entry,
  localDate,
  select,
  taskEntry,
  type ReportTask,
  type ReportWorkspaceContext,
  type SectionContext,
} from './context.js';
import { blockerFields, questionFields } from './sharedEntries.js';
import {
  completedByReader,
  idList,
  lastMovesTo,
  reportedOpenBugs,
  type BlockerRow,
  type QuestionRow,
} from './sources.js';
import { loadTestProgress } from './testProgress.js';

/**
 * ROLE-REPORTS (ADR-055), QA: "what is ready to test, and what holds the sign-off?"
 *
 * QA reviews Developer Subtasks on the page of their own QA Subtask, so a review opens that page,
 * and only Features where the reader holds a QA Subtask are listed (AUTH-013, QA-004).
 */
interface SiblingRow {
  id: string;
  title: string;
  parent_task_id: string;
  workspace_id: string;
  status: string;
  due_date: string | null;
  assignee_name: string | null;
}

const ACTION_RANK: Partial<Record<ReportAction['code'], number>> = {
  review_subtask: 1,
  retest_bug: 2,
  record_sign_off: 3,
  answer_question: 4,
  resolve_blocker: 4,
  test_subtask: 5,
};

export async function qaSection(
  context: SectionContext,
  workspaces: ReportWorkspaceContext[],
  tasks: ReportTask[],
  readinessOf: Map<string, { ready: number; total: number }>,
  blockers: BlockerRow[],
  questions: QuestionRow[],
): Promise<ReportRoleSection> {
  const section = emptySection('qa', workspaces);
  const qaIds = workspaces.filter((ws) => ws.role === 'qa').map((ws) => ws.id);
  const active = tasks.filter((task) => task.featureActive && task.item.featureId);
  /** One QA Subtask per Feature to open: an unfinished one first. */
  const pageOf = new Map<string, ReportTask>();
  for (const task of active) {
    const current = pageOf.get(task.item.featureId!);
    if (!current || (current.item.status === 'done' && task.item.status !== 'done')) {
      pageOf.set(task.item.featureId!, task);
    }
  }
  const featureIds = [...pageOf.keys()];

  const [siblings, retests, reported, triage, progress, ...completed] = await Promise.all([
    select<SiblingRow>(
      `SELECT t.id, t.title, t.parent_task_id, t.workspace_id, t.status,
              t.due_date::text AS due_date,
              COALESCE(NULLIF(TRIM(u.name), ''), u.email) AS assignee_name
         FROM tasks t LEFT JOIN users u ON u.id = t.assignee_id
        WHERE t.workspace_id IN (:workspaceIds) AND t.parent_task_id IN (:featureIds)
          AND t.deleted_at IS NULL AND t.delivery_area IS DISTINCT FROM 'qa'
          AND t.status IN ('in_review', 'changes_requested')`,
      { workspaceIds: idList(workspaces.map((ws) => ws.id)), featureIds: idList(featureIds) },
    ),
    // The exact scope of the retest queue in Tugas Saya.
    Promise.all(
      qaIds.map((id) => bugService.listBugs(id, context.actorId, { queue: 'retest' })),
    ).then((lists) => lists.flat()),
    reportedOpenBugs(context.actorId, qaIds),
    select<{ count: string }>(
      `SELECT COUNT(*) AS count FROM bugs
        WHERE workspace_id IN (:workspaceIds) AND status = 'needs_triage'`,
      { workspaceIds: idList(qaIds) },
    ),
    loadTestProgress(
      context,
      active.map((task) => ({
        task,
        featureId: task.item.featureId!,
        readiness: readinessOf.get(task.item.taskId) ?? { ready: 0, total: 0 },
      })),
    ),
    completedByReader(context, 'test_results', qaIds),
    completedByReader(context, 'reviews', qaIds),
    completedByReader(context, 'retests', qaIds),
    completedByReader(context, 'sign_offs', qaIds),
  ]);
  const workspaceIds = idList(workspaces.map((ws) => ws.id));
  const siblingIds = (status: string) =>
    siblings.filter((row) => row.status === status).map((row) => row.id);
  const [submitted, returned] = await Promise.all([
    lastMovesTo('in_review', workspaceIds, siblingIds('in_review')),
    lastMovesTo('changes_requested', workspaceIds, siblingIds('changes_requested')),
  ]);

  for (const row of siblings) {
    const workspace = context.workspaces.get(row.workspace_id)!;
    const page = pageOf.get(row.parent_task_id)!;
    const isReview = row.status === 'in_review';
    const since = (isReview ? submitted : returned).get(row.id);
    const fields = entry(context, {
      id: row.id,
      subjectType: 'subtask',
      subjectId: page.item.taskId,
      title: row.title,
      workspaceId: row.workspace_id,
      featureId: row.parent_task_id,
      featureName: page.item.featureName,
      dueDate: row.due_date,
      personName: row.assignee_name,
      since: since ? localDate(workspace, since) : null,
    });
    if (isReview) section.actions.push({ code: 'review_subtask', ...fields });
    else section.waiting.push({ code: 'developer_fix', ...fields });
  }
  for (const bug of retests) {
    const workspace = context.workspaces.get(bug.workspaceId)!;
    section.actions.push({
      code: 'retest_bug',
      ...entry(context, {
        id: bug.id,
        subjectType: 'bug',
        subjectId: bug.id,
        title: bug.title,
        workspaceId: bug.workspaceId,
        featureId: bug.featureTaskId,
        featureName: bug.featureTask?.title ?? null,
        severity: bug.severity,
        since: bug.resolvedAt ? localDate(workspace, bug.resolvedAt) : null,
      }),
    });
  }

  const blockedBy = new Map(blockers.map((blocker) => [blocker.task_id, blocker]));
  for (const task of active) {
    const { item } = task;
    const workspace = context.workspaces.get(item.workspaceId)!;
    const row = progress.get(item.taskId);
    if (!row || row.hold.code === 'signed_off') continue;
    if (row.hold.code === 'ready_to_sign_off') {
      section.actions.push({ code: 'record_sign_off', ...taskEntry(context, task) });
      continue;
    }
    if (item.status === 'done') continue;
    const blocker = blockedBy.get(item.taskId);
    if (blocker) {
      if (blocker.pic_user_id !== context.actorId) {
        section.waiting.push({ code: 'blocker', ...blockerFields(context, blocker, task) });
      }
      continue;
    }
    const readiness = { ready: row.developerReady.done, total: row.developerReady.total };
    if (row.hold.code === 'waiting_developer') {
      section.waiting.push({ code: 'developer_ready', ...taskEntry(context, task, { readiness }) });
    } else if (row.hold.code === 'brief_not_approved') {
      section.waiting.push({ code: 'brief_approval', ...taskEntry(context, task, { readiness }) });
    } else if (
      readiness.total > 0 &&
      (item.status !== 'todo' ||
        item.punctuality !== 'on_track' ||
        (item.startDate ?? workspace.today) <= workspace.today)
    ) {
      section.actions.push({ code: 'test_subtask', ...taskEntry(context, task, { readiness }) });
    }
  }
  for (const bug of reported) {
    const workspace = context.workspaces.get(bug.workspace_id)!;
    section.waiting.push({
      code: 'developer_fix',
      ...entry(context, {
        id: bug.id,
        subjectType: 'bug',
        subjectId: bug.id,
        title: bug.title,
        workspaceId: bug.workspace_id,
        featureId: bug.feature_task_id,
        featureName: bug.feature_name,
        severity: bug.severity,
        personName: bug.assignee_name,
        since: localDate(workspace, bug.created_at),
      }),
    });
  }
  for (const question of questions) {
    if (!qaIds.includes(question.workspace_id)) continue;
    if (question.author_id === context.actorId) {
      section.waiting.push({ code: 'answer', ...questionFields(context, question, false) });
    } else if (question.addressed_to === 'reader') {
      section.actions.push({ code: 'answer_question', ...questionFields(context, question, true) });
    }
  }
  for (const blocker of blockers) {
    if (blocker.pic_user_id === context.actorId && qaIds.includes(blocker.workspace_id)) {
      section.actions.push({ code: 'resolve_blocker', ...blockerFields(context, blocker) });
    }
  }

  section.actions.sort(
    byUrgency<ReportAction>((row) =>
      row.punctuality === 'late' ? 0 : (ACTION_RANK[row.code] ?? 9),
    ),
  );
  section.waiting.sort(
    byUrgency<ReportWaiting>((row) =>
      row.code === 'blocker' ? 0 : row.code === 'developer_ready' ? 1 : 2,
    ),
  );
  section.testProgress = active
    .filter((task) => task.inPeriod || task.item.status === 'done')
    .map((task) => progress.get(task.item.taskId)!)
    .sort(
      (a, b) =>
        Number(a.hold.code === 'signed_off') - Number(b.hold.code === 'signed_off') ||
        (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') ||
        a.title.localeCompare(b.title, 'id'),
    );
  section.completed = completed;
  section.triageWaiting = qaIds.length ? Number(triage[0]?.count ?? 0) : null;
  const actions = (code: ReportAction['code']) =>
    section.actions.filter((row) => row.code === code).length;
  section.cards = [
    { key: 'to_review', value: actions('review_subtask'), total: null },
    { key: 'to_retest', value: actions('retest_bug'), total: null },
    { key: 'ready_to_test', value: actions('test_subtask'), total: null },
    {
      key: 'late',
      value: tasks.filter((task) => task.inPeriod && task.item.punctuality === 'late').length,
      total: null,
    },
  ];
  return section;
}
