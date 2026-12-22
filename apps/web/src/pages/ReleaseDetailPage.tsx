import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type {
  RecordReleaseQaDecisionInput,
  RecordReleaseReleasedInput,
  ReleaseDetail as ReleaseDetailData,
} from '@qlick/contracts';
import { useAppSelector } from '../store/hooks';
import { selectCurrentUserId } from '../store/authSlice';
import { normalizeRole } from '../lib/utils/navAccess';
import {
  releaseService,
  type EligibleReleaseFeatureOption,
} from '../lib/api/releaseService';
import { Alert } from '../components/ui/atoms/Alert';
import { Button } from '../components/ui/atoms/Button';
import { Skeleton } from '../components/ui/atoms/Skeleton';
import { ReleaseDetail } from '../components/ui/organisms/releases';

export const ReleaseDetailPage: React.FC = () => {
  const params = useParams<{ workspaceId?: string; releaseId: string }>();
  const { activeWorkspaceId, workspaces } = useAppSelector((state) => state.workspace);
  const currentUserId = useAppSelector(selectCurrentUserId);
  const workspaceId = params.workspaceId || activeWorkspaceId || '';
  const releaseId = params.releaseId || '';

  const activeWorkspace = workspaces.find((ws) => ws.id === workspaceId) || workspaces[0];
  const userRole =
    normalizeRole(activeWorkspace) ||
    (activeWorkspace && currentUserId && activeWorkspace.ownerId === currentUserId ? 'owner' : '');

  const [release, setRelease] = useState<ReleaseDetailData | null>(null);
  const [eligibleFeatures, setEligibleFeatures] = useState<EligibleReleaseFeatureOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!workspaceId || !releaseId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const response = await releaseService.getRelease(workspaceId, releaseId);
      setRelease(response.release);
      if (userRole === 'owner' || userRole === 'admin' || userRole === 'qa') {
        const eligible = await releaseService.listEligibleFeatures(workspaceId);
        setEligibleFeatures(eligible.features);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat detail Rilis.');
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId, releaseId, userRole]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (fn: () => Promise<{ release: ReleaseDetailData }>) => {
    setIsBusy(true);
    setError(null);
    try {
      const response = await fn();
      setRelease(response.release);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Aksi Rilis gagal.');
    } finally {
      setIsBusy(false);
    }
  };

  if (userRole === 'support') {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <Alert tone="error">
          Peran Support tidak memiliki akses ke halaman Rilis produk.
        </Alert>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6">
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
        <div className="space-y-4">
          <Skeleton className="h-12 w-64 rounded-xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      ) : release ? (
        <ReleaseDetail
          release={release}
          currentUserId={currentUserId}
          userRole={userRole}
          eligibleFeatures={eligibleFeatures}
          isBusy={isBusy}
          onAddFeature={(featureTaskId) =>
            runAction(() => releaseService.addFeature(workspaceId, releaseId, { featureTaskId }))
          }
          onRemoveFeature={(featureTaskId) =>
            runAction(() => releaseService.removeFeature(workspaceId, releaseId, featureTaskId))
          }
          onRecordQaDecision={(input: RecordReleaseQaDecisionInput) =>
            runAction(() => releaseService.recordQaDecision(workspaceId, releaseId, input))
          }
          onRecordPoApproval={() =>
            runAction(() => releaseService.recordPoApproval(workspaceId, releaseId))
          }
          onMarkReleased={(input: RecordReleaseReleasedInput) =>
            runAction(() => releaseService.markReleased(workspaceId, releaseId, input))
          }
          onCancelRelease={() =>
            runAction(() =>
              releaseService.updateRelease(workspaceId, releaseId, { status: 'cancelled' }),
            )
          }
        />
      ) : null}
    </div>
  );
};
