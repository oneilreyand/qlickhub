import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { LeaderWorkload, LeaderWorkloadMember } from '@qlick/contracts';
import { LeaderWorkloadView } from '../LeaderWorkloadView';

const uuid = (digit: number) =>
  `${String(digit).repeat(8)}-${String(digit).repeat(4)}-4${String(digit).repeat(3)}-8${String(digit).repeat(3)}-${String(digit).repeat(12)}`;
const [BAYU, SARI, RANI, PUTRI, FEATURE, WS, SUBTASK, BUG, SENT] = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(
  uuid,
);
const weeks = ['2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11'];
const cells = (percents: number[], first: Partial<LeaderWorkloadMember['weeks'][number]> = {}) =>
  percents.map((percent, index) => ({
    weekFrom: weeks[index],
    percent,
    onLeave: false,
    unmeasuredCount: 0,
    waitingForDeveloperCount: 0,
    ...(index === 0 ? first : {}),
  }));
const nothing = {
  fixes: { bugs: 0, returned: 0, worst: null, oldestWorkingDays: null },
  checks: { reviews: 0, retests: 0, shared: 0, oldestWorkingDays: null },
  repeatChecks: 0,
  queue: [],
  otherWorkspaceQueueCount: 0,
  subtasks: [],
  otherWorkspaceSubtaskCount: 0,
};
const payment = (percent: number) => ({
  workspaceId: WS,
  workspaceName: 'Payment',
  percent,
});
const item = {
  featureId: FEATURE,
  featureTitle: 'Refund otomatis',
  workspaceId: WS,
  workspaceName: 'Payment',
  severity: null,
  sharedBy: 1,
};

const bayu: LeaderWorkloadMember = {
  ...nothing,
  userId: BAYU,
  name: 'Bayu',
  area: 'backend',
  role: 'developer',
  workspaceCount: 2,
  status: {
    level: 'needs_help',
    message: 'Beban 111% dan bug Critical menunggu 3 hari kerja',
    reasons: ['over_capacity', 'bug_waiting'],
  },
  weeks: cells([111, 75, 53, 20], { unmeasuredCount: 1 }),
  workspaces: [payment(67), { workspaceId: null, workspaceName: null, percent: 44 }],
  fixes: {
    bugs: 2,
    returned: 1,
    worst: { severity: 'critical', count: 1 },
    oldestWorkingDays: 3,
  },
  queue: [
    {
      ...item,
      kind: 'bug',
      id: BUG,
      title: 'Saldo ganda',
      severity: 'critical',
      since: '2026-12-17',
      waitingWorkingDays: 3,
    },
  ],
  otherWorkspaceQueueCount: 2,
  subtasks: [
    {
      id: SUBTASK,
      title: 'API refund',
      featureId: FEATURE,
      featureTitle: 'Refund otomatis',
      workspaceId: WS,
      workspaceName: 'Payment',
      effort: 'l',
      startDate: '2026-12-14',
      dueDate: '2026-12-18',
      status: 'in_progress',
      isOverdue: true,
    },
  ],
  otherWorkspaceSubtaskCount: 1,
};
const sari: LeaderWorkloadMember = {
  ...nothing,
  userId: SARI,
  name: 'Sari',
  area: 'frontend',
  role: 'developer',
  workspaceCount: 1,
  status: { level: 'safe', message: 'Dalam batas aman', reasons: ['within_safe_limit'] },
  weeks: cells([44, 42, 20, 0]),
  workspaces: [payment(44)],
};
const rani: LeaderWorkloadMember = {
  ...nothing,
  userId: RANI,
  name: 'Rani',
  area: 'qa',
  role: 'qa',
  workspaceCount: 2,
  status: {
    level: 'needs_help',
    message: 'Review tertua menunggu 4 hari kerja',
    reasons: ['review_waiting'],
  },
  weeks: cells([33, 67, 33, 0], { waitingForDeveloperCount: 1 }),
  workspaces: [payment(33)],
  checks: { reviews: 4, retests: 2, shared: 1, oldestWorkingDays: 4 },
  repeatChecks: 5,
  queue: [
    {
      ...item,
      kind: 'review',
      id: SENT,
      title: 'Form refund',
      since: '2026-12-16',
      waitingWorkingDays: 4,
      sharedBy: 2,
    },
  ],
  otherWorkspaceQueueCount: 5,
};
const data: LeaderWorkload = {
  generatedAt: '2026-12-22T03:00:00.000Z',
  weeks: weeks.map((from) => ({ from, to: from })),
  thisWeek: {
    isUpcoming: false,
    workingDaysLeft: ['2026-12-22', '2026-12-23', '2026-12-24'],
    holidays: ['2026-12-25'],
  },
  groups: [
    { role: 'developer', memberCount: 2, percent: 78, safeLimit: 80 },
    { role: 'qa', memberCount: 1, percent: 33, safeLimit: 60 },
  ],
  areas: [],
  members: [bayu, rani, sari],
  unmeasuredSubtaskCount: 1,
};

type ViewProps = React.ComponentProps<typeof LeaderWorkloadView>;

/** The page keeps the open person in the address; here a state stands in for it. */
const View: React.FC<Partial<ViewProps>> = (props) => {
  const [openMemberId, setOpenMemberId] = useState<string | null>(null);
  return (
    <LeaderWorkloadView
      state={{ status: 'ready', data }}
      weekCount={4}
      onWeekCountChange={vi.fn()}
      openMemberId={openMemberId}
      onOpenMember={setOpenMemberId}
      onCloseMember={() => setOpenMemberId(null)}
      {...props}
    />
  );
};
const renderView = (props: Partial<ViewProps> = {}) =>
  render(<View {...props} />, { wrapper: MemoryRouter });
const withData = (over: Partial<LeaderWorkload>): Partial<ViewProps> => ({
  state: { status: 'ready', data: { ...data, ...over } },
});
const rowsOf = (group: string) =>
  within(screen.getByRole('region', { name: group }))
    .getAllByRole('row')
    .slice(1);

describe('LeaderWorkloadView (ROLE-WORKLOAD WL-2)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('AC-2.1: says what is left of the week and who needs help, with names', () => {
    renderView();
    expect(
      screen.getByText('Minggu ini tersisa 3 hari kerja (22–24 Des). 25 Des libur.'),
    ).toBeInTheDocument();
    const help = screen.getByRole('button', { name: 'Perlu dibantu: 2 orang' });
    expect(help).toHaveTextContent('Bayu dan Rani');
    expect(screen.getByRole('button', { name: 'Penuh: 0 orang' })).toHaveTextContent('Tidak ada');
    expect(screen.getByRole('button', { name: 'Aman: 1 orang' })).toHaveTextContent('Sari');
  });

  it('AC-2.1: Developers and QA have their own table, limit, and queue', () => {
    renderView();
    const developer = screen.getByRole('region', { name: 'Developer' });
    expect(developer).toHaveTextContent(
      '2 orang, beban tim 78%. Batas aman 80%, sisanya untuk bug dan perbaikan.',
    );
    const headers = (region: HTMLElement) =>
      within(region)
        .getAllByRole('columnheader')
        .map((th) => th.textContent);
    expect(headers(developer)).toEqual([
      'Anggota',
      'Status',
      'Minggu ini',
      'Perbaikan',
      '28 Des',
      '4 Jan',
      '11 Jan',
    ]);
    const [first, second] = rowsOf('Developer');
    expect(first).toHaveTextContent('Perlu dibantu');
    expect(first).toHaveTextContent('Beban 111% dan bug Critical menunggu 3 hari kerja');
    expect(first).toHaveTextContent('Payment 67%, Workspace lain 44%');
    expect(first).toHaveTextContent('1 belum diukur');
    expect(first).toHaveTextContent('2 bug (1 Critical), 1 dikembalikan QA');
    expect(second).toHaveTextContent('Dalam batas aman');
    expect(second).toHaveTextContent('kosong');
    expect(within(first).getByRole('meter', { name: 'Beban Bayu minggu ini' })).toHaveAttribute(
      'aria-valuetext',
      '111% dari kapasitas, batas aman 80%, melebihi kapasitas',
    );
    expect(within(first).getByText('Bayu, minggu 28 Des: 75%')).toBeInTheDocument();

    const qa = screen.getByRole('region', { name: 'QA' });
    expect(headers(qa).slice(3, 6)).toEqual([
      'Antrean review, retest',
      'Uji ulang',
      'Menunggu Dev',
    ]);
    const cellsOfRani = within(rowsOf('QA')[0]).getAllByRole('cell');
    expect(cellsOfRani[2]).toHaveTextContent('6tertua 4 hari kerja, 1 dibagi dengan QA lain');
    expect([cellsOfRani[3].textContent, cellsOfRani[4].textContent]).toEqual(['5', '1']);
  });

  it('a label button filters the tables and says how many are left; pressing it again resets', () => {
    renderView();
    const help = screen.getByRole('button', { name: /^Perlu dibantu/ });
    fireEvent.click(help);
    expect(help).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: 'Lihat kerjaan Sari' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Developer' })).toHaveTextContent('1 dari 2 orang');
    fireEvent.click(help);
    expect(screen.getByRole('button', { name: 'Lihat kerjaan Sari' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Penuh/ }));
    expect(screen.getByText('Tidak ada anggota yang cocok')).toBeInTheDocument();
  });

  it('filters by specialty and asks for another week count', () => {
    const onWeekCountChange = vi.fn();
    renderView({ onWeekCountChange });
    fireEvent.change(screen.getByRole('combobox', { name: 'Spesialisasi' }), {
      target: { value: 'qa' },
    });
    expect(screen.queryByRole('region', { name: 'Developer' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Perlu dibantu: 1 orang' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Jumlah minggu' }), {
      target: { value: '8' },
    });
    expect(onWeekCountChange).toHaveBeenCalledWith(8);
  });

  it('AC-2.2 / AUTH-011: a name opens the rows behind the counts; the rest is only counted', () => {
    const onOpenSubtask = vi.fn();
    const onOpenBug = vi.fn();
    renderView({ onOpenSubtask, onOpenBug });
    fireEvent.click(screen.getByRole('button', { name: 'Lihat kerjaan Bayu' }));
    const dialog = screen.getByRole('dialog');
    const fixes = within(dialog).getByRole('region', { name: 'Perbaikan (1)' });
    expect(fixes).toHaveTextContent('Bug Critical, 3 hari kerja');
    fireEvent.click(within(fixes).getByRole('button', { name: 'Saldo ganda' }));
    expect(onOpenBug).toHaveBeenCalledWith(BUG);
    const overdue = within(dialog).getByRole('region', { name: 'Subtask lewat tenggat (1)' });
    expect(overdue).toHaveTextContent('API refund');
    expect(within(dialog).queryByRole('region', { name: /^Subtask terjadwal/ })).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'API refund' }));
    expect(onOpenSubtask).toHaveBeenCalledWith(SUBTASK);
    expect(dialog).toHaveTextContent('3 kerjaan lain di workspace yang tidak ditampilkan di sini');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tutup' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Lihat kerjaan Rani' }));
    const queue = screen.getByRole('region', { name: 'Antrean review dan retest (1)' });
    expect(queue).toHaveTextContent('Menunggu review, 4 hari kerja, dibagi 2 QA');
  });

  it('time off, a PO with a Subtask, and someone with two roles stay visible', () => {
    const putri: LeaderWorkloadMember = {
      ...sari,
      userId: PUTRI,
      name: 'Putri',
      area: 'po',
      role: 'other',
      fixes: { bugs: 0, returned: 1, worst: null, oldestWorkingDays: 0 },
      checks: { reviews: 1, retests: 0, shared: 0, oldestWorkingDays: 1 },
    };
    const away: LeaderWorkloadMember = {
      ...sari,
      status: {
        level: 'on_leave',
        message: 'Cuti di semua hari kerja yang tersisa',
        reasons: ['on_leave'],
      },
      weeks: cells([0, 42, 20, 0], { onLeave: true }),
      workspaces: [],
    };
    renderView(
      withData({
        members: [putri, away],
        groups: [
          { role: 'developer', memberCount: 1, percent: 0, safeLimit: 80 },
          { role: 'other', memberCount: 1, percent: 44, safeLimit: 80 },
        ],
      }),
    );
    const [row] = rowsOf('PO, Owner, dan Admin yang memegang Subtask');
    expect(row).toHaveTextContent('dikembalikan QA, hari ini');
    expect(row).toHaveTextContent('ditambah 1 review dan retest sebagai QA');
    const [awayRow] = rowsOf('Developer');
    expect(awayRow).toHaveTextContent('Cuti di semua hari kerja yang tersisa');
    expect(within(awayRow).queryByRole('meter')).toBeNull();
    // Nobody on leave is counted as having room.
    expect(screen.getByRole('button', { name: 'Aman: 1 orang' })).toHaveTextContent('Putri');
  });

  it('uses one card per person where the table does not fit', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    renderView();
    expect(screen.queryByRole('table')).toBeNull();
    const cards = within(screen.getByRole('region', { name: 'QA' })).getAllByRole('listitem');
    expect(cards).toHaveLength(1);
    expect(cards[0]).toHaveTextContent(
      'Antrean review, retest6 · tertua 4 hari kerja, 1 dibagi dengan QA lain',
    );
    expect(cards[0]).toHaveTextContent('Uji ulang5');
    expect(within(cards[0]).getByText('Rani, minggu 28 Des: 67%')).toBeInTheDocument();
  });

  it('on a weekend it announces the coming week', () => {
    renderView(
      withData({
        thisWeek: {
          isUpcoming: true,
          workingDaysLeft: ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'],
          holidays: ['2027-01-01'],
        },
      }),
    );
    expect(
      screen.getByText('Minggu kerja berikutnya 4 hari kerja (28–31 Des). 1 Jan libur.'),
    ).toBeInTheDocument();
  });

  it('shows denied, error with retry, loading, and empty states', () => {
    const onRetry = vi.fn();
    const { rerender } = renderView({ state: { status: 'denied' } });
    expect(screen.getByText('Leader Hub khusus Owner dan Admin')).toBeInTheDocument();
    rerender(<View state={{ status: 'error', message: 'Server sibuk' }} onRetry={onRetry} />);
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(onRetry).toHaveBeenCalled();
    rerender(<View state={{ status: 'loading' }} />);
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    rerender(<View {...withData({ members: [], groups: [] })} />);
    expect(screen.getByText('Belum ada anggota untuk ditampilkan')).toBeInTheDocument();
  });
});
