import React from 'react';
import { loadTone, type LoadTone } from './loadTone';

const TONE_BAR: Record<LoadTone, string> = {
  normal: 'bg-[#141413] dark:bg-stone-200',
  full: 'bg-amber-700 dark:bg-amber-500',
  over: 'bg-rose-700 dark:bg-rose-500',
};

const TONE_WORDS: Record<LoadTone, string> = {
  normal: '',
  full: ', di atas batas aman',
  over: ', melebihi kapasitas',
};

export interface LoadMeterProps {
  /** e.g. "Beban Bayu minggu ini". */
  label: string;
  percent: number;
  safeLimit: number;
  className?: string;
}

/** A percent of capacity with the safe limit marked on the bar. */
export const LoadMeter: React.FC<LoadMeterProps> = ({
  label,
  percent,
  safeLimit,
  className = '',
}) => {
  const tone = loadTone(percent, safeLimit);
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(percent, 100)}
      aria-valuetext={`${percent}% dari kapasitas, batas aman ${safeLimit}%${TONE_WORDS[tone]}`}
      className={`relative h-2 rounded-full bg-stone-100 dark:bg-stone-800 ${className}`}
    >
      <div
        className={`h-full rounded-full ${TONE_BAR[tone]}`}
        style={{ width: `${Math.min(percent, 100)}%` }}
      />
      <span
        aria-hidden="true"
        className="absolute -inset-y-0.5 w-0.5 bg-stone-500 ring-1 ring-white dark:bg-stone-400 dark:ring-[#1C1A19]"
        style={{ left: `${safeLimit}%` }}
      />
    </div>
  );
};
