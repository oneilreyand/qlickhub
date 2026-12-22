import React from 'react';
import { ProgressBar } from '../../atoms/ProgressBar';
import type { CountOf } from './types';

/** "1 dari 3" with a bar; complete is green. */
export const ProgressCount: React.FC<{ value: CountOf; label?: string }> = ({ value, label }) => (
  <div className="min-w-[72px]">
    {label && <p className="text-[13px] text-stone-500 dark:text-stone-400">{label}</p>}
    {value.total === 0 ? (
      <p className="text-sm text-stone-500 dark:text-stone-400">Belum ada</p>
    ) : (
      <>
        <p className="mb-1 whitespace-nowrap text-sm tabular-nums text-stone-900 dark:text-stone-100">
          {value.done} dari {value.total}
        </p>
        <div aria-hidden="true">
          <ProgressBar
            value={value.done}
            max={value.total}
            showPercentage={false}
            size="sm"
            variant={value.done >= value.total ? 'emerald' : 'ink'}
          />
        </div>
      </>
    )}
  </div>
);
