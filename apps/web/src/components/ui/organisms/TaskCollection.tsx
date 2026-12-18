import React from 'react';
import { FeaturePlanningStageBadge } from '../molecules/FeaturePlanningStageBadge';
import { ChevronDown, ChevronRight, Folder, ChevronsUpDown, Flag, Plus } from 'lucide-react';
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
  onOpenSubtaskCreate?: (feature: Task) => void;
  groupBy?: TaskCollectionGroupBy;
  onGroupByChange?: (mode: TaskCollectionGroupBy) => void;
  collapsedGroups?: Set<string>;
  onCollapsedGroupsChange?: (next: Set<string>) => void;
  onSelect: (task: Task) => void;
}

const statusGroups: { status: TaskStatus; label: string }[] = [
  { status: 'in_progress', label: 'Sedang Dikerjakan' },
  { status: 'todo', label: 'Belum Dikerjakan' },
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
  in_progress: {
    dot: 'bg-amber-400 dark:bg-[#B1E743]',
    borderLeft: 'border-l-[#B1E743] dark:border-l-[#B1E743]',
    pill: 'bg-[#F1F9DC] text-[#3F6212] ring-[#B1E743]/50 dark:bg-[#253014] dark:text-[#B1E743] dark:ring-[#B1E743]/40',
  },
  todo: {
    dot: 'bg-stone-400 dark:bg-stone-500',
    borderLeft: 'border-l-stone-300 dark:border-l-stone-600',
    pill: 'bg-stone-100 text-stone-700 ring-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:ring-stone-700',
  },
  in_review: {
    dot: 'bg-amber-500 dark:bg-amber-400',
    borderLeft: 'border-l-amber-400 dark:border-l-amber-500',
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
  pill: 'bg-stone-100 text-stone-700 ring-stone-200/80 dark:bg-stone-800 dark:text-stone-200 dark:ring-stone-700',
};

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function getGroupAccent(key: string) {
  return GROUP_ACCENTS[key] ?? DEFAULT_GROUP_ACCENT;
}

function getStatusDotClass(status: TaskStatus) {
  switch (status) {
    case 'done':
      return 'bg-emerald-500 dark:bg-emerald-400';
    case 'in_progress':
      return 'bg-[#B1E743] dark:bg-[#B1E743]';
    case 'in_review':
      return 'bg-amber-500 dark:bg-amber-400';
    case 'changes_requested':
      return 'bg-rose-500 dark:bg-rose-400';
    case 'canceled':
    case 'todo':
    default:
      return 'bg-stone-400 dark:bg-stone-500';
  }
}

function formatShortDateRange(startDate?: string | null, dueDate?: string | null): string | null {
  const parse = (raw?: string | null) => {
    if (!raw || !/^\d{4}-\d{2}-\d{2}/.test(raw)) return null;
    const [y, m, d] = raw.slice(0, 10).split('-').map(Number);
    if (!y || !m || !d || m < 1 || m > 12) return null;
    return { y, m, d, label: `${String(d).padStart(2, '0')} ${SHORT_MONTHS_ID[m - 1]}` };
  };

  const s = parse(startDate);
  const e = parse(dueDate);
  if (s && e) {
    if (s.y === e.y && s.m === e.m) {
      return `${String(s.d).padStart(2, '0')}–${String(e.d).padStart(2, '0')} ${SHORT_MONTHS_ID[e.m - 1]}`;
    }
    return `${s.label}–${e.label}`;
  }
  if (e) return e.label;
  if (s) return s.label;
  return null;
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
}

function isActivationKey(event: React.KeyboardEvent) {
  return event.key === 'Enter' || event.key === ' ';
}

function getPriorityInline(priority: Task['priority']) {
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

function buildAreaTooltip(summary?: Task['subtaskSummary']): string {
  if (!summary) return '';
  const parts: string[] = [];
  if (summary.areas.backend.total > 0) {
    parts.push(`BE ${summary.areas.backend.completed}/${summary.areas.backend.total}`);
  }
  if (summary.areas.frontend.total > 0) {
    parts.push(`FE ${summary.areas.frontend.completed}/${summary.areas.frontend.total}`);
  }
  if (summary.areas.mobile.total > 0) {
    parts.push(`MOB ${summary.areas.mobile.completed}/${summary.areas.mobile.total}`);
  }
  if (summary.areas.fullstack.total > 0) {
    parts.push(`FS ${summary.areas.fullstack.completed}/${summary.areas.fullstack.total}`);
  }
  if (summary.areas.qa.total > 0) {
    parts.push(`QA ${summary.areas.qa.completed}/${summary.areas.qa.total}`);
  }
  return parts.join(' · ');
}

function renderSubtaskSummary(summary?: Task['subtaskSummary']) {
  if (!summary || summary.total === 0) return null;
  const pct = Math.round((summary.completed / summary.total) * 100);
  const progressVariant = pct > 0 ? 'emerald' : 'neutral';
  const areaTooltip = buildAreaTooltip(summary);

  return (
    <div
      className="flex min-w-[132px] items-center gap-2 whitespace-nowrap"
      title={areaTooltip || `${summary.completed} dari ${summary.total} subtask selesai`}
    >
      <ProgressBar
        value={summary.completed}
        max={summary.total}
        showPercentage={false}
        variant={progressVariant}
        size="sm"
        className="w-16 shrink-0"
      />
      <span className="font-mono text-[11px] font-semibold text-stone-600 dark:text-stone-300">
        {summary.completed}/{summary.total} ({pct}%)
      </span>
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
  onOpenSubtaskCreate,
  groupBy: controlledGroupBy,
  onGroupByChange,
  collapsedGroups: controlledCollapsedGroups,
  onCollapsedGroupsChange,
  onSelect,
}) => {
  const folderMap = React.useMemo(() => buildFolderMap(folders), [folders]);
  const [internalGroupBy, setInternalGroupBy] = React.useState<TaskCollectionGroupBy>('status');
  const [internalCollapsedGroups, setInternalCollapsedGroups] = React.useState<Set<string>>(
    new Set(),
  );
  const [expandedFeatureIds, setExpandedFeatureIds] = React.useState<Set<string>>(new Set());
  const hasAutoExpandedRef = React.useRef(false);
  const [quickTitle, setQuickTitle] = React.useState('');

  const groupBy = controlledGroupBy ?? internalGroupBy;
  const setGroupBy = (mode: TaskCollectionGroupBy) => {
    if (onGroupByChange) onGroupByChange(mode);
    else setInternalGroupBy(mode);
  };

  const collapsedGroups = controlledCollapsedGroups ?? internalCollapsedGroups;
  const setCollapsedGroups = React.useCallback(
    (next: Set<string>) => {
      if (onCollapsedGroupsChange) onCollapsedGroupsChange(next);
      else setInternalCollapsedGroups(next);
    },
    [onCollapsedGroupsChange],
  );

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

  // Auto-expand the first Feature that has subtasks once data arrives (matches ClickUp mockup).
  React.useEffect(() => {
    if (hasAutoExpandedRef.current || isLoading) return;
    for (const group of groupedTasks) {
      const firstWithSubtasks = group.tasks.find((task) => (task.subtasks?.length ?? 0) > 0);
      if (firstWithSubtasks) {
        setExpandedFeatureIds(new Set([firstWithSubtasks.id]));
        hasAutoExpandedRef.current = true;
        return;
      }
    }
  }, [groupedTasks, isLoading]);

  const isAllCollapsed =
    groupedTasks.length > 0 && groupedTasks.every((group) => collapsedGroups.has(group.key));

  const toggleCollapseAll = () => {
    if (isAllCollapsed) {
      setCollapsedGroups(new Set());
    } else {
      setCollapsedGroups(new Set(groupedTasks.map((group) => group.key)));
      setExpandedFeatureIds(new Set());
    }
  };

  const toggleGroup = (key: string) => {
    const next = new Set(collapsedGroups);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setCollapsedGroups(next);
  };

  const toggleNestedSubtasks = (featureId: string) => {
    setExpandedFeatureIds((current) => {
      const next = new Set(current);
      if (next.has(featureId)) next.delete(featureId);
      else next.add(featureId);
      return next;
    });
  };

  const handleQuickAddSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed || !onQuickCreateFeature) return;
    onQuickCreateFeature(trimmed);
    setQuickTitle('');
  };

  const showInternalToolbar = !onGroupByChange && !onCollapsedGroupsChange;

  const renderQuickAddForm = (compactBorderTop = false) =>
    canCreateFeature && onQuickCreateFeature ? (
      <form
        onSubmit={handleQuickAddSubmit}
        className={`flex flex-col gap-2 px-4 py-2.5 transition focus-within:bg-[#F1F9DC]/30 dark:focus-within:bg-[#253014]/30 sm:flex-row sm:items-center ${
          compactBorderTop
            ? 'border-t border-stone-100 dark:border-stone-800/80'
            : 'rounded-2xl border border-dashed border-stone-300 bg-white dark:border-stone-700 dark:bg-[#1C1A19]'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Plus className="h-3.5 w-3.5 shrink-0 text-stone-400" aria-hidden="true" />
          <input
            type="text"
            value={quickTitle}
            onChange={(event) => setQuickTitle(event.target.value)}
            maxLength={200}
            aria-label="Judul Feature baru untuk tahap Plan"
            placeholder="Ketik judul Feature baru (masuk ke Plan)..."
            className="min-w-0 flex-1 bg-transparent py-0.5 text-xs font-medium text-stone-900 placeholder:text-stone-400 focus:outline-none dark:text-stone-100 dark:placeholder:text-stone-500"
          />
        </div>
        <Button
          type="submit"
          size="sm"
          variant="ghost"
          disabled={!quickTitle.trim()}
          className="min-h-7 shrink-0 rounded-lg px-2.5 text-xs font-bold text-[#3F6212] hover:bg-[#F1F9DC] dark:text-[#B1E743] dark:hover:bg-[#253014]"
        >
          Lanjut ke Plan
        </Button>
      </form>
    ) : null;

  const renderFeatureStatusCell = (task: Task) => {
    const deliveryTraceState = deliveryTraceStateByTaskId[task.id];
    const readinessState = releaseReadinessStateByTaskId?.[task.id];

    if (releaseReadinessStateByTaskId && readinessState && isReleaseRelevantStage(task)) {
      return <ReleaseReadinessSignal state={readinessState} />;
    }

    return (
      <DeliveryTraceSignal
        trace={deliveryTraceState?.trace}
        isLoading={!deliveryTraceState || deliveryTraceState.isLoading}
        error={deliveryTraceState?.error}
        permissionDenied={deliveryTraceState?.permissionDenied}
      />
    );
  };

  return (
    <div className="min-w-0 max-w-full space-y-4">
      {/* Standalone fallback toolbar when parent doesn't supply controlled group/collapse props */}
      {showInternalToolbar &&
        !isLoading &&
        !error &&
        tasks.length > 0 &&
        groupedTasks.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200/70 bg-stone-50/70 px-3 py-2 dark:border-stone-800 dark:bg-stone-900/40">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="text-xs font-medium text-stone-500 dark:text-stone-400">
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
                        ? 'bg-[#B1E743] font-bold text-[#141413] shadow-xs'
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
              className="min-h-[34px] px-2.5 text-xs text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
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
                <section
                  key={group.key}
                  className="overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-2xs dark:border-stone-800 dark:bg-[#1C1A19]"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-stone-100 px-3 py-2 dark:border-stone-800/80">
                    <button
                      type="button"
                      className="flex min-h-8 min-w-0 flex-1 items-center gap-2 text-left text-xs font-bold text-stone-700 dark:text-stone-200"
                      onClick={() => toggleGroup(group.key)}
                      aria-expanded={!isCollapsed}
                    >
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ring-1 ${accent.pill}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${accent.dot}`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{group.label}</span>
                      </span>
                      <span className="rounded-full bg-stone-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                        {group.tasks.length}
                      </span>
                    </button>
                    {canCreateFeature && onQuickCreateFeature && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`Tambah Feature dari grup ${group.label}`}
                        onClick={() => onQuickCreateFeature('')}
                        className="min-h-7 shrink-0 rounded-lg px-2 text-[11px] font-bold"
                        leftIcon={<Plus className="h-3 w-3" />}
                      >
                        Tambah
                      </Button>
                    )}
                  </div>
                  {!isCollapsed && (
                    <div className="divide-y divide-stone-100 dark:divide-stone-800">
                      {group.tasks.map((task) => {
                        const folderName = task.folderId
                          ? folderMap.get(task.folderId) || 'Folder'
                          : 'Tanpa Folder';
                        const nestedSubtasks = task.subtasks ?? [];
                        const isNestedExpanded = expandedFeatureIds.has(task.id);
                        const pic = getPicInfo(task, membersByUserId);
                        const shortRange = formatShortDateRange(task.startDate, task.dueDate);
                        return (
                          <div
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
                            className={`cursor-pointer space-y-2.5 border-l-[3px] p-3.5 transition hover:bg-stone-50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#B1E743] dark:hover:bg-stone-800/40 ${
                              isNestedExpanded ? 'border-l-[#B1E743]' : 'border-l-transparent'
                            } ${
                              selectedTaskId === task.id
                                ? 'bg-[#F1F9DC]/30 dark:bg-[#253014]/30'
                                : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`h-2 w-2 shrink-0 rounded-full ${getStatusDotClass(task.status)}`}
                                    aria-hidden="true"
                                  />
                                  <span className="text-sm font-bold leading-snug text-stone-900 dark:text-stone-100">
                                    {task.title}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                  <span className="inline-flex max-w-[140px] items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                                    <Folder className="h-3 w-3 shrink-0 text-amber-500" />
                                    <span className="truncate">{folderName}</span>
                                  </span>
                                  <FeaturePlanningStageBadge task={task} />
                                </div>
                              </div>
                              {pic && renderPicCell(pic)}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2">
                              {getPriorityInline(task.priority)}
                              {shortRange && (
                                <span className="text-xs font-medium text-stone-600 dark:text-stone-300">
                                  {shortRange}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2">
                              {renderSubtaskSummary(task.subtaskSummary)}
                              {renderFeatureStatusCell(task)}
                            </div>

                            {nestedSubtasks.length > 0 && (
                              <div className="space-y-1.5 pt-0.5">
                                <button
                                  type="button"
                                  aria-expanded={isNestedExpanded}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleNestedSubtasks(task.id);
                                  }}
                                  className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                                >
                                  <ChevronRight
                                    className={`h-3 w-3 transition-transform ${isNestedExpanded ? 'rotate-90' : ''}`}
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {isNestedExpanded ? 'Tutup' : 'Lihat'} {nestedSubtasks.length}{' '}
                                    subtask
                                  </span>
                                </button>
                                {isNestedExpanded && (
                                  <ul className="space-y-1 border-l border-stone-300 pl-3 dark:border-stone-700">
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
                                          <TaskStatusBadge state={sub.status} size="sm" />
                                        </button>
                                      </li>
                                    ))}
                                    {canCreateFeature && onOpenSubtaskCreate && (
                                      <li>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            onOpenSubtaskCreate(task);
                                          }}
                                          className="inline-flex w-full items-center gap-1.5 px-2.5 py-1 text-left text-xs italic text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
                                        >
                                          <Plus className="h-3 w-3" aria-hidden="true" />
                                          Tambah subtask baru...
                                        </button>
                                      </li>
                                    )}
                                  </ul>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
        {!isLoading && tasks.length === 0 ? (
          <Card className="bg-white dark:bg-[#1C1A19]">
            <Empty />
          </Card>
        ) : null}
        {!isLoading && !error && tasks.length > 0 && renderQuickAddForm(false)}
      </div>

      {/* Desktop Separate White Cards per Group (ClickUp List Parity) */}
      <div
        role="region"
        aria-label="Daftar Feature"
        tabIndex={0}
        className="hidden space-y-4 focus-visible:outline-2 focus-visible:outline-stone-900 dark:focus-visible:outline-brand-500 sm:block"
      >
        {isLoading ? (
          <div className="overflow-hidden rounded-2xl border border-stone-200/90 bg-white p-4 shadow-2xs dark:border-stone-800 dark:bg-[#1C1A19]">
            <div className="space-y-3">
              {[1, 2, 3, 4].map((id) => (
                <Skeleton key={id} variant="text" className="h-6 w-full" />
              ))}
            </div>
          </div>
        ) : !error && tasks.length === 0 ? (
          <div className="overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-2xs dark:border-stone-800 dark:bg-[#1C1A19]">
            <Empty />
          </div>
        ) : (
          groupedTasks.map((group, groupIndex) => {
            const isCollapsed = collapsedGroups.has(group.key);
            const accent = getGroupAccent(group.key);
            const isLastGroup = groupIndex === groupedTasks.length - 1;

            return (
              <section
                key={group.key}
                className="overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-2xs dark:border-stone-800 dark:bg-[#1C1A19]"
              >
                {/* Group Card Header */}
                <div className="flex items-center justify-between gap-2 border-b border-stone-100 px-4 py-2.5 dark:border-stone-800/80">
                  <button
                    type="button"
                    className="flex min-h-8 items-center gap-2 text-left text-xs font-bold text-stone-800 dark:text-stone-100"
                    onClick={() => toggleGroup(group.key)}
                    aria-expanded={!isCollapsed}
                  >
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ring-1 ${accent.pill}`}
                    >
                      <span className={`h-2 w-2 rounded-full ${accent.dot}`} aria-hidden="true" />
                      {group.label}
                    </span>
                    <span className="rounded-full bg-stone-100 px-2 py-0.5 font-mono text-[11px] font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                      {group.tasks.length}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-stone-400 transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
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

                {/* Group Table (7 crisp single-line ClickUp columns) */}
                {!isCollapsed && (
                  <div className="w-full overflow-x-auto">
                    <table className="w-full min-w-[780px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-stone-100 text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:border-stone-800/80 dark:text-stone-400">
                          <th scope="col" className="py-2 pl-4 pr-3">
                            Nama Feature &amp; Subtask
                          </th>
                          <th scope="col" className="w-[100px] py-2 px-2.5 whitespace-nowrap">
                            Tahap
                          </th>
                          <th
                            scope="col"
                            className="w-[56px] py-2 px-2.5 text-center whitespace-nowrap"
                          >
                            PIC
                          </th>
                          <th scope="col" className="w-[104px] py-2 px-2.5 whitespace-nowrap">
                            Prioritas
                          </th>
                          <th scope="col" className="w-[104px] py-2 px-2.5 whitespace-nowrap">
                            Jadwal
                          </th>
                          <th scope="col" className="w-[152px] py-2 px-2.5 whitespace-nowrap">
                            Subtask
                          </th>
                          <th scope="col" className="w-[168px] py-2 pl-2.5 pr-4 whitespace-nowrap">
                            Kesiapan Rilis
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 dark:divide-stone-800/80">
                        {group.tasks.flatMap((task) => {
                          const folderName = task.folderId ? folderMap.get(task.folderId) : null;
                          const nestedSubtasks = task.subtasks ?? [];
                          const isNestedExpanded = expandedFeatureIds.has(task.id);
                          const pic = getPicInfo(task, membersByUserId);
                          const shortRange = formatShortDateRange(task.startDate, task.dueDate);
                          const showAddSubtaskRow = Boolean(
                            canCreateFeature && onOpenSubtaskCreate,
                          );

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
                              className={`cursor-pointer transition hover:bg-stone-50/80 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#B1E743] dark:hover:bg-stone-800/40 ${
                                selectedTaskId === task.id
                                  ? 'bg-[#F1F9DC]/30 dark:bg-[#253014]/30'
                                  : ''
                              }`}
                            >
                              <td
                                className={`border-l-[3px] py-3 pl-3 pr-3 ${
                                  isNestedExpanded ? 'border-l-[#B1E743]' : 'border-l-transparent'
                                }`}
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  {nestedSubtasks.length > 0 ? (
                                    <button
                                      type="button"
                                      aria-expanded={isNestedExpanded}
                                      aria-label={`${isNestedExpanded ? 'Tutup' : 'Buka'} subtask ${task.title}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleNestedSubtasks(task.id);
                                      }}
                                      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-stone-500 transition-colors hover:bg-[#F1F9DC] hover:text-[#141413] dark:text-stone-400 dark:hover:bg-[#253014] dark:hover:text-[#B1E743]"
                                    >
                                      <ChevronRight
                                        className={`h-3.5 w-3.5 transition-transform ${isNestedExpanded ? 'rotate-90' : ''}`}
                                        aria-hidden="true"
                                      />
                                    </button>
                                  ) : (
                                    <span aria-hidden="true" className="w-5 shrink-0" />
                                  )}
                                  <span
                                    className={`h-2 w-2 shrink-0 rounded-full ${getStatusDotClass(task.status)}`}
                                    aria-hidden="true"
                                  />
                                  <button
                                    type="button"
                                    aria-label={`Lihat detail ${task.title}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onSelect(task);
                                    }}
                                    className="min-w-0 truncate text-left text-[13px] font-bold text-stone-900 transition-colors hover:text-stone-700 hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-stone-900 dark:text-stone-100 dark:hover:text-[#B1E743] dark:focus-visible:outline-brand-500"
                                    title={task.title}
                                  >
                                    {task.title}
                                  </button>
                                  {folderName && (
                                    <span className="inline-flex max-w-[120px] shrink-0 items-center rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-500 dark:bg-stone-800 dark:text-stone-400">
                                      <span className="truncate">{folderName}</span>
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-2.5 whitespace-nowrap">
                                <FeaturePlanningStageBadge task={task} />
                              </td>
                              <td className="py-3 px-2.5 text-center whitespace-nowrap">
                                {renderPicCell(pic)}
                              </td>
                              <td className="py-3 px-2.5 whitespace-nowrap">
                                {getPriorityInline(task.priority)}
                              </td>
                              <td className="py-3 px-2.5 text-xs font-medium text-stone-600 dark:text-stone-300 whitespace-nowrap">
                                {shortRange || (
                                  <span className="text-stone-400 dark:text-stone-500">—</span>
                                )}
                              </td>
                              <td className="py-3 px-2.5 whitespace-nowrap">
                                {renderSubtaskSummary(task.subtaskSummary) ?? (
                                  <span className="text-xs text-stone-400 dark:text-stone-500">
                                    —
                                  </span>
                                )}
                              </td>
                              <td className="py-3 pl-2.5 pr-4 whitespace-nowrap">
                                {renderFeatureStatusCell(task)}
                              </td>
                            </tr>
                          );

                          if (!isNestedExpanded || nestedSubtasks.length === 0) {
                            return [parentRow];
                          }

                          const childRows = nestedSubtasks.map((sub, subIndex) => {
                            const isLastItem =
                              subIndex === nestedSubtasks.length - 1 && !showAddSubtaskRow;
                            const subPic = getPicInfo(sub, membersByUserId, true);
                            const subRange = formatShortDateRange(sub.startDate, sub.dueDate);
                            return (
                              <tr
                                key={`nested-${sub.id}`}
                                tabIndex={0}
                                aria-label={`Buka subtask ${sub.title}`}
                                onClick={() => onSelect(sub)}
                                onKeyDown={(event) => {
                                  if (isActivationKey(event)) {
                                    event.preventDefault();
                                    onSelect(sub);
                                  }
                                }}
                                className="cursor-pointer bg-stone-50/40 transition hover:bg-[#F1F9DC]/30 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#B1E743] dark:bg-stone-900/30 dark:hover:bg-[#253014]/35"
                              >
                                <td className="relative border-l-[3px] border-l-[#B1E743] py-2 pl-10 pr-3">
                                  <div className="relative flex min-w-0 items-center gap-2 pl-5 text-[13px]">
                                    <span
                                      aria-hidden="true"
                                      className={`absolute left-1.5 top-[-10px] w-px bg-stone-300 dark:bg-stone-700 ${
                                        isLastItem ? 'h-[22px]' : 'bottom-[-10px]'
                                      }`}
                                    />
                                    <span
                                      aria-hidden="true"
                                      className="absolute left-1.5 top-1/2 h-px w-2.5 bg-stone-300 dark:bg-stone-700"
                                    />
                                    {sub.deliveryArea && (
                                      <span
                                        className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${AREA_BADGE_CLASSES[sub.deliveryArea]}`}
                                      >
                                        {AREA_SHORT[sub.deliveryArea] ?? sub.deliveryArea}
                                      </span>
                                    )}
                                    <span
                                      className="truncate font-medium text-stone-800 dark:text-stone-200"
                                      title={sub.title}
                                    >
                                      {sub.title}
                                    </span>
                                  </div>
                                </td>
                                <td className="py-2 px-2.5" />
                                <td className="py-2 px-2.5 text-center whitespace-nowrap">
                                  {renderPicCell(subPic)}
                                </td>
                                <td className="py-2 px-2.5 whitespace-nowrap">
                                  {getPriorityInline(sub.priority)}
                                </td>
                                <td className="py-2 px-2.5 text-xs font-medium text-stone-500 dark:text-stone-400 whitespace-nowrap">
                                  {subRange || (
                                    <span className="text-stone-400 dark:text-stone-500">—</span>
                                  )}
                                </td>
                                <td className="py-2 px-2.5" />
                                <td className="py-2 pl-2.5 pr-4 whitespace-nowrap">
                                  <TaskStatusBadge state={sub.status} size="sm" />
                                </td>
                              </tr>
                            );
                          });

                          const addSubtaskRow = showAddSubtaskRow
                            ? [
                                <tr
                                  key={`add-sub-${task.id}`}
                                  className="bg-stone-50/30 dark:bg-stone-900/20"
                                >
                                  <td
                                    colSpan={7}
                                    className="relative border-l-[3px] border-l-[#B1E743] py-1.5 pl-10 pr-3"
                                  >
                                    <div className="relative flex items-center pl-5">
                                      <span
                                        aria-hidden="true"
                                        className="absolute left-1.5 top-[-10px] h-[22px] w-px bg-stone-300 dark:bg-stone-700"
                                      />
                                      <span
                                        aria-hidden="true"
                                        className="absolute left-1.5 top-1/2 h-px w-2.5 bg-stone-300 dark:bg-stone-700"
                                      />
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onOpenSubtaskCreate?.(task);
                                        }}
                                        className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs italic text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                                      >
                                        <Plus className="h-3 w-3" aria-hidden="true" />
                                        Tambah subtask baru...
                                      </button>
                                    </div>
                                  </td>
                                </tr>,
                              ]
                            : [];

                          return [parentRow, ...childRows, ...addSubtaskRow];
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {isLastGroup && renderQuickAddForm(true)}
              </section>
            );
          })
        )}
      </div>
    </div>
  );
};

export const EMPTY_TASKS_ILLUSTRATION_URL =
  'https://res.cloudinary.com/dxgnzhn8l/image/upload/v1787027457/ChatGPT_Image_Aug_18_2026_11_30_28_AM.png';

const Empty = () => (
  <div className="space-y-4 px-4 py-10 text-center sm:py-12">
    <div className="flex justify-center">
      <img
        src={EMPTY_TASKS_ILLUSTRATION_URL}
        alt="Ilustrasi tidak ada Task di Task Hub"
        className="mx-auto h-auto max-h-60 w-full max-w-[260px] object-contain drop-shadow-xs transition-transform duration-300 hover:scale-[1.02] dark:hidden sm:max-h-72 sm:max-w-[320px] md:max-w-[380px]"
        loading="lazy"
      />
      <div className="hidden items-center justify-center py-2 dark:flex">
        <div className="relative grid h-20 w-20 place-items-center rounded-3xl border border-stone-800 bg-stone-900 shadow-inner">
          <div className="pointer-events-none absolute inset-0 rounded-3xl bg-[#B1E743]/10 blur-xl" />
          <Folder className="h-9 w-9 text-[#B1E743]" />
        </div>
      </div>
    </div>
    <div className="space-y-1">
      <p className="text-sm font-bold text-stone-900 dark:text-stone-100 sm:text-base">
        Task tidak ditemukan
      </p>
      <p className="mx-auto max-w-sm text-xs leading-relaxed text-stone-500 dark:text-stone-400 sm:text-sm">
        Tidak ada task yang sesuai dengan folder atau filter yang dipilih.
      </p>
    </div>
  </div>
);
