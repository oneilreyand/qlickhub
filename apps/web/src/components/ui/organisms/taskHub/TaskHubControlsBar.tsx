import React from 'react';
import {
  Folder,
  Table as TableIcon,
  CalendarRange,
  KanbanSquare,
  Maximize2,
  Minimize2,
  ChevronsUpDown,
} from 'lucide-react';
import { AnimatedCounter } from '../../atoms/AnimatedCounter';
import { SearchInput } from '../../molecules/SearchInput';
import { DateRange, DateRangePicker } from '../../molecules/DateRangePicker';
import { Button } from '../../atoms/Button';
import { Select } from '../../atoms/Select';
import type { TaskCollectionGroupBy } from '../TaskCollection';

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
  groupBy?: TaskCollectionGroupBy;
  onGroupByChange?: (mode: TaskCollectionGroupBy) => void;
  isAllCollapsed?: boolean;
  onToggleCollapseAll?: () => void;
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
  groupBy,
  onGroupByChange,
  isAllCollapsed = false,
  onToggleCollapseAll,
  isExpanded = false,
  onToggleExpand,
  involvementFilter = 'all',
  onInvolvementFilterChange,
}) => {
  return (
    <div className="space-y-2.5">
      {/* Row 1: Underline view tabs + compact folder scope + involvement toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200/80 pb-0 dark:border-stone-800">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <div role="tablist" aria-label="Tampilan Task Hub" className="flex items-center gap-0.5">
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
                  : 'border-transparent text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white'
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
                  : 'border-transparent text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white'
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
              leftIcon={
                <CalendarRange className="h-3.5 w-3.5 text-stone-500 dark:text-stone-400" />
              }
              className={`min-h-0 -mb-px rounded-none border-b-2 px-3 py-2 text-xs font-bold hover:bg-transparent dark:hover:bg-transparent ${
                viewMode === 'timeline'
                  ? 'border-[#B1E743] text-stone-900 dark:text-white'
                  : 'border-transparent text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white'
              }`}
            >
              Jadwal
            </Button>
          </div>

          <span
            className="hidden h-4 w-px bg-stone-200 dark:bg-stone-700 sm:inline-block"
            aria-hidden="true"
          />

          <div className="mb-1 flex min-w-0 items-center gap-1.5 rounded-lg bg-stone-100/80 px-2 py-1 text-xs dark:bg-stone-800/70">
            <Folder
              className="h-3.5 w-3.5 shrink-0 text-stone-500 dark:text-stone-400"
              aria-hidden="true"
            />
            <span className="sr-only">Cakupan Folder</span>
            <h2 className="max-w-[180px] truncate text-xs font-bold text-stone-800 dark:text-stone-100">
              {selectedFolderName}
            </h2>
            <span className="shrink-0 rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold text-stone-600 shadow-2xs dark:bg-stone-900 dark:text-stone-300">
              <AnimatedCounter value={visibleTasksCount} suffix=" Feature" />
            </span>
          </div>
        </div>

        <div className="mb-1 flex shrink-0 items-center gap-2">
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

          {onInvolvementFilterChange && (
            <div
              role="group"
              aria-label="Filter keterlibatan feature"
              className="flex shrink-0 items-center rounded-lg border border-stone-200/80 bg-stone-100 p-0.5 dark:border-stone-700/80 dark:bg-stone-800/80"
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
      </div>

      {/* Row 2: Compact ClickUp-style controls row */}
      <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {viewMode === 'table' && onGroupByChange && groupBy && (
          <div className="w-full shrink-0 sm:w-[158px]">
            <Select
              id="task-group-by"
              aria-label="Kelompokkan Feature berdasarkan"
              value={groupBy}
              onChange={(event) => onGroupByChange(event.target.value as TaskCollectionGroupBy)}
              className="h-9 w-full py-1 text-xs font-semibold"
            >
              <option value="status">Group by: Status</option>
              <option value="folder">Group by: Folder</option>
              <option value="priority">Group by: Prioritas</option>
            </Select>
          </div>
        )}

        {onPriorityFilterChange && (
          <div className="w-full shrink-0 sm:w-36">
            <Select
              id="task-priority-filter"
              aria-label="Filter task berdasarkan prioritas"
              value={priorityFilter}
              onChange={(event) => onPriorityFilterChange(event.target.value)}
              className="h-9 w-full py-1 text-xs font-semibold"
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
            className="h-9 w-full py-1 text-xs font-semibold"
          >
            {statusFilters.map((status) => (
              <option key={status.value} value={status.value}>
                {status.value === 'ALL' ? 'Semua status' : status.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="w-full shrink-0 sm:w-44">
          <DateRangePicker
            value={dateRange}
            onChange={onDateRangeChange}
            placeholder="Rentang"
            className="w-full"
          />
        </div>

        <div className="min-w-0 flex-1 sm:min-w-[180px]">
          <SearchInput
            aria-label="Filter feature"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            onClear={onSearchClear}
            placeholder="Cari feature berdasarkan ID atau judul..."
          />
        </div>

        {viewMode === 'table' && onToggleCollapseAll && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleCollapseAll}
            leftIcon={<ChevronsUpDown className="h-3.5 w-3.5" />}
            aria-label={isAllCollapsed ? 'Buka semua grup status' : 'Tutup semua grup status'}
            className="min-h-9 shrink-0 rounded-xl px-3 text-xs font-semibold"
          >
            {isAllCollapsed ? 'Buka Semua' : 'Tutup Semua'}
          </Button>
        )}
      </div>
    </div>
  );
};
