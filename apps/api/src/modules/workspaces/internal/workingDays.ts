import { DAY_MS, isoDate } from '../../../utils/dateUtils.js';

/**
 * WORK-FOUNDATION P2 (ADR-044, AC-2.4): pure working-day arithmetic on ISO dates (`YYYY-MM-DD`).
 * Dates are calendar dates of the Workspace, so all arithmetic is done in UTC to avoid DST shifts.
 */
export interface WorkingDayCalendar {
  /** ISO weekdays, 1 = Monday … 7 = Sunday. */
  workingDays: readonly number[];
  /** Holiday dates as `YYYY-MM-DD`. */
  holidays: ReadonlySet<string>;
}

function toUtc(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

export function isoWeekday(date: string): number {
  const day = new Date(toUtc(date)).getUTCDay();
  return day === 0 ? 7 : day;
}

export function isWorkingDay(date: string, calendar: WorkingDayCalendar): boolean {
  return calendar.workingDays.includes(isoWeekday(date)) && !calendar.holidays.has(date);
}

/** Inclusive count of working days between two dates; 0 when `end` is before `start`. */
export function countWorkingDays(start: string, end: string, calendar: WorkingDayCalendar): number {
  const from = toUtc(start);
  const to = toUtc(end);
  if (Number.isNaN(from) || Number.isNaN(to) || to < from) return 0;
  let count = 0;
  for (let time = from; time <= to; time += DAY_MS) {
    if (isWorkingDay(isoDate(time), calendar)) count += 1;
  }
  return count;
}

/** Building a formatter costs far more than using it, and only a few time zones are ever used. */
const formatters = new Map<string, Intl.DateTimeFormat>();

/** Calendar date "today" in the Workspace time zone. */
export function todayInTimeZone(timeZone: string, now: Date = new Date()): string {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    // en-CA formats as YYYY-MM-DD.
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter.format(now);
}
