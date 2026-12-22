import { classifyPunctuality } from './workReportRules.js';
import type { FeatureFacts, ReportWorkspaceContext } from './roleSections/index.js';
import { select } from './roleSections/context.js';

/** ROLE-REPORTS (ADR-055): what is happening inside each active Feature of a Planner. */
interface SubtaskRow {
  parent_task_id: string;
  workspace_id: string;
  status: string;
  delivery_area: string | null;
  start_date: string | null;
  due_date: string | null;
  open_blockers: number;
}

const HANDED_OVER = new Set(['in_review', 'done']);

export async function loadFeatureFacts(
  workspaces: Map<string, ReportWorkspaceContext>,
  featureIds: string[],
): Promise<Map<string, FeatureFacts>> {
  const facts = new Map<string, FeatureFacts>();
  if (!featureIds.length) return facts;
  const params = { workspaceIds: [...workspaces.keys()], featureIds };
  const [subtasks, blockers, bugs, signOffs] = await Promise.all([
    select<SubtaskRow>(
      `SELECT t.parent_task_id, t.workspace_id, t.status, t.delivery_area,
              t.start_date::text AS start_date, t.due_date::text AS due_date,
              (SELECT COUNT(*)::int FROM task_blockers b
                WHERE b.task_id = t.id AND b.resolved_at IS NULL) AS open_blockers
         FROM tasks t
        WHERE t.workspace_id IN (:workspaceIds) AND t.parent_task_id IN (:featureIds)
          AND t.deleted_at IS NULL AND t.status <> 'canceled'`,
      params,
    ),
    select<{ task_id: string; count: number }>(
      `SELECT task_id, COUNT(*)::int AS count FROM task_blockers
        WHERE workspace_id IN (:workspaceIds) AND task_id IN (:featureIds) AND resolved_at IS NULL
        GROUP BY task_id`,
      params,
    ),
    select<{ feature_task_id: string; severe: number; resolved: number }>(
      `SELECT feature_task_id,
              COUNT(*) FILTER (WHERE severity IN ('critical', 'high')
                                 AND status IN ('open', 'in_progress', 'reopened'))::int AS severe,
              COUNT(*) FILTER (WHERE status = 'resolved')::int AS resolved
         FROM bugs
        WHERE workspace_id IN (:workspaceIds) AND feature_task_id IN (:featureIds)
        GROUP BY feature_task_id`,
      params,
    ),
    select<{ feature_task_id: string; decision: string }>(
      `SELECT DISTINCT ON (s.feature_task_id) s.feature_task_id, s.decision
         FROM qa_sign_offs s
        WHERE s.workspace_id IN (:workspaceIds) AND s.feature_task_id IN (:featureIds)
          AND NOT EXISTS (SELECT 1 FROM qa_sign_off_cancellations x WHERE x.qa_sign_off_id = s.id)
        ORDER BY s.feature_task_id, s.signed_at DESC, s.id DESC`,
      params,
    ),
  ]);
  for (const id of featureIds) {
    facts.set(id, {
      developerDone: 0,
      developerTotal: 0,
      developerOpen: 0,
      qaDone: 0,
      qaTotal: 0,
      lateSubtasks: 0,
      notStartedSubtasks: 0,
      openBlockers: 0,
      severeBugs: 0,
      bugsWaitingRetest: 0,
      signedOff: false,
    });
  }
  for (const row of subtasks) {
    const fact = facts.get(row.parent_task_id)!;
    const isDone = row.status === 'done';
    if (row.delivery_area === 'qa') {
      fact.qaTotal += 1;
      if (isDone) fact.qaDone += 1;
    } else {
      fact.developerTotal += 1;
      if (isDone) fact.developerDone += 1;
      if (!HANDED_OVER.has(row.status)) fact.developerOpen += 1;
    }
  }
  for (const row of subtasks) {
    if (row.status === 'done') continue;
    const fact = facts.get(row.parent_task_id)!;
    const workspace = workspaces.get(row.workspace_id)!;
    fact.openBlockers += row.open_blockers;
    const { punctuality, reasons } = classifyPunctuality({
      status: row.status,
      startDate: row.start_date,
      dueDate: row.due_date,
      completedDate: null,
      openBlockerCount: row.open_blockers,
      today: workspace.today,
      calendar: workspace.calendar,
      kind: row.delivery_area === 'qa' ? 'qa' : 'developer',
      developerReadiness: {
        ready: fact.developerTotal - fact.developerOpen,
        total: fact.developerTotal,
      },
    });
    if (punctuality === 'late') fact.lateSubtasks += 1;
    if (reasons.some((r) => r === 'due_soon_not_started' || r === 'time_mostly_used_not_started')) {
      fact.notStartedSubtasks += 1;
    }
  }
  for (const row of blockers) facts.get(row.task_id)!.openBlockers += row.count;
  for (const row of bugs) {
    const fact = facts.get(row.feature_task_id)!;
    fact.severeBugs = row.severe;
    fact.bugsWaitingRetest = row.resolved;
  }
  for (const row of signOffs) {
    facts.get(row.feature_task_id)!.signedOff = row.decision === 'approved';
  }
  return facts;
}
