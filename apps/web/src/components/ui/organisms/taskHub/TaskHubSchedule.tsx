import React, { useState } from 'react';
import { CalendarDays, ChevronRight, GanttChartSquare, LayoutGrid, ListTodo } from 'lucide-react';
import type { FolderTreeNode, Task } from '@qlick/contracts';
import { EmptyState } from '../../molecules/EmptyState';
import { Skeleton } from '../../atoms/Skeleton';
import { TaskTimelineView } from '../TaskTimelineView';

interface TaskHubScheduleProps {
  tasks: Task[];
  folders?: FolderTreeNode[];
  isLoading: boolean;
  onSelect: (task: Task) => void;
}

const formatDate = (date?: string | null) =>
  date
    ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(
        new Date(`${date}T00:00:00`),
      )
    : '—';

export const TaskHubSchedule: React.FC<TaskHubScheduleProps> = ({
  tasks,
  folders = [],
  isLoading,
  onSelect,
}) => {
  const [scheduleMode, setScheduleMode] = useState<'gantt' | 'cards'>('gantt');

  if (isLoading) return <Skeleton variant="rectangular" className="h-72 rounded-2xl" />;
  if (!tasks.length) {
    return (
      <EmptyState
        icon={<CalendarDays className="h-6 w-6" />}
        title="Tidak ada jadwal Feature"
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
        <div className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200/80 bg-white dark:divide-stone-800 dark:border-stone-800 dark:bg-[#1C1A19]">
          {tasks.map((task) => {
            const total = task.subtaskSummary?.total ?? task.subtasks?.length ?? 0;
            const completed =
              task.subtaskSummary?.completed ??
              task.subtasks?.filter((item) => item.status === 'done').length ??
              0;
            const progress = total
              ? Math.round((completed / total) * 100)
              : task.status === 'done'
                ? 100
                : 0;
            return (
              <button
                key={task.id}
                type="button"
                onClick={() => onSelect(task)}
                className="w-full p-5 text-left transition hover:bg-stone-50 focus:outline-none focus:ring-2 focus:ring-[#B1E743] focus:ring-inset dark:hover:bg-stone-800/50"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-bold text-stone-900 dark:text-white">
                      {task.title}
                    </h3>
                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-medium text-stone-500 dark:text-stone-400">
                      <span>Mulai: {formatDate(task.startDate)}</span>
                      <span>Tenggat: {formatDate(task.dueDate)}</span>
                    </div>
                    <div
                      className="mt-3 h-3 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700"
                      role="progressbar"
                      aria-label={`Kemajuan ${task.title}`}
                      aria-valuenow={progress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="h-full rounded-full bg-[#B1E743] transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <div className="mt-4 flex items-center gap-1.5 text-sm text-stone-500 dark:text-stone-400">
                      <ListTodo className="h-4 w-4" />
                      {total} subtask · {completed} selesai ({progress}%)
                    </div>
                  </div>
                  <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-stone-400 dark:text-stone-400" />
                </div>
                <span className="mt-5 block rounded-xl border border-stone-300 px-4 py-3 text-center text-sm font-semibold text-stone-700 dark:border-stone-700 dark:text-stone-200">
                  Lihat konteks Feature
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
