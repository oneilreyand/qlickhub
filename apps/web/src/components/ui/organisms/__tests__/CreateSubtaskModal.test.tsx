import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, test, expect, vi } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { CreateSubtaskModal } from '../CreateSubtaskModal';
import taskReducer from '../../../../store/taskSlice';
import workspaceReducer from '../../../../store/workspaceSlice';
import uiReducer from '../../../../store/uiSlice';
import { TASK_DESCRIPTION_MAX_LENGTH, TaskSchema, type Task } from '@qlick/contracts';

const createSubtaskMock = vi.fn();
const listRequirementsMock = vi.fn();
const listTaskRequirementLinksMock = vi.fn();
const previewAssignmentConflictMock = vi.fn();

vi.mock('../../../../lib/api/capacityService', () => ({
  capacityService: {
    previewAssignmentConflict: (...args: any[]) => previewAssignmentConflictMock(...args),
  },
}));

vi.mock('../../../../lib/api/taskService', () => ({
  taskService: {
    createSubtask: (...args: any[]) => createSubtaskMock(...args),
  },
}));

vi.mock('../../../../lib/api/myWorkReportService', () => ({
  myWorkReportService: {
    getEffortBaseline: vi.fn().mockResolvedValue({
      workspaceId: '21111111-2222-4333-8444-555555555555',
      windowDays: 90,
      minSamples: 5,
      efforts: {
        xs: { medianWorkingDays: null, sampleCount: 0 },
        s: { medianWorkingDays: null, sampleCount: 2 },
        m: { medianWorkingDays: 3, sampleCount: 12 },
        l: { medianWorkingDays: null, sampleCount: 0 },
        xl: { medianWorkingDays: null, sampleCount: 0 },
      },
    }),
  },
}));

vi.mock('../../../../lib/api/requirementService', () => ({
  requirementService: {
    listRequirements: (...args: any[]) => listRequirementsMock(...args),
    listTaskRequirementLinks: (...args: any[]) => listTaskRequirementLinksMock(...args),
  },
}));

/** Contract-validated frontend factory; never a Production record. */
const mockParentTask: Task = TaskSchema.parse({
  id: '12345678-aaaa-4bbb-8ccc-ddddeeeeffff',
  workspaceId: '21111111-2222-4333-8444-555555555555',
  folderId: null,
  parentTaskId: null,
  deliveryArea: null,
  title: 'Parent Task for Planning Subtask',
  description: null,
  status: 'todo',
  priority: 'high',
  assigneeId: null,
  reporterId: '31111111-2222-4333-8444-555555555555',
  assignmentMode: 'assigned',
  startDate: null,
  dueDate: null,
  completedAt: null,
  createdAt: '2026-08-14T00:00:00.000Z',
  updatedAt: '2026-08-14T00:00:00.000Z',
});

describe('CreateSubtaskModal UI Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listRequirementsMock.mockResolvedValue([
      {
        id: '11111111-2222-4333-8444-555555555555',
        workspaceId: mockParentTask.workspaceId,
        code: 'REQ-101',
        title: 'OAuth login requirement',
        description: null,
        url: null,
        status: 'active',
        createdBy: '31111111-2222-4333-8444-555555555555',
        createdAt: '2026-09-11T00:00:00.000Z',
        updatedAt: '2026-09-11T00:00:00.000Z',
      },
    ]);
    listTaskRequirementLinksMock.mockResolvedValue([
      {
        id: '61111111-2222-4333-8444-555555555555',
        workspaceId: mockParentTask.workspaceId,
        taskId: mockParentTask.id,
        requirementId: '11111111-2222-4333-8444-555555555555',
        linkedBy: '31111111-2222-4333-8444-555555555555',
        createdAt: '2026-09-11T00:00:00.000Z',
      },
    ]);
    createSubtaskMock.mockResolvedValue(
      TaskSchema.parse({
        ...mockParentTask,
        id: '71111111-2222-4333-8444-555555555555',
        parentTaskId: mockParentTask.id,
        deliveryArea: 'frontend',
        assigneeId: '41111111-2222-4333-8444-555555555555',
      }),
    );
  });

  test('Renders plan subtask modal fields when open', async () => {
    const store = configureStore({
      reducer: {
        task: taskReducer,
        workspace: workspaceReducer,
        ui: uiReducer,
      },
      preloadedState: {
        workspace: {
          workspaces: [
            {
              id: mockParentTask.workspaceId,
              name: 'Test Workspace',
              slug: 'test-workspace',
              ownerId: '31111111-2222-4333-8444-555555555555',
              role: 'owner' as const,
              createdAt: '2026-08-14T00:00:00.000Z',
              updatedAt: '2026-08-14T00:00:00.000Z',
            },
          ],
          activeWorkspaceId: mockParentTask.workspaceId,
          members: [],
          isLoading: false,
          isMembersLoading: false,
          isInitialized: true,
          error: null,
        },
      },
    });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <CreateSubtaskModal
            parentTask={mockParentTask}
            isOpen={true}
            onClose={vi.fn()}
            onCreated={vi.fn()}
          />
        </MemoryRouter>
      </Provider>,
    );

    expect(
      screen.getByText(/Rencanakan Subtask — Parent Task for Planning Subtask/),
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Implementasi kontrak API/)).toBeInTheDocument();
    expect(screen.getByText(/Area Delivery/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Frontend/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Backend/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Mobile/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Fullstack/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /QA Testing/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Pelaksana')).toBeInTheDocument();
    expect(screen.getByText('Buat Subtask')).toBeInTheDocument();

    // TASK-DESCRIPTION-LIMIT: too long text blocks submit instead of failing on the server.
    const description = screen.getByLabelText('Deskripsi Teknis (Opsional)');
    fireEvent.change(description, {
      target: { value: 'a'.repeat(TASK_DESCRIPTION_MAX_LENGTH + 1) },
    });
    expect(screen.getByText('Teks melebihi batas 20.000 karakter.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buat Subtask' })).toBeDisabled();
    fireEvent.change(description, { target: { value: 'Cukup singkat' } });
    expect(screen.getByRole('button', { name: 'Buat Subtask' })).toBeEnabled();

    // MY-WORK-REPORT P3: the effort hint shows the Workspace median, or that data is too thin.
    fireEvent.click(screen.getByRole('button', { name: 'Effort M, 3 poin' }));
    expect(
      await screen.findByText(/Subtask M biasanya selesai dalam ±3 hari kerja \(median 12 Subtask/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Effort S, 2 poin' }));
    expect(screen.getByText(/Belum cukup data Subtask S/)).toBeInTheDocument();
    expect(
      await screen.findByRole('checkbox', { name: /REQ-101.*OAuth login requirement/i }),
    ).toBeInTheDocument();

    const startDate = screen.getByLabelText('Tanggal Mulai (pasangan opsional)');
    const dueDate = screen.getByLabelText('Tanggal Tenggat (pasangan opsional)');
    fireEvent.change(dueDate, { target: { value: '2026-09-08' } });
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Tanggal mulai dan tanggal tenggat harus diisi bersama.',
    );
    expect(startDate).toHaveAttribute('aria-invalid', 'true');
    expect(dueDate).toHaveAttribute('aria-invalid', 'true');
  });

  test('preselects a parent Requirement and submits it with the new Subtask', async () => {
    const requirementId = '11111111-2222-4333-8444-555555555555';
    const store = configureStore({
      reducer: {
        task: taskReducer,
        workspace: workspaceReducer,
        ui: uiReducer,
      },
      preloadedState: {
        workspace: {
          workspaces: [
            {
              id: mockParentTask.workspaceId,
              name: 'Test Workspace',
              slug: 'test-workspace',
              ownerId: '31111111-2222-4333-8444-555555555555',
              role: 'owner' as const,
              createdAt: '2026-08-14T00:00:00.000Z',
              updatedAt: '2026-08-14T00:00:00.000Z',
            },
          ],
          activeWorkspaceId: mockParentTask.workspaceId,
          members: [
            {
              id: '51111111-2222-4333-8444-555555555555',
              workspaceId: mockParentTask.workspaceId,
              userId: '41111111-2222-4333-8444-555555555555',
              role: 'dev' as const,
              specialties: ['frontend' as const],
              joinedAt: '2026-08-14T00:00:00.000Z',
              user: {
                id: '41111111-2222-4333-8444-555555555555',
                name: 'Frontend Developer',
                email: 'dev@example.com',
              },
            },
          ],
          isLoading: false,
          isMembersLoading: false,
          isInitialized: true,
          error: null,
        },
      },
    });

    render(
      <Provider store={store}>
        <MemoryRouter>
          <CreateSubtaskModal
            parentTask={{ ...mockParentTask, startDate: '2026-09-01', dueDate: '2026-09-30' }}
            isOpen={true}
            initialRequirementIds={[requirementId]}
            onClose={vi.fn()}
            onCreated={vi.fn()}
          />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByLabelText('Tanggal Mulai (pasangan opsional)')).toHaveAttribute(
      'min',
      '2026-09-01',
    );
    expect(screen.getByLabelText('Tanggal Tenggat (pasangan opsional)')).toHaveAttribute(
      'max',
      '2026-09-30',
    );
    expect(screen.getByText(/Rentang Feature: 2026-09-01/)).toBeVisible();
    const requirementCheckbox = await screen.findByRole('checkbox', {
      name: /REQ-101.*OAuth login requirement/i,
    });
    expect(requirementCheckbox).toBeChecked();

    fireEvent.change(screen.getByLabelText('Judul Subtask *'), {
      target: { value: 'Implement OAuth login' },
    });
    fireEvent.change(screen.getByLabelText('Pelaksana'), {
      target: { value: '41111111-2222-4333-8444-555555555555' },
    });
    fireEvent.change(screen.getByLabelText('Tanggal Mulai (pasangan opsional)'), {
      target: { value: '2026-09-01' },
    });
    fireEvent.change(screen.getByLabelText('Tanggal Tenggat (pasangan opsional)'), {
      target: { value: '2026-09-05' },
    });
    // WORK-FOUNDATION P3 (AC-3.2): a scheduled Subtask needs an effort before it can be saved.
    fireEvent.click(screen.getByRole('button', { name: 'Buat Subtask' }));
    expect(
      screen.getByText('Effort wajib diisi untuk Subtask yang dijadwalkan (XS, S, M, L, atau XL).'),
    ).toBeInTheDocument();
    expect(createSubtaskMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Effort M, 3 poin' }));
    fireEvent.click(screen.getByRole('button', { name: 'Buat Subtask' }));

    await waitFor(() => {
      expect(createSubtaskMock).toHaveBeenCalledWith(
        mockParentTask.workspaceId,
        mockParentTask.id,
        expect.objectContaining({
          effort: 'm',
          requirementIds: [requirementId],
          startDate: '2026-09-01',
          dueDate: '2026-09-05',
        }),
      );
    });
  });

  test('displays advisory conflict banner when schedule overlap is detected and permits submission', async () => {
    previewAssignmentConflictMock.mockResolvedValue({
      hasConflict: true,
      conflicts: [
        {
          subtaskId: 'sub-existing',
          title: 'Existing Feature Subtask',
          deliveryArea: 'frontend',
          status: 'in_progress',
          startDate: '2026-09-02',
          dueDate: '2026-09-06',
          isRedacted: false,
          workspaceId: mockParentTask.workspaceId,
          workspaceName: 'Test Workspace',
        },
      ],
      redactedCrossWorkspaceCount: 1,
      unscheduledActiveCount: 2,
      assigneeId: '41111111-2222-4333-8444-555555555555',
    });

    const store = configureStore({
      reducer: {
        task: taskReducer,
        workspace: workspaceReducer,
        ui: uiReducer,
      },
      preloadedState: {
        workspace: {
          workspaces: [
            {
              id: mockParentTask.workspaceId,
              name: 'Test Workspace',
              slug: 'test-workspace',
              ownerId: '31111111-2222-4333-8444-555555555555',
              role: 'owner' as const,
              createdAt: '2026-08-14T00:00:00.000Z',
              updatedAt: '2026-08-14T00:00:00.000Z',
            },
          ],
          activeWorkspaceId: mockParentTask.workspaceId,
          members: [
            {
              id: '51111111-2222-4333-8444-555555555555',
              workspaceId: mockParentTask.workspaceId,
              userId: '41111111-2222-4333-8444-555555555555',
              role: 'dev' as const,
              specialties: ['frontend' as const],
              joinedAt: '2026-08-14T00:00:00.000Z',
              user: {
                id: '41111111-2222-4333-8444-555555555555',
                name: 'Frontend Developer',
                email: 'dev@example.com',
              },
            },
          ],
          isLoading: false,
          isMembersLoading: false,
          isInitialized: true,
          error: null,
        },
      },
    });

    render(
      <Provider store={store}>
        <MemoryRouter>
          <CreateSubtaskModal
            parentTask={mockParentTask}
            isOpen={true}
            onClose={vi.fn()}
            onCreated={vi.fn()}
          />
        </MemoryRouter>
      </Provider>,
    );

    fireEvent.change(screen.getByLabelText('Judul Subtask *'), {
      target: { value: 'Subtask with advisory conflict' },
    });
    fireEvent.change(screen.getByLabelText('Pelaksana'), {
      target: { value: '41111111-2222-4333-8444-555555555555' },
    });
    fireEvent.change(screen.getByLabelText('Tanggal Mulai (pasangan opsional)'), {
      target: { value: '2026-09-01' },
    });
    fireEvent.change(screen.getByLabelText('Tanggal Tenggat (pasangan opsional)'), {
      target: { value: '2026-09-05' },
    });

    // Wait for debounced conflict preview to render advisory banner
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Peringatan Irisan Jadwal (Advisory)' }),
      ).toBeInTheDocument();
      expect(screen.getByText('Existing Feature Subtask')).toBeInTheDocument();
      expect(screen.getByText('Tidak Memblokir Simpan')).toBeInTheDocument();
    });

    // Crucial business rule: Assignment remains strictly advisory, user CAN still submit!
    fireEvent.click(screen.getByRole('button', { name: 'Effort S, 2 poin' }));
    fireEvent.click(screen.getByRole('button', { name: 'Buat Subtask' }));

    await waitFor(() => {
      expect(createSubtaskMock).toHaveBeenCalledWith(
        mockParentTask.workspaceId,
        mockParentTask.id,
        expect.objectContaining({
          title: 'Subtask with advisory conflict',
          assigneeId: '41111111-2222-4333-8444-555555555555',
          startDate: '2026-09-01',
          dueDate: '2026-09-05',
        }),
      );
    });
  });
});
