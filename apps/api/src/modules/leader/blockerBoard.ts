import { Op } from 'sequelize';
import type {
  LeaderBlockerBoard,
  LeaderBlockerBoardItem,
  TaskBlockerCategory,
} from '@qlick/contracts';
import { TaskBlockerModel } from '../../db/models/index.js';
import { getLeaderPipelineSummary } from './leaderPipeline.js';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const OVER_THREE_DAYS_MS = 72 * HOUR_MS;

const oneDecimal = (value: number) => Math.round(value * 10) / 10;

/**
 * LEADER-PIPELINE-HUB P9 (AC-9.1, AC-9.2): "Hambatan" tab. The open list is the Ikhtisar list
 * (same Workspaces, same Ping PIC cooldown), so both tabs always agree. The 30-day pattern
 * counts blockers per category only — no ranking of people (Workflow §2.5).
 */
export async function getLeaderBlockerBoard(
  actorId: string,
  requestedWorkspaceIds: string[],
  now: Date = new Date(),
): Promise<LeaderBlockerBoard> {
  // Throws FORBIDDEN when the actor leads no Workspace; keeps only Workspaces the actor leads.
  const summary = await getLeaderPipelineSummary(actorId, requestedWorkspaceIds, now);
  const workspaceIds = summary.workspaces.map((workspace) => workspace.id);
  const featureTitle = new Map(
    summary.features.map((feature) => [feature.featureId, feature.featureName]),
  );
  const since = new Date(now.getTime() - 30 * DAY_MS);

  const openIds = summary.openBlockers.map((blocker) => blocker.id);
  const [openedRows, resolvedRows, recentRows] = workspaceIds.length
    ? await Promise.all([
        openIds.length
          ? TaskBlockerModel.findAll({
              where: { id: { [Op.in]: openIds } },
              attributes: ['id', 'openedAt'],
            })
          : Promise.resolve([]),
        TaskBlockerModel.findAll({
          where: { workspaceId: { [Op.in]: workspaceIds }, resolvedAt: { [Op.gte]: since } },
          attributes: ['openedAt', 'resolvedAt'],
        }),
        TaskBlockerModel.findAll({
          where: { workspaceId: { [Op.in]: workspaceIds }, openedAt: { [Op.gte]: since } },
          attributes: ['category'],
        }),
      ])
    : [[], [], []];
  const openedAt = new Map(openedRows.map((row) => [row.id, row.openedAt]));

  const open: LeaderBlockerBoardItem[] = summary.openBlockers.map((blocker) => {
    const opened = openedAt.get(blocker.id);
    return {
      ...blocker,
      featureTitle: featureTitle.get(blocker.featureId) ?? '',
      overThreeDays: opened ? now.getTime() - opened.getTime() > OVER_THREE_DAYS_MS : false,
    };
  });

  const openAgesDays = open
    .map((blocker) => openedAt.get(blocker.id))
    .filter((date): date is Date => Boolean(date))
    .map((date) => (now.getTime() - date.getTime()) / DAY_MS);
  const resolutionDays = resolvedRows
    .filter((row) => row.resolvedAt)
    .map((row) => (row.resolvedAt!.getTime() - row.openedAt.getTime()) / DAY_MS);

  const perCategory = new Map<TaskBlockerCategory, number>();
  for (const row of recentRows) {
    perCategory.set(row.category, (perCategory.get(row.category) ?? 0) + 1);
  }

  return {
    generatedAt: now.toISOString(),
    stats: {
      open: open.length,
      openWorkspaceCount: new Set(open.map((blocker) => blocker.workspaceId)).size,
      overThreeDays: open.filter((blocker) => blocker.overThreeDays).length,
      averageOpenAgeDays: openAgesDays.length
        ? oneDecimal(openAgesDays.reduce((sum, days) => sum + days, 0) / openAgesDays.length)
        : null,
      resolvedLast30Days: resolutionDays.length,
      averageResolutionDays: resolutionDays.length
        ? oneDecimal(resolutionDays.reduce((sum, days) => sum + days, 0) / resolutionDays.length)
        : null,
    },
    open,
    pattern30Days: [...perCategory]
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category)),
  };
}
