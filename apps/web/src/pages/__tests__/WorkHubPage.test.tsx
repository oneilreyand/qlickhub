import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import workspaceReducer from '../../store/workspaceSlice';
import { WorkHubPage } from '../WorkHubPage';

// Fixture boundary: the dashboards load their own data and have their own tests.
vi.mock('../../features/reports', () => ({
  OverviewStoreDashboard: () => <h1>Beranda</h1>,
}));
vi.mock('../../features/tasks', () => ({
  TaskHubDashboardTemplate: () => <h1>Task Hub</h1>,
}));
vi.mock('../../features/workspaces', () => ({
  EmptyWorkspaceOnboarding: () => <p>Belum ada workspace</p>,
}));

function renderAt(path: string, role: string) {
  const store = configureStore({
    reducer: { workspace: workspaceReducer },
    preloadedState: {
      workspace: {
        workspaces: [
          {
            id: 'ws-1',
            name: 'Workspace',
            slug: 'ws',
            ownerId: 'u-1',
            allowQaTaskCreation: true,
            createdAt: '2026-08-01',
            updatedAt: '2026-08-01',
            role,
          },
        ],
        activeWorkspaceId: 'ws-1',
        members: [],
        isLoading: false,
        isMembersLoading: false,
        isInitialized: true,
        error: null,
      } as never,
    },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/work" element={<WorkHubPage />} />
          <Route path="/leader-hub" element={<h1>Leader Hub</h1>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('WorkHubPage (UX-OWNER-NAV AC-3)', () => {
  it.each(['owner', 'admin'])('sends %s from Beranda to Leader Hub', (role) => {
    renderAt('/work', role);
    expect(screen.getByRole('heading', { name: 'Leader Hub' })).toBeInTheDocument();
  });

  it('keeps Task Hub for Owner', () => {
    renderAt('/work?tab=tasks', 'owner');
    expect(screen.getByRole('heading', { name: 'Task Hub' })).toBeInTheDocument();
  });

  it.each(['po', 'dev', 'qa'])('keeps Beranda for %s', (role) => {
    renderAt('/work?tab=overview', role);
    expect(screen.getByRole('heading', { name: 'Beranda' })).toBeInTheDocument();
  });
});
