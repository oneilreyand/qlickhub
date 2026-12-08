import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import uiReducer from '../../store/uiSlice';
import { leaderService } from '../../lib/api/leaderService';
import { LeaderFeatureDetailPage } from '../LeaderFeatureDetailPage';
import {
  BLOCKER,
  FEATURE,
  SUBTASK_BLOCKED,
  WS,
  featureDetail,
} from '../../components/ui/organisms/leaderHub/__tests__/leaderFeatureDetailFixture';

vi.mock('../../lib/api/leaderService', () => ({
  leaderService: { getFeatureDetail: vi.fn(), pingBlockerPic: vi.fn() },
}));

const renderPage = () =>
  render(
    <Provider store={configureStore({ reducer: { ui: uiReducer } })}>
      <MemoryRouter initialEntries={[`/leader-hub/features/${FEATURE}`]}>
        <Routes>
          <Route path="/leader-hub/features/:featureId" element={<LeaderFeatureDetailPage />} />
          <Route path="/work/features/:id" element={<p>Halaman feature</p>} />
          <Route path="/work/subtasks/:id" element={<p>Halaman subtask</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

describe('LeaderFeatureDetailPage (P12)', () => {
  beforeEach(() => {
    vi.mocked(leaderService.getFeatureDetail).mockReset();
    vi.mocked(leaderService.pingBlockerPic).mockReset();
  });

  it('loads the Feature from the route id', async () => {
    vi.mocked(leaderService.getFeatureDetail).mockResolvedValue(featureDetail());
    renderPage();
    expect(await screen.findByRole('heading', { level: 1, name: 'Refund otomatis' })).toBeVisible();
    expect(leaderService.getFeatureDetail).toHaveBeenCalledWith(FEATURE);
  });

  it('shows not found for a 404 and Akses terbatas for a 403', async () => {
    vi.mocked(leaderService.getFeatureDetail).mockRejectedValueOnce(
      Object.assign(new Error('x'), { status: 404 }),
    );
    const { unmount } = renderPage();
    expect(await screen.findByText('Feature tidak ditemukan')).toBeVisible();
    expect(screen.getByText(/tidak ada di Workspace yang kamu pimpin/)).toBeVisible();
    unmount();

    vi.mocked(leaderService.getFeatureDetail).mockRejectedValueOnce(
      Object.assign(new Error('x'), { status: 403 }),
    );
    renderPage();
    expect(await screen.findByText('Leader Hub khusus Owner dan Admin')).toBeVisible();
  });

  it('pings the PIC through the existing endpoint and starts the cooldown', async () => {
    vi.mocked(leaderService.getFeatureDetail).mockResolvedValue(featureDetail());
    vi.mocked(leaderService.pingBlockerPic).mockResolvedValue({
      pingedAt: '2026-12-02T03:00:00.000Z',
      nextPingAvailableAt: '2099-01-01T00:00:00.000Z',
    } as Awaited<ReturnType<typeof leaderService.pingBlockerPic>>);
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Ping Rina' }));
    await waitFor(() =>
      expect(leaderService.pingBlockerPic).toHaveBeenCalledWith(WS, SUBTASK_BLOCKED, BLOCKER),
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ping Rina' })).toBeDisabled());
  });

  it('opens existing pages for Ganti assignee and Ubah jadwal', async () => {
    vi.mocked(leaderService.getFeatureDetail).mockResolvedValue(featureDetail());
    const { unmount } = renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Ganti assignee' }));
    expect(await screen.findByText('Halaman subtask')).toBeVisible();
    unmount();

    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Ubah jadwal' }));
    expect(await screen.findByText('Halaman feature')).toBeVisible();
  });
});
