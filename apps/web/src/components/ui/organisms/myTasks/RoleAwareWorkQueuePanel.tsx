import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bug,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Hand,
  Hourglass,
  ListChecks,
  RefreshCw,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { WorkQueueBucketCode, WorkQueueItem } from '@qlick/contracts';
import type { RoleAwareWorkQueueViewState } from '../../../../lib/hooks/useRoleAwareWorkQueue';
import { useDebounce } from '../../../../lib/hooks/useDebounce';
import { getQueueItemActionLabel } from '../../../../lib/utils/workQueueRoute';
import { priorityLabel, workStatusLabel } from '../../../../lib/utils/workLabels';
import { queueReasonText } from '../../../../lib/utils/queueReason';
import { InlineCodeText } from '../../atoms/InlineCodeText';
import {
  DUE_FILTER_OPTIONS,
  matchesDueFilter,
  sortQueueItems,
  type DueFilter,
} from '../../../../lib/utils/workQueueFilters';
import { Alert } from '../../atoms/Alert';
import { Badge } from '../../atoms/Badge';
import { Button } from '../../atoms/Button';
import { Card } from '../../atoms/Card';
import { Select } from '../../atoms/Select';
import { Skeleton } from '../../atoms/Skeleton';
import { HandoffTimeline } from '../HandoffTimeline';
import { EmptyState } from '../../molecules/EmptyState';
import { SearchInput } from '../../molecules/SearchInput';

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
}

const bucketIcons: Record<WorkQueueBucketCode, React.ReactNode> = {
  po_requirement_work: <FileCheck2 className="h-4 w-4" aria-hidden="true" />,
  po_release_decision: <ShieldCheck className="h-4 w-4" aria-hidden="true" />,
  po_timeline_work: <Calendar className="h-4 w-4" aria-hidden="true" />,
  dev_assigned_work: <ListChecks className="h-4 w-4" aria-hidden="true" />,
  dev_blocked_work: <AlertTriangle className="h-4 w-4" aria-hidden="true" />,
  dev_bug_fix: <Wrench className="h-4 w-4" aria-hidden="true" />,
  qa_test_work: <ClipboardCheck className="h-4 w-4" aria-hidden="true" />,
  qa_retest_work: <Bug className="h-4 w-4" aria-hidden="true" />,
  qa_sign_off: <CheckCircle2 className="h-4 w-4" aria-hidden="true" />,
  waiting_on_others: <Hourglass className="h-4 w-4" aria-hidden="true" />,
  available_to_claim: <Hand className="h-4 w-4" aria-hidden="true" />,
};

const priorityVariants = {
  urgent: 'blocked',
  high: 'review',
  medium: 'info',
  low: 'draft',
} as const;

const bucketLabels: Record<WorkQueueBucketCode, string> = {
  po_requirement_work: 'Pekerjaan Requirement',
  po_release_decision: 'Keputusan Rilis',
  po_timeline_work: 'Pekerjaan Timeline',
  dev_assigned_work: 'Pekerjaan yang Ditugaskan',
  dev_blocked_work: 'Perlu Perbaikan',
  dev_bug_fix: 'Perbaikan Bug',
  qa_test_work: 'Pengujian dan Review',
  qa_retest_work: 'Pekerjaan Retest',
  qa_sign_off: 'Persetujuan QA',
  waiting_on_others: 'Menunggu Orang Lain',
  available_to_claim: 'Tersedia untuk Diambil',
};

const actionLabels: Record<string, string> = {
  add_requirement: 'Tambahkan Requirement',
  complete_requirement: 'Lengkapi Requirement',
  approve_product_brief: 'Setujui Brief',
  record_release_decision: 'Catat Keputusan Rilis',
  schedule_feature: 'Atur Jadwal Feature',
  review_timeline: 'Tinjau Timeline',
  start_subtask: 'Mulai Subtask',
  continue_subtask: 'Lanjutkan Subtask',
  address_review_feedback: 'Tindak Lanjuti Masukan Review',
  continue_bug_fix: 'Lanjutkan Perbaikan Bug',
  start_bug_fix: 'Mulai Perbaikan Bug',
  review_subtask: 'Tinjau Subtask',
  resume_qa_task: 'Lanjutkan Task QA',
  execute_qa_task: 'Kerjakan Task QA',
  verify_bug_fix: 'Verifikasi Perbaikan Bug',
  record_qa_sign_off: 'Catat Persetujuan QA',
  view_context: 'Lihat konteks',
  claim_subtask: 'Ambil Subtask',
};

const workStateCopy = {
  actionable: { label: 'Siap ditindak', variant: 'passed' as const, action: 'Buka pekerjaan' },
  blocked: { label: 'Ada prasyarat', variant: 'review' as const, action: 'Lihat prasyarat' },
  read_only: { label: 'Informasi', variant: 'neutral' as const, action: 'Lihat konteks' },
};

/** Kata kerja tombol utama: tindakan berikutnya bila kartu bisa langsung dikerjakan (F6). */
function primaryActionLabel(item: WorkQueueItem): string {
  const fallback = workStateCopy[item.workState].action;
  const special = getQueueItemActionLabel(item, '');
  if (special) return special;
  if (item.workState !== 'actionable') return fallback;
  return actionLabels[item.nextAction.code] || fallback;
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

  const renderItemCard = (item: WorkQueueItem) => {
    const isSelected = item.subjectType !== 'bug' && item.subjectId === selectedTaskId;
    const isWaiting = item.bucketCode === 'waiting_on_others';
    const isAvailable = item.bucketCode === 'available_to_claim';
    return (
      <Card
        key={item.id}
        className={`p-4 transition-colors ${
          isSelected ? 'border-[#B1E743] bg-[#B1E743]/5 ring-2 ring-[#B1E743]/20' : ''
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div>
              <h4 className="break-words text-sm font-extrabold text-stone-900 dark:text-stone-100">
                {isAvailable ? (
                  item.title
                ) : (
                  <button
                    type="button"
                    className="text-left underline-offset-2 hover:underline focus-visible:rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7CB518] disabled:cursor-not-allowed"
                    disabled={openingItemId !== null}
                    onClick={() => void openItem(item)}
                  >
                    {item.title}
                  </button>
                )}
              </h4>
              <p className="mt-1 text-sm leading-relaxed text-stone-700 dark:text-stone-200">
                {queueReasonText(item)}
              </p>
            </div>
            {item.lastMessage && (
              <div className="rounded-xl border border-stone-200/80 bg-stone-50 px-3 py-2 dark:border-stone-800 dark:bg-stone-900/40">
                <p className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                  Pesan dari{' '}
                  {item.sender
                    ? item.sender.id === currentUserId
                      ? 'Anda'
                      : item.sender.name
                    : 'tim'}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-stone-800 dark:text-stone-200">
                  <InlineCodeText text={item.lastMessage.body} />
                </p>
                {onReplyItem && !isWaiting && replyingItemId !== item.id && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-1 -ml-2"
                    onClick={() => {
                      setReplyingItemId(item.id);
                      setReplyBody('');
                      setReplyError(null);
                    }}
                    aria-label={`Balas pesan: ${item.title}`}
                  >
                    Balas
                  </Button>
                )}
                {onReplyItem && !isWaiting && replyingItemId === item.id && (
                  <div className="mt-2 space-y-2">
                    <label
                      htmlFor={`reply-${item.id}`}
                      className="sr-only"
                    >{`Balasan untuk ${item.title}`}</label>
                    <textarea
                      id={`reply-${item.id}`}
                      value={replyBody}
                      onChange={(event) => setReplyBody(event.target.value)}
                      rows={2}
                      maxLength={2000}
                      autoFocus
                      placeholder="Tulis balasan"
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-stone-700 dark:bg-[#1C1A19] dark:text-stone-100"
                    />
                    {replyError && (
                      <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                        {replyError}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        isLoading={isSendingReply}
                        disabled={!replyBody.trim()}
                        onClick={() => void sendReply(item)}
                      >
                        Kirim balasan
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isSendingReply}
                        onClick={() => setReplyingItemId(null)}
                      >
                        Batal
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
            {(item.priority || item.dueDate) && (
              <div className="flex flex-wrap items-center gap-2">
                {item.priority && (
                  <Badge variant={priorityVariants[item.priority]} size="sm">
                    Prioritas {priorityLabel(item.priority)}
                  </Badge>
                )}
                {item.dueDate && (
                  <Badge variant="neutral" size="sm">
                    <Calendar className="mr-1 h-3 w-3 text-stone-400" aria-hidden="true" />
                    Tenggat {item.dueDate}
                  </Badge>
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
              <span className="font-semibold text-stone-800 dark:text-stone-200">
                {isWaiting
                  ? (item.waitingOn?.label ?? 'Menunggu orang lain')
                  : `Berikutnya: ${actionLabels[item.nextAction.code] || item.nextAction.label}`}
              </span>
              <span className="text-stone-300 dark:text-stone-600">•</span>
              <span>{workStatusLabel(item.subjectType, item.status)}</span>
              {item.workState === 'blocked' && (
                <>
                  <span className="text-stone-300 dark:text-stone-600">•</span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                    Ada prasyarat
                  </span>
                </>
              )}
            </div>
          </div>
          {isAvailable ? (
            <Button
              variant="primary"
              size="md"
              className="w-full sm:w-auto"
              isLoading={claimingItemId === item.id}
              disabled={!onClaimItem || (claimingItemId !== null && claimingItemId !== item.id)}
              onClick={() => void claimItem(item)}
              leftIcon={<Hand className="h-4 w-4" aria-hidden="true" />}
              aria-label={`Ambil: ${item.title}`}
            >
              Ambil
            </Button>
          ) : (
            <Button
              variant={isWaiting ? 'outline' : 'primary'}
              size="md"
              className="w-full sm:w-auto"
              isLoading={openingItemId === item.id}
              disabled={openingItemId !== null && openingItemId !== item.id}
              onClick={() => void openItem(item)}
              rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
              aria-label={
                isWaiting
                  ? `${primaryActionLabel(item)}: ${item.title}. ${item.waitingOn?.label ?? 'Menunggu orang lain'}`
                  : `${primaryActionLabel(item)}: ${item.title}. Tindakan berikutnya: ${actionLabels[item.nextAction.code] || item.nextAction.label}`
              }
            >
              {primaryActionLabel(item)}
            </Button>
          )}
        </div>
        {state.queue && !isAvailable && (
          <div className="mt-3 border-t border-stone-100 pt-2 dark:border-stone-800">
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2"
              aria-expanded={historyItemId === item.id}
              aria-label={`Riwayat serah-terima: ${item.title}`}
              onClick={() => setHistoryItemId((current) => (current === item.id ? null : item.id))}
            >
              {historyItemId === item.id ? 'Sembunyikan riwayat' : 'Riwayat'}
            </Button>
            {historyItemId === item.id && (
              <div className="mt-2">
                <HandoffTimeline
                  workspaceId={state.queue.workspaceId}
                  featureTaskId={item.featureTaskId}
                  currentUserId={currentUserId}
                />
              </div>
            )}
          </div>
        )}
      </Card>
    );
  };

  if (state.isLoading) {
    return (
      <section className="space-y-4" aria-label="Memuat antrean kerja sesuai peran">
        <div className="grid gap-3 sm:grid-cols-3">
          {[1, 2, 3].map((id) => (
            <Skeleton key={id} variant="rectangular" className="h-20 rounded-2xl" />
          ))}
        </div>
        <Skeleton variant="rectangular" className="h-28 rounded-2xl" />
        <Skeleton variant="rectangular" className="h-28 rounded-2xl" />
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

      {startHere && (
        <section aria-labelledby="start-here-title">
          <h3
            id="start-here-title"
            className="mb-2 flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            Mulai dari sini
          </h3>
          <div className="space-y-3">{renderItemCard(startHere)}</div>
        </section>
      )}

      {totalItems > 0 && (
        <div className="space-y-2.5">
          {buckets.filter((bucket) => bucket.total > 0).length > 1 && (
            <div
              role="group"
              aria-label="Filter cepat jenis pekerjaan"
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                aria-pressed={bucketFilter === 'all'}
                onClick={() => setBucketFilter('all')}
                className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7CB518] ${
                  bucketFilter === 'all'
                    ? 'border-[#B1E743] bg-[#F1F9DC] text-[#141413] dark:border-[#B1E743]/50 dark:bg-[#253014] dark:text-[#B1E743]'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-[#1C1A19] dark:text-stone-300 dark:hover:bg-stone-800'
                }`}
              >
                <span>Semua</span>
                <span className="font-mono text-[11px]">{totalItems}</span>
              </button>
              {buckets
                .filter((bucket) => bucket.total > 0)
                .map((bucket) => {
                  const active = bucketFilter === bucket.code;
                  return (
                    <button
                      key={bucket.code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setBucketFilter(active ? 'all' : bucket.code)}
                      className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7CB518] ${
                        active
                          ? 'border-[#B1E743] bg-[#F1F9DC] text-[#141413] dark:border-[#B1E743]/50 dark:bg-[#253014] dark:text-[#B1E743]'
                          : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-[#1C1A19] dark:text-stone-300 dark:hover:bg-stone-800'
                      }`}
                    >
                      {bucketIcons[bucket.code]}
                      <span>{bucketLabels[bucket.code]}</span>
                      <span className="font-mono text-[11px]">{bucket.total}</span>
                    </button>
                  );
                })}
            </div>
          )}

          <div className="grid w-full gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              value={bucketFilter}
              onChange={(event) => setBucketFilter(event.target.value)}
              aria-label="Filter antrean kerja berdasarkan jenis pekerjaan"
            >
              <option value="all">Semua jenis pekerjaan</option>
              {buckets
                .filter((bucket) => bucket.total > 0)
                .map((bucket) => (
                  <option key={bucket.code} value={bucket.code}>
                    {bucketLabels[bucket.code]}
                  </option>
                ))}
            </Select>
            <Select
              value={dueFilter}
              onChange={(event) => setDueFilter(event.target.value as DueFilter)}
              aria-label="Filter antrean kerja berdasarkan tenggat"
            >
              {DUE_FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
            <Select
              value={priorityFilter}
              onChange={(event) => setPriorityFilter(event.target.value)}
              aria-label="Filter antrean kerja berdasarkan prioritas"
            >
              <option value="all">Semua prioritas</option>
              <option value="urgent">Mendesak</option>
              <option value="high">Tinggi</option>
              <option value="medium">Sedang</option>
              <option value="low">Rendah</option>
            </Select>
            <SearchInput
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              onClear={() => setSearchQuery('')}
              placeholder="Cari judul, alasan, atau tindakan"
              aria-label="Cari antrean kerja"
            />
          </div>
        </div>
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
        <div className="space-y-6">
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
              <section key={bucket.code} aria-label={bucketLabels[bucket.code]}>
                <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
                  {collapsible ? (
                    <button
                      type="button"
                      className="flex items-center gap-2 rounded-md text-left hover:text-stone-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B1E743] dark:hover:text-stone-300"
                      aria-expanded={isOpen}
                      aria-controls={listId}
                      onClick={() => setWaitingOpen((open) => !open)}
                    >
                      {bucketIcons[bucket.code]}
                      {bucketLabels[bucket.code]}
                      <span className="text-xs font-normal text-stone-500 dark:text-stone-400">
                        {countLabel} · {isOpen ? 'Sembunyikan' : 'Tampilkan'}
                      </span>
                    </button>
                  ) : (
                    <>
                      {bucketIcons[bucket.code]}
                      {bucketLabels[bucket.code]}
                      <span className="text-xs font-normal text-stone-500 dark:text-stone-400">
                        {countLabel}
                      </span>
                    </>
                  )}
                </h3>
                {isOpen && (
                  <div id={listId} className="space-y-3">
                    {items.map((item) => renderItemCard(item))}
                  </div>
                )}
                {isOpen && listItems.length > SECTION_LIMIT && (
                  <div className="mt-2">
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
      )}
    </section>
  );
};
