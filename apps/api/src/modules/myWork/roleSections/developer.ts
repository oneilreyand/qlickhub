import type { ReportAction, ReportRoleSection, ReportWaiting } from '@qlick/contracts';
import {
  byUrgency,
  emptySection,
  entry,
  excerpt,
  localDate,
  taskEntry,
  type ReportTask,
  type ReportWorkspaceContext,
  type SectionContext,
} from './context.js';
import { blockerFields, questionFields } from './sharedEntries.js';
import {
  assignedBugs,
  completedByReader,
  completedTasks,
  idList,
  lastMovesTo,
  type BlockerRow,
  type QuestionRow,
} from './sources.js';

/**
 * ROLE-REPORTS (ADR-055), Developer: "what do I do first, and what holds me back?"
 *
 * Every open item is in exactly one list. It waits when it is with QA or blocked by someone else;
 * otherwise it is the reader's turn once it has started, its start date has come, it is late or at
 * risk, or it has no schedule. Work planned for later stays in the full list only.
 */
function isTheirTurn(task: ReportTask, today: string): boolean {
  const { item } = task;
  return (
    item.status !== 'todo' ||
    item.punctuality === 'late' ||
    item.punctuality === 'at_risk' ||
    !item.dueDate ||
    (item.startDate ?? item.dueDate) <= today
  );
}

const actionCode = (status: string): ReportAction['code'] =>
  status === 'changes_requested'
    ? 'fix_review'
    : status === 'todo'
      ? 'start_subtask'
      : 'continue_subtask';

function actionRank(row: ReportAction): number {
  if (row.punctuality === 'late') return 0;
  if (row.code === 'fix_review') return 1;
  if (row.code === 'resolve_blocker' || row.code === 'answer_question') return 2;
  if (row.punctuality === 'at_risk') return 3;
  if (row.code === 'fix_bug') return row.severity === 'critical' || row.severity === 'high' ? 2 : 4;
  if (row.code === 'continue_subtask') return 5;
  return row.dueDate ? 6 : 7;
}

export async function developerSection(
  context: SectionContext,
  workspaces: ReportWorkspaceContext[],
  tasks: ReportTask[],
  blockers: BlockerRow[],
  questions: QuestionRow[],
): Promise<ReportRoleSection> {
  const section = emptySection('developer', workspaces);
  // Bugs, questions and PIC duties follow the Workspace role; a Planner who executes a Subtask
  // finds those in the Planner section.
  const devIds = workspaces.filter((ws) => ws.role === 'dev').map((ws) => ws.id);
  const [bugs, bugFixes, returned] = await Promise.all([
    assignedBugs(context.actorId, devIds),
    completedByReader(context, 'bug_fixes', devIds),
    lastMovesTo(
      'changes_requested',
      idList(workspaces.map((ws) => ws.id)),
      tasks.filter((t) => t.item.status === 'changes_requested').map((t) => t.item.taskId),
    ),
  ]);

  const blockedBy = new Map<string, BlockerRow>();
  for (const blocker of blockers) {
    if (!blockedBy.has(blocker.task_id)) blockedBy.set(blocker.task_id, blocker);
  }
  for (const task of tasks) {
    const { item } = task;
    if (item.status === 'done') continue;
    const workspace = context.workspaces.get(item.workspaceId)!;
    if (item.status === 'in_review') {
      section.waiting.push({
        code: 'qa_review',
        ...taskEntry(context, task, { since: item.submittedDate }),
      });
      continue;
    }
    const blocker = blockedBy.get(item.taskId);
    if (blocker) {
      // The reader is the PIC: it is listed once, as a blocker to resolve.
      if (blocker.pic_user_id !== context.actorId) {
        section.waiting.push({ code: 'blocker', ...blockerFields(context, blocker, task) });
      }
      continue;
    }
    if (!isTheirTurn(task, workspace.today)) continue;
    const code = actionCode(item.status);
    const returnedAt = returned.get(item.taskId);
    section.actions.push({
      code,
      ...taskEntry(context, task, {
        note: code === 'fix_review' ? excerpt(task.reviewNotes) : null,
        since: returnedAt ? localDate(workspace, returnedAt) : null,
      }),
    });
  }
  for (const bug of bugs) {
    const workspace = context.workspaces.get(bug.workspace_id)!;
    const isResolved = bug.status === 'resolved';
    const fields = entry(context, {
      id: bug.id,
      subjectType: 'bug',
      subjectId: bug.id,
      title: bug.title,
      workspaceId: bug.workspace_id,
      featureId: bug.feature_task_id,
      featureName: bug.feature_name,
      severity: bug.severity,
      since: localDate(workspace, (isResolved && bug.last_resolved_at) || bug.created_at),
    });
    if (isResolved) section.waiting.push({ code: 'qa_retest', ...fields });
    else section.actions.push({ code: 'fix_bug', ...fields });
  }
  for (const question of questions) {
    if (!devIds.includes(question.workspace_id)) continue;
    if (question.author_id === context.actorId) {
      section.waiting.push({ code: 'answer', ...questionFields(context, question, false) });
    } else if (question.addressed_to === 'reader') {
      section.actions.push({ code: 'answer_question', ...questionFields(context, question, true) });
    }
  }
  for (const blocker of blockers) {
    if (blocker.pic_user_id === context.actorId && devIds.includes(blocker.workspace_id)) {
      section.actions.push({ code: 'resolve_blocker', ...blockerFields(context, blocker) });
    }
  }

  section.actions.sort(byUrgency<ReportAction>(actionRank));
  section.waiting.sort(byUrgency<ReportWaiting>((row) => (row.code === 'blocker' ? 0 : 1)));
  section.completed = [completedTasks(context, 'subtasks', tasks), bugFixes];
  const inPeriod = tasks.filter((task) => task.inPeriod);
  const count = (key: string) => inPeriod.filter((t) => t.item.punctuality === key).length;
  const onTime = count('on_time');
  section.cards = [
    { key: 'late', value: count('late'), total: null },
    { key: 'at_risk', value: count('at_risk'), total: null },
    { key: 'waiting', value: section.waiting.length, total: null },
    { key: 'on_time', value: onTime, total: onTime + count('finished_late') },
  ];
  return section;
}
