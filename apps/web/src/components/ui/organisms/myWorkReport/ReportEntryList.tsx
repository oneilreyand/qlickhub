import React, { useState } from 'react';
import { Button } from '../../atoms/Button';
import type { ReportEntryView, ReportTarget } from './types';
import { ReportPill } from './ReportPill';
import { ReportPanel } from './ReportPanel';

/** Rows shown before "Tampilkan n lainnya", so the page stays scannable. */
const VISIBLE_ENTRIES = 5;

const OUTCOME_CLASS = {
  good: 'text-emerald-700 dark:text-emerald-400',
  late: 'text-rose-700 dark:text-rose-400',
  neutral: 'text-stone-700 dark:text-stone-300',
} as const;

const Entry: React.FC<{
  entry: ReportEntryView;
  isFirst: boolean;
  onOpen: (target: ReportTarget) => void;
}> = ({ entry, isFirst, onOpen }) => (
  <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:gap-4">
    <div className="min-w-0 flex-1 space-y-1">
      <button
        type="button"
        onClick={() => onOpen(entry.target)}
        className="-my-1 block max-w-full py-1 text-left text-[15px] font-semibold text-stone-900 [overflow-wrap:anywhere] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B1E743] dark:text-white"
      >
        {entry.title}
      </button>
      <p className="text-[13px] text-stone-500 [overflow-wrap:anywhere] dark:text-stone-400">
        {entry.context}
      </p>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-stone-700 dark:text-stone-300">
        <ReportPill pill={entry.pill} />
        {entry.text && <span className="min-w-0 [overflow-wrap:anywhere]">{entry.text}</span>}
      </p>
      {entry.outcome && (
        <p className={`text-[13px] ${OUTCOME_CLASS[entry.outcome.tone]}`}>{entry.outcome.text}</p>
      )}
      {entry.quote && (
        <p className="mt-2 rounded-[10px] bg-stone-100 px-3 py-2 text-[13px] leading-[19px] text-stone-700 [overflow-wrap:anywhere] dark:bg-stone-800/70 dark:text-stone-300">
          <strong className="font-semibold">{entry.quote.label}:</strong> {entry.quote.text}
        </p>
      )}
    </div>
    {entry.actionLabel && (
      <Button
        variant={isFirst ? 'primary' : 'outline'}
        onClick={() => onOpen(entry.target)}
        aria-label={`${entry.actionLabel}: ${entry.title}`}
        className="w-full shrink-0 sm:w-auto"
      >
        {entry.actionLabel}
      </Button>
    )}
  </li>
);

export interface ReportEntryListProps {
  title: string;
  entries: ReportEntryView[];
  emptyText: string;
  onOpen: (target: ReportTarget) => void;
  children?: React.ReactNode;
}

export const ReportEntryList = React.forwardRef<HTMLElement, ReportEntryListProps>(
  ({ title, entries, emptyText, onOpen, children }, ref) => {
    const [showAll, setShowAll] = useState(false);
    const visible = showAll ? entries : entries.slice(0, VISIBLE_ENTRIES);
    const hidden = entries.length - visible.length;
    return (
      <ReportPanel ref={ref} title={title} count={entries.length} className="pb-2 sm:pb-3">
        {entries.length === 0 ? (
          <p className="my-3 rounded-xl bg-stone-50 px-4 py-6 text-center text-sm text-stone-500 dark:bg-stone-900/60 dark:text-stone-400">
            {emptyText}
          </p>
        ) : (
          <ul className="divide-y divide-stone-100 dark:divide-stone-800">
            {visible.map((entry, index) => (
              <Entry key={entry.id} entry={entry} isFirst={index === 0} onOpen={onOpen} />
            ))}
          </ul>
        )}
        {hidden > 0 && (
          <Button variant="outline" className="mb-3 w-full" onClick={() => setShowAll(true)}>
            Tampilkan {hidden} lainnya
          </Button>
        )}
        {children}
      </ReportPanel>
    );
  },
);
ReportEntryList.displayName = 'ReportEntryList';
