import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import type { LeaderBlockerBoard } from '@qlick/contracts';
import uiReducer from '../../../../../store/uiSlice';
import { leaderService } from '../../../../../lib/api/leaderService';
import { LeaderBlockersTab } from '../LeaderBlockersTab';

vi.mock('../../../../../lib/api/leaderService', () => ({
  leaderService: { getBlockerBoard: vi.fn(), pingBlockerPic: vi.fn() },
}));

const WS = '33333333-3333-4333-a333-333333333333';
const BLOCKER = '55555555-5555-4555-a555-555555555555';
const SUBTASK = '11111111-1111-4111-a111-111111111111';

const board: LeaderBlockerBoard = {
  generatedAt: '2026-12-01T00:00:00.000Z',
  stats: {
    open: 1,
    openWorkspaceCount: 1,
    overThreeDays: 0,
    averageOpenAgeDays: 1,
    resolvedLast30Days: 0,
    averageResolutionDays: null,
  },
  open: [
    {
      id: BLOCKER,
      taskId: SUBTASK,
      taskTitle: 'API refund',
      featureId: '22222222-2222-4222-a222-222222222222',
      featureTitle: 'Refund otomatis',
      workspaceId: WS,
      workspaceName: 'Payment',
      category: 'dependency',
      description: 'Menunggu API',
      ageDays: 1,
      picUserId: '44444444-4444-4444-a444-444444444444',
      picName: 'Rina',
      lastPingedAt: null,
      nextPingAvailableAt: null,
      overThreeDays: false,
    },
  ],
  pattern30Days: [{ category: 'dependency', count: 1 }],
};

const renderTab = () =>
  render(
    <Provider store={configureStore({ reducer: { ui: uiReducer } })}>
      <MemoryRouter initialEntries={['/leader-hub']}>
        <Routes>
          <Route path="/leader-hub" element={<LeaderBlockersTab workspaceIds={[WS]} />} />
          <Route path="/work/subtasks/:id" element={<p>Halaman subtask</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

describe('LeaderBlockersTab (LEADER-PIPELINE-HUB P9)', () => {
  beforeEach(() => {
    vi.mocked(leaderService.getBlockerBoard).mockReset();
    vi.mocked(leaderService.pingBlockerPic).mockReset();
  });

  it('loads the board, pings the PIC once and then shows the cooldown', async () => {
    vi.mocked(leaderService.getBlockerBoard).mockResolvedValue(board);
    vi.mocked(leaderService.pingBlockerPic).mockResolvedValue({
      pingedAt: new Date().toISOString(),
      nextPingAvailableAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    } as never);
    renderTab();
    const ping = await screen.findByRole('button', { name: 'Ping PIC Rina untuk Menunggu API' });
    expect(leaderService.getBlockerBoard).toHaveBeenCalledWith([WS]);
    fireEvent.click(ping);
    await waitFor(() =>
      expect(leaderService.pingBlockerPic).toHaveBeenCalledWith(WS, SUBTASK, BLOCKER),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Ping PIC Rina untuk Menunggu API' }),
      ).toBeDisabled(),
    );
  });

  it('Buka opens the Subtask; 403 shows the denied state', async () => {
    vi.mocked(leaderService.getBlockerBoard).mockResolvedValueOnce(board);
    const { unmount } = renderTab();
    fireEvent.click(await screen.findByRole('button', { name: 'Buka Menunggu API' }));
    expect(await screen.findByText('Halaman subtask')).toBeInTheDocument();
    unmount();
    vi.mocked(leaderService.getBlockerBoard).mockRejectedValueOnce(
      Object.assign(new Error('Forbidden'), { status: 403 }),
    );
    renderTab();
    expect(await screen.findByText('Leader Hub khusus Owner dan Admin')).toBeInTheDocument();
  });
});
