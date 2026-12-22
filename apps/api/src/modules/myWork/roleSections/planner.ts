import type {
  FeatureAttentionCode,
  ReportAction,
  ReportActionCode,
  ReportFeatureProgress,
  ReportRoleSection,
  WorkQueueItem,
} from '@qlick/contracts';
import { sequelize } from '../../../db/sequelize.js';
import { plannerBuckets } from '../../workQueue/workQueueService.js';
import {
  byUrgency,
  emptySection,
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
  completedTasks,
  idList,
  type BlockerRow,
  type QuestionRow,
} from './sources.js';

/**
 * ROLE-REPORTS (ADR-055), Planner: "are the Features safe, and what waits for me?"
 *
 * Decisions come from the same buckets as Tugas Saya, so both pages always agree. They belong to
 * every Planner of the Workspace, not to one person.
 */
export interface FeatureFacts {
  developerDone: number;
  developerTotal: number;
  /** Developer Subtasks not handed to QA yet. */
  developerOpen: number;
  qaDone: number;
  qaTotal: number;
  lateSubtasks: number;
  notStartedSubtasks: number;
  openBlockers: number;
  severeBugs: number;
  bugsWaitingRetest: number;
  signedOff: boolean;
}

const ACTION_BY_NEXT: Partial<Record<WorkQueueItem['nextAction']['code'], ReportActionCode>> = {
  record_release_decision: 'decide_release',
  approve_product_brief: 'approve_brief',
  add_requirement: 'complete_requirement',
  complete_requirement: 'complete_requirement',
  schedule_feature: 'schedule_feature',
};
const RANK: Partial<Record<ReportActionCode, number>> = {
  decide_release: 1,
  answer_question: 2,
  resolve_blocker: 3,
  approve_brief: 4,
  complete_requirement: 5,
  schedule_feature: 6,
};
const rank = (row: ReportAction) => RANK[row.code] ?? 9;

function holderOf(facts: FeatureFacts): ReportFeatureProgress['holder'] {
  if (facts.developerTotal === 0) return 'planner';
  if (facts.developerOpen > 0) return 'developer';
  return facts.signedOff ? 'planner' : 'qa';
}

export async function plannerSection(
  context: SectionContext,
  workspaces: ReportWorkspaceContext[],
  features: ReportTask[],
  factsOf: Map<string, FeatureFacts>,
  blockers: BlockerRow[],
  questions: QuestionRow[],
): Promise<ReportRoleSection> {
  const section = emptySection('planner', workspaces);
  const ids = workspaces.map((ws) => ws.id);
  const [queues, ready, decisions, answers] = await Promise.all([
    Promise.all(
      ids.map((id) =>
        sequelize.transaction(async (transaction) => ({
          workspaceId: id,
          items: (await plannerBuckets(id, transaction)).flatMap((bucket) => bucket.items),
        })),
      ),
    ),
    // Approved for release, in no product Release yet. A Workspace that does not use product
    // Releases has nothing to put its Features in, so nothing is listed there.
    select<{ id: string; title: string; workspace_id: string; decided_at: Date }>(
      `SELECT DISTINCT ON (t.id) t.id, t.title, t.workspace_id, d.decided_at
         FROM release_decisions d
         JOIN tasks t ON t.id = d.feature_task_id AND t.deleted_at IS NULL
        WHERE d.workspace_id IN (:ids) AND d.decision = 'approved'
          AND EXISTS (SELECT 1 FROM releases r WHERE r.workspace_id = d.workspace_id)
          AND NOT EXISTS (SELECT 1 FROM release_decision_cancellations x
                           WHERE x.release_decision_id = d.id)
          AND NOT EXISTS (SELECT 1 FROM release_features rf
                            JOIN releases r ON r.id = rf.release_id AND r.status <> 'cancelled'
                           WHERE rf.workspace_id = d.workspace_id AND rf.feature_task_id = t.id)
        ORDER BY t.id, d.decided_at DESC`,
      { ids: idList(ids) },
    ),
    completedByReader(context, 'release_decisions', ids),
    completedByReader(context, 'answers', ids),
  ]);

  const taskById = new Map(features.map((task) => [task.item.taskId, task]));
  const pending = new Map<string, Map<ReportActionCode, WorkQueueItem>>();
  for (const { items } of queues) {
    for (const queueItem of items) {
      const code = ACTION_BY_NEXT[queueItem.nextAction.code];
      if (!code) continue;
      const codes = pending.get(queueItem.subjectId) ?? new Map<ReportActionCode, WorkQueueItem>();
      codes.set(code, queueItem);
      pending.set(queueItem.subjectId, codes);
    }
  }
  for (const [featureId, codes] of pending) {
    const task = taskById.get(featureId);
    if (!task) continue;
    // One row per Feature: the decision that unblocks the most comes first.
    const [code, queueItem] = [...codes].sort(([a], [b]) => (RANK[a] ?? 9) - (RANK[b] ?? 9))[0];
    const workspace = context.workspaces.get(task.item.workspaceId)!;
    section.actions.push({
      code,
      ...taskEntry(context, task, {
        // A rejected sign-off also waits for a decision; then the reason says so.
        detail:
          code === 'decide_release' && factsOf.get(featureId)?.signedOff ? null : queueItem.reason,
        since: code === 'decide_release' ? localDate(workspace, queueItem.sourceUpdatedAt) : null,
      }),
    });
  }
  const questionsByFeature = new Map<string, number>();
  for (const question of questions) {
    if (!ids.includes(question.workspace_id) || question.author_id === context.actorId) continue;
    const featureId = question.parent_task_id ?? question.task_id;
    questionsByFeature.set(featureId, (questionsByFeature.get(featureId) ?? 0) + 1);
    if (question.addressed_to === 'other') continue;
    section.actions.push({ code: 'answer_question', ...questionFields(context, question, true) });
  }
  for (const blocker of blockers) {
    if (blocker.pic_user_id === context.actorId && ids.includes(blocker.workspace_id)) {
      section.actions.push({ code: 'resolve_blocker', ...blockerFields(context, blocker) });
    }
  }
  section.actions.sort(byUrgency<ReportAction>(rank));

  const inPeriod = features.filter((task) => task.inPeriod);
  section.featureProgress = inPeriod
    .filter((task) => task.item.status !== 'done')
    .map(({ item }) => {
      const facts = factsOf.get(item.taskId)!;
      const codes = pending.get(item.taskId);
      const candidates: [FeatureAttentionCode, number][] = [
        ['open_blocker', facts.openBlockers],
        ['severe_bug', facts.severeBugs],
        ['release_decision', codes?.has('decide_release') ? 1 : 0],
        ['unanswered_question', questionsByFeature.get(item.taskId) ?? 0],
        ['brief_not_approved', codes?.has('approve_brief') ? 1 : 0],
        ['requirement_incomplete', codes?.has('complete_requirement') ? 1 : 0],
        ['subtask_late', facts.lateSubtasks],
        ['subtask_not_started', facts.notStartedSubtasks],
        ['bug_waiting_retest', facts.bugsWaitingRetest],
        ['not_broken_down', facts.developerTotal + facts.qaTotal === 0 ? 1 : 0],
      ];
      return {
        featureId: item.taskId,
        title: item.title,
        workspaceId: item.workspaceId,
        workspaceName: item.workspaceName,
        dueDate: item.dueDate,
        punctuality: item.punctuality,
        daysLate: item.daysLate,
        developer: { done: facts.developerDone, total: facts.developerTotal },
        qa: { done: facts.qaDone, total: facts.qaTotal },
        holder: holderOf(facts),
        attention: candidates
          .filter(([, count]) => count > 0)
          .map(([code, count]) => ({ code, count })),
      };
    });
  section.readyForRelease = ready
    .map((row) => {
      const workspace = context.workspaces.get(row.workspace_id)!;
      return {
        featureId: row.id,
        title: row.title,
        workspaceId: row.workspace_id,
        workspaceName: workspace.name,
        approvedDate: localDate(workspace, row.decided_at),
      };
    })
    .sort((a, b) => a.approvedDate.localeCompare(b.approvedDate) || a.title.localeCompare(b.title));
  section.completed = [completedTasks(context, 'features', features), decisions, answers];
  const count = (key: string) =>
    section.featureProgress.filter((row) => row.punctuality === key).length;
  section.cards = [
    { key: 'needs_action', value: section.actions.length, total: null },
    { key: 'features_late', value: count('late'), total: null },
    { key: 'features_at_risk', value: count('at_risk'), total: null },
    { key: 'ready_for_release', value: section.readyForRelease.length, total: null },
  ];
  return section;
}
