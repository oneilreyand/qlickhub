import React, { useEffect, useState } from 'react';
import type { Task } from '@qlick/contracts';
import { useLocation, useNavigate } from 'react-router-dom';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { authService } from '../../lib/api/authService';
import { X } from 'lucide-react';
import { GlobalSnackbarHost } from '../ui/molecules/GlobalSnackbarHost';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { setMobileSidebarOpen } from '../../store/uiSlice';
import {
  selectCurrentUser,
  selectShowOnboardingModal,
  setShowOnboardingModal,
} from '../../store/authSlice';
import { IconButton } from '../ui/atoms/IconButton';
import { SessionTimeoutModal } from '../auth/SessionTimeoutModal';
import { RoleOnboardingModal } from '../ui/organisms/RoleOnboardingModal';
import { CommandPaletteModal } from '../ui/molecules/CommandPaletteModal';
import { isOnboardingDismissed } from '../../lib/storage/browserStorage';
import {
  readSidebarPinned,
  showsFolderTree,
  writeSidebarPinned,
} from '../../lib/utils/sidebarRail';
import { ErrorBoundary } from '../ui/organisms/ErrorBoundary';

const EMPTY_TASKS: Task[] = [];

export interface AppLayoutProps {
  children: React.ReactNode;
}

export const AppLayoutContent: React.FC<AppLayoutProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const mobileOpen = useAppSelector((state) => state.ui.mobileSidebarOpen);
  const currentUser = useAppSelector(selectCurrentUser);
  const showOnboardingModal = useAppSelector(selectShowOnboardingModal);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [sidebarPinned, setSidebarPinned] = useState(readSidebarPinned);
  // Pages with the folder tree always keep the full Sidebar; elsewhere it rests as an icon rail.
  const needsFullSidebar = showsFolderTree(location.pathname, location.search);

  const toggleSidebarPinned = () => {
    writeSidebarPinned(!sidebarPinned);
    setSidebarPinned(!sidebarPinned);
  };

  const userEmail = currentUser?.email || '';
  const activeWorkspaceId = useAppSelector((state) => state.workspace.activeWorkspaceId);
  const loadedTasks = useAppSelector((state) => state.task?.tasks ?? EMPTY_TASKS);
  const activeRole = useAppSelector((state) => {
    const { workspaces, activeWorkspaceId: wsId } = state.workspace;
    const active = workspaces.find((workspace) => workspace.id === wsId) || workspaces[0];
    return (active?.role || active?.myRole || '').toLowerCase();
  });

  // USER-TICKETS (ADR-049): a Support member only works with user tickets; every other page
  // would be refused by the API, so send them to the ticket list.
  useEffect(() => {
    if (activeRole === 'support' && !location.pathname.startsWith('/tickets')) {
      navigate('/tickets', { replace: true });
    }
  }, [activeRole, location.pathname, navigate]);

  // Trigger onboarding on first-time login if not yet completed and not dismissed in current browser session
  useEffect(() => {
    if (currentUser && !currentUser.onboardingCompletedAt) {
      if (!isOnboardingDismissed()) {
        dispatch(setShowOnboardingModal(true));
      }
    }
  }, [currentUser, dispatch]);

  // Global Command Palette shortcut (⌘K / Ctrl+K), skipping active text inputs & RichTextEditor
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      event.preventDefault();
      setIsCommandPaletteOpen((open) => !open);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      // ignore
    } finally {
      navigate('/login');
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas font-sans text-foreground transition-colors duration-200 lg:flex-row">
      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs transition-opacity dark:bg-stone-950/80"
            onClick={() => dispatch(setMobileSidebarOpen(false))}
            aria-hidden="true"
          />

          {/* Drawer Content */}
          <div className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-surface shadow-2xl">
            <div className="absolute top-4 right-4 z-10">
              <IconButton
                onClick={() => dispatch(setMobileSidebarOpen(false))}
                label="Tutup navigasi"
                size="sm"
                variant="ghost"
                className="bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300"
              >
                <X className="h-5 w-5" />
              </IconButton>
            </div>
            <Sidebar onCloseMobile={() => dispatch(setMobileSidebarOpen(false))} />
          </div>
        </div>
      )}

      {/* The rail widens over the page on hover or keyboard focus (index.css); the page never reflows. */}
      <aside
        className="app-rail hidden h-screen w-60 shrink-0 lg:sticky lg:top-0 lg:block"
        data-rail={!sidebarPinned && !needsFullSidebar}
      >
        <div className="app-rail-panel h-full w-60 overflow-hidden border-r border-stone-200/80 bg-white dark:border-stone-800/80 dark:bg-[#141413]">
          <Sidebar
            isPinned={sidebarPinned}
            onTogglePin={needsFullSidebar ? undefined : toggleSidebarPinned}
          />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          onToggleMobileSidebar={() => dispatch(setMobileSidebarOpen(true))}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          userEmail={userEmail}
          onLogout={handleLogout}
        />

        <main className="mx-auto w-full min-w-0 max-w-[1440px] flex-1 px-4 py-5 sm:px-8 sm:py-6 lg:px-10 lg:py-8">
          <ErrorBoundary key={location.pathname} resetKey={location.search}>
            {children}
          </ErrorBoundary>
        </main>
        <GlobalSnackbarHost />
        <SessionTimeoutModal />
        <RoleOnboardingModal
          isOpen={showOnboardingModal}
          onClose={() => dispatch(setShowOnboardingModal(false))}
        />
        <CommandPaletteModal
          isOpen={isCommandPaletteOpen}
          onClose={() => setIsCommandPaletteOpen(false)}
          activeRole={activeRole}
          tasks={loadedTasks}
          activeWorkspaceId={activeWorkspaceId}
          onNavigate={(path) => navigate(path)}
        />
      </div>
    </div>
  );
};

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => (
  <AppLayoutContent>{children}</AppLayoutContent>
);
