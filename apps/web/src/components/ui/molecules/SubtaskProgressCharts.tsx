import React, { useMemo } from 'react';
import { Bug, Code2, Cpu, Layers, ListTodo, Smartphone } from 'lucide-react';
import type { DeliveryArea, Task } from '@qlick/contracts';
import { calculateSubtaskScheduleHealth } from '../../../lib/utils/scheduleHealth';

export interface SubtaskProgressChartsProps {
  subtasks: Task[];
  selectedArea?: DeliveryArea | 'all';
  onSelectArea?: (area: DeliveryArea | 'all') => void;
}

interface AreaStat {
  key: DeliveryArea;
  label: string;
  shortLabel: string;
  total: number;
  done: number;
  delayed: number;
  percent: number;
  barClass: string;
  badgeClass: string;
  icon: React.ReactNode;
}

const AREA_META: Array<{
  key: DeliveryArea;
  label: string;
  shortLabel: string;
  barClass: string;
  badgeClass: string;
  icon: React.ReactNode;
}> = [
  {
    key: 'backend',
    label: 'Backend',
    shortLabel: 'BE',
    barClass: 'bg-amber-500 dark:bg-amber-400',
    badgeClass:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    icon: <Layers className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  {
    key: 'frontend',
    label: 'Frontend',
    shortLabel: 'FE',
    barClass: 'bg-sky-500 dark:bg-sky-400',
    badgeClass:
      'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    icon: <Code2 className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  {
    key: 'mobile',
    label: 'Mobile',
    shortLabel: 'MOB',
    barClass: 'bg-purple-500 dark:bg-purple-400',
    badgeClass:
      'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800',
    icon: <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  {
    key: 'fullstack',
    label: 'Fullstack',
    shortLabel: 'FS',
    barClass: 'bg-[#7CB518] dark:bg-[#B1E743]',
    badgeClass:
      'bg-[#F1F9DC] text-[#3F6212] border-[#B1E743]/50 dark:bg-[#253014] dark:text-[#B1E743] dark:border-[#B1E743]/40',
    icon: <Cpu className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  {
    key: 'qa',
    label: 'QA',
    shortLabel: 'QA',
    barClass: 'bg-emerald-500 dark:bg-emerald-400',
    badgeClass:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    icon: <Bug className="h-3.5 w-3.5" aria-hidden="true" />,
  },
];

/**
 * ClickUp-inspired compact analytics cards for Feature subtasks:
 * 1) Donut progress breakdown by execution status.
 * 2) Horizontal workload & progress bars per active delivery area.
 * Pure presentation derived from API-loaded subtask records (DATA-001).
 */
export const SubtaskProgressCharts: React.FC<SubtaskProgressChartsProps> = ({
  subtasks,
  selectedArea = 'all',
  onSelectArea,
}) => {
  const { total, done, inProgress, review, todo, canceled, percent, segments } = useMemo(() => {
    const count = subtasks.length;
    const doneCount = subtasks.filter((s) => s.status === 'done').length;
    const progressCount = subtasks.filter((s) => s.status === 'in_progress').length;
    const reviewCount = subtasks.filter(
      (s) => s.status === 'in_review' || s.status === 'changes_requested',
    ).length;
    const canceledCount = subtasks.filter((s) => s.status === 'canceled').length;
    const todoCount = Math.max(0, count - doneCount - progressCount - reviewCount - canceledCount);
    const pct = count > 0 ? Math.round((doneCount / count) * 100) : 0;

    const rawSegments = [
      {
        id: 'done',
        label: 'Selesai',
        value: doneCount,
        strokeClass: 'stroke-[#7CB518] dark:stroke-[#B1E743]',
        dotClass: 'bg-[#7CB518] dark:bg-[#B1E743]',
      },
      {
        id: 'in_progress',
        label: 'Dikerjakan',
        value: progressCount,
        strokeClass: 'stroke-sky-500 dark:stroke-sky-400',
        dotClass: 'bg-sky-500 dark:bg-sky-400',
      },
      {
        id: 'review',
        label: 'Review / Perbaikan',
        value: reviewCount,
        strokeClass: 'stroke-amber-500 dark:stroke-amber-400',
        dotClass: 'bg-amber-500 dark:bg-amber-400',
      },
      {
        id: 'todo',
        label: 'Belum',
        value: todoCount,
        strokeClass: 'stroke-stone-300 dark:stroke-stone-700',
        dotClass: 'bg-stone-300 dark:bg-stone-600',
      },
      ...(canceledCount > 0
        ? [
            {
              id: 'canceled',
              label: 'Dibatalkan',
              value: canceledCount,
              strokeClass: 'stroke-stone-400 dark:stroke-stone-600',
              dotClass: 'bg-stone-400 dark:bg-stone-500',
            },
          ]
        : []),
    ];

    return {
      total: count,
      done: doneCount,
      inProgress: progressCount,
      review: reviewCount,
      todo: todoCount,
      canceled: canceledCount,
      percent: pct,
      segments: rawSegments,
    };
  }, [subtasks]);

  const activeAreas = useMemo<AreaStat[]>(() => {
    const today = new Date();
    return AREA_META.map((meta) => {
      const items = subtasks.filter((s) => s.deliveryArea === meta.key);
      const areaDone = items.filter((s) => s.status === 'done').length;
      const areaDelayed = items.filter(
        (s) => calculateSubtaskScheduleHealth(s, today).status === 'delayed',
      ).length;
      return {
        ...meta,
        total: items.length,
        done: areaDone,
        delayed: areaDelayed,
        percent: items.length > 0 ? Math.round((areaDone / items.length) * 100) : 0,
      };
    }).filter((area) => area.total > 0);
  }, [subtasks]);

  if (total === 0) return null;

  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  let cumulativeFraction = 0;

  return (
    <div data-testid="subtask-progress-charts" className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
      {/* Card 1: Donut Progress Breakdown */}
      <section
        aria-label="Ringkasan progres subtask"
        className="flex items-center gap-4 rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-[#1C1A19]"
      >
        <div
          className="relative h-24 w-24 shrink-0"
          role="img"
          aria-label={`Progres subtask ${percent}% selesai, ${done} dari ${total} subtask`}
        >
          <svg viewBox="0 0 84 84" className="h-full w-full -rotate-90">
            <circle
              cx="42"
              cy="42"
              r={radius}
              fill="none"
              strokeWidth="10"
              className="stroke-stone-100 dark:stroke-stone-800"
            />
            {segments.map((seg) => {
              if (seg.value === 0) return null;
              const fraction = seg.value / total;
              const dashLength = fraction * circumference;
              const dashOffset = -cumulativeFraction * circumference;
              cumulativeFraction += fraction;
              return (
                <circle
                  key={seg.id}
                  cx="42"
                  cy="42"
                  r={radius}
                  fill="none"
                  strokeWidth="10"
                  strokeDasharray={`${dashLength} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  className={`${seg.strokeClass} transition-all duration-300`}
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-base font-extrabold leading-none text-stone-900 dark:text-stone-100">
              {percent}%
            </span>
            <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
              Selesai
            </span>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Status Subtask
            </h3>
            <span className="text-xs font-bold text-stone-900 dark:text-stone-100">
              {done}/{total}
            </span>
          </div>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
            <li className="flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 text-stone-600 dark:text-stone-300 truncate">
                <span className="h-2 w-2 rounded-full bg-[#7CB518] dark:bg-[#B1E743] shrink-0" />
                Selesai
              </span>
              <span className="font-mono font-bold text-stone-900 dark:text-stone-100">{done}</span>
            </li>
            <li className="flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 text-stone-600 dark:text-stone-300 truncate">
                <span className="h-2 w-2 rounded-full bg-sky-500 shrink-0" />
                Dikerjakan
              </span>
              <span className="font-mono font-bold text-stone-900 dark:text-stone-100">
                {inProgress}
              </span>
            </li>
            <li className="flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 text-stone-600 dark:text-stone-300 truncate">
                <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                Review
              </span>
              <span className="font-mono font-bold text-stone-900 dark:text-stone-100">
                {review}
              </span>
            </li>
            <li className="flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 text-stone-600 dark:text-stone-300 truncate">
                <span className="h-2 w-2 rounded-full bg-stone-400 dark:bg-stone-600 shrink-0" />
                Belum
              </span>
              <span className="font-mono font-bold text-stone-900 dark:text-stone-100">{todo}</span>
            </li>
            {canceled > 0 && (
              <li className="col-span-2 flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 text-stone-500 dark:text-stone-400">
                  <span className="h-2 w-2 rounded-full bg-stone-500 shrink-0" />
                  Dibatalkan
                </span>
                <span className="font-mono font-bold text-stone-700 dark:text-stone-300">
                  {canceled}
                </span>
              </li>
            )}
          </ul>
        </div>
      </section>

      {/* Card 2: Horizontal Bar Breakdown by Active Delivery Area */}
      <section
        aria-label="Beban dan progres per area"
        className="flex flex-col justify-between gap-2.5 rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-[#1C1A19]"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Progres per Area
          </h3>
          {selectedArea !== 'all' && onSelectArea && (
            <button
              type="button"
              onClick={() => onSelectArea('all')}
              className="text-xs font-semibold text-[#3F6212] hover:underline dark:text-[#B1E743]"
            >
              Reset filter
            </button>
          )}
        </div>

        {activeAreas.length > 0 ? (
          <div className="space-y-2">
            {activeAreas.map((area) => {
              const isSelected = selectedArea === area.key;
              return (
                <button
                  key={area.key}
                  type="button"
                  onClick={() => onSelectArea?.(isSelected ? 'all' : area.key)}
                  aria-pressed={isSelected}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7CB518] ${
                    isSelected
                      ? 'bg-[#F1F9DC]/80 ring-1 ring-[#7CB518]/50 dark:bg-[#253014]/80 dark:ring-[#B1E743]/40'
                      : 'hover:bg-stone-50 dark:hover:bg-stone-900/70'
                  }`}
                >
                  <span
                    className={`inline-flex w-20 shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-bold ${area.badgeClass}`}
                  >
                    {area.icon}
                    <span className="truncate">{area.label}</span>
                  </span>
                  <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                    <div
                      style={{ width: `${Math.max(area.percent, area.done > 0 ? 6 : 0)}%` }}
                      className={`h-full rounded-full transition-all duration-300 ${area.barClass}`}
                    />
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-xs">
                    {area.delayed > 0 && (
                      <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                        {area.delayed} telat
                      </span>
                    )}
                    <span className="w-8 text-right font-mono font-bold text-stone-800 dark:text-stone-200">
                      {area.done}/{area.total}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2 py-2 text-xs text-stone-500 dark:text-stone-400">
            <ListTodo className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Belum ada area delivery yang ditandai pada subtask.</span>
          </div>
        )}
      </section>
    </div>
  );
};
