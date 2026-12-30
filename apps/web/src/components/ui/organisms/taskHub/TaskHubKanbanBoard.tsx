import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Folder,
  Layers3,
  Plus,
  RotateCcw,
} from 'lucide-react';
import type { DeliveryArea, FolderTreeNode, Task } from '@qlick/contracts';
import { EmptyState } from '../../molecules/EmptyState';
import { Skeleton } from '../../atoms/Skeleton';
import { TaskStatusBadge } from '../../molecules/TaskStatusBadge';
import { Select } from '../../atoms/Select';
import { Button } from '../../atoms/Button';
import { Alert } from '../../atoms/Alert';
import { AccessRestricted } from '../../organisms/AccessRestricted';
import { taskService } from '../../../../lib/api/taskService';
import { FeaturePlanningStageBadge } from '../../molecules/FeaturePlanningStageBadge';
import { ReleaseReadinessSignal } from '../../molecules/ReleaseReadinessSignal';
import type { ReleaseReadinessStateMap } from '../../../../lib/hooks/useReleaseReadinessMap';
import { isReleaseRelevantStage } from '../../../../lib/utils/featureStages';
import {
  CompactScheduleLabel,
  PicAvatarChip,
  PriorityFlag,
  SubtaskAreaBadges,
  SubtaskProgressInline,
} from './taskHubDisplay';
import {
  AREA_BADGE_CLASSES,
  AREA_SHORT,
  buildFolderNameMap,
  getTaskPicInfo,
  type TaskHubMemberInfo,
} from './taskHubUtils';

export type KanbanFeatureGroupBy = 'status' | 'stage';
export type KanbanSubtaskGroupBy = 'status' | 'area';

interface KanbanColumnSpec {
  key: string;
  label: string;
  topAccent: string;
  dotColor: string;
  statusFilter?: Task['status'];
}

interface TaskHubKanbanBoardProps {
  workspaceId: string | null;
  features: Task[];
  folders?: FolderTreeNode[];
  membersByUserId?: Record<string, TaskHubMemberInfo>;
  releaseReadinessStateByTaskId?: ReleaseReadinessStateMap;
  selectedFeatureId: string | null;
  isLoadingFeatures: boolean;
  defaultBoardMode?: 'features' | 'subtasks';
  canCreateFeature?: boolean;
  onQuickCreateFeature?: (initialTitle?: string) => void;
  onSelectFeature: (featureId: string | null) => void;
  onSelect: (task: Task) => void;
}

const PAGE_SIZE = 24;

const STATUS_COLUMNS: KanbanColumnSpec[] = [
  {
    key: 'todo',
    label: 'Belum Dikerjakan',
    topAccent: 'border-t-slate-400 dark:border-t-stone-500',
    dotColor: 'bg-slate-400 dark:bg-stone-400',
    statusFilter: 'todo',
  },
  {
    key: 'in_progress',
    label: 'Sedang Dikerjakan',
    topAccent: 'border-t-[#B1E743] dark:border-t-[#B1E743]',
    dotColor: 'bg-[#B1E743]',
    statusFilter: 'in_progress',
  },
  {
    key: 'in_review',
    label: 'Dalam Review QA',
    topAccent: 'border-t-amber-500 dark:border-t-amber-400',
    dotColor: 'bg-amber-500 dark:bg-amber-400',
    statusFilter: 'in_review',
  },
  {
    key: 'changes_requested',
    label: 'Perlu Perbaikan',
    topAccent: 'border-t-rose-500 dark:border-t-rose-400',
    dotColor: 'bg-rose-500 dark:bg-rose-400',
    statusFilter: 'changes_requested',
  },
  {
    key: 'done',
    label: 'Selesai',
    topAccent: 'border-t-blue-600 dark:border-t-blue-600',
    dotColor: 'bg-blue-600 dark:bg-blue-600',
    statusFilter: 'done',
  },
  {
    key: 'canceled',
    label: 'Dibatalkan',
    topAccent: 'border-t-stone-300 dark:border-t-stone-600',
    dotColor: 'bg-stone-400 dark:bg-stone-500',
    statusFilter: 'canceled',
  },
];

const FEATURE_STAGE_COLUMNS: KanbanColumnSpec[] = [
  {
    key: 'plan',
    label: 'Plan',
    topAccent: 'border-t-slate-400 dark:border-t-stone-500',
    dotColor: 'bg-slate-400 dark:bg-stone-400',
  },
  {
    key: 'prd',
    label: 'PRD',
    topAccent: 'border-t-stone-400 dark:border-t-stone-500',
    dotColor: 'bg-stone-400 dark:bg-stone-500',
  },
  {
    key: 'task',
    label: 'Task',
    topAccent: 'border-t-sky-500 dark:border-t-sky-400',
    dotColor: 'bg-sky-500 dark:bg-sky-400',
  },
  {
    key: 'applied',
    label: 'Diterapkan',
    topAccent: 'border-t-[#B1E743] dark:border-t-[#B1E743]',
    dotColor: 'bg-[#B1E743]',
  },
  {
    key: 'legacy',
    label: 'Lainnya',
    topAccent: 'border-t-stone-300 dark:border-t-stone-600',
    dotColor: 'bg-stone-400 dark:bg-stone-500',
  },
];

const SUBTASK_AREA_COLUMNS: KanbanColumnSpec[] = [
  {
    key: 'backend',
    label: 'Backend (BE)',
    topAccent: 'border-t-stone-400 dark:border-t-stone-500',
    dotColor: 'bg-stone-400 dark:bg-stone-500',
  },
  {
    key: 'frontend',
    label: 'Frontend (FE)',
    topAccent: 'border-t-stone-400 dark:border-t-stone-500',
    dotColor: 'bg-stone-400 dark:bg-stone-500',
  },
  {
    key: 'qa',
    label: 'Quality Assurance (QA)',
    topAccent: 'border-t-stone-400 dark:border-t-stone-500',
    dotColor: 'bg-stone-400 dark:bg-stone-500',
  },
  {
    key: 'mobile',
    label: 'Mobile',
    topAccent: 'border-t-stone-400 dark:border-t-stone-500',
    dotColor: 'bg-stone-400 dark:bg-stone-500',
  },
  {
    key: 'fullstack',
    label: 'Fullstack',
    topAccent: 'border-t-stone-400 dark:border-t-stone-500',
    dotColor: 'bg-stone-400 dark:bg-stone-500',
  },
  {
    key: 'other',
    label: 'Lainnya',
    topAccent: 'border-t-stone-400 dark:border-t-stone-500',
    dotColor: 'bg-stone-400 dark:bg-stone-500',
  },
];

const getErrorStatus = (error: unknown): number | undefined =>
  typeof error === 'object' && error !== null && 'status' in error
    ? Number((error as { status?: unknown }).status)
    : undefined;

/**
 * ClickUp-inspired read-only Kanban board for workspace Features or paginated Subtasks
 * of one selected Feature (`AUTH-002`, `FLOW-001`, `FLOW-002`).
 */
export const TaskHubKanbanBoard: React.FC<TaskHubKanbanBoardProps> = ({
  workspaceId,
  features,
  folders = [],
  membersByUserId,
  releaseReadinessStateByTaskId,
  selectedFeatureId,
  isLoadingFeatures,
  defaultBoardMode = 'subtasks',
  canCreateFeature = false,
  onQuickCreateFeature,
  onSelectFeature,
  onSelect,
}) => {
  const [boardMode, setBoardMode] = useState<'features' | 'subtasks'>(
    selectedFeatureId ? 'subtasks' : defaultBoardMode,
  );
  const [featureGroupBy, setFeatureGroupBy] = useState<KanbanFeatureGroupBy>('status');
  const [subtaskGroupBy, setSubtaskGroupBy] = useState<KanbanSubtaskGroupBy>('status');
  const [hideEmptyColumns, setHideEmptyColumns] = useState(false);
  const [expandedCardIds, setExpandedCardIds] = useState<Set<string>>(new Set());
  const [subtasks, setSubtasks] = useState<Task[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [isLoadingSubtasks, setIsLoadingSubtasks] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [retryKey, setRetryKey] = useState(0);

  const folderMap = useMemo(() => buildFolderNameMap(folders), [folders]);

  const selectedFeature = useMemo(
    () => features.find((feature) => feature.id === selectedFeatureId) || null,
    [features, selectedFeatureId],
  );

  useEffect(() => {
    setPage(1);
  }, [selectedFeatureId]);

  useEffect(() => {
    if (!workspaceId || !selectedFeature) {
      setSubtasks([]);
      setTotal(0);
      setError(null);
      setIsLoadingSubtasks(false);
      return;
    }

    let cancelled = false;
    setIsLoadingSubtasks(true);
    setError(null);

    void taskService
      .listSubtasks(workspaceId, selectedFeature.id, page, PAGE_SIZE)
      .then((result) => {
        if (cancelled) return;
        setSubtasks(result.tasks);
        setTotal(result.total);
      })
      .catch((nextError: unknown) => {
        if (cancelled) return;
        setSubtasks([]);
        setTotal(0);
        setError(nextError);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingSubtasks(false);
      });

    return () => {
      cancelled = true;
    };
  }, [workspaceId, selectedFeature, page, retryKey]);

  const featureColumnsData = useMemo(() => {
    const specs = featureGroupBy === 'stage' ? FEATURE_STAGE_COLUMNS : STATUS_COLUMNS;
    const grouped = new Map<string, Task[]>(specs.map((spec) => [spec.key, []]));

    for (const feature of features) {
      const bucketKey =
        featureGroupBy === 'stage' ? feature.featureStage || 'legacy' : feature.status;
      const list = grouped.get(bucketKey);
      if (list) list.push(feature);
    }

    return specs
      .filter((col) => {
        const items = grouped.get(col.key) || [];
        if (col.key === 'changes_requested' && items.length === 0) return false;
        if (col.key === 'legacy' && items.length === 0) return false;
        if (hideEmptyColumns && items.length === 0) return false;
        return true;
      })
      .map((col) => ({ col, items: grouped.get(col.key) || [] }));
  }, [features, featureGroupBy, hideEmptyColumns]);

  const subtaskColumnsData = useMemo(() => {
    const specs = subtaskGroupBy === 'area' ? SUBTASK_AREA_COLUMNS : STATUS_COLUMNS;
    const grouped = new Map<string, Task[]>(specs.map((spec) => [spec.key, []]));

    for (const item of subtasks) {
      const bucketKey = subtaskGroupBy === 'area' ? item.deliveryArea || 'other' : item.status;
      const list = grouped.get(bucketKey);
      if (list) list.push(item);
      else grouped.get('other')?.push(item);
    }

    return specs
      .filter((col) => {
        const items = grouped.get(col.key) || [];
        if (col.key === 'other' && items.length === 0) return false;
        if (hideEmptyColumns && items.length === 0) return false;
        return true;
      })
      .map((col) => ({ col, items: grouped.get(col.key) || [] }));
  }, [subtasks, subtaskGroupBy, hideEmptyColumns]);

  const toggleCardSubtasks = (featureId: string) => {
    setExpandedCardIds((prev) => {
      const next = new Set(prev);
      if (next.has(featureId)) next.delete(featureId);
      else next.add(featureId);
      return next;
    });
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const isForbidden = getErrorStatus(error) === 403;

  if (isLoadingFeatures) {
    return (
      <div
        className="flex flex-col gap-4 sm:flex-row sm:overflow-x-auto"
        aria-label="Memuat Feature untuk Kanban"
      >
        {STATUS_COLUMNS.slice(0, 4).map((column) => (
          <Skeleton
            key={column.key}
            variant="rectangular"
            className="h-56 w-full rounded-2xl sm:w-[296px] sm:shrink-0"
          />
        ))}
      </div>
    );
  }

  if (features.length === 0) {
    return (
      <EmptyState
        icon={<Layers3 className="h-6 w-6" />}
        title="Tidak ada Feature"
        illustration="tasks"
        description="Ubah filter atau pilih folder lain untuk memilih scope Kanban."
      />
    );
  }

  return (
    <section aria-label="Kanban Subtask Feature" className="space-y-4">
      {/* Compact 1-row ClickUp Board Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-stone-200/80 pb-3 dark:border-stone-800">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Mode papan Kanban"
            className="flex items-center gap-1 rounded-xl border border-stone-200/80 bg-stone-100 p-0.5 dark:border-stone-700 dark:bg-stone-800/80"
          >
            <Button
              type="button"
              size="sm"
              variant={boardMode === 'features' ? 'primary' : 'ghost'}
              role="tab"
              aria-selected={boardMode === 'features'}
              onClick={() => setBoardMode('features')}
              className={`min-h-0 rounded-lg px-2.5 py-1 text-xs ${
                boardMode === 'features'
                  ? 'font-bold shadow-xs'
                  : 'font-semibold text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              Semua Feature ({features.length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={boardMode === 'subtasks' ? 'primary' : 'ghost'}
              role="tab"
              aria-selected={boardMode === 'subtasks'}
              onClick={() => setBoardMode('subtasks')}
              className={`min-h-0 rounded-lg px-2.5 py-1 text-xs ${
                boardMode === 'subtasks'
                  ? 'font-bold shadow-xs'
                  : 'font-semibold text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
              }`}
            >
              Subtask Feature
            </Button>
          </div>

          <span
            title="Papan Kanban meninjau progres tanpa mengubah status atau penugasan langsung"
            className="inline-flex items-center rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[11px] font-semibold text-stone-500 dark:border-stone-700 dark:bg-stone-800/70 dark:text-stone-400"
          >
            Baca-saja
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {boardMode === 'features' ? (
            <div className="w-40 shrink-0">
              <Select
                id="kanban-feature-group-by"
                aria-label="Kelompokkan kartu Kanban berdasarkan"
                value={featureGroupBy}
                onChange={(event) => setFeatureGroupBy(event.target.value as KanbanFeatureGroupBy)}
                className="h-9 w-full py-1 text-xs font-semibold"
              >
                <option value="status">Group by: Status</option>
                <option value="stage">Group by: Tahap PO</option>
              </Select>
            </div>
          ) : (
            <div className="w-40 shrink-0">
              <Select
                id="kanban-subtask-group-by"
                aria-label="Kelompokkan subtask Kanban berdasarkan"
                value={subtaskGroupBy}
                onChange={(event) => setSubtaskGroupBy(event.target.value as KanbanSubtaskGroupBy)}
                className="h-9 w-full py-1 text-xs font-semibold"
              >
                <option value="status">Group by: Status</option>
                <option value="area">Group by: Area</option>
              </Select>
            </div>
          )}

          <Button
            type="button"
            size="sm"
            variant={hideEmptyColumns ? 'secondary' : 'outline'}
            aria-pressed={hideEmptyColumns}
            onClick={() => setHideEmptyColumns((curr) => !curr)}
            leftIcon={<EyeOff className="h-3.5 w-3.5" />}
            className={`min-h-9 rounded-xl px-3 text-xs font-semibold ${
              hideEmptyColumns
                ? 'border-[#B1E743]/50 bg-[#F1F9DC] text-[#3F6212] dark:border-[#B1E743]/40 dark:bg-[#253014] dark:text-[#B1E743]'
                : ''
            }`}
          >
            {hideEmptyColumns ? 'Tampilkan Semua Kolom' : 'Tutup Kolom Kosong'}
          </Button>
        </div>
      </div>

      {boardMode === 'features' ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:overflow-x-auto sm:pb-2">
          {featureColumnsData.map(({ col, items }) => (
            <div
              key={col.key}
              className={`min-w-0 w-full rounded-2xl border border-stone-200/80 border-t-[3px] ${col.topAccent} bg-stone-50/80 p-3 dark:border-stone-800 dark:bg-stone-950/40 sm:w-[296px] sm:shrink-0 md:w-[308px]`}
            >
              <div className="mb-3 flex items-center justify-between gap-2 px-1">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${col.dotColor}`}
                    aria-hidden="true"
                  />
                  <h3 className="truncate text-[11px] font-extrabold uppercase tracking-wider text-stone-800 dark:text-stone-100">
                    {col.label}
                  </h3>
                  <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-stone-600 shadow-2xs ring-1 ring-stone-200/70 dark:bg-stone-900 dark:text-stone-300 dark:ring-stone-700">
                    {items.length}
                  </span>
                </div>
                {canCreateFeature && onQuickCreateFeature && (
                  <button
                    type="button"
                    aria-label={`Tambah Feature di kolom ${col.label}`}
                    onClick={() => onQuickCreateFeature('')}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-stone-500 transition hover:bg-white hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="space-y-3">
                {items.map((feature) => {
                  const folderName = feature.folderId ? folderMap.get(feature.folderId) : null;
                  const pic = getTaskPicInfo(feature, membersByUserId);
                  const totalSub = feature.subtaskSummary?.total ?? feature.subtasks?.length ?? 0;
                  const doneSub =
                    feature.subtaskSummary?.completed ??
                    feature.subtasks?.filter((s) => s.status === 'done').length ??
                    0;
                  const summary = feature.subtaskSummary;
                  const nestedSubtasks = feature.subtasks ?? [];
                  const isCardExpanded = expandedCardIds.has(feature.id);
                  const readinessState = releaseReadinessStateByTaskId?.[feature.id];
                  const progressSummary =
                    summary ??
                    (totalSub > 0
                      ? {
                          total: totalSub,
                          completed: doneSub,
                          areas: {
                            frontend: { total: 0, completed: 0 },
                            backend: { total: 0, completed: 0 },
                            mobile: { total: 0, completed: 0 },
                            fullstack: { total: 0, completed: 0 },
                            qa: { total: 0, completed: 0 },
                          },
                        }
                      : undefined);

                  return (
                    <div
                      key={feature.id}
                      className="rounded-2xl border border-stone-200/90 bg-white p-3.5 shadow-2xs transition hover:-translate-y-0.5 hover:border-[#B1E743] hover:shadow-sm dark:border-stone-800 dark:bg-[#1C1A19]"
                    >
                      {/* Top Chips: Folder + Stage + Status/Readiness */}
                      <div className="mb-2 flex flex-wrap items-center gap-1.5">
                        {folderName && (
                          <span className="inline-flex max-w-[110px] items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                            <Folder
                              className="h-2.5 w-2.5 shrink-0 text-stone-500 dark:text-stone-400"
                              aria-hidden="true"
                            />
                            <span className="truncate">{folderName}</span>
                          </span>
                        )}
                        <FeaturePlanningStageBadge task={feature} />
                        {featureGroupBy === 'stage' && <TaskStatusBadge state={feature.status} />}
                        {releaseReadinessStateByTaskId &&
                          readinessState &&
                          isReleaseRelevantStage(feature) && (
                            <ReleaseReadinessSignal state={readinessState} />
                          )}
                      </div>

                      {/* Clickable Feature Title */}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => onSelect(feature)}
                        className="min-h-0 w-full justify-start rounded-lg px-0 py-0.5 text-left font-normal hover:bg-transparent dark:hover:bg-transparent [&>span]:block [&>span]:w-full"
                      >
                        <span className="line-clamp-2 text-sm font-bold leading-snug text-stone-900 dark:text-white">
                          {feature.title}
                        </span>
                      </Button>

                      {/* Area Counters */}
                      {summary && (
                        <div className="mt-2">
                          <SubtaskAreaBadges summary={summary} />
                        </div>
                      )}

                      {/* Inline Expandable Subtask Preview Drawer */}
                      {nestedSubtasks.length > 0 && (
                        <div className="mt-2">
                          <button
                            type="button"
                            aria-expanded={isCardExpanded}
                            onClick={() => toggleCardSubtasks(feature.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 transition hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
                          >
                            <ChevronDown
                              className={`h-3 w-3 transition-transform ${isCardExpanded ? '' : '-rotate-90'}`}
                              aria-hidden="true"
                            />
                            <span>
                              {isCardExpanded ? 'Tutup' : 'Lihat'} {nestedSubtasks.length} subtask
                            </span>
                          </button>

                          {isCardExpanded && (
                            <ul className="mt-1.5 space-y-1 rounded-xl border border-stone-200/80 bg-stone-50/90 p-2 dark:border-stone-800 dark:bg-stone-900/50">
                              {nestedSubtasks.slice(0, 4).map((sub) => (
                                <li key={sub.id}>
                                  <button
                                    type="button"
                                    onClick={() => onSelect(sub)}
                                    className="flex w-full items-center gap-1.5 rounded-md px-1 py-0.5 text-left text-[11px] hover:bg-white dark:hover:bg-stone-800"
                                  >
                                    <span
                                      aria-hidden="true"
                                      className={`shrink-0 font-bold ${
                                        sub.status === 'done'
                                          ? 'text-emerald-600 dark:text-emerald-400'
                                          : 'text-stone-400'
                                      }`}
                                    >
                                      {sub.status === 'done' ? '✓' : '•'}
                                    </span>
                                    {sub.deliveryArea && (
                                      <span
                                        className={`shrink-0 rounded px-1 py-0 text-[9px] font-bold ${AREA_BADGE_CLASSES[sub.deliveryArea]}`}
                                      >
                                        {AREA_SHORT[sub.deliveryArea] ?? sub.deliveryArea}
                                      </span>
                                    )}
                                    <span
                                      className={`truncate ${
                                        sub.status === 'done'
                                          ? 'text-stone-400 line-through dark:text-stone-500'
                                          : 'font-medium text-stone-700 dark:text-stone-200'
                                      }`}
                                    >
                                      {sub.title}
                                    </span>
                                  </button>
                                </li>
                              ))}
                              {nestedSubtasks.length > 4 && (
                                <li className="px-1 text-[10px] font-medium text-stone-400">
                                  +{nestedSubtasks.length - 4} subtask lainnya
                                </li>
                              )}
                            </ul>
                          )}
                        </div>
                      )}

                      {/* Subtask Visual Progress Bar */}
                      {progressSummary && (
                        <div className="mt-2.5">
                          <SubtaskProgressInline summary={progressSummary} />
                        </div>
                      )}

                      {/* Footer: Priority + Schedule + PIC Avatar */}
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <PriorityFlag priority={feature.priority} />
                          <CompactScheduleLabel
                            startDate={feature.startDate}
                            dueDate={feature.dueDate}
                          />
                        </div>
                        <PicAvatarChip pic={pic} />
                      </div>

                      <div className="mt-2.5 border-t border-stone-100 pt-2 dark:border-stone-800">
                        <Button
                          type="button"
                          size="sm"
                          variant="link"
                          onClick={() => {
                            setBoardMode('subtasks');
                            onSelectFeature(feature.id);
                          }}
                          className="text-xs font-semibold text-[#3F6212] dark:text-[#B1E743]"
                        >
                          Lihat Kanban Subtask →
                        </Button>
                      </div>
                    </div>
                  );
                })}

                {items.length === 0 && (
                  <div className="rounded-xl border border-dashed border-stone-300 p-4 text-center text-xs text-stone-500 dark:border-stone-700 dark:text-stone-400">
                    Belum ada Feature
                  </div>
                )}

                {canCreateFeature && onQuickCreateFeature && (
                  <button
                    type="button"
                    onClick={() => onQuickCreateFeature('')}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-stone-300/90 py-2 text-xs font-semibold text-stone-600 transition hover:border-[#B1E743] hover:bg-white hover:text-stone-900 dark:border-stone-700 dark:text-stone-400 dark:hover:border-[#B1E743] dark:hover:bg-[#1C1A19] dark:hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Tambah Feature
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-3.5 dark:border-stone-800 dark:bg-stone-950/35">
            <label
              htmlFor="kanban-feature-scope"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400"
            >
              Feature untuk Kanban Subtask
            </label>
            <Select
              id="kanban-feature-scope"
              aria-label="Pilih Feature untuk Kanban"
              value={selectedFeatureId || ''}
              onChange={(event) => onSelectFeature(event.target.value || null)}
              className="w-full"
            >
              <option value="">Pilih Feature</option>
              {features.map((feature) => (
                <option key={feature.id} value={feature.id}>
                  {feature.title}
                </option>
              ))}
            </Select>
            {selectedFeature && (
              <p className="mt-2 text-xs text-stone-600 dark:text-stone-300">
                Menampilkan subtask dari <strong>{selectedFeature.title}</strong> ({total} subtask).
              </p>
            )}
          </div>

          {!selectedFeature ? (
            <EmptyState
              icon={<Layers3 className="h-6 w-6" />}
              title="Pilih Feature terlebih dahulu"
              description="Kanban hanya menampilkan subtask dari satu Feature agar konteks delivery tetap jelas."
            />
          ) : isForbidden ? (
            <AccessRestricted
              title="Subtask Feature tidak dapat dibuka"
              description="Anda tidak memiliki akses untuk membaca subtask pada Feature ini."
              actionLabel="Pilih Feature lain"
              onAction={() => onSelectFeature(null)}
            />
          ) : error ? (
            <Alert tone="error" title="Kanban tidak dapat dimuat">
              <div className="space-y-3">
                <p>Subtask Feature gagal dimuat. Coba lagi tanpa mengubah data tugas.</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  leftIcon={<RotateCcw className="h-4 w-4" />}
                  onClick={() => setRetryKey((current) => current + 1)}
                >
                  Coba lagi
                </Button>
              </div>
            </Alert>
          ) : isLoadingSubtasks ? (
            <div
              className="flex flex-col gap-4 sm:flex-row sm:overflow-x-auto"
              aria-label="Memuat subtask Kanban"
            >
              {STATUS_COLUMNS.slice(0, 4).map((column) => (
                <Skeleton
                  key={column.key}
                  variant="rectangular"
                  className="h-56 w-full rounded-2xl sm:w-[296px] sm:shrink-0"
                />
              ))}
            </div>
          ) : subtasks.length === 0 ? (
            <EmptyState
              icon={<Layers3 className="h-6 w-6" />}
              title="Belum ada subtask"
              illustration="subtasks"
              description="Feature ini belum memiliki subtask pada halaman data yang tersedia."
            />
          ) : (
            <>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:overflow-x-auto sm:pb-2">
                {subtaskColumnsData.map(({ col, items }) => (
                  <div
                    key={col.key}
                    className={`min-w-0 w-full rounded-2xl border border-stone-200/80 border-t-[3px] ${col.topAccent} bg-stone-50/80 p-3 dark:border-stone-800 dark:bg-stone-950/40 sm:w-[296px] sm:shrink-0 md:w-[308px]`}
                  >
                    <div className="mb-3 flex items-center justify-between gap-2 px-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${col.dotColor}`}
                          aria-hidden="true"
                        />
                        <h3 className="truncate text-[11px] font-extrabold uppercase tracking-wider text-stone-800 dark:text-stone-100">
                          {col.label}
                        </h3>
                      </div>
                      <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-stone-600 shadow-2xs ring-1 ring-stone-200/70 dark:bg-stone-900 dark:text-stone-300 dark:ring-stone-700">
                        {items.length}
                      </span>
                    </div>
                    <div className="space-y-3">
                      {items.map((task) => {
                        const subPic = getTaskPicInfo(task, membersByUserId, true);
                        const area: DeliveryArea | null | undefined = task.deliveryArea;
                        return (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            key={task.id}
                            onClick={() => onSelect(task)}
                            className="min-h-0 w-full justify-start rounded-2xl border border-stone-200/90 bg-white p-3.5 text-left font-normal shadow-2xs transition hover:-translate-y-0.5 hover:border-[#B1E743] hover:bg-white hover:shadow-sm focus:ring-[#B1E743] dark:border-stone-800 dark:bg-[#1C1A19] dark:hover:border-[#B1E743] dark:hover:bg-[#1C1A19] [&>span]:block [&>span]:w-full"
                          >
                            <div className="mb-2 flex items-center justify-between gap-2">
                              {area ? (
                                <span
                                  className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold ${AREA_BADGE_CLASSES[area]}`}
                                >
                                  {AREA_SHORT[area] ?? area}
                                </span>
                              ) : (
                                <span className="rounded-md bg-stone-100 px-1.5 py-0.5 text-[10px] font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                                  Subtask
                                </span>
                              )}
                              <TaskStatusBadge state={task.status} />
                            </div>
                            <span className="line-clamp-2 text-sm font-bold leading-snug text-stone-900 dark:text-white">
                              {task.title}
                            </span>
                            <div className="mt-3 flex items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <PriorityFlag priority={task.priority} />
                                <CompactScheduleLabel
                                  startDate={task.startDate}
                                  dueDate={task.dueDate}
                                />
                              </div>
                              <PicAvatarChip pic={subPic} />
                            </div>
                          </Button>
                        );
                      })}
                      {items.length === 0 && (
                        <div className="rounded-xl border border-dashed border-stone-300 p-4 text-center text-xs text-stone-500 dark:border-stone-700 dark:text-stone-400">
                          Belum ada subtask
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {totalPages > 1 && (
                <nav
                  className="flex items-center justify-between gap-3"
                  aria-label="Pagination subtask Kanban"
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    leftIcon={<ChevronLeft className="h-4 w-4" />}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={page === 1}
                  >
                    Sebelumnya
                  </Button>
                  <span
                    className="text-sm font-medium text-stone-600 dark:text-stone-300"
                    aria-live="polite"
                  >
                    Halaman {page} dari {totalPages} · {total} subtask
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    rightIcon={<ChevronRight className="h-4 w-4" />}
                    onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                    disabled={page === totalPages}
                  >
                    Berikutnya
                  </Button>
                </nav>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
};
