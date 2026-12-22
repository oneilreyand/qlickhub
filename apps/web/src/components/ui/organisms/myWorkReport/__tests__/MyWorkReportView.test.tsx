import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MyWorkReport } from '@qlick/contracts';
import {
  developerReportFixture,
  emptyReportFixture,
  FIXTURE_WS,
  multiRoleReportFixture,
  plannerReportFixture,
  qaReportFixture,
} from '../../../../../features/myWork/__fixtures__/workReport.fixture';
import { mapMyWorkReport } from '../../../../../features/myWork/mapMyWorkReport';
import {
  MyWorkReportView,
  type MyWorkReportState,
  type MyWorkReportViewProps,
} from '../MyWorkReportView';

function renderState(state: MyWorkReportState, props: Partial<MyWorkReportViewProps> = {}) {
  const handlers = {
    onOpen: vi.fn(),
    onOpenItem: vi.fn(),
    onSeeConflictCause: vi.fn(),
    onRoleChange: vi.fn(),
    onStatusFilterChange: vi.fn(),
  };
  const view = render(
    <MemoryRouter>
      <MyWorkReportView
        state={state}
        activeRole={null}
        statusFilter="all"
        {...handlers}
        {...props}
      />
    </MemoryRouter>,
  );
  return { ...view, ...handlers };
}
const renderReport = (report: MyWorkReport, props?: Partial<MyWorkReportViewProps>) =>
  renderState({ status: 'ready', data: mapMyWorkReport(report) }, props);

/** jsdom has no matchMedia; without it the page renders as on a desktop. */
function usePhone() {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}
afterEach(() => vi.unstubAllGlobals());

const cardTexts = () =>
  within(screen.getByRole('list', { name: 'Ringkasan' }))
    .getAllByRole('button')
    .map((card) => card.textContent);

describe('MyWorkReportView per role (ROLE-REPORTS)', () => {
  it('Developer: four numbers, own turn, waiting, finished, load and the full list', async () => {
    const user = userEvent.setup();
    const { onOpen, onOpenItem, onSeeConflictCause } = renderReport(developerReportFixture);
    expect(cardTexts()).toEqual([
      'Telat1Di tanganmu, lewat tenggat',
      'Berisiko1Mepet tenggat atau terhambat',
      'Menunggu orang lain4QA, PO, atau pihak luar',
      'Tepat waktu1 dari 2Dari kirim terakhir ke QA',
    ]);
    const turn = screen.getByRole('region', { name: 'Giliran kamu 3' });
    expect(within(turn).getByText('Catatan QA:')).toBeInTheDocument();
    await user.click(within(turn).getByRole('button', { name: 'Perbaiki: API refund' }));
    expect(onOpen).toHaveBeenLastCalledWith({
      path: `/work/subtasks/${developerReportFixture.roleSections[0].actions[0].subjectId}`,
      workspaceId: FIXTURE_WS.payment.id,
    });
    const wait = screen.getByRole('region', { name: 'Menunggu orang lain 4' });
    expect(within(wait).getByText('Dikirim 18 Des, sebelum tenggat 20 Des')).toBeInTheDocument();

    // Overloaded: open on a desktop, with the day named in the title.
    expect(screen.getByText('Rab 23 Des 120%')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Lihat penyebab' }));
    expect(onSeeConflictCause).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('img', { name: /^Rab 23: 120% dari kapasitas, bentrok/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Jum 25: Libur' })).toBeInTheDocument();

    const table = screen.getByRole('table', { name: 'Semua kerjaan' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Kerjaan', 'Workspace', 'Effort', 'Jadwal', 'Ketepatan']);
    await user.click(within(table).getByRole('button', { name: 'Filter riwayat' }));
    expect(onOpenItem).toHaveBeenCalledWith(developerReportFixture.items[4].taskId);
    expect(within(table).getByLabelText('Effort belum diisi')).toBeInTheDocument();
    // Nothing overlaps between Workspaces, so that block is left out.
    expect(screen.queryByText('Irisan lintas workspace')).not.toBeInTheDocument();
  });

  it('a card leads to the list it counts', async () => {
    const user = userEvent.setup();
    const { onStatusFilterChange } = renderReport(developerReportFixture);
    await user.click(screen.getByRole('button', { name: /^Telat 1/ }));
    expect(onStatusFilterChange).toHaveBeenCalledWith('late');
    expect(screen.getByRole('region', { name: 'Semua kerjaan 5' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: /^Menunggu orang lain 4/ }));
    expect(screen.getByRole('region', { name: 'Menunggu orang lain 4' })).toHaveFocus();
  });

  it('shows five entries first and the rest on request', async () => {
    const user = userEvent.setup();
    const [section] = developerReportFixture.roleSections;
    const actions = Array.from({ length: 8 }, (_, index) => ({
      ...section.actions[1],
      id: `row-${index}`,
      title: `Kerjaan ${index + 1}`,
    }));
    renderReport({ ...developerReportFixture, roleSections: [{ ...section, actions }] });
    const turn = screen.getByRole('region', { name: 'Giliran kamu 8' });
    expect(within(turn).getAllByRole('listitem')).toHaveLength(5);
    await user.click(within(turn).getByRole('button', { name: 'Tampilkan 3 lainnya' }));
    expect(within(turn).getAllByRole('listitem')).toHaveLength(8);
  });

  it('opens the list behind a finished number', async () => {
    const user = userEvent.setup();
    const { onOpen } = renderReport(qaReportFixture);
    await user.click(screen.getByRole('button', { name: '3 review' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(3);
    await user.click(within(dialog).getByRole('button', { name: /Review 1/ }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('QA: reviews, retests, tests, and what holds each sign-off', () => {
    renderReport(qaReportFixture);
    expect(cardTexts()).toEqual([
      'Perlu direview2Subtask Developer',
      'Perlu retest1Bug yang sudah diperbaiki',
      'Siap diuji1Semua Subtask Dev siap',
      'Telat0Di tanganmu, lewat tenggat',
    ]);
    const table = screen.getByRole('table', { name: 'Progres uji per Feature' });
    const row = within(table).getByRole('row', { name: /Refund otomatis/ });
    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['1 dari 3', '4 dari 18', '2', '6', 'Menunggu 2 Subtask Dev']);
    // Not overloaded: folded, with the peak visible.
    expect(screen.getByText('Puncak 80%')).toBeInTheDocument();
    expect(screen.queryByText(/Garis putus-putus/)).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Semua kerjaan/ })).not.toBeInTheDocument();
  });

  it('PO: decisions, release candidates and Feature progress; no personal load', async () => {
    const user = userEvent.setup();
    const { onOpen } = renderReport(plannerReportFixture);
    const table = screen.getByRole('table', { name: 'Progres Feature' });
    const row = within(table).getByRole('row', { name: /Onboarding KYC/ });
    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Tanpa tenggat', 'Belum ada', 'Belum ada', 'PO', 'Requirement belum lengkap']);
    await user.click(screen.getByRole('button', { name: 'Buka Rilis Mobile App' }));
    expect(onOpen).toHaveBeenCalledWith({ path: '/releases', workspaceId: FIXTURE_WS.mobile.id });
    expect(screen.queryByText('Beban kerja harian')).not.toBeInTheDocument();
    // One kind of work: no tabs.
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('a person with two kinds of work gets a tab for each', async () => {
    const user = userEvent.setup();
    const { onRoleChange, unmount } = renderReport(multiRoleReportFixture);
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Feature4',
      'Developer3',
    ]);
    expect(screen.getByRole('table', { name: 'Progres Feature' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Developer/ }));
    expect(onRoleChange).toHaveBeenCalledWith('developer');
    unmount();
    renderReport(multiRoleReportFixture, { activeRole: 'developer' });
    expect(screen.getByRole('region', { name: 'Semua kerjaan 5' })).toBeInTheDocument();
  });

  it('on a phone: lists instead of tables, load and the full list folded', async () => {
    usePhone();
    const user = userEvent.setup();
    const { unmount } = renderReport(plannerReportFixture);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    const progress = screen.getByRole('region', { name: 'Progres Feature 5' });
    expect(within(progress).getByText(/2 hambatan, 1 bug Critical\/Major/)).toBeInTheDocument();
    unmount();

    renderReport(developerReportFixture);
    expect(screen.getByText('Rab 23 Des 120%')).toBeInTheDocument();
    expect(screen.queryByText(/Garis putus-putus/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Filter ketepatan')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Semua kerjaan/ }));
    expect(screen.getByLabelText('Filter ketepatan')).toBeInTheDocument();
  });

  it('says so when nothing needs action', () => {
    renderReport(emptyReportFixture);
    expect(screen.getByText('Tidak ada yang menunggu tindakanmu.')).toBeInTheDocument();
    expect(screen.getByText('Tidak ada kerjaanmu yang menunggu orang lain.')).toBeInTheDocument();
    expect(screen.getByText('Belum ada.')).toBeInTheDocument();
    expect(screen.getByText('Belum ada kerjaan di periode ini.')).toBeInTheDocument();
  });

  it('shows loading, error, denied and Support states', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const loading = renderState({ status: 'loading' });
    expect(screen.getByText('Memuat Laporan Saya…')).toBeInTheDocument();
    loading.unmount();
    const error = renderState({ status: 'error', message: 'Server tidak merespons.' }, { onRetry });
    expect(screen.getByRole('alert')).toHaveTextContent('Server tidak merespons.');
    await user.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    error.unmount();
    const denied = renderState({ status: 'denied' });
    expect(screen.getByText('Laporan tidak dapat dibuka')).toBeInTheDocument();
    denied.unmount();
    renderReport({ ...emptyReportFixture, roleSections: [] });
    expect(screen.getByText('Belum ada laporan untuk peran Support')).toBeInTheDocument();
  });
});
