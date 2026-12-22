import type { BugSeverity, ReportCompleted, ReportCompletedKey } from '@qlick/contracts';
import { REPORT_COMPLETED_LIMIT } from '@qlick/contracts';
import { localDate, select, type SectionContext } from './context.js';

/**
 * ROLE-REPORTS (ADR-055): persisted facts of the per-role sections. One set-based query per kind of
 * data, always bounded by Workspace. Rows on tasks a Developer or QA may not read are left out
 * (AUTH-013); a Planner reads every task of the Workspace.
 */

const NAME = (alias: string) => `COALESCE(NULLIF(TRIM(${alias}.name), ''), ${alias}.email)`;

/** Task-level read access of a Developer/QA; Planner Workspaces are listed in :plannerIds. */
const READABLE_TASK = `(
  t.workspace_id IN (:plannerIds) OR t.assignee_id = :actorId OR t.reporter_id = :actorId
  OR EXISTS (SELECT 1 FROM tasks own
              WHERE own.workspace_id = t.workspace_id AND own.deleted_at IS NULL
                AND own.assignee_id = :actorId
                AND own.parent_task_id = COALESCE(t.parent_task_id, t.id)))`;

const NO_ID = '00000000-0000-0000-0000-000000000000';
export const idList = (ids: string[]) => (ids.length ? ids : [NO_ID]);

/**
 * Last recorded move of each task into a status; `in_review` is the hand-off to QA. Tasks without
 * such an activity are absent: history is never reconstructed (DATA-005).
 */
export async function lastMovesTo(
  status: 'in_review' | 'changes_requested',
  workspaceIds: string[],
  taskIds: string[],
): Promise<Map<string, Date>> {
  if (!taskIds.length) return new Map();
  const rows = await select<{ task_id: string; at: Date }>(
    `SELECT task_id, MAX(created_at) AS at FROM task_activity
      WHERE workspace_id IN (:workspaceIds) AND task_id IN (:taskIds)
        AND metadata_json -> 'changes' -> 'status' ->> 'new' = :status
      GROUP BY task_id`,
    { workspaceIds, taskIds, status },
  );
  return new Map(rows.map((row) => [row.task_id, new Date(row.at)]));
}

export interface BlockerRow {
  id: string;
  task_id: string;
  parent_task_id: string | null;
  workspace_id: string;
  title: string;
  feature_name: string | null;
  description: string;
  pic_user_id: string;
  pic_name: string;
  opened_at: Date;
}

/** Open blockers on the reader's own tasks, and those the reader has to act on as PIC. */
export function openBlockers(
  context: SectionContext,
  plannerIds: string[],
  ownTaskIds: string[],
): Promise<BlockerRow[]> {
  return select<BlockerRow>(
    `SELECT b.id, b.task_id, t.parent_task_id, b.workspace_id, t.title, p.title AS feature_name,
            b.description, b.pic_user_id, ${NAME('u')} AS pic_name, b.opened_at
       FROM task_blockers b
       JOIN tasks t ON t.id = b.task_id AND t.deleted_at IS NULL
                   AND t.status NOT IN ('done', 'canceled')
       LEFT JOIN tasks p ON p.id = t.parent_task_id
       JOIN users u ON u.id = b.pic_user_id
      WHERE b.workspace_id IN (:workspaceIds) AND b.resolved_at IS NULL
        AND (b.task_id IN (:ownTaskIds) OR (b.pic_user_id = :actorId AND ${READABLE_TASK}))
      ORDER BY b.opened_at ASC`,
    {
      workspaceIds: [...context.workspaces.keys()],
      plannerIds: idList(plannerIds),
      ownTaskIds: idList(ownTaskIds),
      actorId: context.actorId,
    },
  );
}

export interface QuestionRow {
  id: string;
  task_id: string;
  parent_task_id: string | null;
  workspace_id: string;
  title: string;
  feature_name: string | null;
  body: string;
  author_id: string;
  author_name: string;
  created_at: Date;
  /** Who should answer: people mentioned, else the assignee, else the Planners. */
  addressed_to: 'reader' | 'planner' | 'other';
}

/**
 * Discussion messages marked as a question that nobody else has answered yet, on open work. A
 * reply by another person counts as the answer whatever its label. One message may hold several
 * questions, so messages are counted, not question marks.
 */
export async function openQuestions(
  context: SectionContext,
  plannerIds: string[],
): Promise<QuestionRow[]> {
  return select<QuestionRow>(
    `SELECT c.id, c.task_id, t.parent_task_id, c.workspace_id, t.title, p.title AS feature_name,
            c.body, c.author_id, ${NAME('u')} AS author_name, c.created_at,
            CASE
              WHEN m.mentioned THEN
                CASE WHEN m.reader THEN 'reader' WHEN m.planner THEN 'planner' ELSE 'other' END
              WHEN t.assignee_id IS NOT NULL AND t.assignee_id <> c.author_id THEN
                CASE WHEN t.assignee_id = :actorId THEN 'reader' ELSE 'other' END
              ELSE 'planner'
            END AS addressed_to
       FROM task_comments c
       JOIN tasks t ON t.id = c.task_id AND t.deleted_at IS NULL
                   AND t.status NOT IN ('done', 'canceled')
       LEFT JOIN tasks p ON p.id = t.parent_task_id
       JOIN users u ON u.id = c.author_id
       CROSS JOIN LATERAL (
         SELECT COUNT(*) > 0 AS mentioned,
                COALESCE(BOOL_OR(cm.user_id = :actorId), FALSE) AS reader,
                COALESCE(BOOL_OR(wm.role IN ('owner', 'admin', 'po')), FALSE) AS planner
           FROM task_comment_mentions cm
           LEFT JOIN workspace_members wm
             ON wm.workspace_id = c.workspace_id AND wm.user_id = cm.user_id
            AND wm.deleted_at IS NULL
          WHERE cm.comment_id = c.id AND cm.user_id <> c.author_id) m
      WHERE c.workspace_id IN (:workspaceIds) AND c.handoff_kind = 'question'
        AND c.deleted_at IS NULL AND ${READABLE_TASK}
        AND NOT EXISTS (
          SELECT 1 FROM task_comments r
           WHERE r.workspace_id = c.workspace_id AND r.task_id = c.task_id
             AND r.deleted_at IS NULL AND r.author_id <> c.author_id
             AND r.created_at > c.created_at
             AND r.parent_comment_id = COALESCE(c.parent_comment_id, c.id))
      ORDER BY c.created_at ASC`,
    {
      workspaceIds: [...context.workspaces.keys()],
      plannerIds: idList(plannerIds),
      actorId: context.actorId,
    },
  );
}

export interface BugRow {
  id: string;
  title: string;
  severity: BugSeverity;
  status: string;
  workspace_id: string;
  feature_task_id: string;
  feature_name: string | null;
  assignee_id: string | null;
  assignee_name: string | null;
  created_by: string;
  created_at: Date;
  last_resolved_at: Date | null;
}

const BUG_COLUMNS = `b.id, b.title, b.severity, b.status, b.workspace_id, b.feature_task_id,
  f.title AS feature_name, b.assignee_id, ${NAME('a')} AS assignee_name, b.created_by, b.created_at,
  (SELECT MAX(e.created_at) FROM bug_resolution_events e
    WHERE e.workspace_id = b.workspace_id AND e.bug_id = b.id) AS last_resolved_at`;

/** Bugs assigned to the reader (Developer) that are open or waiting for a retest. */
export function assignedBugs(actorId: string, workspaceIds: string[]): Promise<BugRow[]> {
  return select<BugRow>(
    `SELECT ${BUG_COLUMNS}
       FROM bugs b LEFT JOIN tasks f ON f.id = b.feature_task_id
       LEFT JOIN users a ON a.id = b.assignee_id
      WHERE b.workspace_id IN (:workspaceIds) AND b.assignee_id = :actorId
        AND b.status IN ('open', 'in_progress', 'reopened', 'resolved')`,
    { workspaceIds: idList(workspaceIds), actorId },
  );
}

/** Bugs the reader reported that a Developer still has to fix. */
export function reportedOpenBugs(actorId: string, workspaceIds: string[]): Promise<BugRow[]> {
  return select<BugRow>(
    `SELECT ${BUG_COLUMNS}
       FROM bugs b LEFT JOIN tasks f ON f.id = b.feature_task_id
       LEFT JOIN users a ON a.id = b.assignee_id
      WHERE b.workspace_id IN (:workspaceIds) AND b.created_by = :actorId
        AND b.status IN ('open', 'in_progress', 'reopened')`,
    { workspaceIds: idList(workspaceIds), actorId },
  );
}

type CompletedRow = {
  id: string;
  subject_type: 'feature' | 'subtask' | 'bug';
  subject_id: string;
  title: string;
  workspace_id: string;
  at: Date;
  total: string | number;
};

/** `at` and `workspace_id` of the event row, limited to the reader, the Workspaces and the period. */
const inPeriod = (at: string, workspace: string) =>
  `${workspace} IN (:workspaceIds) AND ${at} >= CAST(:from AS date) - INTERVAL '2 days'
   AND (${at} AT TIME ZONE w.timezone)::date BETWEEN CAST(:from AS date) AND CAST(:to AS date)`;

const TASK_SUBJECT = `CASE WHEN t.parent_task_id IS NULL THEN 'feature' ELSE 'subtask' END`;

const COMPLETED_SQL: Record<Exclude<ReportCompletedKey, 'subtasks' | 'features'>, string> = {
  // One row per Bug: the last fix the reader handed over in the period.
  bug_fixes: `SELECT DISTINCT ON (b.id) b.id::text AS id, 'bug' AS subject_type, b.id AS subject_id,
      b.title, b.workspace_id, e.created_at AS at
    FROM bug_resolution_events e JOIN bugs b ON b.id = e.bug_id
    JOIN workspaces w ON w.id = e.workspace_id
    WHERE e.resolved_by = :actorId AND ${inPeriod('e.created_at', 'e.workspace_id')}
    ORDER BY b.id, e.created_at DESC`,
  test_results: `SELECT r.id::text AS id,
      CASE WHEN tr.qa_subtask_id IS NULL THEN 'feature' ELSE 'subtask' END AS subject_type,
      COALESCE(tr.qa_subtask_id, tr.feature_task_id) AS subject_id,
      tc.title, r.workspace_id, r.executed_at AS at
    FROM test_results r JOIN test_runs tr ON tr.id = r.test_run_id
    JOIN test_cases tc ON tc.id = tr.test_case_id
    JOIN workspaces w ON w.id = r.workspace_id
    WHERE r.executor_id = :actorId AND COALESCE(tr.qa_subtask_id, tr.feature_task_id) IS NOT NULL
      AND ${inPeriod('r.executed_at', 'r.workspace_id')}`,
  // Decisions on Developer Subtasks: approved or sent back.
  reviews: `SELECT a.id::text AS id, 'subtask' AS subject_type, t.id AS subject_id, t.title,
      a.workspace_id, a.created_at AS at
    FROM task_activity a JOIN tasks t ON t.id = a.task_id AND t.deleted_at IS NULL
    JOIN workspaces w ON w.id = a.workspace_id
    WHERE a.actor_id = :actorId AND t.parent_task_id IS NOT NULL
      AND t.delivery_area IS DISTINCT FROM 'qa'
      AND a.metadata_json -> 'changes' -> 'status' ->> 'old' = 'in_review'
      AND a.metadata_json -> 'changes' -> 'status' ->> 'new' IN ('done', 'changes_requested')
      AND ${inPeriod('a.created_at', 'a.workspace_id')}`,
  retests: `SELECT ra.id::text AS id, 'bug' AS subject_type, b.id AS subject_id, b.title,
      ra.workspace_id, ra.created_at AS at
    FROM bug_retest_attempts ra JOIN bugs b ON b.id = ra.bug_id
    JOIN workspaces w ON w.id = ra.workspace_id
    WHERE ra.attempted_by = :actorId AND ${inPeriod('ra.created_at', 'ra.workspace_id')}`,
  sign_offs: `SELECT s.id::text AS id, 'feature' AS subject_type, t.id AS subject_id, t.title,
      s.workspace_id, s.signed_at AS at
    FROM qa_sign_offs s JOIN tasks t ON t.id = s.feature_task_id AND t.deleted_at IS NULL
    JOIN workspaces w ON w.id = s.workspace_id
    WHERE s.signed_by = :actorId
      AND NOT EXISTS (SELECT 1 FROM qa_sign_off_cancellations x WHERE x.qa_sign_off_id = s.id)
      AND ${inPeriod('s.signed_at', 's.workspace_id')}`,
  release_decisions: `SELECT d.id::text AS id, 'feature' AS subject_type, t.id AS subject_id,
      t.title, d.workspace_id, d.decided_at AS at
    FROM release_decisions d JOIN tasks t ON t.id = d.feature_task_id AND t.deleted_at IS NULL
    JOIN workspaces w ON w.id = d.workspace_id
    WHERE d.decided_by = :actorId
      AND NOT EXISTS (SELECT 1 FROM release_decision_cancellations x
                       WHERE x.release_decision_id = d.id)
      AND ${inPeriod('d.decided_at', 'd.workspace_id')}`,
  // Questions by other people that the reader replied to first.
  answers: `SELECT q.id::text AS id, ${TASK_SUBJECT} AS subject_type, t.id AS subject_id, t.title,
      q.workspace_id, r.created_at AS at
    FROM task_comments q JOIN tasks t ON t.id = q.task_id AND t.deleted_at IS NULL
    JOIN workspaces w ON w.id = q.workspace_id
    JOIN LATERAL (
      SELECT c.author_id, c.created_at FROM task_comments c
       WHERE c.workspace_id = q.workspace_id AND c.task_id = q.task_id AND c.deleted_at IS NULL
         AND c.author_id <> q.author_id AND c.created_at > q.created_at
         AND c.parent_comment_id = COALESCE(q.parent_comment_id, q.id)
       ORDER BY c.created_at ASC LIMIT 1) r ON TRUE
    WHERE q.handoff_kind = 'question' AND q.deleted_at IS NULL AND r.author_id = :actorId
      AND ${inPeriod('r.created_at', 'q.workspace_id')}`,
};

export async function completedByReader(
  context: SectionContext,
  key: keyof typeof COMPLETED_SQL,
  workspaceIds: string[],
): Promise<ReportCompleted> {
  const rows = workspaceIds.length
    ? await select<CompletedRow>(
        `SELECT x.*, COUNT(*) OVER () AS total FROM (${COMPLETED_SQL[key]}) x
          ORDER BY x.at DESC, x.id LIMIT :limit`,
        {
          actorId: context.actorId,
          workspaceIds,
          from: context.period.from,
          to: context.period.to,
          limit: REPORT_COMPLETED_LIMIT,
        },
      )
    : [];
  return {
    key,
    count: rows.length ? Number(rows[0].total) : 0,
    items: rows.map((row) => {
      const workspace = context.workspaces.get(row.workspace_id)!;
      return {
        id: row.id,
        subjectType: row.subject_type,
        subjectId: row.subject_id,
        title: row.title,
        workspaceId: row.workspace_id,
        workspaceName: workspace.name,
        date: localDate(workspace, row.at),
      };
    }),
  };
}

/** Finished tasks already in the report, newest first. */
export function completedTasks(
  context: SectionContext,
  key: 'subtasks' | 'features',
  tasks: SectionContext['tasks'],
): ReportCompleted {
  const done = tasks
    .filter((task) => task.item.status === 'done' && task.inPeriod)
    .map(({ item }) => ({
      id: item.taskId,
      subjectType: item.kind,
      subjectId: item.taskId,
      title: item.title,
      workspaceId: item.workspaceId,
      workspaceName: item.workspaceName,
      date: item.completedDate ?? item.dueDate ?? context.period.to,
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'id'));
  return { key, count: done.length, items: done.slice(0, REPORT_COMPLETED_LIMIT) };
}
