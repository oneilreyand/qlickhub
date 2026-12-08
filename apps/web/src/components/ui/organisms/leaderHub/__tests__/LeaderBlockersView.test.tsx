import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { LeaderBlockerBoard } from '@qlick/contracts';
import { LeaderBlockersView } from '../LeaderBlockersView';

const id = (n: number) =>
  `${n}${n}${n}${n}${n}${n}${n}${n}-${n}${n}${n}${n}-4${n}${n}${n}-a${n}${n}${n}-${String(n).repeat(12)}`;
const NOW = new Date('2026-12-01T03:00:00.000Z');

const base = {
  taskId: id(1),
  featureId: id(2),
  workspaceId: id(3),
  workspaceName: 'Payment',
  picUserId: id(4),
  lastPingedAt: null,
  nextPingAvailableAt: null,
};

const data: LeaderBlockerBoard = {
  generatedAt: NOW.toISOString(),
  stats: {
    open: 2,
    openWorkspaceCount: 1,
    overThreeDays: 1,
    averageOpenAgeDays: 2.3,
    resolvedLast30Days: 18,
    averageResolutionDays: 1.8,
  },
  open: [
    {
      ...base,
      id: id(5),
      taskTitle: 'API refund',
      featureTitle: 'Refund otomatis',
      category: 'external',
      description: 'Menunggu akses sandbox bank',
      ageDays: 4,
      picName: 'Dimas',
      overThreeDays: true,
    },
    {
      ...base,
      id: id(6),
      taskTitle: 'Export audit log',
      featureTitle: 'Audit log',
      category: 'clarification',
      description: 'Klarifikasi aturan retensi',
      ageDays: 1,
      picName: 'Sari',
      overThreeDays: false,
      lastPingedAt: '2026-12-01T02:30:00.000Z',
      nextPingAvailableAt: '2026-12-01T03:30:00.000Z',
    },
  ],
  pattern30Days: [
    { category: 'clarification', count: 7 },
    { category: 'external', count: 5 },
  ],
};

const renderView = (props: Partial<React.ComponentProps<typeof LeaderBlockersView>> = {}) =>
  render(<LeaderBlockersView state={{ status: 'ready', data }} now={NOW} {...props} />, {
    wrapper: MemoryRouter,
  });

describe('LeaderBlockersView (LEADER-PIPELINE-HUB P9)', () => {
  it('AC-9.1: cards, open table with category, PIC and age', () => {
    renderView();
    const cards = screen.getAllByRole('definition');
    expect(cards.map((dd) => dd.textContent)).toEqual([
      '2',
      'di 1 workspace',
      '1',
      'perlu eskalasi',
      '2,3 hari',
      'yang masih terbuka',
      '18',
      'rata-rata 1,8 hari',
    ]);
    const table = screen.getByRole('table');
    expect(within(table).getByText('API refund · Refund otomatis')).toBeInTheDocument();
    expect(within(table).getByText('Pihak eksternal')).toBeInTheDocument();
    expect(within(table).getByText('Dimas')).toBeInTheDocument();
    expect(within(table).getByText(/4 hari/)).toHaveTextContent('4 hari (lebih dari 3 hari)');
  });

  it('filters by category and reverses the order', () => {
    renderView();
    const rows = () =>
      screen
        .getAllByRole('rowheader')
        .map((th) => th.textContent?.split('API')[0].split('Export')[0]);
    expect(rows()).toEqual(['Menunggu akses sandbox bank', 'Klarifikasi aturan retensi']);
    fireEvent.change(screen.getByRole('combobox', { name: 'Urutkan' }), {
      target: { value: 'newest' },
    });
    expect(rows()).toEqual(['Klarifikasi aturan retensi', 'Menunggu akses sandbox bank']);
    fireEvent.change(screen.getByRole('combobox', { name: 'Kategori' }), {
      target: { value: 'external' },
    });
    expect(rows()).toEqual(['Menunggu akses sandbox bank']);
  });

  it('Ping PIC respects the cooldown and Buka opens the blocker', () => {
    const onPingPic = vi.fn();
    const onOpenBlocker = vi.fn();
    renderView({ onPingPic, onOpenBlocker });
    fireEvent.click(
      screen.getByRole('button', { name: 'Ping PIC Dimas untuk Menunggu akses sandbox bank' }),
    );
    expect(onPingPic).toHaveBeenCalledWith(id(5));
    const cooling = screen.getByRole('button', {
      name: 'Ping PIC Sari untuk Klarifikasi aturan retensi',
    });
    expect(cooling).toBeDisabled();
    expect(screen.getByText(/Bisa di-ping lagi pukul/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Buka Klarifikasi aturan retensi' }));
    expect(onOpenBlocker).toHaveBeenCalledWith(id(6));
  });

  it('AC-9.2: 30-day pattern per category, without people', () => {
    renderView();
    expect(
      screen.getByRole('meter', { name: 'Hambatan Menunggu klarifikasi 30 hari terakhir' }),
    ).toHaveAttribute('aria-valuenow', '7');
    expect(screen.getByText(/bukan menilai orang/)).toBeInTheDocument();
  });

  it('shows the empty, denied and error states', () => {
    const empty: LeaderBlockerBoard = {
      ...data,
      stats: { ...data.stats, open: 0, overThreeDays: 0, averageOpenAgeDays: null },
      open: [],
      pattern30Days: [],
    };
    const { rerender } = renderView({ state: { status: 'ready', data: empty } });
    expect(screen.getByText('Tidak ada hambatan terbuka')).toBeInTheDocument();
    expect(screen.getByText('Belum ada hambatan dalam 30 hari terakhir.')).toBeInTheDocument();
    rerender(<LeaderBlockersView state={{ status: 'denied' }} />);
    expect(screen.getByText('Leader Hub khusus Owner dan Admin')).toBeInTheDocument();
    const onRetry = vi.fn();
    rerender(
      <LeaderBlockersView state={{ status: 'error', message: 'Gagal' }} onRetry={onRetry} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(onRetry).toHaveBeenCalled();
  });
});
