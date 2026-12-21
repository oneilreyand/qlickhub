import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Task } from '@qlick/contracts';
import { useWorkspaceRootFeatures } from '../useWorkspaceRootFeatures';

const taskServiceMocks = vi.hoisted(() => ({
  listTasks: vi.fn(),
}));

vi.mock('../../api/taskService', () => ({
  taskService: taskServiceMocks,
}));

function makeTasks(page: number, count: number): Task[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${page}-t${idx + 1}`,
    title: `Task ${page}-${idx + 1}`,
  })) as Task[];
}

describe('useWorkspaceRootFeatures (PERF-FE-POLL-PAGINATION)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches only page 1 when total fits within one page', async () => {
    taskServiceMocks.listTasks.mockResolvedValue({
      tasks: makeTasks(1, 20),
      total: 20,
      page: 1,
      limit: 100,
    });

    const { result } = renderHook(() => useWorkspaceRootFeatures('ws-1'));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(taskServiceMocks.listTasks).toHaveBeenCalledTimes(1);
    expect(result.current.tasks).toHaveLength(20);
    expect(result.current.total).toBe(20);
  });

  it('loads pages 2..N in bounded parallel waves and preserves page order', async () => {
    let inFlight = 0;
    let peakInFlight = 0;

    taskServiceMocks.listTasks.mockImplementation(
      async (_workspaceId: string, query: { page: number }) => {
        if (query.page > 1) {
          inFlight += 1;
          peakInFlight = Math.max(peakInFlight, inFlight);
          await new Promise((resolve) => setTimeout(resolve, 15));
          inFlight -= 1;
        }
        const count = query.page === 6 ? 25 : 100;
        return {
          tasks: makeTasks(query.page, count),
          total: 525,
          page: query.page,
          limit: 100,
        };
      },
    );

    const { result } = renderHook(() => useWorkspaceRootFeatures('ws-1'));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(taskServiceMocks.listTasks).toHaveBeenCalledTimes(6);
    expect(peakInFlight).toBe(4);
    expect(result.current.tasks).toHaveLength(525);
    expect(result.current.tasks[0].id).toBe('p1-t1');
    expect(result.current.tasks[100].id).toBe('p2-t1');
    expect(result.current.tasks[500].id).toBe('p6-t1');
    expect(result.current.tasks[524].id).toBe('p6-t25');
  });

  it('ignores stale responses when workspace changes before waves complete', async () => {
    let resolveFirstPage!: (value: unknown) => void;
    taskServiceMocks.listTasks.mockImplementation((workspaceId: string) => {
      if (workspaceId === 'ws-old') {
        return new Promise((resolve) => {
          resolveFirstPage = resolve;
        });
      }
      return Promise.resolve({
        tasks: makeTasks(1, 3),
        total: 3,
        page: 1,
        limit: 100,
      });
    });

    const { result, rerender } = renderHook(
      ({ wsId }: { wsId: string }) => useWorkspaceRootFeatures(wsId),
      { initialProps: { wsId: 'ws-old' } },
    );

    rerender({ wsId: 'ws-new' });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.tasks).toHaveLength(3);

    resolveFirstPage({ tasks: makeTasks(1, 10), total: 10, page: 1, limit: 100 });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(result.current.tasks).toHaveLength(3);
  });
});
