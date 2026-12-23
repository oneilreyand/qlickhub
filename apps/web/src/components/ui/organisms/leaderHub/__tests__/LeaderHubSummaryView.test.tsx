import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LeaderHubSummaryView, type LeaderHubSummaryState } from '../LeaderHubSummaryView';
import { TeamLoadPanel } from '../TeamLoadPanel';
import {
  leaderHubSummaryEmptyFixture,
  leaderHubSummaryFixture,
} from '../__fixtures__/leaderHubSummary.fixture';

function renderView(state: LeaderHubSummaryState, props: Record<string, unknown> = {}) {
  return render(
    <MemoryRouter>
      <LeaderHubSummaryView state={state} {...props} />
    </MemoryRouter>,
  );
}

describe('LeaderHubSummaryView', () => {
  it('renders the six summary tiles with their captions', () => {
    renderView({ status: 'ready', data: leaderHubSummaryFixture });
    const labels = [
      'Feature aktif',
      'Aman',
      'Berisiko',
      'Terhambat',
      'Hambatan terbuka',
      'Perlu dibantu',
    ];
    for (const label of labels) expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    expect(screen.getByText('di 3 workspace')).toBeInTheDocument();
    expect(screen.getByText('rata-rata umur 4 hari')).toBeInTheDocument();
  });

  it('describes every pipeline stage for assistive tech, including held days', () => {
    renderView({ status: 'ready', data: leaderHubSummaryFixture });
    const row = screen.getByRole('row', { name: /Refund otomatis/ });
    expect(within(row).getByText('Terhambat')).toBeInTheDocument();
    expect(within(row).getByRole('img', { name: 'Plan: selesai' })).toBeInTheDocument();
    expect(within(row).getByRole('img', { name: 'Dev: tertahan, 12 hari' })).toBeInTheDocument();
    expect(within(row).getByRole('img', { name: 'Monitor: belum' })).toBeInTheDocument();
    expect(within(row).getAllByRole('img')).toHaveLength(9);
  });

  it('wires the blocker and Feature actions to the given handlers', async () => {
    const user = userEvent.setup();
    const onPingPic = vi.fn();
    const onOpenBlocker = vi.fn();
    const onOpenFeature = vi.fn();
    const onSeeAllBlockers = vi.fn();
    renderView(
      { status: 'ready', data: leaderHubSummaryFixture },
      { onPingPic, onOpenBlocker, onOpenFeature, onSeeAllBlockers },
    );

    await user.click(
      screen.getByRole('button', { name: 'Ping PIC Dimas untuk Menunggu akses sandbox bank' }),
    );
    await user.click(screen.getByRole('button', { name: 'Buka Staging down setelah migrasi' }));
    await user.click(screen.getByRole('button', { name: 'Audit log' }));
    await user.click(screen.getByRole('button', { name: 'Lihat semua' }));

    expect(onPingPic).toHaveBeenCalledWith('fixture-blocker-sandbox');
    expect(onOpenBlocker).toHaveBeenCalledWith('fixture-blocker-staging');
    expect(onOpenFeature).toHaveBeenCalledWith('fixture-feature-audit-log');
    expect(onSeeAllBlockers).toHaveBeenCalledTimes(1);
  });

  it('disables Ping PIC during the one-hour cooldown and explains why', () => {
    renderView({ status: 'ready', data: leaderHubSummaryFixture }, { onPingPic: vi.fn() });
    const cooling = screen.getByRole('button', {
      name: 'Ping PIC Sari (PO) untuk Klarifikasi aturan retensi log',
    });
    expect(cooling).toBeDisabled();
    expect(cooling).toHaveAccessibleDescription(/PIC sudah di-ping · bisa lagi pukul/);
    expect(
      screen.getByRole('button', { name: 'Ping PIC Dimas untuk Menunggu akses sandbox bank' }),
    ).toBeEnabled();
  });

  it('disables every Ping PIC while one ping is in flight', () => {
    renderView(
      { status: 'ready', data: leaderHubSummaryFixture },
      { onPingPic: vi.fn(), pingingBlockerId: 'fixture-blocker-sandbox' },
    );
    for (const button of screen.getAllByRole('button', { name: /^Ping PIC/ })) {
      expect(button).toBeDisabled();
    }
  });

  it('hides blocker actions when no handler is given (read-only use)', () => {
    renderView({ status: 'ready', data: leaderHubSummaryFixture });
    expect(screen.queryByRole('button', { name: /Ping PIC/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lihat semua' })).not.toBeInTheDocument();
  });

  it('limits the blocker preview but keeps the total in the heading', () => {
    renderView({ status: 'ready', data: leaderHubSummaryFixture }, { blockerPreviewLimit: 2 });
    const panel = screen.getByRole('region', { name: 'Hambatan terbuka (4)' });
    expect(within(panel).getAllByRole('listitem')).toHaveLength(2);
  });

  it('shows loading, empty, error and denied states', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const { unmount } = renderView({ status: 'loading' });
    expect(screen.getByText('Memuat ringkasan Leader Hub…')).toBeInTheDocument();
    unmount();

    const empty = renderView({ status: 'ready', data: leaderHubSummaryEmptyFixture });
    expect(screen.getByText('Belum ada Feature aktif')).toBeInTheDocument();
    empty.unmount();

    const error = renderView({ status: 'error', message: 'Server tidak merespons.' }, { onRetry });
    expect(screen.getByRole('alert')).toHaveTextContent('Server tidak merespons.');
    await user.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    error.unmount();

    renderView({ status: 'denied' });
    expect(screen.getByText('Leader Hub khusus Owner dan Admin')).toBeInTheDocument();
  });
});

describe('TeamLoadPanel (ROLE-WORKLOAD WL-2)', () => {
  const { areas, needsHelp } = leaderHubSummaryFixture.teamLoad;

  it('marks the safe limit of each role and caps the bar at 100%', () => {
    render(<TeamLoadPanel areas={areas} needsHelp={needsHelp} />);
    const meter = (name: string) => screen.getByRole('meter', { name });
    expect(meter('Beban Backend')).toHaveAttribute(
      'aria-valuetext',
      '118% dari kapasitas, batas aman 80%, melebihi kapasitas',
    );
    expect(meter('Beban Backend').firstElementChild).toHaveStyle({ width: '100%' });
    expect(meter('Beban Frontend')).toHaveAttribute(
      'aria-valuetext',
      '82% dari kapasitas, batas aman 80%, di atas batas aman',
    );
    expect(meter('Beban QA')).toHaveAttribute(
      'aria-valuetext',
      '50% dari kapasitas, batas aman 60%',
    );
  });

  it('lists who needs help with the reason, and opens their work', async () => {
    const user = userEvent.setup();
    const onOpenMember = vi.fn();
    const onSeeAll = vi.fn();
    render(
      <TeamLoadPanel
        areas={areas}
        needsHelp={needsHelp}
        onOpenMember={onOpenMember}
        onSeeAll={onSeeAll}
      />,
    );
    expect(screen.getByText('Bayu, QA').closest('li')).toHaveTextContent(
      'Review tertua menunggu 4 hari kerja',
    );
    await user.click(screen.getByRole('button', { name: 'Lihat kerjaan Bayu' }));
    expect(onOpenMember).toHaveBeenCalledWith('fixture-member-bayu');
    await user.click(screen.getByRole('button', { name: 'Lihat semua beban kerja' }));
    expect(onSeeAll).toHaveBeenCalledTimes(1);
  });

  it('says so when there is nobody to show', () => {
    render(<TeamLoadPanel areas={[]} needsHelp={[]} />);
    expect(screen.getByText('Belum ada Developer atau QA di workspace ini.')).toBeInTheDocument();
    expect(
      screen.getByText('Tidak ada anggota yang perlu dibantu minggu ini.'),
    ).toBeInTheDocument();
  });
});
