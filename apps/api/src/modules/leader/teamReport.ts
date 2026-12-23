import { Op, QueryTypes } from 'sequelize';
import type {
  LeaderTeamReport,
  LeaderTeamReportBlocker,
  LeaderTeamReportPeriod,
  TaskBlockerCategory,
  BugEnvironment,
  BugSeverity,
} from '@qlick/contracts';
import { sequelize } from '../../db/sequelize.js';
import { WorkspaceModel } from '../../db/models/index.js';
import { addDays } from '../myWork/workReportRules.js';
import { isoWeekday, todayInTimeZone } from '../workspaces/internal/workingDays.js';
import { countOnTime, loadOnTime, type OnTimeResult } from './onTime.js';
import { loadWaitingReview } from './waitingReview.js';
import { getLeaderPipelineSummary } from './leaderPipeline.js';
import { getLeaderTeamLoad } from './teamLoad.js';
import { iso, isoDate } from '../../utils/dateUtils.js';

/**
 * LEADER-PIPELINE-HUB P11 (AC-11.1, AC-11.2): facts for the "Laporan tim" tab. Everything is
 * counted per team, per Feature or per blocker; the only names are blocker PICs and people on
 * leave, which the Ikhtisar and Beban kerja tabs already show to the same leader.
 *
 * The period is a calendar week (Mon–Sun) or month in the time zone of the first led Workspace
 * (alphabetical), the rule the workload tab uses for "this week". States "at the period end" use
 * the end of the last day of a past period, or now for the current one.
 */
const DAY_MS = 86_400_000;
const OVER_THREE_DAYS_MS = 72 * 3_600_000;

export interface ReportPeriod {
  from: string;
  to: string;
  isCurrent: boolean;
  previousDate: string;
  nextDate: string | null;
}

/** Week (Mon–Sun) or calendar month containing `anchor`; a period after `today` is refused. */
export function reportPeriod(
  type: LeaderTeamReportPeriod,
  anchor: string,
  today: string,
): ReportPeriod {
  let from: string;
  let to: string;
  if (type === 'weekly') {
    from = addDays(anchor, 1 - isoWeekday(anchor));
    to = addDays(from, 6);
  } else {
    from = `${anchor.slice(0, 7)}-01`;
    const [year, month] = [Number(anchor.slice(0, 4)), Number(anchor.slice(5, 7))];
    to = isoDate(Date.UTC(year, month, 0));
  }
  if (from > today) {
    throw new Error('BAD_REQUEST: Periode laporan belum berjalan.');
  }
  const isCurrent = to >= today;
  return {
    from,
    to,
    isCurrent,
    previousDate: addDays(from, -1),
    nextDate: isCurrent ? null : addDays(to, 1),
  };
}

/** The Monday–Sunday week right after the period (for a month: the week holding its next day). */
export function weekAfter(to: string): { from: string; to: string } {
  const next = addDays(to, 1);
  const from = addDays(next, 1 - isoWeekday(next));
  return { from, to: addDays(from, 6) };
}

const subtasksDone = (
  count: number,
  { percent, ...onTime }: OnTimeResult,
): LeaderTeamReport['subtasksDone'] => ({ count, ...onTime, onTimePercent: percent });

interface ReleasedRow {
  feature_id: string;
  title: string;
  workspace_name: string;
  released_at: Date;
  production_bugs: string | number;
}
interface DoneRow {
  id: string;
}
interface BlockerRow {
  id: string;
  task_title: string;
  feature_id: string;
  feature_title: string;
  workspace_name: string;
  category: TaskBlockerCategory;
  description: string;
  pic_name: string;
  opened_at: Date;
}
interface ResolvedRow {
  opened_at: Date;
  resolved_at: Date;
}
interface BugRow {
  id: string;
  title: string;
  severity: BugSeverity;
  environment: BugEnvironment;
  feature_id: string;
  feature_title: string;
  created_at: Date;
}

export async function getLeaderTeamReport(
  actorId: string,
  ledWorkspaceIds: string[],
  type: LeaderTeamReportPeriod,
  anchor: string | undefined,
  now: Date = new Date(),
): Promise<LeaderTeamReport> {
  const workspaces = ledWorkspaceIds.length
    ? await WorkspaceModel.findAll({
        where: { id: { [Op.in]: ledWorkspaceIds }, archivedAt: null },
        attributes: ['id', 'name', 'timezone'],
        order: [['name', 'ASC']],
      })
    : [];
  const workspaceIds = workspaces.map((workspace) => workspace.id);
  const timeZone = workspaces[0]?.timezone ?? 'Asia/Jakarta';
  const today = todayInTimeZone(timeZone, now);
  const period = reportPeriod(type, anchor ?? today, today);
  const next = weekAfter(period.to);

  const report: LeaderTeamReport = {
    generatedAt: now.toISOString(),
    timeZone,
    period: { type, ...period },
    workspaces: workspaces.map((workspace) => ({ id: workspace.id, name: workspace.name })),
    released: [],
    subtasksDone: subtasksDone(0, countOnTime([])),
    waitingReview: { count: 0, oldestWorkingDays: null, features: [] },
    blockedFeatures: [],
    blockersResolved: { count: 0, averageDays: null },
    atRiskFeatures: [],
    openCriticalHighBugs: [],
    nextWeek: { from: next.from, to: next.to, areas: [], onLeave: [] },
  };
  if (workspaceIds.length === 0) return report;

  // End of the period as an instant: now, or the start of the day after the last day.
  const end = period.isCurrent
    ? now
    : new Date(
        (
          await sequelize.query<{ at: Date }>(
            `SELECT (CAST(:day AS timestamp) AT TIME ZONE :timeZone) AS at`,
            {
              type: QueryTypes.SELECT,
              replacements: { day: addDays(period.to, 1), timeZone },
            },
          )
        )[0]!.at,
      );
  const params = { workspaceIds, timeZone, from: period.from, to: period.to, end };
  const localDay = (column: string) => `(${column} AT TIME ZONE :timeZone)::date`;

  const [released, done, waitingReview, blockers, resolved, bugs, load, pipeline] =
    await Promise.all([
      sequelize.query<ReleasedRow>(
        `SELECT DISTINCT ON (t.id)
              t.id AS feature_id, t.title, w.name AS workspace_name, d.decided_at AS released_at,
              (SELECT COUNT(*) FROM bugs b
                WHERE b.feature_task_id = t.id AND b.environment = 'production'
                  AND b.status <> 'rejected'
                  AND b.created_at >= d.decided_at AND b.created_at <= :end) AS production_bugs
         FROM release_decisions d
         JOIN tasks t ON t.id = d.feature_task_id AND t.deleted_at IS NULL
         JOIN workspaces w ON w.id = t.workspace_id
        WHERE t.workspace_id IN (:workspaceIds)
          AND d.decision = 'approved'
          AND NOT EXISTS (SELECT 1 FROM release_decision_cancellations c
                           WHERE c.release_decision_id = d.id)
          AND ${localDay('d.decided_at')} BETWEEN CAST(:from AS date) AND CAST(:to AS date)
          AND d.decided_at <= :end
        ORDER BY t.id, d.decided_at DESC`,
        { type: QueryTypes.SELECT, replacements: params },
      ),
      sequelize.query<DoneRow>(
        `SELECT t.id
         FROM tasks t
        WHERE t.workspace_id IN (:workspaceIds)
          AND t.parent_task_id IS NOT NULL
          AND t.deleted_at IS NULL
          AND t.status = 'done'
          AND t.completed_at IS NOT NULL
          AND t.completed_at <= :end
          AND ${localDay('t.completed_at')} BETWEEN CAST(:from AS date) AND CAST(:to AS date)`,
        { type: QueryTypes.SELECT, replacements: params },
      ),
      loadWaitingReview(workspaceIds, period.isCurrent ? now : end, period.isCurrent),
      sequelize.query<BlockerRow>(
        `SELECT b.id, t.title AS task_title, f.id AS feature_id, f.title AS feature_title,
              w.name AS workspace_name, b.category, b.description, u.name AS pic_name, b.opened_at
         FROM task_blockers b
         JOIN tasks t ON t.id = b.task_id AND t.deleted_at IS NULL
         JOIN tasks f ON f.id = COALESCE(t.parent_task_id, t.id) AND f.deleted_at IS NULL
         JOIN workspaces w ON w.id = b.workspace_id
         JOIN users u ON u.id = b.pic_user_id
        WHERE b.workspace_id IN (:workspaceIds)
          AND b.opened_at <= :end
          AND (b.resolved_at IS NULL OR b.resolved_at > :end)
        ORDER BY b.opened_at ASC`,
        { type: QueryTypes.SELECT, replacements: params },
      ),
      sequelize.query<ResolvedRow>(
        `SELECT b.opened_at, b.resolved_at
         FROM task_blockers b
        WHERE b.workspace_id IN (:workspaceIds)
          AND b.resolved_at IS NOT NULL
          AND b.resolved_at <= :end
          AND ${localDay('b.resolved_at')} BETWEEN CAST(:from AS date) AND CAST(:to AS date)`,
        { type: QueryTypes.SELECT, replacements: params },
      ),
      sequelize.query<BugRow>(
        `SELECT b.id, b.title, b.severity, b.environment, f.id AS feature_id,
              f.title AS feature_title, b.created_at
         FROM bugs b
         JOIN tasks f ON f.id = b.feature_task_id AND f.deleted_at IS NULL
        WHERE b.workspace_id IN (:workspaceIds)
          AND b.severity IN ('critical', 'high')
          AND b.created_at <= :end
          AND (b.status IN ('open', 'in_progress', 'reopened') OR b.resolved_at > :end)
        ORDER BY CASE b.severity WHEN 'critical' THEN 0 ELSE 1 END, b.created_at ASC`,
        { type: QueryTypes.SELECT, replacements: params },
      ),
      getLeaderTeamLoad(workspaceIds, timeZone, now, next),
      period.isCurrent
        ? getLeaderPipelineSummary(actorId, workspaceIds, now)
        : Promise.resolve(null),
    ]);

  report.released = released
    .map((row) => ({
      featureId: row.feature_id,
      title: row.title,
      workspaceName: row.workspace_name,
      releasedAt: iso(row.released_at),
      productionBugsSinceRelease: Number(row.production_bugs),
    }))
    .sort((a, b) => a.releasedAt.localeCompare(b.releasedAt));

  report.subtasksDone = subtasksDone(done.length, await loadOnTime(done.map((row) => row.id)));
  report.waitingReview = waitingReview;

  const stageOf = new Map(
    (pipeline?.features ?? []).map((feature) => [feature.featureId, feature.currentStage]),
  );
  const perFeature = new Map<string, LeaderTeamReport['blockedFeatures'][number]>();
  for (const row of blockers) {
    const age = end.getTime() - new Date(row.opened_at).getTime();
    const item: LeaderTeamReportBlocker = {
      id: row.id,
      taskTitle: row.task_title,
      category: row.category,
      description: row.description,
      picName: row.pic_name,
      ageDays: Math.max(0, Math.floor(age / DAY_MS)),
      overThreeDays: age > OVER_THREE_DAYS_MS,
    };
    const feature = perFeature.get(row.feature_id) ?? {
      featureId: row.feature_id,
      title: row.feature_title,
      workspaceName: row.workspace_name,
      currentStage: stageOf.get(row.feature_id) ?? null,
      blockers: [],
    };
    feature.blockers.push(item);
    perFeature.set(row.feature_id, feature);
  }
  report.blockedFeatures = [...perFeature.values()].sort(
    (a, b) =>
      b.blockers.length - a.blockers.length ||
      (b.blockers[0]?.ageDays ?? 0) - (a.blockers[0]?.ageDays ?? 0) ||
      a.title.localeCompare(b.title),
  );

  const resolutionDays = resolved.map(
    (row) => (new Date(row.resolved_at).getTime() - new Date(row.opened_at).getTime()) / DAY_MS,
  );
  report.blockersResolved = {
    count: resolutionDays.length,
    averageDays: resolutionDays.length
      ? Math.round(
          (resolutionDays.reduce((sum, days) => sum + days, 0) / resolutionDays.length) * 10,
        ) / 10
      : null,
  };

  report.atRiskFeatures = (pipeline?.features ?? [])
    .filter((feature) => feature.health !== 'on_track' && !perFeature.has(feature.featureId))
    .map((feature) => ({
      featureId: feature.featureId,
      title: feature.featureName,
      workspaceName: feature.workspaceName,
      health: feature.health,
      currentStage: feature.currentStage,
      reason: feature.reasons[0]?.message ?? null,
    }));

  report.openCriticalHighBugs = bugs.map((row) => ({
    id: row.id,
    title: row.title,
    severity: row.severity,
    environment: row.environment,
    featureId: row.feature_id,
    featureTitle: row.feature_title,
    ageDays: Math.max(0, Math.floor((end.getTime() - new Date(row.created_at).getTime()) / DAY_MS)),
  }));

  const memberById = new Map(load.load.members.map((member) => [member.userId, member]));
  report.nextWeek = {
    from: next.from,
    to: next.to,
    areas: load.load.areas,
    onLeave: [...load.onLeaveUserIds]
      .map((userId) => memberById.get(userId))
      .filter((member): member is NonNullable<typeof member> => Boolean(member))
      .map((member) => ({ name: member.name, area: member.area }))
      .sort((a, b) => a.name.localeCompare(b.name, 'id')),
  };
  return report;
}
