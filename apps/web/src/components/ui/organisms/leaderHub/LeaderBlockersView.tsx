import React, { useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import type { LeaderBlockerBoard, TaskBlockerCategory } from '@qlick/contracts';
import { Alert } from '../../atoms/Alert';
import { Button } from '../../atoms/Button';
import { Select } from '../../atoms/Select';
import { Skeleton } from '../../atoms/Skeleton';
import { EmptyState } from '../../molecules/EmptyState';
import { AccessRestricted } from '../AccessRestricted';
import { BLOCKER_CATEGORY_LABEL, blockerAgeChipClass, pingCooldownLabel } from './labels';

/**
 * LEADER-PIPELINE-HUB P9 (AC-9.1, AC-9.2, desain 07): open blockers with Ping PIC and Buka,
 * resolution numbers, and a 30-day pattern per category — for fixing the process, never for
 * judging people.
 */
export type LeaderBlockersState =
  | { status: 'loading' }
  | { status: 'denied' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: LeaderBlockerBoard };

export interface LeaderBlockersViewProps {
  state: LeaderBlockersState;
  onRetry?: () => void;
  onPingPic?: (blockerId: string) => void;
  onOpenBlocker?: (blockerId: string) => void;
  /** Blocker whose ping request is in flight. */
  pingingBlockerId?: string | null;
  /** Injected for tests; defaults to the current time. */
  now?: Date;
}

const CHIP = 'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium';
const numberFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
const days = (value: number | null) =>
  value === null ? '–' : `${numberFormatter.format(value)} hari`;

const StatCard: React.FC<{
  label: string;
  value: React.ReactNode;
  caption: string;
  tone?: 'neutral' | 'bad' | 'good';
}> = ({ label, value, caption, tone = 'neutral' }) => (
  <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs dark:border-stone-800/80 dark:bg-[#1C1A19]">
    <dt className="text-xs font-medium text-stone-500 dark:text-stone-400">{label}</dt>
    <dd
      className={`mt-1 text-3xl font-extrabold tabular-nums ${
        tone === 'bad'
          ? 'text-rose-700 dark:text-rose-400'
          : tone === 'good'
            ? 'text-emerald-700 dark:text-emerald-400'
            : 'text-stone-900 dark:text-white'
      }`}
    >
      {value}
    </dd>
    <dd className="mt-1 text-xs text-stone-500 dark:text-stone-400">{caption}</dd>
  </div>
);

const LoadingSkeleton: React.FC = () => (
  <div aria-busy="true" aria-live="polite" className="space-y-5">
    <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} variant="rectangular" className="h-24" />
      ))}
    </div>
    <Skeleton variant="rectangular" className="h-80" />
  </div>
);

export const LeaderBlockersView: React.FC<LeaderBlockersViewProps> = ({
  state,
  onRetry,
  onPingPic,
  onOpenBlocker,
  pingingBlockerId = null,
  now = new Date(),
}) => {
  const [category, setCategory] = useState<'all' | TaskBlockerCategory>('all');
  const [order, setOrder] = useState<'oldest' | 'newest'>('oldest');
  const data = state.status === 'ready' ? state.data : null;

  const categories = useMemo(
    () => (data ? [...new Set(data.open.map((blocker) => blocker.category))] : []),
    [data],
  );
  const rows = useMemo(() => {
    if (!data) return [];
    const filtered = data.open.filter(
      (blocker) => category === 'all' || blocker.category === category,
    );
    // The API sends oldest first; "Terbaru" just reverses it.
    return order === 'oldest' ? filtered : [...filtered].reverse();
  }, [data, category, order]);

  if (state.status === 'loading') return <LoadingSkeleton />;
  if (state.status === 'denied') {
    return (
      <AccessRestricted
        title="Leader Hub khusus Owner dan Admin"
        description="Anda belum menjadi Owner atau Admin di workspace mana pun. Minta Owner workspace menambahkan peran Anda."
      />
    );
  }
  if (state.status === 'error') {
    return (
      <div className="space-y-3">
        <Alert tone="error" title="Hambatan gagal dimuat">
          {state.message}
        </Alert>
        {onRetry && (
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={onRetry}
          >
            Coba lagi
          </Button>
        )}
      </div>
    );
  }

  const { stats, pattern30Days } = state.data;
  const maxPattern = Math.max(1, ...pattern30Days.map((item) => item.count));

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Hambatan terbuka"
          value={stats.open}
          caption={`di ${stats.openWorkspaceCount} workspace`}
        />
        <StatCard
          label="Lebih dari 3 hari"
          value={stats.overThreeDays}
          caption="perlu eskalasi"
          tone={stats.overThreeDays > 0 ? 'bad' : 'neutral'}
        />
        <StatCard
          label="Rata-rata umur"
          value={days(stats.averageOpenAgeDays)}
          caption="yang masih terbuka"
        />
        <StatCard
          label="Selesai 30 hari"
          value={stats.resolvedLast30Days}
          caption={
            stats.averageResolutionDays === null
              ? 'belum ada yang selesai'
              : `rata-rata ${days(stats.averageResolutionDays)}`
          }
          tone={stats.resolvedLast30Days > 0 ? 'good' : 'neutral'}
        />
      </dl>

      <div className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section
          aria-labelledby="leader-blockers-title"
          className="min-w-0 overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-xs dark:border-stone-800/80 dark:bg-[#1C1A19]"
        >
          <div className="flex flex-col gap-3 p-5 lg:flex-row lg:items-center lg:justify-between">
            <h2
              id="leader-blockers-title"
              className="text-lg font-bold text-stone-900 dark:text-white"
            >
              Hambatan terbuka
            </h2>
            <div className="flex flex-wrap gap-2 lg:shrink-0 lg:flex-nowrap">
              <div className="w-full min-[420px]:w-56">
                <Select
                  aria-label="Kategori"
                  value={category}
                  onChange={(event) =>
                    setCategory(event.target.value as 'all' | TaskBlockerCategory)
                  }
                >
                  <option value="all">Kategori: Semua</option>
                  {categories.map((key) => (
                    <option key={key} value={key}>
                      {BLOCKER_CATEGORY_LABEL[key]}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="w-full min-[420px]:w-44">
                <Select
                  aria-label="Urutkan"
                  value={order}
                  onChange={(event) => setOrder(event.target.value as 'oldest' | 'newest')}
                >
                  <option value="oldest">Urutkan: Terlama</option>
                  <option value="newest">Urutkan: Terbaru</option>
                </Select>
              </div>
            </div>
          </div>

          {rows.length === 0 ? (
            <div className="border-t border-stone-100 p-5 dark:border-stone-800">
              <EmptyState
                icon={<CheckCircle2 className="h-6 w-6" />}
                title="Tidak ada hambatan terbuka"
                illustration="clear-road"
                description="Hambatan yang dibuka di detail Subtask akan muncul di sini sampai diselesaikan."
              />
            </div>
          ) : (
            <div
              // `relative` keeps absolutely positioned sr-only text inside the scroll box.
              className="relative overflow-x-auto"
              tabIndex={0}
              aria-label="Tabel hambatan terbuka, geser untuk melihat semua kolom"
            >
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  <tr>
                    <th scope="col" className="px-5 py-2 font-medium">
                      Hambatan
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Workspace
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Kategori
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      PIC
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Umur
                    </th>
                    <th scope="col" className="px-5 py-2">
                      <span className="sr-only">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 border-t border-stone-100 dark:divide-stone-800 dark:border-stone-800">
                  {rows.map((blocker) => {
                    const cooldownUntil = pingCooldownLabel(blocker.nextPingAvailableAt, now);
                    const cooldownId = `blocker-cooldown-${blocker.id}`;
                    return (
                      <tr key={blocker.id}>
                        <th scope="row" className="max-w-64 px-5 py-3 font-normal">
                          <span className="block font-semibold text-stone-900 dark:text-white">
                            {blocker.description}
                          </span>
                          <span
                            title={`${blocker.taskTitle}${blocker.featureTitle ? ` · ${blocker.featureTitle}` : ''}`}
                            className="line-clamp-2 text-xs text-stone-500 dark:text-stone-400"
                          >
                            {blocker.taskTitle}
                            {blocker.featureTitle ? ` · ${blocker.featureTitle}` : ''}
                          </span>
                        </th>
                        <td className="px-3 py-3 text-stone-700 dark:text-stone-300">
                          {blocker.workspaceName}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`${CHIP} whitespace-nowrap bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300`}
                          >
                            {BLOCKER_CATEGORY_LABEL[blocker.category]}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-stone-700 dark:text-stone-300">
                          {blocker.picName}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`${CHIP} whitespace-nowrap ${blockerAgeChipClass(blocker.ageDays)}`}
                          >
                            {blocker.ageDays} hari
                            {blocker.overThreeDays && (
                              <span className="sr-only"> (lebih dari 3 hari)</span>
                            )}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex justify-end gap-2 whitespace-nowrap">
                            {onPingPic && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={Boolean(cooldownUntil) || pingingBlockerId !== null}
                                isLoading={pingingBlockerId === blocker.id}
                                onClick={() => onPingPic(blocker.id)}
                                aria-label={`Ping PIC ${blocker.picName} untuk ${blocker.description}`}
                                aria-describedby={cooldownUntil ? cooldownId : undefined}
                              >
                                Ping PIC
                              </Button>
                            )}
                            {onOpenBlocker && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => onOpenBlocker(blocker.id)}
                                aria-label={`Buka ${blocker.description}`}
                              >
                                Buka
                              </Button>
                            )}
                          </div>
                          {onPingPic && cooldownUntil && (
                            <p
                              id={cooldownId}
                              className="mt-1 text-right text-xs text-stone-500 dark:text-stone-400"
                            >
                              Bisa di-ping lagi pukul {cooldownUntil}
                            </p>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section
          aria-labelledby="leader-blocker-pattern-title"
          className="h-fit rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs dark:border-stone-800/80 dark:bg-[#1C1A19]"
        >
          <h2
            id="leader-blocker-pattern-title"
            className="text-lg font-bold text-stone-900 dark:text-white"
          >
            Pola 30 hari terakhir
          </h2>
          <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">
            Jumlah hambatan per kategori. Untuk perbaikan proses, bukan menilai orang.
          </p>
          {pattern30Days.length === 0 ? (
            <p className="mt-4 text-sm text-stone-500 dark:text-stone-400">
              Belum ada hambatan dalam 30 hari terakhir.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {pattern30Days.map((item) => (
                <li key={item.category}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-stone-800 dark:text-stone-200">
                      {BLOCKER_CATEGORY_LABEL[item.category]}
                    </span>
                    <span className="font-semibold tabular-nums text-stone-900 dark:text-white">
                      {item.count}
                    </span>
                  </div>
                  <div
                    role="meter"
                    aria-label={`Hambatan ${BLOCKER_CATEGORY_LABEL[item.category]} 30 hari terakhir`}
                    aria-valuemin={0}
                    aria-valuemax={maxPattern}
                    aria-valuenow={item.count}
                    className="mt-1.5 h-2 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800"
                  >
                    <div
                      className="h-full rounded-full bg-[#141413] dark:bg-stone-200"
                      style={{ width: `${(item.count / maxPattern) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
