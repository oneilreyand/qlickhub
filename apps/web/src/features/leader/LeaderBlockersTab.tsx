import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { LeaderBlockerBoard } from '@qlick/contracts';
import { leaderService } from '../../lib/api/leaderService';
import { useAppDispatch } from '../../store/hooks';
import { enqueueSnackbar } from '../../store/uiSlice';
import {
  LeaderBlockersView,
  type LeaderBlockersState,
} from '../../components/ui/organisms/leaderHub/LeaderBlockersView';

/** LEADER-PIPELINE-HUB P9: "Hambatan" tab — open blockers, resolution numbers and the 30-day pattern. */
export const LeaderBlockersTab: React.FC<{ workspaceIds?: string[] }> = ({ workspaceIds }) => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [state, setState] = useState<LeaderBlockersState>({ status: 'loading' });
  const [pingingId, setPingingId] = useState<string | null>(null);
  const key = workspaceIds?.join(',') ?? '';

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const data = await leaderService.getBlockerBoard(key ? key.split(',') : undefined);
      setState({ status: 'ready', data });
    } catch (error) {
      const status = (error as { status?: number } | null)?.status;
      const message = error instanceof Error ? error.message : 'Hambatan gagal dimuat.';
      setState(status === 403 ? { status: 'denied' } : { status: 'error', message });
    }
  }, [key]);

  useEffect(() => {
    void load();
  }, [load]);

  const board: LeaderBlockerBoard | null = state.status === 'ready' ? state.data : null;
  const blockerOf = (id: string) => board?.open.find((blocker) => blocker.id === id);

  const pingPic = async (blockerId: string) => {
    const blocker = blockerOf(blockerId);
    if (!blocker || !board) return;
    setPingingId(blockerId);
    try {
      const result = await leaderService.pingBlockerPic(
        blocker.workspaceId,
        blocker.taskId,
        blockerId,
      );
      dispatch(enqueueSnackbar(`Pengingat terkirim ke ${blocker.picName}.`, 'success'));
      setState({
        status: 'ready',
        data: {
          ...board,
          open: board.open.map((item) =>
            item.id === blockerId
              ? {
                  ...item,
                  lastPingedAt: result.pingedAt,
                  nextPingAvailableAt: result.nextPingAvailableAt,
                }
              : item,
          ),
        },
      });
    } catch (error) {
      dispatch(
        enqueueSnackbar(error instanceof Error ? error.message : 'Ping PIC gagal.', 'error'),
      );
    } finally {
      setPingingId(null);
    }
  };

  const openBlocker = (blockerId: string) => {
    const blocker = blockerOf(blockerId);
    if (!blocker) return;
    navigate(
      blocker.taskId === blocker.featureId
        ? `/work/features/${blocker.taskId}`
        : `/work/subtasks/${blocker.taskId}`,
    );
  };

  return (
    <LeaderBlockersView
      state={state}
      onRetry={() => void load()}
      onPingPic={(id) => void pingPic(id)}
      onOpenBlocker={openBlocker}
      pingingBlockerId={pingingId}
    />
  );
};
