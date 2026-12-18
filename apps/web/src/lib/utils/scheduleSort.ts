import type { Task, TaskScheduleHealthStatus } from '@qlick/contracts';
import type { TaskHubScheduleSort } from './taskHubQueryState';

/**
 * Urutan risiko memakai `scheduleHealth.status` dari backend apa adanya; UI tidak menghitung
 * keterlambatan sendiri (TASKHUB-SCHEDULE-CARDS).
 */
const RISK_ORDER: Record<TaskScheduleHealthStatus, number> = {
  delayed: 0,
  at_risk: 1,
  on_track: 2,
  unscheduled: 3,
  completed: 4,
};

const UNKNOWN_RISK = 5;

/** Tanggal kosong selalu di belakang; seri diputus judul agar urutan stabil. */
function compareDate(a: string | null | undefined, b: string | null | undefined): number {
  if (a && b) return a.localeCompare(b);
  if (a) return -1;
  if (b) return 1;
  return 0;
}

export function sortScheduleFeatures(tasks: Task[], sort: TaskHubScheduleSort): Task[] {
  return [...tasks].sort((a, b) => {
    const result =
      sort === 'risk'
        ? (a.scheduleHealth ? RISK_ORDER[a.scheduleHealth.status] : UNKNOWN_RISK) -
            (b.scheduleHealth ? RISK_ORDER[b.scheduleHealth.status] : UNKNOWN_RISK) ||
          compareDate(a.dueDate, b.dueDate)
        : sort === 'start'
          ? compareDate(a.startDate, b.startDate)
          : compareDate(a.dueDate, b.dueDate);
    return result !== 0 ? result : a.title.localeCompare(b.title, 'id');
  });
}
