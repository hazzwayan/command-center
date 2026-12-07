import React, { useState, useEffect, useRef } from 'react';
import {
  Menu,
  Search,
  Plus,
  Clock,
  Bell,
  Sparkles,
  Database,
  Settings,
  LogOut,
  CheckSquare,
  BookOpenCheck,
  GraduationCap,
  FileText,
  FolderKanban,
  Target,
  ChevronDown,
  X,
  AlertCircle,
  Command,
  MessageSquare,
  Wallet,
  Sun,
  Moon,
  Eye,
} from 'lucide-react';
import { NavigationMenu, AppProfile, Task, KajianMudir } from '../../types';
import { formatIndonesianDate, formatTimeWIB, getTodayDateString, formatHijriDate } from '../../lib/utils';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { ThemeMode } from '../../lib/theme';
import { NotificationCenterPopover } from '../notifications/NotificationCenterPopover';

interface TopbarProps {
  currentMenu: NavigationMenu;
  onOpenMobile: () => void;
  profile: AppProfile;
  supabaseConnected: boolean;
  onOpenSettings: (tab?: 'whatsapp' | 'telegram' | 'tasks' | 'appearance' | 'diagnostic' | 'config' | 'notifications' | 'schema' | 'backup') => void;
  onLogout?: () => void;
  onQuickAction: (actionType: 'task' | 'kajian' | 'pelajaran' | 'note' | 'project' | 'goal' | 'keuangan') => void;
  todayTasks: Task[];
  todayKajian: KajianMudir[];
  onGlobalSearchSelect: (type: string, id: string, menu: NavigationMenu) => void;
  onOpenCommandPalette?: () => void;
  onOpenWhatsAppHub?: () => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  highContrast?: boolean;
  onToggleHighContrast?: () => void;
  onOpenAiChat?: () => void;
  onNavigateMenu?: (menu: NavigationMenu, entityId?: string) => void;
}

export const Topbar: React.FC<TopbarProps> = ({
  currentMenu,
  onOpenMobile,
  profile,
  supabaseConnected,
  onOpenSettings,
  onLogout,
  onQuickAction,
  todayTasks,
  todayKajian,
  onGlobalSearchSelect,
  onOpenCommandPalette,
  onOpenWhatsAppHub,
  theme = 'dark',
  onToggleTheme,
  highContrast = false,
  onToggleHighContrast,
  onOpenAiChat,
  onNavigateMenu,
}) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  // Update clock every 10 seconds
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotificationOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getMenuTitle = () => {
    switch (currentMenu) {
      case 'overview':
        return { title: 'Overview Markaz', desc: 'Pusat komando dan kontrol agenda' };
      case 'tasks':
        return { title: 'Task & Todos', desc: 'Manajemen aktivitas & deadline prioritas' };
      case 'kajian':
        return { title: 'Kajian Mudir', desc: 'Jadwal pekanan & catatan materi tausiyah' };
      case 'pelajaran':
        return { title: 'Jadwal Pelajaran', desc: 'Agenda halaqah tahfidz & KBM santri' };
      case 'notes':
        return { title: 'Notes & Dokumen', desc: 'Dokumentasi ide, notulensi & referensi' };
      case 'projects':
        return { title: 'Projects & Inisiatif', desc: 'Proyek strategis & roadmap' };
      case 'calendar':
        return { title: 'Kalender Terpadu', desc: 'Tampilan kalender lebar seluruh agenda' };
      case 'goals':
        return { title: 'Goals & Target', desc: 'Target rutin harian & capaian terukur' };
      case 'keuangan':
        return { title: 'Keuangan & Kas', desc: 'Manajemen mutasi kas, anggaran & kalkulasi zakat' };
      case 'mobile_network':
        return { title: 'Mobile Network & SIM Card', desc: 'Pemantauan kuota, sisa pulsa & kartu seluler realtime' };
      case 'khutbah':
        return { title: 'Bank Khutbah & Dakwah', desc: 'Bank naskah ceramah, outline & teleprompter mimbar' };
      default:
        return { title: 'Dashboard', desc: '' };
    }
  };

  const menuInfo = getMenuTitle();
  const pendingTasksToday = todayTasks.filter((t) => !t.completed);

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/80 dark:bg-[#0B0C0E]/80 backdrop-blur-2xl border-b border-slate-200/90 dark:border-white/[0.08] px-4 sm:px-6 flex items-center justify-between gap-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.5)] transition-colors duration-200">
      {/* Left: Mobile hamburger & Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobile}
          className="p-2 -ml-1 text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] rounded-xl lg:hidden transition-colors"
          aria-label="Buka Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight truncate">
              {menuInfo.title}
            </h1>
            <span className="hidden md:inline-flex text-[11px] text-slate-500 dark:text-zinc-500 font-normal">
              &bull; {menuInfo.desc}
            </span>
          </div>
        </div>
      </div>

      {/* Center/Right: Raycast Command Trigger & Actions */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Raycast Global Search Input Trigger */}
        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-100/90 hover:bg-slate-200/80 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/[0.14] text-xs text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 transition-all shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FF6363]" />
            <span className="text-slate-700 dark:text-zinc-300">Quick Capture &amp; Perintah...</span>
            <span className="raycast-kbd">⌘K</span>
          </button>
        )}

        {/* Live Hijriah & WIB Clock */}
        <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.06] text-xs text-slate-700 dark:text-zinc-300 font-mono">
          <span className="text-emerald-600 dark:text-emerald-400 font-medium">🌙 {formatHijriDate(currentTime)}</span>
          <span className="text-slate-400 dark:text-zinc-600">&bull;</span>
          <Clock className="w-3.5 h-3.5 text-[#FF6363]" />
          <span>{formatTimeWIB(currentTime)} WIB</span>
        </div>

        {/* Theme Toggle Button (Light & Dark Mode) */}
        {onToggleTheme && (
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 sm:px-2.5 sm:py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/90 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/[0.14] text-slate-700 dark:text-zinc-300 transition-all flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
            title={theme === 'dark' ? 'Beralih ke Mode Terang (Light Mode)' : 'Beralih ke Mode Gelap (Dark Mode)'}
            aria-label="Ganti Tema Tampilan"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-amber-400 hover:rotate-45 transition-transform" />
                <span className="hidden xl:inline text-xs font-medium text-zinc-200">Terang</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-indigo-600 hover:-rotate-12 transition-transform" />
                <span className="hidden xl:inline text-xs font-medium text-slate-700">Gelap</span>
              </>
            )}
          </button>
        )}

        {/* High Contrast Mode Quick Toggle (Sunlight / Outdoor Readability) */}
        {onToggleHighContrast && (
          <button
            type="button"
            onClick={onToggleHighContrast}
            className={`p-2 sm:px-2.5 sm:py-1.5 rounded-xl border transition-all flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer ${
              highContrast
                ? 'bg-amber-500 text-slate-950 font-bold border-amber-600 shadow-amber-500/25 ring-2 ring-amber-400/40'
                : 'bg-slate-100 hover:bg-slate-200/90 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/[0.14] text-slate-700 dark:text-zinc-300'
            }`}
            title={
              highContrast
                ? 'High Contrast Aktif (Klik untuk nonaktifkan)'
                : 'High Contrast Mode: Pertebal teks & hitam pekat untuk keterbacaan di bawah sinar matahari'
            }
            aria-label="Toggle High Contrast Mode"
          >
            <Eye className={`w-4 h-4 ${highContrast ? 'text-slate-950' : 'text-amber-500'}`} />
            <span className="hidden xl:inline text-xs font-semibold">
              {highContrast ? 'Kontras Tinggi' : 'Kontras'}
            </span>
          </button>
        )}

        {/* Asisten AI Chat Trigger */}
        {onOpenAiChat && (
          <button
            type="button"
            onClick={onOpenAiChat}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500/15 via-rose-500/10 to-[#FF6363]/15 hover:from-amber-500/25 hover:to-[#FF6363]/25 border border-amber-500/40 text-slate-800 dark:text-amber-200 text-xs font-semibold flex items-center gap-1.5 transition-all shadow-[0_0_15px_rgba(245,158,11,0.15)] active:scale-95 cursor-pointer"
            title="Ajak ngobrol Asisten AI Eksekutif (Gemini 3.8 Flash)"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
            <span className="hidden sm:inline">Ngobrol AI</span>
          </button>
        )}

        {/* WhatsApp Hub Trigger */}
        {onOpenWhatsAppHub && (
          <button
            type="button"
            onClick={onOpenWhatsAppHub}
            className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-semibold flex items-center gap-1.5 transition-all shadow-[0_0_15px_rgba(16,185,129,0.15)]"
            title="Buka WhatsApp Executive Hub"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden md:inline">WhatsApp Hub</span>
          </button>
        )}

        {/* Real-Time Notification Center (Supabase & Deadlines) */}
        <NotificationCenterPopover
          onNavigateMenu={onNavigateMenu || ((menu, id) => onGlobalSearchSelect('', id || '', menu))}
        />

        {/* Quick Action Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_0_20px_rgba(255,99,99,0.3),inset_0_1px_0_rgba(255,255,255,0.3)] transition-all active:scale-[0.98]"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span className="hidden sm:inline">Tambah Baru</span>
            <ChevronDown className="w-3 h-3 opacity-80" />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-[#161822] border border-white/[0.12] rounded-2xl shadow-[0_20px_40px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.1)] py-1.5 z-50 backdrop-blur-2xl modal-enter">
              <button
                onClick={() => {
                  onQuickAction('task');
                  setDropdownOpen(false);
                }}
                className="w-full px-3 py-2 text-xs text-zinc-200 hover:text-white hover:bg-white/[0.08] flex items-center gap-2.5 transition-colors"
              >
                <CheckSquare className="w-4 h-4 text-emerald-400" />
                <span>Task / Agenda Baru</span>
              </button>

              <button
                onClick={() => {
                  onQuickAction('kajian');
                  setDropdownOpen(false);
                }}
                className="w-full px-3 py-2 text-xs text-zinc-200 hover:text-white hover:bg-white/[0.08] flex items-center gap-2.5 transition-colors"
              >
                <BookOpenCheck className="w-4 h-4 text-purple-400" />
                <span>Jadwal Kajian Mudir</span>
              </button>

              <button
                onClick={() => {
                  onQuickAction('pelajaran');
                  setDropdownOpen(false);
                }}
                className="w-full px-3 py-2 text-xs text-zinc-200 hover:text-white hover:bg-white/[0.08] flex items-center gap-2.5 transition-colors"
              >
                <GraduationCap className="w-4 h-4 text-blue-400" />
                <span>Jadwal Pelajaran KBM</span>
              </button>

              <button
                onClick={() => {
                  onQuickAction('note');
                  setDropdownOpen(false);
                }}
                className="w-full px-3 py-2 text-xs text-zinc-200 hover:text-white hover:bg-white/[0.08] flex items-center gap-2.5 transition-colors"
              >
                <FileText className="w-4 h-4 text-amber-400" />
                <span>Catatan / Dokumen</span>
              </button>

              <button
                onClick={() => {
                  onQuickAction('project');
                  setDropdownOpen(false);
                }}
                className="w-full px-3 py-2 text-xs text-zinc-200 hover:text-white hover:bg-white/[0.08] flex items-center gap-2.5 transition-colors"
              >
                <FolderKanban className="w-4 h-4 text-rose-400" />
                <span>Project / Inisiatif</span>
              </button>

              <button
                onClick={() => {
                  onQuickAction('goal');
                  setDropdownOpen(false);
                }}
                className="w-full px-3 py-2 text-xs text-zinc-200 hover:text-white hover:bg-white/[0.08] flex items-center gap-2.5 transition-colors"
              >
                <Target className="w-4 h-4 text-teal-400" />
                <span>Target & Disiplin Ibadah</span>
              </button>

              <button
                onClick={() => {
                  onQuickAction('keuangan');
                  setDropdownOpen(false);
                }}
                className="w-full px-3 py-2 text-xs text-zinc-200 hover:text-white hover:bg-white/[0.08] flex items-center gap-2.5 transition-colors"
              >
                <Wallet className="w-4 h-4 text-[#FF6363]" />
                <span>Transaksi Keuangan</span>
              </button>
            </div>
          )}
        </div>

        {/* PWA Install Button */}
        <PWAInstallButton />
      </div>
    </header>
  );
};
