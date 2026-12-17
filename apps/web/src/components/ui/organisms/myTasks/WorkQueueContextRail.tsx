import React from 'react';
import { ArrowUpRight, Calendar, Flag, X } from 'lucide-react';
import type { WorkQueueBucket, WorkQueueItem } from '@qlick/contracts';
import { priorityLabel, workStatusLabel } from '../../../../lib/utils/workLabels';
import { queueReasonText } from '../../../../lib/utils/queueReason';
import { Badge } from '../../atoms/Badge';
import { Button } from '../../atoms/Button';
import { Card } from '../../atoms/Card';
import { InlineCodeText } from '../../atoms/InlineCodeText';
import { HandoffTimeline } from '../HandoffTimeline';
import {
  actionLabels,
  bucketBadgeVariants,
  bucketIcons,
  bucketLabels,
  getDueHealth,
  primaryActionLabel,
  priorityFlagClasses,
} from './workQueueConstants';

export interface WorkQueueContextRailProps {
  workspaceId: string;
  buckets: WorkQueueBucket[];
  inspectedItem: WorkQueueItem | null;
  currentUserId?: string | null;
  activeBucketFilter: string;
  onSelectBucketFilter: (bucketCode: string) => void;
  onCloseInspect: () => void;
  onOpenItem: (item: WorkQueueItem) => void | Promise<void>;
}

export const WorkQueueContextRail: React.FC<WorkQueueContextRailProps> = ({
  workspaceId,
  buckets,
  inspectedItem,
  currentUserId,
  activeBucketFilter,
  onSelectBucketFilter,
  onCloseInspect,
  onOpenItem,
}) => {
  const allItems = buckets.flatMap((bucket) => bucket.items);
  const actionableCount = allItems.filter(
    (item) =>
      item.bucketCode !== 'waiting_on_others' &&
      item.bucketCode !== 'available_to_claim' &&
      item.workState === 'actionable',
  ).length;
  const blockedCount = allItems.filter((item) => item.workState === 'blocked').length;
  const overdueCount = allItems.filter(
    (item) =>
      item.bucketCode !== 'waiting_on_others' && getDueHealth(item.dueDate) === 'overdue',
  ).length;
  const availableCount =
    buckets.find((bucket) => bucket.code === 'available_to_claim')?.total ?? 0;
  const waitingCount = buckets.find((bucket) => bucket.code === 'waiting_on_others')?.total ?? 0;
  const nonEmptyBuckets = buckets.filter((bucket) => bucket.total > 0);

  if (inspectedItem) {
    const isAvailable = inspectedItem.bucketCode === 'available_to_claim';
    const isWaiting = inspectedItem.bucketCode === 'waiting_on_others';
    const dueHealth = getDueHealth(inspectedItem.dueDate);
    const flagColor = inspectedItem.priority
      ? (priorityFlagClasses[inspectedItem.priority] ?? 'text-stone-500 dark:text-stone-400')
      : 'text-stone-400 dark:text-stone-500';

    return (
      <aside
        aria-label="Panel konteks pekerjaan terpilih"
        className="hidden xl:block xl:sticky xl:top-24"
      >
        <Card className="overflow-hidden p-0">
          <div className="space-y-2 border-b border-stone-200/80 p-4 dark:border-stone-800">
            <div className="flex items-center justify-between gap-2">
              <Badge variant={bucketBadgeVariants[inspectedItem.bucketCode]} size="sm">
                {bucketLabels[inspectedItem.bucketCode]}
              </Badge>
              <Button
                variant="ghost"
                size="sm"
                onClick={onCloseInspect}
                aria-label="Tutup panel konteks"
                leftIcon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Tutup
              </Button>
            </div>
            <h3 className="text-sm font-extrabold leading-snug text-stone-900 dark:text-stone-100">
              {inspectedItem.title}
            </h3>
            <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
              {queueReasonText(inspectedItem)}
            </p>
            {!isAvailable && (
              <Button
                variant={isWaiting ? 'outline' : 'primary'}
                size="sm"
                className="w-full"
                onClick={() => void onOpenItem(inspectedItem)}
                rightIcon={<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {primaryActionLabel(inspectedItem)}
              </Button>
            )}
          </div>

          <dl className="grid grid-cols-[88px_1fr] gap-y-2 border-b border-stone-200/80 p-4 text-xs dark:border-stone-800">
            <dt className="text-stone-500 dark:text-stone-400">Status</dt>
            <dd className="font-semibold text-stone-900 dark:text-stone-100">
              {workStatusLabel(inspectedItem.subjectType, inspectedItem.status)}
            </dd>
            {inspectedItem.priority && (
              <>
                <dt className="text-stone-500 dark:text-stone-400">Prioritas</dt>
                <dd className={`inline-flex items-center gap-1 font-semibold ${flagColor}`}>
                  <Flag className="h-3 w-3" aria-hidden="true" />
                  {priorityLabel(inspectedItem.priority)}
                </dd>
              </>
            )}
            {inspectedItem.dueDate && (
              <>
                <dt className="text-stone-500 dark:text-stone-400">Tenggat</dt>
                <dd
                  className={`inline-flex items-center gap-1 font-semibold ${
                    dueHealth === 'overdue'
                      ? 'text-rose-600 dark:text-rose-400'
                      : dueHealth === 'today'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-stone-900 dark:text-stone-100'
                  }`}
                >
                  <Calendar className="h-3 w-3" aria-hidden="true" />
                  {inspectedItem.dueDate}
                  {dueHealth === 'overdue' ? ' · Terlambat' : ''}
                </dd>
              </>
            )}
            <dt className="text-stone-500 dark:text-stone-400">Tindakan</dt>
            <dd className="font-semibold text-stone-900 dark:text-stone-100">
              {isWaiting
                ? (inspectedItem.waitingOn?.label ?? 'Menunggu orang lain')
                : actionLabels[inspectedItem.nextAction.code] || inspectedItem.nextAction.label}
            </dd>
          </dl>

          {inspectedItem.lastMessage && (
            <div className="space-y-1.5 border-b border-stone-200/80 p-4 dark:border-stone-800">
              <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Pesan Terbaru
              </p>
              <div className="rounded-xl border border-stone-200/80 bg-stone-50 p-2.5 text-xs dark:border-stone-800 dark:bg-stone-900/50">
                <p className="font-semibold text-stone-700 dark:text-stone-300">
                  {inspectedItem.sender
                    ? inspectedItem.sender.id === currentUserId
                      ? 'Anda'
                      : inspectedItem.sender.name
                    : 'Tim'}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-stone-800 dark:text-stone-200">
                  <InlineCodeText text={inspectedItem.lastMessage.body} />
                </p>
              </div>
            </div>
          )}

          {!isAvailable && (
            <div className="space-y-2 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Riwayat Serah-Terima
              </p>
              <HandoffTimeline
                workspaceId={workspaceId}
                featureTaskId={inspectedItem.featureTaskId}
                currentUserId={currentUserId}
              />
            </div>
          )}
        </Card>
      </aside>
    );
  }

  return (
    <aside aria-label="Ringkasan antrean kerja" className="hidden xl:block xl:sticky xl:top-24">
      <Card className="space-y-4 p-4">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Ringkasan Fokus
          </h3>
          <p className="mt-1 text-xs text-stone-600 dark:text-stone-300">
            Klik <span className="font-semibold">Pratinjau</span> pada item di sebelah kiri untuk
            melihat detail &amp; riwayat serah-terima di panel ini.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-stone-200/80 bg-stone-50 px-3 py-2.5 dark:border-stone-800 dark:bg-stone-900/50">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-600 dark:text-stone-300">
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              Siap ditindak
            </span>
            <p className="mt-1 text-xl font-extrabold text-stone-900 dark:text-stone-100">
              {actionableCount}
            </p>
          </div>
          <div className="rounded-xl border border-stone-200/80 bg-stone-50 px-3 py-2.5 dark:border-stone-800 dark:bg-stone-900/50">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-600 dark:text-stone-300">
              <span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden="true" />
              Terlambat
            </span>
            <p className="mt-1 text-xl font-extrabold text-stone-900 dark:text-stone-100">
              {overdueCount}
            </p>
          </div>
          <div className="rounded-xl border border-stone-200/80 bg-stone-50 px-3 py-2.5 dark:border-stone-800 dark:bg-stone-900/50">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-600 dark:text-stone-300">
              <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
              Tertahan
            </span>
            <p className="mt-1 text-xl font-extrabold text-stone-900 dark:text-stone-100">
              {blockedCount}
            </p>
          </div>
          <div className="rounded-xl border border-stone-200/80 bg-stone-50 px-3 py-2.5 dark:border-stone-800 dark:bg-stone-900/50">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-600 dark:text-stone-300">
              <span className="h-2 w-2 rounded-full bg-[#84CC16]" aria-hidden="true" />
              Tersedia
            </span>
            <p className="mt-1 text-xl font-extrabold text-stone-900 dark:text-stone-100">
              {availableCount}
            </p>
          </div>
        </div>

        {nonEmptyBuckets.length > 0 && (
          <div className="space-y-1.5 border-t border-stone-200/80 pt-3 dark:border-stone-800">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Distribusi Grup
            </p>
            <ul className="space-y-1">
              {nonEmptyBuckets.map((bucket) => {
                const isActive = activeBucketFilter === bucket.code;
                return (
                  <li key={bucket.code}>
                    <button
                      type="button"
                      onClick={() => onSelectBucketFilter(isActive ? 'all' : bucket.code)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7CB518] ${
                        isActive
                          ? 'bg-[#F1F9DC] font-semibold text-[#141413] dark:bg-[#253014] dark:text-[#B1E743]'
                          : 'text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800/70'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        {bucketIcons[bucket.code]}
                        <span className="truncate">{bucketLabels[bucket.code]}</span>
                      </span>
                      <span className="font-mono text-[11px] font-bold">{bucket.total}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {waitingCount > 0 && (
          <p className="border-t border-stone-200/80 pt-2.5 text-[11px] text-stone-500 dark:border-stone-800 dark:text-stone-400">
            {waitingCount} item sedang menunggu peran lain (dilipat di bagian bawah daftar).
          </p>
        )}
      </Card>
    </aside>
  );
};
