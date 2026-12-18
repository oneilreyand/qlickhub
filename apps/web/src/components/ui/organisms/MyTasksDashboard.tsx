import React, { useMemo } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import type { WorkQueueItem, WorkspaceRole } from '@qlick/contracts';
import type { RoleAwareWorkQueueViewState } from '../../../lib/hooks/useRoleAwareWorkQueue';
import type { WorkQueueFilters } from '../../../lib/utils/workQueueFilters';
import { Badge } from '../atoms/Badge';
import { Button } from '../atoms/Button';
import { RoleAwareWorkQueuePanel } from './myTasks/RoleAwareWorkQueuePanel';
import { getDueHealth } from './myTasks/workQueueConstants';

export interface MyTasksDashboardProps {
  userRole?: WorkspaceRole | string;
  /** Filter antrean yang disimpan di URL halaman (MY-TASKS-FLOW-ALIGN). */
  queueFilters?: WorkQueueFilters;
  onQueueFiltersChange?: (patch: Partial<WorkQueueFilters>) => void;
  queueState: RoleAwareWorkQueueViewState;
  onRefreshQueue: () => void;
  onOpenQueueItem: (item: WorkQueueItem) => void | Promise<void>;
  currentUserId?: string | null;
  onReplyQueueItem?: (item: WorkQueueItem, body: string) => Promise<void>;
  onClaimQueueItem?: (item: WorkQueueItem) => Promise<void>;
  /** Developer belum punya spesialisasi; antrean kosong menjelaskan sebab dan siapa pengaturnya. */
  developerWithoutSpecialty?: boolean;
  /** Membuka Buat Feature (tahap Plan); hanya untuk Owner, Admin, dan PO. */
  onCreateFeatureClick: () => void;
}

const ROLE_LABELS: Record<string, string> = {
  po: 'Product Owner',
  product_owner: 'Product Owner',
  dev: 'Developer',
  developer: 'Developer',
  qa: 'QA',
  admin: 'Admin',
  owner: 'Owner',
};

function formatRoleLabel(role?: string): string {
  if (!role) return '';
  const normalized = role.toLowerCase();
  return ROLE_LABELS[normalized] || role;
}

export const MyTasksDashboard: React.FC<MyTasksDashboardProps> = ({
  queueFilters,
  onQueueFiltersChange,
  userRole = 'dev',
  queueState,
  onRefreshQueue,
  onOpenQueueItem,
  currentUserId,
  onReplyQueueItem,
  onClaimQueueItem,
  developerWithoutSpecialty = false,
  onCreateFeatureClick,
}) => {
  const normalizedRole = userRole.toLowerCase();
  const canCreateTask = ['owner', 'admin', 'po'].includes(normalizedRole);

  const inlineStats = useMemo(() => {
    const buckets = queueState.queue?.buckets ?? [];
    if (buckets.length === 0) return null;
    const items = buckets.flatMap((bucket) => bucket.items);
    const actionable = items.filter(
      (item) =>
        item.bucketCode !== 'waiting_on_others' &&
        item.bucketCode !== 'available_to_claim' &&
        item.workState === 'actionable',
    ).length;
    const overdue = items.filter(
      (item) => item.bucketCode !== 'waiting_on_others' && getDueHealth(item.dueDate) === 'overdue',
    ).length;
    const available = buckets.find((bucket) => bucket.code === 'available_to_claim')?.total ?? 0;
    return { actionable, overdue, available };
  }, [queueState.queue?.buckets]);

  return (
    <div className="w-full space-y-5 pb-12 animate-fadeIn">
      <div className="flex flex-col gap-3 border-b border-stone-200/80 pb-4 dark:border-stone-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100 sm:text-3xl">
            Tugas Saya
          </h1>
          {userRole && (
            <Badge variant="neutral" size="sm">
              {formatRoleLabel(userRole)}
            </Badge>
          )}
          {inlineStats && !queueState.isLoading && (
            <div className="flex flex-wrap items-center gap-2 border-stone-200 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400 sm:border-l sm:pl-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                <strong className="font-bold text-stone-900 dark:text-stone-100">
                  {inlineStats.actionable}
                </strong>{' '}
                siap ditindak
              </span>
              {inlineStats.overdue > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden="true" />
                    <strong className="font-bold text-rose-600 dark:text-rose-400">
                      {inlineStats.overdue}
                    </strong>{' '}
                    terlambat
                  </span>
                </>
              )}
              {inlineStats.available > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#84CC16]" aria-hidden="true" />
                    <strong className="font-bold text-stone-900 dark:text-stone-100">
                      {inlineStats.available}
                    </strong>{' '}
                    tersedia diambil
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onRefreshQueue}
            disabled={queueState.isLoading}
            leftIcon={
              <RefreshCw
                className={`h-3.5 w-3.5 ${queueState.isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            }
            aria-label="Muat ulang antrean kerja"
          >
            Muat ulang
          </Button>
          {canCreateTask && (
            <Button
              variant="primary"
              size="sm"
              onClick={onCreateFeatureClick}
              leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
            >
              Buat Feature
            </Button>
          )}
        </div>
      </div>

      <RoleAwareWorkQueuePanel
        state={queueState}
        filters={queueFilters}
        onFiltersChange={onQueueFiltersChange}
        onRefresh={onRefreshQueue}
        onOpenItem={onOpenQueueItem}
        currentUserId={currentUserId}
        onReplyItem={onReplyQueueItem}
        onClaimItem={onClaimQueueItem}
        developerWithoutSpecialty={developerWithoutSpecialty}
        showRefreshButton={false}
      />
    </div>
  );
};
