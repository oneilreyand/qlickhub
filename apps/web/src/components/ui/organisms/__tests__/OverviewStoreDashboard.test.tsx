import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore, combineReducers } from '@reduxjs/toolkit';
import { OverviewStoreDashboard } from '../OverviewStoreDashboard';
import taskReducer from '../../../../store/taskSlice';
import folderReducer from '../../../../store/folderSlice';
import workspaceReducer from '../../../../store/workspaceSlice';
import uiReducer from '../../../../store/uiSlice';
import reportReducer from '../../../../store/reportSlice';
import authReducer from '../../../../store/authSlice';
import { RootState } from '../../../../store/store';

const queueMock = vi.hoisted(() => ({ getRoleAwareQueue: vi.fn() }));
vi.mock('../../../../lib/api/workQueueService', () => ({
  workQueueService: { getRoleAwareQueue: (...a: unknown[]) => queueMock.getRoleAwareQueue(...a) },
}));

const taskMock = vi.hoisted(() => ({ listTasks: vi.fn() }));
vi.mock('../../../../lib/api/taskService', () => ({
  taskService: { listTasks: (...a: unknown[]) => taskMock.listTasks(...a) },
}));

const rootReducer = combineReducers({
  auth: authReducer,
  ui: uiReducer,
  workspace: workspaceReducer,
  folder: folderReducer,
  task: taskReducer,
  report: reportReducer,
});

const renderWithProviders = (ui: React.ReactElement, preloadedState?: Partial<RootState>) => {
  const store = configureStore({
    reducer: rootReducer,
    preloadedState: preloadedState as any,
  });

  return render(
    <Provider store={store}>
      <MemoryRouter>{ui}</MemoryRouter>
    </Provider>,
  );
};

describe('OverviewStoreDashboard', () => {
  beforeEach(() => {
    taskMock.listTasks.mockReset();
    taskMock.listTasks.mockResolvedValue({ tasks: [], total: 0, page: 1, limit: 100 });
  });

  it('counts Tugas Saya from the work queue, without waiting or claimable items (E2E-SDLC-FLOW P7, AC-12)', async () => {
    const items = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `item-${i}` }));
    queueMock.getRoleAwareQueue.mockResolvedValue({
      buckets: [
        { code: 'needs_action', items: items(2) },
        { code: 'in_progress', items: items(1) },
        { code: 'waiting_on_others', items: items(4) },
        { code: 'available_to_claim', items: items(3) },
      ],
    });
    renderWithProviders(<OverviewStoreDashboard />, {
      auth: {
        currentUser: { id: 'usr-1', name: 'Dev User', email: 'dev@example.com', role: 'dev' },
        isAuthenticated: true,
        showOnboardingModal: false,
        status: 'succeeded',
        error: null,
      },
      workspace: {
        activeWorkspaceId: 'ws-1',
        workspaces: [],
      } as never,
    });
    expect(await screen.findByText('3 Aktif')).toBeInTheDocument();
    expect(screen.getByText('3 tugas menunggu pengerjaan Anda')).toBeInTheDocument();
  });

  it('renders overview header and current month range, with Tugas Saya first and no banner (UXP-8)', () => {
    renderWithProviders(<OverviewStoreDashboard />);

    expect(screen.getByRole('heading', { level: 1, name: 'Beranda' })).toBeInTheDocument();
    // Expectation changed (Owner decision D3, 2026-12-15): Beranda is a work dashboard, so the
    // illustration carousel is removed and Tugas Saya sits above the KPI cards.
    expect(screen.queryByRole('region', { name: 'Sorotan ikhtisar' })).not.toBeInTheDocument();
    const shortcut = screen.getByRole('link', { name: /Tugas Saya/ });
    const firstKpi = screen.getByText('Total Tugas');
    expect(
      shortcut.compareDocumentPosition(firstKpi) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText(/Ringkasan aktivitas delivery untuk/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Bulan/i).length).toBeGreaterThanOrEqual(1);

    // Verify timeframe toggle button is removed
    expect(screen.queryByRole('button', { name: /This Sprint/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /This Month/i })).not.toBeInTheDocument();

    // Verify discipline tabs under banner are removed
    expect(
      screen.queryByRole('button', { name: /All Delivery Pipeline/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Product & Specs/i })).not.toBeInTheDocument();
  });

  it('renders real KPI metrics for total tasks, WIP in progress, QA review, and completion rate', () => {
    renderWithProviders(<OverviewStoreDashboard />);

    // Real metric cards
    expect(screen.getByText('Total Tugas')).toBeInTheDocument();
    expect(screen.getByText('Sedang Dikerjakan')).toBeInTheDocument();
    expect(screen.getByText('Menunggu Review QA')).toBeInTheDocument();
    expect(screen.getByText('Tingkat Selesai')).toBeInTheDocument();

    // End-to-end health & distribution chart
    expect(screen.getByText('Progress Tugas Bulan Ini')).toBeInTheDocument();
    expect(screen.getByText('Distribusi Tugas Bulan Ini')).toBeInTheDocument();
    expect(screen.getByText('Perhatian Khusus & Blocker')).toBeInTheDocument();
  });

  it('keeps one keyboard-reachable Tugas Saya shortcut and no cards that repeat the Sidebar (UX-OWNER-NAV)', () => {
    renderWithProviders(<OverviewStoreDashboard />, {
      auth: {
        currentUser: { id: 'usr-1', name: 'Dev User', email: 'dev@example.com', role: 'dev' },
        isAuthenticated: true,
        showOnboardingModal: false,
        status: 'succeeded',
        error: null,
      },
    });

    expect(screen.getByRole('link', { name: /Tugas Saya/ })).toHaveAttribute('href', '/my-tasks');
    expect(screen.queryByText('Engineering Tasks')).not.toBeInTheDocument();
    expect(screen.queryByText('Product Roadmap')).not.toBeInTheDocument();
    expect(screen.queryByText('QA & Traceability')).not.toBeInTheDocument();
  });

  it('correctly counts 1 root task as Total Tugas and displays 5 subtasks badge when subtasks exist', async () => {
    const parentTask: any = {
      id: 'task-1',
      workspaceId: 'ws-1',
      parentTaskId: null,
      title: 'Main Feature Task',
      status: 'in_progress',
      priority: 'high',
      reporterId: 'usr-1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      subtaskSummary: {
        total: 5,
        completed: 2,
        areas: {
          frontend: { total: 2, completed: 1 },
          backend: { total: 2, completed: 1 },
          mobile: { total: 0, completed: 0 },
          fullstack: { total: 0, completed: 0 },
          qa: { total: 1, completed: 0 },
        },
      },
    };

    taskMock.listTasks.mockResolvedValue({ tasks: [parentTask], total: 1, page: 1, limit: 100 });
    renderWithProviders(<OverviewStoreDashboard />, {
      workspace: {
        activeWorkspaceId: 'ws-1',
        workspaces: [
          {
            id: 'ws-1',
            name: 'Workspace Alpha',
            slug: 'workspace-alpha',
            ownerId: 'usr-1',
            role: 'owner',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          } as any,
        ],
        isLoading: false,
        isInitialized: true,
        members: [],
        isMembersLoading: false,
        error: null,
      },
    });

    expect(screen.getByText('Total Tugas')).toBeInTheDocument();
    expect(await screen.findByText('5 Subtask')).toBeInTheDocument();
    expect(screen.getByText(/1 tugas utama \(5 subtask terhubung\)/i)).toBeInTheDocument();
  });

  it('counts every root Feature across pages, not only the first 100 (UX-OWNER-NAV)', async () => {
    const feature = (i: number): any => ({
      id: `task-${i}`,
      workspaceId: 'ws-1',
      parentTaskId: null,
      title: `Feature ${i}`,
      status: 'in_progress',
      priority: 'medium',
      reporterId: 'usr-1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      subtaskSummary: { total: 1, completed: 0, areas: {} },
    });
    taskMock.listTasks.mockImplementation((_ws: string, query: { page: number }) =>
      Promise.resolve({
        tasks: Array.from({ length: query.page === 1 ? 100 : 50 }, (_, i) =>
          feature((query.page - 1) * 100 + i),
        ),
        total: 150,
        page: query.page,
        limit: 100,
      }),
    );
    renderWithProviders(<OverviewStoreDashboard />, {
      workspace: { activeWorkspaceId: 'ws-1', workspaces: [] } as never,
    });

    expect(await screen.findByText('150 Subtask')).toBeInTheDocument();
    expect(taskMock.listTasks).toHaveBeenCalledTimes(2);
    expect(taskMock.listTasks).toHaveBeenLastCalledWith(
      'ws-1',
      expect.objectContaining({ page: 2, limit: 100, rootOnly: true }),
    );
  });

  it('shows an error with retry when the Feature list cannot be loaded', async () => {
    taskMock.listTasks.mockRejectedValue(new Error('Server tidak menjawab'));
    renderWithProviders(<OverviewStoreDashboard />, {
      workspace: { activeWorkspaceId: 'ws-1', workspaces: [] } as never,
    });

    expect(await screen.findByText('Server tidak menjawab')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /coba|muat ulang/i })).toBeInTheDocument();
  });

  it('renders Feature Prioritas Aktif sorted by priority with links to Feature detail (Phase 5)', async () => {
    const mediumTask: any = {
      id: 'feat-med',
      workspaceId: 'ws-1',
      parentTaskId: null,
      title: 'Medium Backlog Feature',
      status: 'todo',
      priority: 'medium',
      dueDate: '2026-12-30',
      reporterId: 'usr-1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      subtaskSummary: { total: 2, completed: 1, areas: {} },
    };
    const urgentTask: any = {
      id: 'feat-urgent',
      workspaceId: 'ws-1',
      parentTaskId: null,
      title: 'Urgent Release Gate',
      status: 'in_review',
      priority: 'urgent',
      dueDate: '2026-12-18',
      reporterId: 'usr-1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      subtaskSummary: { total: 4, completed: 3, areas: {} },
    };

    taskMock.listTasks.mockResolvedValue({
      tasks: [mediumTask, urgentTask],
      total: 2,
      page: 1,
      limit: 100,
    });

    renderWithProviders(<OverviewStoreDashboard />, {
      workspace: { activeWorkspaceId: 'ws-1', workspaces: [] } as never,
    });

    const section = await screen.findByRole('region', { name: 'Feature Prioritas Aktif' });
    const links = section.querySelectorAll('a');
    expect(links[0]).toHaveTextContent('Urgent Release Gate');
    expect(links[0]).toHaveAttribute('href', '/work/features/feat-urgent');
    expect(links[1]).toHaveTextContent('Medium Backlog Feature');
    expect(section).toHaveTextContent('3/4 subtask');
    expect(section).toHaveTextContent('1/2 subtask');
  });
});
