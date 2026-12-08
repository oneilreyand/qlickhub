import { QueryTypes } from 'sequelize';
import {
  LEADER_TIMEFRAME_DAYS,
  type LeaderMetricsTimeframe,
  type LeaderQualityBoard,
  type LeaderQualityFeatureRow,
} from '@qlick/contracts';
import { sequelize } from '../../db/sequelize.js';
import { weekStartOf } from './flowMetrics.js';
import { getLeaderPipelineSummary } from './leaderPipeline.js';

/**
 * LEADER-PIPELINE-HUB P10 (AC-10.1, AC-10.2): quality for the "Alur & Kualitas" tab, using the same
 * window as the flow metrics (P6). Everything is counted per team or per Feature, never per person.
 *
 * - Bugs: reported (`bugs.created_at`) inside the window, in the led Workspaces.
 * - Defect escape: production bugs / all bugs.
 * - Reopen: bugs reopened after a fix (status `reopened` or a `reopened` retest) / bugs fixed at
 *   least once (resolved_at set, status resolved/verified/reopened, or any retest).
 * - First pass ("Lulus sekali uji"): Subtasks done in the window that never moved to
 *   `changes_requested`, out of done Subtasks with recorded status history. Subtasks without history
 *   are reported in `withoutHistory`, never guessed (DATA-005).
 */
const DAY_MS = 86_400_000;
const MAX_WEEKS = 13;

interface BugRow {
  id: string;
  feature_task_id: string;
  environment: string;
  status: string;
  resolved_at: Date | null;
  created_day: string;
  reopened: boolean;
  retested: boolean;
}
interface DoneSubtaskRow {
  id: string;
  has_history: boolean;
  revised: boolean;
}
interface FeatureRow {
  id: string;
  title: string;
  status: string;
  workspace_id: string;
  workspace_name: string;
  released_at: Date | null;
}

const rate = (count: number, of: number) => ({
  count,
  of,
  percent: of > 0 ? Math.round((count / of) * 1000) / 10 : null,
});

/** Calendar day in WIB (UTC+7, no daylight saving), the default Workspace timezone. */
const jakartaDay = (date: Date) =>
  new Date(date.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);

const addDays = (day: string, days: number) =>
  new Date(new Date(`${day}T00:00:00Z`).getTime() + days * DAY_MS).toISOString().slice(0, 10);

/** Every week (Monday) from `firstDay` to `lastDay`, keeping at most the last `MAX_WEEKS`. */
export function weekRange(firstDay: string, lastDay: string): string[] {
  const weeks: string[] = [];
  for (let week = weekStartOf(firstDay); week <= lastDay; week = addDays(week, 7)) {
    weeks.push(week);
  }
  return weeks.slice(-MAX_WEEKS);
}

/** Row status: an active approved release wins over the task status, except a canceled Feature. */
export function qualityFeatureStatus(
  taskStatus: string,
  releasedAt: string | null,
): LeaderQualityFeatureRow['status'] {
  if (taskStatus === 'canceled') return 'canceled';
  if (releasedAt) return 'released';
  return taskStatus === 'done' ? 'done' : 'active';
}

export async function getLeaderQualityBoard(
  actorId: string,
  workspaceIds: string[],
  timeframe: LeaderMetricsTimeframe,
  now: Date = new Date(),
): Promise<LeaderQualityBoard> {
  const windowDays = LEADER_TIMEFRAME_DAYS[timeframe];
  const from = windowDays === null ? null : new Date(now.getTime() - windowDays * DAY_MS);
  const base: LeaderQualityBoard = {
    timeframe,
    from: from ? from.toISOString() : null,
    to: now.toISOString(),
    stagingBugs: 0,
    productionBugs: 0,
    defectEscape: rate(0, 0),
    reopen: rate(0, 0),
    firstPass: { ...rate(0, 0), withoutHistory: 0 },
    bugsByWeek: [],
    features: [],
  };
  if (workspaceIds.length === 0) return base;

  const window = { workspaceIds, to: now, from: from ? from.toISOString() : null };
  const [bugs, doneSubtasks] = await Promise.all([
    sequelize.query<BugRow>(
      `SELECT b.id, b.feature_task_id, b.environment, b.status, b.resolved_at,
              (b.created_at AT TIME ZONE COALESCE(w.timezone, 'Asia/Jakarta'))::date::text AS created_day,
              EXISTS (SELECT 1 FROM bug_retest_attempts r
                       WHERE r.bug_id = b.id AND r.outcome = 'reopened') AS reopened,
              EXISTS (SELECT 1 FROM bug_retest_attempts r WHERE r.bug_id = b.id) AS retested
         FROM bugs b
         JOIN workspaces w ON w.id = b.workspace_id
        WHERE b.workspace_id IN (:workspaceIds)
          AND b.status <> 'rejected'
          AND b.created_at <= :to
          AND (CAST(:from AS timestamptz) IS NULL OR b.created_at >= CAST(:from AS timestamptz))`,
      { type: QueryTypes.SELECT, replacements: window },
    ),
    sequelize.query<DoneSubtaskRow>(
      `SELECT t.id,
              EXISTS (SELECT 1 FROM task_activity a
                       WHERE a.task_id = t.id AND a.metadata_json -> 'changes' ? 'status') AS has_history,
              EXISTS (SELECT 1 FROM task_activity a
                       WHERE a.task_id = t.id
                         AND a.metadata_json -> 'changes' -> 'status' ->> 'new' = 'changes_requested') AS revised
         FROM tasks t
        WHERE t.workspace_id IN (:workspaceIds)
          AND t.parent_task_id IS NOT NULL
          AND t.deleted_at IS NULL
          AND t.status = 'done'
          AND t.completed_at IS NOT NULL
          AND t.completed_at <= :to
          AND (CAST(:from AS timestamptz) IS NULL OR t.completed_at >= CAST(:from AS timestamptz))`,
      { type: QueryTypes.SELECT, replacements: window },
    ),
  ]);

  // First pass: only Subtasks whose status changes were recorded can be judged.
  const withHistory = doneSubtasks.filter((row) => row.has_history);
  const firstPass = {
    ...rate(withHistory.filter((row) => !row.revised).length, withHistory.length),
    withoutHistory: doneSubtasks.length - withHistory.length,
  };

  const isReopened = (bug: BugRow) => bug.status === 'reopened' || bug.reopened;
  const wasFixed = (bug: BugRow) =>
    bug.resolved_at !== null ||
    bug.retested ||
    ['resolved', 'verified', 'reopened'].includes(bug.status);
  const production = bugs.filter((bug) => bug.environment === 'production').length;
  const fixed = bugs.filter(wasFixed);

  const board: LeaderQualityBoard = {
    ...base,
    stagingBugs: bugs.length - production,
    productionBugs: production,
    defectEscape: rate(production, bugs.length),
    reopen: rate(fixed.filter(isReopened).length, fixed.length),
    firstPass,
  };

  // Bugs per week: every week of the window (the first bug's week for "all"), zeros included.
  const lastDay = jakartaDay(now);
  const firstDay = from
    ? jakartaDay(from)
    : bugs.reduce<string | null>(
        (min, bug) => (min === null || bug.created_day < min ? bug.created_day : min),
        null,
      );
  if (firstDay) {
    const weeks = new Map(
      weekRange(firstDay, lastDay).map((week) => [week, { staging: 0, production: 0 }]),
    );
    for (const bug of bugs) {
      const bucket = weeks.get(weekStartOf(bug.created_day));
      if (!bucket) continue;
      if (bug.environment === 'production') bucket.production += 1;
      else bucket.staging += 1;
    }
    board.bugsByWeek = [...weeks.entries()].map(([weekStart, counts]) => ({
      weekStart,
      ...counts,
    }));
  }

  // Per Feature (AC-10.2): only Features with bugs in the window.
  const featureIds = [...new Set(bugs.map((bug) => bug.feature_task_id))];
  if (featureIds.length === 0) return board;
  const [features, pipeline] = await Promise.all([
    sequelize.query<FeatureRow>(
      `SELECT t.id, t.title, t.status, t.workspace_id, w.name AS workspace_name,
              (SELECT MAX(d.decided_at) FROM release_decisions d
                WHERE d.feature_task_id = t.id AND d.decision = 'approved'
                  AND NOT EXISTS (SELECT 1 FROM release_decision_cancellations c
                                   WHERE c.release_decision_id = d.id)) AS released_at
         FROM tasks t
         JOIN workspaces w ON w.id = t.workspace_id
        WHERE t.id IN (:featureIds) AND t.deleted_at IS NULL`,
      { type: QueryTypes.SELECT, replacements: { featureIds } },
    ),
    getLeaderPipelineSummary(actorId, workspaceIds, now),
  ]);
  const stageOf = new Map(
    pipeline.features.map((feature) => [feature.featureId, feature.currentStage]),
  );

  const rows: LeaderQualityFeatureRow[] = features.map((feature) => {
    const own = bugs.filter((bug) => bug.feature_task_id === feature.id);
    const staging = own.filter((bug) => bug.environment !== 'production').length;
    const releasedAt = feature.released_at ? new Date(feature.released_at).toISOString() : null;
    const status = qualityFeatureStatus(feature.status, releasedAt);
    return {
      featureId: feature.id,
      title: feature.title,
      workspaceId: feature.workspace_id,
      workspaceName: feature.workspace_name,
      stagingBugs: staging,
      productionBugs: own.length - staging,
      reopenedBugs: own.filter((bug) => wasFixed(bug) && isReopened(bug)).length,
      status,
      currentStage: status === 'active' ? (stageOf.get(feature.id) ?? null) : null,
      releasedAt,
    };
  });
  board.features = rows.sort(
    (a, b) =>
      b.productionBugs - a.productionBugs ||
      b.stagingBugs + b.productionBugs - (a.stagingBugs + a.productionBugs) ||
      a.title.localeCompare(b.title),
  );
  return board;
}
