import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LeaderTeamReportTab } from '../LeaderTeamReportTab';
import { teamReport } from '../../../../../features/leader/__fixtures__/teamReport';

const service = vi.hoisted(() => ({ getTeamReport: vi.fn() }));
vi.mock('../../../../../lib/api/leaderService', () => ({ leaderService: service }));

const WS = '11111111-1111-4111-8111-111111111111';
// The print-only copy (hidden on screen, aria-hidden) repeats the text; queries skip it.
const SCREEN_ONLY = '[data-print-area] *, script, style';
const renderTab = (workspaceIds?: string[]) =>
  render(
    <MemoryRouter>
      <LeaderTeamReportTab workspaceIds={workspaceIds} />
    </MemoryRouter>,
  );

describe('LeaderTeamReportTab (LEADER-PIPELINE-HUB P11)', () => {
  beforeEach(() => {
    service.getTeamReport.mockReset();
    service.getTeamReport.mockResolvedValue(teamReport);
  });

  it('AC-11.1: shows cards and the four sections from the backend', async () => {
    renderTab([WS]);
    expect(await screen.findByText('Feature dirilis')).toBeInTheDocument();
    expect(service.getTeamReport).toHaveBeenCalledWith([WS], 'weekly', undefined);
    expect(screen.getByText('26 Okt – 1 Nov 2026')).toBeInTheDocument();
    for (const title of [
      'Yang berjalan baik',
      'Yang terhambat',
      'Kapasitas minggu depan',
      'Perlu keputusan',
    ]) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    }
    expect(
      screen.getByText('Top-up dirilis 28 Okt, tidak ada bug production sejak rilis.', {
        selector: 'li',
        ignore: SCREEN_ONLY,
      }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: /Jadwalkan kirim/ })).not.toBeInTheDocument();

    // ROLE-REPORTS AC-5.1: per group, never per person.
    expect(screen.getByText('Paling lama 2 hari kerja')).toBeInTheDocument();
    const onTime = screen.getByRole('heading', {
      name: 'Subtask selesai tepat waktu 14 dari 18',
    }).parentElement!;
    expect(onTime).toHaveTextContent('Developer92% · 11 dari 12Dari kirim terakhir ke QA');
    expect(onTime).toHaveTextContent(
      'QA50% · 3 dari 62 telat karena Developer siap setelah tenggat',
    );
  });

  it('AC-11.1: period type and navigation ask the backend for that period', async () => {
    renderTab();
    await screen.findByText('Feature dirilis');
    fireEvent.click(screen.getByRole('button', { name: 'Periode sebelumnya' }));
    await waitFor(() =>
      expect(service.getTeamReport).toHaveBeenLastCalledWith(undefined, 'weekly', '2026-10-25'),
    );
    await screen.findByText('Feature dirilis');
    fireEvent.click(screen.getByRole('button', { name: 'Periode berikutnya' }));
    await waitFor(() =>
      expect(service.getTeamReport).toHaveBeenLastCalledWith(undefined, 'weekly', '2026-11-02'),
    );
    await screen.findByText('Feature dirilis');
    fireEvent.click(screen.getByRole('button', { name: 'Bulanan' }));
    await waitFor(() =>
      expect(service.getTeamReport).toHaveBeenLastCalledWith(undefined, 'monthly', undefined),
    );
  });

  it('disables "next" on the current period', async () => {
    service.getTeamReport.mockResolvedValue({
      ...teamReport,
      period: { ...teamReport.period, isCurrent: true, nextDate: null },
    });
    renderTab();
    await screen.findByText('Feature dirilis');
    expect(screen.getByRole('button', { name: 'Periode berikutnya' })).toBeDisabled();
  });

  it('AC-11.1/AC-11.2: edited text is what "Salin teks" copies; reset restores it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderTab();
    await screen.findByText('Feature dirilis');

    fireEvent.click(screen.getByRole('button', { name: 'Edit teks' }));
    const decisions = screen.getByRole('textbox', { name: 'Perlu keputusan' });
    fireEvent.change(decisions, { target: { value: 'Geser tenggat Refund otomatis?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Selesai edit' }));
    expect(
      screen.getByText('Geser tenggat Refund otomatis?', { selector: 'li', ignore: SCREEN_ONLY }),
    ).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Salin teks' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const copied = writeText.mock.calls[0]![0] as string;
    expect(copied).toContain('Perlu keputusan\n- Geser tenggat Refund otomatis?');
    expect(copied).toContain('Laporan tim mingguan — 26 Okt – 1 Nov 2026');
    expect(await screen.findByRole('button', { name: 'Teks disalin' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Kembalikan teks otomatis' }));
    expect(
      screen.queryByText('Geser tenggat Refund otomatis?', { selector: 'li', ignore: SCREEN_ONLY }),
    ).not.toBeInTheDocument();
  });

  it('AC-11.2: "Unduh PDF" prints only the report', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {
      expect(document.body.dataset.printing).toBe('team-report');
    });
    renderTab();
    await screen.findByText('Feature dirilis');
    fireEvent.click(screen.getByRole('button', { name: 'Unduh PDF' }));
    expect(print).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event('afterprint'));
    expect(document.body.dataset.printing).toBeUndefined();
    print.mockRestore();
  });

  it('shows access denied on 403 and retry on errors', async () => {
    service.getTeamReport.mockRejectedValueOnce(Object.assign(new Error('x'), { status: 403 }));
    const { unmount } = renderTab();
    expect(await screen.findByText('Leader Hub khusus Owner dan Admin')).toBeInTheDocument();
    unmount();

    service.getTeamReport.mockRejectedValueOnce(new Error('Server sibuk'));
    renderTab();
    expect(await screen.findByText('Server sibuk')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(await screen.findByText('Feature dirilis')).toBeInTheDocument();
  });
});
