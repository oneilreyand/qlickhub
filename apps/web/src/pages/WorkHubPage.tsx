import React from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../store/hooks';
import { OverviewStoreDashboard } from '../features/reports';
import { TaskHubDashboardTemplate } from '../features/tasks';
import { EmptyWorkspaceOnboarding } from '../features/workspaces';
import { Task } from '@qlick/contracts';
import { isManagerRole, normalizeRole } from '../lib/utils/navAccess';

export type { Task as TaskItem };

export const WorkHubPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const currentTab = searchParams.get('tab') || 'overview';
  const { workspaces, activeWorkspaceId, isLoading, isInitialized } = useAppSelector(
    (state) => state.workspace,
  );

  if (!isInitialized || isLoading) {
    return (
      <div className="py-24 flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-stone-300 border-t-stone-800 dark:border-stone-700 dark:border-t-[#B1E743] animate-spin" />
      </div>
    );
  }

  if (workspaces.length === 0) {
    return <EmptyWorkspaceOnboarding />;
  }

  // UX-OWNER-NAV: Owner/Admin start from Leader Hub; Beranda would repeat its overview.
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];
  if (currentTab === 'overview' && isManagerRole(normalizeRole(activeWorkspace))) {
    return <Navigate to="/leader-hub" replace />;
  }

  return (
    <div className="w-full space-y-6 pb-12 animate-fadeIn">
      {currentTab === 'overview' ? <OverviewStoreDashboard /> : <TaskHubDashboardTemplate />}
    </div>
  );
};
