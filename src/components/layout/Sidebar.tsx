import React, { useState, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  CheckSquare,
  BookOpenCheck,
  GraduationCap,
  FileText,
  FolderKanban,
  CalendarDays,
  Target,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Database,
  Compass,
  X,
  Settings,
  LogOut,
  Command,
  Sparkles,
  Wallet,
  Receipt,
  PiggyBank,
  HeartHandshake,
  Layers,
  Clock,
  ShieldCheck,
  ScrollText,
  Signal,
  Sun,
  Moon,
} from 'lucide-react';
import { NavigationMenu, AppProfile } from '../../types';
import { ThemeMode } from '../../lib/theme';

interface SidebarProps {
  currentMenu: NavigationMenu;
  onSelectMenu: (menu: NavigationMenu, subMenu?: 'mutasi' | 'anggaran' | 'utang' | 'zakat') => void;
  keuanganActiveTab?: 'mutasi' | 'anggaran' | 'utang' | 'zakat';
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  profile: AppProfile;
  todayTaskCount?: number;
  todayKajianCount?: number;
  unpaidDebtCount?: number;
  totalDebtCount?: number;
  mobileNetworkCount?: number;
  mobileNetworkWarningCount?: number;
  supabaseConnected: boolean;
  onOpenSettings: (tab?: 'whatsapp' | 'diagnostic' | 'config' | 'notifications' | 'schema' | 'backup') => void;
  onLogout?: () => void;
  onOpenCommandPalette?: () => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentMenu,
  onSelectMenu,
  keuanganActiveTab = 'mutasi',
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  profile,
  todayTaskCount = 0,
  todayKajianCount = 0,
  unpaidDebtCount = 0,
  totalDebtCount = 0,
  mobileNetworkCount = 0,
  mobileNetworkWarningCount = 0,
  supabaseConnected,
  onOpenSettings,
  onLogout,
  onOpenCommandPalette,
  theme = 'dark',
  onToggleTheme,
}) => {
  // State for Keuangan dropdown in the menu (default closed so it doesn't open automatically)
  const [keuanganDropdownOpen, setKeuanganDropdownOpen] = useState(false);
  const [collapsedFlyoutOpen, setCollapsedFlyoutOpen] = useState(false);
  const flyoutRef = useRef<HTMLDivElement>(null);

  // Close flyout on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (flyoutRef.current && !flyoutRef.current.contains(e.target as Node)) {
        setCollapsedFlyoutOpen(false);
      }
    };
    if (collapsedFlyoutOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [collapsedFlyoutOpen]);

  const keuanganSubMenuItems = [
    {
      id: 'utang' as const,
      label: 'Daftar Utang',
      desc: 'Catatan Utang & Piutang',
      icon: Receipt,
      badge: unpaidDebtCount > 0 ? `${unpaidDebtCount}` : totalDebtCount > 0 ? '0' : null,
      badgeColor:
        unpaidDebtCount > 0
          ? 'text-amber-300 bg-amber-500/20 border-amber-500/30'
          : 'text-emerald-300 bg-emerald-500/15 border-emerald-500/25',
    },
    {
      id: 'mutasi' as const,
      label: 'Buku Kas & Mutasi',
      desc: 'Pemasukan & Pengeluaran',
      icon: Layers,
      badge: null,
      badgeColor: '',
    },
    {
      id: 'anggaran' as const,
      label: 'Pos Anggaran',
      desc: 'Bujet & Sasaran Tabungan',
      icon: PiggyBank,
      badge: null,
      badgeColor: '',
    },
    {
      id: 'zakat' as const,
      label: 'Kalkulator Zakat',
      desc: 'Simulasi Zakat Mal 2.5%',
      icon: HeartHandshake,
      badge: null,
      badgeColor: '',
    },
  ];

  const menuItems = [
    {
      id: 'overview' as NavigationMenu,
      label: 'Overview',
      icon: LayoutDashboard,
      shortcut: '1',
      badge: null,
      desc: 'Ringkasan Utama',
    },
    {
      id: 'tasks' as NavigationMenu,
      label: 'Task & Todos',
      icon: CheckSquare,
      shortcut: '2',
      badge: todayTaskCount > 0 ? `${todayTaskCount}` : null,
      badgeColor: 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20',
      desc: 'Tugas Harian & Rutin',
    },
    {
      id: 'kajian' as NavigationMenu,
      label: 'Kajian Mudir',
      icon: BookOpenCheck,
      shortcut: '3',
      badge: todayKajianCount > 0 ? `${todayKajianCount} Hari Ini` : null,
      badgeColor: 'text-purple-400 bg-purple-500/10 border border-purple-500/20',
      desc: 'Jadwal & Catatan Kajian',
    },
    {
      id: 'pelajaran' as NavigationMenu,
      label: 'Jadwal Pelajaran',
      icon: GraduationCap,
      shortcut: '4',
      badge: null,
      desc: 'Agenda Kelas & Halaqah',
    },
    {
      id: 'notes' as NavigationMenu,
      label: 'Notes & Dokumen',
      icon: FileText,
      shortcut: '5',
      badge: null,
      desc: 'Ide, Meeting & Referensi',
    },
    {
      id: 'projects' as NavigationMenu,
      label: 'Projects',
      icon: FolderKanban,
      shortcut: '6',
      badge: null,
      desc: 'Inisiatif & Milestones',
    },
    {
      id: 'calendar' as NavigationMenu,
      label: 'Kalender Terpadu',
      icon: CalendarDays,
      shortcut: '7',
      badge: null,
      desc: 'Agenda Bulanan Lebar',
    },
    {
      id: 'goals' as NavigationMenu,
      label: 'Goals & Target',
      icon: Target,
      shortcut: '8',
      badge: null,
      desc: 'Capaian Terukur & Rutin',
    },
    {
      id: 'keuangan' as NavigationMenu,
      label: 'Keuangan',
      icon: Wallet,
      shortcut: '9',
      badge: unpaidDebtCount > 0 ? `${unpaidDebtCount} Utang` : null,
      badgeColor: 'text-amber-300 bg-amber-500/20 border-amber-500/30',
      desc: 'Buku Kas, Anggaran & Utang',
      hasDropdown: true,
    },
    {
      id: 'khutbah' as NavigationMenu,
      label: 'Khutbah & Dakwah',
      icon: ScrollText,
      shortcut: '11',
      badge: null,
      desc: 'Bank Naskah & Mode Mimbar',
    },
    {
      id: 'mobile_network' as NavigationMenu,
      label: 'Mobile Network',
      icon: Signal,
      shortcut: '12',
      badge:
        mobileNetworkWarningCount > 0
          ? `${mobileNetworkWarningCount} Kritis`
          : mobileNetworkCount > 0
          ? `${mobileNetworkCount} SIM`
          : null,
      badgeColor:
        mobileNetworkWarningCount > 0
          ? 'text-rose-400 bg-rose-500/15 border-rose-500/30'
          : 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
      desc: 'SIM Card, Kuota & Pulsa Realtime',
    },
  ];

  const handleNavClick = (menu: NavigationMenu) => {
    onSelectMenu(menu);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/80 backdrop-blur-md lg:hidden backdrop-enter"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 flex flex-col bg-white/95 dark:bg-[#0E1015]/85 backdrop-blur-2xl border-r border-slate-200 dark:border-white/[0.08] shadow-[0_4px_30px_rgba(0,0,0,0.03)] dark:shadow-[inset_-1px_0_0_0_rgba(255,255,255,0.04),16px_0_36px_rgba(0,0,0,0.6)] transition-all duration-300 ease-in-out ${
          collapsed ? 'w-20' : 'w-68'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#12141A]/50">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FF6363] via-[#FF5252] to-[#D9383A] flex items-center justify-center text-white font-bold shadow-[0_0_20px_rgba(255,99,99,0.35),inset_0_1px_0_rgba(255,255,255,0.3)] shrink-0">
              <Compass className="w-5 h-5 text-white" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-xs font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                  <span>COMMAND CENTER</span>
                </div>
                <div className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">
                  {profile.institution || 'Command Center Eksekutif'}
                </div>
              </div>
            )}
          </div>

          {/* Collapse Button (Desktop) & Close (Mobile) */}
          <div className="flex items-center gap-1">
            <button
              onClick={onCloseMobile}
              className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-white/[0.06] lg:hidden"
            >
              <X className="w-5 h-5" />
            </button>
            <button
              onClick={onToggleCollapse}
              className="hidden lg:flex p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-white/[0.06] transition-colors"
              title={collapsed ? 'Perluas Sidebar' : 'Perkecil Sidebar'}
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Raycast Quick Search Bar Trigger */}
        {!collapsed && onOpenCommandPalette && (
          <div className="px-3 pt-3">
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="w-full px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.14] text-xs text-zinc-400 hover:text-zinc-200 flex items-center justify-between transition-all group"
            >
              <span className="flex items-center gap-2">
                <Command className="w-3.5 h-3.5 text-zinc-400 group-hover:text-[#FF6363] transition-colors" />
                <span>Command Palette</span>
              </span>
              <span className="raycast-kbd">⌘K</span>
            </button>
          </div>
        )}

        {/* Navigation Items */}
        <nav className="flex-1 px-2.5 py-3 space-y-1 overflow-y-auto scrollbar-none">
          {!collapsed && (
            <div className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-zinc-500 uppercase font-mono">
              Menu Utama
            </div>
          )}
          {menuItems.map((item) => {
            const isActive = currentMenu === item.id;
            const Icon = item.icon;
            const isKeuangan = item.id === 'keuangan';

            return (
              <div key={item.id} className="relative">
                <button
                  onClick={() => {
                    if (isKeuangan && collapsed) {
                      setCollapsedFlyoutOpen((prev) => !prev);
                    } else {
                      handleNavClick(item.id);
                    }
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all group relative ${
                    isActive
                      ? 'raycast-nav-active text-white'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                  } ${collapsed ? 'justify-center' : 'justify-between'}`}
                  title={collapsed ? `${item.label} (${item.desc})` : undefined}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        isActive
                          ? 'bg-[#FF6363]/20 text-[#FF6363] border border-[#FF6363]/30'
                          : 'bg-white/[0.03] text-zinc-400 group-hover:text-zinc-200 group-hover:bg-white/[0.06]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    {!collapsed && (
                      <div className="text-left min-w-0">
                        <div className="truncate font-medium">{item.label}</div>
                      </div>
                    )}
                  </div>

                  {!collapsed && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.badge && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold ${item.badgeColor}`}>
                          {item.badge}
                        </span>
                      )}
                      {isKeuangan && (
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            setKeuanganDropdownOpen((prev) => !prev);
                          }}
                          className="p-0.5 rounded hover:bg-white/[0.1] text-zinc-400 hover:text-white transition-colors cursor-pointer"
                          title="Buka / Tutup Dropdown Keuangan"
                        >
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform duration-300 ease-in-out ${
                              keuanganDropdownOpen ? 'rotate-180 text-amber-300' : ''
                            }`}
                          />
                        </span>
                      )}
                      <span className="raycast-kbd opacity-60 group-hover:opacity-100">{item.shortcut}</span>
                    </div>
                  )}
                </button>

                {/* DROPDOWN SUBMENU FOR KEUANGAN (When expanded with smooth transition) */}
                {isKeuangan && !collapsed && (
                  <div
                    className={`ml-5 pl-2.5 border-l-2 border-white/[0.09] space-y-0.5 overflow-hidden transition-all duration-300 ease-in-out ${
                      keuanganDropdownOpen
                        ? 'max-h-80 opacity-100 py-1 my-1 translate-y-0'
                        : 'max-h-0 opacity-0 py-0 my-0 -translate-y-1 pointer-events-none'
                    }`}
                  >
                    {keuanganSubMenuItems.map((sub) => {
                      const isSubActive = currentMenu === 'keuangan' && keuanganActiveTab === sub.id;
                      const SubIcon = sub.icon;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            onSelectMenu('keuangan', sub.id);
                            onCloseMobile();
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-all text-left group/sub ${
                            isSubActive
                              ? 'bg-[#FF6363]/20 text-white font-semibold border border-[#FF6363]/30 shadow-sm'
                              : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <SubIcon
                              className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                                isSubActive
                                  ? 'text-[#FF6363]'
                                  : sub.id === 'utang'
                                  ? 'text-amber-400'
                                  : 'text-zinc-400 group-hover/sub:text-zinc-200'
                              }`}
                            />
                            <span className="truncate">{sub.label}</span>
                          </div>
                          {sub.badge && (
                            <span
                              className={`text-[10px] px-1.5 py-0.2 rounded-md font-mono font-bold border shrink-0 transition-transform ${sub.badgeColor}`}
                            >
                              {sub.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* FLOATING FLYOUT DROPDOWN FOR KEUANGAN (When collapsed) */}
                {isKeuangan && collapsed && collapsedFlyoutOpen && (
                  <div
                    ref={flyoutRef}
                    className="absolute left-full top-0 ml-2 z-50 w-52 bg-[#12141A]/95 backdrop-blur-2xl border border-white/[0.14] rounded-2xl p-2 shadow-[0_20px_40px_rgba(0,0,0,0.85)] space-y-1 animate-in fade-in zoom-in-95 duration-200 text-left"
                  >
                    <div className="px-2.5 py-1 text-[10px] font-semibold text-zinc-400 uppercase tracking-wider border-b border-white/[0.08] mb-1 flex items-center justify-between">
                      <span>Menu Keuangan</span>
                      <Wallet className="w-3.5 h-3.5 text-[#FF6363]" />
                    </div>
                    {keuanganSubMenuItems.map((sub) => {
                      const isSubActive = currentMenu === 'keuangan' && keuanganActiveTab === sub.id;
                      const SubIcon = sub.icon;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            onSelectMenu('keuangan', sub.id);
                            setCollapsedFlyoutOpen(false);
                            onCloseMobile();
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-all text-left ${
                            isSubActive
                              ? 'bg-[#FF6363]/20 text-white font-semibold border border-[#FF6363]/30'
                              : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <SubIcon
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isSubActive
                                  ? 'text-[#FF6363]'
                                  : sub.id === 'utang'
                                  ? 'text-amber-400'
                                  : 'text-zinc-400'
                              }`}
                            />
                            <span className="truncate">{sub.label}</span>
                          </div>
                          {sub.badge && (
                            <span
                              className={`text-[10px] px-1.5 py-0.2 rounded-md font-mono font-bold border shrink-0 ${sub.badgeColor}`}
                            >
                              {sub.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom Profile & System Settings */}
        <div className="p-3 border-t border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#12141A]/50 space-y-2">
          {/* Quick Settings, Theme & Logout */}
          <div className={`flex items-center gap-1.5 ${collapsed ? 'flex-col' : 'justify-between'}`}>
            <button
              onClick={() => onOpenSettings('whatsapp')}
              className={`p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-white/[0.06] transition-colors flex items-center gap-2 text-xs ${
                collapsed ? 'w-full justify-center' : 'flex-1'
              }`}
              title="Pengaturan Sistem & Gateway"
            >
              <Settings className="w-4 h-4" />
              {!collapsed && <span>Pengaturan</span>}
            </button>

            {onToggleTheme && (
              <button
                onClick={onToggleTheme}
                className={`p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-white/[0.06] transition-colors flex items-center justify-center cursor-pointer ${
                  collapsed ? 'w-full' : ''
                }`}
                title={theme === 'dark' ? 'Ganti ke Mode Terang (Light Mode)' : 'Ganti ke Mode Gelap (Dark Mode)'}
                aria-label="Toggle Dark/Light Mode"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400 hover:rotate-45 transition-transform" />
                ) : (
                  <Moon className="w-4 h-4 text-indigo-600 hover:-rotate-12 transition-transform" />
                )}
              </button>
            )}

            {onLogout && (
              <button
                onClick={() => onLogout?.()}
                className={`p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-zinc-400 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 transition-colors ${
                  collapsed ? 'w-full flex items-center justify-center' : ''
                }`}
                title="Keluar Sesi"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* User Profile Card */}
          {!collapsed && (
            <div className="p-2.5 rounded-xl bg-slate-100/90 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.06] flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xs shrink-0">
                {profile.name ? profile.name.slice(0, 2).toUpperCase() : 'US'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-slate-800 dark:text-zinc-200 truncate">
                  {profile.title_salutation || 'Abdul Hafizh Kustiawan'} {profile.name || ''}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-zinc-500 truncate">{profile.role || 'Pengajar'}</div>
              </div>
            </div>
          )}

          {/* Session Security Indicator */}
          {!collapsed && (
            <div
              className="px-2.5 py-1.5 rounded-xl bg-slate-100/50 dark:bg-white/[0.02] border border-slate-200/60 dark:border-white/[0.05] flex items-center justify-between text-[10px] font-mono"
              title="Sesi aktif terus selama di dalam aplikasi. Auto-logout hanya aktif jika 1 jam tidak membuka aplikasi."
            >
              <span className="flex items-center gap-1.5 text-slate-500 dark:text-zinc-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <Clock className="w-3 h-3 text-[#FF6363]" />
                <span>Sesi App</span>
              </span>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 font-medium">
                Aktif di App
              </span>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
