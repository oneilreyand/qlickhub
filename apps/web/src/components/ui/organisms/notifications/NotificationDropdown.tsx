import React, { useState, useMemo } from 'react';
import { Bell, CheckCheck, Trash2, Sparkles, ExternalLink } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { InAppNotification } from '@qlick/contracts';
import type { FcmRegistrationStatus } from '../../../../hooks/useFcmNotifications';
import { Button } from '../../atoms/Button';
import { IconButton } from '../../atoms/IconButton';
import { LoadingSpinner } from '../../atoms/LoadingSpinner';
import { NotificationItem } from '../../molecules/notifications/NotificationItem';

interface NotificationDropdownProps {
  notifications: InAppNotification[];
  unreadCount: number;
  isLoading: boolean;
  fcmPermission: NotificationPermission | 'default';
  isFcmRegistering: boolean;
  fcmRegistrationStatus: FcmRegistrationStatus;
  fcmRegistrationError: string | null;
  onRequestFcmPermission: () => void;
  onMarkAllAsRead: () => void;
  onClearAll: () => void;
  onNotificationClick: (notif: InAppNotification) => void;
  onClose: () => void;
}

export const NotificationDropdown: React.FC<NotificationDropdownProps> = ({
  notifications,
  unreadCount,
  isLoading,
  fcmPermission,
  isFcmRegistering,
  fcmRegistrationStatus,
  fcmRegistrationError,
  onRequestFcmPermission,
  onMarkAllAsRead,
  onClearAll,
  onNotificationClick,
  onClose,
}) => {
  const navigate = useNavigate();
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread' | 'mentions' | 'deadlines'>(
    'all',
  );

  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (notifFilter === 'unread') return !n.isRead;
      if (notifFilter === 'mentions') return n.type === 'mention' || n.type === 'discussion';
      if (notifFilter === 'deadlines') return n.type === 'deadline';
      return true;
    });
  }, [notifications, notifFilter]);

  return (
    <div className="absolute right-0 mt-2 w-88 sm:w-96 rounded-2xl border border-stone-200 bg-white p-4 shadow-2xl ring-1 ring-stone-900/5 z-30 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100">
      {/* Header Bar */}
      <div className="flex items-center justify-between border-b border-stone-100 pb-3 dark:border-stone-800">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">Notifikasi Tim</h3>
          {unreadCount > 0 && (
            <span className="rounded-full bg-[#B1E743] px-2 py-0.5 text-[11px] font-extrabold text-[#141413]">
              {unreadCount} Baru
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {unreadCount > 0 && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={onMarkAllAsRead}
              leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
              className="min-h-[32px] rounded-lg px-2.5 py-1 text-xs"
              title="Tandai semua sudah dibaca"
              aria-label="Tandai semua notifikasi sudah dibaca"
            >
              Baca semua
            </Button>
          )}
          {notifications.length > 0 && (
            <IconButton
              label="Hapus semua notifikasi"
              size="sm"
              variant="ghost"
              onClick={onClearAll}
              className="h-8 w-8 rounded-lg text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </IconButton>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 pt-2 pb-1 border-b border-stone-100 dark:border-stone-800 overflow-x-auto scrollbar-none">
        {[
          { id: 'all', label: `Semua (${notifications.length})` },
          { id: 'unread', label: `Belum Dibaca (${unreadCount})` },
          { id: 'mentions', label: 'Sebutan' },
          { id: 'deadlines', label: 'Tenggat' },
        ].map((tab) => {
          const isActive = notifFilter === tab.id;
          return (
            <Button
              key={tab.id}
              type="button"
              size="sm"
              variant={isActive ? 'primary' : 'ghost'}
              onClick={() => setNotifFilter(tab.id as typeof notifFilter)}
              className={`min-h-[32px] shrink-0 rounded-lg px-3 py-1.5 text-xs ${
                isActive ? 'font-extrabold' : 'font-bold'
              }`}
            >
              {tab.label}
            </Button>
          );
        })}
      </div>

      {/* FCM Push Notification Status / Prompt Banner */}
      {fcmRegistrationStatus === 'installation_required' && (
        <div className="my-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-start gap-2">
            <Bell className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span className="text-[11px] font-medium leading-tight">
              Di iPhone, tambahkan Qlick Hub ke Layar Utama lalu buka dari ikon tersebut untuk
              mengaktifkan notifikasi.
            </span>
          </div>
        </div>
      )}

      {fcmRegistrationStatus === 'denied' && (
        <div className="my-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] font-medium leading-tight text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
          Izin notifikasi diblokir. Aktifkan kembali melalui pengaturan situs Chrome atau pengaturan
          notifikasi perangkat.
        </div>
      )}

      {fcmRegistrationStatus === 'unsupported' && (
        <div className="my-2 rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-[11px] font-medium leading-tight text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
          Web Push tidak tersedia. Gunakan HTTPS dan browser yang mendukung notifikasi serta service
          worker.
        </div>
      )}

      {fcmRegistrationStatus === 'error' && (
        <div className="my-2 flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <span className="text-[11px] font-medium leading-tight">
            {fcmRegistrationError || 'Perangkat belum berhasil didaftarkan untuk Web Push.'}
          </span>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            onClick={onRequestFcmPermission}
            disabled={isFcmRegistering || fcmPermission !== 'granted'}
            className="shrink-0 rounded-lg px-3 py-1 text-[10px] font-bold"
          >
            Coba lagi
          </Button>
        </div>
      )}

      {fcmRegistrationStatus === 'registered' && (
        <div className="flex items-center px-1 py-1.5 border-b border-stone-100 dark:border-stone-800 text-[10px]">
          <span className="flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            FCM Push Aktif
          </span>
        </div>
      )}

      {/* Notification List */}
      <div className="mt-2 max-h-80 overflow-y-auto space-y-1.5 scrollbar-thin">
        {isLoading && notifications.length === 0 ? (
          <div className="py-8 flex flex-col items-center justify-center gap-2 text-center text-xs text-stone-400">
            <LoadingSpinner size="sm" variant="stone" />
            <p className="text-[11px]">Memuat notifikasi...</p>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="py-8 text-center text-xs text-stone-400 space-y-1">
            <Sparkles className="mx-auto h-6 w-6 text-stone-300 dark:text-stone-600" />
            <p className="font-semibold text-stone-600 dark:text-stone-300">Semua sudah beres!</p>
            <p className="text-[11px]">Tidak ada notifikasi pada filter ini.</p>
          </div>
        ) : (
          filteredNotifications.map((notif) => (
            <NotificationItem key={notif.id} notification={notif} onClick={onNotificationClick} />
          ))
        )}
      </div>

      {/* Footer */}
      <div className="mt-3 pt-2.5 border-t border-stone-100 dark:border-stone-800 flex justify-between items-center text-xs">
        <Button
          type="button"
          size="sm"
          variant="link"
          onClick={() => {
            navigate('/my-tasks');
            onClose();
          }}
          rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
          className="font-bold text-stone-700 hover:text-stone-950 dark:text-[#B1E743] dark:hover:text-[#B1E743]/80"
        >
          Buka Tugas Saya
        </Button>
        <span className="text-stone-500 dark:text-stone-400 text-[11px]">Pusat Kolaborasi</span>
      </div>
    </div>
  );
};
