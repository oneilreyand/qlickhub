import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Rocket } from 'lucide-react';
import {
  RELEASE_ENVIRONMENT_LABELS,
  RELEASE_STATUS_LABELS,
  type CreateReleaseInput,
  type ReleaseEnvironment,
  type ReleaseStatus,
  type ReleaseSummary,
} from '@qlick/contracts';
import { useAppSelector } from '../store/hooks';
import { selectCurrentUserId } from '../store/authSlice';
import { normalizeRole } from '../lib/utils/navAccess';
import { releaseService } from '../lib/api/releaseService';
import { Alert } from '../components/ui/atoms/Alert';
import { Badge } from '../components/ui/atoms/Badge';
import { Button } from '../components/ui/atoms/Button';
import { Card } from '../components/ui/atoms/Card';
import { Select } from '../components/ui/atoms/Select';
import { Skeleton } from '../components/ui/atoms/Skeleton';
import { EmptyState } from '../components/ui/molecules/EmptyState';
import { ReleaseForm } from '../components/ui/organisms/releases';

const STATUS_BADGE_VARIANTS = {
  draft: 'draft',
  decided: 'review',
  released: 'passed',
  cancelled: 'neutral',
} as const;

export const ReleasesPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeWorkspaceId, workspaces, members } = useAppSelector((state) => state.workspace);
  const currentUserId = useAppSelector(selectCurrentUserId);
  const activeWorkspace = workspaces.find((ws) => ws.id === activeWorkspaceId) || workspaces[0];
  const userRole =
    normalizeRole(activeWorkspace) ||
    (activeWorkspace && currentUserId && activeWorkspace.ownerId === currentUserId ? 'owner' : '');
  const canCreate = userRole === 'owner' || userRole === 'admin' || userRole === 'qa';

  const [releases, setReleases] = useState<ReleaseSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState<ReleaseStatus | ''>('');
  const [envFilter, setEnvFilter] = useState<ReleaseEnvironment | ''>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const qaCoordinators = useMemo(
    () =>
      members
        .filter((member) => (member.role || '').toLowerCase() === 'qa')
        .map((member) => ({
          id: member.userId || member.id,
          name: member.user?.name || member.user?.email || 'QA',
        })),
    [members],
  );

  const load = useCallback(async () => {
    if (!activeWorkspaceId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const response = await releaseService.listReleases(activeWorkspaceId, {
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(envFilter ? { environment: envFilter } : {}),
      });
      setReleases(response.releases);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar Rilis.');
    } finally {
      setIsLoading(false);
    }
  }, [activeWorkspaceId, statusFilter, envFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (input: CreateReleaseInput) => {
    if (!activeWorkspaceId) return;
    setIsSubmitting(true);
    setCreateError(null);
    try {
      const { release } = await releaseService.createRelease(activeWorkspaceId, input);
      setIsCreateOpen(false);
      navigate(`/workspaces/${activeWorkspaceId}/releases/${release.id}`);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Gagal membuat Rilis.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (userRole === 'support') {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <Alert tone="error">Peran Support tidak memiliki akses ke halaman Rilis produk.</Alert>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            Rilis Produk
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            Satukan Feature yang sudah disetujui ke satu catatan Go/No-Go dan gate Q3.
          </p>
        </div>
        {canCreate && (
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setCreateError(null);
              setIsCreateOpen(true);
            }}
            className="min-h-[44px] sm:min-h-[38px]"
          >
            <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Buat Rilis
          </Button>
        )}
      </div>

      <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
        <Select
          label="Filter Status"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as ReleaseStatus | '')}
        >
          <option value="">Semua status</option>
          {(Object.keys(RELEASE_STATUS_LABELS) as ReleaseStatus[]).map((key) => (
            <option key={key} value={key}>
              {RELEASE_STATUS_LABELS[key]}
            </option>
          ))}
        </Select>
        <Select
          label="Filter Environment"
          value={envFilter}
          onChange={(event) => setEnvFilter(event.target.value as ReleaseEnvironment | '')}
        >
          <option value="">Semua environment</option>
          {(Object.keys(RELEASE_ENVIRONMENT_LABELS) as ReleaseEnvironment[]).map((key) => (
            <option key={key} value={key}>
              {RELEASE_ENVIRONMENT_LABELS[key]}
            </option>
          ))}
        </Select>
      </Card>

      {error && (
        <Alert tone="error">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            <Button type="button" size="sm" variant="secondary" onClick={load}>
              Coba lagi
            </Button>
          </div>
        </Alert>
      )}

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      ) : releases.length === 0 ? (
        <EmptyState
          icon={<Rocket className="h-6 w-6" aria-hidden="true" />}
          title="Belum ada Rilis"
          illustration="release"
          description="Buat catatan Rilis produk untuk melacak Go/No-Go QA, persetujuan PO, dan gate Q3."
          actionLabel={canCreate ? 'Buat Rilis' : undefined}
          onAction={canCreate ? () => setIsCreateOpen(true) : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {releases.map((release) => (
            <Link
              key={release.id}
              to={`/workspaces/${release.workspaceId}/releases/${release.id}`}
              className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7CB518]"
            >
              <Card className="flex flex-wrap items-center justify-between gap-3 p-4 transition-colors hover:border-stone-300 dark:hover:border-stone-700">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-stone-900 dark:text-stone-100">
                      {release.version}
                    </span>
                    <Badge variant={STATUS_BADGE_VARIANTS[release.status]}>
                      {RELEASE_STATUS_LABELS[release.status]}
                    </Badge>
                    <Badge variant="info">{RELEASE_ENVIRONMENT_LABELS[release.environment]}</Badge>
                  </div>
                  <p className="text-xs text-stone-600 dark:text-stone-400">
                    Rencana {release.plannedReleaseDate} · Koordinator QA:{' '}
                    {release.qaCoordinator.name} · {release.featureCount} fitur ·{' '}
                    {release.productionBugCount} bug produksi
                  </p>
                </div>
                <div>
                  {release.gateOk === null ? (
                    <Badge variant="neutral">Belum rilis</Badge>
                  ) : release.gateOk ? (
                    <Badge variant="passed">Gate Q3 lulus</Badge>
                  ) : (
                    <Badge variant="blocked">Gate Q3 gagal</Badge>
                  )}
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <ReleaseForm
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        qaCoordinators={qaCoordinators}
        isSubmitting={isSubmitting}
        error={createError}
        onSubmit={handleCreate}
      />
    </div>
  );
};
