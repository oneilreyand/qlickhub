import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { FolderTreeNode, Task, TaskScheduleHealthStatus } from '@qlick/contracts';
import { ScheduleFeatureCard } from '../ScheduleFeatureCard';
import { TaskHubSchedule } from '../TaskHubSchedule';

// Factory (TASKHUB-SCHEDULE-CARDS): Feature akar dengan field kontrak yang dipakai kartu.
const makeFeature = (overrides: Partial<Task> = {}): Task => ({
  id: '00000000-0000-4000-8000-000000000101',
  workspaceId: '00000000-0000-4000-8000-000000000010',
  folderId: '00000000-0000-4000-8000-000000000011',
  parentTaskId: null,
  featureStage: 'task',
  featureStageSource: 'spec',
  deliveryArea: null,
  title: '[Wave 3] Tugas Saya dan Open Claim Queue',
  description: null,
  status: 'in_progress',
  priority: 'high',
  assigneeId: '00000000-0000-4000-8000-000000000201',
  reporterId: '00000000-0000-4000-8000-000000000012',
  position: 0,
  startDate: '2027-01-15',
  dueDate: '2027-01-28',
  scheduleHealth: {
    status: 'on_track',
    label: 'Tersisa 41 hari',
    daysRemaining: 41,
    daysOverdue: 0,
    isOverdue: false,
    isCompleted: false,
    reason: 'Sesuai jadwal (tenggat 2027-01-28)',
  },
  completedAt: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  subtaskSummary: {
    total: 5,
    completed: 2,
    areas: {
      frontend: { total: 2, completed: 0 },
      backend: { total: 2, completed: 2 },
      mobile: { total: 0, completed: 0 },
      fullstack: { total: 0, completed: 0 },
      qa: { total: 1, completed: 0 },
    },
  },
  ...overrides,
});

const folders: FolderTreeNode[] = [
  {
    id: '00000000-0000-4000-8000-000000000011',
    workspaceId: '00000000-0000-4000-8000-000000000010',
    parentFolderId: null,
    name: 'desember',
    position: 0,
    archivedAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    children: [],
  } as unknown as FolderTreeNode,
];
const members = { '00000000-0000-4000-8000-000000000201': { name: 'Maya Putri', role: 'po' } };

const health = (status: TaskScheduleHealthStatus, label: string): Task['scheduleHealth'] => ({
  status,
  label,
  daysRemaining: null,
  daysOverdue: status === 'delayed' ? 3 : 0,
  isOverdue: status === 'delayed',
  isCompleted: status === 'completed',
});

describe('ScheduleFeatureCard (TASKHUB-SCHEDULE-CARDS)', () => {
  it('shows stage, folder, priority, backend schedule label, area progress, PIC and status in one button', () => {
    const onSelect = vi.fn();
    const feature = makeFeature();
    render(
      <ScheduleFeatureCard
        task={feature}
        folders={folders}
        membersByUserId={members}
        onSelect={onSelect}
      />,
    );

    const card = screen.getByRole('button', { name: `Buka Feature ${feature.title}` });
    expect(within(card).getByText('Task')).toBeInTheDocument();
    expect(within(card).getByText('desember')).toBeInTheDocument();
    expect(within(card).getByText('Tinggi')).toBeInTheDocument();
    expect(within(card).getByText('Tersisa 41 hari')).toBeInTheDocument();
    expect(within(card).getByText('2/5 subtask selesai')).toBeInTheDocument();
    expect(within(card).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40');
    expect(within(card).getByText('BE 2/2')).toBeInTheDocument();
    expect(within(card).getByText('FE 0/2')).toBeInTheDocument();
    expect(within(card).getByText('QA 0/1')).toBeInTheDocument();
    expect(within(card).queryByText(/MO/)).not.toBeInTheDocument();
    expect(within(card).getByText('Maya Putri')).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(1);

    fireEvent.click(card);
    expect(onSelect).toHaveBeenCalledWith(feature);
  });

  it('handles a Feature without dates, subtasks, folder or PIC', () => {
    render(
      <ScheduleFeatureCard
        task={makeFeature({
          folderId: null,
          assigneeId: null,
          startDate: null,
          dueDate: null,
          featureStage: 'plan',
          subtaskSummary: undefined,
          scheduleHealth: health('unscheduled', 'Tanpa Tenggat'),
        })}
        folders={folders}
        membersByUserId={members}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getByText('Belum ada tanggal')).toBeInTheDocument();
    expect(screen.getByText('Tanpa Tenggat')).toBeInTheDocument();
    expect(screen.getByText('Tanpa folder')).toBeInTheDocument();
    expect(screen.getByText('Belum ada PIC')).toBeInTheDocument();
    expect(screen.getByText('0/0 subtask selesai')).toBeInTheDocument();
  });

  it.each([
    ['delayed', 'Terlambat 3 hari', 'bg-rose-500'],
    ['at_risk', 'Jatuh Tempo Besok', 'bg-amber-500'],
    ['completed', 'Selesai', 'bg-emerald-500'],
  ] as const)('colours the bar for %s and shows the backend label', (status, label, barClass) => {
    render(
      <ScheduleFeatureCard
        task={makeFeature({ scheduleHealth: health(status, label) })}
        folders={folders}
        membersByUserId={members}
        onSelect={vi.fn()}
      />,
    );
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.getByRole('progressbar').firstElementChild).toHaveClass(barClass);
  });
});

describe('TaskHubSchedule cards sorting (TASKHUB-SCHEDULE-CARDS)', () => {
  const late = makeFeature({
    id: '00000000-0000-4000-8000-000000000102',
    title: 'B Terlambat',
    startDate: '2026-12-01',
    dueDate: '2026-12-15',
    scheduleHealth: health('delayed', 'Terlambat 3 hari'),
  });
  const soon = makeFeature({
    id: '00000000-0000-4000-8000-000000000103',
    title: 'C Segera',
    startDate: '2026-11-01',
    dueDate: '2026-12-19',
    scheduleHealth: health('at_risk', 'Jatuh Tempo Besok'),
  });
  const later = makeFeature({ id: '00000000-0000-4000-8000-000000000104', title: 'A Nanti' });

  const order = () =>
    screen
      .getAllByRole('button', { name: /^Buka Feature/ })
      .map((button) => button.getAttribute('aria-label'));

  it('sorts by due date, risk and start date, and reports the choice to the Task Hub URL', () => {
    const onSortChange = vi.fn();
    const { rerender } = render(
      <TaskHubSchedule
        tasks={[later, soon, late]}
        isLoading={false}
        onSelect={vi.fn()}
        scheduleMode="cards"
        scheduleSort="due"
        onScheduleSortChange={onSortChange}
      />,
    );
    expect(order()).toEqual([
      'Buka Feature B Terlambat',
      'Buka Feature C Segera',
      'Buka Feature A Nanti',
    ]);

    fireEvent.change(screen.getByLabelText('Urutkan'), { target: { value: 'start' } });
    expect(onSortChange).toHaveBeenCalledWith('start');

    rerender(
      <TaskHubSchedule
        tasks={[later, soon, late]}
        isLoading={false}
        onSelect={vi.fn()}
        scheduleMode="cards"
        scheduleSort="start"
        onScheduleSortChange={onSortChange}
      />,
    );
    expect(order()).toEqual([
      'Buka Feature C Segera',
      'Buka Feature B Terlambat',
      'Buka Feature A Nanti',
    ]);

    rerender(
      <TaskHubSchedule
        tasks={[later, late, soon]}
        isLoading={false}
        onSelect={vi.fn()}
        scheduleMode="cards"
        scheduleSort="risk"
        onScheduleSortChange={onSortChange}
      />,
    );
    expect(order()).toEqual([
      'Buka Feature B Terlambat',
      'Buka Feature C Segera',
      'Buka Feature A Nanti',
    ]);
  });
});
