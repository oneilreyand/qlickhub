import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { combineReducers, configureStore } from '@reduxjs/toolkit';
import type { WorkQueueItem } from '@qlick/contracts';
import { MyTasksPage } from '../MyTasksPage';
import taskReducer from '../../store/taskSlice';
import folderReducer from '../../store/folderSlice';
import workspaceReducer from '../../store/workspaceSlice';
import uiReducer from '../../store/uiSlice';
import authReducer from '../../store/authSlice';

// Factory (MY-TASKS-FLOW-ALIGN): kartu antrean minimal sesuai kontrak WorkQueueItem.
const queueItem = (overrides: Partial<WorkQueueItem>): WorkQueueItem => ({
  id: 'dev_assigned_work:subtask:00000000-0000-4000-8000-000000000301',
  bucketCode: 'dev_assigned_work',
  subjectType: 'subtask',
  subjectId: '00000000-0000-4000-8000-000000000301',
  featureTaskId: '00000000-0000-4000-8000-000000000300',
  title: 'API checkout',
  reason: 'Subtask ditugaskan kepada Anda.',
  nextAction: { code: 'continue_subtask', label: 'Lanjutkan Subtask' },
  status: 'in_progress',
  workState: 'actionable',
  priority: 'high',
  dueDate: null,
  sourceUpdatedAt: '2026-12-18T00:00:00.000Z',
  ...overrides,
});

const subtaskItem = queueItem({});
const requirementItem = queueItem({
  id: 'po_requirement_work:feature:00000000-0000-4000-8000-000000000300',
  bucketCode: 'po_requirement_work',
  subjectType: 'feature',
  subjectId: '00000000-0000-4000-8000-000000000300',
  nextAction: { code: 'add_requirement', label: 'Tambahkan Requirement' },
});

// Dashboard diganti stub agar test ini hanya menguji keputusan halaman: tujuan, returnTo, URL.
vi.mock('../../features/myTasks', () => ({
  MyTasksDashboard: ({
    onOpenQueueItem,
    onQueueFiltersChange,
    queueFilters,
  }: {
    onOpenQueueItem: (item: WorkQueueItem) => void;
    onQueueFiltersChange: (patch: Record<string, string>) => void;
    queueFilters: { priorityFilter: string };
  }) => (
    <div>
      <p data-testid="priority-filter">{queueFilters.priorityFilter}</p>
      <button type="button" onClick={() => onOpenQueueItem(subtaskItem)}>
        Buka subtask
      </button>
      <button type="button" onClick={() => onOpenQueueItem(requirementItem)}>
        Buka requirement
      </button>
      <button type="button" onClick={() => onQueueFiltersChange({ dueFilter: 'overdue' })}>
        Filter terlambat
      </button>
    </div>
  ),
}));
vi.mock('../../features/tasks', () => ({ FeatureSpecCreateModal: () => null }));
vi.mock('../../lib/hooks/useRoleAwareWorkQueue', () => ({
  useRoleAwareWorkQueue: () => ({
    state: { queue: null, isLoading: false, error: null, permissionDenied: false },
    reload: vi.fn(),
  }),
}));

const api = vi.hoisted(() => ({ listTasks: vi.fn(), getTask: vi.fn(), getMembers: vi.fn() }));
vi.mock('../../lib/api/taskService', () => ({
  taskService: {
    listTasks: (...a: unknown[]) => api.listTasks(...a),
    getTask: (...a: unknown[]) => api.getTask(...a),
  },
}));
vi.mock('../../lib/api/workspaceService', () => ({
  workspaceService: { getMembers: (...a: unknown[]) => api.getMembers(...a) },
}));

const Probe = () => {
  const location = useLocation();
  return (
    <div>
      <p data-testid="path">{`${location.pathname}${location.search}`}</p>
      <p data-testid="return-to">
        {(location.state as { returnTo?: string } | null)?.returnTo ?? ''}
      </p>
    </div>
  );
};

const renderPage = (entry: string) => {
  const store = configureStore({
    reducer: combineReducers({
      auth: authReducer,
      ui: uiReducer,
      workspace: workspaceReducer,
      folder: folderReducer,
      task: taskReducer,
    }),
    preloadedState: {
      workspace: {
        ...workspaceReducer(undefined, { type: '@@init' }),
        activeWorkspaceId: 'ws-1',
        workspaces: [{ id: 'ws-1', name: 'Workspace', role: 'dev' }],
        isInitialized: true,
      },
    } as never,
  });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route
            path="/my-tasks"
            element={
              <>
                <MyTasksPage />
                <Probe />
              </>
            }
          />
          <Route path="*" element={<Probe />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
};

describe('MyTasksPage (MY-TASKS-FLOW-ALIGN)', () => {
  beforeEach(() => {
    api.listTasks.mockReset().mockResolvedValue({ tasks: [], total: 0, page: 1, limit: 100 });
    api.getMembers.mockReset().mockResolvedValue([]);
    api.getTask.mockReset();
  });

  it('opens a subtask card directly on its work page and returns to the filtered queue', async () => {
    renderPage('/my-tasks?prioritas=high&jenis=dev_assigned_work');

    fireEvent.click(await screen.findByRole('button', { name: 'Buka subtask' }));

    expect(await screen.findByTestId('path')).toHaveTextContent(
      `/work/subtasks/${subtaskItem.subjectId}`,
    );
    expect(screen.getByTestId('return-to')).toHaveTextContent(
      '/my-tasks?prioritas=high&jenis=dev_assigned_work',
    );
    expect(api.getTask).not.toHaveBeenCalled();
  });

  it('opens a Planner requirement card on the PRD stage of its Feature', async () => {
    renderPage('/my-tasks');

    fireEvent.click(await screen.findByRole('button', { name: 'Buka requirement' }));

    expect(await screen.findByTestId('path')).toHaveTextContent(
      `/work/features/${requirementItem.subjectId}?tahap=prd`,
    );
  });

  it('keeps queue filters in the URL', async () => {
    renderPage('/my-tasks?prioritas=high');

    expect(await screen.findByTestId('priority-filter')).toHaveTextContent('high');
    fireEvent.click(screen.getByRole('button', { name: 'Filter terlambat' }));

    await waitFor(() =>
      expect(screen.getByTestId('path')).toHaveTextContent(
        '/my-tasks?prioritas=high&tenggat=overdue',
      ),
    );
  });

  it('still redirects a legacy ?taskId= link and keeps the filters for the way back', async () => {
    api.getTask.mockResolvedValue({
      id: subtaskItem.subjectId,
      parentTaskId: subtaskItem.featureTaskId,
      workspaceId: 'ws-1',
      title: subtaskItem.title,
    });
    renderPage(`/my-tasks?prioritas=high&taskId=${subtaskItem.subjectId}`);

    await waitFor(() =>
      expect(screen.getByTestId('path')).toHaveTextContent(
        `/work/subtasks/${subtaskItem.subjectId}`,
      ),
    );
    expect(screen.getByTestId('return-to')).toHaveTextContent('/my-tasks?prioritas=high');
  });
});
