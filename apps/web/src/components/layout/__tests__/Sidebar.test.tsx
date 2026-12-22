import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import authReducer from '../../../store/authSlice';
import folderReducer from '../../../store/folderSlice';
import taskReducer from '../../../store/taskSlice';
import uiReducer from '../../../store/uiSlice';
import workspaceReducer from '../../../store/workspaceSlice';
import { Sidebar } from '../Sidebar';

type Role = 'owner' | 'admin' | 'po' | 'dev' | 'qa' | 'support';

function renderSidebar(
  role: Role,
  initialPath: string | { pathname: string; state?: unknown } = '/work',
  otherWorkspaceRoles: Role[] = [],
  activeWorkspace: { hasOpenSubtasks?: boolean } = {},
) {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      ui: uiReducer,
      workspace: workspaceReducer,
      folder: folderReducer,
      task: taskReducer,
    },
    preloadedState: {
      auth: {
        currentUser: {
          id: 'user-1',
          name: 'Test User',
          email: 'test@example.com',
          role,
          onboardingCompletedAt: '2026-08-01',
        },
        isAuthenticated: true,
        showOnboardingModal: false,
        status: 'succeeded' as const,
        error: null,
      },
      workspace: {
        workspaces: [
          {
            id: 'ws-1',
            name: 'Test Workspace',
            slug: 'test-ws',
            ownerId: 'user-owner',
            allowQaTaskCreation: true,
            createdAt: '2026-08-01',
            updatedAt: '2026-08-01',
            role,
            ...activeWorkspace,
          },
          ...otherWorkspaceRoles.map((otherRole, index) => ({
            id: `ws-other-${index}`,
            name: `Other Workspace ${index}`,
            slug: `other-${index}`,
            ownerId: 'user-owner',
            allowQaTaskCreation: true,
            createdAt: '2026-08-01',
            updatedAt: '2026-08-01',
            role: otherRole,
          })),
        ],
        activeWorkspaceId: 'ws-1',
        members: [],
        isLoading: false,
        isMembersLoading: false,
        isInitialized: true,
        error: null,
      },
    },
  });

  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialPath]}>
        {/* Pass onCloseMobile so isExpanded is true and labels/links render fully */}
        <Sidebar onCloseMobile={vi.fn()} />
      </MemoryRouter>
    </Provider>,
  );
}

describe('Sidebar Role-based Visibility', () => {
  it('groups Owner menus by scope and starts from Leader Hub instead of Beranda (UX-OWNER-NAV AC-1)', () => {
    renderSidebar('owner');

    const groups = screen.getAllByRole('group');
    const groupMenus = groups.map((group) => ({
      label: group.getAttribute('aria-labelledby'),
      links: Array.from(group.querySelectorAll('a')).map((link) => link.textContent?.trim()),
    }));
    expect(groupMenus).toEqual([
      { label: 'nav-group-workspace', links: ['Task Hub', 'Tugas Saya', 'Rilis'] },
      { label: 'nav-group-global', links: ['Leader Hub', 'Bug & Tiket'] },
      {
        label: 'nav-group-manage',
        links: ['Tim & Akses', 'Pengaturan Workspace', 'Galeri KomponenDev'],
      },
    ]);
    expect(screen.getByText('Workspace ini')).toBeInTheDocument();
    expect(screen.getByText('Semua workspace')).toBeInTheDocument();
    expect(screen.getByText('Kelola')).toBeInTheDocument();
    expect(screen.queryByText('Lainnya')).toBeNull();
    expect(screen.queryByText('Tiket User')).toBeNull();
    expect(screen.getByRole('button', { name: /ganti workspace/i })).toBeInTheDocument();
  });

  it('keeps Leader Hub when the active workspace role is Dev but another is managed (AC-2)', () => {
    const { unmount } = renderSidebar('dev', '/work', ['admin']);
    expect(screen.getByRole('link', { name: 'Leader Hub' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tim & Akses' })).toBeInTheDocument();
    unmount();

    renderSidebar('dev', '/work', ['qa']);
    expect(screen.queryByRole('link', { name: 'Leader Hub' })).toBeNull();
  });

  it('keeps Bug & Tiket active on both the bug list and user tickets (AC-4)', () => {
    const { unmount } = renderSidebar('qa', '/bugs');
    expect(screen.getByRole('link', { name: 'Bug & Tiket' })).toHaveClass('bg-[#B1E743]');
    unmount();

    renderSidebar('qa', '/tickets');
    expect(screen.getByRole('link', { name: 'Bug & Tiket' })).toHaveClass('bg-[#B1E743]');
    expect(screen.getByRole('link', { name: 'Bug & Tiket' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Task Hub' })).not.toHaveAttribute('aria-current');
  });

  it('gives Support only the user tickets menu without group labels', () => {
    renderSidebar('support', '/tickets');
    expect(screen.getAllByRole('link').map((link) => link.textContent?.trim())).toEqual([
      'Tiket User',
    ]);
    expect(screen.queryByText('Workspace ini')).toBeNull();
  });

  it('hides Galeri Komponen outside development builds (AC-5)', () => {
    vi.stubEnv('DEV', false);
    try {
      renderSidebar('owner');
      expect(screen.queryByText('Galeri Komponen')).toBeNull();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it.each(['po', 'dev', 'qa'] as const)('gives %s Laporan Saya under Semua workspace', (role) => {
    renderSidebar(role);
    expect(screen.getByText('Semua workspace')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Laporan Saya' })).toBeInTheDocument();
  });

  it.each(['owner', 'admin'] as const)(
    'shows Laporan Saya to %s only when they also do the work (ROLE-REPORTS AC-5.2)',
    (role) => {
      const link = () => screen.queryByRole('link', { name: 'Laporan Saya' });
      const plain = renderSidebar(role, '/work', ['owner', 'admin', 'support']);
      expect(link()).toBeNull();
      expect(screen.getByRole('link', { name: 'Leader Hub' })).toBeInTheDocument();
      plain.unmount();

      const withSubtask = renderSidebar(role, '/work', [], { hasOpenSubtasks: true });
      expect(link()).toBeInTheDocument();
      withSubtask.unmount();

      renderSidebar(role, '/work', ['qa']);
      expect(link()).toBeInTheDocument();
    },
  );

  it('aligns the brand divider with the 80px application header', () => {
    renderSidebar('owner');

    const brandHeader = screen.getByText('Qlick Hub').closest('div')?.parentElement;

    expect(brandHeader).toHaveClass('h-20');
  });

  it('hides Pengaturan Workspace and Galeri Komponen for dev and qa roles', () => {
    const { unmount } = renderSidebar('dev');
    expect(screen.queryByText('Pengaturan Workspace')).toBeNull();
    expect(screen.queryByText('Galeri Komponen')).toBeNull();
    unmount();

    renderSidebar('qa');
    expect(screen.queryByText('Pengaturan Workspace')).toBeNull();
    expect(screen.queryByText('Galeri Komponen')).toBeNull();
  });

  it('shows Pengaturan Workspace in Sidebar only for owner and admin roles, and simplifies PO nav', () => {
    const { unmount: unmountOwner } = renderSidebar('owner');
    expect(screen.getByText('Pengaturan Workspace')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bug & Tiket' })).toBeInTheDocument();
    unmountOwner();

    const { unmount: unmountAdmin } = renderSidebar('admin');
    expect(screen.getByText('Pengaturan Workspace')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bug & Tiket' })).toBeInTheDocument();
    unmountAdmin();

    const { unmount: unmountPo } = renderSidebar('po');
    expect(screen.queryByText('Pengaturan Workspace')).toBeNull();
    expect(screen.queryByText('Kelola')).toBeNull();
    expect(screen.getByRole('link', { name: 'Bug' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Bug & Tiket' })).toBeNull();
    unmountPo();
  });

  it('shows Galeri Komponen only for owner role and hides for others', () => {
    const { unmount: unmountOwner } = renderSidebar('owner');
    expect(screen.getByText('Galeri Komponen')).toBeInTheDocument();
    unmountOwner();

    const { unmount: unmountAdmin } = renderSidebar('admin');
    expect(screen.queryByText('Galeri Komponen')).toBeNull();
    unmountAdmin();

    const { unmount: unmountPo } = renderSidebar('po');
    expect(screen.queryByText('Galeri Komponen')).toBeNull();
    unmountPo();

    const { unmount: unmountDev } = renderSidebar('dev');
    expect(screen.queryByText('Galeri Komponen')).toBeNull();
    unmountDev();

    const { unmount: unmountQa } = renderSidebar('qa');
    expect(screen.queryByText('Galeri Komponen')).toBeNull();
    unmountQa();
  });

  it('shows Beranda, Task Hub, Tugas Saya and Laporan Saya for non-manager roles', () => {
    const { unmount } = renderSidebar('dev');
    expect(screen.getByText('Beranda')).toBeInTheDocument();
    expect(screen.queryByText('Lainnya')).toBeNull();
    expect(screen.getByText('Task Hub')).toBeInTheDocument();
    expect(screen.getByText('Tugas Saya')).toBeInTheDocument();
    expect(screen.getByText('Laporan Saya')).toBeInTheDocument();
    expect(screen.queryByText('Laporan')).toBeNull();
    unmount();
  });

  it('temporarily hides the Panduan Alur Kerja navigation entry', () => {
    renderSidebar('owner');

    expect(screen.queryByRole('link', { name: /Panduan Alur Kerja/i })).not.toBeInTheDocument();
  });

  it('keeps Task Hub active on a canonical task deep link', () => {
    renderSidebar(
      'dev',
      '/projects/10000000-0000-4000-8000-000000000001/tasks/10000000-0000-4000-8000-000000000002',
    );

    expect(screen.getByRole('link', { name: 'Task Hub' })).toHaveClass('bg-[#B1E743]');
  });

  it('keeps Task Hub active and shows folders on the Feature page (AC-2.1)', () => {
    renderSidebar('po', '/work/features/10000000-0000-4000-8000-000000000002?tahap=prd');

    expect(screen.getByRole('link', { name: 'Task Hub' })).toHaveClass('bg-[#B1E743]');
    expect(screen.getByText('Folder workspace')).toBeInTheDocument();
  });

  it('highlights Task Hub on subtask and Bug work pages opened from Task Hub', () => {
    renderSidebar('dev', '/work/subtasks/10000000-0000-4000-8000-000000000003');
    expect(screen.getByRole('link', { name: 'Task Hub' })).toHaveClass('bg-[#B1E743]');
    expect(screen.getByRole('link', { name: 'Tugas Saya' })).not.toHaveClass('bg-[#B1E743]');
  });

  it('highlights Tugas Saya on work pages opened from Tugas Saya', () => {
    renderSidebar('qa', {
      pathname: '/work/bugs/10000000-0000-4000-8000-000000000004',
      state: { returnTo: '/my-tasks' },
    });
    expect(screen.getByRole('link', { name: 'Tugas Saya' })).toHaveClass('bg-[#B1E743]');
    expect(screen.getByRole('link', { name: 'Task Hub' })).not.toHaveClass('bg-[#B1E743]');
  });

  it('shows Tim & Akses only to Owner/Admin (MEMBER-ACCESS-HUB P2)', () => {
    const { unmount } = renderSidebar('owner');
    expect(screen.getByText('Tim & Akses')).toBeInTheDocument();
    unmount();
    renderSidebar('dev');
    expect(screen.queryByText('Tim & Akses')).toBeNull();
  });

  it('shows folders only on work pages', () => {
    const { unmount } = renderSidebar('po', '/work?tab=tasks');
    expect(screen.getByText('Folder workspace')).toBeInTheDocument();
    unmount();

    renderSidebar('po', '/my-report');
    expect(screen.queryByText('Folder workspace')).not.toBeInTheDocument();
  });
});
