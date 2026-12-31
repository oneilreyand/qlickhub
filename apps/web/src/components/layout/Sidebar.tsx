import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getWorkPageOrigin } from '../../lib/utils/sectionLabel';
import {
  Component,
  ShieldCheck,
  LayoutDashboard,
  Layers,
  Building2,
  UserRoundCheck,
  UsersRound,
  CheckSquare,
  BookOpen,
  Crown,
  MessageSquareWarning,
  Bug,
  Rocket,
  Folder,
  Pin,
  PinOff,
} from 'lucide-react';
import { useAppSelector } from '../../store/hooks';
import { useAppDispatch } from '../../store/hooks';
import { selectCurrentUserRole } from '../../store/authSlice';
import { featureVisibility } from '../../config/featureVisibility';
import {
  canReadUserTickets,
  isManagerRole,
  managesAnyWorkspace,
  normalizeRole,
  showsMyReport,
} from '../../lib/utils/navAccess';
import { patchTaskHubQueryState } from '../../lib/utils/taskHubQueryState';
import { isFeaturePath, showsFolderTree } from '../../lib/utils/sidebarRail';
import { useSlidingIndicator } from '../../lib/hooks/useSlidingIndicator';
import { IconButton } from '../ui/atoms/IconButton';
import { FolderTree } from '../ui/organisms/FolderTree';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';
import {
  archiveFolder,
  createFolder,
  fetchFolderTree,
  updateFolder,
} from '../../store/folderSlice';

interface SidebarProps {
  onCloseMobile?: () => void;
  isPinned?: boolean;
  /** Shows the pin button; omit in the phone drawer, where there is no rail. */
  onTogglePin?: () => void;
}

/**
 * Every menu says where its data comes from (UX-OWNER-NAV): the Workspace switcher above only
 * changes the "Workspace ini" group; "Semua workspace" pages read every Workspace the person may
 * see; "Kelola" holds people and settings.
 */
type NavGroup = 'workspace' | 'global' | 'manage';

interface NavItem {
  name: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  group: NavGroup;
  badge?: string;
}

const NAV_GROUP_LABELS: Record<NavGroup, string> = {
  workspace: 'Workspace ini',
  global: 'Semua workspace',
  manage: 'Kelola',
};

const NAV_GROUP_ORDER: NavGroup[] = ['workspace', 'global', 'manage'];

const navItems: NavItem[] = [
  { name: 'Beranda', path: '/work?tab=overview', icon: LayoutDashboard, group: 'workspace' },
  { name: 'Task Hub', path: '/work?tab=tasks', icon: Layers, group: 'workspace' },
  { name: 'Tugas Saya', path: '/my-tasks', icon: CheckSquare, group: 'workspace' },
  { name: 'Rilis', path: '/releases', icon: Rocket, group: 'workspace' },
  { name: 'Leader Hub', path: '/leader-hub', icon: Crown, group: 'global' },
  { name: 'Bug & Tiket', path: '/bugs', icon: Bug, group: 'global' },
  { name: 'Laporan Saya', path: '/my-report', icon: UserRoundCheck, group: 'global' },
  {
    name: 'Panduan Alur Kerja',
    path: '/user-flows',
    icon: BookOpen,
    group: 'global',
    badge: 'Panduan',
  },
  { name: 'Tim & Akses', path: '/members', icon: UsersRound, group: 'manage' },
  {
    name: 'Pengaturan Workspace',
    path: '/workspaces/settings',
    icon: Building2,
    group: 'manage',
  },
  { name: 'Galeri Komponen', path: '/components', icon: Component, group: 'manage', badge: 'Dev' },
];

/** USER-TICKETS (ADR-049): Support works only with user tickets of the active Workspace. */
const supportNavItem: NavItem = {
  name: 'Tiket User',
  path: '/tickets',
  icon: MessageSquareWarning,
  group: 'workspace',
};

export const Sidebar: React.FC<SidebarProps> = ({
  onCloseMobile,
  isPinned = false,
  onTogglePin,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { workspaces, activeWorkspaceId } = useAppSelector((state) => state.workspace);
  const {
    folders,
    selectedFolderId,
    isLoading: isFolderLoading,
    error: folderError,
  } = useAppSelector((state) => state.folder);
  const workspaceFeatureCount = useAppSelector(
    (state) =>
      state.task.tasks.filter(
        (task) => task.workspaceId === activeWorkspaceId && !task.parentTaskId,
      ).length,
  );
  const currentUserRole = useAppSelector(selectCurrentUserRole);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];
  const userRole = normalizeRole(activeWorkspace) || (currentUserRole || '').toLowerCase();
  const canAccessSettings = isManagerRole(userRole);
  // Leader Hub and Tim & Akses read every Workspace, so managing one Workspace is enough.
  const managesAny = isManagerRole(userRole) || managesAnyWorkspace(workspaces);
  // Owner/Admin start from Leader Hub; Beranda would repeat its overview (UX-OWNER-NAV).
  const showBeranda = !isManagerRole(userRole);
  // Before the Workspaces are loaded only the account role is known.
  const showMyReport = workspaces.length ? showsMyReport(workspaces) : !isManagerRole(userRole);
  // Halaman Feature dan tautan langsung Task adalah bagian dari Task Hub: Sidebar tetap
  // menampilkan folder dan menyorot menu Task Hub.
  const isFeaturePage = isFeaturePath(location.pathname);
  const showFolders = showsFolderTree(location.pathname, location.search);
  const isUnfiledSelected = new URLSearchParams(location.search).get('unfiledOnly') === 'true';

  const visibleNavItems =
    userRole === 'support'
      ? [supportNavItem]
      : navItems
          .filter((item) => {
            switch (item.path) {
              case '/work?tab=overview':
                return showBeranda;
              case '/leader-hub':
              case '/members':
                return managesAny;
              case '/my-report':
                return showMyReport;
              case '/user-flows':
                return featureVisibility.userFlowGuide;
              case '/workspaces/settings':
                return canAccessSettings;
              case '/components':
                // Developer showcase: only in development builds, never in Production.
                return userRole === 'owner' && import.meta.env.DEV;
              default:
                return true;
            }
          })
          .map((item) =>
            item.path === '/bugs' && !canReadUserTickets(userRole)
              ? { ...item, name: 'Bug' }
              : item,
          );

  const isItemActive = (item: NavItem) => {
    const searchParams = new URLSearchParams(location.search);
    const currentTab = searchParams.get('tab') || (location.pathname === '/work' ? 'overview' : '');
    const workPageOrigin = getWorkPageOrigin(location.pathname, location.state);
    const isTaskDeepLink = isFeaturePage || workPageOrigin === 'task-hub';
    const isUnder = (path: string) =>
      location.pathname === path || location.pathname.startsWith(`${path}/`);

    switch (item.path) {
      case '/work?tab=overview':
        return location.pathname === '/work' && currentTab === 'overview';
      case '/work?tab=tasks':
        return (location.pathname === '/work' && currentTab === 'tasks') || isTaskDeepLink;
      case '/my-tasks':
        return isUnder('/my-tasks') || workPageOrigin === 'my-tasks';
      case '/bugs':
        return isUnder('/bugs') || isUnder('/tickets');
      case '/releases':
        return (
          isUnder('/releases') || /^\/workspaces\/[^/]+\/releases(\/|$)/.test(location.pathname)
        );
      default:
        return isUnder(item.path);
    }
  };

  const activePath = visibleNavItems.find(isItemActive)?.path ?? '';
  const { containerRef: navRef, indicatorRef } = useSlidingIndicator<HTMLElement, HTMLDivElement>(
    activePath,
    '[aria-current="page"]',
    'y',
  );

  const renderNavItem = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = isItemActive(item);

    return (
      <Link
        key={item.path}
        to={item.path}
        onClick={onCloseMobile}
        // Active state follows isItemActive (e.g. Bug & Tiket on /tickets), not only the exact URL.
        aria-current={isActive ? 'page' : undefined}
        className={`group relative z-[1] flex min-h-[40px] items-center gap-2.5 rounded-xl px-2.5 text-xs font-medium transition-colors ${
          isActive
            ? 'bg-[#B1E743] text-[#141413] font-bold shadow-xs dark:bg-[#B1E743] dark:text-[#141413]'
            : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800/80 dark:hover:text-white'
        }`}
      >
        <div className="inline-flex h-5 w-5 shrink-0 items-center justify-center">
          <Icon
            className={`h-4 w-4 shrink-0 transition-transform motion-safe:group-hover:translate-x-0.5 ${
              isActive
                ? 'text-[#141413] dark:text-[#141413]'
                : 'text-stone-400 group-hover:text-stone-800 dark:group-hover:text-white'
            }`}
          />
        </div>

        <div className="rail-label flex min-w-0 flex-1 items-center justify-between truncate whitespace-nowrap">
          <span className="truncate">{item.name}</span>
          {item.badge && (
            <span
              className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                isActive
                  ? 'bg-[#141413]/20 text-[#141413]'
                  : 'bg-stone-100 text-stone-500 group-hover:bg-stone-200 group-hover:text-stone-800 dark:bg-stone-800 dark:text-stone-400 dark:group-hover:bg-stone-700 dark:group-hover:text-stone-200'
              }`}
            >
              {item.badge}
            </span>
          )}
        </div>
      </Link>
    );
  };

  const navGroups = NAV_GROUP_ORDER.map((group) => ({
    group,
    items: visibleNavItems.filter((item) => item.group === group),
  })).filter(({ items }) => items.length > 0);

  const handleSelectFolder = (folderId: string | null) => {
    const next = patchTaskHubQueryState(new URLSearchParams(location.search), {
      folderId,
      unfiledOnly: false,
    });
    next.set('tab', 'tasks');
    navigate(`/work?${next.toString()}`);
    onCloseMobile?.();
  };

  const handleSelectUnfiled = () => {
    const next = patchTaskHubQueryState(new URLSearchParams(location.search), {
      folderId: null,
      unfiledOnly: true,
    });
    next.set('tab', 'tasks');
    navigate(`/work?${next.toString()}`);
    onCloseMobile?.();
  };

  const handleCreateFolder = async (name: string, parentFolderId?: string) => {
    if (!activeWorkspaceId) return;
    await dispatch(
      createFolder({ workspaceId: activeWorkspaceId, input: { name, parentFolderId } }),
    ).unwrap();
  };

  const handleRenameFolder = async (folderId: string, name: string) => {
    if (!activeWorkspaceId) return;
    await dispatch(
      updateFolder({ workspaceId: activeWorkspaceId, folderId, input: { name } }),
    ).unwrap();
  };

  const handleArchiveFolder = async (folderId: string) => {
    if (!activeWorkspaceId) return;
    await dispatch(archiveFolder({ workspaceId: activeWorkspaceId, folderId })).unwrap();
  };

  return (
    <aside className="relative flex h-full w-full flex-col overflow-hidden bg-white text-stone-700 dark:bg-[#141413] dark:text-stone-300 lg:w-60">
      {/* Top Header: Matches the h-20 (80px) application header divider. */}
      <div className="shrink-0">
        <div className="flex h-20 items-center gap-2.5 border-b border-stone-100 px-3.5 dark:border-stone-800/80">
          <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#B1E743] text-[#141413] shadow-xs font-bold">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="rail-label flex flex-1 flex-col truncate whitespace-nowrap">
            <span className="text-sm font-bold tracking-tight text-stone-900 dark:text-white">
              Qlick Hub
            </span>
          </div>
          {onTogglePin && (
            <IconButton
              label="Sematkan sidebar"
              title={isPinned ? 'Lepas sematan sidebar' : 'Sematkan sidebar'}
              variant="ghost"
              aria-pressed={isPinned}
              onClick={onTogglePin}
              className="rail-label rail-pin"
            >
              {isPinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
            </IconButton>
          )}
        </div>
      </div>

      {/* Workspace selector lives in the Sidebar (ADR-035). */}
      <div className="shrink-0 px-2 pt-4">
        <WorkspaceSwitcher onNavigate={onCloseMobile} />
      </div>

      {/* Navigation and folder tree share one scroll area so short screens keep every item reachable. */}
      <div className="flex-1 overflow-y-auto overscroll-contain py-4">
        <nav ref={navRef} className="relative space-y-1.5 px-2" aria-label="Navigasi utama">
          {navGroups.map(({ group, items }, index) => (
            <div
              key={group}
              role="group"
              aria-labelledby={userRole === 'support' ? undefined : `nav-group-${group}`}
              className="space-y-1.5"
            >
              {userRole !== 'support' && (
                <div
                  id={`nav-group-${group}`}
                  className={`rail-label whitespace-nowrap px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 ${
                    index === 0 ? '' : 'pt-4'
                  }`}
                >
                  {NAV_GROUP_LABELS[group]}
                </div>
              )}
              {items.map(renderNavItem)}
            </div>
          ))}
          {/* Behind the links (they carry z-[1]); !mt-0 keeps it out of the list spacing. */}
          <div
            ref={indicatorRef}
            aria-hidden="true"
            className="slide-indicator rail-indicator inset-x-2 top-0 !mt-0 rounded-xl bg-[#B1E743] shadow-xs dark:bg-[#B1E743]"
          />
        </nav>
        {showFolders && (
          <div className="relative mt-4 border-t border-stone-100 pt-4 dark:border-stone-800/80">
            {/* On the rail only this icon hints at the folders. */}
            <Folder
              className="rail-hint pointer-events-none absolute left-5 top-4 h-4 w-4 text-stone-400"
              aria-hidden="true"
            />
            <div className="rail-label px-3">
              <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-[0.14em] text-stone-400 dark:text-stone-500">
                Folder workspace
              </p>
              <div className="pr-0.5">
                <FolderTree
                  folders={folders}
                  selectedFolderId={selectedFolderId || null}
                  isUnfiledSelected={isUnfiledSelected}
                  // Jumlah berasal dari daftar Task Hub; di halaman Feature yang dibuka langsung
                  // daftar itu belum dimuat, jadi angka disembunyikan daripada menampilkan 0.
                  totalTasks={
                    isFeaturePage && workspaceFeatureCount === 0 ? undefined : workspaceFeatureCount
                  }
                  isLoading={isFolderLoading}
                  error={folderError}
                  userRole={activeWorkspace?.role}
                  onSelectFolder={handleSelectFolder}
                  onSelectUnfiled={handleSelectUnfiled}
                  onCreateFolder={handleCreateFolder}
                  onRenameFolder={handleRenameFolder}
                  onArchiveFolder={handleArchiveFolder}
                  onRetry={() => activeWorkspaceId && dispatch(fetchFolderTree(activeWorkspaceId))}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
