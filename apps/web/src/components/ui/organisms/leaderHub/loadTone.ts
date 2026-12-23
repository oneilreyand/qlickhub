export type LoadTone = 'normal' | 'full' | 'over';

/** ROLE-WORKLOAD (ADR-056): above 100% someone needs help, above the safe limit there is no room. */
export const loadTone = (percent: number, safeLimit: number): LoadTone =>
  percent > 100 ? 'over' : percent > safeLimit ? 'full' : 'normal';

export const LOAD_TONE_TEXT: Record<LoadTone, string> = {
  normal: 'text-stone-900 dark:text-white',
  full: 'text-amber-700 dark:text-amber-400',
  over: 'text-rose-700 dark:text-rose-400',
};
