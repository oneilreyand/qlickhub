import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import type { TicketDetail, TicketStatus } from '@qlick/contracts';
import { Alert } from '../components/ui/atoms/Alert';
import { Badge } from '../components/ui/atoms/Badge';
import { Button } from '../components/ui/atoms/Button';
import { Card } from '../components/ui/atoms/Card';
import { Skeleton } from '../components/ui/atoms/Skeleton';
import { Textarea } from '../components/ui/atoms/Textarea';
import { ticketService } from '../lib/api/ticketService';
import {
  BUG_SEVERITY_LABELS,
  TICKET_CHANNEL_LABELS,
  TICKET_STATUS_LABELS,
} from '../lib/utils/bugLabels';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { enqueueSnackbar } from '../store/uiSlice';

/**
 * USER-TICKETS TK-P1 (AC-4.1): ticket detail with reporter data, the status actions the API
 * allows from the current status, and the append-only history.
 */
const ACTION_LABELS: Partial<Record<TicketStatus, string>> = {
  in_review: 'Mulai tinjau',
  waiting_on_user: 'Tunggu jawaban user',
  in_progress: 'Tandai dikerjakan',
};

const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );

export const TicketDetailPage: React.FC = () => {
  const { number } = useParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const activeWorkspaceId = useAppSelector((state) => state.workspace.activeWorkspaceId);
  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeReason, setCloseReason] = useState('');

  const load = useCallback(async () => {
    if (!activeWorkspaceId || !number) return;
    setError(null);
    try {
      setTicket(await ticketService.getTicket(activeWorkspaceId, Number(number)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tiket gagal dimuat.');
    }
  }, [activeWorkspaceId, number]);

  useEffect(() => {
    void load();
  }, [load]);

  const change = async (status: TicketStatus, reason?: string) => {
    if (!activeWorkspaceId || !ticket) return;
    setIsBusy(true);
    try {
      setTicket(
        await ticketService.changeStatus(activeWorkspaceId, ticket.number, {
          status,
          ...(reason ? { closeReason: reason } : {}),
        }),
      );
      setClosing(false);
      setCloseReason('');
      dispatch(enqueueSnackbar(`Status tiket: ${TICKET_STATUS_LABELS[status]}`, 'success'));
    } catch (err) {
      dispatch(
        enqueueSnackbar(err instanceof Error ? err.message : 'Status gagal diubah.', 'error'),
      );
    } finally {
      setIsBusy(false);
    }
  };

  const back = (
    <Button
      variant="ghost"
      size="sm"
      leftIcon={<ArrowLeft className="h-4 w-4" />}
      onClick={() => navigate('/tickets')}
    >
      Semua tiket
    </Button>
  );

  if (error) {
    return (
      <div className="mx-auto max-w-4xl space-y-3 px-4 py-6">
        {back}
        <Alert tone="error" title="Tiket tidak bisa dibuka">
          {error}
        </Alert>
      </div>
    );
  }
  if (!ticket) {
    return (
      <div className="mx-auto max-w-4xl space-y-3 px-4 py-6" aria-label="Memuat tiket">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  const forwardActions = ticket.allowedNextStatuses.filter((status) => status !== 'closed');
  const canClose = ticket.allowedNextStatuses.includes('closed');

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-6 sm:px-6">
      {back}
      <header className="space-y-2">
        <p className="text-xs font-bold text-stone-500 dark:text-stone-400">
          Tiket #{ticket.number}
        </p>
        <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">{ticket.title}</h1>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant={ticket.status === 'closed' ? 'neutral' : 'brand'}>
            {TICKET_STATUS_LABELS[ticket.status]}
          </Badge>
          <Badge variant="neutral">{TICKET_CHANNEL_LABELS[ticket.channel]}</Badge>
          <Badge
            variant={
              ticket.severity === 'critical' || ticket.severity === 'high' ? 'blocked' : 'neutral'
            }
          >
            {BUG_SEVERITY_LABELS[ticket.severity]}
          </Badge>
        </div>
      </header>

      <Card className="space-y-3 p-4">
        <p className="whitespace-pre-wrap text-sm text-stone-800 dark:text-stone-200">
          {ticket.description}
        </p>
        <dl className="grid gap-2 text-xs sm:grid-cols-2">
          <div>
            <dt className="font-semibold text-stone-500 dark:text-stone-400">Pelapor</dt>
            <dd className="text-stone-900 dark:text-stone-100">{ticket.reporterName}</dd>
          </div>
          <div>
            <dt className="font-semibold text-stone-500 dark:text-stone-400">ID pelanggan</dt>
            <dd className="text-stone-900 dark:text-stone-100">{ticket.customerRef ?? '—'}</dd>
          </div>
          <div>
            <dt className="font-semibold text-stone-500 dark:text-stone-400">Diterima</dt>
            <dd className="text-stone-900 dark:text-stone-100">
              {formatDateTime(ticket.receivedAt)}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-stone-500 dark:text-stone-400">Dicatat oleh</dt>
            <dd className="text-stone-900 dark:text-stone-100">{ticket.createdBy.name}</dd>
          </div>
          {ticket.closeReason && (
            <div className="sm:col-span-2">
              <dt className="font-semibold text-stone-500 dark:text-stone-400">Alasan ditutup</dt>
              <dd className="text-stone-900 dark:text-stone-100">{ticket.closeReason}</dd>
            </div>
          )}
        </dl>
      </Card>

      {(forwardActions.length > 0 || canClose) && (
        <Card className="space-y-3 p-4" aria-label="Aksi tiket">
          <div className="flex flex-wrap gap-2">
            {forwardActions.map((status) => (
              <Button key={status} size="sm" disabled={isBusy} onClick={() => void change(status)}>
                {ACTION_LABELS[status] ?? TICKET_STATUS_LABELS[status]}
              </Button>
            ))}
            {canClose && !closing && (
              <Button
                size="sm"
                variant="outline"
                disabled={isBusy}
                onClick={() => setClosing(true)}
              >
                Tutup tiket
              </Button>
            )}
          </div>
          {ticket.status === 'in_progress' && (
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              Tiket ditandai Selesai setelah bug tertautnya terverifikasi dan dirilis.
            </p>
          )}
          {closing && (
            <div className="space-y-2">
              <Textarea
                label="Alasan menutup"
                rows={2}
                placeholder="Mis. keluhan dobel, sudah dijawab, atau bukan masalah aplikasi"
                value={closeReason}
                maxLength={2000}
                onChange={(event) => setCloseReason(event.target.value)}
              />
              {closeReason.trim() === '' && (
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Isi alasan untuk menutup tiket. Alasan tercatat di riwayat.
                </p>
              )}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isBusy || closeReason.trim() === ''}
                  onClick={() => void change('closed', closeReason.trim())}
                >
                  Tutup dengan alasan
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setClosing(false)}>
                  Batal
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      <Card className="space-y-2 p-4">
        <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">Riwayat</h2>
        <ol className="space-y-2">
          {ticket.events.map((event) => {
            const payload = event.payload as {
              from?: TicketStatus;
              to?: TicketStatus;
              reason?: string;
            };
            const text =
              event.type === 'created'
                ? 'mencatat tiket'
                : event.type === 'status_changed' && payload.to
                  ? `mengubah status ke ${TICKET_STATUS_LABELS[payload.to]}${payload.reason ? ` — ${payload.reason}` : ''}`
                  : event.type;
            return (
              <li key={event.id} className="text-xs text-stone-700 dark:text-stone-300">
                <span className="font-semibold">{event.actor.name}</span> {text}
                <span className="text-stone-500 dark:text-stone-400">
                  {' '}
                  · {formatDateTime(event.createdAt)}
                </span>
              </li>
            );
          })}
        </ol>
      </Card>
    </div>
  );
};
