import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import {
  BugSeveritySchema,
  TicketChannelSchema,
  TicketStatusSchema,
  type CreateTicketInput,
  type TicketListResponse,
} from '@qlick/contracts';
import { Button } from '../components/ui/atoms/Button';
import { Input } from '../components/ui/atoms/Input';
import { Select } from '../components/ui/atoms/Select';
import { Tabs } from '../components/ui/molecules/Tabs';
import { AccessRestricted } from '../components/ui/organisms/AccessRestricted';
import { CreateTicketModal } from '../components/ui/organisms/CreateTicketModal';
import { TicketList } from '../components/ui/organisms/TicketList';
import { ticketService } from '../lib/api/ticketService';
import {
  BUG_SEVERITY_LABELS,
  TICKET_CHANNEL_LABELS,
  TICKET_STATUS_LABELS,
} from '../lib/utils/bugLabels';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { enqueueSnackbar } from '../store/uiSlice';
import { BugTicketNavTabs } from '../components/ui/molecules/BugTicketNavTabs';
import { canReadUserTickets, normalizeRole } from '../lib/utils/navAccess';

/**
 * USER-TICKETS TK-P1 (AC-2.1, AC-3.1): user tickets of the active Workspace for Support, QA,
 * Owner, and Admin. Access, counts, and status rules come from the API.
 */

export const TicketsPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [params, setParams] = useSearchParams();
  const { workspaces, activeWorkspaceId } = useAppSelector((state) => state.workspace);
  const activeWorkspace = workspaces.find((workspace) => workspace.id === activeWorkspaceId);
  const role = normalizeRole(activeWorkspace);
  const canRead = canReadUserTickets(role);

  const [data, setData] = useState<TicketListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const view = params.get('view') === 'all' ? 'all' : 'open';
  const status = params.get('status') || '';
  const severity = params.get('severity') || '';
  const channel = params.get('channel') || '';
  const q = params.get('q') || '';

  const load = useCallback(async () => {
    if (!activeWorkspaceId || !canRead) return;
    setIsLoading(true);
    setError(null);
    try {
      setData(
        await ticketService.listTickets(activeWorkspaceId, {
          view,
          ...(status ? { status: status as never } : {}),
          ...(severity ? { severity: severity as never } : {}),
          ...(channel ? { channel: channel as never } : {}),
          ...(q ? { q } : {}),
        }),
      );
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : 'Tiket gagal dimuat.');
    } finally {
      setIsLoading(false);
    }
  }, [activeWorkspaceId, canRead, view, status, severity, channel, q]);

  useEffect(() => {
    void load();
  }, [load]);

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const create = async (input: CreateTicketInput) => {
    if (!activeWorkspaceId) return;
    setIsSaving(true);
    setCreateError(null);
    try {
      const ticket = await ticketService.createTicket(activeWorkspaceId, input);
      setShowCreate(false);
      dispatch(enqueueSnackbar(`Tiket #${ticket.number} dicatat`, 'success'));
      navigate(`/tickets/${ticket.number}`);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Tiket gagal disimpan.');
    } finally {
      setIsSaving(false);
    }
  };

  if (activeWorkspace && !canRead) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <AccessRestricted
          title="Tiket user hanya untuk Support, QA, Owner, dan Admin"
          description="Tiket memuat data pelapor. Developer dan PO melihat ringkasan tiket di bug tertaut."
          workspaceName={activeWorkspace.name}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">Tiket user</h1>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            Keluhan pengguna akhir di {activeWorkspace?.name ?? 'workspace ini'}.
          </p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setShowCreate(true)}>
          Catat tiket
        </Button>
      </header>

      {/* Support works only with tickets, so it has no Bug tab (ADR-049). */}
      <BugTicketNavTabs active="tickets" showTickets={role !== 'support'} />

      <Tabs
        tabs={[
          { id: 'open', label: 'Terbuka', count: data?.counts.open ?? 0 },
          { id: 'all', label: 'Semua', count: data?.counts.all ?? 0 },
        ]}
        activeTabId={view}
        onChange={(id) => update('view', id === 'all' ? 'all' : '')}
        ariaLabel="Tampilan tiket"
      />

      <div
        className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
        role="group"
        aria-label="Filter tiket"
      >
        <Select
          id="ticket-filter-status"
          label="Status"
          value={status}
          onChange={(event) => update('status', event.target.value)}
        >
          <option value="">Semua status</option>
          {TicketStatusSchema.options.map((value) => (
            <option key={value} value={value}>
              {TICKET_STATUS_LABELS[value]}
            </option>
          ))}
        </Select>
        <Select
          id="ticket-filter-severity"
          label="Severity"
          value={severity}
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
          id="ticket-filter-channel"
          label="Kanal"
          value={channel}
          onChange={(event) => update('channel', event.target.value)}
        >
          <option value="">Semua kanal</option>
          {TicketChannelSchema.options.map((value) => (
            <option key={value} value={value}>
              {TICKET_CHANNEL_LABELS[value]}
            </option>
          ))}
        </Select>
        <Input
          id="ticket-filter-search"
          label="Cari"
          placeholder="Judul, pelapor, atau nomor"
          defaultValue={q}
          onKeyDown={(event) => {
            if (event.key === 'Enter') update('q', (event.target as HTMLInputElement).value.trim());
          }}
          onBlur={(event) => update('q', event.target.value.trim())}
        />
      </div>

      <TicketList
        tickets={data?.tickets ?? null}
        isLoading={isLoading}
        error={error}
        emptyTitle={view === 'open' ? 'Tidak ada tiket terbuka' : 'Belum ada tiket'}
        onRetry={() => void load()}
        onOpen={(ticket) => navigate(`/tickets/${ticket.number}`)}
        onCreate={() => setShowCreate(true)}
      />

      {showCreate && (
        <CreateTicketModal
          isOpen
          isSaving={isSaving}
          error={createError}
          onClose={() => setShowCreate(false)}
          onSubmit={(input) => void create(input)}
        />
      )}
    </div>
  );
};
