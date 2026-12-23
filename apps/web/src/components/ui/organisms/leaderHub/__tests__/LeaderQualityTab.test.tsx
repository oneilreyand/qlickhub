import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LeaderFlowMetrics, LeaderQualityBoard } from '@qlick/contracts';
import { LeaderQualityTab } from '../LeaderQualityTab';

const service = vi.hoisted(() => ({ getQualityBoard: vi.fn(), getFlow: vi.fn() }));
vi.mock('../../../../../lib/api/leaderService', () => ({ leaderService: service }));

const WS = '11111111-1111-4111-8111-111111111111';
const ACTIVE = '22222222-2222-4222-a222-222222222222';
const DONE = '22222222-2222-4222-a222-222222222223';

const board: LeaderQualityBoard = {
  timeframe: 'month',
  from: '2026-11-03T00:00:00.000Z',
  to: '2026-12-03T00:00:00.000Z',
  stagingBugs: 3,
  productionBugs: 1,
  defectEscape: { count: 1, of: 4, percent: 25 },
  reopen: { count: 0, of: 2, percent: 0 },
  firstPass: { count: 9, of: 10, percent: 90, withoutHistory: 0 },
  bugsByWeek: [{ weekStart: '2026-11-30', staging: 3, production: 1 }],
  features: [
    {
      featureId: ACTIVE,
      title: 'Refund otomatis',
      workspaceId: WS,
      workspaceName: 'Payment',
      stagingBugs: 2,
      productionBugs: 1,
      reopenedBugs: 0,
      status: 'active',
      currentStage: 'qa',
      releasedAt: null,
    },
    {
      featureId: DONE,
      title: 'Riwayat lama',
      workspaceId: WS,
      workspaceName: 'Payment',
      stagingBugs: 1,
      productionBugs: 0,
      reopenedBugs: 0,
      status: 'done',
      currentStage: null,
      releasedAt: null,
    },
  ],
};

const flow: LeaderFlowMetrics = {
  timeframe: 'month',
  from: '2026-11-03T00:00:00.000Z',
  to: '2026-12-03T00:00:00.000Z',
  completed: 12,
  throughputByWeek: [
    { weekStart: '2026-11-09', count: 5 },
    { weekStart: '2026-11-16', count: 7 },
  ],
  leadTime: { medianDays: 6.5, p85Days: 11, sampleSize: 12 },
  cycleTime: { medianDays: 3, p85Days: 5.5, sampleSize: 10, withoutStartEvent: 2 },
  stages: [
    { status: 'todo', medianDays: 2, sampleSize: 10 },
    { status: 'in_progress', medianDays: 2.5, sampleSize: 10 },
    { status: 'in_review', medianDays: 1, sampleSize: 8 },
    { status: 'changes_requested', medianDays: null, sampleSize: 0 },
  ],
  onTime: {
    onTime: 9,
    late: 1,
    withoutDueDate: 2,
    percent: 90,
    developer: { onTime: 6, late: 0, percent: 100 },
    qa: { onTime: 3, late: 1, percent: 75 },
    lateAfterDeveloper: 1,
    submittedDateUnknown: 0,
  },
};

const renderTab = () =>
  render(
    <MemoryRouter initialEntries={['/leader-hub?tab=quality']}>
      <Routes>
        <Route path="/leader-hub" element={<LeaderQualityTab workspaceIds={[WS]} />} />
        <Route path="/leader-hub/features/:id" element={<p>Detail leader</p>} />
        <Route path="/work/features/:id" element={<p>Feature di Task Hub</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe('LeaderQualityTab (LEADER-PIPELINE-HUB P6, P10)', () => {
  beforeEach(() => {
    service.getQualityBoard.mockReset().mockResolvedValue(board);
    service.getFlow.mockReset().mockResolvedValue(flow);
  });

  it('shows flow and quality from the backend for the same 30-day window', async () => {
    renderTab();
    expect(await screen.findByRole('heading', { name: 'Metrik alur' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Kualitas' })).toBeInTheDocument();
    expect(service.getFlow).toHaveBeenCalledWith([WS], 'month');
    expect(service.getQualityBoard).toHaveBeenCalledWith([WS], 'month');
    expect(screen.getByRole('button', { name: 'Bulan' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/30 hari terakhir/)).toBeInTheDocument();
    expect(screen.getByText('6,5 hari')).toBeInTheDocument();
    expect(screen.getByText(/2 tanpa histori status/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Minggu 2026-11-16: 7 selesai' })).toBeInTheDocument();
    expect(screen.getByText('Defect escape').closest('div')).toHaveTextContent('25%');
  });

  it('reloads both with the chosen period', async () => {
    renderTab();
    await screen.findByRole('heading', { name: 'Metrik alur' });
    fireEvent.click(screen.getByRole('button', { name: 'Kuartal' }));
    await waitFor(() => expect(service.getFlow).toHaveBeenLastCalledWith([WS], 'quarter'));
    expect(service.getQualityBoard).toHaveBeenLastCalledWith([WS], 'quarter');
    expect(await screen.findByRole('button', { name: 'Kuartal' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('opens the leader detail for an active Feature and Task Hub otherwise', async () => {
    const { unmount } = renderTab();
    fireEvent.click(await screen.findByRole('button', { name: 'Refund otomatis' }));
    expect(await screen.findByText('Detail leader')).toBeInTheDocument();
    unmount();
    renderTab();
    fireEvent.click(await screen.findByRole('button', { name: 'Riwayat lama' }));
    expect(await screen.findByText('Feature di Task Hub')).toBeInTheDocument();
  });

  it('shows Akses terbatas on 403 and retry on other errors', async () => {
    service.getQualityBoard.mockRejectedValueOnce(Object.assign(new Error('x'), { status: 403 }));
    const { unmount } = renderTab();
    expect(await screen.findByText('Leader Hub khusus Owner dan Admin')).toBeInTheDocument();
    unmount();

    service.getQualityBoard.mockRejectedValueOnce(new Error('Server mati.'));
    renderTab();
    expect(await screen.findByText('Server mati.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(await screen.findByRole('heading', { name: 'Kualitas' })).toBeInTheDocument();
  });
});
