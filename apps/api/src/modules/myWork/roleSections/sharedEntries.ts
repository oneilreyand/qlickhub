import {
  entry,
  excerpt,
  localDate,
  type EntryFields,
  type ReportTask,
  type SectionContext,
} from './context.js';
import type { BlockerRow, QuestionRow } from './sources.js';

/** ROLE-REPORTS (ADR-055): entries that every role can have. */

export function blockerFields(
  context: SectionContext,
  blocker: BlockerRow,
  task?: ReportTask,
): EntryFields {
  const workspace = context.workspaces.get(blocker.workspace_id)!;
  return entry(context, {
    id: `blocker:${blocker.id}`,
    subjectType: blocker.parent_task_id ? 'subtask' : 'feature',
    subjectId: blocker.task_id,
    title: blocker.title,
    workspaceId: blocker.workspace_id,
    featureId: blocker.parent_task_id,
    featureName: blocker.feature_name,
    dueDate: task?.item.dueDate ?? null,
    punctuality: task?.item.punctuality ?? null,
    daysLate: task?.item.daysLate ?? null,
    since: localDate(workspace, blocker.opened_at),
    personName: blocker.pic_name,
    note: excerpt(blocker.description),
  });
}

export function questionFields(
  context: SectionContext,
  question: QuestionRow,
  showAuthor: boolean,
): EntryFields {
  const workspace = context.workspaces.get(question.workspace_id)!;
  return entry(context, {
    id: `question:${question.id}`,
    subjectType: question.parent_task_id ? 'subtask' : 'feature',
    subjectId: question.task_id,
    title: question.title,
    workspaceId: question.workspace_id,
    featureId: question.parent_task_id,
    featureName: question.feature_name,
    since: localDate(workspace, question.created_at),
    personName: showAuthor ? question.author_name : null,
    note: excerpt(question.body),
  });
}
