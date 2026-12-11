import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TicketSchema, type Ticket } from '@qlick/contracts';
import { TicketList } from '../TicketList';
import { CreateTicketModal } from '../CreateTicketModal';

// Contract-valid factory (fixture), parsed like an API response.
const ticket = (overrides: Record<string, unknown> = {}): Ticket =>
  TicketSchema.parse({
    id: '00000000-0000-4000-8000-0000000000c1',
    workspaceId: '00000000-0000-4000-8000-000000000001',
    number: 41,
    title: 'Saldo tidak muncul',
    description: 'Setelah top up saldo 0.',
    severity: 'high',
    channel: 'whatsapp',
    receivedAt: '2026-12-09T07:00:00.000Z',
    reporterName: 'Budi',
    customerRef: null,
    status: 'in_review',
    closeReason: null,
    createdBy: { id: '00000000-0000-4000-8000-000000000003', name: 'Sinta CS' },
    linkedBugCount: 0,
    createdAt: '2026-12-09T07:00:00.000Z',
    updatedAt: '2026-12-09T07:00:00.000Z',
    ...overrides,
  });

describe('TicketList (USER-TICKETS TK-P1, AC-3.1)', () => {
  it('shows number, channel, severity, status, linked bugs and age', () => {
    const onOpen = vi.fn();
    render(
      <TicketList
        tickets={[ticket()]}
        isLoading={false}
        error={null}
        emptyTitle="Kosong"
        now={new Date('2026-12-09T10:00:00.000Z')}
        onRetry={vi.fn()}
        onOpen={onOpen}
      />,
    );
    const row = screen.getByRole('button', { name: 'Tiket #41 Saldo tidak muncul' });
    expect(row).toHaveTextContent('WhatsApp');
    expect(row).toHaveTextContent('Tinggi');
    expect(row).toHaveTextContent('Ditinjau');
    expect(row).toHaveTextContent('3 j');
    fireEvent.click(row);
    expect(onOpen).toHaveBeenCalled();
  });

  it('shows loading, empty with create action, and error with retry', () => {
    const onCreate = vi.fn();
    const onRetry = vi.fn();
    const { rerender } = render(
      <TicketList
        tickets={null}
        isLoading
        error={null}
        emptyTitle="x"
        onRetry={onRetry}
        onOpen={vi.fn()}
      />,
    );
    expect(screen.getByLabelText('Memuat tiket')).toBeInTheDocument();
    rerender(
      <TicketList
        tickets={[]}
        isLoading={false}
        error={null}
        emptyTitle="Tidak ada tiket terbuka"
        onRetry={onRetry}
        onOpen={vi.fn()}
        onCreate={onCreate}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Catat tiket' }));
    expect(onCreate).toHaveBeenCalled();
    rerender(
      <TicketList
        tickets={null}
        isLoading={false}
        error="Server down"
        emptyTitle="x"
        onRetry={onRetry}
        onOpen={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe('CreateTicketModal (AC-2.1)', () => {
  it('collects the ticket without reporter contact details', () => {
    const onSubmit = vi.fn();
    render(
      <CreateTicketModal
        isOpen
        isSaving={false}
        onClose={vi.fn()}
        onSubmit={onSubmit}
        now={new Date('2026-12-09T03:00:00.000Z')}
      />,
    );
    expect(screen.queryByLabelText(/Email|Telepon pelapor/)).not.toBeInTheDocument();
    const save = screen.getByRole('button', { name: 'Simpan tiket' });
    // An incomplete form says which fields are missing instead of disabling the button silently.
    expect(save).toBeEnabled();
    expect(screen.queryByText('Wajib diisi')).not.toBeInTheDocument();
    fireEvent.click(save);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getAllByText('Wajib diisi')).toHaveLength(3);
    fireEvent.change(screen.getByLabelText('Judul'), { target: { value: ' Refund belum masuk ' } });
    fireEvent.change(screen.getByLabelText('Uraian keluhan'), {
      target: { value: 'Sudah 3 hari' },
    });
    fireEvent.change(screen.getByLabelText('Kanal'), { target: { value: 'email' } });
    fireEvent.change(screen.getByLabelText('Perkiraan severity'), {
      target: { value: 'critical' },
    });
    fireEvent.change(screen.getByLabelText('Nama pelapor'), { target: { value: 'Rina' } });
    fireEvent.click(save);
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Refund belum masuk',
        description: 'Sudah 3 hari',
        channel: 'email',
        severity: 'critical',
        reporterName: 'Rina',
        customerRef: null,
      }),
    );
    expect(screen.queryByText('Wajib diisi')).not.toBeInTheDocument();
  });
});
