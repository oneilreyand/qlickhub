import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { configureStore, combineReducers } from '@reduxjs/toolkit';
import type { Task } from '@qlick/contracts';
import { TaskHubDashboardTemplate } from '../TaskHubDashboardTemplate';
import taskReducer from '../../../../store/taskSlice';
import folderReducer from '../../../../store/folderSlice';
import workspaceReducer from '../../../../store/workspaceSlice';
import uiReducer from '../../../../store/uiSlice';
import authReducer from '../../../../store/authSlice';

// Fixture (TASKHUB-SUBTASK-OPEN-PAGE): Feature dan subtask yang dipilih dari daftar Task Hub.
const featureFixture = { id: 'feature-1', title: 'Checkout', parentTaskId: null } as Task;
const subtaskFixture = {
  id: 'subtask-1',
  title: 'API checkout',
  parentTaskId: 'feature-1',
} as Task;

vi.mock('../../organisms/TaskCollection', () => ({
  TaskCollection: ({ onSelect }: { onSelect: (task: Task) => void }) => (
    <div>
      <button type="button" onClick={() => onSelect(featureFixture)}>
        Pilih Feature fixture
      </button>
      <button type="button" onClick={() => onSelect(subtaskFixture)}>
        Pilih subtask fixture
      </button>
    </div>
  ),
}));
vi.mock('../../organisms/TaskDetailDrawer', () => ({
  TaskDetailDrawer: () => <div data-testid="legacy-task-detail-drawer" />,
}));

const api = vi.hoisted(() => ({
  listTasks: vi.fn(),
  getFolderTree: vi.fn(),
  getMembers: vi.fn(),
  getParentTaskDeliveryTrace: vi.fn(),
  listWorkspaceDeliveryTraceSummaries: vi.fn(),
}));
vi.mock('../../../../lib/api/taskService', () => ({
  taskService: { listTasks: (...a: unknown[]) => api.listTasks(...a) },
}));
vi.mock('../../../../lib/api/folderService', () => ({
  folderService: { getFolderTree: (...a: unknown[]) => api.getFolderTree(...a) },
}));
vi.mock('../../../../lib/api/workspaceService', () => ({
  workspaceService: { getMembers: (...a: unknown[]) => api.getMembers(...a) },
}));
vi.mock('../../../../lib/api/traceabilityService', () => ({
  traceabilityService: {
    getParentTaskDeliveryTrace: (...a: unknown[]) => api.getParentTaskDeliveryTrace(...a),
    listWorkspaceDeliveryTraceSummaries: (...a: unknown[]) =>
      api.listWorkspaceDeliveryTraceSummaries(...a),
  },
}));
vi.mock('../../../../lib/hooks/useReleaseReadinessMap', () => ({
  useReleaseReadinessMap: () => ({ stateByFeatureTaskId: {}, reload: vi.fn() }),
}));

const LocationProbe: React.FC = () => {
  const location = useLocation();
  const returnTo = (location.state as { returnTo?: string } | null)?.returnTo ?? '';
  return (
    <div>
      <p data-testid="pathname">{location.pathname}</p>
      <p data-testid="return-to">{returnTo}</p>
    </div>
  );
};

const renderTaskHub = (initialEntry: string) => {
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
        workspaces: [{ id: 'ws-1', name: 'Workspace QA', role: 'po' }],
        isInitialized: true,
      },
    } as never,
  });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/work" element={<TaskHubDashboardTemplate />} />
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
};

describe('TaskHubDashboardTemplate — membuka Task dari Task Hub (TASKHUB-SUBTASK-OPEN-PAGE)', () => {
  beforeEach(() => {
    api.listTasks.mockReset().mockResolvedValue({ tasks: [], total: 0, page: 1, limit: 100 });
    api.getFolderTree.mockReset().mockResolvedValue([]);
    api.getMembers.mockReset().mockResolvedValue([]);
    api.getParentTaskDeliveryTrace.mockReset().mockResolvedValue(null);
    api.listWorkspaceDeliveryTraceSummaries
      .mockReset()
      .mockResolvedValue({ workspaceId: 'ws-1', items: [] });
  });

  it('opens a subtask on the ClickUp-style subtask work page and keeps the Task Hub filters for Kembali', async () => {
    renderTaskHub('/work?tab=tasks&view=table&status=in_progress');

    fireEvent.click(await screen.findByRole('button', { name: 'Pilih subtask fixture' }));

    expect(await screen.findByTestId('pathname')).toHaveTextContent('/work/subtasks/subtask-1');
    expect(screen.getByTestId('return-to')).toHaveTextContent(
      '/work?tab=tasks&view=table&status=in_progress',
    );
    expect(screen.queryByTestId('legacy-task-detail-drawer')).not.toBeInTheDocument();
  });

  it('opens a Feature on the Feature page', async () => {
    renderTaskHub('/work?tab=tasks');

    fireEvent.click(await screen.findByRole('button', { name: 'Pilih Feature fixture' }));

    expect(await screen.findByTestId('pathname')).toHaveTextContent('/work/features/feature-1');
    expect(screen.getByTestId('return-to')).toHaveTextContent('/work?tab=tasks');
  });

  it('redirects a legacy ?taskId= link through the Task deep-link page instead of the old drawer', async () => {
    renderTaskHub('/work?tab=tasks&view=kanban&taskId=subtask-1');

    await waitFor(() =>
      expect(screen.getByTestId('pathname')).toHaveTextContent('/projects/ws-1/tasks/subtask-1'),
    );
    expect(screen.getByTestId('return-to')).toHaveTextContent('/work?tab=tasks&view=kanban');
    expect(screen.getByTestId('return-to')).not.toHaveTextContent('taskId');
    expect(screen.queryByTestId('legacy-task-detail-drawer')).not.toBeInTheDocument();
  });

  it('loads delivery trace summaries in one batched request for multiple root Features', async () => {
    api.listTasks.mockResolvedValue({
      tasks: [
        { ...featureFixture, id: '10000000-0000-4000-8000-000000000001', workspaceId: 'ws-1' },
        { ...featureFixture, id: '10000000-0000-4000-8000-000000000002', workspaceId: 'ws-1' },
      ],
      total: 2,
      page: 1,
      limit: 100,
    });

    renderTaskHub('/work?tab=tasks');

    await waitFor(() => expect(api.listWorkspaceDeliveryTraceSummaries).toHaveBeenCalledTimes(1));
    expect(api.listWorkspaceDeliveryTraceSummaries).toHaveBeenCalledWith('ws-1', [
      '10000000-0000-4000-8000-000000000001',
      '10000000-0000-4000-8000-000000000002',
    ]);
    expect(api.getParentTaskDeliveryTrace).not.toHaveBeenCalled();
  });
});
