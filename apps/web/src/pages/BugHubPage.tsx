import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BugEnvironmentSchema,
  BugScopeSchema,
  BugSeveritySchema,
  BugSourceSchema,
  BugStatusSchema,
  type BugHubItem,
  type MyBugsResponse,
} from '@qlick/contracts';
import { Select } from '../components/ui/atoms/Select';
import { Tabs } from '../components/ui/molecules/Tabs';
import { BugTicketNavTabs } from '../components/ui/molecules/BugTicketNavTabs';
import { canReadUserTickets, normalizeRole } from '../lib/utils/navAccess';
import { BugHubList } from '../components/ui/organisms/BugHubList';
import { bugService } from '../lib/api/bugService';
import {
  BUG_ENVIRONMENT_LABELS,
  BUG_SCOPE_LABELS,
  BUG_SEVERITY_LABELS,
  BUG_SOURCE_LABELS,
  BUG_STATUS_LABELS,
  bugScopeLabel,
} from '../lib/utils/bugLabels';
import { getBugWorkPath } from '../lib/utils/taskRoutes';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { setActiveWorkspaceId } from '../store/workspaceSlice';

/**
 * Bug Hub (BUG-SOURCES BI-P3, AC-4.1): every Bug the viewer may read across their Workspaces.
 * Reads, counts and the triage permission come from `GET /v1/me/bugs`; the page only filters
 * through the URL and opens the Bug in its own Workspace.
 */
type Tab = 'triage' | 'all';
const FILTER_KEYS = [
  'workspaceId',
  'source',
  'status',
  'severity',
  'scope',
  'environment',
] as const;

export const BugHubPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const canReadTickets = useAppSelector((state) => {
    const { workspaces, activeWorkspaceId } = state.workspace;
    const active = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];
    return canReadUserTickets(normalizeRole(active));
  });
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<MyBugsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [workspaces, setWorkspaces] = useState<Array<{ id: string; name: string }>>([]);

  const filters = useMemo(
    () => Object.fromEntries(FILTER_KEYS.map((key) => [key, params.get(key) || ''])),
    [params],
  ) as Record<(typeof FILTER_KEYS)[number], string>;
  const canTriageAnywhere = (data?.triageWorkspaceIds.length ?? 0) > 0;
  const requestedTab = params.get('tab') as Tab | null;
  const tab: Tab = requestedTab ?? (canTriageAnywhere ? 'triage' : 'all');

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await bugService.listMyBugs({
        ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
        ...(tab === 'triage' ? { status: 'needs_triage' as const } : {}),
      });
      setData(response);
      setWorkspaces((current) => {
        const known = new Map(current.map((ws) => [ws.id, ws.name]));
        for (const bug of response.bugs) known.set(bug.workspace.id, bug.workspace.name);
        return [...known].map(([id, name]) => ({ id, name }));
      });
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : 'Daftar bug gagal dimuat.');
    } finally {
      setIsLoading(false);
    }
  }, [filters, tab]);

  useEffect(() => {
    void load();
  }, [load]);

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const openBug = (bug: BugHubItem) => {
    dispatch(setActiveWorkspaceId(bug.workspace.id));
    navigate(getBugWorkPath(bug.id), { state: { returnTo: `/bugs?${params.toString()}` } });
  };

  const tabs = [
    ...(canTriageAnywhere
      ? [{ id: 'triage', label: 'Perlu triase', count: data?.counts.needsTriage ?? 0 }]
      : []),
    { id: 'all', label: 'Semua', count: data?.counts.all ?? 0 },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 px-4 py-6 sm:px-6">
      <header className="space-y-1">
        <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">Bug &amp; Tiket</h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Semua bug yang boleh kamu lihat di seluruh workspace, dari temuan Developer, uji QA,
          production, dan tiket user.
        </p>
      </header>

      <BugTicketNavTabs active="bugs" showTickets={canReadTickets} />

      <Tabs
        tabs={tabs}
        activeTabId={tab}
        onChange={(id) => update('tab', id)}
        ariaLabel="Tampilan Bug Hub"
      />

      <div
        className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5"
        role="group"
        aria-label="Filter bug"
      >
        <Select
          label="Workspace"
          value={filters.workspaceId}
          onChange={(event) => update('workspaceId', event.target.value)}
        >
          <option value="">Semua workspace</option>
          {workspaces.map((ws) => (
            <option key={ws.id} value={ws.id}>
              {ws.name}
            </option>
          ))}
        </Select>
        <Select
          label="Sumber"
          value={filters.source}
          onChange={(event) => update('source', event.target.value)}
        >
          <option value="">Semua sumber</option>
          {BugSourceSchema.options.map((value) => (
            <option key={value} value={value}>
              {BUG_SOURCE_LABELS[value]}
            </option>
          ))}
        </Select>
        {tab === 'all' && (
          <Select
            label="Status"
            value={filters.status}
            onChange={(event) => update('status', event.target.value)}
          >
            <option value="">Semua status</option>
            {BugStatusSchema.options.map((value) => (
              <option key={value} value={value}>
                {BUG_STATUS_LABELS[value]}
              </option>
            ))}
          </Select>
        )}
        <Select
          label="Severity"
          value={filters.severity}
          onChange={(event) => update('severity', event.target.value)}
        >
          <option value="">Semua severity</option>
          {BugSeveritySchema.options.map((value) => (
            <option key={value} value={value}>
              {BUG_SEVERITY_LABELS[value]}
            </option>
          ))}
        </Select>
        <Select
          label="Scope"
          value={filters.scope}
          onChange={(event) => update('scope', event.target.value)}
        >
          <option value="">Semua scope</option>
          {BugScopeSchema.options.map((value) => (
            <option key={value} value={value}>
              {BUG_SCOPE_LABELS[value]}
            </option>
          ))}
          <option value="unset">{bugScopeLabel(null)}</option>
        </Select>
        <Select
          label="Environment"
          value={filters.environment}
          onChange={(event) => update('environment', event.target.value)}
        >
          <option value="">Semua environment</option>
          {BugEnvironmentSchema.options.map((value) => (
            <option key={value} value={value}>
              {BUG_ENVIRONMENT_LABELS[value]}
            </option>
          ))}
        </Select>
      </div>

      <BugHubList
        bugs={data?.bugs ?? null}
        isLoading={isLoading}
        error={error}
        emptyTitle={tab === 'triage' ? 'Tidak ada bug yang perlu triase' : 'Belum ada bug'}
        emptyDescription={
          tab === 'triage'
            ? 'Temuan Developer yang baru dicatat akan muncul di sini, terlama lebih dulu.'
            : 'Bug yang cocok dengan filter akan muncul di sini.'
        }
        showWorkspace={workspaces.length > 1}
        triageWorkspaceIds={data?.triageWorkspaceIds ?? []}
        onRetry={() => void load()}
        onOpen={openBug}
      />
    </div>
  );
};
