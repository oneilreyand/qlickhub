import React from 'react';
import { FeaturePlanningStageBadge } from '../molecules/FeaturePlanningStageBadge';
import {
  ChevronDown,
  ChevronRight,
  Calendar,
  Folder,
  ChevronsUpDown,
  Flag,
  Plus,
} from 'lucide-react';
import type {
  Task,
  FolderTreeNode,
  TaskStatus,
  ParentTaskDeliveryTrace,
  DeliveryArea,
} from '@qlick/contracts';
import { Avatar } from '../atoms/Avatar';
import { Button } from '../atoms/Button';
import { Card } from '../atoms/Card';
import { ProgressBar } from '../atoms/ProgressBar';
import { Skeleton } from '../atoms/Skeleton';
import { stripMarkdown } from '../molecules/FormattedText';
import { TaskStatusBadge } from '../molecules/TaskStatusBadge';
import { DeliveryTraceSignal } from '../molecules/DeliveryTraceSignal';
import { ReleaseReadinessSignal } from '../molecules/ReleaseReadinessSignal';
import type { ReleaseReadinessStateMap } from '../../../lib/hooks/useReleaseReadinessMap';
import { isReleaseRelevantStage } from '../../../lib/utils/featureStages';

export type TaskCollectionGroupBy = 'status' | 'folder' | 'priority';

export interface TaskCollectionMemberInfo {
  name: string;
  role?: string;
}

export interface TaskDeliveryTraceRowState {
  trace: ParentTaskDeliveryTrace | null;
  isLoading: boolean;
  error: string | null;
  permissionDenied: boolean;
}

interface TaskCollectionProps {
  tasks: Task[];
  folders?: FolderTreeNode[];
  isLoading: boolean;
  error?: string | null;
  selectedTaskId?: string | null;
  deliveryTraceStateByTaskId?: Record<string, TaskDeliveryTraceRowState>;
  releaseReadinessStateByTaskId?: ReleaseReadinessStateMap;
  membersByUserId?: Record<string, TaskCollectionMemberInfo>;
  canCreateFeature?: boolean;
  onQuickCreateFeature?: (initialTitle?: string) => void;
  onSelect: (task: Task) => void;
}

const statusGroups: { status: TaskStatus; label: string }[] = [
  { status: 'todo', label: 'Belum Dikerjakan' },
  { status: 'in_progress', label: 'Sedang Dikerjakan' },
  { status: 'in_review', label: 'Dalam Review' },
  { status: 'done', label: 'Selesai' },
  { status: 'canceled', label: 'Dibatalkan' },
];

const priorityGroups: { priority: Task['priority']; label: string }[] = [
  { priority: 'urgent', label: 'Prioritas Mendesak' },
  { priority: 'high', label: 'Prioritas Tinggi' },
  { priority: 'medium', label: 'Prioritas Sedang' },
  { priority: 'low', label: 'Prioritas Rendah' },
];

const AREA_SHORT: Record<DeliveryArea, string> = {
  backend: 'BE',
  frontend: 'FE',
  mobile: 'MOB',
  fullstack: 'FS',
  qa: 'QA',
};

const AREA_BADGE_CLASSES: Record<DeliveryArea, string> = {
  backend:
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  frontend:
    'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  qa: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  mobile:
    'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
  fullstack:
    'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
};

const GROUP_ACCENTS: Record<string, { dot: string; borderLeft: string; pill: string }> = {
  todo: {
    dot: 'bg-stone-400 dark:bg-stone-500',
    borderLeft: 'border-l-stone-400 dark:border-l-stone-500',
    pill: 'bg-stone-100 text-stone-700 ring-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:ring-stone-700',
  },
  in_progress: {
    dot: 'bg-[#B1E743] dark:bg-[#B1E743]',
    borderLeft: 'border-l-[#B1E743] dark:border-l-[#B1E743]',
    pill: 'bg-[#F1F9DC] text-[#3F6212] ring-[#B1E743]/50 dark:bg-[#253014] dark:text-[#B1E743] dark:ring-[#B1E743]/40',
  },
  in_review: {
    dot: 'bg-amber-500 dark:bg-amber-400',
    borderLeft: 'border-l-amber-500 dark:border-l-amber-400',
    pill: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800',
  },
  done: {
    dot: 'bg-emerald-500 dark:bg-emerald-400',
    borderLeft: 'border-l-emerald-500 dark:border-l-emerald-400',
    pill: 'bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800',
  },
  canceled: {
    dot: 'bg-stone-300 dark:bg-stone-600',
    borderLeft: 'border-l-stone-300 dark:border-l-stone-600',
    pill: 'bg-stone-100 text-stone-600 ring-stone-200 dark:bg-stone-800 dark:text-stone-400 dark:ring-stone-700',
  },
  urgent: {
    dot: 'bg-rose-500 dark:bg-rose-400',
    borderLeft: 'border-l-rose-500 dark:border-l-rose-400',
    pill: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800',
  },
  high: {
    dot: 'bg-amber-500 dark:bg-amber-400',
    borderLeft: 'border-l-amber-500 dark:border-l-amber-400',
    pill: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800',
  },
  medium: {
    dot: 'bg-sky-500 dark:bg-sky-400',
    borderLeft: 'border-l-sky-500 dark:border-l-sky-400',
    pill: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-800',
  },
  low: {
    dot: 'bg-stone-400 dark:bg-stone-500',
    borderLeft: 'border-l-stone-400 dark:border-l-stone-500',
    pill: 'bg-stone-100 text-stone-700 ring-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:ring-stone-700',
  },
};

const DEFAULT_GROUP_ACCENT = {
  dot: 'bg-amber-500 dark:bg-amber-400',
  borderLeft: 'border-l-amber-400 dark:border-l-amber-500',
  pill: 'bg-white text-stone-700 ring-stone-200/80 dark:bg-stone-800 dark:text-stone-200 dark:ring-stone-700',
};

function getGroupAccent(key: string) {
  return GROUP_ACCENTS[key] ?? DEFAULT_GROUP_ACCENT;
}

function getPicInfo(
  task: Task,
  membersByUserId?: Record<string, TaskCollectionMemberInfo>,
  preferAssigneeOnly = false,
): { name: string; label: string } | null {
  if (!membersByUserId) return null;
  if (task.assigneeId && membersByUserId[task.assigneeId]) {
    const name = membersByUserId[task.assigneeId].name;
    return { name, label: `PIC: ${name}` };
  }
  if (!preferAssigneeOnly && task.reporterId && membersByUserId[task.reporterId]) {
    const name = membersByUserId[task.reporterId].name;
    return { name, label: `Pelapor: ${name}` };
  }
  return null;
}

function renderPicCell(pic: { name: string; label: string } | null, showName = false) {
  if (!pic) {
    return (
      <span className="text-xs text-stone-400 dark:text-stone-500" title="Belum ada PIC">
        —
      </span>
    );
  }

  return (
    <span className="inline-flex min-w-0 items-center gap-1.5" title={pic.label}>
      <Avatar name={pic.name} size="xs" />
      {showName ? (
        <span className="max-w-[92px] truncate text-xs font-medium text-stone-700 dark:text-stone-300">
          {pic.name}
        </span>
      ) : (
        <span className="sr-only">{pic.label}</span>
      )}
    </span>
  );
}

function isActivationKey(event: React.KeyboardEvent) {
  return event.key === 'Enter' || event.key === ' ';
}

function getPriorityBadge(priority: Task['priority']) {
  switch (priority) {
    case 'urgent':
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-700 dark:bg-rose-900/60 dark:text-rose-300 whitespace-nowrap shrink-0">
          <Flag className="h-3 w-3" aria-hidden="true" />
          Mendesak
        </span>
      );
    case 'high':
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700 dark:bg-amber-900/60 dark:text-amber-300 whitespace-nowrap shrink-0">
          <Flag className="h-3 w-3" aria-hidden="true" />
          Tinggi
        </span>
      );
    case 'medium':
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-700 dark:bg-blue-900/60 dark:text-blue-300 whitespace-nowrap shrink-0">
          <Flag className="h-3 w-3" aria-hidden="true" />
          Sedang
        </span>
      );
    case 'low':
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-2 py-0.5 text-xs font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300 whitespace-nowrap shrink-0">
          <Flag className="h-3 w-3" aria-hidden="true" />
          Rendah
        </span>
      );
  }
}

function buildFolderMap(nodes: FolderTreeNode[]): Map<string, string> {
  const map = new Map<string, string>();
  function traverse(items: FolderTreeNode[]) {
    for (const item of items) {
      map.set(item.id, item.name);
      if (item.children && item.children.length > 0) {
        traverse(item.children);
      }
    }
  }
  traverse(nodes);
  return map;
}

function renderSubtaskSummary(summary?: Task['subtaskSummary']) {
  if (!summary || summary.total === 0) return null;
  const pct = Math.round((summary.completed / summary.total) * 100);
  const progressVariant = pct >= 100 ? 'emerald' : pct > 0 ? 'brand' : 'neutral';

  return (
    <div className="min-w-[140px] space-y-1.5">
      <div className="flex items-center gap-2">
        <ProgressBar
          value={summary.completed}
          max={summary.total}
          showPercentage={false}
          variant={progressVariant}
          size="sm"
          className="flex-1 min-w-[64px]"
        />
        <span className="shrink-0 font-mono text-[11px] font-semibold text-stone-600 dark:text-stone-300">
          {summary.completed}/{summary.total} ({pct}%)
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1 text-[10px]">
        {summary.areas.backend.total > 0 && (
          <span
            title={`Backend: ${summary.areas.backend.completed} dari ${summary.areas.backend.total} selesai`}
            className={`cursor-help rounded border px-1.5 py-0.5 font-mono font-bold ${AREA_BADGE_CLASSES.backend}`}
          >
            BE {summary.areas.backend.completed}/{summary.areas.backend.total}
          </span>
        )}
        {summary.areas.frontend.total > 0 && (
          <span
            title={`Frontend: ${summary.areas.frontend.completed} dari ${summary.areas.frontend.total} selesai`}
            className={`cursor-help rounded border px-1.5 py-0.5 font-mono font-bold ${AREA_BADGE_CLASSES.frontend}`}
          >
            FE {summary.areas.frontend.completed}/{summary.areas.frontend.total}
          </span>
        )}
        {summary.areas.mobile.total > 0 && (
          <span
            title={`Mobile: ${summary.areas.mobile.completed} dari ${summary.areas.mobile.total} selesai`}
            className={`cursor-help rounded border px-1.5 py-0.5 font-mono font-bold ${AREA_BADGE_CLASSES.mobile}`}
          >
            MOB {summary.areas.mobile.completed}/{summary.areas.mobile.total}
          </span>
        )}
        {summary.areas.fullstack.total > 0 && (
          <span
            title={`Fullstack: ${summary.areas.fullstack.completed} dari ${summary.areas.fullstack.total} selesai`}
            className={`cursor-help rounded border px-1.5 py-0.5 font-mono font-bold ${AREA_BADGE_CLASSES.fullstack}`}
          >
            FS {summary.areas.fullstack.completed}/{summary.areas.fullstack.total}
          </span>
        )}
        {summary.areas.qa.total > 0 && (
          <span
            title={`Quality Assurance: ${summary.areas.qa.completed} dari ${summary.areas.qa.total} selesai`}
            className={`cursor-help rounded border px-1.5 py-0.5 font-mono font-bold ${AREA_BADGE_CLASSES.qa}`}
          >
            QA {summary.areas.qa.completed}/{summary.areas.qa.total}
          </span>
        )}
      </div>
    </div>
  );
}

export const TaskCollection: React.FC<TaskCollectionProps> = ({
  tasks,
  folders = [],
  isLoading,
  error,
  selectedTaskId,
  deliveryTraceStateByTaskId = {},
  releaseReadinessStateByTaskId,
  membersByUserId,
  canCreateFeature = false,
  onQuickCreateFeature,
  onSelect,
}) => {
  const folderMap = React.useMemo(() => buildFolderMap(folders), [folders]);
  const [groupBy, setGroupBy] = React.useState<TaskCollectionGroupBy>('status');
  const [collapsedGroups, setCollapsedGroups] = React.useState<Set<string>>(new Set());
  const [expandedFeatureIds, setExpandedFeatureIds] = React.useState<Set<string>>(new Set());
  const [quickTitle, setQuickTitle] = React.useState('');

  const handleQuickAddSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed || !onQuickCreateFeature) return;
    onQuickCreateFeature(trimmed);
    setQuickTitle('');
  };

  const groupedTasks = React.useMemo(() => {
    if (groupBy === 'priority') {
      return priorityGroups
        .map((group) => ({
          key: group.priority,
          label: group.label,
          tasks: tasks.filter((task) => task.priority === group.priority),
        }))
        .filter((group) => group.tasks.length > 0);
    }

    if (groupBy === 'folder') {
      const buckets = new Map<string, { key: string; label: string; tasks: Task[] }>();
      for (const task of tasks) {
        const key = task.folderId || '__unfiled__';
        const label = task.folderId ? folderMap.get(task.folderId) || 'Folder' : 'Tanpa Folder';
        const existing = buckets.get(key);
        if (existing) existing.tasks.push(task);
        else buckets.set(key, { key, label, tasks: [task] });
      }
      return Array.from(buckets.values()).sort((a, b) => {
        if (a.key === '__unfiled__') return 1;
        if (b.key === '__unfiled__') return -1;
        return a.label.localeCompare(b.label, 'id');
      });
    }

    return statusGroups
      .map((group) => ({
        key: group.status,
        label: group.label,
        tasks: tasks.filter((task) => task.status === group.status),
      }))
      .filter((group) => group.tasks.length > 0);
  }, [tasks, groupBy, folderMap]);

  const isAllCollapsed =
    groupedTasks.length > 0 && groupedTasks.every((group) => collapsedGroups.has(group.key));

  const toggleCollapseAll = () => {
    if (isAllCollapsed) {
      setCollapsedGroups(new Set());
    } else {
      setCollapsedGroups(new Set(groupedTasks.map((group) => group.key)));
    }
  };

  const toggleGroup = (key: string) => {
    setCollapsedGroups((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleNestedSubtasks = (featureId: string) => {
    setExpandedFeatureIds((current) => {
      const next = new Set(current);
      if (next.has(featureId)) next.delete(featureId);
      else next.add(featureId);
      return next;
    });
  };

  return (
    <div className="min-w-0 max-w-full space-y-3">
      {/* Group By + Collapse / Expand All Toolbar */}
      {!isLoading && !error && tasks.length > 0 && groupedTasks.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200/70 bg-stone-50/70 px-3 py-2 dark:border-stone-800 dark:bg-stone-900/40">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="text-xs text-stone-500 dark:text-stone-400 font-medium">
              <span className="font-bold text-stone-700 dark:text-stone-300">
                {groupedTasks.length}
              </span>{' '}
              {groupBy === 'status'
                ? 'grup status'
                : groupBy === 'folder'
                  ? 'grup folder'
                  : 'grup prioritas'}
            </div>
            <div
              role="group"
              aria-label="Kelompokkan Feature berdasarkan"
              className="flex items-center gap-0.5 rounded-lg border border-stone-200/80 bg-stone-100 p-0.5 dark:border-stone-700 dark:bg-stone-800/80"
            >
              {(
                [
                  ['status', 'Status'],
                  ['folder', 'Folder'],
                  ['priority', 'Prioritas'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={groupBy === mode}
                  onClick={() => {
                    setGroupBy(mode);
                    setCollapsedGroups(new Set());
                  }}
                  className={`rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                    groupBy === mode
                      ? 'bg-[#B1E743] text-[#141413] font-bold shadow-xs'
                      : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleCollapseAll}
            className="min-h-[34px] text-xs px-2.5 text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
            leftIcon={<ChevronsUpDown className="h-3.5 w-3.5" />}
            aria-label={isAllCollapsed ? 'Buka semua grup status' : 'Tutup semua grup status'}
          >
            {isAllCollapsed ? 'Buka Semua' : 'Tutup Semua'}
          </Button>
        </div>
      )}

      {/* Mobile Card List */}
      <div className="space-y-3 sm:hidden">
        {isLoading
          ? [1, 2, 3].map((id) => (
              <Card key={id} className="space-y-2 p-4">
                <Skeleton variant="text" className="h-4 w-1/3" />
                <Skeleton variant="text" className="h-4 w-3/4" />
              </Card>
            ))
          : groupedTasks.map((group) => {
              const isCollapsed = collapsedGroups.has(group.key);
              const accent = getGroupAccent(group.key);
              return (
                <section key={group.key} className="space-y-2">
                  <div
                    className={`flex items-center justify-between gap-2 rounded-xl border border-stone-200/80 border-l-4 bg-stone-100 px-3 py-1.5 dark:border-stone-800 dark:bg-stone-800 ${accent.borderLeft}`}
                  >
                    <button
                      type="button"
                      className="flex min-h-9 min-w-0 flex-1 items-center justify-between gap-2 text-left text-xs font-bold text-stone-700 dark:text-stone-200"
                      onClick={() => toggleGroup(group.key)}
                      aria-expanded={!isCollapsed}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${accent.dot}`}
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {group.label} ({group.tasks.length})
                        </span>
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
                      />
                    </button>
                    {canCreateFeature && onQuickCreateFeature && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Tambah Feature dari grup ${group.label}`}
                        onClick={() => onQuickCreateFeature('')}
                        className="min-h-8 shrink-0 px-2 text-[11px] font-bold text-stone-700 dark:text-stone-200"
                        leftIcon={<Plus className="h-3.5 w-3.5" />}
                      >
                        Tambah
                      </Button>
                    )}
                  </div>
                  {!isCollapsed &&
                    group.tasks.map((task) => {
                      const folderName = task.folderId
                        ? folderMap.get(task.folderId) || 'Folder'
                        : 'Tanpa Folder';
                      const deliveryTraceState = deliveryTraceStateByTaskId[task.id];
                      const nestedSubtasks = task.subtasks ?? [];
                      const isNestedExpanded = expandedFeatureIds.has(task.id);
                      const pic = getPicInfo(task, membersByUserId);
                      return (
                        <Card
                          key={task.id}
                          role="button"
                          tabIndex={0}
                          aria-label={`Lihat detail Task ${task.title}`}
                          onClick={() => onSelect(task)}
                          onKeyDown={(event) => {
                            if (isActivationKey(event)) {
                              event.preventDefault();
                              onSelect(task);
                            }
                          }}
                          className={`cursor-pointer space-y-3 border-l-4 p-4 transition hover:border-stone-400 focus:outline-none focus:ring-2 focus:ring-[#B1E743] dark:hover:border-stone-600 ${accent.borderLeft} ${
                            selectedTaskId === task.id ? 'bg-amber-50/10 dark:bg-amber-950/20' : ''
                          }`}
                        >
                          <div className="flex justify-between items-center gap-2">
                            <span className="font-mono text-xs font-bold text-stone-500 dark:text-stone-400 shrink-0">
                              {task.id.substring(0, 8)}
                            </span>
                            <TaskStatusBadge state={task.status} />
                          </div>
                          <p className="text-sm font-bold text-stone-900 dark:text-stone-100 leading-snug break-words">
                            {task.title}
                          </p>
                          {pic && (
                            <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300">
                              {renderPicCell(pic, true)}
                            </div>
                          )}
                          {renderSubtaskSummary(task.subtaskSummary)}
                          {nestedSubtasks.length > 0 && (
                            <div>
                              <button
                                type="button"
                                aria-expanded={isNestedExpanded}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleNestedSubtasks(task.id);
                                }}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
                              >
                                <ChevronRight
                                  className={`h-3.5 w-3.5 transition-transform ${isNestedExpanded ? 'rotate-90' : ''}`}
                                  aria-hidden="true"
                                />
                                <span>
                                  {isNestedExpanded ? 'Sembunyikan' : 'Lihat'}{' '}
                                  {nestedSubtasks.length} subtask
                                </span>
                              </button>
                              {isNestedExpanded && (
                                <ul className="mt-2 space-y-1.5 border-l-2 border-[#B1E743]/70 pl-3">
                                  {nestedSubtasks.map((sub) => (
                                    <li key={sub.id}>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onSelect(sub);
                                        }}
                                        className="flex w-full items-center justify-between gap-2 rounded-lg bg-stone-50/80 px-2.5 py-1.5 text-left text-xs hover:bg-stone-100 dark:bg-stone-900/60 dark:hover:bg-stone-800"
                                      >
                                        <span className="inline-flex min-w-0 items-center gap-1.5">
                                          {sub.deliveryArea && (
                                            <span
                                              className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold ${AREA_BADGE_CLASSES[sub.deliveryArea]}`}
                                            >
                                              {AREA_SHORT[sub.deliveryArea] ?? sub.deliveryArea}
                                            </span>
                                          )}
                                          <span className="truncate font-medium text-stone-800 dark:text-stone-200">
                                            {sub.title}
                                          </span>
                                        </span>
                                        <TaskStatusBadge state={sub.status} />
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                          <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400">
                            <span>Tahap</span>
                            <FeaturePlanningStageBadge task={task} />
                          </div>
                          <DeliveryTraceSignal
                            trace={deliveryTraceState?.trace}
                            isLoading={!deliveryTraceState || deliveryTraceState.isLoading}
                            error={deliveryTraceState?.error}
                            permissionDenied={deliveryTraceState?.permissionDenied}
                          />
                          {/* UXP-6 (F9): kesiapan rilis baru relevan mulai tahap Task. */}
                          {releaseReadinessStateByTaskId && isReleaseRelevantStage(task) && (
                            <ReleaseReadinessSignal
                              state={releaseReadinessStateByTaskId[task.id]}
                            />
                          )}
                          <div className="flex items-center justify-between gap-2 text-xs text-stone-600 dark:text-stone-400 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-stone-100 dark:bg-stone-800 font-medium text-stone-700 dark:text-stone-300 max-w-[180px] truncate text-xs">
                              <Folder className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                              <span className="truncate">{folderName}</span>
                            </span>
                            {getPriorityBadge(task.priority)}
                          </div>
                          {(task.startDate || task.dueDate) && (
                            <div className="flex items-center gap-1.5 text-xs text-stone-600 dark:text-stone-400 whitespace-nowrap">
                              <Calendar className="h-3.5 w-3.5 text-stone-400 shrink-0" />
                              <span>
                                {task.startDate || 'Bebas'} → {task.dueDate || 'Tanpa tenggat'}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center justify-end border-t border-stone-100 dark:border-stone-800 pt-2.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                            >
                              Lihat Detail
                            </Button>
                          </div>
                        </Card>
                      );
                    })}
                </section>
              );
            })}
        {!isLoading && tasks.length === 0 ? <Empty /> : null}
      </div>

      {/* Desktop Data Table View */}
      <div
        role="region"
        aria-label="Daftar Feature"
        tabIndex={0}
        className="relative hidden w-full max-w-full overflow-x-auto focus-visible:outline-2 focus-visible:outline-stone-900 dark:focus-visible:outline-brand-500 sm:block"
      >
        <table className="w-full text-left text-sm min-w-[780px]">
          <thead>
            <tr className="border-b border-stone-200 bg-stone-50/50 text-[11px] font-bold uppercase tracking-wider text-stone-600 dark:border-stone-800 dark:bg-stone-950/60 dark:text-stone-300">
              <th scope="col" className="py-3 px-3.5">
                Nama Feature &amp; Subtask
              </th>
              <th scope="col" className="py-3 px-3 whitespace-nowrap">
                Tahap
              </th>
              <th scope="col" className="py-3 px-3 whitespace-nowrap">
                PIC
              </th>
              <th scope="col" className="py-3 px-3 whitespace-nowrap">
                Jadwal
              </th>
              <th scope="col" className="py-3 px-3 whitespace-nowrap">
                Subtask
              </th>
              <th scope="col" className="py-3 px-3 whitespace-nowrap">
                Delivery &amp; Rilis
              </th>
              <th scope="col" className="py-3 px-3 whitespace-nowrap">
                Status &amp; Prioritas
              </th>
              <th scope="col" className="w-10 py-3 px-2">
                <span className="sr-only">Aksi</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
            {isLoading
              ? [1, 2, 3, 4].map((id) => (
                  <tr key={id}>
                    <td className="p-3.5" colSpan={8}>
                      <Skeleton variant="text" className="h-5 w-full" />
                    </td>
                  </tr>
                ))
              : groupedTasks.flatMap((group) => {
                  const isCollapsed = collapsedGroups.has(group.key);
                  const accent = getGroupAccent(group.key);
                  const taskRows = isCollapsed
                    ? []
                    : group.tasks.flatMap((task) => {
                        const folderName = task.folderId
                          ? folderMap.get(task.folderId) || 'Folder'
                          : 'Tanpa Folder';
                        const deliveryTraceState = deliveryTraceStateByTaskId[task.id];
                        const nestedSubtasks = task.subtasks ?? [];
                        const isNestedExpanded = expandedFeatureIds.has(task.id);
                        const pic = getPicInfo(task, membersByUserId);
                        const parentRow = (
                          <tr
                            key={task.id}
                            tabIndex={0}
                            onClick={() => onSelect(task)}
                            onKeyDown={(event) => {
                              if (isActivationKey(event)) {
                                event.preventDefault();
                                onSelect(task);
                              }
                            }}
                            className={`cursor-pointer transition hover:bg-stone-50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#B1E743] dark:hover:bg-stone-800/60 ${
                              selectedTaskId === task.id ? 'bg-stone-100 dark:bg-stone-800' : ''
                            }`}
                          >
                            <td
                              className={`border-l-4 py-3.5 px-3.5 max-w-xs md:max-w-sm ${
                                isNestedExpanded ? 'border-l-[#B1E743]' : 'border-l-transparent'
                              }`}
                            >
                              <div className="flex items-start gap-2">
                                {nestedSubtasks.length > 0 ? (
                                  <button
                                    type="button"
                                    aria-expanded={isNestedExpanded}
                                    aria-label={`${isNestedExpanded ? 'Tutup' : 'Buka'} subtask ${task.title}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleNestedSubtasks(task.id);
                                    }}
                                    className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-stone-200 bg-stone-50 text-stone-600 transition-colors hover:border-[#7CB518] hover:bg-[#F1F9DC] hover:text-[#141413] dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:border-[#B1E743] dark:hover:bg-[#253014] dark:hover:text-[#B1E743]"
                                  >
                                    <ChevronRight
                                      className={`h-3.5 w-3.5 transition-transform ${isNestedExpanded ? 'rotate-90' : ''}`}
                                      aria-hidden="true"
                                    />
                                  </button>
                                ) : (
                                  <span aria-hidden="true" className="w-6 shrink-0" />
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-mono text-[11px] font-semibold text-stone-400 dark:text-stone-500">
                                      {task.id.substring(0, 8)}
                                    </span>
                                    <span className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-1.5 py-0.5 text-[11px] font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                                      <Folder className="h-3 w-3 shrink-0 text-amber-500" />
                                      <span className="max-w-[140px] truncate">{folderName}</span>
                                    </span>
                                  </div>
                                  <p className="mt-0.5 font-bold text-stone-900 dark:text-stone-100 leading-snug break-words text-sm">
                                    {task.title}
                                  </p>
                                  {task.description && (
                                    <p className="text-xs text-stone-500 dark:text-stone-400 truncate max-w-xs mt-0.5">
                                      {stripMarkdown(task.description)}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-3 whitespace-nowrap">
                              <FeaturePlanningStageBadge task={task} />
                            </td>
                            <td className="py-3.5 px-3 whitespace-nowrap">{renderPicCell(pic)}</td>
                            <td className="py-3.5 px-3 whitespace-nowrap">
                              {task.startDate || task.dueDate ? (
                                <div className="flex flex-col gap-0.5 text-xs text-stone-700 dark:text-stone-300">
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar className="h-3 w-3 text-stone-400 shrink-0" />
                                    <span>{task.startDate || '—'}</span>
                                  </span>
                                  <span className="pl-4 font-semibold text-stone-900 dark:text-stone-100">
                                    → {task.dueDate || '—'}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-xs text-stone-400 dark:text-stone-500">
                                  —
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-3 min-w-[160px]">
                              {renderSubtaskSummary(task.subtaskSummary) ?? (
                                <span className="text-xs text-stone-400 dark:text-stone-500">
                                  —
                                </span>
                              )}
                            </td>
                            <td className="space-y-1.5 py-3.5 px-3 min-w-[180px]">
                              <DeliveryTraceSignal
                                trace={deliveryTraceState?.trace}
                                isLoading={!deliveryTraceState || deliveryTraceState.isLoading}
                                error={deliveryTraceState?.error}
                                permissionDenied={deliveryTraceState?.permissionDenied}
                              />
                              {releaseReadinessStateByTaskId && isReleaseRelevantStage(task) && (
                                <ReleaseReadinessSignal
                                  state={releaseReadinessStateByTaskId[task.id]}
                                />
                              )}
                            </td>
                            <td className="py-3.5 px-3 whitespace-nowrap">
                              <div className="flex flex-col items-start gap-1.5">
                                <TaskStatusBadge state={task.status} />
                                {getPriorityBadge(task.priority)}
                              </div>
                            </td>
                            <td className="py-3.5 px-2 text-right whitespace-nowrap">
                              <Button
                                variant="outline"
                                size="sm"
                                aria-label={`Lihat detail ${task.title}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelect(task);
                                }}
                              >
                                <ChevronRight className="h-3.5 w-3.5" />
                              </Button>
                            </td>
                          </tr>
                        );

                        if (!isNestedExpanded || nestedSubtasks.length === 0) {
                          return [parentRow];
                        }

                        const childRows = nestedSubtasks.map((sub, subIndex) => {
                          const isLast = subIndex === nestedSubtasks.length - 1;
                          const subPic = getPicInfo(sub, membersByUserId, true);
                          return (
                            <tr
                              key={`nested-${sub.id}`}
                              onClick={() => onSelect(sub)}
                              className="cursor-pointer bg-stone-50/50 transition hover:bg-[#F1F9DC]/40 dark:bg-stone-900/40 dark:hover:bg-[#253014]/40"
                            >
                              <td className="relative border-l-4 border-l-[#B1E743]/70 py-2 pl-9 pr-3.5">
                                <div className="relative flex items-center gap-2 pl-5 text-xs">
                                  <span
                                    aria-hidden="true"
                                    className={`absolute left-1.5 top-[-14px] w-px bg-stone-300 dark:bg-stone-700 ${
                                      isLast ? 'h-[26px]' : 'bottom-[-14px]'
                                    }`}
                                  />
                                  <span
                                    aria-hidden="true"
                                    className="absolute left-1.5 top-1/2 h-px w-2.5 bg-stone-300 dark:bg-stone-700"
                                  />
                                  {sub.deliveryArea && (
                                    <span
                                      className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold ${AREA_BADGE_CLASSES[sub.deliveryArea]}`}
                                    >
                                      {AREA_SHORT[sub.deliveryArea] ?? sub.deliveryArea}
                                    </span>
                                  )}
                                  <span className="font-semibold text-stone-800 dark:text-stone-200">
                                    {sub.title}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2 px-3 text-xs text-stone-400 dark:text-stone-500">
                                Subtask
                              </td>
                              <td className="py-2 px-3 whitespace-nowrap">
                                {renderPicCell(subPic)}
                              </td>
                              <td className="py-2 px-3 text-xs text-stone-500 dark:text-stone-400 whitespace-nowrap">
                                {sub.startDate || sub.dueDate
                                  ? `${sub.startDate || '—'} → ${sub.dueDate || '—'}`
                                  : '—'}
                              </td>
                              <td className="py-2 px-3 text-xs text-stone-400 dark:text-stone-500">
                                —
                              </td>
                              <td className="py-2 px-3 text-xs text-stone-400 dark:text-stone-500">
                                —
                              </td>
                              <td className="py-2 px-3 whitespace-nowrap">
                                <div className="flex flex-col items-start gap-1">
                                  <TaskStatusBadge state={sub.status} />
                                  {getPriorityBadge(sub.priority)}
                                </div>
                              </td>
                              <td className="py-2 px-2 text-right whitespace-nowrap">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  aria-label={`Buka subtask ${sub.title}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSelect(sub);
                                  }}
                                >
                                  <ChevronRight className="h-3.5 w-3.5" />
                                </Button>
                              </td>
                            </tr>
                          );
                        });

                        return [parentRow, ...childRows];
                      });
                  return [
                    <tr
                      key={`${group.key}-header`}
                      className="bg-stone-100/80 dark:bg-stone-900/80"
                    >
                      <td colSpan={8} className={`border-l-4 p-0 ${accent.borderLeft}`}>
                        <div className="flex items-center justify-between gap-2 px-3.5">
                          <button
                            type="button"
                            className="flex min-h-10 flex-1 items-center gap-2 text-left text-xs font-bold text-stone-800 dark:text-stone-100"
                            onClick={() => toggleGroup(group.key)}
                            aria-expanded={!isCollapsed}
                          >
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider shadow-2xs ring-1 ${accent.pill}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${accent.dot}`}
                                aria-hidden="true"
                              />
                              {group.label}
                            </span>
                            <span className="font-mono text-xs font-semibold text-stone-500 dark:text-stone-400">
                              {group.tasks.length}
                            </span>
                            <ChevronDown
                              className={`h-4 w-4 text-stone-500 transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
                            />
                          </button>
                          {canCreateFeature && onQuickCreateFeature && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              aria-label={`Tambah Feature dari grup ${group.label}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onQuickCreateFeature('');
                              }}
                              className="min-h-7 rounded-lg px-2.5 text-[11px] font-bold"
                              leftIcon={<Plus className="h-3.5 w-3.5" />}
                            >
                              Tambah Feature
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>,
                    ...taskRows,
                  ];
                })}
          </tbody>
        </table>
        {!isLoading && !error && tasks.length === 0 ? <Empty /> : null}
      </div>

      {/* Inline Quick-Add Row (SINGLE-FEATURE-ENTRY: opens FeatureSpecCreateModal with prefilled title) */}
      {canCreateFeature && onQuickCreateFeature && !isLoading && !error && tasks.length > 0 && (
        <form
          onSubmit={handleQuickAddSubmit}
          className="flex flex-col gap-2 rounded-xl border border-dashed border-stone-300 bg-stone-50/70 px-3 py-2 transition focus-within:border-[#B1E743] focus-within:bg-white dark:border-stone-700 dark:bg-stone-900/50 dark:focus-within:border-[#B1E743] dark:focus-within:bg-[#1C1A19] sm:flex-row sm:items-center"
        >
          <Plus className="hidden h-4 w-4 shrink-0 text-stone-400 sm:block" aria-hidden="true" />
          <input
            type="text"
            value={quickTitle}
            onChange={(event) => setQuickTitle(event.target.value)}
            maxLength={200}
            aria-label="Judul Feature baru untuk tahap Plan"
            placeholder="Ketik judul Feature baru (masuk ke Plan)..."
            className="min-w-0 flex-1 bg-transparent py-1 text-xs font-medium text-stone-900 placeholder:text-stone-400 focus:outline-none dark:text-stone-100 dark:placeholder:text-stone-500"
          />
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            disabled={!quickTitle.trim()}
            className="min-h-8 shrink-0 text-xs font-bold"
          >
            Lanjut ke Plan
          </Button>
        </form>
      )}
    </div>
  );
};

export const EMPTY_TASKS_ILLUSTRATION_URL =
  'https://res.cloudinary.com/dxgnzhn8l/image/upload/v1787027457/ChatGPT_Image_Aug_18_2026_11_30_28_AM.png';

const Empty = () => (
  <div className="py-10 sm:py-12 px-4 text-center space-y-4">
    <div className="flex justify-center">
      <img
        src={EMPTY_TASKS_ILLUSTRATION_URL}
        alt="Ilustrasi tidak ada Task di Task Hub"
        className="dark:hidden w-full max-w-[260px] sm:max-w-[320px] md:max-w-[380px] h-auto max-h-60 sm:max-h-72 object-contain mx-auto transition-transform duration-300 hover:scale-[1.02] drop-shadow-xs"
        loading="lazy"
      />
      <div className="hidden dark:flex items-center justify-center py-2">
        <div className="relative grid h-20 w-20 place-items-center rounded-3xl bg-stone-900 border border-stone-800 shadow-inner">
          <div className="absolute inset-0 rounded-3xl bg-[#B1E743]/10 blur-xl pointer-events-none" />
          <Folder className="h-9 w-9 text-[#B1E743]" />
        </div>
      </div>
    </div>
    <div className="space-y-1">
      <p className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
        Task tidak ditemukan
      </p>
      <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 max-w-sm mx-auto leading-relaxed">
        Tidak ada task yang sesuai dengan folder atau filter yang dipilih.
      </p>
    </div>
  </div>
);
