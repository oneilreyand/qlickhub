import React from 'react';
import type { ReportSummaryCard } from './types';
import { ReportPill } from './ReportPill';

/** Four numbers per role; each one leads to the list it counts. */
export const ReportSummaryCards: React.FC<{
  cards: ReportSummaryCard[];
  onSelect: (card: ReportSummaryCard) => void;
}> = ({ cards, onSelect }) => (
  <ul aria-label="Ringkasan" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
    {cards.map((card) => (
      <li key={card.key} className="min-w-0">
        <button
          type="button"
          onClick={() => onSelect(card)}
          className="flex h-full w-full flex-col items-start gap-2.5 rounded-2xl border border-stone-200/80 bg-white p-3 text-left sm:p-4 shadow-xs transition-colors hover:border-stone-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B1E743] dark:border-stone-800/80 dark:bg-[#1C1A19] dark:hover:border-stone-600"
        >
          <ReportPill pill={card.pill} />
          <span className="text-[32px] font-extrabold leading-none tabular-nums text-stone-900 dark:text-white">
            {card.value}
            {card.total !== null && (
              <span className="text-base font-semibold text-stone-500 dark:text-stone-400">
                {' '}
                dari {card.total}
              </span>
            )}
          </span>
          <span className="text-[13px] leading-snug text-stone-500 dark:text-stone-400">
            {card.hint}
          </span>
        </button>
      </li>
    ))}
  </ul>
);
