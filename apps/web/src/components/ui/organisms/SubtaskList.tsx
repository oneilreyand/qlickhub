import React, { useState, useMemo } from 'react';
import {
  Plus,
  Code2,
  Layers,
  Bug,
  ChevronsUpDown,
  ListTodo,
  Clock,
  LayoutList,
  Smartphone,
  Cpu,
  GitBranch,
} from 'lucide-react';
import type {
  Task,
  DeliveryArea,
  ProductBrief,
  DeveloperSpecialty,
  Requirement,
  ParentTaskDeliveryTrace,
} from '@qlick/contracts';
import { Accordion } from '../atoms/Accordion';
import { SubtaskAccordionItem } from './SubtaskAccordionItem';
import { SubtaskRoleTimeline } from '../molecules/SubtaskRoleTimeline';
import { SubtaskProgressCharts } from '../molecules/SubtaskProgressCharts';
import { Button } from '../atoms/Button';
import { Input } from '../atoms/Input';
import { Skeleton } from '../atoms/Skeleton';
import { Alert } from '../atoms/Alert';

export const EMPTY_SUBTASKS_ILLUSTRATION_URL =
  'https://res.cloudinary.com/dxgnzhn8l/image/upload/v1787024043/ChatGPT_Image_Aug_18_2026_10_33_31_AM.png';
export const LOCAL_EMPTY_SUBTASKS_ILLUSTRATION_URL = '/illustrations/empty-subtasks.png';

export interface SubtaskListProps {
  subtasks: Task[];
  workspaceId: string;
  parentTask?: Task | null;
  productBrief?: ProductBrief | null;
  trace?: ParentTaskDeliveryTrace | null;
  currentUserId?: string;
  eligibleRequirements?: Requirement[];
  members?: Array<{
    userId: string;
    role: string;
    specialties?: DeveloperSpecialty[];
    user?: { name?: string; email?: string };
  }>;
  isLoading?: boolean;
  error?: string | null;
  canPlan?: boolean;
  canMutate?: boolean;
  unreadCommentMap?: Record<string, number>;
  onClearSubtaskUnread?: (subtaskId: string) => void;
  onOpenCreateModal?: () => void;
  onOpenSubtaskPage?: (subtaskId: string) => void;
  onRetry?: () => void;
  onSubtaskUpdated?: (updated: Task) => void;
  onSubtaskDeleted?: (subtaskId: string) => void;
}

export const SubtaskList: React.FC<SubtaskListProps> = ({
  subtasks,
  workspaceId,
  parentTask = null,
  productBrief = null,
  trace = null,
  currentUserId,
  eligibleRequirements,
  members = [],
  isLoading = false,
  error = null,
  canPlan = false,
  canMutate = true,
  unreadCommentMap,
  onClearSubtaskUnread,
  onOpenCreateModal,
  onOpenSubtaskPage,
  onRetry,
  onSubtaskUpdated,
  onSubtaskDeleted,
}) => {
  const [viewMode, setViewMode] = useState<'table' | 'timeline' | 'handoff'>('table');
  const [selectedArea, setSelectedArea] = useState<DeliveryArea | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const [emptyIllustrationSrc, setEmptyIllustrationSrc] = useState(EMPTY_SUBTASKS_ILLUSTRATION_URL);
  const [emptyIllustrationFailed, setEmptyIllustrationFailed] = useState(false);

  React.useEffect(() => {
    setExpandedIds([]);
  }, [parentTask?.id]);

  // Metrics
  const metrics = useMemo(() => {
    const total = subtasks.length;
    const completed = subtasks.filter((s) => s.status === 'done').length;

    const feTotal = subtasks.filter((s) => s.deliveryArea === 'frontend').length;
    const feDone = subtasks.filter(
      (s) => s.deliveryArea === 'frontend' && s.status === 'done',
    ).length;

    const beTotal = subtasks.filter((s) => s.deliveryArea === 'backend').length;
    const beDone = subtasks.filter(
      (s) => s.deliveryArea === 'backend' && s.status === 'done',
    ).length;

    const mobileTotal = subtasks.filter((s) => s.deliveryArea === 'mobile').length;
    const mobileDone = subtasks.filter(
      (s) => s.deliveryArea === 'mobile' && s.status === 'done',
    ).length;

    const fullstackTotal = subtasks.filter((s) => s.deliveryArea === 'fullstack').length;
    const fullstackDone = subtasks.filter(
      (s) => s.deliveryArea === 'fullstack' && s.status === 'done',
    ).length;

    const qaTotal = subtasks.filter((s) => s.deliveryArea === 'qa').length;
    const qaDone = subtasks.filter((s) => s.deliveryArea === 'qa' && s.status === 'done').length;

    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      total,
      completed,
      feTotal,
      feDone,
      beTotal,
      beDone,
      mobileTotal,
      mobileDone,
      fullstackTotal,
      fullstackDone,
      qaTotal,
      qaDone,
      percent,
    };
  }, [subtasks]);

  // Requirement codes map per subtask from delivery trace
  const requirementCodesBySubtaskId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const node of trace?.requirements ?? []) {
      for (const item of node.implementingSubtasks) {
        const list = map.get(item.id) ?? [];
        if (!list.includes(node.requirement.code)) {
          list.push(node.requirement.code);
          map.set(item.id, list);
        }
      }
    }
    return map;
  }, [trace]);

  const activeAreaFilters = useMemo(
    () =>
      [
        {
          id: 'frontend' as const,
          label: `FE (${metrics.feTotal})`,
          count: metrics.feTotal,
          icon: <Code2 className="h-3 w-3" aria-hidden="true" />,
          activeClass: 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs',
          hoverClass:
            'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100',
        },
        {
          id: 'backend' as const,
          label: `BE (${metrics.beTotal})`,
          count: metrics.beTotal,
          icon: <Layers className="h-3 w-3" aria-hidden="true" />,
          activeClass: 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs',
          hoverClass:
            'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100',
        },
        {
          id: 'mobile' as const,
          label: `MOB (${metrics.mobileTotal})`,
          count: metrics.mobileTotal,
          icon: <Smartphone className="h-3 w-3" aria-hidden="true" />,
          activeClass: 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs',
          hoverClass:
            'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100',
        },
        {
          id: 'fullstack' as const,
          label: `FS (${metrics.fullstackTotal})`,
          count: metrics.fullstackTotal,
          icon: <Cpu className="h-3 w-3" aria-hidden="true" />,
          activeClass: 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs',
          hoverClass:
            'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100',
        },
        {
          id: 'qa' as const,
          label: `QA (${metrics.qaTotal})`,
          count: metrics.qaTotal,
          icon: <Bug className="h-3 w-3" aria-hidden="true" />,
          activeClass: 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs',
          hoverClass:
            'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100',
        },
      ].filter((chip) => chip.count > 0 || selectedArea === chip.id),
    [metrics, selectedArea],
  );

  // Filtered Subtasks
  const filteredSubtasks = useMemo(() => {
    return subtasks.filter((st) => {
      if (selectedArea !== 'all' && st.deliveryArea !== selectedArea) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const titleMatch = st.title.toLowerCase().includes(q);
        const descMatch = (st.description || '').toLowerCase().includes(q);
        if (!titleMatch && !descMatch) return false;
      }
      return true;
    });
  }, [subtasks, selectedArea, searchQuery]);

  const toggleExpandAll = () => {
    if (expandedIds.length === filteredSubtasks.length && filteredSubtasks.length > 0) {
      setExpandedIds([]);
    } else {
      setExpandedIds(filteredSubtasks.map((s) => s.id));
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-16 w-full rounded-2xl" />
        <Skeleton className="h-12 w-full rounded-2xl" />
        <Skeleton className="h-12 w-full rounded-2xl" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert tone="error" title="Subtask tidak tersedia">
        <div className="flex items-center justify-between gap-3">
          <span>{error}</span>
          {onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              Coba Lagi
            </Button>
          )}
        </div>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      {/* 1. Mini Analytics Row (Donut Progress + Area Workload Bars) */}
      {subtasks.length > 0 && (
        <SubtaskProgressCharts
          subtasks={subtasks}
          selectedArea={selectedArea}
          onSelectArea={(area) => {
            setSelectedArea(area);
            if (viewMode !== 'table') setViewMode('table');
          }}
        />
      )}

      {/* 2. Unified ClickUp Toolbar */}
      <div className="rounded-2xl border border-stone-200/90 bg-white p-3.5 shadow-xs space-y-3 dark:border-stone-800 dark:bg-[#1C1A19]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-xs font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
              <ListTodo
                className="h-4 w-4 shrink-0 text-stone-700 dark:text-[#B1E743]"
                aria-hidden="true"
              />
              <span>Subtask Langsung ({subtasks.length})</span>
            </span>
            <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              • {metrics.completed}/{metrics.total} Selesai ({metrics.percent}%)
            </span>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:justify-end">
            {/* View Mode Switcher (Tabel | Timeline | Handoff) */}
            <div
              role="tablist"
              aria-label="Mode tampilan subtask"
              className="flex items-center gap-1 bg-stone-100 dark:bg-stone-800/80 p-0.5 rounded-xl border border-stone-200/80 dark:border-stone-700/80"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'table'}
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  viewMode === 'table'
                    ? 'bg-[#B1E743] text-[#141413] font-bold shadow-xs dark:bg-[#B1E743] dark:text-[#141413]'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
                title="Lihat daftar Subtask dalam tabel ringkas yang bisa di-expand"
              >
                <LayoutList className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tabel</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'timeline'}
                onClick={() => setViewMode('timeline')}
                aria-label="Timeline jadwal subtask"
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  viewMode === 'timeline'
                    ? 'bg-[#B1E743] text-[#141413] font-bold shadow-xs dark:bg-[#B1E743] dark:text-[#141413]'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
                title="Lihat Gantt kalender jadwal Subtask"
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Timeline</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'handoff'}
                onClick={() => setViewMode('handoff')}
                aria-label="Alur Handoff Antarperan"
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  viewMode === 'handoff'
                    ? 'bg-[#B1E743] text-[#141413] font-bold shadow-xs dark:bg-[#B1E743] dark:text-[#141413]'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
                title="Lihat alur handoff PO -> BE -> FE -> QA dan hambatan jadwal"
              >
                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Handoff</span>
              </button>
            </div>

            {viewMode === 'table' && filteredSubtasks.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={toggleExpandAll}
                className="min-h-[34px] text-xs px-2.5 text-stone-600 dark:text-stone-400"
                leftIcon={<ChevronsUpDown className="h-3.5 w-3.5" />}
              >
                {expandedIds.length === filteredSubtasks.length && filteredSubtasks.length > 0
                  ? 'Tutup Semua'
                  : 'Buka Semua'}
              </Button>
            )}

            {canPlan && onOpenCreateModal && (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={onOpenCreateModal}
                className="min-h-[34px] text-xs px-3"
              >
                + Subtask
              </Button>
            )}
          </div>
        </div>

        {/* Single-row Filter & Search inside Toolbar (Tabel mode) */}
        {viewMode === 'table' && subtasks.length > 0 && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1 border-t border-stone-100 dark:border-stone-800/80">
            <div className="flex flex-wrap items-center gap-1 bg-stone-100 dark:bg-stone-800/60 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setSelectedArea('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  selectedArea === 'all'
                    ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
              >
                Semua ({subtasks.length})
              </button>
              {activeAreaFilters.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setSelectedArea(chip.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1 ${
                    selectedArea === chip.id ? chip.activeClass : chip.hoverClass
                  }`}
                >
                  {chip.icon}
                  <span>{chip.label}</span>
                </button>
              ))}
            </div>

            <div className="w-full sm:w-52">
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari Subtask..."
                aria-label="Cari Subtask"
                className="h-8 text-xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* 3. RENDER SELECTED VIEW */}
      {viewMode === 'timeline' || viewMode === 'handoff' ? (
        <SubtaskRoleTimeline
          displayMode={viewMode}
          focusFeatureSchedule={true}
          parentTask={
            parentTask ||
            ({
              id: 'fallback',
              title: 'Task',
              startDate: null,
              dueDate: null,
              status: 'todo',
            } as Task)
          }
          subtasks={subtasks}
          productBrief={productBrief}
          members={members}
          canMutate={canMutate}
          onSubtaskUpdated={onSubtaskUpdated}
        />
      ) : (
        <>
          {/* Subtasks Table-Accordion List / Empty State */}
          {subtasks.length === 0 ? (
            <div className="py-10 sm:py-12 px-4 text-center border border-dashed border-stone-200 dark:border-stone-800 rounded-2xl bg-stone-50/50 dark:bg-stone-900/30 space-y-4 animate-fadeIn">
              <div className="flex justify-center">
                {!emptyIllustrationFailed && (
                  <img
                    src={emptyIllustrationSrc}
                    alt="Belum ada Subtask"
                    className="dark:hidden w-full max-w-[260px] sm:max-w-[320px] md:max-w-[380px] h-auto max-h-60 sm:max-h-72 object-contain mx-auto transition-transform duration-300 hover:scale-[1.03] drop-shadow-xs"
                    loading="lazy"
                    onError={() => {
                      if (emptyIllustrationSrc !== LOCAL_EMPTY_SUBTASKS_ILLUSTRATION_URL) {
                        setEmptyIllustrationSrc(LOCAL_EMPTY_SUBTASKS_ILLUSTRATION_URL);
                      } else {
                        setEmptyIllustrationFailed(true);
                      }
                    }}
                  />
                )}
                <div
                  className={
                    emptyIllustrationFailed
                      ? 'flex items-center justify-center py-2'
                      : 'hidden dark:flex items-center justify-center py-2'
                  }
                >
                  <div className="relative grid h-16 w-16 place-items-center rounded-2xl bg-stone-100 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-inner">
                    <div className="absolute inset-0 rounded-2xl bg-[#B1E743]/10 blur-lg pointer-events-none" />
                    <ListTodo className="h-7 w-7 text-stone-700 dark:text-[#B1E743]" />
                  </div>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 font-medium max-w-sm mx-auto leading-relaxed">
                Belum ada Subtask yang dibuat di bawah Task ini.
              </p>
              {canPlan && onOpenCreateModal && (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                  onClick={onOpenCreateModal}
                  className="mt-2"
                >
                  Rencanakan Subtask Pertama
                </Button>
              )}
            </div>
          ) : filteredSubtasks.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-stone-200 dark:border-stone-800 rounded-2xl bg-stone-50/50 dark:bg-stone-900/30 text-xs text-stone-500 dark:text-stone-400">
              Tidak ada Subtask yang cocok dengan area atau pencarian yang dipilih.
            </div>
          ) : (
            <div className="space-y-2">
              <div
                aria-hidden="true"
                className="hidden sm:flex items-center justify-between rounded-xl border border-stone-200/80 bg-stone-50/80 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:border-stone-800 dark:bg-stone-900/60 dark:text-stone-400"
              >
                <span>Daftar Subtask · Area &amp; Jadwal</span>
                <span>PIC · Status · Halaman</span>
              </div>
              <Accordion value={expandedIds} onValueChange={setExpandedIds} allowMultiple={true}>
                {filteredSubtasks.map((st) => (
                  <SubtaskAccordionItem
                    key={st.id}
                    subtask={st}
                    workspaceId={workspaceId}
                    currentUserId={currentUserId}
                    eligibleRequirements={eligibleRequirements}
                    members={members}
                    canMutate={canMutate}
                    canPlan={canPlan}
                    requirementCodes={requirementCodesBySubtaskId.get(st.id)}
                    initialUnreadCount={unreadCommentMap?.[st.id] || 0}
                    onClearUnread={() => onClearSubtaskUnread?.(st.id)}
                    onOpenSubtaskPage={onOpenSubtaskPage}
                    onSubtaskUpdated={onSubtaskUpdated}
                    onSubtaskDeleted={onSubtaskDeleted}
                  />
                ))}
              </Accordion>
              {canPlan && onOpenCreateModal && (
                <button
                  type="button"
                  onClick={onOpenCreateModal}
                  className="flex w-full min-h-[44px] sm:min-h-[38px] items-center gap-2 rounded-xl border border-dashed border-stone-200/90 px-4 py-2 text-xs font-semibold text-stone-500 transition-colors hover:border-[#7CB518] hover:bg-[#F1F9DC]/40 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7CB518] dark:border-stone-800 dark:text-stone-400 dark:hover:border-[#B1E743]/60 dark:hover:bg-[#253014]/40 dark:hover:text-stone-100"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tambah subtask baru</span>
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
