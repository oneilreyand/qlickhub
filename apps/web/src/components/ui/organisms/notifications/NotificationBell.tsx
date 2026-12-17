import React, { useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { InAppNotification } from '@qlick/contracts';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import {
  markNotificationAsReadThunk,
  markAllNotificationsAsReadThunk,
  clearInAppNotificationsThunk,
} from '../../../../store/uiSlice';
import { useDismissableLayer } from '../../../../hooks/useDismissableLayer';
import { useFcmNotifications } from '../../../../hooks/useFcmNotifications';
import { IconButton } from '../../atoms/IconButton';
import { NotificationDropdown } from './NotificationDropdown';
import { getBugWorkPath } from '../../../../lib/utils/taskRoutes';

interface NotificationBellProps {
  className?: string;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ className = '' }) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);

  const activeWorkspaceId = useAppSelector((state) => state.workspace.activeWorkspaceId);
  const inAppNotifications = useAppSelector((state) => state.ui.inAppNotifications || []);
  const isNotificationsLoading = useAppSelector((state) => state.ui.isNotificationsLoading);

  const {
    permission: fcmPermission,
    requestPermission: requestFcmPermission,
    isRegistering: isFcmRegistering,
    registrationStatus: fcmRegistrationStatus,
    registrationError: fcmRegistrationError,
  } = useFcmNotifications();

  useDismissableLayer(notificationRef, showNotifications, () => setShowNotifications(false));

  const unreadCount = inAppNotifications.filter((n) => !n.isRead).length;

  const handleNotificationClick = (notif: InAppNotification) => {
    dispatch(markNotificationAsReadThunk(notif.id));
    const returnState = { state: { returnTo: `${location.pathname}${location.search}` } };
    if (notif.bugId) {
      // E2E-SDLC-FLOW P6: a Bug notification opens the Bug work page.
      navigate(getBugWorkPath(notif.bugId), returnState);
    } else if (notif.taskId) {
      // Open the task through its deep link so it works even when the task is not in the
      // current My Tasks list; closing the drawer returns to where the user was.
      navigate(`/projects/${notif.workspaceId}/tasks/${notif.taskId}`, returnState);
    }
    setShowNotifications(false);
  };

  const handleMarkAllAsRead = () => {
    dispatch(markAllNotificationsAsReadThunk(activeWorkspaceId || undefined));
  };

  const handleClearAll = () => {
    dispatch(clearInAppNotificationsThunk(activeWorkspaceId || undefined));
  };

  return (
    <div className={`relative ${className}`} ref={notificationRef}>
      <IconButton
        label="Notifikasi"
        size="sm"
        onClick={() => setShowNotifications(!showNotifications)}
        className="relative rounded-full"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B1E743] px-1 text-[10px] font-extrabold text-[#141413] ring-2 ring-white dark:ring-stone-900">
            {unreadCount}
          </span>
        )}
      </IconButton>

      {showNotifications && (
        <NotificationDropdown
          notifications={inAppNotifications}
          unreadCount={unreadCount}
          isLoading={isNotificationsLoading}
          fcmPermission={fcmPermission}
          isFcmRegistering={isFcmRegistering}
          fcmRegistrationStatus={fcmRegistrationStatus}
          fcmRegistrationError={fcmRegistrationError}
          onRequestFcmPermission={requestFcmPermission}
          onMarkAllAsRead={handleMarkAllAsRead}
          onClearAll={handleClearAll}
          onNotificationClick={handleNotificationClick}
          onClose={() => setShowNotifications(false)}
        />
      )}
    </div>
  );
};
