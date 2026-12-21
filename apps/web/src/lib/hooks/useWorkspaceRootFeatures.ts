import { useCallback, useEffect, useRef, useState } from 'react';
import type { Task } from '@qlick/contracts';
import { taskService } from '../api/taskService';

/** The API caps one page at 100 rows; 50 pages keep a runaway loop bounded (5.000 Features). */
const PAGE_SIZE = 100;
const MAX_PAGES = 50;
const MAX_CONCURRENT_PAGES = 4;

export interface WorkspaceRootFeaturesState {
  tasks: Task[];
  total: number;
  isLoading: boolean;
  error: string | null;
}

/**
 * Every root Feature of a Workspace, read from the authenticated task list API (UX-OWNER-NAV).
 * Page 1 discovers `total`, then remaining pages load in bounded parallel waves so large
 * Workspaces avoid a strict sequential waterfall. Kept local so it never replaces Task Hub state.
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

    const fetchPage = (page: number) =>
      taskService.listTasks(workspaceId, {
        rootOnly: true,
        includeSubtaskSummary: true,
        limit: PAGE_SIZE,
        page,
      });

    void (async () => {
      try {
        const firstPage = await fetchPage(1);
        if (requestId !== requestIdRef.current) return;

        const total = firstPage.total;
        const collected: Task[] = [...firstPage.tasks];
        const totalPages = Math.min(MAX_PAGES, Math.ceil(total / PAGE_SIZE));

        if (firstPage.tasks.length === PAGE_SIZE && totalPages > 1) {
          for (let start = 2; start <= totalPages; start += MAX_CONCURRENT_PAGES) {
            const pages: number[] = [];
            for (
              let page = start;
              page < start + MAX_CONCURRENT_PAGES && page <= totalPages;
              page += 1
            ) {
              pages.push(page);
            }
            const responses = await Promise.all(pages.map(fetchPage));
            if (requestId !== requestIdRef.current) return;
            for (const response of responses) {
              collected.push(...response.tasks);
            }
            if (
              responses.some((response) => response.tasks.length < PAGE_SIZE) ||
              collected.length >= total
            ) {
              break;
            }
          }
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

    return () => {
      requestIdRef.current += 1;
    };
  }, [workspaceId, reloadToken]);

  return { ...state, reload };
}
