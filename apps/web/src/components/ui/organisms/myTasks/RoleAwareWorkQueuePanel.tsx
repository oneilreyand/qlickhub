import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ListChecks,
  RefreshCw,
} from 'lucide-react';
import type { WorkQueueItem } from '@qlick/contracts';
import type { RoleAwareWorkQueueViewState } from '../../../../lib/hooks/useRoleAwareWorkQueue';
import { useDebounce } from '../../../../lib/hooks/useDebounce';
import {
  matchesDueFilter,
  sortQueueItems,
  type DueFilter,
} from '../../../../lib/utils/workQueueFilters';
import { Alert } from '../../atoms/Alert';
import { Badge } from '../../atoms/Badge';
import { Button } from '../../atoms/Button';
import { Skeleton } from '../../atoms/Skeleton';
import { EmptyState } from '../../molecules/EmptyState';
import {
  bucketBadgeVariants,
  bucketIcons,
  bucketLabels,
} from './workQueueConstants';
import { WorkQueueContextRail } from './WorkQueueContextRail';
import { WorkQueueRow } from './WorkQueueRow';
import { WorkQueueToolbar } from './WorkQueueToolbar';

export interface RoleAwareWorkQueuePanelProps {
  state: RoleAwareWorkQueueViewState;
  selectedTaskId?: string | null;
  onRefresh: () => void;
  onOpenItem: (item: WorkQueueItem) => void | Promise<void>;
  /** Id pengguna aktif; pesan milik sendiri ditampilkan sebagai "Anda". */
  currentUserId?: string | null;
  /** Balas langsung pesan serah-terima (AC-4.4). Tanpa prop ini, kotak Balas tidak tampil. */
  onReplyItem?: (item: WorkQueueItem, body: string) => Promise<void>;
  /** Ambil subtask terbuka (AC-5.10). Tanpa prop ini, kartu Tersedia hanya bisa dilihat. */
  onClaimItem?: (item: WorkQueueItem) => Promise<void>;
  /** UXP-7 (F13): Developer tanpa spesialisasi; pesan kosong menjelaskan sebabnya. */
  developerWithoutSpecialty?: boolean;
  /** Tampilkan tombol Muat ulang di dalam panel (false bila sudah ditampilkan di header halaman). */
  showRefreshButton?: boolean;
}

const SECTION_LIMIT = 5;

export const RoleAwareWorkQueuePanel: React.FC<RoleAwareWorkQueuePanelProps> = ({
  state,
  selectedTaskId,
  onRefresh,
  onOpenItem,
  currentUserId,
  onReplyItem,
  onClaimItem,
  developerWithoutSpecialty = false,
  showRefreshButton = true,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [bucketFilter, setBucketFilter] = useState('all');
  const [dueFilter, setDueFilter] = useState<DueFilter>('all');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  // E2E-SDLC-FLOW P7: "Menunggu Orang Lain" hanya informasi, jadi dilipat secara default.
  const [waitingOpen, setWaitingOpen] = useState(false);
  const [openingItemId, setOpeningItemId] = useState<string | null>(null);
  const [claimingItemId, setClaimingItemId] = useState<string | null>(null);
  const [historyItemId, setHistoryItemId] = useState<string | null>(null);
  const [inspectedItemId, setInspectedItemId] = useState<string | null>(null);
  const [replyingItemId, setReplyingItemId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  const debouncedSearchQuery = useDebounce(searchQuery, 250).trim().toLowerCase();
  const buckets = useMemo(() => state.queue?.buckets || [], [state.queue?.buckets]);
  const totalItems = useMemo(
    () => buckets.reduce((sum, bucket) => sum + bucket.total, 0),
    [buckets],
  );

  // Satu daftar tanpa tab: tiap jenis pekerjaan jadi seksi, seksi kosong disembunyikan.
  const sections = useMemo(
    () =>
      buckets
        .filter((bucket) => bucket.total > 0)
        .filter((bucket) => bucketFilter === 'all' || bucket.code === bucketFilter)
        .map((bucket) => ({
          bucket,
          items: sortQueueItems(
            bucket.items.filter((item) => {
              if (priorityFilter !== 'all' && item.priority !== priorityFilter) return false;
              if (!matchesDueFilter(item.dueDate, dueFilter)) return false;
              if (!debouncedSearchQuery) return true;
              return [item.title, item.reason, item.nextAction.label, item.subjectId].some(
                (value) => value.toLowerCase().includes(debouncedSearchQuery),
              );
            }),
          ),
        })),
    [buckets, bucketFilter, debouncedSearchQuery, dueFilter, priorityFilter],
  );
  const visibleCount = sections.reduce((sum, section) => sum + section.items.length, 0);

  const resetFilters = () => {
    setBucketFilter('all');
    setDueFilter('all');
    setPriorityFilter('all');
    setSearchQuery('');
  };

  const openItem = async (item: WorkQueueItem) => {
    setOpeningItemId(item.id);
    try {
      await onOpenItem(item);
    } finally {
      setOpeningItemId(null);
    }
  };

  // Kegagalan klaim (409/403) ditangani halaman lewat notifikasi dan muat ulang antrean.
  const claimItem = async (item: WorkQueueItem) => {
    if (!onClaimItem || claimingItemId) return;
    setClaimingItemId(item.id);
    try {
      await onClaimItem(item);
    } finally {
      setClaimingItemId(null);
    }
  };

  const sendReply = async (item: WorkQueueItem) => {
    const body = replyBody.trim();
    if (!body || !onReplyItem || isSendingReply) return;
    setIsSendingReply(true);
    setReplyError(null);
    try {
      await onReplyItem(item, body);
      setReplyBody('');
      setReplyingItemId(null);
    } catch (error) {
      setReplyError(error instanceof Error ? error.message : 'Balasan gagal dikirim.');
    } finally {
      setIsSendingReply(false);
    }
  };

  // "Mulai dari sini" (AC-4.1): satu item siap ditindak paling mendesak dari bucket kerja yang
  // lolos filter, untuk semua peran. Tidak diulang di grupnya.
  const startHere = useMemo(
    () =>
      sortQueueItems(
        sections
          .filter(
            ({ bucket }) =>
              bucket.code !== 'waiting_on_others' && bucket.code !== 'available_to_claim',
          )
          .flatMap(({ items }) => items)
          .filter((item) => item.workState === 'actionable'),
      )[0] ?? null,
    [sections],
  );

  const inspectedItem = useMemo(() => {
    if (!inspectedItemId) return null;
    for (const bucket of buckets) {
      const found = bucket.items.find((item) => item.id === inspectedItemId);
      if (found) return found;
    }
    return null;
  }, [buckets, inspectedItemId]);

  const handleToggleInspect = (item: WorkQueueItem) => {
    setInspectedItemId((current) => (current === item.id ? null : item.id));
  };

  const renderRow = (item: WorkQueueItem, variant: 'row' | 'hero' = 'row') => (
    <WorkQueueRow
      key={item.id}
      item={item}
      workspaceId={state.queue?.workspaceId}
      variant={variant}
      isSelected={item.subjectType !== 'bug' && item.subjectId === selectedTaskId}
      isInspected={inspectedItemId === item.id}
      currentUserId={currentUserId}
      openingItemId={openingItemId}
      claimingItemId={claimingItemId}
      historyOpen={historyItemId === item.id}
      replyOpen={replyingItemId === item.id}
      replyBody={replyBody}
      isSendingReply={isSendingReply}
      replyError={replyError}
      onOpenItem={openItem}
      onClaimItem={onClaimItem ? claimItem : undefined}
      onToggleHistory={(itemId) =>
        setHistoryItemId((current) => (current === itemId ? null : itemId))
      }
      onStartReply={
        onReplyItem
          ? (itemId) => {
              setReplyingItemId(itemId);
              setReplyBody('');
              setReplyError(null);
            }
          : undefined
      }
      onCancelReply={() => setReplyingItemId(null)}
      onReplyBodyChange={setReplyBody}
      onSendReply={sendReply}
      onInspectItem={handleToggleInspect}
    />
  );

  if (state.isLoading) {
    return (
      <section className="space-y-4" aria-label="Memuat antrean kerja sesuai peran">
        <Skeleton variant="rectangular" className="h-24 rounded-2xl" />
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-3">
            <Skeleton variant="rectangular" className="h-32 rounded-2xl" />
            <Skeleton variant="rectangular" className="h-28 rounded-2xl" />
          </div>
          <Skeleton variant="rectangular" className="hidden h-64 rounded-2xl xl:block" />
        </div>
      </section>
    );
  }

  if (state.permissionDenied) {
    return (
      <Alert
        tone="warning"
        title="Akses antrean kerja ditolak"
        icon={<AlertTriangle className="h-4 w-4" />}
      >
        Keanggotaan Workspace Anda tidak mengizinkan akses ke antrean ini.
      </Alert>
    );
  }

  if (state.error) {
    return (
      <div className="space-y-3">
        <Alert
          tone="error"
          title="Antrean kerja Anda tidak dapat dimuat"
          icon={<AlertTriangle className="h-4 w-4" />}
        >
          {state.error}
        </Alert>
        <Button
          variant="outline"
          size="md"
          onClick={onRefresh}
          leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
        >
          Coba lagi
        </Button>
      </div>
    );
  }

  if (!state.queue || buckets.length === 0) {
    return (
      <EmptyState
        icon={<ListChecks className="h-5 w-5" />}
        title="Antrean kerja belum tersedia"
        description="Pilih Workspace aktif untuk memuat pekerjaan berikutnya sesuai peran Anda."
      />
    );
  }

  return (
    <section className="space-y-4" aria-labelledby="role-aware-queue-title">
      <h2 id="role-aware-queue-title" className="sr-only">
        Yang perlu Anda perhatikan
      </h2>

      {showRefreshButton && (
        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={onRefresh}
            disabled={state.isLoading}
            leftIcon={
              <RefreshCw
                className={`h-3.5 w-3.5 ${state.isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            }
            aria-label="Muat ulang antrean kerja"
            className="shrink-0 text-stone-600 dark:text-stone-300"
          >
            Muat ulang
          </Button>
        </div>
      )}

      {totalItems > 0 && (
        <WorkQueueToolbar
          buckets={buckets}
          totalItems={totalItems}
          visibleCount={visibleCount}
          bucketFilter={bucketFilter}
          dueFilter={dueFilter}
          priorityFilter={priorityFilter}
          searchQuery={searchQuery}
          onBucketFilterChange={setBucketFilter}
          onDueFilterChange={setDueFilter}
          onPriorityFilterChange={setPriorityFilter}
          onSearchQueryChange={setSearchQuery}
          onResetFilters={resetFilters}
        />
      )}

      {visibleCount === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5" />}
          title={totalItems === 0 ? 'Belum ada pekerjaan' : 'Tidak ada tindakan yang cocok'}
          description={
            totalItems === 0
              ? developerWithoutSpecialty
                ? 'Spesialisasi Developer Anda (Frontend, Backend, Mobile, atau Fullstack) belum diatur, jadi subtask terbuka belum bisa dicocokkan dengan Anda. Minta Owner atau Admin mengaturnya di Tim & Akses.'
                : 'Saat ini tidak ada pekerjaan yang membutuhkan perhatian Anda.'
              : 'Hapus pencarian atau filter prioritas untuk melihat semua pekerjaan.'
          }
        />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
          <div className="min-w-0 space-y-5">
            {startHere && (
              <section aria-labelledby="start-here-title">
                <h3
                  id="start-here-title"
                  className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#3F6212] dark:text-[#B1E743]"
                >
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  Mulai dari sini
                </h3>
                {renderRow(startHere, 'hero')}
              </section>
            )}

            <div className="space-y-4">
              {sections.map(({ bucket, items: allItems }) => {
                if (allItems.length === 0) return null;
                const isExpanded = expanded[bucket.code] === true;
                const listItems = allItems.filter((item) => item.id !== startHere?.id);
                if (listItems.length === 0) return null;
                const items = isExpanded ? listItems : listItems.slice(0, SECTION_LIMIT);
                const collapsible = bucket.code === 'waiting_on_others';
                const isOpen = !collapsible || waitingOpen || bucketFilter === bucket.code;
                const countLabel =
                  allItems.length === bucket.total
                    ? bucket.total
                    : `${allItems.length} dari ${bucket.total}`;
                const listId = `work-queue-bucket-${bucket.code}`;

                return (
                  <section
                    key={bucket.code}
                    aria-label={bucketLabels[bucket.code]}
                    className={`overflow-hidden rounded-2xl border ${
                      collapsible && !isOpen
                        ? 'border-dashed border-stone-300 bg-white dark:border-stone-700 dark:bg-[#1C1A19]'
                        : 'border-stone-200/80 bg-white shadow-xs dark:border-stone-800 dark:bg-[#1C1A19]'
                    }`}
                  >
                    <div
                      className={`flex items-center justify-between gap-2 px-4 py-2.5 ${
                        isOpen
                          ? 'border-b border-stone-200/80 bg-stone-50/80 dark:border-stone-800 dark:bg-stone-900/50'
                          : ''
                      }`}
                    >
                      <h3 className="flex items-center gap-2 text-xs font-bold text-stone-900 dark:text-stone-100">
                        {collapsible ? (
                          <button
                            type="button"
                            className="flex min-h-[36px] items-center gap-2 rounded-md text-left hover:text-stone-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B1E743] dark:hover:text-stone-300"
                            aria-expanded={isOpen}
                            aria-controls={listId}
                            onClick={() => setWaitingOpen((open) => !open)}
                          >
                            {isOpen ? (
                              <ChevronDown className="h-4 w-4 text-stone-500" aria-hidden="true" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-stone-500" aria-hidden="true" />
                            )}
                            {bucketIcons[bucket.code]}
                            <span>{bucketLabels[bucket.code]}</span>
                            <span className="font-normal text-stone-500 dark:text-stone-400">
                              {countLabel} · {isOpen ? 'Sembunyikan' : 'Tampilkan'}
                            </span>
                          </button>
                        ) : (
                          <>
                            <Badge variant={bucketBadgeVariants[bucket.code]} size="sm">
                              <span className="inline-flex items-center gap-1.5">
                                {bucketIcons[bucket.code]}
                                <span>{bucketLabels[bucket.code]}</span>
                              </span>
                            </Badge>
                            <span className="font-mono text-xs font-semibold text-stone-500 dark:text-stone-400">
                              {countLabel}
                            </span>
                          </>
                        )}
                      </h3>
                    </div>

                    {isOpen && (
                      <div id={listId}>{items.map((item) => renderRow(item, 'row'))}</div>
                    )}

                    {isOpen && listItems.length > SECTION_LIMIT && (
                      <div className="border-t border-stone-100 px-4 py-2 dark:border-stone-800">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setExpanded((prev) => ({ ...prev, [bucket.code]: !isExpanded }))
                          }
                        >
                          {isExpanded
                            ? 'Tampilkan lebih sedikit'
                            : `Tampilkan ${listItems.length - SECTION_LIMIT} lagi`}
                        </Button>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          </div>

          <WorkQueueContextRail
            workspaceId={state.queue.workspaceId}
            buckets={buckets}
            inspectedItem={inspectedItem}
            currentUserId={currentUserId}
            activeBucketFilter={bucketFilter}
            onSelectBucketFilter={setBucketFilter}
            onCloseInspect={() => setInspectedItemId(null)}
            onOpenItem={openItem}
          />
        </div>
      )}
    </section>
  );
};
