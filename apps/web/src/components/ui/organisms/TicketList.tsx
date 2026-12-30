import React from 'react';
import { Inbox, MessageSquareWarning } from 'lucide-react';
import type { Ticket } from '@qlick/contracts';
import { Alert } from '../atoms/Alert';
import { Badge } from '../atoms/Badge';
import { Button } from '../atoms/Button';
import { Skeleton } from '../atoms/Skeleton';
import { EmptyState } from '../molecules/EmptyState';
import {
  BUG_SEVERITY_LABELS,
  TICKET_CHANNEL_LABELS,
  TICKET_STATUS_LABELS,
  formatBugAge,
} from '../../../lib/utils/bugLabels';

/** USER-TICKETS TK-P1 (AC-3.1): ticket rows as cards on phones and a column grid from `md`. */
export interface TicketListProps {
  tickets: Ticket[] | null;
  isLoading: boolean;
  error: string | null;
  emptyTitle: string;
  now?: Date;
  onRetry: () => void;
  onOpen: (ticket: Ticket) => void;
  onCreate?: () => void;
}

const COLUMNS =
  'md:grid-cols-[3.5rem_minmax(0,2.4fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1fr)_4rem_4rem]';

const statusVariant = (status: Ticket['status']) =>
  status === 'new'
    ? 'review'
    : status === 'resolved'
      ? 'passed'
      : status === 'closed'
        ? 'neutral'
        : 'brand';

export const TicketList: React.FC<TicketListProps> = ({
  tickets,
  isLoading,
  error,
  emptyTitle,
  now,
  onRetry,
  onOpen,
  onCreate,
}) => {
  if (isLoading) {
    return (
      <div className="space-y-2" aria-label="Memuat tiket">
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div className="space-y-2">
        <Alert tone="error" title="Tiket gagal dimuat">
          {error}
        </Alert>
        <Button size="sm" variant="outline" onClick={onRetry}>
          Coba lagi
        </Button>
      </div>
    );
  }
  if (!tickets || tickets.length === 0) {
    return (
      <EmptyState
        icon={<Inbox className="h-6 w-6" aria-hidden="true" />}
        title={emptyTitle}
        illustration="no-tickets"
        description="Keluhan dari WhatsApp, email, telepon, atau aplikasi dicatat di sini."
        actionLabel={onCreate ? 'Catat tiket' : undefined}
        onAction={onCreate}
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 dark:border-stone-800">
      <div
        className={`hidden gap-3 border-b border-stone-200 bg-stone-50 px-4 py-2 text-[11px] font-bold uppercase tracking-wide text-stone-500 md:grid ${COLUMNS} dark:border-stone-800 dark:bg-stone-900/60 dark:text-stone-400`}
        aria-hidden="true"
      >
        <span>#</span>
        <span>Judul</span>
        <span>Kanal</span>
        <span>Severity</span>
        <span>Status</span>
        <span>Bug</span>
        <span>Umur</span>
      </div>
      <ul className="divide-y divide-stone-200 dark:divide-stone-800">
        {tickets.map((ticket) => (
          <li key={ticket.id}>
            <button
              type="button"
              onClick={() => onOpen(ticket)}
              aria-label={`Tiket #${ticket.number} ${ticket.title}`}
              className={`grid min-h-11 w-full grid-cols-1 gap-1.5 px-4 py-3 text-left hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B1E743] md:items-center md:gap-3 ${COLUMNS} dark:hover:bg-stone-900/60`}
            >
              <span className="text-xs font-bold text-stone-500 dark:text-stone-400">
                #{ticket.number}
              </span>
              <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-stone-900 dark:text-stone-100">
                <MessageSquareWarning
                  className="h-3.5 w-3.5 shrink-0 text-amber-500"
                  aria-hidden="true"
                />
                <span className="truncate">{ticket.title}</span>
              </span>
              <span className="text-xs text-stone-700 dark:text-stone-300">
                <span className="md:hidden">Kanal: </span>
                {TICKET_CHANNEL_LABELS[ticket.channel]}
              </span>
              <span className="text-xs text-stone-700 dark:text-stone-300">
                <span className="md:hidden">Severity: </span>
                {BUG_SEVERITY_LABELS[ticket.severity]}
              </span>
              <span>
                <Badge variant={statusVariant(ticket.status)}>
                  {TICKET_STATUS_LABELS[ticket.status]}
                </Badge>
              </span>
              <span className="text-xs text-stone-500 dark:text-stone-400">
                <span className="md:hidden">Bug tertaut: </span>
                {ticket.linkedBugCount > 0 ? ticket.linkedBugCount : '—'}
              </span>
              <span className="text-xs text-stone-500 dark:text-stone-400">
                <span className="md:hidden">Umur: </span>
                {formatBugAge(ticket.receivedAt, now)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};
