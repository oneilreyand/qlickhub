import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { fetchInAppNotifications } from '../../../store/uiSlice';
import { useRealtimeEvents } from '../../../hooks/useRealtimeEvents';

export const NOTIFICATION_POLL_INTERVAL_MS = 60_000;

export function useNotifications(workspaceId?: string) {
  const dispatch = useAppDispatch();
  const inAppNotifications = useAppSelector((state) => state.ui.inAppNotifications || []);
  const unreadCount = useAppSelector((state) => state.ui.unreadNotificationCount);
  const isLoading = useAppSelector((state) => state.ui.isNotificationsLoading);

  // Connect SSE realtime event stream for notifications
  useRealtimeEvents({ workspaceId });

  useEffect(() => {
    const fetchNow = () => {
      dispatch(fetchInAppNotifications(workspaceId ? { workspaceId } : {}));
    };

    // Deadline reminders are created by the scheduled server job (ADR-040), not by the browser.
    fetchNow();

    // Periodic fallback sync every 60s while the tab is visible; refresh immediately on return.
    const interval = setInterval(() => {
      if (
        workspaceId &&
        (typeof document === 'undefined' || document.visibilityState === 'visible')
      ) {
        dispatch(fetchInAppNotifications({ workspaceId }));
      }
    }, NOTIFICATION_POLL_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (workspaceId && document.visibilityState === 'visible') {
        dispatch(fetchInAppNotifications({ workspaceId }));
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      clearInterval(interval);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [dispatch, workspaceId]);

  return {
    notifications: inAppNotifications,
    unreadCount,
    isLoading,
  };
}
