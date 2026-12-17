import React from 'react';
import { RotateCcw } from 'lucide-react';
import type { WorkQueueBucket } from '@qlick/contracts';
import { DUE_FILTER_OPTIONS, type DueFilter } from '../../../../lib/utils/workQueueFilters';
import { Button } from '../../atoms/Button';
import { Select } from '../../atoms/Select';
import { SearchInput } from '../../molecules/SearchInput';
import { bucketIcons, bucketLabels } from './workQueueConstants';

export interface WorkQueueToolbarProps {
  buckets: WorkQueueBucket[];
  totalItems: number;
  visibleCount: number;
  bucketFilter: string;
  dueFilter: DueFilter;
  priorityFilter: string;
  searchQuery: string;
  onBucketFilterChange: (value: string) => void;
  onDueFilterChange: (value: DueFilter) => void;
  onPriorityFilterChange: (value: string) => void;
  onSearchQueryChange: (value: string) => void;
  onResetFilters: () => void;
}

export const WorkQueueToolbar: React.FC<WorkQueueToolbarProps> = ({
  buckets,
  totalItems,
  visibleCount,
  bucketFilter,
  dueFilter,
  priorityFilter,
  searchQuery,
  onBucketFilterChange,
  onDueFilterChange,
  onPriorityFilterChange,
  onSearchQueryChange,
  onResetFilters,
}) => {
  const nonEmptyBuckets = buckets.filter((bucket) => bucket.total > 0);
  const hasActiveFilter =
    bucketFilter !== 'all' ||
    dueFilter !== 'all' ||
    priorityFilter !== 'all' ||
    searchQuery.trim().length > 0;

  return (
    <div className="space-y-2.5 rounded-2xl border border-stone-200/80 bg-white p-3 shadow-xs dark:border-stone-800 dark:bg-[#1C1A19]">
      {nonEmptyBuckets.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Filter cepat jenis pekerjaan"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              aria-pressed={bucketFilter === 'all'}
              onClick={() => onBucketFilterChange('all')}
              className={`inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7CB518] ${
                bucketFilter === 'all'
                  ? 'border-[#B1E743] bg-[#F1F9DC] text-[#141413] dark:border-[#B1E743]/50 dark:bg-[#253014] dark:text-[#B1E743]'
                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-[#1C1A19] dark:text-stone-300 dark:hover:bg-stone-800'
              }`}
            >
              <span>Semua</span>
              <span className="font-mono text-[11px] opacity-80">{totalItems}</span>
            </button>
            {nonEmptyBuckets.map((bucket) => {
              const active = bucketFilter === bucket.code;
              return (
                <button
                  key={bucket.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onBucketFilterChange(active ? 'all' : bucket.code)}
                  className={`inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7CB518] ${
                    active
                      ? 'border-[#B1E743] bg-[#F1F9DC] text-[#141413] dark:border-[#B1E743]/50 dark:bg-[#253014] dark:text-[#B1E743]'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-[#1C1A19] dark:text-stone-300 dark:hover:bg-stone-800'
                  }`}
                >
                  {bucketIcons[bucket.code]}
                  <span>{bucketLabels[bucket.code]}</span>
                  <span className="font-mono text-[11px] opacity-80">{bucket.total}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
            <span>
              {visibleCount === totalItems
                ? `${totalItems} item`
                : `${visibleCount} dari ${totalItems} item`}
            </span>
            {hasActiveFilter && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onResetFilters}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Reset filter
              </Button>
            )}
          </div>
        </div>
      )}

      <div className="grid w-full gap-2 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <SearchInput
          value={searchQuery}
          onChange={(event) => onSearchQueryChange(event.target.value)}
          onClear={() => onSearchQueryChange('')}
          placeholder="Cari judul, alasan, atau tindakan"
          aria-label="Cari antrean kerja"
        />
        <Select
          value={bucketFilter}
          onChange={(event) => onBucketFilterChange(event.target.value)}
          aria-label="Filter antrean kerja berdasarkan jenis pekerjaan"
        >
          <option value="all">Semua jenis pekerjaan</option>
          {nonEmptyBuckets.map((bucket) => (
            <option key={bucket.code} value={bucket.code}>
              {bucketLabels[bucket.code]}
            </option>
          ))}
        </Select>
        <Select
          value={dueFilter}
          onChange={(event) => onDueFilterChange(event.target.value as DueFilter)}
          aria-label="Filter antrean kerja berdasarkan tenggat"
        >
          {DUE_FILTER_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
        <Select
          value={priorityFilter}
          onChange={(event) => onPriorityFilterChange(event.target.value)}
          aria-label="Filter antrean kerja berdasarkan prioritas"
        >
          <option value="all">Semua prioritas</option>
          <option value="urgent">Mendesak</option>
          <option value="high">Tinggi</option>
          <option value="medium">Sedang</option>
          <option value="low">Rendah</option>
        </Select>
      </div>
    </div>
  );
};
