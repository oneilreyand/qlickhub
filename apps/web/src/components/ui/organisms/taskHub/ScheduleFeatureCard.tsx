import React from 'react';
import { CalendarDays, Flag } from 'lucide-react';
import type {
  FolderTreeNode,
  SubtaskSummary,
  Task,
  TaskScheduleHealthStatus,
} from '@qlick/contracts';
import { Avatar } from '../../atoms/Avatar';
import { Badge } from '../../atoms/Badge';
import { FeaturePlanningStageBadge } from '../../molecules/FeaturePlanningStageBadge';
import { TaskStatusBadge } from '../../molecules/TaskStatusBadge';
import {
  TASK_PRIORITY_LABELS,
  formatDateRange,
  getAreaLabel,
  getFolderPath,
} from '../../../../lib/utils/featureDisplay';

export interface ScheduleFeatureCardMember {
  name: string;
  role?: string;
}

interface ScheduleFeatureCardProps {
  task: Task;
  folders: FolderTreeNode[];
  membersByUserId: Record<string, ScheduleFeatureCardMember>;
  onSelect: (task: Task) => void;
}

const HEALTH_BADGE: Record<TaskScheduleHealthStatus, 'passed' | 'review' | 'blocked' | 'neutral'> =
  {
    on_track: 'passed',
    at_risk: 'review',
    delayed: 'blocked',
    completed: 'passed',
    unscheduled: 'neutral',
  };

const HEALTH_BAR: Record<TaskScheduleHealthStatus, string> = {
  on_track: 'bg-[#B1E743] dark:bg-[#B1E743]',
  at_risk: 'bg-amber-500 dark:bg-amber-400',
  delayed: 'bg-rose-500 dark:bg-rose-400',
  completed: 'bg-emerald-500 dark:bg-emerald-400',
  unscheduled: 'bg-stone-400 dark:bg-stone-500',
};

const PRIORITY_TEXT: Record<string, string> = {
  urgent: 'text-rose-700 dark:text-rose-300',
  high: 'text-amber-700 dark:text-amber-300',
  medium: 'text-sky-700 dark:text-sky-300',
  low: 'text-stone-600 dark:text-stone-300',
};

const AREA_ORDER: Array<keyof SubtaskSummary['areas']> = [
  'backend',
  'frontend',
  'mobile',
  'fullstack',
  'qa',
];

/**
 * Kartu Jadwal Feature (TASKHUB-SCHEDULE-CARDS): tahap, jadwal dari backend, kemajuan per area,
 * PIC, dan status dalam satu tautan ke halaman Feature. Tidak menghitung keterlambatan sendiri.
 */
export const ScheduleFeatureCard: React.FC<ScheduleFeatureCardProps> = ({
  task,
  folders,
  membersByUserId,
  onSelect,
}) => {
  const summary = task.subtaskSummary;
  const total = summary?.total ?? task.subtasks?.length ?? 0;
  const completed =
    summary?.completed ?? task.subtasks?.filter((item) => item.status === 'done').length ?? 0;
  const progress = total ? Math.round((completed / total) * 100) : task.status === 'done' ? 100 : 0;
  const health = task.scheduleHealth;
  const folderPath = getFolderPath(folders, task.folderId);
  const folderLabel = folderPath.length ? folderPath[folderPath.length - 1] : 'Tanpa folder';
  const dateRange = formatDateRange(task.startDate, task.dueDate) || 'Belum ada tanggal';
  const pic = task.assigneeId ? membersByUserId[task.assigneeId] : undefined;
  const areas = summary
    ? AREA_ORDER.filter((area) => summary.areas[area].total > 0).map((area) => ({
        area,
        label: `${getAreaLabel(area)} ${summary.areas[area].completed}/${summary.areas[area].total}`,
        done: summary.areas[area].completed === summary.areas[area].total,
      }))
    : [];

  return (
    <button
      type="button"
      onClick={() => onSelect(task)}
      aria-label={`Buka Feature ${task.title}`}
      className="flex h-full w-full flex-col gap-3 rounded-2xl border border-stone-200/80 bg-white p-4 text-left transition hover:border-stone-300 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B1E743] dark:border-stone-800 dark:bg-[#1C1A19] dark:hover:border-stone-700"
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          <FeaturePlanningStageBadge task={task} />
          <span className="truncate text-xs text-stone-600 dark:text-stone-300">{folderLabel}</span>
        </span>
        <span
          className={`inline-flex shrink-0 items-center gap-1 text-xs font-semibold ${PRIORITY_TEXT[task.priority] ?? PRIORITY_TEXT.low}`}
        >
          <Flag className="h-3 w-3" aria-hidden="true" />
          {TASK_PRIORITY_LABELS[task.priority] ?? task.priority}
        </span>
      </span>

      <span className="line-clamp-2 min-h-[2.75rem] text-[15px] font-bold leading-snug text-stone-900 dark:text-white">
        {task.title}
      </span>

      <span className="flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1 font-semibold text-stone-700 dark:text-stone-200">
          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
          {dateRange}
        </span>
        {health && (
          <span title={health.reason}>
            <Badge variant={HEALTH_BADGE[health.status]} size="sm">
              {health.label}
            </Badge>
          </span>
        )}
      </span>

      <span className="flex flex-col gap-1.5">
        <span className="flex justify-between text-xs">
          <span className="font-semibold text-stone-700 dark:text-stone-200">
            {completed}/{total} subtask selesai
          </span>
          <span className="text-stone-600 dark:text-stone-300">{progress}%</span>
        </span>
        <span
          role="progressbar"
          aria-label={`Kemajuan ${task.title}`}
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="block h-1.5 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700"
        >
          <span
            className={`block h-full rounded-full ${HEALTH_BAR[health?.status ?? 'on_track']}`}
            style={{ width: `${progress}%` }}
          />
        </span>
        {areas.length > 0 && (
          <span className="flex flex-wrap gap-1.5" aria-label="Subtask selesai per area">
            {areas.map((item) => (
              <Badge key={item.area} variant={item.done ? 'passed' : 'neutral'} size="sm">
                {item.label}
              </Badge>
            ))}
          </span>
        )}
      </span>

      <span className="mt-auto flex w-full items-center justify-between gap-2 border-t border-stone-100 pt-2.5 text-xs dark:border-stone-800">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-stone-700 dark:text-stone-200">
          {pic ? (
            <>
              <Avatar name={pic.name} size="sm" />
              <span className="truncate">{pic.name}</span>
            </>
          ) : (
            <span className="text-stone-600 dark:text-stone-300">Belum ada PIC</span>
          )}
        </span>
        <TaskStatusBadge state={task.status} size="sm" />
      </span>
    </button>
  );
};
