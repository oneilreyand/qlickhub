import type { LeaderTeamReport } from '@qlick/contracts';
import { Op, QueryTypes } from 'sequelize';
import { sequelize } from '../../db/sequelize.js';
import { WorkspaceHolidayModel } from '../../db/models/index.js';
import { workingDaysAfter } from '../myWork/workReportRules.js';
import { todayInTimeZone } from '../workspaces/internal/workingDays.js';

interface WaitingRow {
  feature_id: string;
  feature_title: string;
  workspace_id: string;
  workspace_name: string;
  timezone: string;
  working_days: number[];
  since: Date | null;
}

const oldest = (ages: (number | null)[]): number | null => {
  const known = ages.filter((age): age is number => age !== null);
  return known.length ? Math.max(...known) : null;
};

/**
 * ROLE-REPORTS P2b: Developer Subtasks that waited for QA review at `at`, per Feature. "Now" reads
 * the current status; an earlier moment reads the last status change recorded before it. Ages are
 * working days since the hand-off and stay unknown when it was not recorded (DATA-005).
 */
export async function loadWaitingReview(
  workspaceIds: string[],
  at: Date,
  isNow: boolean,
): Promise<LeaderTeamReport['waitingReview']> {
  const [rows, holidays] = await Promise.all([
    sequelize.query<WaitingRow>(
      `SELECT f.id AS feature_id, f.title AS feature_title, w.id AS workspace_id,
              w.name AS workspace_name, w.timezone, w.working_days,
              CASE WHEN last.status = 'in_review' THEN last.at END AS since
         FROM tasks t
         JOIN tasks f ON f.id = t.parent_task_id AND f.deleted_at IS NULL AND f.status <> 'canceled'
         JOIN workspaces w ON w.id = t.workspace_id
         LEFT JOIN LATERAL (
           SELECT a.metadata_json -> 'changes' -> 'status' ->> 'new' AS status, a.created_at AS at
             FROM task_activity a
            WHERE a.workspace_id = t.workspace_id AND a.task_id = t.id
              AND a.metadata_json -> 'changes' ? 'status' AND a.created_at <= :at
            ORDER BY a.created_at DESC
            LIMIT 1) last ON true
        WHERE t.workspace_id IN (:workspaceIds) AND t.deleted_at IS NULL
          AND t.status <> 'canceled' AND t.delivery_area IS DISTINCT FROM 'qa'
          AND ${isNow ? 't.status' : 'last.status'} = 'in_review'`,
      { type: QueryTypes.SELECT, replacements: { workspaceIds, at } },
    ),
    WorkspaceHolidayModel.findAll({
      where: { workspaceId: { [Op.in]: workspaceIds } },
      attributes: ['workspaceId', 'holidayDate'],
    }),
  ]);

  // An earlier moment is the start of the next day: the last day that counts is the one before it.
  const lastDay = (timeZone: string) =>
    todayInTimeZone(timeZone, isNow ? at : new Date(at.getTime() - 1));
  const features = new Map<
    string,
    { title: string; workspaceName: string; ages: (number | null)[] }
  >();
  for (const row of rows) {
    const calendar = {
      workingDays: [...row.working_days].map(Number),
      holidays: new Set(
        holidays.filter((h) => h.workspaceId === row.workspace_id).map((h) => h.holidayDate),
      ),
    };
    const age = row.since
      ? workingDaysAfter(
          todayInTimeZone(row.timezone, new Date(row.since)),
          lastDay(row.timezone),
          calendar,
        )
      : null;
    const feature = features.get(row.feature_id) ?? {
      title: row.feature_title,
      workspaceName: row.workspace_name,
      ages: [],
    };
    feature.ages.push(age);
    features.set(row.feature_id, feature);
  }
  return {
    count: rows.length,
    oldestWorkingDays: oldest([...features.values()].flatMap((feature) => feature.ages)),
    features: [...features]
      .map(([featureId, { title, workspaceName, ages }]) => ({
        featureId,
        title,
        workspaceName,
        count: ages.length,
        oldestWorkingDays: oldest(ages),
      }))
      .sort(
        (a, b) =>
          (b.oldestWorkingDays ?? -1) - (a.oldestWorkingDays ?? -1) ||
          a.title.localeCompare(b.title, 'id'),
      ),
  };
}
