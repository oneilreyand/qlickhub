import React, { useMemo, useState } from 'react';
import { CalendarDays, GanttChartSquare, LayoutGrid } from 'lucide-react';
import type { FolderTreeNode, Task } from '@qlick/contracts';
import { EmptyState } from '../../molecules/EmptyState';
import { Skeleton } from '../../atoms/Skeleton';
import { Select } from '../../atoms/Select';
import { TaskTimelineView } from '../TaskTimelineView';
import { ScheduleFeatureCard, type ScheduleFeatureCardMember } from './ScheduleFeatureCard';
import { sortScheduleFeatures } from '../../../../lib/utils/scheduleSort';
import type {
  TaskHubScheduleMode,
  TaskHubScheduleSort,
} from '../../../../lib/utils/taskHubQueryState';

interface TaskHubScheduleProps {
  tasks: Task[];
  folders?: FolderTreeNode[];
  isLoading: boolean;
  onSelect: (task: Task) => void;
  membersByUserId?: Record<string, ScheduleFeatureCardMember>;
  /** Mode dan urutan dikendalikan Task Hub agar tersimpan di URL; tanpa prop, state lokal. */
  scheduleMode?: TaskHubScheduleMode;
  onScheduleModeChange?: (mode: TaskHubScheduleMode) => void;
  scheduleSort?: TaskHubScheduleSort;
  onScheduleSortChange?: (sort: TaskHubScheduleSort) => void;
}

const EMPTY_MEMBERS: Record<string, ScheduleFeatureCardMember> = {};

export const TaskHubSchedule: React.FC<TaskHubScheduleProps> = ({
  tasks,
  folders = [],
  isLoading,
  onSelect,
  membersByUserId = EMPTY_MEMBERS,
  scheduleMode: controlledMode,
  onScheduleModeChange,
  scheduleSort: controlledSort,
  onScheduleSortChange,
}) => {
  const [localMode, setLocalMode] = useState<TaskHubScheduleMode>('gantt');
  const [localSort, setLocalSort] = useState<TaskHubScheduleSort>('due');
  const scheduleMode = controlledMode ?? localMode;
  const scheduleSort = controlledSort ?? localSort;
  const setScheduleMode = onScheduleModeChange ?? setLocalMode;
  const setScheduleSort = onScheduleSortChange ?? setLocalSort;
  const sortedTasks = useMemo(
    () => sortScheduleFeatures(tasks, scheduleSort),
    [tasks, scheduleSort],
  );

  if (isLoading) return <Skeleton variant="rectangular" className="h-72 rounded-2xl" />;
  if (!tasks.length) {
    return (
      <EmptyState
        icon={<CalendarDays className="h-6 w-6" />}
        title="Tidak ada jadwal Feature"
        illustration="tasks"
        description="Ubah filter atau pilih folder lain untuk melihat jadwal."
      />
    );
  }

  return (
    <section
      aria-label="Jadwal Feature"
      className="space-y-4 rounded-2xl bg-white dark:bg-[#1C1A19]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200/80 bg-stone-50/80 px-4 py-2.5 text-sm font-bold text-stone-800 dark:border-stone-800 dark:bg-stone-900/50 dark:text-stone-200">
        <span>Jadwal Feature ({tasks.length})</span>
        <div
          role="tablist"
          aria-label="Mode tampilan Jadwal"
          className="flex items-center gap-1 rounded-xl border border-stone-200/80 bg-stone-100 p-0.5 dark:border-stone-700 dark:bg-stone-800/80"
        >
          <button
            type="button"
            role="tab"
            aria-selected={scheduleMode === 'gantt'}
            onClick={() => setScheduleMode('gantt')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
              scheduleMode === 'gantt'
                ? 'bg-[#B1E743] text-[#141413] font-bold shadow-xs'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
            }`}
          >
            <GanttChartSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Timeline Gantt</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scheduleMode === 'cards'}
            onClick={() => setScheduleMode('cards')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
              scheduleMode === 'cards'
                ? 'bg-[#B1E743] text-[#141413] font-bold shadow-xs'
                : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ringkasan Kartu</span>
          </button>
        </div>
      </div>

      {scheduleMode === 'gantt' ? (
        <TaskTimelineView
          tasks={tasks}
          folders={folders}
          isLoading={isLoading}
          onSelect={onSelect}
        />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <label
              htmlFor="schedule-card-sort"
              className="text-xs font-semibold text-stone-600 dark:text-stone-300"
            >
              Urutkan
            </label>
            <div className="w-48">
              <Select
                id="schedule-card-sort"
                value={scheduleSort}
                onChange={(event) => setScheduleSort(event.target.value as TaskHubScheduleSort)}
              >
                <option value="due">Tenggat terdekat</option>
                <option value="risk">Paling berisiko</option>
                <option value="start">Tanggal mulai</option>
              </Select>
            </div>
          </div>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4">
            {sortedTasks.map((task) => (
              <li key={task.id} className="flex">
                <ScheduleFeatureCard
                  task={task}
                  folders={folders}
                  membersByUserId={membersByUserId}
                  onSelect={onSelect}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
