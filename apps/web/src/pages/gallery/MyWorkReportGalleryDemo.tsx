import React, { useState } from 'react';
import { Tabs } from '../../components/ui/molecules/Tabs';
import {
  MyWorkReportHeader,
  MyWorkReportView,
  type MyWorkReportState,
  type ReportRole,
  type WorkPunctuality,
} from '../../components/ui/organisms/myWorkReport';
import {
  developerReportFixture,
  emptyReportFixture,
  FIXTURE_WS,
  multiRoleReportFixture,
  plannerReportFixture,
  qaReportFixture,
} from '../../features/myWork/__fixtures__/workReport.fixture';
import { mapMyWorkReport } from '../../features/myWork/mapMyWorkReport';

const REPORTS = {
  developer: developerReportFixture,
  qa: qaReportFixture,
  po: plannerReportFixture,
  multi: multiRoleReportFixture,
  empty: emptyReportFixture,
};
type DemoState = keyof typeof REPORTS | 'loading' | 'error' | 'denied';

const DEMO_STATES: { id: DemoState; label: string }[] = [
  { id: 'developer', label: 'Developer' },
  { id: 'qa', label: 'QA' },
  { id: 'po', label: 'PO' },
  { id: 'multi', label: 'PO + Developer' },
  { id: 'empty', label: 'Kosong' },
  { id: 'loading', label: 'Memuat' },
  { id: 'error', label: 'Gagal' },
  { id: 'denied', label: 'Akses ditolak' },
];

function toViewState(demo: DemoState): MyWorkReportState {
  switch (demo) {
    case 'loading':
    case 'denied':
      return { status: demo };
    case 'error':
      return {
        status: 'error',
        message: 'Server tidak merespons. Data terakhir tidak ditampilkan agar tidak menyesatkan.',
      };
    default:
      return { status: 'ready', data: mapMyWorkReport(REPORTS[demo]) };
  }
}

/**
 * Gallery-only demo for the "Laporan Saya" slice. Uses labelled FIXTURE data; buttons only write a
 * local note and never call the API.
 */
export const MyWorkReportGalleryDemo: React.FC = () => {
  const [demoState, setDemoState] = useState<DemoState>('developer');
  const [period, setPeriod] = useState('2026-12-21_2027-01-03');
  const [workspace, setWorkspace] = useState('all');
  const [role, setRole] = useState<ReportRole | null>(null);
  const [filter, setFilter] = useState<'all' | WorkPunctuality>('all');
  const [lastAction, setLastAction] = useState<string | null>(null);
  const state = toViewState(demoState);
  const note = (text: string) => setLastAction(`${text} — demo, tidak mengirim apa pun.`);

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-col gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:bg-amber-950/40 dark:text-amber-200">
        <span>
          <strong>Data contoh (fixture).</strong> Nama dan angka fiktif; belum tersambung ke API.
        </span>
        <Tabs
          tabs={DEMO_STATES}
          activeTabId={demoState}
          onChange={(id) => setDemoState(id as DemoState)}
          variant="pills"
          ariaLabel="Pilih state demo"
        />
      </div>

      <div className="space-y-5 rounded-2xl bg-[#FAFAF7] p-4 sm:p-6 dark:bg-[#141413]">
        <MyWorkReportHeader
          subtitle={state.status === 'ready' ? state.data.roleSummary : ''}
          periodOptions={[
            { value: '2026-12-21_2027-01-03', label: '21 Des – 3 Jan' },
            { value: '2026-12-07_2026-12-20', label: '7 – 20 Des' },
          ]}
          periodValue={period}
          onPeriodChange={setPeriod}
          workspaceOptions={[
            { value: 'all', label: 'Semua workspace' },
            ...Object.values(FIXTURE_WS).map((ws) => ({ value: ws.id, label: ws.name })),
          ]}
          workspaceValue={workspace}
          onWorkspaceChange={setWorkspace}
          onExportCsv={() => note('Export CSV')}
        />
        <MyWorkReportView
          state={state}
          onRetry={() => setDemoState('developer')}
          onOpen={(target) => note(`Buka ${target.path}`)}
          onOpenItem={(id) => note(`Buka kerjaan ${id}`)}
          onSeeConflictCause={() => note('Lihat penyebab beban berlebih')}
          activeRole={role}
          onRoleChange={setRole}
          statusFilter={filter}
          onStatusFilterChange={setFilter}
        />
      </div>
      {lastAction && (
        <p role="status" className="text-xs text-stone-500 dark:text-stone-400">
          {lastAction}
        </p>
      )}
    </div>
  );
};
