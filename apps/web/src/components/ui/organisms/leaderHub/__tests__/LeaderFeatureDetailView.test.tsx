import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LeaderFeatureDetailView, type LeaderFeatureDetailState } from '../LeaderFeatureDetailView';
import { BLOCKER, FEATURE, SUBTASK_BLOCKED, featureDetail } from './leaderFeatureDetailFixture';

const renderView = (
  state: LeaderFeatureDetailState,
  props: Partial<React.ComponentProps<typeof LeaderFeatureDetailView>> = {},
) =>
  render(
    <MemoryRouter>
      <LeaderFeatureDetailView state={state} now={new Date('2026-12-02T03:00:00Z')} {...props} />
    </MemoryRouter>,
  );

describe('LeaderFeatureDetailView (P12, AC-12.1)', () => {
  it('shows header, nine stages with the current stage date, numbered reasons and subtasks', () => {
    renderView({ status: 'ready', data: featureDetail() });

    expect(screen.getByRole('heading', { level: 1, name: 'Refund otomatis' })).toBeInTheDocument();
    expect(screen.getByText(/Payment · PO Dina · target rilis 12 Des/)).toBeInTheDocument();
    expect(screen.getAllByText('Terhambat').length).toBeGreaterThan(0);

    const stages = within(screen.getByRole('region', { name: 'Tahap SDLC' })).getAllByRole(
      'listitem',
    );
    expect(stages).toHaveLength(9);
    expect(stages[3]).toHaveTextContent('Dev');
    expect(stages[3]).toHaveTextContent('24 Nov · 8 hari');
    expect(stages[4]).not.toHaveTextContent('hari');

    const why = screen.getByRole('region', { name: 'Kenapa terhambat' });
    const reasons = within(why).getAllByRole('listitem');
    expect(reasons).toHaveLength(2);
    expect(reasons[0]).toHaveTextContent('1');
    expect(reasons[0]).toHaveTextContent('terhambat 4 hari');
    expect(within(why).getByText(/Tidak ada perubahan otomatis/)).toBeInTheDocument();

    const table = screen.getByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveTextContent('Backend · Rina');
    expect(rows[1]).toHaveTextContent('L');
    expect(rows[1]).toHaveTextContent('Terhambat');
    expect(rows[2]).toHaveTextContent('Frontend · Belum ada assignee');
    expect(rows[2]).toHaveTextContent('Belum dijadwalkan');
    expect(rows[2]).toHaveTextContent('Tanpa jadwal');
  });

  it('wires the actions without changing anything itself', () => {
    const onPingPic = vi.fn();
    const onChangeSchedule = vi.fn();
    const onChangeAssignee = vi.fn();
    const onOpenInTaskHub = vi.fn();
    const onOpenSubtask = vi.fn();
    renderView(
      { status: 'ready', data: featureDetail() },
      { onPingPic, onChangeSchedule, onChangeAssignee, onOpenInTaskHub, onOpenSubtask },
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ping Rina' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ubah jadwal' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ganti assignee' }));
    fireEvent.click(screen.getByRole('button', { name: 'Buka di Task Hub' }));
    fireEvent.click(screen.getByRole('button', { name: 'API refund' }));

    expect(onPingPic).toHaveBeenCalledWith(BLOCKER);
    expect(onChangeSchedule).toHaveBeenCalledTimes(1);
    expect(onChangeAssignee).toHaveBeenCalledTimes(1);
    expect(onOpenInTaskHub).toHaveBeenCalledWith(FEATURE);
    expect(onOpenSubtask).toHaveBeenCalledWith(SUBTASK_BLOCKED);
  });

  it('disables Ping while the PIC is in cooldown', () => {
    const data = featureDetail();
    data.openBlockers[0]!.nextPingAvailableAt = '2026-12-02T05:00:00.000Z';
    renderView({ status: 'ready', data }, { onPingPic: vi.fn() });
    expect(screen.getByRole('button', { name: 'Ping Rina' })).toBeDisabled();
  });

  it('shows "Kenapa aman" with no reasons for an on-track Feature', () => {
    const data = featureDetail();
    data.feature.health = 'on_track';
    data.reasons = [];
    data.openBlockers = [];
    renderView({ status: 'ready', data });
    expect(screen.getByRole('heading', { name: 'Kenapa aman' })).toBeInTheDocument();
    expect(screen.getByText('Tidak ada sinyal risiko untuk Feature ini.')).toBeInTheDocument();
  });

  it('renders loading, denied, not found and error states', () => {
    const onRetry = vi.fn();
    const { rerender } = renderView({ status: 'loading' });
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();

    rerender(
      <MemoryRouter>
        <LeaderFeatureDetailView state={{ status: 'denied' }} />
      </MemoryRouter>,
    );
    expect(screen.getByText('Leader Hub khusus Owner dan Admin')).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <LeaderFeatureDetailView state={{ status: 'not_found', message: 'Tidak ada.' }} />
      </MemoryRouter>,
    );
    expect(screen.getByText('Feature tidak ditemukan')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kembali ke Leader Hub' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Coba lagi' })).toBeNull();

    rerender(
      <MemoryRouter>
        <LeaderFeatureDetailView
          state={{ status: 'error', message: 'Server mati.' }}
          onRetry={onRetry}
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
