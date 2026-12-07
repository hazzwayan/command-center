import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  CheckSquare,
  BookOpenCheck,
  FolderKanban,
  AlertCircle,
  Clock,
  Sparkles,
  ExternalLink,
  X,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  realtimeNotificationEngine,
  CommandCenterNotification,
  NotificationCategory,
} from '../../lib/realtimeNotifications';
import { NavigationMenu } from '../../types';

interface NotificationCenterPopoverProps {
  onNavigateMenu?: (menu: NavigationMenu, entityId?: string) => void;
}

export const NotificationCenterPopover: React.FC<NotificationCenterPopoverProps> = ({
  onNavigateMenu,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<CommandCenterNotification[]>(() =>
    realtimeNotificationEngine.getNotifications()
  );
  const [activeFilter, setActiveFilter] = useState<'all' | NotificationCategory>('all');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsub = realtimeNotificationEngine.subscribe((items) => {
      setNotifications(items);
    });
    return unsub;
  }, []);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const filteredNotifications = notifications.filter((n) => {
    if (activeFilter === 'all') return true;
    return n.category === activeFilter;
  });

  const formatRelativeTime = (timestamp: number) => {
    const diff = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
    if (diff < 60) return 'Baru saja';
    if (diff < 3600) return `${Math.floor(diff / 60)} mnt lalu`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
    return `${Math.floor(diff / 86400)} hari lalu`;
  };

  const getCategoryIcon = (category: NotificationCategory, severity: string) => {
    switch (category) {
      case 'tasks':
        return <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />;
      case 'kajian':
        return <BookOpenCheck className="w-3.5 h-3.5 text-purple-400" />;
      case 'projects':
        return <FolderKanban className="w-3.5 h-3.5 text-blue-400" />;
      default:
        return severity === 'urgent' ? (
          <AlertCircle className="w-3.5 h-3.5 text-[#FF6363]" />
        ) : (
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
        );
    }
  };

  const handleItemClick = (notif: CommandCenterNotification) => {
    realtimeNotificationEngine.markAsRead(notif.id);
    if (notif.actionMenu && onNavigateMenu) {
      onNavigateMenu(notif.actionMenu, notif.entityId);
      setIsOpen(false);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      {/* Trigger Bell Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Pusat Notifikasi Realtime"
        className={`relative p-2 rounded-xl border transition-all cursor-pointer flex items-center justify-center ${
          isOpen
            ? 'bg-slate-200 dark:bg-white/[0.1] border-slate-300 dark:border-white/[0.2] text-slate-900 dark:text-white'
            : 'bg-slate-100 hover:bg-slate-200/90 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-zinc-300'
        }`}
        title={`Notifikasi Real-Time (${unreadCount} belum dibaca)`}
      >
        <Bell className="w-4 h-4 text-slate-700 dark:text-zinc-300" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gradient-to-r from-[#FF6363] to-rose-600 px-1 text-[9px] font-bold text-white shadow-sm ring-2 ring-white dark:ring-[#0B0C0E] animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Card */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-[340px] sm:w-[400px] max-w-[90vw] bg-white dark:bg-[#12131A] border border-slate-200 dark:border-white/[0.12] rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.25)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.8)] z-50 overflow-hidden flex flex-col backdrop-blur-2xl modal-enter">
          {/* Header */}
          <div className="p-3.5 border-b border-slate-200/90 dark:border-white/[0.08] flex items-center justify-between gap-2 bg-slate-50/60 dark:bg-white/[0.02]">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#FF6363]/10 border border-[#FF6363]/20 flex items-center justify-center text-[#FF6363]">
                <Bell className="w-3.5 h-3.5" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-1.5">
                  <span>Pusat Notifikasi</span>
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-[#FF6363]/15 text-[#FF6363]">
                      {unreadCount} baru
                    </span>
                  )}
                </h3>
                <span className="text-[10px] text-slate-500 dark:text-zinc-400">
                  Supabase Realtime &amp; Deteksi Deadline
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => realtimeNotificationEngine.markAllAsRead()}
                  className="p-1.5 text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.06] rounded-lg transition-colors text-[11px] flex items-center gap-1 cursor-pointer"
                  title="Tandai semua dibaca"
                >
                  <CheckCheck className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="hidden sm:inline">Dibaca</span>
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={() => realtimeNotificationEngine.clearAll()}
                  className="p-1.5 text-slate-500 hover:text-rose-500 dark:text-zinc-400 dark:hover:text-rose-400 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer"
                  title="Bersihkan riwayat notifikasi"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:text-zinc-500 dark:hover:text-zinc-300 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.04]"
                aria-label="Tutup"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1 p-2 border-b border-slate-200/70 dark:border-white/[0.06] bg-slate-100/50 dark:bg-black/20 text-xs overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeFilter === 'all'
                  ? 'bg-white dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-sm border border-slate-200/80 dark:border-white/[0.15]'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
              }`}
            >
              Semua ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('tasks')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeFilter === 'tasks'
                  ? 'bg-white dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-sm border border-slate-200/80 dark:border-white/[0.15]'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
              }`}
            >
              Tugas
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('kajian')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeFilter === 'kajian'
                  ? 'bg-white dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-sm border border-slate-200/80 dark:border-white/[0.15]'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
              }`}
            >
              Kajian Mudir
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('projects')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeFilter === 'projects'
                  ? 'bg-white dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-sm border border-slate-200/80 dark:border-white/[0.15]'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
              }`}
            >
              Proyek
            </button>
          </div>

          {/* List of Notifications */}
          <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.04]">
            {filteredNotifications.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] flex items-center justify-center mx-auto text-slate-400 dark:text-zinc-500">
                  <Check className="w-5 h-5 text-emerald-500" />
                </div>
                <h4 className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                  Semua Terkendali
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-zinc-500 max-w-[240px] mx-auto">
                  Belum ada notifikasi baru untuk kategori ini. Sistem terus memantau Supabase secara real-time.
                </p>
              </div>
            ) : (
              filteredNotifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => handleItemClick(notif)}
                  className={`p-3.5 flex items-start gap-3 transition-colors cursor-pointer group ${
                    notif.read
                      ? 'bg-transparent hover:bg-slate-50 dark:hover:bg-white/[0.02] opacity-80 hover:opacity-100'
                      : 'bg-slate-50/80 dark:bg-white/[0.03] hover:bg-slate-100/90 dark:hover:bg-white/[0.05]'
                  }`}
                >
                  {/* Category Icon */}
                  <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-105 transition-transform">
                    {getCategoryIcon(notif.category, notif.severity)}
                  </div>

                  {/* Body */}
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate flex items-center gap-1.5">
                        {!notif.read && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#FF6363] shrink-0" />
                        )}
                        <span>{notif.title}</span>
                      </span>
                      <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-mono shrink-0 whitespace-nowrap">
                        {formatRelativeTime(notif.timestamp)}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                      {notif.message}
                    </p>

                    {notif.actionMenu && (
                      <div className="pt-1 flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400 group-hover:underline">
                        <span>{notif.actionLabel || 'Buka Rincian'}</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="p-2 px-3 border-t border-slate-200/90 dark:border-white/[0.08] bg-slate-50/60 dark:bg-black/40 flex items-center justify-between text-[10px] text-slate-500 dark:text-zinc-500 font-mono">
            <span>Live Sync: Supabase Realtime</span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Terkoneksi</span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
