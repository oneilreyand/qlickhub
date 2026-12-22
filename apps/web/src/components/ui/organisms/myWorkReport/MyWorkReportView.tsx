import React from 'react';
import { FileBarChart2, RefreshCw } from 'lucide-react';
import { Alert } from '../../atoms/Alert';
import { Button } from '../../atoms/Button';
import { Skeleton } from '../../atoms/Skeleton';
import { EmptyState } from '../../molecules/EmptyState';
import { Tabs } from '../../molecules/Tabs';
import { AccessRestricted } from '../AccessRestricted';
import { RoleSectionView } from './RoleSectionView';
import type { MyWorkReportData, ReportRole, ReportTarget, WorkPunctuality } from './types';

export type MyWorkReportState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'denied' }
  | { status: 'ready'; data: MyWorkReportData };

export interface MyWorkReportViewProps {
  state: MyWorkReportState;
  onRetry?: () => void;
  onOpen: (target: ReportTarget) => void;
  onOpenItem: (id: string) => void;
  onSeeConflictCause: () => void;
  /** Section shown for a person with more than one kind of work; the first one by default. */
  activeRole: ReportRole | null;
  onRoleChange: (role: ReportRole) => void;
  statusFilter: 'all' | WorkPunctuality;
  onStatusFilterChange: (value: 'all' | WorkPunctuality) => void;
}

const LoadingSkeleton: React.FC = () => (
  <div aria-busy="true" aria-live="polite" className="space-y-5">
    <span className="sr-only">Memuat Laporan Saya…</span>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} variant="rectangular" className="h-[126px]" />
      ))}
    </div>
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <Skeleton variant="rectangular" className="h-96" />
      <Skeleton variant="rectangular" className="h-96" />
    </div>
    <Skeleton variant="rectangular" className="h-20" />
  </div>
);

export const MyWorkReportView: React.FC<MyWorkReportViewProps> = ({
  state,
  onRetry,
  activeRole,
  onRoleChange,
  ...handlers
}) => {
  if (state.status === 'loading') return <LoadingSkeleton />;

  if (state.status === 'denied') {
    return (
      <AccessRestricted
        title="Laporan tidak dapat dibuka"
        description="Kamu belum menjadi anggota workspace mana pun. Minta Owner workspace mengundangmu."
      />
    );
  }

  if (state.status === 'error') {
    return (
      <div className="space-y-3">
        <Alert tone="error" title="Laporan gagal dimuat">
          {state.message}
        </Alert>
        {onRetry && (
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={onRetry}
          >
            Coba lagi
          </Button>
        )}
      </div>
    );
  }

  const { data } = state;
  const section = data.sections.find((row) => row.role === activeRole) ?? data.sections[0];
  if (!section) {
    return (
      <EmptyState
        icon={<FileBarChart2 className="h-6 w-6" />}
        title="Belum ada laporan untuk peran Support"
        description="Tiket yang kamu tangani ada di halaman Bug & Tiket."
      />
    );
  }

  const view = <RoleSectionView key={section.role} data={data} section={section} {...handlers} />;
  if (data.sections.length === 1) return view;
  return (
    <div className="space-y-5">
      <Tabs
        ariaLabel="Laporan per peran"
        tabs={data.sections.map((row) => ({
          id: row.role,
          label: row.tabLabel,
          count: row.actions.length,
        }))}
        activeTabId={section.role}
        onChange={(id) => onRoleChange(id as ReportRole)}
      />
      <div role="tabpanel" id={`tabpanel-${section.role}`} aria-labelledby={`tab-${section.role}`}>
        {view}
      </div>
    </div>
  );
};
