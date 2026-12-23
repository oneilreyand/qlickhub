import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { LeaderWorkload } from '@qlick/contracts';
import { leaderService } from '../../../../../lib/api/leaderService';
import { LeaderWorkloadTab } from '../LeaderWorkloadTab';

vi.mock('../../../../../lib/api/leaderService', () => ({
  leaderService: { getWorkload: vi.fn() },
}));

const WS = '55555555-5555-4555-a555-555555555555';
const empty: LeaderWorkload = {
  generatedAt: '2026-12-01T00:00:00.000Z',
  weeks: [],
  thisWeek: { isUpcoming: false, workingDaysLeft: ['2026-12-01'], holidays: [] },
  groups: [],
  areas: [],
  members: [],
  unmeasuredSubtaskCount: 0,
};

describe('LeaderWorkloadTab (LEADER-PIPELINE-HUB P8)', () => {
  beforeEach(() => vi.mocked(leaderService.getWorkload).mockReset());

  it('loads 4 weeks for the chosen Workspaces and reloads with 8 weeks', async () => {
    vi.mocked(leaderService.getWorkload).mockResolvedValue(empty);
    render(
      <MemoryRouter>
        <LeaderWorkloadTab workspaceIds={[WS]} />
      </MemoryRouter>,
    );
    await screen.findByText('Belum ada anggota untuk ditampilkan');
    expect(leaderService.getWorkload).toHaveBeenCalledWith([WS], 4);
    fireEvent.change(screen.getByRole('combobox', { name: 'Jumlah minggu' }), {
      target: { value: '8' },
    });
    await waitFor(() => expect(leaderService.getWorkload).toHaveBeenCalledWith([WS], 8));
  });

  it('maps 403 to the denied state', async () => {
    vi.mocked(leaderService.getWorkload).mockRejectedValueOnce(
      Object.assign(new Error('Forbidden'), { status: 403 }),
    );
    render(
      <MemoryRouter>
        <LeaderWorkloadTab />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Leader Hub khusus Owner dan Admin')).toBeInTheDocument();
  });
});
