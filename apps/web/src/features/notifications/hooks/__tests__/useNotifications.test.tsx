import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NOTIFICATION_POLL_INTERVAL_MS, useNotifications } from '../useNotifications';

const mocks = vi.hoisted(() => ({
  dispatch: vi.fn(),
  fetchInAppNotifications: vi.fn((payload: unknown) => ({
    type: 'ui/fetchInAppNotifications',
    payload,
  })),
  useRealtimeEvents: vi.fn(),
}));

vi.mock('../../../../store/hooks', () => ({
  useAppDispatch: () => mocks.dispatch,
  useAppSelector: (selector: (state: unknown) => unknown) =>
    selector({
      ui: {
        inAppNotifications: [],
        unreadNotificationCount: 0,
        isNotificationsLoading: false,
      },
    }),
}));

vi.mock('../../../../store/uiSlice', () => ({
  fetchInAppNotifications: (payload: unknown) => mocks.fetchInAppNotifications(payload),
}));

vi.mock('../../../../hooks/useRealtimeEvents', () => ({
  useRealtimeEvents: (opts: unknown) => mocks.useRealtimeEvents(opts),
}));

function setVisibilityState(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: state,
  });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('useNotifications (PERF-FE-POLL-PAGINATION)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    setVisibilityState('visible');
  });

  afterEach(() => {
    vi.useRealTimers();
    setVisibilityState('visible');
  });

  it('polls every 60s when visible, pauses while hidden, and refreshes immediately on return', () => {
    const { unmount } = renderHook(() => useNotifications('ws-1'));
    expect(NOTIFICATION_POLL_INTERVAL_MS).toBe(60_000);
    expect(mocks.fetchInAppNotifications).toHaveBeenCalledTimes(1);
    expect(mocks.fetchInAppNotifications).toHaveBeenLastCalledWith({ workspaceId: 'ws-1' });

    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(mocks.fetchInAppNotifications).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(mocks.fetchInAppNotifications).toHaveBeenCalledTimes(2);

    act(() => {
      setVisibilityState('hidden');
      vi.advanceTimersByTime(180_000);
    });
    expect(mocks.fetchInAppNotifications).toHaveBeenCalledTimes(2);

    act(() => {
      setVisibilityState('visible');
    });
    expect(mocks.fetchInAppNotifications).toHaveBeenCalledTimes(3);

    unmount();
    act(() => {
      vi.advanceTimersByTime(120_000);
      setVisibilityState('visible');
    });
    expect(mocks.fetchInAppNotifications).toHaveBeenCalledTimes(3);
  });
});
