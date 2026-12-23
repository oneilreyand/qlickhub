import {
  TASK_EFFORT_POINTS,
  type MyWorkLoad,
  type MyWorkLoadDay,
  type TaskEffort,
} from '@qlick/contracts';
import { addDaysToIsoDate as addDays } from '../../utils/dateUtils.js';
import {
  isoWeekday,
  isWorkingDay,
  type WorkingDayCalendar,
} from '../workspaces/internal/workingDays.js';

/**
 * ROLE-WORKLOAD WL-1 (ADR-056, amends ADR-044 butir 4): one load rule for Laporan Saya and every
 * Leader Hub screen, on already-loaded rows so it can be unit-tested with numbers worked out by
 * hand.
 *
 * - From today on, load is the work that is still LEFT. Finished work and work handed over for
 *   review no longer counts; overdue work counts in full in what remains of this week.
 * - Before today, load is the plan (nothing recorded what was left on a past day, DATA-005).
 * - No unfinished Subtask silently disappears: one scheduled only on days off is placed on a
 *   working day, one without effort is reported as unmeasured, a QA Subtask that waits for
 *   Developers is reported as waiting, and one QA returned is reported as a fix (WL-2).
 */

const UNFINISHED = new Set(['todo', 'in_progress', 'changes_requested']);
/** Work the assignee still has to do: not finished, canceled, or handed over for review. */
export const isUnfinished = (status: string): boolean => UNFINISHED.has(status);

/**
 * A Developer Subtask QA sent back is a fix: shown in "Perbaikan" with its age, not in the percent.
 * A QA Subtask is never returned by QA, so there the same status is simply unfinished work.
 */
export const isReturnedByQa = (status: string, deliveryArea: string | null): boolean =>
  status === 'changes_requested' && deliveryArea !== 'qa';

/** Longest run of days off searched for a working day; a year covers any leave or closure. */
const MAX_DAYS_OFF = 366;
const DEFAULT_WORKING_DAYS = [1, 2, 3, 4, 5];

export interface LoadTask {
  taskId: string;
  workspaceId: string;
  status: string;
  effort: TaskEffort | null;
  startDate: string | null;
  dueDate: string | null;
  calendar: WorkingDayCalendar;
  /** QA Subtask whose Developer Subtasks are not all handed over: it cannot be tested yet. */
  waitingForDeveloper?: boolean;
  /** Developer Subtask that QA sent back (`isReturnedByQa`). */
  returnedByQa?: boolean;
}

export interface LoadPerson {
  /** Calendar date "today" of the reader; decides what is plan and what is still left. */
  today: string;
  tasks: LoadTask[];
  /** Calendars of the person's Workspaces: a day counts when any of them works that day. */
  personCalendars: WorkingDayCalendar[];
  timeOff: ReadonlySet<string>;
  weeklyCapacityPoints: number;
}

export interface LoadInput extends LoadPerson {
  from: string;
  to: string;
  capacitySource: MyWorkLoad['capacitySource'];
}

/** Developer Subtasks handed over out of those a QA Subtask tests (ADR-041). */
export function isWaitingForDeveloper(
  readiness: { ready: number; total: number } | null | undefined,
): boolean {
  return Boolean(readiness && readiness.total > 0 && readiness.ready < readiness.total);
}

export function eachDate(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

const latest = (a: string, b: string) => (a > b ? a : b);

/**
 * The ISO week that holds the next working day, today included. On a weekend or a closing holiday
 * "this week" is therefore the coming week: nothing is left of the old one to plan.
 */
export function workingWeek(
  today: string,
  calendars: readonly WorkingDayCalendar[],
): { from: string; to: string } {
  let anchor = today;
  for (let offset = 0; offset <= MAX_DAYS_OFF; offset += 1) {
    const date = addDays(today, offset);
    if (calendars.some((calendar) => isWorkingDay(date, calendar))) {
      anchor = date;
      break;
    }
  }
  const from = addDays(anchor, 1 - isoWeekday(anchor));
  return { from, to: addDays(from, 6) };
}

type Share = readonly [date: string, fraction: number];

interface Context {
  today: string;
  /** Last day of this working week. */
  weekEnd: string;
  timeOff: ReadonlySet<string>;
}

const evenly = (dates: string[], parts = dates.length): Share[] =>
  dates.map((date) => [date, 1 / parts] as const);

/** What was planned on the days before today, whatever the status is now. */
function plannedShares(task: LoadTask, context: Context, works: (date: string) => boolean) {
  const planned = eachDate(task.startDate!, task.dueDate!).filter(works);
  return evenly(planned).filter(([date]) => date < context.today);
}

/** What is still left from today on. The fractions add up to at most 1. */
function remainingShares(
  task: LoadTask,
  context: Context,
  works: (date: string) => boolean,
): Share[] {
  if (!isUnfinished(task.status) || task.returnedByQa) return [];
  const { today, weekEnd } = context;
  const start = task.startDate!;
  const due = task.dueDate!;
  // Testing can start next week at the earliest; until then it is reported as waiting.
  if (task.waitingForDeveloper && due <= weekEnd) return [];
  const earliest = task.waitingForDeveloper ? addDays(weekEnd, 1) : today;

  const nextWorkingDay = (): Share[] => {
    for (let offset = 0; offset <= MAX_DAYS_OFF; offset += 1) {
      const date = addDays(earliest, offset);
      if (works(date)) return [[date, 1]];
    }
    return [];
  };

  if (due < today) {
    const restOfWeek = eachDate(today, weekEnd).filter(works);
    return restOfWeek.length ? evenly(restOfWeek) : nextWorkingDay();
  }

  const days = eachDate(latest(start, earliest), due).filter(works);
  if (days.length === 0) {
    // Nothing but days off is left in the schedule: finish before it, or as soon as possible.
    const before = eachDate(earliest, due).filter(works).pop();
    return before ? [[before, 1]] : nextWorkingDay();
  }
  if (task.status === 'todo' || task.waitingForDeveloper) return evenly(days);
  // In progress: progress is not recorded, so it is taken to follow the schedule.
  return evenly(days, eachDate(start, due).filter(works).length);
}

export interface LoadLedger {
  today: string;
  weekEnd: string;
  dailyCapacity: number;
  /** Weekdays (ISO) on which the person works in at least one Workspace. */
  weekdays: ReadonlySet<number>;
  calendars: readonly WorkingDayCalendar[];
  timeOff: ReadonlySet<string>;
  entries: { task: LoadTask; shares: Share[] }[];
}

/** Places every scheduled Subtask of one person on days, once; windows are read from it. */
export function buildLoadLedger(person: LoadPerson): LoadLedger {
  const weekdays = new Set(person.personCalendars.flatMap((c) => [...c.workingDays]));
  if (weekdays.size === 0) DEFAULT_WORKING_DAYS.forEach((day) => weekdays.add(day));
  const { today, timeOff } = person;
  const context: Context = {
    today,
    weekEnd: workingWeek(today, person.personCalendars).to,
    timeOff,
  };
  const entries: LoadLedger['entries'] = [];
  for (const task of person.tasks) {
    if (task.status === 'canceled' || !task.startDate || !task.dueDate) continue;
    const works = (date: string) => isWorkingDay(date, task.calendar) && !timeOff.has(date);
    entries.push({
      task,
      shares: [...plannedShares(task, context, works), ...remainingShares(task, context, works)],
    });
  }
  return {
    today,
    weekEnd: context.weekEnd,
    dailyCapacity: person.weeklyCapacityPoints / weekdays.size,
    weekdays,
    calendars: person.personCalendars,
    timeOff,
    entries,
  };
}

/** A holiday only when none of the person's Workspaces works that day. */
function isPersonHoliday(ledger: LoadLedger, date: string): boolean {
  const working = ledger.calendars.filter((c) => c.workingDays.includes(isoWeekday(date)));
  return working.length > 0 && working.every((c) => c.holidays.has(date));
}

export interface LoadWindow {
  points: number;
  /** The same points per Workspace. */
  pointsByWorkspace: ReadonlyMap<string, number>;
  /** Points the person can still deliver in the window: time off and holidays both reduce it. */
  capacityPoints: number;
  percent: number;
  /** No capacity because every working day left in the window is time off. */
  onLeave: boolean;
  unmeasuredTaskIds: string[];
  /** QA Subtasks left out of this week because Developers have not handed over yet. */
  waitingForDeveloperTaskIds: string[];
}

export const toPercent = (points: number, capacity: number): number =>
  capacity > 0 ? Math.round((points / capacity) * 100) : 0;

/** Load ÷ capacity between two dates. When the window reaches today, only from today on (W1). */
export function loadInWindow(ledger: LoadLedger, from: string, to: string): LoadWindow {
  const start = to >= ledger.today ? latest(from, ledger.today) : from;
  const inWindow = (date: string) => date >= start && date <= to;
  const pointsByWorkspace = new Map<string, number>();
  const unmeasuredTaskIds: string[] = [];
  const waitingForDeveloperTaskIds: string[] = [];
  const holdsThisWeek = start <= ledger.weekEnd && to >= ledger.today;
  for (const { task, shares } of ledger.entries) {
    const fraction = shares
      .filter(([date]) => inWindow(date))
      .reduce((sum, [, part]) => sum + part, 0);
    if (fraction > 0) {
      if (task.effort) {
        const before = pointsByWorkspace.get(task.workspaceId) ?? 0;
        pointsByWorkspace.set(
          task.workspaceId,
          before + TASK_EFFORT_POINTS[task.effort] * fraction,
        );
      } else unmeasuredTaskIds.push(task.taskId);
    }
    if (
      holdsThisWeek &&
      task.waitingForDeveloper &&
      isUnfinished(task.status) &&
      task.startDate! <= ledger.weekEnd
    ) {
      waitingForDeveloperTaskIds.push(task.taskId);
    }
  }
  const workdays = eachDate(start, to).filter(
    (date) => ledger.weekdays.has(isoWeekday(date)) && !isPersonHoliday(ledger, date),
  );
  const available = workdays.filter((date) => !ledger.timeOff.has(date));
  const capacityPoints = ledger.dailyCapacity * available.length;
  const points = [...pointsByWorkspace.values()].reduce((sum, value) => sum + value, 0);
  return {
    points,
    pointsByWorkspace,
    capacityPoints,
    percent: toPercent(points, capacityPoints),
    onLeave: workdays.length > 0 && available.length === 0,
    unmeasuredTaskIds,
    waitingForDeveloperTaskIds,
  };
}

/**
 * The same load day by day, for Laporan Saya: Σ(points on that day) ÷ daily capacity (weekly
 * capacity ÷ the person's working days per week). A holiday stays in the list with its date in
 * `holidayDates`; time off is listed apart.
 */
export function computeDailyLoad(input: LoadInput): MyWorkLoad {
  const ledger = buildLoadLedger(input);
  const shares = new Map<string, { taskId: string; workspaceId: string; points: number }[]>();
  const unmeasured: string[] = [];
  for (const { task, shares: placed } of ledger.entries) {
    const inPeriod = placed.filter(([date]) => date >= input.from && date <= input.to);
    if (!inPeriod.length) continue;
    if (!task.effort) {
      unmeasured.push(task.taskId);
      continue;
    }
    for (const [date, part] of inPeriod) {
      const list = shares.get(date) ?? [];
      list.push({
        taskId: task.taskId,
        workspaceId: task.workspaceId,
        points: TASK_EFFORT_POINTS[task.effort] * part,
      });
      shares.set(date, list);
    }
  }

  const days: MyWorkLoadDay[] = [];
  const timeOffDates: string[] = [];
  const holidayDates: string[] = [];
  for (const date of eachDate(input.from, input.to)) {
    if (!ledger.weekdays.has(isoWeekday(date))) continue;
    if (input.timeOff.has(date)) {
      timeOffDates.push(date);
      continue;
    }
    if (isPersonHoliday(ledger, date)) holidayDates.push(date);
    const list = shares.get(date) ?? [];
    const byWorkspace = new Map<string, number>();
    for (const share of list) {
      byWorkspace.set(share.workspaceId, (byWorkspace.get(share.workspaceId) ?? 0) + share.points);
    }
    const totalPercent = toPercent(
      list.reduce((sum, share) => sum + share.points, 0),
      ledger.dailyCapacity,
    );
    days.push({
      date,
      segments: [...byWorkspace].map(([workspaceId, points]) => ({
        workspaceId,
        percent: toPercent(points, ledger.dailyCapacity),
      })),
      totalPercent,
      causeTaskIds:
        totalPercent > 100
          ? [...list].sort((a, b) => b.points - a.points).map((share) => share.taskId)
          : [],
    });
  }

  return {
    today: input.today,
    weeklyCapacityPoints: input.weeklyCapacityPoints,
    capacitySource: input.capacitySource,
    dailyCapacityPoints: Math.round(ledger.dailyCapacity * 100) / 100,
    days,
    unmeasuredTaskIds: unmeasured,
    waitingForDeveloperTaskIds: loadInWindow(ledger, input.from, input.to)
      .waitingForDeveloperTaskIds,
    returnedTaskIds:
      input.to >= input.today
        ? input.tasks.filter((task) => task.returnedByQa).map((task) => task.taskId)
        : [],
    timeOffDates,
    holidayDates,
  };
}
