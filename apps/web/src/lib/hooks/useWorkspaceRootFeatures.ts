import { useCallback, useEffect, useRef, useState } from 'react';
import type { Task } from '@qlick/contracts';
import { taskService } from '../api/taskService';

/** The API caps one page at 100 rows; 50 pages keep a runaway loop bounded (5.000 Features). */
const PAGE_SIZE = 100;
const MAX_PAGES = 50;

export interface WorkspaceRootFeaturesState {
  tasks: Task[];
  total: number;
  isLoading: boolean;
  error: string | null;
}

/**
 * Every root Feature of a Workspace, read page by page from the authenticated task list API
 * (UX-OWNER-NAV). Beranda counts from this complete list instead of the first 100 rows, and keeps
 * it local so it never replaces the Task Hub list in the shared store.
 */
export function useWorkspaceRootFeatures(workspaceId: string | null | undefined) {
  const [state, setState] = useState<WorkspaceRootFeaturesState>({
    tasks: [],
    total: 0,
    isLoading: Boolean(workspaceId),
    error: null,
  });
  const [reloadToken, setReloadToken] = useState(0);
  const requestIdRef = useRef(0);
  const reload = useCallback(() => setReloadToken((value) => value + 1), []);

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    if (!workspaceId) {
      setState({ tasks: [], total: 0, isLoading: false, error: null });
      return;
    }
    setState((current) => ({ ...current, isLoading: true, error: null }));

    void (async () => {
      try {
        const collected: Task[] = [];
        let total = 0;
        for (let page = 1; page <= MAX_PAGES; page += 1) {
          const response = await taskService.listTasks(workspaceId, {
            rootOnly: true,
            includeSubtaskSummary: true,
            limit: PAGE_SIZE,
            page,
          });
          total = response.total;
          collected.push(...response.tasks);
          if (response.tasks.length < PAGE_SIZE || collected.length >= total) break;
        }
        if (requestId !== requestIdRef.current) return;
        setState({ tasks: collected, total, isLoading: false, error: null });
      } catch (error) {
        if (requestId !== requestIdRef.current) return;
        setState({
          tasks: [],
          total: 0,
          isLoading: false,
          error: error instanceof Error ? error.message : 'Data Beranda gagal dimuat.',
        });
      }
    })();
  }, [workspaceId, reloadToken]);

  return { ...state, reload };
}
