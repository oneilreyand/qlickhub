import type { ReportTone, WorkPunctuality } from './types';

export const PUNCTUALITY_ORDER: WorkPunctuality[] = [
  'on_time',
  'finished_late',
  'late',
  'at_risk',
  'waiting_on_others',
  'on_track',
  'unscheduled',
];

export const PUNCTUALITY_LABEL: Record<WorkPunctuality, string> = {
  on_time: 'Selesai tepat waktu',
  finished_late: 'Selesai telat',
  late: 'Telat',
  at_risk: 'Berisiko',
  waiting_on_others: 'Menunggu orang lain',
  on_track: 'Sesuai jadwal',
  unscheduled: 'Tanpa jadwal',
};

/** Shorter label used in table cells. */
export const PUNCTUALITY_SHORT_LABEL: Record<WorkPunctuality, string> = {
  ...PUNCTUALITY_LABEL,
  on_time: 'Tepat waktu',
};

export const PUNCTUALITY_TONE: Record<WorkPunctuality, ReportTone> = {
  on_time: 'good',
  finished_late: 'late',
  late: 'late',
  at_risk: 'risk',
  waiting_on_others: 'waiting',
  on_track: 'neutral',
  unscheduled: 'missing',
};

export const REPORT_TONE_CLASS: Record<ReportTone, string> = {
  late: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  risk: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  waiting: 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
  good: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  neutral: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  missing:
    'border border-dashed border-stone-400 text-stone-600 dark:border-stone-600 dark:text-stone-300',
};

/** Bar colours per workspace, in the order workspaces are listed. */
const WORKSPACE_SERIES_CLASS = [
  'bg-[#141413] dark:bg-stone-200',
  'bg-[#B1E743]',
  'bg-slate-400 dark:bg-slate-500',
  'bg-amber-400',
  'bg-sky-500',
];

export function workspaceSeriesClass(index: number): string {
  return WORKSPACE_SERIES_CLASS[index % WORKSPACE_SERIES_CLASS.length];
}
