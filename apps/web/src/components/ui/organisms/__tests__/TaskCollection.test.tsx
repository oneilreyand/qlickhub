import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Task } from '@qlick/contracts';
import { createDeliveryTraceFixture } from '../../../../test/deliveryTraceFixture';
import { createReleaseReadinessViewState } from '../../../../test/releaseReadinessFixture';
import { TaskCollection, EMPTY_TASKS_ILLUSTRATION_URL } from '../TaskCollection';

const mockTasks: Task[] = [
  {
    id: 'task-1',
    workspaceId: 'ws-1',
    folderId: 'f-1',
    title: 'Design Wireframes',
    description: 'Create Figma wireframes',
    status: 'todo',
    priority: 'high',
    position: 1,
    reporterId: 'user-1',
    createdAt: '2026-08-01T00:00:00Z',
    updatedAt: '2026-08-01T00:00:00Z',
  },
  {
    id: 'task-2',
    workspaceId: 'ws-1',
    folderId: 'f-1',
    title: 'Implement Authentication',
    description: 'Build JWT auth API',
    status: 'in_progress',
    priority: 'urgent',
    position: 2,
    reporterId: 'user-1',
    createdAt: '2026-08-01T00:00:00Z',
    updatedAt: '2026-08-01T00:00:00Z',
  },
];

describe('TaskCollection Organism', () => {
  it('renders no tasks illustration and message when task list is empty', () => {
    render(<TaskCollection tasks={[]} folders={[]} isLoading={false} onSelect={vi.fn()} />);

    const imgs = screen.getAllByAltText('Ilustrasi tidak ada Task di Task Hub');
    expect(imgs.length).toBeGreaterThanOrEqual(1);
    expect(imgs[0]).toHaveAttribute('src', EMPTY_TASKS_ILLUSTRATION_URL);
    expect(EMPTY_TASKS_ILLUSTRATION_URL).toBe(
      'https://res.cloudinary.com/dxgnzhn8l/image/upload/v1787027457/ChatGPT_Image_Aug_18_2026_11_30_28_AM.png',
    );
    expect(screen.getAllByText('Task tidak ditemukan').length).toBeGreaterThanOrEqual(1);
  });

  it('renders Tutup Semua button and toggles collapse / expand for all groups', () => {
    render(<TaskCollection tasks={mockTasks} folders={[]} isLoading={false} onSelect={vi.fn()} />);

    // Initial state: Both tasks visible, button says "Tutup Semua"
    expect(screen.getByText('grup status').parentElement).toHaveTextContent('2 grup status');
    const collapseButton = screen.getByRole('button', { name: /tutup semua/i });
    expect(collapseButton).toBeInTheDocument();

    expect(screen.getAllByText('Design Wireframes').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Implement Authentication').length).toBeGreaterThanOrEqual(1);

    // Click "Tutup Semua" -> button becomes "Buka Semua" and task items are hidden
    fireEvent.click(collapseButton);

    expect(screen.getByRole('button', { name: /buka semua/i })).toBeInTheDocument();
    expect(screen.queryByText('Design Wireframes')).not.toBeInTheDocument();
    expect(screen.queryByText('Implement Authentication')).not.toBeInTheDocument();

    // Click "Buka Semua" -> tasks become visible again and button returns to "Tutup Semua"
    fireEvent.click(screen.getByRole('button', { name: /buka semua/i }));

    expect(screen.getByRole('button', { name: /tutup semua/i })).toBeInTheDocument();
    expect(screen.getAllByText('Design Wireframes').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Implement Authentication').length).toBeGreaterThanOrEqual(1);
  });

  it('renders compact Jejak Delivery state in mobile cards and the desktop table', () => {
    const trace = createDeliveryTraceFixture({
      structural: {
        ...createDeliveryTraceFixture().structural,
        totalRequirements: 2,
        fullyCoveredRequirements: 1,
        coveragePercent: 50,
      },
      execution: {
        ...createDeliveryTraceFixture().execution,
        failedTestCases: 1,
        passedTestCases: 0,
        passRatePercent: 0,
      },
    });

    render(
      <TaskCollection
        tasks={mockTasks}
        folders={[]}
        isLoading={false}
        deliveryTraceStateByTaskId={{
          'task-1': { trace, isLoading: false, error: null, permissionDenied: false },
          'task-2': { trace: null, isLoading: false, error: null, permissionDenied: true },
        }}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getAllByText('Cakupan 1/2 Requirement')).toHaveLength(2);
    expect(screen.getAllByText('1 pengujian gagal')).toHaveLength(2);
    expect(screen.getAllByText('Jejak dibatasi')).toHaveLength(2);
    expect(screen.getByRole('columnheader', { name: 'Delivery & Rilis' })).toBeInTheDocument();
  });

  it('renders the shared backend Release Readiness signal in mobile and desktop rows', () => {
    render(
      <TaskCollection
        tasks={[mockTasks[0]]}
        folders={[]}
        isLoading={false}
        releaseReadinessStateByTaskId={{
          [mockTasks[0].id]: createReleaseReadinessViewState(),
        }}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getAllByText('Rilis terblokir · 1 gate perlu ditindaklanjuti')).toHaveLength(2);
    expect(screen.getByRole('columnheader', { name: 'Delivery & Rilis' })).toBeInTheDocument();
  });

  it('hides the release signal while a Feature is still in Plan or PRD (UXP-6, F9)', () => {
    render(
      <TaskCollection
        tasks={[{ ...mockTasks[0], featureStage: 'plan' }]}
        folders={[]}
        isLoading={false}
        releaseReadinessStateByTaskId={{
          [mockTasks[0].id]: createReleaseReadinessViewState(),
        }}
        onSelect={vi.fn()}
      />,
    );
    expect(screen.queryByText(/Rilis terblokir/)).not.toBeInTheDocument();
  });

  it('opens a task from the keyboard without hiding its collection', () => {
    const onSelect = vi.fn();
    render(
      <TaskCollection tasks={[mockTasks[0]]} folders={[]} isLoading={false} onSelect={onSelect} />,
    );

    fireEvent.keyDown(screen.getByLabelText('Lihat detail Task Design Wireframes'), {
      key: 'Enter',
    });

    expect(onSelect).toHaveBeenCalledWith(mockTasks[0]);
    expect(screen.getAllByText('Design Wireframes').length).toBeGreaterThanOrEqual(1);
  });

  it('switches Group By between Status, Folder, and Prioritas and expands nested subtasks', () => {
    const onSelect = vi.fn();
    const nestedChild: Task = {
      id: 'sub-nested-1',
      workspaceId: 'ws-1',
      parentTaskId: 'task-1',
      deliveryArea: 'frontend',
      title: 'Nested Child UI',
      status: 'in_progress',
      priority: 'medium',
      reporterId: 'user-1',
      createdAt: '2026-08-01T00:00:00Z',
      updatedAt: '2026-08-01T00:00:00Z',
    };
    const featureWithChildren: Task = {
      ...mockTasks[0],
      subtasks: [nestedChild],
      subtaskSummary: {
        total: 1,
        completed: 0,
        areas: {
          frontend: { total: 1, completed: 0 },
          backend: { total: 0, completed: 0 },
          mobile: { total: 0, completed: 0 },
          fullstack: { total: 0, completed: 0 },
          qa: { total: 0, completed: 0 },
        },
      },
    };

    render(
      <TaskCollection
        tasks={[featureWithChildren, mockTasks[1]]}
        folders={[
          {
            id: 'f-1',
            workspaceId: 'ws-1',
            name: 'Wave 5',
            parentFolderId: null,
            position: 0,
            createdBy: 'user-1',
            archivedAt: null,
            createdAt: '2026-08-01T00:00:00Z',
            updatedAt: '2026-08-01T00:00:00Z',
            children: [],
          },
        ]}
        isLoading={false}
        onSelect={onSelect}
      />,
    );

    // Switch Group By -> Prioritas
    fireEvent.click(screen.getByRole('button', { name: 'Prioritas' }));
    expect(screen.getAllByText(/Prioritas Tinggi/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Prioritas Mendesak/).length).toBeGreaterThanOrEqual(1);

    // Switch Group By -> Folder
    fireEvent.click(screen.getByRole('button', { name: 'Folder' }));
    expect(screen.getAllByText(/Wave 5 \(2\)/).length).toBeGreaterThanOrEqual(1);

    // Expand nested subtask row on desktop without opening parent
    expect(screen.queryByText('Nested Child UI')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Buka subtask Design Wireframes' }));
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByText('Nested Child UI')).toBeInTheDocument();

    // Clicking nested child opens the subtask directly
    fireEvent.click(screen.getByRole('button', { name: 'Buka subtask Nested Child UI' }));
    expect(onSelect).toHaveBeenCalledWith(nestedChild);
  });
});
