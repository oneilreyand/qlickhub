import type { BugSeverity, LeaderQueueItem } from '@qlick/contracts';
import { lastMovesTo, idList } from '../myWork/roleSections/sources.js';
import { select } from '../myWork/roleSections/context.js';
import { workingDaysAfter } from '../myWork/workReportRules.js';
import { todayInTimeZone } from '../workspaces/internal/workingDays.js';
import type { TeamPerson } from './teamLoad.js';

/**
 * ROLE-WORKLOAD WL-2 (ADR-056 butir 6): work that arrives by itself and has no points. Each kind
 * follows the scope of the person's own screens, so the numbers are the same there (AC-2.2):
 *
 * - bug, retest: Tugas Saya (`developerBuckets`, `listBugs({ queue: 'retest' })`);
 * - returned Subtask: Tugas Saya and Laporan Saya "Perlu kamu kerjakan";
 * - review: Laporan Saya "Perlu kamu kerjakan" (Tugas Saya shows the QA Subtask instead).
 *
 * One query per kind for the whole team. Titles are only passed on for the leader's Workspaces by
 * the caller (AUTH-011).
 */

/** Per person, longest wait first; every active Workspace of theirs. */
export type PersonQueues = ReadonlyMap<string, LeaderQueueItem[]>;

interface QueueRow {
  user_id: string;
  id: string;
  title: string;
  feature_id: string | null;
  feature_title: string | null;
  workspace_id: string;
  severity: BugSeverity | null;
  since: Date | null;
  shared_by: string | number;
}

/** Only for active members of a Workspace that is not archived. */
const MEMBER = (workspace: string, user: string, role = '') => `
  JOIN workspaces w ON w.id = ${workspace} AND w.archived_at IS NULL
  JOIN workspace_members m ON m.workspace_id = w.id AND m.user_id = ${user}
   AND m.deleted_at IS NULL AND (m.expires_at IS NULL OR m.expires_at > now()) ${role}`;

const BUGS = `
  SELECT b.assignee_id AS user_id, b.id, b.title, b.feature_task_id AS feature_id,
         f.title AS feature_title, b.workspace_id, b.severity, b.created_at AS since, 1 AS shared_by
    FROM bugs b ${MEMBER('b.workspace_id', 'b.assignee_id', "AND m.role = 'dev'")}
    LEFT JOIN tasks f ON f.id = b.feature_task_id
   WHERE b.workspace_id IN (:workspaceIds) AND b.assignee_id IN (:userIds)
     AND b.status IN ('open', 'in_progress', 'reopened')`;

const RETURNED = `
  SELECT t.assignee_id AS user_id, t.id, t.title, f.id AS feature_id, f.title AS feature_title,
         t.workspace_id, NULL AS severity, NULL AS since, 1 AS shared_by
    FROM tasks t ${MEMBER('t.workspace_id', 't.assignee_id')}
    JOIN tasks f ON f.id = t.parent_task_id AND f.deleted_at IS NULL
   WHERE t.workspace_id IN (:workspaceIds) AND t.assignee_id IN (:userIds) AND t.deleted_at IS NULL
     AND t.status = 'changes_requested' AND t.delivery_area IS DISTINCT FROM 'qa'`;

const REVIEWS = `
  SELECT qa.user_id, t.id, t.title, f.id AS feature_id, f.title AS feature_title, t.workspace_id,
         NULL AS severity, NULL AS since, qa.shared_by
    FROM tasks t
    JOIN tasks f ON f.id = t.parent_task_id AND f.deleted_at IS NULL
                AND f.status NOT IN ('done', 'canceled')
    JOIN LATERAL (
      SELECT q.assignee_id AS user_id, COUNT(*) OVER () AS shared_by
        FROM tasks q ${MEMBER('q.workspace_id', 'q.assignee_id')}
       WHERE q.workspace_id = t.workspace_id AND q.parent_task_id = f.id
         AND q.delivery_area = 'qa' AND q.deleted_at IS NULL AND q.status <> 'canceled'
       GROUP BY q.assignee_id) qa ON qa.user_id IN (:userIds)
   WHERE t.workspace_id IN (:workspaceIds) AND t.deleted_at IS NULL AND t.status = 'in_review'
     AND t.delivery_area IS DISTINCT FROM 'qa'`;

const RETESTS = `
  SELECT qa.assignee_id AS user_id, b.id, b.title, b.feature_task_id AS feature_id,
         f.title AS feature_title, b.workspace_id, b.severity, b.resolved_at AS since,
         1 AS shared_by
    FROM bugs b
    JOIN test_results r ON r.id = b.test_result_id
    JOIN test_runs tr ON tr.id = r.test_run_id
    JOIN tasks qa ON qa.id = tr.qa_subtask_id AND qa.workspace_id = b.workspace_id
                 AND qa.delivery_area = 'qa' AND qa.deleted_at IS NULL
    ${MEMBER('b.workspace_id', 'qa.assignee_id', "AND m.role = 'qa'")}
    JOIN LATERAL (
      SELECT e.id FROM bug_resolution_events e
       WHERE e.workspace_id = b.workspace_id AND e.bug_id = b.id
       ORDER BY e.sequence DESC LIMIT 1) latest ON TRUE
    LEFT JOIN tasks f ON f.id = b.feature_task_id
   WHERE b.workspace_id IN (:workspaceIds) AND qa.assignee_id IN (:userIds) AND b.status = 'resolved'
     AND NOT EXISTS (SELECT 1 FROM bug_retest_attempts a
                      WHERE a.workspace_id = b.workspace_id AND a.resolution_event_id = latest.id)`;

/** A review decision of a Developer Subtask: approved or sent back. */
const DECISION = (alias: string) => `
  ${alias}.metadata_json -> 'changes' -> 'status' ->> 'old' = 'in_review'
  AND ${alias}.metadata_json -> 'changes' -> 'status' ->> 'new' IN ('done', 'changes_requested')`;

const REPEAT_CHECKS = `
  SELECT x.user_id, COUNT(*) AS count
    FROM (
      SELECT ra.attempted_by AS user_id, ra.workspace_id, ra.created_at
        FROM bug_retest_attempts ra
       WHERE ra.workspace_id IN (:workspaceIds) AND ra.attempted_by IN (:userIds)
         AND ra.created_at >= CAST(:from AS date) - INTERVAL '2 days'
      UNION ALL
      SELECT a.actor_id, a.workspace_id, a.created_at
        FROM task_activity a
        JOIN tasks t ON t.id = a.task_id AND t.deleted_at IS NULL AND t.parent_task_id IS NOT NULL
                    AND t.delivery_area IS DISTINCT FROM 'qa'
       WHERE a.workspace_id IN (:workspaceIds) AND a.actor_id IN (:userIds) AND ${DECISION('a')}
         AND a.created_at >= CAST(:from AS date) - INTERVAL '2 days'
         AND EXISTS (SELECT 1 FROM task_activity earlier
                      WHERE earlier.workspace_id = a.workspace_id AND earlier.task_id = a.task_id
                        AND earlier.created_at < a.created_at AND ${DECISION('earlier')})) x
    ${MEMBER('x.workspace_id', 'x.user_id')}
   WHERE (x.created_at AT TIME ZONE w.timezone)::date
         BETWEEN CAST(:from AS date) AND CAST(:to AS date)
   GROUP BY x.user_id`;

const scopeOf = (people: readonly TeamPerson[]) => ({
  userIds: people.map((person) => person.userId),
  workspaceIds: idList([
    ...new Set(people.flatMap((person) => person.memberships.map((row) => row.workspaceId))),
  ]),
});

/** "Uji ulang": retests, and second or later reviews of a Subtask, each person did in the week. */
export async function loadRepeatChecks(
  people: readonly TeamPerson[],
  week: { from: string; to: string },
): Promise<Map<string, number>> {
  if (!people.length) return new Map();
  const rows = await select<{ user_id: string; count: string }>(REPEAT_CHECKS, {
    ...scopeOf(people),
    from: week.from,
    to: week.to,
  });
  return new Map(rows.map((row) => [row.user_id, Number(row.count)]));
}

export async function loadPersonQueues(
  people: readonly TeamPerson[],
  now: Date,
): Promise<PersonQueues> {
  const result = new Map<string, LeaderQueueItem[]>(people.map((person) => [person.userId, []]));
  if (!people.length) return result;
  const scope = scopeOf(people);
  const [bugs, returned, reviews, retests] = await Promise.all(
    [BUGS, RETURNED, REVIEWS, RETESTS].map((sql) => select<QueueRow>(sql, scope)),
  );
  const movesTo = (status: 'in_review' | 'changes_requested', rows: QueueRow[]) =>
    lastMovesTo(status, idList([...new Set(rows.map((row) => row.workspace_id))]), [
      ...new Set(rows.map((row) => row.id)),
    ]);
  const [submittedAt, returnedAt] = await Promise.all([
    movesTo('in_review', reviews),
    movesTo('changes_requested', returned),
  ]);

  const membershipOf = new Map(
    people.flatMap((person) =>
      person.memberships.map((row) => [`${person.userId}:${row.workspaceId}`, row] as const),
    ),
  );
  const add = (
    kind: LeaderQueueItem['kind'],
    rows: QueueRow[],
    sinceOf: (row: QueueRow) => Date | null | undefined,
  ) => {
    for (const row of rows) {
      const membership = membershipOf.get(`${row.user_id}:${row.workspace_id}`);
      if (!membership) continue;
      const at = sinceOf(row);
      const since = at ? todayInTimeZone(membership.timeZone, new Date(at)) : null;
      result.get(row.user_id)!.push({
        kind,
        id: row.id,
        title: row.title,
        featureId: row.feature_id,
        featureTitle: row.feature_title,
        workspaceId: row.workspace_id,
        workspaceName: membership.workspaceName,
        severity: row.severity,
        since,
        waitingWorkingDays: since
          ? workingDaysAfter(since, todayInTimeZone(membership.timeZone, now), membership.calendar)
          : null,
        sharedBy: Number(row.shared_by),
      });
    }
  };
  add('bug', bugs, (row) => row.since);
  add('returned', returned, (row) => returnedAt.get(row.id));
  add('review', reviews, (row) => submittedAt.get(row.id));
  add('retest', retests, (row) => row.since);
  for (const items of result.values()) {
    items.sort(
      (a, b) =>
        (b.waitingWorkingDays ?? -1) - (a.waitingWorkingDays ?? -1) ||
        a.title.localeCompare(b.title, 'id'),
    );
  }
  return result;
}
