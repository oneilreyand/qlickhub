import { afterEach, describe, expect, it, vi } from 'vitest';
import { readSidebarPinned, showsFolderTree, writeSidebarPinned } from '../sidebarRail';

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('sidebarRail', () => {
  it('keeps the full Sidebar only on pages with the folder tree', () => {
    expect(showsFolderTree('/work', '?tab=tasks')).toBe(true);
    expect(showsFolderTree('/work/features/feat-1', '')).toBe(true);
    expect(showsFolderTree('/projects/p-1/tasks/t-1', '')).toBe(true);
    expect(showsFolderTree('/work', '?tab=overview')).toBe(false);
    expect(showsFolderTree('/my-tasks', '')).toBe(false);
  });

  it('remembers the pin and survives blocked browser storage', () => {
    expect(readSidebarPinned()).toBe(false);
    writeSidebarPinned(true);
    expect(readSidebarPinned()).toBe(true);

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(readSidebarPinned()).toBe(false);
    expect(() => writeSidebarPinned(true)).not.toThrow();
  });
});
