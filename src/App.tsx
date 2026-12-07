import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  NavigationMenu,
  Task,
  KajianMudir,
  JadwalPelajaran,
  Note,
  Project,
  Goal,
  AppProfile,
  KajianNoteEntry,
  WeekPattern,
  FinancialTransaction,
  FinancialPocket,
  FinancialDebt,
  KhutbahItem,
  MobileNetworkCard,
} from './types';
import { StorageManager, DUMMY_IDS } from './lib/storage';
import { getSavedTheme, applyTheme, ThemeMode, getSavedHighContrast, applyHighContrast } from './lib/theme';
import {
  fetchFullDataFromSupabase,
  subscribeToSupabaseRealtime,
  resetSupabaseClient,
} from './lib/supabase';
import { checkAndTrigger0530AutoDispatch, syncStateToServerBackground, getSavedWAGatewayConfig } from './lib/whatsapp';
import { fetchRemoteWAGatewayConfig } from './lib/settingsSync';
import { NotificationService } from './lib/notifications';
import { Toaster } from 'sonner';
import { realtimeNotificationEngine } from './lib/realtimeNotifications';
import { Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { SupabaseModal, SupabaseModalTab } from './components/layout/SupabaseModal';
import { WhatsAppModal } from './components/whatsapp/WhatsAppModal';
import { CommandPaletteModal } from './components/common/CommandPaletteModal';
import { LoginView } from './components/auth/LoginView';
import { OverviewView } from './components/overview/OverviewView';
import { TasksView } from './components/tasks/TasksView';
import { KajianView } from './components/kajian/KajianView';
import { PelajaranView } from './components/pelajaran/PelajaranView';
import { NotesView } from './components/notes/NotesView';
import { ProjectsView } from './components/projects/ProjectsView';
import { CalendarView } from './components/calendar/CalendarView';
import { GoalsView } from './components/goals/GoalsView';
import { KeuanganView } from './components/keuangan/KeuanganView';
import { MobileNetworkView } from './components/mobile_network/MobileNetworkView';
import { KhutbahView } from './components/khutbah/KhutbahView';
import { AiChatModal } from './components/chat/AiChatModal';
import { Sparkles } from 'lucide-react';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { getTodayDateString, generateId, isTaskActiveForToday, isDateValidForKajian } from './lib/utils';

// Auto-Logout Configuration: 1 Hour (3.600.000 ms) only when app is NOT opened
const INACTIVE_SESSION_LIMIT_MS = 60 * 60 * 1000; // 1 Jam tidak membuka app
const AUTH_KEY = 'command_center_auth_v1';
const LAST_OPENED_KEY = 'command_center_last_opened_at';

function checkIsSessionValid(): boolean {
  const isAuth = localStorage.getItem(AUTH_KEY) === 'true';
  if (!isAuth) return false;

  const lastOpenedStr = localStorage.getItem(LAST_OPENED_KEY);
  if (!lastOpenedStr) {
    // Migration or first open: record current timestamp
    localStorage.setItem(LAST_OPENED_KEY, Date.now().toString());
    return true;
  }

  const lastOpened = parseInt(lastOpenedStr, 10);
  if (isNaN(lastOpened) || Date.now() - lastOpened >= INACTIVE_SESSION_LIMIT_MS) {
    // Auto-logout: User has not opened/used the app for 1 hour or more
    localStorage.removeItem(AUTH_KEY);
    localStorage.removeItem(LAST_OPENED_KEY);
    localStorage.removeItem('command_center_auth_expires_at');
    localStorage.removeItem('command_center_session_expired_msg');
    return false;
  }

  // App is currently opened: refresh last opened timestamp
  localStorage.setItem(LAST_OPENED_KEY, Date.now().toString());
  return true;
}

export function App() {
  // Authentication State (Auto-logout HANYA aktif jika 1 jam tidak membuka app)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return checkIsSessionValid();
  });

  // Navigation State
  const [currentMenu, setCurrentMenu] = useState<NavigationMenu>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // App Data State (Hydrated from StorageManager & Supabase Cloud)
  const [profile, setProfile] = useState<AppProfile>(() => StorageManager.getProfile());
  const [tasks, setTasks] = useState<Task[]>(() => StorageManager.getTasks());
  const [kajianList, setKajianList] = useState<KajianMudir[]>(() => StorageManager.getKajian());
  const [pelajaranList, setPelajaranList] = useState<JadwalPelajaran[]>(() => StorageManager.getPelajaran());
  const [notes, setNotes] = useState<Note[]>(() => StorageManager.getNotes());
  const [projects, setProjects] = useState<Project[]>(() => StorageManager.getProjects());
  const [goals, setGoals] = useState<Goal[]>(() => StorageManager.getGoals());
  const [transactions, setTransactions] = useState<FinancialTransaction[]>(() => StorageManager.getTransactions());
  const [pockets, setPockets] = useState<FinancialPocket[]>(() => StorageManager.getPockets());
  const [debts, setDebts] = useState<FinancialDebt[]>(() => StorageManager.getDebts());
  const [khutbahList, setKhutbahList] = useState<KhutbahItem[]>(() =>
    StorageManager.getKhutbah().filter((k) => !DUMMY_IDS.includes(k.id))
  );
  const [mobileNetworks, setMobileNetworks] = useState<MobileNetworkCard[]>(() =>
    StorageManager.getMobileNetworks()
  );
  const [keuanganActiveTab, setKeuanganActiveTab] = useState<'mutasi' | 'anggaran' | 'utang' | 'zakat'>('mutasi');
  const [scratchpad, setScratchpad] = useState<string>(() => StorageManager.getScratchpad());

  // Connection and Modals
  const [supabaseConnected, setSupabaseConnected] = useState<boolean>(() => {
    return StorageManager.getSupabaseConfig().connected;
  });
  const [supabaseModalOpen, setSupabaseModalOpen] = useState(false);
  const [supabaseModalTab, setSupabaseModalTab] = useState<SupabaseModalTab>('whatsapp');
  const [whatsAppModalOpen, setWhatsAppModalOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [aiChatModalOpen, setAiChatModalOpen] = useState(false);

  // Theme State (Dark & Light Mode with LocalStorage persistence)
  const [theme, setTheme] = useState<ThemeMode>(() => getSavedTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      return next;
    });
  }, []);

  const handleSetTheme = useCallback((newTheme: ThemeMode) => {
    setTheme(newTheme);
    applyTheme(newTheme);
  }, []);

  // High Contrast Mode State (Sunlight & Outdoor Readability)
  const [highContrast, setHighContrast] = useState<boolean>(() => getSavedHighContrast());

  useEffect(() => {
    applyHighContrast(highContrast);
  }, [highContrast]);

  const handleToggleHighContrast = useCallback(() => {
    setHighContrast((prev) => {
      const next = !prev;
      applyHighContrast(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const handler = (e: any) => {
      if (typeof e?.detail?.enabled === 'boolean') {
        setHighContrast(e.detail.enabled);
      }
    };
    window.addEventListener('high_contrast_change', handler);
    return () => window.removeEventListener('high_contrast_change', handler);
  }, []);

  // Global Raycast Keyboard Shortcuts (⌘K, ⌘1-9)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // ⌘K or Ctrl+K -> Command Palette
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      // ⌘1-9, 0 or Alt+1-9, 0 -> Navigation switch (when not typing in an input/textarea)
      const isInputActive =
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement;

      if (!isInputActive && (e.metaKey || e.altKey)) {
        const menuKeys: Record<string, NavigationMenu> = {
          '1': 'overview',
          '2': 'tasks',
          '3': 'kajian',
          '4': 'pelajaran',
          '5': 'notes',
          '6': 'projects',
          '7': 'calendar',
          '8': 'goals',
          '9': 'keuangan',
          n: 'mobile_network',
          N: 'mobile_network',
          '0': 'khutbah',
        };
        if (menuKeys[e.key]) {
          e.preventDefault();
          setCurrentMenu(menuKeys[e.key]);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Global Toast Notifications
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: 'success' | 'info' | 'alert';
  } | null>(null);

  const showToast = useCallback((text: string, type: 'success' | 'info' | 'alert' = 'info') => {
    setToastMessage({ text, type });
    const timer = setTimeout(() => {
      setToastMessage(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, []);

  const handleLoginSuccess = (_user: string) => {
    localStorage.setItem(AUTH_KEY, 'true');
    localStorage.setItem(LAST_OPENED_KEY, Date.now().toString());
    localStorage.removeItem('command_center_auth_expires_at');
    localStorage.removeItem('command_center_session_expired_msg');
    setIsAuthenticated(true);
    showToast('Ahlan wa Sahlan! Sesi Command Center aktif (auto-logout jika 1 jam tidak membuka aplikasi).', 'success');
  };

  const handleLogout = useCallback((reason?: unknown) => {
    localStorage.removeItem(AUTH_KEY);
    localStorage.removeItem(LAST_OPENED_KEY);
    localStorage.removeItem('command_center_auth_expires_at');
    localStorage.removeItem('command_center_session_expired_msg');
    setIsAuthenticated(false);
    const message = typeof reason === 'string' ? reason : 'Sesi ditutup. Anda telah keluar dari Command Center.';
    showToast(message, 'info');
  }, [showToast]);

  // Auto-Logout Management:
  // - TIDAK PERNAH auto-logout selama user berada di dalam aplikasi (jendela terbuka / aktif).
  // - HANYA aktif jika user TIDAK membuka aplikasi selama 1 jam atau lebih.
  useEffect(() => {
    if (!isAuthenticated) return;

    // Refresh last active/opened timestamp whenever user is inside the app
    const recordActiveInApp = () => {
      localStorage.setItem(LAST_OPENED_KEY, Date.now().toString());
    };

    // Check if user was away / did not open the app for >= 1 hour
    const checkInactiveAbsence = () => {
      const lastOpenedStr = localStorage.getItem(LAST_OPENED_KEY);
      if (!lastOpenedStr) {
        recordActiveInApp();
        return;
      }
      const lastOpened = parseInt(lastOpenedStr, 10);
      if (!isNaN(lastOpened) && Date.now() - lastOpened >= INACTIVE_SESSION_LIMIT_MS) {
        handleLogout('Sesi berakhir otomatis karena aplikasi tidak dibuka selama lebih dari 1 jam. Silakan login kembali.');
      } else {
        // App is currently opened and active, renew timestamp
        recordActiveInApp();
      }
    };

    // Initial check when component mounts
    checkInactiveAbsence();

    // While user is in the app and document is visible, periodically heartbeat
    // to ensure auto-logout never triggers while user is inside the app
    const heartbeatInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        recordActiveInApp();
      }
    }, 15000); // 15 seconds

    // When returning to tab / switching back / unlocking device
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkInactiveAbsence();
      }
    };

    // Throttled user interaction refresh (click, scroll, type)
    let lastActivityThrottled = Date.now();
    const handleUserActivity = () => {
      const now = Date.now();
      if (now - lastActivityThrottled > 10000) {
        lastActivityThrottled = now;
        recordActiveInApp();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('pointerdown', handleUserActivity, { passive: true });
    window.addEventListener('keydown', handleUserActivity, { passive: true });
    window.addEventListener('scroll', handleUserActivity, { passive: true });

    // Sync logout across browser tabs
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === AUTH_KEY && e.newValue !== 'true') {
        setIsAuthenticated(false);
      }
    };
    window.addEventListener('storage', handleStorageChange);

    return () => {
      clearInterval(heartbeatInterval);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('pointerdown', handleUserActivity);
      window.removeEventListener('keydown', handleUserActivity);
      window.removeEventListener('scroll', handleUserActivity);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [isAuthenticated, handleLogout]);

  const handleOpenSupabaseModal = (tab: SupabaseModalTab = 'whatsapp') => {
    setSupabaseModalTab(tab);
    setSupabaseModalOpen(true);
  };

  const handleSelectMenu = (menu: NavigationMenu, subMenu?: 'mutasi' | 'anggaran' | 'utang' | 'zakat') => {
    setCurrentMenu(menu);
    if (menu === 'keuangan' && subMenu) {
      setKeuanganActiveTab(subMenu);
    }
  };

  // Filter Today Data (Calculated for Dashboard, Automated 05:30 Subuh & WhatsApp Briefing)
  const todayStr = getTodayDateString();
  const todayDayOfWeek = new Date().getDay();
  const currentWeekOfMonth = Math.min(5, Math.max(1, Math.ceil(new Date().getDate() / 7))) as WeekPattern;

  const todayTasks = tasks.filter((t) => isTaskActiveForToday(t, todayStr));

  const todayKajian = kajianList.filter((k) => isDateValidForKajian(todayStr, k));

  const todayPelajaran = pelajaranList.filter((p) => p.hari === todayDayOfWeek);

  // 1. Realtime Database Synchronization, Initial Hydration & 04:00 AM Auto-Generator
  useEffect(() => {
    // Inisialisasi dan pastikan entri progres target rutin harian selalu ada untuk tanggal saat ini
    const initialDailyGoals = StorageManager.ensureDailyGoalsProgress();
    setGoals(initialDailyGoals);

    // Otomatis bersihkan seluruh data dummy bawaan dari memori lokal dan cloud
    StorageManager.wipeAllDummyData().then((res) => {
      if (res.deletedCount > 0) {
        setKhutbahList(StorageManager.getKhutbah().filter((k) => !DUMMY_IDS.includes(k.id)));
      }
    });

    const run04AmGeneratorAfterHydration = () => {
      const result = StorageManager.checkAndGenerate04AmKajianTasks(false);
      if (result.generatedCount > 0) {
        setTasks(StorageManager.getTasks());
        showToast(
          `Sistem Otomatis 04:00: ${result.generatedCount} tugas kajian/rutin baru telah diterbitkan untuk hari ini!`,
          'success'
        );
      }
    };

    // Hydrate WA Briefing Lock & Gateway Config from Supabase Cloud
    fetchRemoteWAGatewayConfig();

    // A. Initial Hydration from Supabase (must complete BEFORE generating 04:00 tasks to prevent multi-device duplicates)
    fetchFullDataFromSupabase()
      .then((res) => {
        if (res.success && res.data) {
          let hydrated = false;
          if (res.data.kajian && res.data.kajian.length > 0) {
            const cleanKajian = StorageManager.hydrateKajianFromCloud(res.data.kajian, res.data.notes);
            setKajianList(cleanKajian);
            hydrated = true;
          }
          if (res.data.tasks && res.data.tasks.length > 0) {
            const cleanTasks = StorageManager.hydrateTasksFromCloud(res.data.tasks);
            setTasks(cleanTasks);
            hydrated = true;
          }
          if (res.data.pelajaran && res.data.pelajaran.length > 0) {
            const cleanPelajaran = StorageManager.hydratePelajaranFromCloud(res.data.pelajaran);
            setPelajaranList(cleanPelajaran);
            hydrated = true;
          }
          if (
            (res.data.notes && res.data.notes.length > 0) ||
            (res.data.keuangan_transactions && res.data.keuangan_transactions.length > 0) ||
            (res.data.keuangan_pockets && res.data.keuangan_pockets.length > 0)
          ) {
            const keuanganCloud = StorageManager.hydrateKeuanganFromCloud(
              res.data.notes || [],
              res.data.keuangan_transactions,
              res.data.keuangan_pockets
            );
            if (keuanganCloud.found) {
              setTransactions(keuanganCloud.transactions);
              setPockets(keuanganCloud.pockets);
              if (keuanganCloud.debts) {
                setDebts(keuanganCloud.debts);
              }
              hydrated = true;
            }
          }
          if ((res.data.notes && res.data.notes.length > 0) || (res.data.khutbah && res.data.khutbah.length > 0)) {
            const cleanKhutbah = StorageManager.hydrateKhutbahFromCloud(res.data.notes || [], res.data.khutbah)
              .filter((k) => !DUMMY_IDS.includes(k.id));
            setKhutbahList(cleanKhutbah);

            const cleanNetworks = StorageManager.hydrateMobileNetworksFromCloud(res.data.notes || []);
            setMobileNetworks(cleanNetworks);

            const userNotes = (res.data.notes || []).filter(
              (n) =>
                n.category !== 'SystemConfig' &&
                n.category !== 'KhutbahDakwah' &&
                n.category !== 'MobileNetwork' &&
                !String(n.id).startsWith('wa_') &&
                n.id !== 'app_profile_config' &&
                n.id !== 'keuangan_ledger_data_v1' &&
                n.id !== 'khutbah_bank_data_v1' &&
                n.id !== 'mobile_networks_data_v1' &&
                n.id !== 'kajian_mudir_cloud_backup_v1'
            );
            const cleanNotes = StorageManager.hydrateNotesFromCloud(userNotes);
            setNotes(cleanNotes);
            hydrated = true;
          }
          if (res.data.projects && res.data.projects.length > 0) {
            const cleanProjects = StorageManager.hydrateProjectsFromCloud(res.data.projects);
            setProjects(cleanProjects);
            hydrated = true;
          }
          if (res.data.goals && res.data.goals.length > 0) {
            const cleanGoals = StorageManager.hydrateGoalsFromCloud(res.data.goals);
            setGoals(cleanGoals);
            hydrated = true;
          } else {
            const cleanGoals = StorageManager.ensureDailyGoalsProgress();
            setGoals(cleanGoals);
          }
          setSupabaseConnected(true);
          if (hydrated) {
            console.log('[Supabase Engine] Data initialized & deduplicated from cloud');
          }
        }
        // Jalankan pengecekan tugas 04:00 hanya setelah data cloud terhidrasi
        run04AmGeneratorAfterHydration();
      })
      .catch(() => {
        run04AmGeneratorAfterHydration();
      });

    // C. Sinkronisasi dual-channel gambar notes dari laptop ke Supabase
    // Memastikan jika ada catatan bergambar di laptop, otomatis ter-upload ke Supabase Cloud
    const currentNotes = StorageManager.getNotes();
    if (currentNotes.some((n) => n.image_url)) {
      StorageManager.syncNotesToSupabase(currentNotes);
    }

    // B. Realtime WebSocket Subscription
    const channel = subscribeToSupabaseRealtime({
      onAnyChange: (table, eventType, newRecord) => {
        console.log(`[Supabase Realtime Live Update] ${table} -> ${eventType}`);
        if (table === 'notes') {
          // Segera sinkronkan status "Selesai" WA Briefing ke aplikasi ini jika ada update dari server / perangkat lain
          fetchRemoteWAGatewayConfig();
        }

        // Live Real-Time Notifications for backend events
        if (table === 'tasks' && eventType === 'INSERT' && newRecord) {
          realtimeNotificationEngine.notifyNewTask(newRecord, (menu) => setCurrentMenu(menu));
        } else if (table === 'kajian_mudir' && (eventType === 'INSERT' || eventType === 'UPDATE') && newRecord) {
          realtimeNotificationEngine.notifyKajianUpdate(newRecord, eventType, (menu) => setCurrentMenu(menu));
        } else if (table === 'projects' && eventType === 'INSERT' && newRecord) {
          realtimeNotificationEngine.addNotification(
            {
              title: 'Proyek Baru Ditambahkan',
              message: `Proyek "${newRecord.title}" telah disinkronkan ke Command Center.`,
              category: 'projects',
              severity: 'info',
              actionMenu: 'projects',
              entityId: newRecord.id,
              actionLabel: 'Lihat Proyek',
            },
            true,
            (menu) => setCurrentMenu(menu)
          );
        }

        fetchFullDataFromSupabase().then((res) => {
          if (res.success && res.data) {
            if (res.data.tasks) {
              const cleanTasks = StorageManager.hydrateTasksFromCloud(res.data.tasks);
              setTasks(cleanTasks);
            }
            if (res.data.kajian) {
              const cleanKajian = StorageManager.hydrateKajianFromCloud(res.data.kajian, res.data.notes);
              setKajianList(cleanKajian);
            }
            if (res.data.pelajaran) {
              const cleanPelajaran = StorageManager.hydratePelajaranFromCloud(res.data.pelajaran);
              setPelajaranList(cleanPelajaran);
            }
            if (res.data.notes || res.data.keuangan_transactions || res.data.keuangan_pockets) {
              const keuanganCloud = StorageManager.hydrateKeuanganFromCloud(
                res.data.notes || [],
                res.data.keuangan_transactions,
                res.data.keuangan_pockets
              );
              if (keuanganCloud.found) {
                setTransactions(keuanganCloud.transactions);
                setPockets(keuanganCloud.pockets);
                if (keuanganCloud.debts) {
                  setDebts(keuanganCloud.debts);
                }
              }
            }
            if (res.data.notes) {
              const cleanNetworks = StorageManager.hydrateMobileNetworksFromCloud(res.data.notes);
              setMobileNetworks(cleanNetworks);

              const userNotes = res.data.notes.filter(
                (n) =>
                  n.category !== 'SystemConfig' &&
                  n.category !== 'KhutbahDakwah' &&
                  n.category !== 'MobileNetwork' &&
                  !String(n.id).startsWith('wa_') &&
                  n.id !== 'app_profile_config' &&
                  n.id !== 'keuangan_ledger_data_v1' &&
                  n.id !== 'khutbah_bank_data_v1' &&
                  n.id !== 'mobile_networks_data_v1' &&
                  n.id !== 'kajian_mudir_cloud_backup_v1'
              );
              const cleanNotes = StorageManager.hydrateNotesFromCloud(userNotes);
              setNotes(cleanNotes);
            }
            if (res.data.khutbah || res.data.notes) {
              const cleanKhutbah = StorageManager.hydrateKhutbahFromCloud(res.data.notes || [], res.data.khutbah)
                .filter((k) => !DUMMY_IDS.includes(k.id));
              setKhutbahList(cleanKhutbah);
            }
            if (res.data.projects) {
              const cleanProjects = StorageManager.hydrateProjectsFromCloud(res.data.projects);
              setProjects(cleanProjects);
            }
            if (res.data.goals) {
              const cleanGoals = StorageManager.hydrateGoalsFromCloud(res.data.goals);
              setGoals(cleanGoals);
            }
          }
        });
      },
    });

    return () => {
      if (channel) {
        resetSupabaseClient();
      }
    };
  }, [showToast]);

  // 2. Automated Daily 04:00 Subuh WhatsApp Dispatch Engine
  // Menggunakan ref kontekstual untuk mencegah timer dibatalkan/dibuat ulang pada setiap re-render komponen
  const dispatchContextRef = useRef({
    profile,
    todayTasks,
    todayKajian,
    todayPelajaran,
    goals,
    kajianList,
  });
  dispatchContextRef.current = {
    profile,
    todayTasks,
    todayKajian,
    todayPelajaran,
    goals,
    kajianList,
  };

  useEffect(() => {
    let isMounted = true;

    const run0400Check = () => {
      if (!isMounted) return;
      const ctx = dispatchContextRef.current;
      checkAndTrigger0530AutoDispatch({
        profile: ctx.profile,
        tasks: ctx.todayTasks,
        kajian: ctx.todayKajian,
        pelajaran: ctx.todayPelajaran,
        goals: ctx.goals,
        allKajianList: ctx.kajianList,
      }).then((res) => {
        if (isMounted && res.triggered) {
          showToast(res.message, 'success');
        }
      });
    };

    // Delay initial check slightly so cloud settings (API key, etc.) can hydrate first
    const initTimer = setTimeout(run0400Check, 2500);

    // Check periodically every minute
    const timer = setInterval(run0400Check, 60000);
    return () => {
      isMounted = false;
      clearTimeout(initTimer);
      clearInterval(timer);
    };
  }, [showToast]);

  // 3. Autonomous Server Background Worker State Sync (Keeps 24/7 cloud server primed)
  useEffect(() => {
    const syncToServer = () => {
      syncStateToServerBackground({
        profile,
        tasks,
        kajian: kajianList,
        pelajaran: pelajaranList,
        goals,
        gatewayConfig: getSavedWAGatewayConfig(),
      });
    };

    const debounceTimer = setTimeout(syncToServer, 1500);
    return () => clearTimeout(debounceTimer);
  }, [profile, tasks, kajianList, pelajaranList, goals]);

  // 4. Background Notification Watchdog Engine (1 hr before kajian, tasks due soon, 21:00 review)
  useEffect(() => {
    NotificationService.startBackgroundWatchdog(() => ({
      tasks,
      kajian: todayKajian,
      todayStr: getTodayDateString(),
      onTriggerToast: (msg: string, type: 'success' | 'info' | 'alert') => showToast(msg, type),
    }));

    return () => {
      NotificationService.stopBackgroundWatchdog();
    };
  }, [tasks, todayKajian, showToast]);

  // 5. Real-Time Proactive Deadline & Kajian Evaluator (Shadcn Toasts & Notification Center)
  useEffect(() => {
    const runDeadlineChecks = () => {
      realtimeNotificationEngine.evaluateTaskDeadlines(tasks, (menu) => setCurrentMenu(menu));
      realtimeNotificationEngine.evaluateProjectDeadlines(projects, (menu) => setCurrentMenu(menu));
      realtimeNotificationEngine.evaluateKajianSessions(todayKajian, (menu) => setCurrentMenu(menu));
    };

    const initialTimer = setTimeout(runDeadlineChecks, 3500);
    const deadlineInterval = setInterval(runDeadlineChecks, 45000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(deadlineInterval);
    };
  }, [tasks, projects, todayKajian]);

  // Handlers for Tasks
  const handleSaveTask = (task: Task) => {
    const updated = StorageManager.saveTask(task);
    setTasks(updated);
    showToast(`Task "${task.title}" berhasil disimpan secara realtime ke cloud.`, 'success');
  };

  const handleDeleteTask = (taskId: string) => {
    const updated = StorageManager.deleteTask(taskId);
    setTasks(updated);
    showToast('Task berhasil dihapus.', 'info');
  };

  const handleTaskCreatedByAi = useCallback((newTask: Task) => {
    setTasks((prev) => {
      const updated = [newTask, ...prev.filter((t) => t.id !== newTask.id)];
      StorageManager.saveTasks(updated);
      return updated;
    });
    showToast(`Tugas baru berhasil dicatat: "${newTask.title}"`, 'success');
  }, [showToast]);

  const handleToggleTask = (taskId: string) => {
    const updated = StorageManager.toggleTaskCompleted(taskId);
    setTasks(updated);
  };

  const handleCompleteKajianSusulan = (
    taskId: string,
    ringkasanText?: string,
    presensi: 'hadir' | 'izin' | 'berhalangan' = 'hadir'
  ) => {
    const res = StorageManager.completeKajianTaskSusulan(taskId, ringkasanText, presensi);
    setTasks(res.tasks);
    setKajianList(res.kajianList);
    showToast('Tugas kajian berhasil dicatat sebagai Selesai Susulan!', 'success');
  };

  // Handlers for Kajian Mudir
  const handleSaveKajian = (kajian: KajianMudir) => {
    const updated = StorageManager.saveSingleKajian(kajian);
    setKajianList(updated);
    showToast(`Kajian "${kajian.title}" berhasil diperbarui.`, 'success');
  };

  const handleDeleteKajian = (kajianId: string) => {
    const updated = StorageManager.deleteKajian(kajianId);
    setKajianList(updated);
    showToast('Jadwal kajian dihapus.', 'info');
  };

  const handleSaveKajianNote = (kajianId: string, noteEntry: KajianNoteEntry) => {
    const updated = StorageManager.addKajianNoteEntry(kajianId, noteEntry);
    setKajianList(updated);
    showToast('Catatan & evaluasi kajian berhasil disimpan!', 'success');
  };

  const handleDeleteKajianNote = (kajianId: string, noteEntryId: string) => {
    const updated = StorageManager.deleteKajianNoteEntry(kajianId, noteEntryId);
    setKajianList(updated);
    showToast('Catatan kajian berhasil dihapus.', 'info');
  };

  // Handlers for Jadwal Pelajaran
  const handleSavePelajaran = (pelajaran: JadwalPelajaran) => {
    const updated = StorageManager.saveSinglePelajaran(pelajaran);
    setPelajaranList(updated);
    showToast(`Jadwal pelajaran "${pelajaran.mata_pelajaran}" disimpan.`, 'success');
  };

  const handleDeletePelajaran = (pelajaranId: string) => {
    const updated = StorageManager.deletePelajaran(pelajaranId);
    setPelajaranList(updated);
    showToast('Jadwal pelajaran dihapus.', 'info');
  };

  // Handlers for Notes
  const handleSaveNote = (note: Note) => {
    const updated = StorageManager.saveNote(note);
    setNotes(updated);
    showToast(`Catatan "${note.title}" disimpan.`, 'success');
  };

  const handleDeleteNote = (noteId: string) => {
    const updated = StorageManager.deleteNote(noteId);
    setNotes(updated);
    showToast('Catatan dihapus.', 'info');
  };

  const handleTogglePinNote = (noteId: string) => {
    const target = notes.find((n) => n.id === noteId);
    if (target) {
      handleSaveNote({ ...target, is_pinned: !target.is_pinned });
    }
  };

  // Handlers for Projects
  const handleSaveProject = (project: Project) => {
    const updated = StorageManager.saveProject(project);
    setProjects(updated);
    showToast(`Project "${project.title}" disimpan.`, 'success');
  };

  const handleDeleteProject = (projectId: string) => {
    const updated = StorageManager.deleteProject(projectId);
    setProjects(updated);
    showToast('Project dihapus.', 'info');
  };

  const handleAddTaskToProject = (projectId: string, title: string) => {
    const newTask: Task = {
      id: generateId(),
      title,
      completed: false,
      priority: 'medium',
      project_id: projectId,
      category: 'project',
      is_daily_routine: false,
      is_kajian_mudir_auto: false,
      created_at: new Date().toISOString(),
    };
    handleSaveTask(newTask);
  };

  // Handlers for Goals
  const handleSaveGoal = (goal: Goal) => {
    const updated = StorageManager.saveGoal(goal);
    setGoals(updated);
    showToast(`Target "${goal.title}" disimpan.`, 'success');
  };

  const handleDeleteGoal = (goalId: string) => {
    const updated = StorageManager.deleteGoal(goalId);
    setGoals(updated);
    showToast('Target dihapus.', 'info');
  };

  const handleUpdateGoalProgress = (goalId: string, increment: number) => {
    const updated = StorageManager.incrementGoalProgress(goalId, increment);
    setGoals(updated);
  };

  const handleResetGoalProgress = (goalId: string) => {
    const updated = StorageManager.resetGoalProgress(goalId);
    setGoals(updated);
    showToast('Progres target direset.', 'info');
  };

  // Handlers for Keuangan
  const handleSaveTransaction = (tx: FinancialTransaction) => {
    const updated = StorageManager.saveTransaction(tx);
    setTransactions(updated);
    showToast(`Transaksi "${tx.title}" disimpan.`, 'success');
  };

  const handleDeleteTransaction = (txId: string) => {
    const updated = StorageManager.deleteTransaction(txId);
    setTransactions(updated);
    showToast('Transaksi keuangan dihapus.', 'info');
  };

  const handleSavePocket = (pocket: FinancialPocket) => {
    const updated = StorageManager.savePocket(pocket);
    setPockets(updated);
    showToast(`Pos dana "${pocket.name}" disimpan.`, 'success');
  };

  const handleDeletePocket = (pocketId: string) => {
    const updated = StorageManager.deletePocket(pocketId);
    setPockets(updated);
    showToast('Pos dana dihapus.', 'info');
  };

  // Handlers for Debts & Receivables (Utang & Piutang)
  const handleSaveDebt = (debt: FinancialDebt) => {
    const updated = StorageManager.saveDebt(debt);
    setDebts(updated);
    showToast(`Catatan ${debt.type === 'utang' ? 'utang' : 'piutang'} "${debt.person_name}" disimpan.`, 'success');
  };

  const handleDeleteDebt = (debtId: string) => {
    const updated = StorageManager.deleteDebt(debtId);
    setDebts(updated);
    showToast('Catatan utang/piutang dihapus.', 'info');
  };

  const handleRecordDebtPayment = (
    debtId: string,
    paidAmount: number,
    paymentDate?: string,
    paymentMethod?: any,
    createCashTransaction: boolean = true
  ) => {
    const result = StorageManager.recordDebtPayment(
      debtId,
      paidAmount,
      paymentDate,
      paymentMethod,
      createCashTransaction
    );
    setDebts(result.debts);
    setTransactions(result.transactions);
    showToast(`Pembayaran Rp ${paidAmount.toLocaleString('id-ID')} berhasil dicatat & kas diperbarui!`, 'success');
  };

  // Handlers for Khutbah & Materi Dakwah
  const handleSaveKhutbah = (item: KhutbahItem) => {
    const updated = StorageManager.saveKhutbahItem(item);
    setKhutbahList(updated);
  };

  const handleDeleteKhutbah = (khutbahId: string) => {
    const updated = StorageManager.deleteKhutbahItem(khutbahId);
    setKhutbahList(updated);
    showToast('Naskah materi khutbah dihapus.', 'info');
  };

  // Handlers for Mobile Network & SIM Cards
  const handleSaveMobileNetwork = (card: MobileNetworkCard) => {
    const updated = StorageManager.saveMobileNetwork(card);
    setMobileNetworks(updated);
    showToast(`Data kartu "${card.label}" berhasil disimpan & disinkronkan.`, 'success');
  };

  const handleDeleteMobileNetwork = (cardId: string) => {
    const updated = StorageManager.deleteMobileNetwork(cardId);
    setMobileNetworks(updated);
    showToast('SIM card berhasil dihapus.', 'info');
  };

  const handleQuickUpdateQuota = (cardId: string, remainingGb: number) => {
    const updated = StorageManager.quickUpdateQuota(cardId, remainingGb);
    setMobileNetworks(updated);
    showToast(`Sisa kuota berhasil diperbarui: ${remainingGb} GB.`, 'success');
  };

  const handleQuickUpdatePulsa = (cardId: string, newAmount: number) => {
    const updated = StorageManager.quickUpdatePulsa(cardId, newAmount);
    setMobileNetworks(updated);
    showToast(`Sisa pulsa berhasil diperbarui: Rp ${newAmount.toLocaleString('id-ID')}.`, 'success');
  };

  // Scratchpad
  const handleUpdateScratchpad = (text: string) => {
    setScratchpad(text);
    StorageManager.saveScratchpad(text);
  };

  // Supabase Config Changed
  const handleConfigChanged = () => {
    const cfg = StorageManager.getSupabaseConfig();
    setSupabaseConnected(cfg.connected);
    showToast(
      cfg.connected
        ? 'Terhubung dengan database Supabase Cloud!'
        : 'Berjalan dalam mode lokal.',
      cfg.connected ? 'success' : 'info'
    );
  };

  // Global Quick Action Handler
  const handleQuickAction = (actionType: 'task' | 'kajian' | 'pelajaran' | 'note' | 'project' | 'goal' | 'keuangan') => {
    switch (actionType) {
      case 'task':
        setCurrentMenu('tasks');
        break;
      case 'kajian':
        setCurrentMenu('kajian');
        break;
      case 'pelajaran':
        setCurrentMenu('pelajaran');
        break;
      case 'note':
        setCurrentMenu('notes');
        break;
      case 'project':
        setCurrentMenu('projects');
        break;
      case 'goal':
        setCurrentMenu('goals');
        break;
      case 'keuangan':
        setCurrentMenu('keuangan');
        break;
    }
  };

  // Search Navigation Handler
  const handleGlobalSearchSelect = (_type: string, _id: string, menu: NavigationMenu) => {
    setCurrentMenu(menu);
  };

  // Authentication Gate: Render LoginView if user is not authenticated
  if (!isAuthenticated) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0C0E] text-slate-900 dark:text-zinc-100 flex flex-col font-sans selection:bg-[#FF6363] selection:text-white relative raycast-ambient-bg transition-colors duration-200">
      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 max-w-md w-full animate-in fade-in slide-in-from-top-4 duration-300">
          <div
            className={`p-4 rounded-2xl shadow-2xl backdrop-blur-xl border flex items-center justify-between gap-3 text-xs font-medium ${
              toastMessage.type === 'success'
                ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200 shadow-[0_0_20px_rgba(16,185,129,0.2)]'
                : toastMessage.type === 'alert'
                ? 'bg-amber-950/90 border-amber-500/50 text-amber-200 shadow-[0_0_20px_rgba(245,158,11,0.2)]'
                : 'bg-[#161822]/90 border-white/[0.12] text-zinc-200'
            }`}
          >
            <span>{toastMessage.text}</span>
            <button
              onClick={() => setToastMessage(null)}
              className="text-zinc-400 hover:text-white p-1 rounded-lg"
            >
              &times;
            </button>
          </div>
        </div>
      )}

      {/* Offline Status Bar Indicator */}
      <OfflineIndicator />

      {/* App Layout: Sidebar + Main Content */}
      <div className="flex flex-1 min-h-screen relative overflow-x-hidden">
        {/* Sidebar with Keuangan dropdown & submenus */}
        <Sidebar
          currentMenu={currentMenu}
          onSelectMenu={handleSelectMenu}
          keuanganActiveTab={keuanganActiveTab}
          unpaidDebtCount={debts.filter((d) => d.status !== 'paid' && (d.remaining_amount ?? d.amount) > 0).length}
          totalDebtCount={debts.length}
          mobileNetworkCount={mobileNetworks.length}
          mobileNetworkWarningCount={mobileNetworks.filter((c) => c.status === 'warning' || c.quota_main_remaining_gb <= 2).length}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
          profile={profile}
          todayTaskCount={todayTasks.filter((t) => !t.completed).length}
          todayKajianCount={todayKajian.length}
          supabaseConnected={supabaseConnected}
          onOpenSettings={handleOpenSupabaseModal}
          onLogout={handleLogout}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          theme={theme}
          onToggleTheme={handleToggleTheme}
        />

        {/* Content Area */}
        <div
          className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ease-in-out ${
            sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-68'
          }`}
        >
          {/* Topbar */}
          <Topbar
            currentMenu={currentMenu}
            onOpenMobile={() => setMobileOpen(true)}
            profile={profile}
            supabaseConnected={supabaseConnected}
            onOpenSettings={handleOpenSupabaseModal}
            onLogout={handleLogout}
            onQuickAction={handleQuickAction}
            todayTasks={todayTasks}
            todayKajian={todayKajian}
            onGlobalSearchSelect={handleGlobalSearchSelect}
            onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            onOpenWhatsAppHub={() => setWhatsAppModalOpen(true)}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            highContrast={highContrast}
            onToggleHighContrast={handleToggleHighContrast}
            onOpenAiChat={() => setAiChatModalOpen(true)}
            onNavigateMenu={(menu) => setCurrentMenu(menu)}
          />

          {/* Dynamic Content Views */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            <ErrorBoundary
              key={currentMenu}
              fallbackTitle={`Kendala pada Halaman Menu (${currentMenu.toUpperCase()})`}
              onReset={() => setCurrentMenu('overview')}
            >
              <div key={currentMenu} className="page-transition">
                {currentMenu === 'overview' && (
                <OverviewView
                  profile={profile}
                  tasks={tasks}
                  kajianList={kajianList}
                  pelajaranList={pelajaranList}
                  projects={projects}
                  goals={goals}
                  scratchpad={scratchpad}
                  onUpdateScratchpad={handleUpdateScratchpad}
                  onToggleTask={handleToggleTask}
                  onUpdateGoalProgress={handleUpdateGoalProgress}
                  onNavigate={(menu) => setCurrentMenu(menu)}
                  onQuickAction={handleQuickAction}
                  onOpenWhatsApp={() => setWhatsAppModalOpen(true)}
                />
              )}

              {currentMenu === 'tasks' && (
                <TasksView
                  tasks={tasks}
                  projects={projects}
                  kajianList={kajianList}
                  onSaveTask={handleSaveTask}
                  onDeleteTask={handleDeleteTask}
                  onToggleTask={handleToggleTask}
                  onCompleteKajianSusulan={handleCompleteKajianSusulan}
                />
              )}

              {currentMenu === 'kajian' && (
                <KajianView
                  kajianList={kajianList}
                  onSaveKajian={handleSaveKajian}
                  onDeleteKajian={handleDeleteKajian}
                  onSaveKajianNote={handleSaveKajianNote}
                  onDeleteKajianNote={handleDeleteKajianNote}
                />
              )}

              {currentMenu === 'pelajaran' && (
                <PelajaranView
                  pelajaranList={pelajaranList}
                  onSavePelajaran={handleSavePelajaran}
                  onDeletePelajaran={handleDeletePelajaran}
                />
              )}

              {currentMenu === 'notes' && (
                <NotesView
                  notes={notes}
                  projects={projects}
                  onSaveNote={handleSaveNote}
                  onDeleteNote={handleDeleteNote}
                  onTogglePinNote={handleTogglePinNote}
                />
              )}

              {currentMenu === 'projects' && (
                <ProjectsView
                  projects={projects}
                  tasks={tasks}
                  notes={notes}
                  onSaveProject={handleSaveProject}
                  onDeleteProject={handleDeleteProject}
                  onToggleTask={handleToggleTask}
                  onAddTaskToProject={handleAddTaskToProject}
                  onSaveNote={handleSaveNote}
                  onDeleteNote={handleDeleteNote}
                />
              )}

              {currentMenu === 'calendar' && (
                <CalendarView
                  tasks={tasks}
                  kajianList={kajianList}
                  pelajaranList={pelajaranList}
                  projects={projects}
                  onToggleTask={handleToggleTask}
                />
              )}

              {currentMenu === 'goals' && (
                <GoalsView
                  goals={goals}
                  onSaveGoal={handleSaveGoal}
                  onDeleteGoal={handleDeleteGoal}
                  onUpdateGoalProgress={handleUpdateGoalProgress}
                  onResetGoalProgress={handleResetGoalProgress}
                />
              )}

              {currentMenu === 'keuangan' && (
                <KeuanganView
                  transactions={transactions}
                  pockets={pockets}
                  debts={debts}
                  activeTab={keuanganActiveTab}
                  onTabChange={setKeuanganActiveTab}
                  onSaveTransaction={handleSaveTransaction}
                  onDeleteTransaction={handleDeleteTransaction}
                  onSavePocket={handleSavePocket}
                  onDeletePocket={handleDeletePocket}
                  onSaveDebt={handleSaveDebt}
                  onDeleteDebt={handleDeleteDebt}
                  onRecordDebtPayment={handleRecordDebtPayment}
                />
              )}

              {currentMenu === 'mobile_network' && (
                <MobileNetworkView
                  cards={mobileNetworks}
                  onSaveCard={handleSaveMobileNetwork}
                  onDeleteCard={handleDeleteMobileNetwork}
                  onQuickUpdateQuota={handleQuickUpdateQuota}
                  onQuickUpdatePulsa={handleQuickUpdatePulsa}
                  onTopUpTransaction={handleSaveTransaction}
                  supabaseConnected={supabaseConnected}
                />
              )}

              {currentMenu === 'khutbah' && (
                <KhutbahView
                  khutbahList={khutbahList}
                  onSaveKhutbah={handleSaveKhutbah}
                  onDeleteKhutbah={handleDeleteKhutbah}
                  onNotify={showToast}
                />
              )}
              </div>
            </ErrorBoundary>
          </main>
        </div>

        {/* Supabase Database Settings & Diagnostics Modal */}
        <ErrorBoundary
          fallbackTitle="Kendala pada Menu Pengaturan Supabase"
          onReset={() => setSupabaseModalOpen(false)}
        >
          <SupabaseModal
            isOpen={supabaseModalOpen}
            onClose={() => setSupabaseModalOpen(false)}
            onConfigChanged={handleConfigChanged}
            initialTab={supabaseModalTab}
            onOpenWhatsAppHub={() => setWhatsAppModalOpen(true)}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            highContrast={highContrast}
            onToggleHighContrast={handleToggleHighContrast}
          />
        </ErrorBoundary>

        {/* WhatsApp Executive Notification Hub Modal */}
        <ErrorBoundary
          fallbackTitle="Kendala pada Menu WhatsApp Hub"
          onReset={() => setWhatsAppModalOpen(false)}
        >
          <WhatsAppModal
            isOpen={whatsAppModalOpen}
            onClose={() => setWhatsAppModalOpen(false)}
            profile={profile}
            todayTasks={todayTasks}
            todayKajian={todayKajian}
            todayPelajaran={todayPelajaran}
            goals={goals}
            allKajianList={kajianList}
            onNotify={showToast}
          />
        </ErrorBoundary>

        {/* Raycast Global Command Palette Modal (⌘K) */}
        <ErrorBoundary
          fallbackTitle="Kendala pada Command Palette"
          onReset={() => setCommandPaletteOpen(false)}
        >
          <CommandPaletteModal
            isOpen={commandPaletteOpen}
            onClose={() => setCommandPaletteOpen(false)}
            onSelectMenu={handleSelectMenu}
            onQuickAction={handleQuickAction}
            onOpenWhatsApp={() => setWhatsAppModalOpen(true)}
            onOpenSettings={(tab) => handleOpenSupabaseModal(tab || 'whatsapp')}
            tasks={tasks}
            kajianList={kajianList}
            pelajaranList={pelajaranList}
            notes={notes}
            projects={projects}
            goals={goals}
            debts={debts}
            onSaveTask={handleSaveTask}
            onToggleTask={handleToggleTask}
            onSaveNote={handleSaveNote}
            onSaveTransaction={handleSaveTransaction}
            onSaveDebt={handleSaveDebt}
            onUpdateGoalProgress={handleUpdateGoalProgress}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onSetTheme={handleSetTheme}
          />
        </ErrorBoundary>

        {/* Floating AI Chat Trigger Button (Bottom Right) */}
        <button
          type="button"
          onClick={() => setAiChatModalOpen(true)}
          className="fixed bottom-6 right-6 z-40 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-full bg-gradient-to-r from-[#FF6363] via-rose-500 to-amber-500 hover:brightness-110 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 shadow-[0_4px_25px_rgba(255,99,99,0.45)] border border-white/25 active:scale-95 transition-all cursor-pointer group"
          title="Ngobrol langsung dengan Asisten AI Eksekutif (Gemini 3.8 Flash)"
          aria-label="Buka Obrolan AI"
        >
          <div className="relative">
            <Sparkles className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-amber-200 group-hover:rotate-12 transition-transform" />
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400" />
          </div>
          <span className="tracking-tight">Ngobrol AI</span>
        </button>

        {/* Executive Conversational AI Chat Modal */}
        <ErrorBoundary
          fallbackTitle="Kendala pada Asisten AI Eksekutif"
          onReset={() => setAiChatModalOpen(false)}
        >
          <AiChatModal
            isOpen={aiChatModalOpen}
            onClose={() => setAiChatModalOpen(false)}
            profile={profile}
            theme={theme}
            highContrast={highContrast}
            onTaskCreated={handleTaskCreatedByAi}
          />
        </ErrorBoundary>

        {/* Shadcn / Sonner Real-Time Toast Notification System */}
        <Toaster
          position="top-right"
          richColors
          closeButton
          theme={theme === 'dark' ? 'dark' : 'light'}
        />
      </div>
    </div>
  );
}

export default App;
