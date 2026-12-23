import {
  WORK_PUNCTUALITIES,
  type MyWorkItem,
  type MyWorkReport,
  type MyWorkReportQuery,
  type TaskEffort,
  type TaskStatus,
  type WorkPunctuality,
  type WorkspaceRole,
} from '@qlick/contracts';
import { Op, QueryTypes } from 'sequelize';
import { PLANNER_ROLES } from '../../policies/shared.js';
import { sequelize } from '../../db/sequelize.js';
import { UserTimeOffModel, WorkspaceHolidayModel } from '../../db/models/index.js';
import { getEffectiveWeeklyCapacities } from '../capacity/internal/personalCapacity.js';
import { todayInTimeZone, type WorkingDayCalendar } from '../workspaces/internal/workingDays.js';
import { developerReadinessFor } from '../testManagement/developerReadiness.js';
import { classifyPunctuality, withSubtaskRisk } from './workReportRules.js';
import { computeDailyLoad, eachDate, isReturnedByQa, isWaitingForDeveloper } from './loadRules.js';
import { classifyTimeFairness, getEffortBaselines } from './fairness.js';
import { relationLinks, scheduleConflicts } from './crossWorkspace.js';
import { loadFeatureFacts } from './featureFacts.js';
import {
  buildRoleSections,
  type ReportTask,
  type ReportWorkspaceContext,
} from './roleSections/index.js';
import { lastMovesTo } from './roleSections/sources.js';
import { select } from './roleSections/context.js';
import { countWorkingDays } from '../workspaces/internal/workingDays.js';

/**
 * MY-WORK-REPORT P1/P2 (ADR-044, FLOW-013): the caller's own work in their active Workspaces.
 *
 * - Scope: Subtasks assigned to the caller, plus every Feature of the Workspaces where they are
 *   Owner/Admin/PO (ROLE-REPORTS, ADR-055). Only active memberships of non-archived Workspaces.
 * - Period: open work scheduled in the period, open work still late from before it, open work
 *   without a schedule, and work completed in the period. Canceled work is left out.
 * - One query per kind of data; no N+1.
 */

interface MembershipRow {
  id: string;
  name: string;
  timezone: string;
  working_days: number[];
  role: WorkspaceRole;
}

interface TaskRow {
  id: string;
  workspace_id: string;
  parent_task_id: string | null;
  feature_name: string | null;
  feature_status: string | null;
  delivery_area: string | null;
  review_notes: string | null;
  title: string;
  status: TaskStatus;
  effort: TaskEffort | null;
  start_date: string | null;
  due_date: string | null;
  completed_at: Date | null;
}

const toDateString = (value: string | Date | null): string | null =>
  value === null
    ? null
    : typeof value === 'string'
      ? value.slice(0, 10)
      : value.toISOString().slice(0, 10);

const kindOf = (row: TaskRow) =>
  !row.parent_task_id ? 'feature' : row.delivery_area === 'qa' ? 'qa' : 'developer';

/** Date of the last Developer hand-off per Feature: QA could not finish before it. */
async function developerReadyDates(
  workspaceIds: string[],
  featureIds: string[],
): Promise<Map<string, Date>> {
  if (!featureIds.length) return new Map();
  const rows = await select<{ feature_id: string; at: Date }>(
    `SELECT t.parent_task_id AS feature_id, MAX(a.created_at) AS at
       FROM tasks t
       JOIN task_activity a ON a.workspace_id = t.workspace_id AND a.task_id = t.id
        AND a.metadata_json -> 'changes' -> 'status' ->> 'new' = 'in_review'
      WHERE t.workspace_id IN (:workspaceIds) AND t.parent_task_id IN (:featureIds)
        AND t.deleted_at IS NULL AND t.status <> 'canceled'
        AND t.delivery_area IS DISTINCT FROM 'qa'
      GROUP BY t.parent_task_id`,
    { workspaceIds, featureIds },
  );
  return new Map(rows.map((row) => [row.feature_id, new Date(row.at)]));
}

function inPeriod(row: TaskRow, completedDate: string | null, from: string, to: string) {
  const start = toDateString(row.start_date);
  const due = toDateString(row.due_date);
  if (row.status === 'done') {
    if (completedDate) return completedDate >= from && completedDate <= to;
    return Boolean(due) && (start ?? due)! <= to && due! >= from;
  }
  if (!due) return true;
  if (due < from) return true;
  return (start ?? due) <= to && due >= from;
}

export async function getMyWorkReport(
  actorId: string,
  query: MyWorkReportQuery,
  now: Date = new Date(),
): Promise<MyWorkReport> {
  const memberships = await sequelize.query<MembershipRow>(
    `SELECT w.id, w.name, w.timezone, w.working_days, m.role
       FROM workspace_members m
       JOIN workspaces w ON w.id = m.workspace_id AND w.archived_at IS NULL
      WHERE m.user_id = :actorId AND m.deleted_at IS NULL AND (m.expires_at IS NULL OR m.expires_at > now())
      ORDER BY w.name`,
    { type: QueryTypes.SELECT, replacements: { actorId } },
  );
  if (query.workspaceId && !memberships.some((ws) => ws.id === query.workspaceId)) {
    throw new Error('FORBIDDEN: Kamu bukan anggota aktif Workspace ini.');
  }
  const scoped = query.workspaceId
    ? memberships.filter((ws) => ws.id === query.workspaceId)
    : memberships;
  const counts = Object.fromEntries(WORK_PUNCTUALITIES.map((key) => [key, 0])) as Record<
    WorkPunctuality,
    number
  >;
  const [capacity] = [
    (await getEffectiveWeeklyCapacities([actorId])).get(actorId) ?? {
      points: 15,
      source: 'system_default' as const,
    },
  ];

  // One person, one "today" for the load, like the first Workspace decides it in Leader Hub.
  const today = todayInTimeZone(memberships[0]?.timezone ?? 'Asia/Jakarta', now);
  const base: MyWorkReport = {
    generatedAt: now.toISOString(),
    period: { from: query.from, to: query.to },
    workspaces: memberships.map((ws) => ({ id: ws.id, name: ws.name })),
    counts,
    items: [],
    load: {
      today,
      weeklyCapacityPoints: capacity.points,
      capacitySource: capacity.source,
      dailyCapacityPoints: 0,
      days: [],
      unmeasuredTaskIds: [],
      waitingForDeveloperTaskIds: [],
      returnedTaskIds: [],
      timeOffDates: [],
      holidayDates: [],
    },
    crossWorkspace: [],
    roleSections: [],
  };
  if (scoped.length === 0) return base;

  const workspaceIds = scoped.map((ws) => ws.id);
  const plannerWorkspaceIds = scoped
    .filter((ws) => (PLANNER_ROLES as readonly string[]).includes(ws.role))
    .map((ws) => ws.id);

  const [rows, holidays, timeOffRows] = await Promise.all([
    sequelize.query<TaskRow>(
      `SELECT t.id, t.workspace_id, t.parent_task_id, p.title AS feature_name,
              p.status AS feature_status, t.delivery_area, t.review_notes, t.title, t.status,
              t.effort, t.start_date::text AS start_date, t.due_date::text AS due_date, t.completed_at
         FROM tasks t
         LEFT JOIN tasks p ON p.id = t.parent_task_id AND p.deleted_at IS NULL
        WHERE t.deleted_at IS NULL
          AND t.status <> 'canceled'
          AND t.workspace_id IN (:workspaceIds)
          AND (
            (t.parent_task_id IS NOT NULL AND p.id IS NOT NULL AND t.assignee_id = :actorId)
            ${
              plannerWorkspaceIds.length
                ? // The per-Workspace "Perbaikan production" container is not a planned Feature.
                  'OR (t.parent_task_id IS NULL AND t.system_kind IS NULL AND t.workspace_id IN (:plannerWorkspaceIds))'
                : ''
            }
          )
          AND (t.status <> 'done' OR t.completed_at IS NULL OR t.due_date >= :from
               OR t.completed_at >= CAST(:from AS date) - INTERVAL '2 days'
               OR (t.delivery_area = 'qa' AND p.status NOT IN ('done', 'canceled')))`,
      {
        type: QueryTypes.SELECT,
        replacements: { workspaceIds, actorId, plannerWorkspaceIds, from: query.from },
      },
    ),
    WorkspaceHolidayModel.findAll({
      where: { workspaceId: { [Op.in]: memberships.map((ws) => ws.id) } },
      attributes: ['workspaceId', 'holidayDate'],
    }),
    // Not limited to the period: leave outside it still decides where the work can go.
    UserTimeOffModel.findAll({ where: { userId: actorId } }),
  ]);

  const calendars = new Map<string, WorkingDayCalendar>();
  for (const ws of memberships) {
    calendars.set(ws.id, {
      workingDays: [...ws.working_days].map(Number),
      holidays: new Set(holidays.filter((h) => h.workspaceId === ws.id).map((h) => h.holidayDate)),
    });
  }
  const workspaceById = new Map(memberships.map((ws) => [ws.id, ws]));

  const taskIds = rows.map((row) => row.id);
  const blockerCounts = taskIds.length
    ? await sequelize.query<{ task_id: string; count: number }>(
        `SELECT task_id, COUNT(*)::int AS count FROM task_blockers
          WHERE resolved_at IS NULL AND task_id IN (:taskIds) GROUP BY task_id`,
        { type: QueryTypes.SELECT, replacements: { taskIds } },
      )
    : [];
  const blockersByTask = new Map(blockerCounts.map((row) => [row.task_id, row.count]));
  const baselines = await getEffortBaselines(workspaceIds, now);

  const contexts = new Map<string, ReportWorkspaceContext>(
    scoped.map((ws) => [
      ws.id,
      {
        id: ws.id,
        name: ws.name,
        timezone: ws.timezone,
        role: ws.role,
        calendar: calendars.get(ws.id)!,
        today: todayInTimeZone(ws.timezone, now),
      },
    ]),
  );
  const dated = rows.map((row) => {
    const workspace = workspaceById.get(row.workspace_id)!;
    const completedDate = row.completed_at
      ? todayInTimeZone(workspace.timezone, new Date(row.completed_at))
      : null;
    return { row, completedDate, isInPeriod: inPeriod(row, completedDate, query.from, query.to) };
  });
  const isActive = (status: string | null) => status !== 'done' && status !== 'canceled';
  const ownQa = rows.filter((row) => kindOf(row) === 'qa' && isActive(row.feature_status));
  const lateQaFeatures = dated
    .filter(
      ({ row, completedDate }) =>
        kindOf(row) === 'qa' &&
        row.status === 'done' &&
        (completedDate ?? '') > (row.due_date ?? '9'),
    )
    .map(({ row }) => row.parent_task_id!);
  const [submissions, readyDates, factsOf, ...readinessMaps] = await Promise.all([
    lastMovesTo(
      'in_review',
      workspaceIds,
      dated
        .filter(
          ({ row, isInPeriod }) =>
            kindOf(row) === 'developer' &&
            (row.status === 'in_review' || (row.status === 'done' && isInPeriod)),
        )
        .map(({ row }) => row.id),
    ),
    developerReadyDates(workspaceIds, [...new Set(lateQaFeatures)]),
    loadFeatureFacts(
      contexts,
      rows.filter((row) => !row.parent_task_id && row.status !== 'done').map((row) => row.id),
    ),
    ...workspaceIds.map((id) =>
      developerReadinessFor(
        id,
        ownQa
          .filter((row) => row.workspace_id === id)
          .map((row) => ({ id: row.id, parentTaskId: row.parent_task_id })),
      ),
    ),
  ]);
  const readinessOf = new Map(
    readinessMaps.flatMap((map) =>
      [...map].map(([id, value]) => [id, { ready: value.ready, total: value.total }] as const),
    ),
  );

  const tasks: ReportTask[] = dated.map(({ row, completedDate, isInPeriod }) => {
    const workspace = contexts.get(row.workspace_id)!;
    const kind = kindOf(row);
    const startDate = toDateString(row.start_date);
    const dueDate = toDateString(row.due_date);
    const openBlockerCount = blockersByTask.get(row.id) ?? 0;
    const submittedAt = submissions.get(row.id);
    const submittedDate = submittedAt ? todayInTimeZone(workspace.timezone, submittedAt) : null;
    const readyAt = row.parent_task_id ? readyDates.get(row.parent_task_id) : undefined;
    const facts = factsOf.get(row.id);
    const classified = classifyPunctuality({
      status: row.status,
      startDate,
      dueDate,
      completedDate,
      openBlockerCount,
      today: workspace.today,
      calendar: workspace.calendar,
      kind,
      submittedDate,
      developerReadiness: readinessOf.get(row.id) ?? null,
      developerReadyDate: readyAt ? todayInTimeZone(workspace.timezone, readyAt) : null,
    });
    const result = facts
      ? withSubtaskRisk(classified, {
          riskySubtasks: facts.lateSubtasks + facts.notStartedSubtasks + facts.openBlockers,
          severeBugs: facts.severeBugs,
        })
      : classified;
    const item: MyWorkItem = {
      taskId: row.id,
      kind: row.parent_task_id ? 'subtask' : 'feature',
      role: kind === 'feature' ? 'planner' : kind,
      title: row.title,
      featureId: row.parent_task_id,
      featureName: row.feature_name,
      workspaceId: row.workspace_id,
      workspaceName: workspace.name,
      status: row.status,
      effort: row.effort,
      startDate,
      dueDate,
      completedDate,
      submittedDate,
      waitingOn: result.waitingOn,
      punctuality: result.punctuality,
      daysLate: result.daysLate,
      reasons: result.reasons,
      openBlockerCount,
      timeFairness: classifyTimeFairness(
        row.effort && startDate && dueDate
          ? countWorkingDays(startDate, dueDate, workspace.calendar)
          : null,
        row.effort ? baselines.get(row.workspace_id)?.get(row.effort) : undefined,
      ),
    };
    return {
      item,
      deliveryArea: row.delivery_area,
      reviewNotes: row.review_notes,
      featureActive: row.parent_task_id ? isActive(row.feature_status) : isActive(row.status),
      inPeriod: isInPeriod,
    };
  });
  const items = tasks.filter((task) => task.inPeriod).map((task) => task.item);

  for (const item of items) counts[item.punctuality] += 1;
  const order: Record<WorkPunctuality, number> = {
    late: 0,
    at_risk: 1,
    waiting_on_others: 2,
    on_track: 3,
    unscheduled: 4,
    finished_late: 5,
    on_time: 6,
  };
  items.sort(
    (a, b) =>
      order[a.punctuality] - order[b.punctuality] ||
      (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') ||
      a.title.localeCompare(b.title, 'id'),
  );

  const timeOff = new Set<string>();
  for (const range of timeOffRows) {
    for (const date of eachDate(range.startDate, range.endDate)) timeOff.add(date);
  }
  const load = computeDailyLoad({
    today,
    from: query.from,
    to: query.to,
    tasks: rows
      .filter((row) => row.parent_task_id)
      .map((row) => ({
        taskId: row.id,
        workspaceId: row.workspace_id,
        status: row.status,
        effort: row.effort,
        startDate: toDateString(row.start_date),
        dueDate: toDateString(row.due_date),
        calendar: calendars.get(row.workspace_id)!,
        waitingForDeveloper: kindOf(row) === 'qa' && isWaitingForDeveloper(readinessOf.get(row.id)),
        returnedByQa: isReturnedByQa(row.status, row.delivery_area),
      })),
    personCalendars: memberships.map((ws) => calendars.get(ws.id)!),
    timeOff,
    weeklyCapacityPoints: capacity.points,
    capacitySource: capacity.source,
  });

  const roleSections = await buildRoleSections(
    { actorId, now, period: { from: query.from, to: query.to }, workspaces: contexts, tasks },
    readinessOf,
    factsOf,
  );

  const crossWorkspace = [
    ...scheduleConflicts(load),
    ...(await relationLinks(
      actorId,
      items.map((item) => item.taskId),
    )),
  ];

  return {
    ...base,
    crossWorkspace,
    counts,
    items: query.punctuality ? items.filter((i) => i.punctuality === query.punctuality) : items,
    load,
    roleSections,
  };
}

const CSV_HEADER = [
  'Judul',
  'Jenis',
  'Feature',
  'Workspace',
  'Status',
  'Effort',
  'Mulai',
  'Tenggat',
  'Dikirim ke QA',
  'Selesai',
  'Ketepatan',
];
const PUNCTUALITY_LABEL: Record<WorkPunctuality, string> = {
  on_time: 'Selesai tepat waktu',
  finished_late: 'Selesai telat',
  late: 'Telat',
  at_risk: 'Berisiko',
  waiting_on_others: 'Menunggu orang lain',
  on_track: 'Sesuai jadwal',
  unscheduled: 'Tanpa jadwal',
};

function csvCell(value: string | null): string {
  let text = value ?? '';
  // Spreadsheet formula injection guard.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV with exactly the rows of the filtered list (AC-1.4); UTF-8 BOM for spreadsheet apps. */
export function toWorkReportCsv(report: MyWorkReport): string {
  const lines = [CSV_HEADER.join(',')];
  for (const item of report.items) {
    lines.push(
      [
        item.title,
        item.kind === 'feature' ? 'Feature' : 'Subtask',
        item.featureName,
        item.workspaceName,
        item.status,
        item.effort ? item.effort.toUpperCase() : null,
        item.startDate,
        item.dueDate,
        item.submittedDate,
        item.completedDate,
        PUNCTUALITY_LABEL[item.punctuality],
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
