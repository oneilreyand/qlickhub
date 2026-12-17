import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { InAppNotification } from '@qlick/contracts';
import authReducer from '../../../../../store/authSlice';
import folderReducer from '../../../../../store/folderSlice';
import taskReducer from '../../../../../store/taskSlice';
import uiReducer from '../../../../../store/uiSlice';
import workspaceReducer from '../../../../../store/workspaceSlice';
import { ThemeProvider } from '../../../../../lib/theme/ThemeContext';
import { NotificationBell } from '../NotificationBell';

const sampleNotification: InAppNotification = {
  id: 'notif-1',
  userId: 'u1',
  workspaceId: 'ws-1',
  title: 'Task Ditugaskan',
  message: 'You have been assigned to task A',
  type: 'assignment',
  isRead: false,
  createdAt: new Date().toISOString(),
};

describe('NotificationBell Feature Component', () => {
  it('renders the bell icon button with accessible label', () => {
    const store = configureStore({
      reducer: {
        auth: authReducer,
        ui: uiReducer,
        workspace: workspaceReducer,
        folder: folderReducer,
        task: taskReducer,
      },
    });

    render(
      <Provider store={store}>
        <ThemeProvider>
          <MemoryRouter>
            <NotificationBell />
          </MemoryRouter>
        </ThemeProvider>
      </Provider>,
    );

    const bellButton = screen.getByRole('button', { name: 'Notifikasi' });
    expect(bellButton).toBeInTheDocument();
  });

  it('renders unread badge when there are unread notifications', () => {
    const store = configureStore({
      reducer: {
        auth: authReducer,
        ui: uiReducer,
        workspace: workspaceReducer,
        folder: folderReducer,
        task: taskReducer,
      },
      preloadedState: {
        ui: {
          error: null,
          notifications: [],
          inAppNotifications: [sampleNotification],
          unreadNotificationCount: 1,
          isNotificationsLoading: false,
          pendingOperations: [],
          mobileSidebarOpen: false,
        },
      },
    });

    render(
      <Provider store={store}>
        <ThemeProvider>
          <MemoryRouter>
            <NotificationBell />
          </MemoryRouter>
        </ThemeProvider>
      </Provider>,
    );

    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('toggles notifications dropdown upon clicking the bell', async () => {
    const user = userEvent.setup();
    const store = configureStore({
      reducer: {
        auth: authReducer,
        ui: uiReducer,
        workspace: workspaceReducer,
        folder: folderReducer,
        task: taskReducer,
      },
      preloadedState: {
        ui: {
          error: null,
          notifications: [],
          inAppNotifications: [sampleNotification],
          unreadNotificationCount: 1,
          isNotificationsLoading: false,
          pendingOperations: [],
          mobileSidebarOpen: false,
        },
      },
    });

    render(
      <Provider store={store}>
        <ThemeProvider>
          <MemoryRouter>
            <NotificationBell />
          </MemoryRouter>
        </ThemeProvider>
      </Provider>,
    );

    expect(screen.queryByText('Notifikasi Tim')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Notifikasi' }));

    expect(screen.getByText('Notifikasi Tim')).toBeInTheDocument();
    expect(screen.getByText('Task Ditugaskan')).toBeInTheDocument();
  });

  it('opens a task notification through its deep link and keeps a way back', async () => {
    const user = userEvent.setup();
    const store = configureStore({
      reducer: {
        auth: authReducer,
        ui: uiReducer,
        workspace: workspaceReducer,
        folder: folderReducer,
        task: taskReducer,
      },
      preloadedState: {
        ui: {
          error: null,
          notifications: [],
          inAppNotifications: [
            { ...sampleNotification, taskId: '00000000-0000-4000-8000-000000000042' },
          ],
          unreadNotificationCount: 1,
          isNotificationsLoading: false,
          pendingOperations: [],
          mobileSidebarOpen: false,
        },
      },
    });
    const DeepLinkProbe = () => {
      const location = useLocation();
      return (
        <p data-testid="deep-link">
          {location.pathname}|{(location.state as { returnTo?: string } | null)?.returnTo}
        </p>
      );
    };

    render(
      <Provider store={store}>
        <ThemeProvider>
          <MemoryRouter initialEntries={['/reports?range=week']}>
            <NotificationBell />
            <Routes>
              <Route path="/projects/:projectId/tasks/:taskId" element={<DeepLinkProbe />} />
              <Route path="*" element={null} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      </Provider>,
    );

    await user.click(screen.getByRole('button', { name: 'Notifikasi' }));
    await user.click(screen.getByText('Task Ditugaskan'));

    expect(screen.getByTestId('deep-link')).toHaveTextContent(
      '/projects/ws-1/tasks/00000000-0000-4000-8000-000000000042|/reports?range=week',
    );
  });

  it('opens a Bug notification on the Bug work page, not the Feature (E2E-SDLC-FLOW P6)', async () => {
    const user = userEvent.setup();
    const store = configureStore({
      reducer: {
        auth: authReducer,
        ui: uiReducer,
        workspace: workspaceReducer,
        folder: folderReducer,
        task: taskReducer,
      },
      preloadedState: {
        ui: {
          error: null,
          notifications: [],
          inAppNotifications: [
            {
              ...sampleNotification,
              title: 'Bug Baru Ditugaskan',
              type: 'bug_created' as const,
              taskId: '00000000-0000-4000-8000-000000000042',
              bugId: '00000000-0000-4000-8000-000000000077',
            },
          ],
          unreadNotificationCount: 1,
          isNotificationsLoading: false,
          pendingOperations: [],
          mobileSidebarOpen: false,
        },
      },
    });
    const Probe = () => {
      const location = useLocation();
      return (
        <p data-testid="destination">
          {location.pathname}|{(location.state as { returnTo?: string } | null)?.returnTo}
        </p>
      );
    };

    render(
      <Provider store={store}>
        <ThemeProvider>
          <MemoryRouter initialEntries={['/my-tasks']}>
            <NotificationBell />
            <Routes>
              <Route path="/work/bugs/:bugId" element={<Probe />} />
              <Route path="*" element={null} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      </Provider>,
    );

    await user.click(screen.getByRole('button', { name: 'Notifikasi' }));
    await user.click(screen.getByText('Bug Baru Ditugaskan'));

    expect(screen.getByTestId('destination')).toHaveTextContent(
      '/work/bugs/00000000-0000-4000-8000-000000000077|/my-tasks',
    );
  });
});
