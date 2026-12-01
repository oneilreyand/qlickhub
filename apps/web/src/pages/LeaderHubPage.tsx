import React, { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, Crown } from 'lucide-react';
import type { LeaderPipelineWeek, LeaderWorkspaceSummaryItem } from '@qlick/contracts';
import { leaderService } from '../lib/api/leaderService';
import {
  LeaderWorkloadTab,
  LeaderBlockersTab,
  LeaderQualityTab,
  LeaderDigestTab,
  LeaderSummaryTab,
} from '../features/leader';
import { Card } from '../components/ui/atoms/Card';
import { LeaderHubHeader } from '../components/ui/organisms/leaderHub';

type LeaderTab = 'summary' | 'timeline' | 'blockers' | 'quality' | 'digest';

const LEADER_TABS: { id: LeaderTab; label: string }[] = [
  { id: 'summary', label: 'Ikhtisar' },
  { id: 'timeline', label: 'Beban kerja' },
  { id: 'blockers', label: 'Hambatan' },
  { id: 'quality', label: 'Alur & Kualitas' },
  { id: 'digest', label: 'Laporan tim' },
];

/** AC-2.2: the week used for team load and "Melebihi kapasitas" on Ikhtisar. */
const WEEK_OPTIONS: { value: LeaderPipelineWeek; label: string }[] = [
  { value: 'current', label: 'Minggu ini' },
  { value: 'previous', label: 'Minggu lalu' },
  { value: 'next', label: 'Minggu depan' },
];

export const LeaderHubPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = (searchParams.get('tab') as LeaderTab) || 'summary';

  const [workspaces, setWorkspaces] = useState<LeaderWorkspaceSummaryItem[]>([]);
  const [workspaceFilter, setWorkspaceFilter] = useState<string>('all');
  const [week, setWeek] = useState<LeaderPipelineWeek>('current');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchLeaderWorkspaces = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await leaderService.getWorkspaces();
        setWorkspaces(res.workspaces);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memuat daftar workspace leader');
      } finally {
        setIsLoading(false);
      }
    };
    void fetchLeaderWorkspaces();
  }, []);

  const workspaceNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const ws of workspaces) {
      map[ws.id] = ws.name;
    }
    return map;
  }, [workspaces]);

  const handleTabChange = (tab: LeaderTab) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', tab);
      return next;
    });
  };

  const effectiveWorkspaceIds = workspaceFilter === 'all' ? undefined : [workspaceFilter];

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3">
        <div className="h-8 w-8 rounded-full border-2 border-stone-300 border-t-[#B1E743] animate-spin" />
        <span className="text-xs text-stone-500">Memuat akses Leader Executive Hub...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <Card className="p-8 text-center bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900">
          <AlertCircle className="h-8 w-8 mx-auto mb-2 text-rose-500" />
          <h3 className="font-bold text-sm text-stone-900 dark:text-white">
            Gagal Mengakses Leader Hub
          </h3>
          <p className="text-xs text-stone-500 mt-1">{error}</p>
        </Card>
      </div>
    );
  }

  if (workspaces.length === 0) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <Card className="p-10 text-center space-y-3">
          <div className="h-12 w-12 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 mx-auto flex items-center justify-center">
            <Crown className="h-6 w-6" />
          </div>
          <h3 className="font-bold text-base text-stone-900 dark:text-white">
            Akses Leader Hub Terbatas
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400 max-w-md mx-auto leading-relaxed">
            Halaman ini dikhususkan bagi peran <strong>Owner</strong> dan <strong>Admin</strong>{' '}
            untuk memantau performa, kapasitas tim, dan kualitas lintas beberapa workspace. Anda
            saat ini tidak memiliki workspace dengan peran tersebut.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl 2xl:max-w-[1600px] mx-auto">
      <LeaderHubHeader
        realtime={false}
        workspaceCount={workspaces.length}
        workspaceOptions={[
          { value: 'all', label: 'Semua workspace' },
          ...workspaces.map((ws) => ({ value: ws.id, label: ws.name })),
        ]}
        workspaceValue={workspaceFilter}
        onWorkspaceChange={setWorkspaceFilter}
        {...(currentTab === 'summary'
          ? {
              periodOptions: WEEK_OPTIONS,
              periodValue: week,
              onPeriodChange: (value: string) => setWeek(value as LeaderPipelineWeek),
            }
          : {})}
        tabs={LEADER_TABS}
        activeTabId={currentTab}
        onTabChange={(id) => handleTabChange(id as LeaderTab)}
      />

      {currentTab === 'summary' && (
        <LeaderSummaryTab workspaceIds={effectiveWorkspaceIds} week={week} />
      )}
      {currentTab === 'timeline' && <LeaderWorkloadTab workspaceIds={effectiveWorkspaceIds} />}
      {currentTab === 'blockers' && <LeaderBlockersTab workspaceIds={effectiveWorkspaceIds} />}
      {currentTab === 'quality' && (
        <LeaderQualityTab
          workspaceIds={effectiveWorkspaceIds}
          workspaceNameMap={workspaceNameMap}
        />
      )}
      {currentTab === 'digest' && (
        <LeaderDigestTab workspaceIds={effectiveWorkspaceIds} workspaceNameMap={workspaceNameMap} />
      )}
    </div>
  );
};
