const SIDEBAR_PINNED_KEY = 'qlick_sidebar_pinned';

/** Feature pages and direct Task links belong to Task Hub. */
export function isFeaturePath(pathname: string): boolean {
  return (
    /^\/work\/features\/[^/]+$/.test(pathname) || /^\/projects\/[^/]+\/tasks\/[^/]+$/.test(pathname)
  );
}

/** Pages where the Sidebar shows the folder tree, so it stays open instead of becoming a rail. */
export function showsFolderTree(pathname: string, search: string): boolean {
  const isTaskHub = pathname === '/work' && new URLSearchParams(search).get('tab') === 'tasks';
  return isTaskHub || isFeaturePath(pathname);
}

export function readSidebarPinned(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_PINNED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function writeSidebarPinned(pinned: boolean): void {
  try {
    window.localStorage.setItem(SIDEBAR_PINNED_KEY, String(pinned));
  } catch {
    // The choice still works for this visit when browser storage is unavailable.
  }
}
