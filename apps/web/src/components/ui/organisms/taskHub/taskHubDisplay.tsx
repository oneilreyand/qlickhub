import React from 'react';
import { Calendar, Flag } from 'lucide-react';
import type { DeliveryArea, Task } from '@qlick/contracts';
import { Avatar } from '../../atoms/Avatar';
import { ProgressBar } from '../../atoms/ProgressBar';
import {
  AREA_BADGE_CLASSES,
  buildSubtaskAreaTooltip,
  formatCompactDateRange,
} from './taskHubUtils';

export const PicAvatarChip: React.FC<{
  pic: { name: string; label: string } | null;
  showName?: boolean;
}> = ({ pic, showName = false }) => {
  if (!pic) {
    return (
      <span className="text-xs text-stone-400 dark:text-stone-500" title="Belum ada PIC">
        —
      </span>
    );
  }

  return (
    <span className="inline-flex min-w-0 items-center gap-1.5" title={pic.label}>
      <Avatar
        name={pic.name}
        size="xs"
        className="bg-stone-200/90 text-stone-700 shadow-none ring-1 ring-white dark:bg-stone-700 dark:text-stone-100 dark:ring-stone-900"
      />
      {showName ? (
        <span className="max-w-[100px] truncate text-xs font-medium text-stone-700 dark:text-stone-300">
          {pic.name}
        </span>
      ) : (
        <span className="sr-only">{pic.label}</span>
      )}
    </span>
  );
};

export const PriorityFlag: React.FC<{ priority: Task['priority'] }> = ({ priority }) => {
  switch (priority) {
    case 'urgent':
      return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-rose-600 dark:text-rose-400">
          <Flag className="h-3 w-3 fill-rose-500 text-rose-500" aria-hidden="true" />
          Mendesak
        </span>
      );
    case 'high':
      return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-rose-600 dark:text-rose-400">
          <Flag className="h-3 w-3 fill-rose-500 text-rose-500" aria-hidden="true" />
          Tinggi
        </span>
      );
    case 'medium':
      return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-amber-600 dark:text-amber-400">
          <Flag className="h-3 w-3 fill-amber-400 text-amber-500" aria-hidden="true" />
          Sedang
        </span>
      );
    case 'low':
    default:
      return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-stone-500 dark:text-stone-400">
          <Flag className="h-3 w-3 fill-stone-400/70 text-stone-400" aria-hidden="true" />
          Rendah
        </span>
      );
  }
};

export const CompactScheduleLabel: React.FC<{
  startDate?: string | null;
  dueDate?: string | null;
}> = ({ startDate, dueDate }) => {
  const label = formatCompactDateRange(startDate, dueDate);
  if (!label) return null;
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-stone-500 dark:text-stone-400">
      <Calendar
        className="h-3 w-3 shrink-0 text-stone-400 dark:text-stone-500"
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
};

export const SubtaskAreaBadges: React.FC<{ summary?: Task['subtaskSummary'] }> = ({ summary }) => {
  if (!summary || summary.total === 0) return null;
  const rawItems: { key: DeliveryArea; label: string; completed: number; total: number }[] = [
    { key: 'backend', label: 'BE', ...summary.areas.backend },
    { key: 'frontend', label: 'FE', ...summary.areas.frontend },
    { key: 'qa', label: 'QA', ...summary.areas.qa },
    { key: 'mobile', label: 'MOB', ...summary.areas.mobile },
    { key: 'fullstack', label: 'FS', ...summary.areas.fullstack },
  ];
  const items = rawItems.filter((item) => item.total > 0);

  if (items.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1">
      {items.map((item) => (
        <span
          key={item.key}
          className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold ${AREA_BADGE_CLASSES[item.key]}`}
        >
          {item.label} {item.completed}/{item.total}
        </span>
      ))}
    </div>
  );
};

export const SubtaskProgressInline: React.FC<{
  summary?: Task['subtaskSummary'];
  showPercentOnly?: boolean;
}> = ({ summary, showPercentOnly = false }) => {
  if (!summary || summary.total === 0) return null;
  const pct = Math.round((summary.completed / summary.total) * 100);
  const progressVariant = pct > 0 ? 'emerald' : 'neutral';
  const areaTooltip = buildSubtaskAreaTooltip(summary);

  return (
    <div
      className="flex min-w-[120px] items-center gap-2 whitespace-nowrap"
      title={areaTooltip || `${summary.completed} dari ${summary.total} subtask selesai`}
    >
      <ProgressBar
        value={summary.completed}
        max={summary.total}
        showPercentage={false}
        variant={progressVariant}
        size="sm"
        className="flex-1 min-w-[56px]"
      />
      <span className="shrink-0 font-mono text-[11px] font-semibold text-stone-600 dark:text-stone-300">
        {showPercentOnly ? `${pct}%` : `${summary.completed}/${summary.total} (${pct}%)`}
      </span>
    </div>
  );
};
