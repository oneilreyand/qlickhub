import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { leaderService } from '../../lib/api/leaderService';
import {
  LeaderWorkloadView,
  type LeaderWorkloadState,
} from '../../components/ui/organisms/leaderHub/LeaderWorkloadView';

/** LEADER-PIPELINE-HUB P8: "Beban kerja" tab — weekly load per member from the backend. */
export const LeaderWorkloadTab: React.FC<{ workspaceIds?: string[] }> = ({ workspaceIds }) => {
  const navigate = useNavigate();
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

  return (
    <LeaderWorkloadView
      state={state}
      weekCount={weekCount}
      onWeekCountChange={setWeekCount}
      onRetry={() => void load()}
      onOpenSubtask={(id) => navigate(`/work/subtasks/${id}`)}
    />
  );
};
