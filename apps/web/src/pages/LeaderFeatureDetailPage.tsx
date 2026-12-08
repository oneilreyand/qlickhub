import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { leaderService } from '../lib/api/leaderService';
import { useAppDispatch } from '../store/hooks';
import { enqueueSnackbar } from '../store/uiSlice';
import {
  LeaderFeatureDetailView,
  type LeaderFeatureDetailState,
} from '../components/ui/organisms/leaderHub/LeaderFeatureDetailView';

const NOT_FOUND_MESSAGE =
  'Feature ini tidak ada di Workspace yang kamu pimpin, atau sudah tidak aktif di Leader Hub.';

/** LEADER-PIPELINE-HUB P12 (AC-12.1): /leader-hub/features/:featureId. */
export const LeaderFeatureDetailPage: React.FC = () => {
  const { featureId = '' } = useParams<{ featureId: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [state, setState] = useState<LeaderFeatureDetailState>({ status: 'loading' });
  const [pingingId, setPingingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const data = await leaderService.getFeatureDetail(featureId);
      setState({ status: 'ready', data });
    } catch (error) {
      const status = (error as { status?: number } | null)?.status;
      if (status === 403) setState({ status: 'denied' });
      else if (status === 404) setState({ status: 'not_found', message: NOT_FOUND_MESSAGE });
      else
        setState({
          status: 'error',
          message: error instanceof Error ? error.message : 'Detail Feature gagal dimuat.',
        });
    }
  }, [featureId]);

  useEffect(() => {
    void load();
  }, [load]);

  const detail = state.status === 'ready' ? state.data : null;

  const pingPic = async (blockerId: string) => {
    const blocker = detail?.openBlockers.find((item) => item.id === blockerId);
    if (!detail || !blocker) return;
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
          ...detail,
          openBlockers: detail.openBlockers.map((item) =>
            item.picUserId === blocker.picUserId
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

  const featurePage = `/work/features/${featureId}`;
  // "Ganti assignee" opens the Subtask a reason points at; otherwise the Feature itself.
  const reassignTarget = (() => {
    const taskId = detail?.reasons.find((reason) => reason.taskId)?.taskId;
    return taskId && taskId !== featureId ? `/work/subtasks/${taskId}` : featurePage;
  })();

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl 2xl:max-w-[1600px] mx-auto">
      <LeaderFeatureDetailView
        state={state}
        onRetry={() => void load()}
        onOpenInTaskHub={(id) => navigate(`/work/features/${id}`)}
        onOpenSubtask={(id) => navigate(`/work/subtasks/${id}`)}
        onPingPic={(id) => void pingPic(id)}
        onChangeSchedule={() => navigate(featurePage)}
        onChangeAssignee={() => navigate(reassignTarget)}
        pingingBlockerId={pingingId}
      />
    </div>
  );
};
