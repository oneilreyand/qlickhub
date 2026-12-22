import {
  TASK_EFFORT_POINTS,
  type MyWorkLoad,
  type MyWorkLoadDay,
  type TaskEffort,
  type WorkPunctuality,
  type WorkRiskReason,
  type WorkWaitingOn,
} from '@qlick/contracts';
import {
  countWorkingDays,
  isoWeekday,
  isWorkingDay,
  type WorkingDayCalendar,
} from '../workspaces/internal/workingDays.js';

import { addDaysToIsoDate, DAY_MS } from '../../utils/dateUtils.js';

/**
 * MY-WORK-REPORT P1/P2 (ADR-044): pure punctuality and daily-load rules on already-loaded rows,
 * so they can be unit-tested with numbers worked out by hand.
 */

export { addDaysToIsoDate as addDays };

export function eachDate(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = addDaysToIsoDate(date, 1)) dates.push(date);
  return dates;
}

function calendarDaysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

export interface PunctualityInput {
  status: string;
  startDate: string | null;
  dueDate: string | null;
  /** Completion date in the task's Workspace time zone. */
  completedDate: string | null;
  openBlockerCount: number;
  /** Today in the task's Workspace time zone. */
  today: string;
  calendar: WorkingDayCalendar;
  /**
   * ROLE-REPORTS (ADR-055). `developer`: judged by the last hand-off to QA. `qa`: waits while the
   * Developer Subtasks it tests are not handed over. `feature` (default): judged by completion.
   */
  kind?: 'developer' | 'qa' | 'feature';
  /** Developer work: last hand-off to QA, Workspace time zone. */
  submittedDate?: string | null;
  /** QA work: Developer Subtasks handed over out of those it tests. */
  developerReadiness?: { ready: number; total: number } | null;
  /** Finished QA work: date of the last Developer hand-off in the Feature. */
  developerReadyDate?: string | null;
}

export interface PunctualityResult {
  punctuality: WorkPunctuality;
  daysLate: number | null;
  reasons: WorkRiskReason[];
  waitingOn: WorkWaitingOn | null;
}

const result = (
  punctuality: WorkPunctuality,
  over: Partial<Omit<PunctualityResult, 'punctuality'>> = {},
): PunctualityResult => ({ punctuality, daysLate: null, reasons: [], waitingOn: null, ...over });

function classifyFinished(input: PunctualityInput): PunctualityResult {
  const { dueDate, completedDate } = input;
  if (!dueDate) return result('unscheduled');
  const submitted = input.kind === 'developer' ? (input.submittedDate ?? null) : null;
  const finished = submitted ?? completedDate;
  // Legacy rows without a completion date are not reconstructed (DATA-005).
  if (!finished) return result('unscheduled', { reasons: ['completion_date_unknown'] });
  const reasons: WorkRiskReason[] =
    input.kind === 'developer' && !submitted ? ['submitted_date_unknown'] : [];
  if (finished <= dueDate) return result('on_time', { reasons });
  if (input.kind === 'qa' && input.developerReadyDate && input.developerReadyDate > dueDate) {
    reasons.push('developer_ready_after_due');
  }
  return result('finished_late', { daysLate: calendarDaysBetween(dueDate, finished), reasons });
}

/** Developer work in review is with QA: the clock stops at the hand-off (ADR-055). */
function classifyInReview(input: PunctualityInput): PunctualityResult {
  const waitingOn: WorkWaitingOn = { role: 'qa', ready: null, total: null };
  if (!input.submittedDate) {
    return result('waiting_on_others', { waitingOn, reasons: ['submitted_date_unknown'] });
  }
  return input.dueDate && input.submittedDate > input.dueDate
    ? result('waiting_on_others', {
        waitingOn,
        reasons: ['submitted_late'],
        daysLate: calendarDaysBetween(input.dueDate, input.submittedDate),
      })
    : result('waiting_on_others', { waitingOn });
}

function classifyOpen(input: PunctualityInput): PunctualityResult {
  const { status, startDate, dueDate, today, calendar } = input;
  if (!dueDate) return result('unscheduled');
  if (dueDate < today) {
    return result('late', { daysLate: calendarDaysBetween(dueDate, today) });
  }
  const reasons: WorkRiskReason[] = [];
  if (status === 'todo') {
    if (countWorkingDays(today, dueDate, calendar) <= 2) {
      reasons.push('due_soon_not_started');
    } else if (startDate && startDate <= today) {
      const total = countWorkingDays(startDate, dueDate, calendar);
      const used = countWorkingDays(startDate, today, calendar);
      if (total > 0 && used / total >= 0.7) reasons.push('time_mostly_used_not_started');
    }
  }
  if (input.openBlockerCount > 0) reasons.push('open_blocker');
  return reasons.length ? result('at_risk', { reasons }) : result('on_track');
}

export function classifyPunctuality(input: PunctualityInput): PunctualityResult {
  if (input.status === 'done') return classifyFinished(input);
  if (input.kind === 'developer' && input.status === 'in_review') return classifyInReview(input);
  const open = classifyOpen(input);
  const readiness = input.kind === 'qa' ? input.developerReadiness : null;
  // QA cannot test work that has not been handed over. An open blocker still needs attention, and
  // a QA Subtask that is on schedule stays on schedule (Test Cases can be prepared meanwhile).
  if (
    readiness &&
    readiness.total > 0 &&
    readiness.ready < readiness.total &&
    (open.punctuality === 'late' || open.punctuality === 'at_risk') &&
    input.openBlockerCount === 0
  ) {
    return result('waiting_on_others', { waitingOn: { role: 'developer', ...readiness } });
  }
  return open;
}

/**
 * A Feature is also at risk when one of its open Subtasks is, or when a critical/high Bug is open
 * (ADR-055). A late Feature stays late: the Planner owns its due date.
 */
export function withSubtaskRisk(
  feature: PunctualityResult,
  facts: { riskySubtasks: number; severeBugs: number },
): PunctualityResult {
  if (feature.punctuality !== 'on_track' && feature.punctuality !== 'at_risk') return feature;
  const reasons = [...feature.reasons];
  if (facts.riskySubtasks > 0) reasons.push('subtask_at_risk');
  if (facts.severeBugs > 0) reasons.push('severe_bug');
  return reasons.length ? result('at_risk', { reasons }) : feature;
}

/** Working days that passed after `since`, up to and including `today`. */
export function workingDaysAfter(
  since: string,
  today: string,
  calendar: WorkingDayCalendar,
): number {
  return since >= today ? 0 : countWorkingDays(addDaysToIsoDate(since, 1), today, calendar);
}

export interface LoadTask {
  taskId: string;
  workspaceId: string;
  status: string;
  effort: TaskEffort | null;
  startDate: string | null;
  dueDate: string | null;
  calendar: WorkingDayCalendar;
}

export interface LoadInput {
  from: string;
  to: string;
  tasks: LoadTask[];
  /** Calendars of the person's Workspaces: a day counts when any of them works that day. */
  personCalendars: WorkingDayCalendar[];
  timeOff: ReadonlySet<string>;
  weeklyCapacityPoints: number;
  capacitySource: MyWorkLoad['capacitySource'];
}

/**
 * Daily load (ADR-044 butir 4): Σ(points ÷ working days of the task) for every non-canceled
 * Subtask scheduled over that day, ÷ daily capacity (weekly capacity ÷ the person's working days
 * per week). Time-off days and each task's Workspace holidays are not working days.
 */
export function computeDailyLoad(input: LoadInput): MyWorkLoad {
  const personWorkdays = new Set<number>();
  for (const calendar of input.personCalendars) {
    for (const day of calendar.workingDays) personWorkdays.add(day);
  }
  if (personWorkdays.size === 0) [1, 2, 3, 4, 5].forEach((day) => personWorkdays.add(day));
  const dailyCapacity = input.weeklyCapacityPoints / personWorkdays.size;

  const unmeasured: string[] = [];
  const shares = new Map<string, { taskId: string; workspaceId: string; points: number }[]>();
  for (const task of input.tasks) {
    if (task.status === 'canceled' || !task.startDate || !task.dueDate) continue;
    if (task.dueDate < input.from || task.startDate > input.to) continue;
    if (!task.effort) {
      unmeasured.push(task.taskId);
      continue;
    }
    const days = eachDate(task.startDate, task.dueDate).filter(
      (date) => isWorkingDay(date, task.calendar) && !input.timeOff.has(date),
    );
    if (days.length === 0) continue;
    const perDay = TASK_EFFORT_POINTS[task.effort] / days.length;
    for (const date of days) {
      if (date < input.from || date > input.to) continue;
      const list = shares.get(date) ?? [];
      list.push({ taskId: task.taskId, workspaceId: task.workspaceId, points: perDay });
      shares.set(date, list);
    }
  }

  const days: MyWorkLoadDay[] = [];
  const timeOffDates: string[] = [];
  const holidayDates: string[] = [];
  for (const date of eachDate(input.from, input.to)) {
    if (!personWorkdays.has(isoWeekday(date))) continue;
    if (input.timeOff.has(date)) {
      timeOffDates.push(date);
      continue;
    }
    const working = input.personCalendars.filter((c) => c.workingDays.includes(isoWeekday(date)));
    if (working.length && working.every((c) => c.holidays.has(date))) holidayDates.push(date);
    const list = shares.get(date) ?? [];
    const byWorkspace = new Map<string, number>();
    for (const share of list) {
      byWorkspace.set(share.workspaceId, (byWorkspace.get(share.workspaceId) ?? 0) + share.points);
    }
    const totalPoints = list.reduce((sum, share) => sum + share.points, 0);
    const totalPercent = Math.round((totalPoints / dailyCapacity) * 100);
    days.push({
      date,
      segments: [...byWorkspace].map(([workspaceId, points]) => ({
        workspaceId,
        percent: Math.round((points / dailyCapacity) * 100),
      })),
      totalPercent,
      causeTaskIds:
        totalPercent > 100
          ? [...list].sort((a, b) => b.points - a.points).map((share) => share.taskId)
          : [],
    });
  }

  return {
    weeklyCapacityPoints: input.weeklyCapacityPoints,
    capacitySource: input.capacitySource,
    dailyCapacityPoints: Math.round(dailyCapacity * 100) / 100,
    days,
    unmeasuredTaskIds: unmeasured,
    timeOffDates,
    holidayDates,
  };
}
