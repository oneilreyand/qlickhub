import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Task } from '@qlick/contracts';
import { createReleaseReadinessViewState } from '../../../../../test/releaseReadinessFixture';
import { TaskHubKanbanBoard } from '../TaskHubKanbanBoard';
import { TaskHubSchedule } from '../TaskHubSchedule';
import { taskService } from '../../../../../lib/api/taskService';

vi.mock('../../../../../lib/api/taskService', () => ({
  taskService: { listSubtasks: vi.fn() },
}));

const feature: Task = {
  id: '00000000-0000-4000-8000-000000000001',
  workspaceId: '00000000-0000-4000-8000-000000000010',
  folderId: '00000000-0000-4000-8000-000000000011',
  parentTaskId: null,
  deliveryArea: null,
  title: 'Sistem Manajemen Tugas',
  description: 'Feature utama',
  status: 'todo',
  priority: 'high',
  assigneeId: null,
  reporterId: '00000000-0000-4000-8000-000000000012',
  position: 0,
  startDate: '2026-09-30',
  dueDate: '2026-10-05',
  completedAt: null,
  createdAt: '2026-09-30T00:00:00.000Z',
  updatedAt: '2026-09-30T00:00:00.000Z',
  subtaskSummary: {
    total: 4,
    completed: 1,
    areas: {
      frontend: { total: 1, completed: 1 },
      backend: { total: 2, completed: 0 },
      mobile: { total: 0, completed: 0 },
      fullstack: { total: 0, completed: 0 },
      qa: { total: 1, completed: 0 },
    },
  },
};

const subtask = (id: string, title: string, status: Task['status']): Task => ({
  ...feature,
  id,
  title,
  parentTaskId: feature.id,
  deliveryArea: 'frontend',
  status,
  subtaskSummary: undefined,
});

const listSubtasksMock = vi.mocked(taskService.listSubtasks);

describe('Task Hub visual views', () => {
  beforeEach(() => {
    listSubtasksMock.mockReset();
  });

  it('loads only the selected Feature subtasks and groups canonical status cards', async () => {
    const todoSubtask = subtask('00000000-0000-4000-8000-000000000021', 'Bangun endpoint', 'todo');
    const reviewSubtask = subtask(
      '00000000-0000-4000-8000-000000000022',
      'Uji regresi',
      'in_review',
    );
    listSubtasksMock.mockResolvedValue({
      tasks: [todoSubtask, reviewSubtask],
      total: 2,
      page: 1,
      limit: 24,
    });
    const onSelect = vi.fn();

    render(
      <TaskHubKanbanBoard
        workspaceId={feature.workspaceId}
        features={[feature]}
        selectedFeatureId={feature.id}
        isLoadingFeatures={false}
        onSelectFeature={vi.fn()}
        onSelect={onSelect}
      />,
    );

    expect(await screen.findByText('Bangun endpoint')).toBeInTheDocument();
    expect(screen.getByText('Uji regresi')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Sistem Manajemen Tugas/i }),
    ).not.toBeInTheDocument();
    expect(listSubtasksMock).toHaveBeenCalledWith(feature.workspaceId, feature.id, 1, 24);

    fireEvent.click(screen.getByRole('button', { name: /Bangun endpoint/i }));
    expect(onSelect).toHaveBeenCalledWith(todoSubtask);
  });

  it('keeps Feature selection as an explicit URL-owned scope', () => {
    const onSelectFeature = vi.fn();
    render(
      <TaskHubKanbanBoard
        workspaceId={feature.workspaceId}
        features={[feature]}
        selectedFeatureId={null}
        isLoadingFeatures={false}
        onSelectFeature={onSelectFeature}
        onSelect={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText('Pilih Feature untuk Kanban'), {
      target: { value: feature.id },
    });
    expect(onSelectFeature).toHaveBeenCalledWith(feature.id);
    expect(screen.getByText('Pilih Feature terlebih dahulu')).toBeInTheDocument();
  });

  it('paginates subtasks without changing their status', async () => {
    listSubtasksMock
      .mockResolvedValueOnce({
        tasks: [subtask('00000000-0000-4000-8000-000000000031', 'Subtask halaman satu', 'todo')],
        total: 25,
        page: 1,
        limit: 24,
      })
      .mockResolvedValueOnce({
        tasks: [subtask('00000000-0000-4000-8000-000000000032', 'Subtask halaman dua', 'done')],
        total: 25,
        page: 2,
        limit: 24,
      });

    render(
      <TaskHubKanbanBoard
        workspaceId={feature.workspaceId}
        features={[feature]}
        selectedFeatureId={feature.id}
        isLoadingFeatures={false}
        onSelectFeature={vi.fn()}
        onSelect={vi.fn()}
      />,
    );

    expect(await screen.findByText('Subtask halaman satu')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Berikutnya' }));
    expect(await screen.findByText('Subtask halaman dua')).toBeInTheDocument();
    expect(listSubtasksMock).toHaveBeenLastCalledWith(feature.workspaceId, feature.id, 2, 24);
  });

  it('renders loading and empty states for the selected Feature scope', async () => {
    let resolveRequest!: (value: {
      tasks: Task[];
      total: number;
      page: number;
      limit: number;
    }) => void;
    listSubtasksMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        }),
    );

    render(
      <TaskHubKanbanBoard
        workspaceId={feature.workspaceId}
        features={[feature]}
        selectedFeatureId={feature.id}
        isLoadingFeatures={false}
        onSelectFeature={vi.fn()}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('Memuat subtask Kanban')).toBeInTheDocument();
    resolveRequest({ tasks: [], total: 0, page: 1, limit: 24 });
    expect(await screen.findByText('Belum ada subtask')).toBeInTheDocument();
  });

  it('renders a retryable error without presenting fallback data', async () => {
    listSubtasksMock.mockRejectedValue(new Error('Network unavailable'));

    render(
      <TaskHubKanbanBoard
        workspaceId={feature.workspaceId}
        features={[feature]}
        selectedFeatureId={feature.id}
        isLoadingFeatures={false}
        onSelectFeature={vi.fn()}
        onSelect={vi.fn()}
      />,
    );

    expect(await screen.findByText('Kanban tidak dapat dimuat')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Coba lagi' })).toBeInTheDocument();
  });

  it('renders an access-restricted state from the existing API authorization result', async () => {
    const forbidden = Object.assign(new Error('Forbidden'), { status: 403 });
    listSubtasksMock.mockRejectedValue(forbidden);

    render(
      <TaskHubKanbanBoard
        workspaceId={feature.workspaceId}
        features={[feature]}
        selectedFeatureId={feature.id}
        isLoadingFeatures={false}
        onSelectFeature={vi.fn()}
        onSelect={vi.fn()}
      />,
    );

    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Subtask Feature tidak dapat dibuka' }),
      ).toBeInTheDocument(),
    );
  });

  it('uses a light surface with an explicit dark counterpart', () => {
    render(<TaskHubSchedule tasks={[feature]} isLoading={false} onSelect={vi.fn()} />);

    expect(screen.getByRole('region', { name: 'Jadwal Feature' })).toHaveClass(
      'bg-white',
      'dark:bg-[#1C1A19]',
    );
    expect(screen.getByRole('tab', { name: 'Timeline Gantt' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Ringkasan Kartu' }));
    // TASKHUB-SCHEDULE-CARDS: satu tombol per kartu; tidak ada lagi blok "Lihat konteks Feature".
    expect(
      screen.getByRole('button', { name: 'Buka Feature Sistem Manajemen Tugas' }),
    ).toBeVisible();
    expect(screen.queryByText('Lihat konteks Feature')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Urutkan')).toHaveValue('due');
  });

  it('renders Feature Kanban cards in defaultBoardMode="features" and switches to subtask scope', () => {
    const onSelectFeature = vi.fn();
    const onSelect = vi.fn();
    render(
      <TaskHubKanbanBoard
        workspaceId={feature.workspaceId}
        features={[feature]}
        selectedFeatureId={null}
        isLoadingFeatures={false}
        defaultBoardMode="features"
        onSelectFeature={onSelectFeature}
        onSelect={onSelect}
      />,
    );

    expect(screen.getByRole('tab', { name: 'Semua Feature (1)' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: /Sistem Manajemen Tugas/i }));
    expect(onSelect).toHaveBeenCalledWith(feature);

    fireEvent.click(screen.getByRole('button', { name: /Lihat Kanban Subtask/i }));
    expect(onSelectFeature).toHaveBeenCalledWith(feature.id);
  });

  it('renders ClickUp Feature card details, inline subtask preview, group by, hide empty columns, and quick-add', () => {
    const childSubtask = subtask(
      '00000000-0000-4000-8000-000000000041',
      'Panel Release Gate',
      'in_progress',
    );
    const enrichedFeature: Task = {
      ...feature,
      featureStage: 'applied',
      subtasks: [childSubtask],
    };
    const onSelect = vi.fn();
    const onQuickCreateFeature = vi.fn();

    render(
      <TaskHubKanbanBoard
        workspaceId={feature.workspaceId}
        features={[enrichedFeature]}
        folders={[
          {
            id: feature.folderId!,
            workspaceId: feature.workspaceId,
            name: 'desember',
            parentFolderId: null,
            position: 0,
            createdBy: feature.reporterId,
            archivedAt: null,
            createdAt: '2026-09-30T00:00:00.000Z',
            updatedAt: '2026-09-30T00:00:00.000Z',
            children: [],
          },
        ]}
        membersByUserId={{
          [feature.reporterId]: { name: 'Stigma Oneil', role: 'po' },
        }}
        releaseReadinessStateByTaskId={{
          [feature.id]: createReleaseReadinessViewState(),
        }}
        selectedFeatureId={null}
        isLoadingFeatures={false}
        defaultBoardMode="features"
        canCreateFeature
        onQuickCreateFeature={onQuickCreateFeature}
        onSelectFeature={vi.fn()}
        onSelect={onSelect}
      />,
    );

    expect(screen.getByText('desember')).toBeInTheDocument();
    expect(screen.getByText('Diterapkan')).toBeInTheDocument();
    expect(screen.getByText('Rilis terblokir · 1 gate perlu ditindaklanjuti')).toBeInTheDocument();
    expect(screen.getByText('BE 0/2')).toBeInTheDocument();
    expect(screen.getByText('FE 1/1')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByText('1/4 (25%)')).toBeInTheDocument();
    expect(screen.getByTitle('Pelapor: Stigma Oneil')).toBeInTheDocument();

    // Expand inline subtask preview inside card without leaving board
    expect(screen.queryByText('Panel Release Gate')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lihat 1 subtask' }));
    expect(screen.getByText('Panel Release Gate')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Panel Release Gate/i }));
    expect(onSelect).toHaveBeenCalledWith(childSubtask);

    // Hide empty columns removes columns with 0 features
    expect(screen.getByRole('heading', { name: 'Selesai' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tutup Kolom Kosong' }));
    expect(screen.queryByRole('heading', { name: 'Selesai' })).not.toBeInTheDocument();

    // Group by Tahap PO switches columns cleanly
    fireEvent.change(
      screen.getByRole('combobox', { name: 'Kelompokkan kartu Kanban berdasarkan' }),
      { target: { value: 'stage' } },
    );
    expect(screen.getByRole('heading', { name: 'Diterapkan' })).toBeInTheDocument();

    // Planner quick-add in column
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Feature di kolom Diterapkan' }));
    expect(onQuickCreateFeature).toHaveBeenCalledWith('');
  });

  it('supports Area grouping and displays PIC avatar and dates in Subtask Feature mode', async () => {
    const beSub = {
      ...subtask('00000000-0000-4000-8000-000000000051', 'API Readiness Snapshot', 'done'),
      deliveryArea: 'backend' as const,
      assigneeId: '00000000-0000-4000-8000-000000000099',
    };
    listSubtasksMock.mockResolvedValue({
      tasks: [beSub],
      total: 1,
      page: 1,
      limit: 24,
    });

    render(
      <TaskHubKanbanBoard
        workspaceId={feature.workspaceId}
        features={[feature]}
        membersByUserId={{
          '00000000-0000-4000-8000-000000000099': { name: 'Mandor Reyand', role: 'dev' },
        }}
        selectedFeatureId={feature.id}
        isLoadingFeatures={false}
        onSelectFeature={vi.fn()}
        onSelect={vi.fn()}
      />,
    );

    expect(await screen.findByText('API Readiness Snapshot')).toBeInTheDocument();
    expect(screen.getByText('BE')).toHaveClass('bg-amber-100');
    expect(screen.getByTitle('PIC: Mandor Reyand')).toBeInTheDocument();

    fireEvent.change(
      screen.getByRole('combobox', { name: 'Kelompokkan subtask Kanban berdasarkan' }),
      { target: { value: 'area' } },
    );
    expect(screen.getByRole('heading', { name: 'Backend (BE)' })).toBeInTheDocument();
  });
});
