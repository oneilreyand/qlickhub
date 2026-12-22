import React from 'react';
import type { ReportPill as ReportPillData } from './types';
import { REPORT_TONE_CLASS } from './labels';

export const ReportPill: React.FC<{ pill: ReportPillData; className?: string }> = ({
  pill,
  className = '',
}) => (
  <span
    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${REPORT_TONE_CLASS[pill.tone]} ${className}`}
  >
    {pill.label}
  </span>
);

export const EffortChip: React.FC<{ effort: string | null }> = ({ effort }) => (
  <span
    aria-label={effort ? `Effort ${effort}` : 'Effort belum diisi'}
    className="inline-grid h-6 min-w-6 place-items-center rounded-md bg-stone-100 px-1.5 text-[11px] font-bold text-stone-700 dark:bg-stone-800 dark:text-stone-200"
  >
    {effort ?? '—'}
  </span>
);
