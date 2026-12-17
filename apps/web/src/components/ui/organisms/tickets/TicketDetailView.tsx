import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import type { TicketDetail, TicketNoteKind, TicketStatus } from '@qlick/contracts';
import { Alert } from '../../atoms/Alert';
import { Badge } from '../../atoms/Badge';
import { Button } from '../../atoms/Button';
import { Card } from '../../atoms/Card';
import { Select } from '../../atoms/Select';
import { Skeleton } from '../../atoms/Skeleton';
import { Textarea } from '../../atoms/Textarea';
import {
  BUG_SEVERITY_LABELS,
  BUG_STATUS_LABELS,
  TICKET_CHANNEL_LABELS,
  TICKET_STATUS_LABELS,
} from '../../../../lib/utils/bugLabels';

const ACTION_LABELS: Partial<Record<TicketStatus, string>> = {
  in_review: 'Mulai tinjau',
  waiting_on_user: 'Tunggu jawaban user',
  in_progress: 'Tandai dikerjakan',
  resolved: 'Tandai selesai',
};

const NOTE_KIND_LABELS: Record<TicketNoteKind, string> = {
  note: 'Catatan internal',
  reply: 'Balasan ke user',
};

const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );

export interface TicketDetailViewProps {
  ticket: TicketDetail | null;
  error: string | null;
  canLinkBugs: boolean;
  isBusy: boolean;
  onBack: () => void;
  onChangeStatus: (status: TicketStatus, reason?: string) => Promise<boolean>;
  onOpenBugModal: (kind: 'to-bug' | 'link') => void;
  onAddNote: (kind: TicketNoteKind, body: string) => Promise<boolean>;
  modals?: React.ReactNode;
}

/**
 * Pure presentation & local draft state for `/tickets/:number` (`TicketDetailPage`).
 */
export const TicketDetailView: React.FC<TicketDetailViewProps> = ({
  ticket,
  error,
  canLinkBugs,
  isBusy,
  onBack,
  onChangeStatus,
  onOpenBugModal,
  onAddNote,
  modals,
}) => {
  const [closing, setClosing] = useState(false);
  const [closeReason, setCloseReason] = useState('');
  const [noteKind, setNoteKind] = useState<TicketNoteKind>('note');
  const [noteBody, setNoteBody] = useState('');

  const back = (
    <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />} onClick={onBack}>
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
  const isFinal = ticket.status === 'resolved' || ticket.status === 'closed';

  const handleCloseSubmit = async () => {
    const trimmed = closeReason.trim();
    if (!trimmed) return;
    if (await onChangeStatus('closed', trimmed)) {
      setClosing(false);
      setCloseReason('');
    }
  };

  const handleNoteSubmit = async () => {
    const trimmed = noteBody.trim();
    if (!trimmed) return;
    if (await onAddNote(noteKind, trimmed)) {
      setNoteBody('');
    }
  };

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

      <Card className="space-y-3 p-4" aria-label="Bug tertaut">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">
            Bug tertaut ({ticket.linkedBugs.length})
          </h2>
          {canLinkBugs && !isFinal && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={isBusy} onClick={() => onOpenBugModal('to-bug')}>
                Jadikan bug
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={isBusy}
                onClick={() => onOpenBugModal('link')}
              >
                Gabung ke bug
              </Button>
            </div>
          )}
        </div>
        {ticket.linkedBugs.length === 0 ? (
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {isFinal
              ? 'Tidak ada bug tertaut. Tiket sudah ditutup.'
              : canLinkBugs
                ? 'Belum ada bug. Jadikan bug bila keluhan ini perlu diperbaiki.'
                : 'Belum ada bug. QA akan menindaklanjuti tiket ini.'}
          </p>
        ) : (
          <ul className="space-y-2">
            {ticket.linkedBugs.map((bug) => (
              <li
                key={bug.id}
                className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-800 dark:text-stone-200"
              >
                {canLinkBugs ? (
                  <Link className="font-semibold underline" to={`/work/bugs/${bug.id}`}>
                    {bug.title}
                  </Link>
                ) : (
                  <span className="font-semibold">{bug.title}</span>
                )}
                <Badge variant={bug.status === 'verified' ? 'passed' : 'neutral'}>
                  {BUG_STATUS_LABELS[bug.status]}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {(forwardActions.length > 0 || canClose || ticket.resolveBlockedReason) && (
        <Card className="space-y-3 p-4" aria-label="Aksi tiket">
          <div className="flex flex-wrap gap-2">
            {forwardActions.map((status) => (
              <Button
                key={status}
                size="sm"
                disabled={isBusy}
                onClick={() => void onChangeStatus(status)}
              >
                {ACTION_LABELS[status] ?? TICKET_STATUS_LABELS[status]}
              </Button>
            ))}
            {ticket.resolveBlockedReason && (
              <Button size="sm" disabled>
                {ACTION_LABELS.resolved}
              </Button>
            )}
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
          {ticket.resolveBlockedReason && (
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              {ticket.resolveBlockedReason}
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
                  onClick={() => void handleCloseSubmit()}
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

      <Card className="space-y-2 p-4" aria-label="Tambah catatan">
        <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">Catatan</h2>
        <div className="grid gap-2 sm:grid-cols-[12rem_1fr]">
          <Select
            id="ticket-note-kind"
            label="Jenis"
            value={noteKind}
            onChange={(event) => setNoteKind(event.target.value as TicketNoteKind)}
          >
            <option value="note">{NOTE_KIND_LABELS.note}</option>
            <option value="reply">{NOTE_KIND_LABELS.reply}</option>
          </Select>
          <Textarea
            id="ticket-note-body"
            label="Isi"
            rows={2}
            maxLength={5000}
            placeholder={
              noteKind === 'reply'
                ? 'Tulis balasan yang kamu kirim ke user lewat kanal aslinya'
                : 'Catatan untuk tim, tidak dikirim ke user'
            }
            value={noteBody}
            onChange={(event) => setNoteBody(event.target.value)}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-stone-500 dark:text-stone-400">
            Catatan tidak bisa diubah atau dihapus setelah disimpan.
          </p>
          <Button
            size="sm"
            disabled={isBusy || noteBody.trim() === ''}
            onClick={() => void handleNoteSubmit()}
          >
            Simpan catatan
          </Button>
        </div>
      </Card>

      <Card className="space-y-2 p-4">
        <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">Riwayat</h2>
        <ol className="space-y-2">
          {ticket.events.map((event) => {
            const payload = event.payload as {
              from?: TicketStatus;
              to?: TicketStatus;
              reason?: string;
              body?: string;
              title?: string;
              created?: boolean;
            };
            const text =
              event.type === 'created'
                ? 'mencatat tiket'
                : event.type === 'status_changed' && payload.to
                  ? `mengubah status ke ${TICKET_STATUS_LABELS[payload.to]}${payload.reason ? ` — ${payload.reason}` : ''}`
                  : event.type === 'linked_bug'
                    ? `${payload.created ? 'membuat bug' : 'menggabungkan ke bug'} "${payload.title ?? ''}"`
                    : event.type === 'note' || event.type === 'reply'
                      ? `menulis ${NOTE_KIND_LABELS[event.type].toLowerCase()}: ${payload.body ?? ''}`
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

      {modals}
    </div>
  );
};
