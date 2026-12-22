import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { LeaderWorkload } from '@qlick/contracts';
import { LeaderWorkloadView } from '../LeaderWorkloadView';
import { workloadLevel } from '../labels';

const RINA = '11111111-1111-4111-a111-111111111111';
const BAYU = '22222222-2222-4222-a222-222222222222';
const SUBTASK = '33333333-3333-4333-a333-333333333333';
const FEATURE = '44444444-4444-4444-a444-444444444444';
const WS = '55555555-5555-4555-a555-555555555555';

const weeks = ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'];
const cells = (percents: number[], onLeave: number[] = [], unmeasured: number[] = []) =>
  percents.map((percent, index) => ({
    weekFrom: weeks[index],
    percent,
    onLeave: onLeave.includes(index),
    unmeasuredCount: unmeasured[index] ?? 0,
    waitingForDeveloperCount: 0,
  }));

const data: LeaderWorkload = {
  generatedAt: '2026-12-01T00:00:00.000Z',
  weeks: weeks.map((from) => ({ from, to: from })),
  areas: [
    { key: 'backend', label: 'Backend', percent: 118, memberCount: 1 },
    { key: 'qa', label: 'QA', percent: 30, memberCount: 1 },
  ],
  members: [
    {
      userId: RINA,
      name: 'Rina Wijaya',
      area: 'backend',
      workspaceCount: 2,
      weeks: cells([118, 96, 70, 0]),
      subtasks: [
        {
          id: SUBTASK,
          title: 'API refund',
          featureId: FEATURE,
          featureTitle: 'Refund otomatis',
          workspaceId: WS,
          workspaceName: 'Payment',
          effort: 'l',
          startDate: '2026-11-30',
          dueDate: '2026-12-04',
          status: 'in_progress',
          isOverdue: false,
        },
      ],
      otherWorkspaceSubtaskCount: 2,
    },
    {
      userId: BAYU,
      name: 'Bayu Pratama',
      area: 'qa',
      workspaceCount: 1,
      weeks: cells([30, 0, 55, 40], [1], [2]),
      subtasks: [],
      otherWorkspaceSubtaskCount: 0,
    },
  ],
  unmeasuredSubtaskCount: 5,
};

const renderView = (props: Partial<React.ComponentProps<typeof LeaderWorkloadView>> = {}) =>
  render(
    <LeaderWorkloadView
      state={{ status: 'ready', data }}
      weekCount={4}
      onWeekCountChange={vi.fn()}
      {...props}
    />,
    { wrapper: MemoryRouter },
  );

describe('LeaderWorkloadView (LEADER-PIPELINE-HUB P8)', () => {
  it('AC-8.2: levels follow < 40 / 40–100 / > 100', () => {
    expect([0, 39, 40, 100, 101].map(workloadLevel)).toEqual([
      'light',
      'light',
      'balanced',
      'balanced',
      'over',
    ]);
  });

  it('AC-8.1: area cards, members × weeks, time off and the unmeasured count', () => {
    renderView();
    expect(screen.getByRole('meter', { name: 'Beban Backend minggu ini' })).toHaveAttribute(
      'aria-valuenow',
      '118',
    );
    expect(screen.getByText('melebihi kapasitas')).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
      'Anggota',
      '30 Nov',
      '7 Des',
      '14 Des',
      '21 Des',
      'Aksi',
    ]);
    expect(
      screen.getByLabelText('Rina Wijaya, minggu 30 Nov: 118% (Melebihi)'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Rina Wijaya, minggu 7 Des: 96% (Seimbang)')).toBeInTheDocument();
    expect(
      screen.getByLabelText('Bayu Pratama, minggu 30 Nov: 30% (Ringan), 2 subtask belum diukur'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Bayu Pratama, minggu 7 Des: cuti')).toHaveTextContent('Cuti');
    expect(screen.getByText('Backend · 2 workspace')).toBeInTheDocument();
    expect(screen.getByText('5 subtask belum punya effort')).toBeInTheDocument();
    const legend = screen.getByRole('list', { name: 'Legenda beban' });
    expect(legend).toHaveTextContent('Ringan < 40%');
    expect(legend).toHaveTextContent('Seimbang 40–100%');
    expect(legend).toHaveTextContent('Melebihi > 100%');
  });

  it('ROLE-WORKLOAD: names what the percent leaves out and marks overdue work', () => {
    const [rina, bayu] = data.members;
    renderView({
      state: {
        status: 'ready',
        data: {
          ...data,
          members: [
            {
              ...rina,
              subtasks: [
                rina.subtasks[0],
                { ...rina.subtasks[0], id: FEATURE, title: 'API lama', isOverdue: true },
              ],
            },
            {
              ...bayu,
              weeks: bayu.weeks.map((week, index) => ({
                ...week,
                waitingForDeveloperCount: index === 0 ? 1 : 0,
              })),
            },
          ],
        },
      },
    });
    expect(
      screen.getByLabelText(
        'Bayu Pratama, minggu 30 Nov: 30% (Ringan), 2 subtask belum diukur, 1 subtask menunggu Developer',
      ),
    ).toHaveTextContent('30%*');
    expect(screen.getByText('1 subtask QA menunggu Developer')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lihat kerjaan Rina Wijaya' }));
    const overdue = within(screen.getByRole('dialog')).getAllByText('Lewat tenggat');
    expect(overdue).toHaveLength(1);
    expect(overdue[0].closest('li')).toHaveTextContent('API lama');
  });

  it('filters by specialty and asks for another week count', () => {
    const onWeekCountChange = vi.fn();
    renderView({ onWeekCountChange });
    fireEvent.change(screen.getByRole('combobox', { name: 'Spesialisasi' }), {
      target: { value: 'qa' },
    });
    expect(screen.queryByText('Rina Wijaya')).toBeNull();
    expect(screen.getByText('Bayu Pratama')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Jumlah minggu' }), {
      target: { value: '8' },
    });
    expect(onWeekCountChange).toHaveBeenCalledWith(8);
  });

  it('"Lihat kerjaan" lists the Subtasks and counts work from Workspaces not led', () => {
    const onOpenSubtask = vi.fn();
    renderView({ onOpenSubtask });
    fireEvent.click(screen.getByRole('button', { name: 'Lihat kerjaan Rina Wijaya' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Refund otomatis · Payment')).toBeInTheDocument();
    expect(
      within(dialog).getByText(/2 kerjaan lain di workspace yang tidak kamu pimpin/),
    ).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'API refund' }));
    expect(onOpenSubtask).toHaveBeenCalledWith(SUBTASK);
  });

  it('shows denied, error with retry, and loading states', () => {
    const { rerender } = renderView({ state: { status: 'denied' } });
    expect(screen.getByText('Leader Hub khusus Owner dan Admin')).toBeInTheDocument();
    const onRetry = vi.fn();
    rerender(
      <LeaderWorkloadView
        state={{ status: 'error', message: 'Server sibuk' }}
        weekCount={4}
        onWeekCountChange={vi.fn()}
        onRetry={onRetry}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(onRetry).toHaveBeenCalled();
    rerender(
      <LeaderWorkloadView
        state={{ status: 'loading' }}
        weekCount={4}
        onWeekCountChange={vi.fn()}
      />,
    );
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('shows an empty state when nobody matches', () => {
    renderView({ state: { status: 'ready', data: { ...data, members: [], areas: [] } } });
    expect(screen.getByText('Belum ada anggota untuk ditampilkan')).toBeInTheDocument();
  });
});
