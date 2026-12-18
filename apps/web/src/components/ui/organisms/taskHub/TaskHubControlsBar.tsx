import React from 'react';
import {
  Folder,
  Table as TableIcon,
  CalendarRange,
  KanbanSquare,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { AnimatedCounter } from '../../atoms/AnimatedCounter';
import { SearchInput } from '../../molecules/SearchInput';
import { DateRange, DateRangePicker } from '../../molecules/DateRangePicker';
import { Button } from '../../atoms/Button';
import { Select } from '../../atoms/Select';

interface TaskHubControlsBarProps {
  selectedFolderName: string;
  visibleTasksCount: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchClear: () => void;
  viewMode: 'table' | 'kanban' | 'timeline';
  onViewModeChange: (mode: 'table' | 'kanban' | 'timeline') => void;
  dateRange: DateRange | undefined;
  onDateRangeChange: (range: DateRange | undefined) => void;
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
  statusFilters: { label: string; value: string }[];
  priorityFilter?: string;
  onPriorityFilterChange?: (priority: string) => void;
  priorityFilters?: { label: string; value: string }[];
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  involvementFilter?: 'all' | 'mine';
  onInvolvementFilterChange?: (filter: 'all' | 'mine') => void;
}

export const TaskHubControlsBar: React.FC<TaskHubControlsBarProps> = ({
  selectedFolderName,
  visibleTasksCount,
  searchQuery,
  onSearchChange,
  onSearchClear,
  viewMode,
  onViewModeChange,
  dateRange,
  onDateRangeChange,
  statusFilter,
  onStatusFilterChange,
  statusFilters,
  priorityFilter = 'ALL',
  onPriorityFilterChange,
  priorityFilters = [
    { label: 'Semua prioritas', value: 'ALL' },
    { label: 'Mendesak', value: 'urgent' },
    { label: 'Tinggi', value: 'high' },
    { label: 'Sedang', value: 'medium' },
    { label: 'Rendah', value: 'low' },
  ],
  isExpanded = false,
  onToggleExpand,
  involvementFilter = 'all',
  onInvolvementFilterChange,
}) => {
  return (
    <div className="space-y-3">
      {/* Active Folder Scope Header Banner */}
      <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-amber-200/70 bg-amber-50 text-amber-600 dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-400">
            <Folder className="h-4 w-4" />
          </div>
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Cakupan Folder
            </span>
            <h2 className="truncate text-sm font-extrabold text-stone-900 dark:text-stone-100 sm:text-base">
              {selectedFolderName}
            </h2>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 text-xs font-semibold text-stone-500 dark:text-stone-400">
          {viewMode === 'timeline' && onToggleExpand && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={onToggleExpand}
              className={`min-h-0 rounded-lg border px-2.5 py-1 text-xs font-bold transition-all ${
                isExpanded
                  ? 'border-[#B1E743]/40 bg-[#B1E743]/20 text-[#141413] shadow-xs hover:bg-[#B1E743]/30 dark:border-[#B1E743]/40 dark:bg-[#B1E743]/20 dark:text-[#B1E743]'
                  : 'border-stone-200/80 bg-stone-100 text-stone-600 hover:bg-stone-200/70 dark:border-stone-700/80 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700'
              }`}
              title={
                isExpanded
                  ? 'Kembalikan timeline ke lebar normal'
                  : 'Buka timeline selebar layar dan sembunyikan sidebar'
              }
              aria-label={isExpanded ? 'Timeline lebar normal' : 'Buka timeline selebar layar'}
            >
              <span className="inline-flex items-center gap-1.5">
                {isExpanded ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5 text-[#141413] dark:text-[#B1E743]" />
                    <span className="hidden sm:inline">Lebar Normal</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5 text-stone-600 dark:text-stone-400" />
                    <span className="hidden sm:inline">Lebar Penuh</span>
                  </>
                )}
              </span>
            </Button>
          )}

          <span className="inline-flex items-center rounded-full border border-stone-200/70 bg-stone-100 px-2.5 py-0.5 text-xs font-bold text-stone-700 dark:border-stone-700/70 dark:bg-stone-800 dark:text-stone-300">
            <AnimatedCounter value={visibleTasksCount} suffix=" Feature" />
          </span>
        </div>
      </div>

      {/* ClickUp-style underline view tabs + involvement scope */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-stone-200 dark:border-stone-800">
        <div role="tablist" aria-label="Tampilan Task Hub" className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onViewModeChange('table')}
            aria-pressed={viewMode === 'table'}
            role="tab"
            aria-selected={viewMode === 'table'}
            leftIcon={<TableIcon className="h-3.5 w-3.5" />}
            className={`min-h-0 -mb-px rounded-none border-b-2 px-3 py-2 text-xs font-bold hover:bg-transparent dark:hover:bg-transparent ${
              viewMode === 'table'
                ? 'border-[#B1E743] text-stone-900 dark:text-white'
                : 'border-transparent text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white'
            }`}
          >
            Daftar
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onViewModeChange('kanban')}
            aria-pressed={viewMode === 'kanban'}
            role="tab"
            aria-selected={viewMode === 'kanban'}
            leftIcon={<KanbanSquare className="h-3.5 w-3.5" />}
            className={`min-h-0 -mb-px rounded-none border-b-2 px-3 py-2 text-xs font-bold hover:bg-transparent dark:hover:bg-transparent ${
              viewMode === 'kanban'
                ? 'border-[#B1E743] text-stone-900 dark:text-white'
                : 'border-transparent text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white'
            }`}
          >
            Kanban
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onViewModeChange('timeline')}
            aria-label="Jadwal Feature"
            title="Lihat parent Feature per folder dan buka untuk melihat Subtask setiap peran"
            aria-pressed={viewMode === 'timeline'}
            role="tab"
            aria-selected={viewMode === 'timeline'}
            leftIcon={<CalendarRange className="h-3.5 w-3.5 text-amber-500" />}
            className={`min-h-0 -mb-px rounded-none border-b-2 px-3 py-2 text-xs font-bold hover:bg-transparent dark:hover:bg-transparent ${
              viewMode === 'timeline'
                ? 'border-[#B1E743] text-stone-900 dark:text-white'
                : 'border-transparent text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white'
            }`}
          >
            Jadwal
          </Button>
        </div>

        {/* Involvement Scope Toggle: Semua Feature vs Melibatkan Saya */}
        {onInvolvementFilterChange && (
          <div
            role="group"
            aria-label="Filter keterlibatan feature"
            className="mb-1.5 flex shrink-0 items-center rounded-lg border border-stone-200/80 bg-stone-100 p-0.5 dark:border-stone-700/80 dark:bg-stone-800/80"
          >
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onInvolvementFilterChange('all')}
              aria-pressed={involvementFilter === 'all'}
              className={`min-h-0 rounded-md px-2.5 py-1 text-xs font-bold transition-all ${
                involvementFilter === 'all'
                  ? 'bg-white text-stone-900 shadow-xs hover:bg-white dark:bg-stone-900 dark:text-white dark:hover:bg-stone-900'
                  : 'text-stone-600 hover:bg-transparent hover:text-stone-900 dark:text-stone-400 dark:hover:bg-transparent dark:hover:text-white'
              }`}
            >
              Semua Feature
            </Button>
            <Button
              type="button"
              size="sm"
              variant={involvementFilter === 'mine' ? 'primary' : 'ghost'}
              onClick={() => onInvolvementFilterChange('mine')}
              aria-label="Filter Feature yang melibatkan saya"
              aria-pressed={involvementFilter === 'mine'}
              className={`min-h-0 rounded-md px-2.5 py-1 text-xs font-bold transition-all ${
                involvementFilter === 'mine'
                  ? 'shadow-xs'
                  : 'text-stone-600 hover:bg-transparent hover:text-stone-900 dark:text-stone-400 dark:hover:bg-transparent dark:hover:text-white'
              }`}
            >
              Melibatkan Saya
            </Button>
          </div>
        )}
      </div>

      {/* Compact single-line filter row */}
      <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center xl:flex-nowrap">
        <div className="min-w-0 flex-1 sm:min-w-[220px]">
          <SearchInput
            aria-label="Filter feature"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            onClear={onSearchClear}
            placeholder="Cari feature berdasarkan ID atau judul..."
          />
        </div>
        <div className="w-full shrink-0 sm:w-52">
          <DateRangePicker
            value={dateRange}
            onChange={onDateRangeChange}
            placeholder="Rentang khusus"
            className="w-full"
          />
        </div>
        {onPriorityFilterChange && (
          <div className="w-full shrink-0 sm:w-36">
            <Select
              id="task-priority-filter"
              aria-label="Filter task berdasarkan prioritas"
              value={priorityFilter}
              onChange={(event) => onPriorityFilterChange(event.target.value)}
              className="w-full"
            >
              {priorityFilters.map((priority) => (
                <option key={priority.value} value={priority.value}>
                  {priority.value === 'ALL' ? 'Semua prioritas' : priority.label}
                </option>
              ))}
            </Select>
          </div>
        )}
        <div className="w-full shrink-0 sm:w-40">
          <Select
            id="task-status-filter"
            aria-label="Filter task berdasarkan status"
            value={statusFilter}
            onChange={(event) => onStatusFilterChange(event.target.value)}
            className="w-full"
          >
            {statusFilters.map((status) => (
              <option key={status.value} value={status.value}>
                {status.value === 'ALL' ? 'Semua status' : status.label}
              </option>
            ))}
          </Select>
        </div>
      </div>
    </div>
  );
};
