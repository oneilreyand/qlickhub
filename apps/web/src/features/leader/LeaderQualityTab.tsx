import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import type {
  LeaderFlowMetrics,
  LeaderMetricsTimeframe,
  LeaderQualityBoard,
} from '@qlick/contracts';
import { leaderService } from '../../lib/api/leaderService';
import { Alert } from '../../components/ui/atoms/Alert';
import { Button } from '../../components/ui/atoms/Button';
import { Skeleton } from '../../components/ui/atoms/Skeleton';
import { AccessRestricted } from '../../components/ui/organisms/AccessRestricted';
import { FlowMetricsPanel } from '../../components/ui/organisms/leaderHub';
import { LeaderQualityBoardView } from '../../components/ui/organisms/leaderHub/LeaderQualityBoardView';

/** LEADER-PIPELINE-HUB P10 (AC-10.1): one period for flow (P6) and quality, desain 08. */
const PERIODS: { value: LeaderMetricsTimeframe; label: string; window: string }[] = [
  { value: 'week', label: 'Minggu', window: '7 hari terakhir' },
  { value: 'month', label: 'Bulan', window: '30 hari terakhir' },
  { value: 'quarter', label: 'Kuartal', window: '90 hari terakhir' },
  { value: 'all', label: 'Semua', window: 'sejak awal' },
];

type State =
  | { status: 'loading' }
  | { status: 'denied' }
  | { status: 'error'; message: string }
  | { status: 'ready'; flow: LeaderFlowMetrics; board: LeaderQualityBoard };

interface LeaderQualityTabProps {
  workspaceIds?: string[];
  /** Kept for the page API; names now come from the backend. */
  workspaceNameMap?: Record<string, string>;
}

export const LeaderQualityTab: React.FC<LeaderQualityTabProps> = ({ workspaceIds }) => {
  const navigate = useNavigate();
  const [timeframe, setTimeframe] = useState<LeaderMetricsTimeframe>('month');
  const [state, setState] = useState<State>({ status: 'loading' });
  const key = workspaceIds?.join(',') ?? '';

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    const ids = key ? key.split(',') : undefined;
    try {
      const [flow, board] = await Promise.all([
        leaderService.getFlow(ids, timeframe),
        leaderService.getQualityBoard(ids, timeframe),
      ]);
      setState({ status: 'ready', flow, board });
    } catch (error) {
      const status = (error as { status?: number } | null)?.status;
      setState(
        status === 403
          ? { status: 'denied' }
          : {
              status: 'error',
              message: error instanceof Error ? error.message : 'Alur & Kualitas gagal dimuat.',
            },
      );
    }
  }, [key, timeframe]);

  useEffect(() => {
    void load();
  }, [load]);

  const activePeriod = PERIODS.find((period) => period.value === timeframe)!;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <div
          role="group"
          aria-label="Periode"
          className="inline-flex w-full items-center gap-0.5 rounded-2xl border border-stone-200/80 bg-white/80 p-1.5 shadow-xs sm:w-auto sm:rounded-full dark:border-stone-800 dark:bg-stone-900/80"
        >
          {PERIODS.map((period) => {
            const active = period.value === timeframe;
            return (
              <button
                key={period.value}
                type="button"
                aria-pressed={active}
                onClick={() => setTimeframe(period.value)}
                className={`min-h-[40px] flex-1 rounded-full px-2 text-xs sm:px-4 font-semibold transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-stone-400 sm:flex-none ${
                  active
                    ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100'
                }`}
              >
                {period.label}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-stone-500 dark:text-stone-400">
          {activePeriod.window} · alur dan kualitas memakai periode yang sama
        </p>
      </div>

      {state.status === 'loading' && (
        <div aria-busy="true" aria-live="polite" className="space-y-4">
          <Skeleton variant="rectangular" className="h-28" />
          <Skeleton variant="rectangular" className="h-48" />
          <Skeleton variant="rectangular" className="h-64" />
        </div>
      )}
      {state.status === 'denied' && (
        <AccessRestricted
          title="Leader Hub khusus Owner dan Admin"
          description="Anda belum menjadi Owner atau Admin di workspace mana pun. Minta Owner workspace menambahkan peran Anda."
        />
      )}
      {state.status === 'error' && (
        <div className="space-y-3">
          <Alert tone="error" title="Alur & Kualitas gagal dimuat">
            {state.message}
          </Alert>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={() => void load()}
          >
            Coba lagi
          </Button>
        </div>
      )}
      {state.status === 'ready' && (
        <>
          <FlowMetricsPanel metrics={state.flow} />
          <LeaderQualityBoardView
            board={state.board}
            onOpenFeature={(featureId) => {
              const row = state.board.features.find((item) => item.featureId === featureId);
              // Only active Features have a Leader Hub detail; others open in Task Hub.
              navigate(
                row?.status === 'active'
                  ? `/leader-hub/features/${featureId}`
                  : `/work/features/${featureId}`,
              );
            }}
          />
        </>
      )}
    </div>
  );
};
