import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { leaderService } from '../../../../lib/api/leaderService';
import { LeaderWorkloadView, type LeaderWorkloadState } from './LeaderWorkloadView';
import { WORKLOAD_MEMBER_PARAM } from './labels';

/** "Beban kerja" tab (LEADER-PIPELINE-HUB P8, ROLE-WORKLOAD WL-2), all computed by the backend. */
export const LeaderWorkloadTab: React.FC<{ workspaceIds?: string[] }> = ({ workspaceIds }) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [weekCount, setWeekCount] = useState<4 | 8>(4);
  const [state, setState] = useState<LeaderWorkloadState>({ status: 'loading' });
  const key = workspaceIds?.join(',') ?? '';

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const data = await leaderService.getWorkload(key ? key.split(',') : undefined, weekCount);
      setState({ status: 'ready', data });
    } catch (error) {
      const status = (error as { status?: number } | null)?.status;
      const message = error instanceof Error ? error.message : 'Beban kerja gagal dimuat.';
      setState(status === 403 ? { status: 'denied' } : { status: 'error', message });
    }
  }, [key, weekCount]);

  useEffect(() => {
    void load();
  }, [load]);

  const showMember = (userId: string | null) =>
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (userId) next.set(WORKLOAD_MEMBER_PARAM, userId);
        else next.delete(WORKLOAD_MEMBER_PARAM);
        return next;
      },
      { replace: true },
    );

  return (
    <LeaderWorkloadView
      state={state}
      weekCount={weekCount}
      onWeekCountChange={setWeekCount}
      onRetry={() => void load()}
      openMemberId={searchParams.get(WORKLOAD_MEMBER_PARAM)}
      onOpenMember={showMember}
      onCloseMember={() => showMember(null)}
      onOpenSubtask={(id) => navigate(`/work/subtasks/${id}`)}
      onOpenBug={(id) => navigate(`/work/bugs/${id}`)}
    />
  );
};
