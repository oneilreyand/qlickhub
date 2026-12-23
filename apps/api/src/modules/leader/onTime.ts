import type { LeaderOnTimeGroups } from '@qlick/contracts';
import { QueryTypes } from 'sequelize';
import { sequelize } from '../../db/sequelize.js';
import { classifyPunctuality } from '../myWork/workReportRules.js';

/**
 * ROLE-REPORTS P2b (AC-5.1, ADR-055): on-time figures of finished Subtasks for Laporan tim and Alur
 * & Kualitas, with the rule of Laporan Saya. Counted per group (Developer, QA), never per person.
 */
export interface OnTimeResult extends LeaderOnTimeGroups {
  onTime: number;
  late: number;
  withoutDueDate: number;
  percent: number | null;
}

interface FinishedRow {
  delivery_area: string | null;
  due_date: string | null;
  completed_day: string | null;
  submitted_day: string | null;
  developer_ready_day: string | null;
}

/** Not used for finished work, which is only compared with its own dates. */
const NO_CALENDAR = { workingDays: [], holidays: new Set<string>() };

export function countOnTime(rows: FinishedRow[]): OnTimeResult {
  const groups = { developer: { onTime: 0, late: 0 }, qa: { onTime: 0, late: 0 } };
  let withoutDueDate = 0;
  let lateAfterDeveloper = 0;
  let submittedDateUnknown = 0;
  for (const row of rows) {
    const kind = row.delivery_area === 'qa' ? 'qa' : 'developer';
    const { punctuality, reasons } = classifyPunctuality({
      status: 'done',
      kind,
      startDate: null,
      dueDate: row.due_date,
      completedDate: row.completed_day,
      submittedDate: row.submitted_day,
      developerReadyDate: row.developer_ready_day,
      openBlockerCount: 0,
      today: row.completed_day ?? '',
      calendar: NO_CALENDAR,
    });
    if (punctuality === 'on_time') groups[kind].onTime += 1;
    else if (punctuality === 'finished_late') groups[kind].late += 1;
    else withoutDueDate += 1;
    if (reasons.includes('developer_ready_after_due')) lateAfterDeveloper += 1;
    if (reasons.includes('submitted_date_unknown')) submittedDateUnknown += 1;
  }
  const percent = (onTime: number, late: number) =>
    onTime + late > 0 ? Math.round((onTime / (onTime + late)) * 100) : null;
  const { developer, qa } = groups;
  const onTime = developer.onTime + qa.onTime;
  const late = developer.late + qa.late;
  return {
    onTime,
    late,
    withoutDueDate,
    percent: percent(onTime, late),
    developer: { ...developer, percent: percent(developer.onTime, developer.late) },
    qa: { ...qa, percent: percent(qa.onTime, qa.late) },
    lateAfterDeveloper,
    submittedDateUnknown,
  };
}

/** Dates are read in the time zone of each Subtask's Workspace, like Laporan Saya. */
export async function loadOnTime(finishedTaskIds: string[]): Promise<OnTimeResult> {
  if (!finishedTaskIds.length) return countOnTime([]);
  const localDay = (value: string) => `(${value} AT TIME ZONE w.timezone)::date::text`;
  const handOff = (from: string) =>
    `(SELECT MAX(a.created_at) FROM ${from}
       AND a.metadata_json -> 'changes' -> 'status' ->> 'new' = 'in_review')`;
  const rows = await sequelize.query<FinishedRow>(
    `SELECT t.delivery_area, t.due_date::text AS due_date,
            ${localDay('t.completed_at')} AS completed_day,
            ${localDay(handOff('task_activity a WHERE a.workspace_id = t.workspace_id AND a.task_id = t.id'))} AS submitted_day,
            CASE WHEN t.delivery_area = 'qa' THEN ${localDay(
              handOff(
                `tasks d JOIN task_activity a ON a.workspace_id = d.workspace_id AND a.task_id = d.id
                  WHERE d.parent_task_id = t.parent_task_id AND d.deleted_at IS NULL
                    AND d.status <> 'canceled' AND d.delivery_area IS DISTINCT FROM 'qa'`,
              ),
            )} END AS developer_ready_day
       FROM tasks t
       JOIN workspaces w ON w.id = t.workspace_id
      WHERE t.id IN (:finishedTaskIds)`,
    { type: QueryTypes.SELECT, replacements: { finishedTaskIds } },
  );
  return countOnTime(rows);
}
