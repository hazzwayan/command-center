import { toast } from 'sonner';
import { Task, KajianMudir, Project, NavigationMenu } from '../types';
import { getTodayDateString } from './utils';
import { getJakartaDateString, getJakartaHourAndMinute } from './whatsapp';

export type NotificationCategory = 'tasks' | 'kajian' | 'projects' | 'system';
export type NotificationSeverity = 'info' | 'warning' | 'urgent' | 'success';

export interface CommandCenterNotification {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  timestamp: number;
  read: boolean;
  actionMenu?: NavigationMenu;
  entityId?: string;
  actionLabel?: string;
}

const STORAGE_KEY_NOTIFS = 'command_center_notifications_v2';
const STORAGE_KEY_ALERT_CACHE = 'command_center_alert_history_cache_v2';

class RealtimeNotificationManager {
  private notifications: CommandCenterNotification[] = [];
  private listeners: Set<(items: CommandCenterNotification[]) => void> = new Set();
  private alertedKeys: Set<string> = new Set();
  private audioContext: AudioContext | null = null;

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY_NOTIFS);
      if (raw) {
        this.notifications = JSON.parse(raw);
      }
      const rawCache = localStorage.getItem(STORAGE_KEY_ALERT_CACHE);
      if (rawCache) {
        this.alertedKeys = new Set(JSON.parse(rawCache));
      }
    } catch (e) {
      console.warn('Failed to load notifications from storage:', e);
    }
  }

  private persist() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY_NOTIFS, JSON.stringify(this.notifications.slice(0, 80)));
      localStorage.setItem(STORAGE_KEY_ALERT_CACHE, JSON.stringify(Array.from(this.alertedKeys).slice(-200)));
    } catch {}
  }

  private notifyListeners() {
    const list = [...this.notifications];
    this.listeners.forEach((listener) => {
      try {
        listener(list);
      } catch (err) {
        console.warn('Listener error in RealtimeNotificationManager:', err);
      }
    });
  }

  public subscribe(listener: (items: CommandCenterNotification[]) => void): () => void {
    this.listeners.add(listener);
    listener([...this.notifications]);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getNotifications(): CommandCenterNotification[] {
    return [...this.notifications];
  }

  public getUnreadCount(): number {
    return this.notifications.filter((n) => !n.read).length;
  }

  public playChime(severity: NotificationSeverity = 'info') {
    if (typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioContext || this.audioContext.state === 'suspended') {
        this.audioContext = new AudioCtx();
      }
      const ctx = this.audioContext;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      if (severity === 'urgent') {
        osc.frequency.setValueAtTime(659.25, now); // E5
        osc.frequency.setValueAtTime(880, now + 0.12); // A5
      } else if (severity === 'warning') {
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.setValueAtTime(659.25, now + 0.1); // E5
      } else {
        osc.frequency.setValueAtTime(587.33, now); // D5
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.18); // A5
      }

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.46);
    } catch {}
  }

  public addNotification(
    notif: Omit<CommandCenterNotification, 'id' | 'timestamp' | 'read'>,
    showToast: boolean = true,
    onNavigate?: (menu: NavigationMenu, entityId?: string) => void
  ) {
    const id = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const fullItem: CommandCenterNotification = {
      ...notif,
      id,
      timestamp: Date.now(),
      read: false,
    };

    // Unshift to top of list
    this.notifications = [fullItem, ...this.notifications].slice(0, 100);
    this.persist();
    this.notifyListeners();

    if (showToast) {
      this.playChime(fullItem.severity);

      const actionBtn = fullItem.actionMenu
        ? {
            label: fullItem.actionLabel || 'Buka',
            onClick: () => {
              if (onNavigate && fullItem.actionMenu) {
                onNavigate(fullItem.actionMenu, fullItem.entityId);
              }
              this.markAsRead(id);
            },
          }
        : undefined;

      switch (fullItem.severity) {
        case 'urgent':
          toast.error(fullItem.title, {
            description: fullItem.message,
            action: actionBtn,
            duration: 6500,
          });
          break;
        case 'warning':
          toast.warning(fullItem.title, {
            description: fullItem.message,
            action: actionBtn,
            duration: 5500,
          });
          break;
        case 'success':
          toast.success(fullItem.title, {
            description: fullItem.message,
            action: actionBtn,
            duration: 4500,
          });
          break;
        default:
          toast.info(fullItem.title, {
            description: fullItem.message,
            action: actionBtn,
            duration: 4500,
          });
          break;
      }
    }

    return fullItem;
  }

  public markAsRead(id: string) {
    this.notifications = this.notifications.map((n) =>
      n.id === id ? { ...n, read: true } : n
    );
    this.persist();
    this.notifyListeners();
  }

  public markAllAsRead() {
    this.notifications = this.notifications.map((n) => ({ ...n, read: true }));
    this.persist();
    this.notifyListeners();
  }

  public clearAll() {
    this.notifications = [];
    this.persist();
    this.notifyListeners();
  }

  // --- Real-time Evaluator: New Tasks from Supabase / Telegram ---
  public notifyNewTask(
    task: Partial<Task>,
    onNavigate?: (menu: NavigationMenu, entityId?: string) => void
  ) {
    if (!task || !task.title) return;
    const cacheKey = `new_task_${task.id || task.title}`;
    if (this.alertedKeys.has(cacheKey)) return;
    this.alertedKeys.add(cacheKey);
    this.persist();

    this.addNotification(
      {
        title: 'Tugas Baru Diterima',
        message: `${task.title}${task.due_date ? ` (Deadline: ${task.due_date})` : ''}`,
        category: 'tasks',
        severity: task.priority === 'urgent' ? 'urgent' : 'info',
        actionMenu: 'tasks',
        entityId: task.id,
        actionLabel: 'Lihat Tugas',
      },
      true,
      onNavigate
    );
  }

  // --- Real-time Evaluator: Approaching Deadlines for Tasks ---
  public evaluateTaskDeadlines(
    tasks: Task[],
    onNavigate?: (menu: NavigationMenu, entityId?: string) => void
  ) {
    const todayStr = getJakartaDateString();
    const { hour, minute } = getJakartaHourAndMinute();
    const currentTotalMinutes = hour * 60 + minute;

    for (const t of tasks) {
      if (t.completed) continue;
      if (!t.due_date) continue;

      const cacheKey = `task_deadline_${t.id}_${todayStr}`;
      if (this.alertedKeys.has(cacheKey)) continue;

      // 1. Task Overdue (Due date before today)
      if (t.due_date < todayStr) {
        this.alertedKeys.add(cacheKey);
        this.persist();
        this.addNotification(
          {
            title: 'Deadline Tugas Terlewat (Overdue)',
            message: `Tugas "${t.title}" telah melewati batas tanggal ${t.due_date}. Perlu tindak lanjut segera.`,
            category: 'tasks',
            severity: 'urgent',
            actionMenu: 'tasks',
            entityId: t.id,
            actionLabel: 'Selesaikan',
          },
          true,
          onNavigate
        );
        continue;
      }

      // 2. Task Due Today
      if (t.due_date === todayStr) {
        // If it has due_time (e.g. "14:00")
        if (t.due_time && t.due_time.includes(':')) {
          const [thStr, tmStr] = t.due_time.split(':');
          const taskMinutes = parseInt(thStr, 10) * 60 + parseInt(tmStr, 10);
          const diffMinutes = taskMinutes - currentTotalMinutes;

          if (diffMinutes > 0 && diffMinutes <= 60) {
            this.alertedKeys.add(cacheKey);
            this.persist();
            this.addNotification(
              {
                title: 'Deadline Tugas Mendekat (< 1 Jam)',
                message: `Tugas "${t.title}" jatuh tempo dalam ${diffMinutes} menit (pukul ${t.due_time} WIB).`,
                category: 'tasks',
                severity: 'warning',
                actionMenu: 'tasks',
                entityId: t.id,
                actionLabel: 'Buka Tugas',
              },
              true,
              onNavigate
            );
            continue;
          }
        }

        // Normal task due today alert during working hours
        if (hour >= 6 && hour < 21) {
          this.alertedKeys.add(cacheKey);
          this.persist();
          this.addNotification(
            {
              title: 'Tugas Jatuh Tempo Hari Ini',
              message: `"${t.title}" memiliki tenggat penyelesaian hari ini (${todayStr}).`,
              category: 'tasks',
              severity: t.priority === 'urgent' ? 'urgent' : 'warning',
              actionMenu: 'tasks',
              entityId: t.id,
              actionLabel: 'Buka Tugas',
            },
            true,
            onNavigate
          );
        }
      }
    }
  }

  // --- Real-time Evaluator: Approaching Deadlines for Projects ---
  public evaluateProjectDeadlines(
    projects: Project[],
    onNavigate?: (menu: NavigationMenu, entityId?: string) => void
  ) {
    const todayStr = getJakartaDateString();
    const todayDate = new Date(todayStr);

    for (const p of projects) {
      if (p.status === 'completed') continue;
      if (!p.target_date) continue;

      const cacheKey = `project_deadline_${p.id}_${todayStr}`;
      if (this.alertedKeys.has(cacheKey)) continue;

      const projDeadlineDate = new Date(p.target_date);
      const diffTime = projDeadlineDate.getTime() - todayDate.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      const progressPercent =
        p.milestones && p.milestones.length > 0
          ? Math.round((p.milestones.filter((m) => m.completed).length / p.milestones.length) * 100)
          : 0;

      // Overdue
      if (diffDays < 0) {
        this.alertedKeys.add(cacheKey);
        this.persist();
        this.addNotification(
          {
            title: 'Target Proyek Terlewat (Overdue)',
            message: `Proyek "${p.title}" telah melewati target tanggal (${p.target_date}). Progress saat ini: ${progressPercent}%.`,
            category: 'projects',
            severity: 'urgent',
            actionMenu: 'projects',
            entityId: p.id,
            actionLabel: 'Lihat Proyek',
          },
          true,
          onNavigate
        );
        continue;
      }

      // Due Today
      if (diffDays === 0) {
        this.alertedKeys.add(cacheKey);
        this.persist();
        this.addNotification(
          {
            title: 'Target Deadline Proyek Hari Ini!',
            message: `Proyek strategis "${p.title}" jatuh tempo hari ini. Capaian saat ini: ${progressPercent}%.`,
            category: 'projects',
            severity: 'urgent',
            actionMenu: 'projects',
            entityId: p.id,
            actionLabel: 'Buka Proyek',
          },
          true,
          onNavigate
        );
        continue;
      }

      // Approaching within 3 days
      if (diffDays > 0 && diffDays <= 3) {
        this.alertedKeys.add(cacheKey);
        this.persist();
        this.addNotification(
          {
            title: `Deadline Proyek H-${diffDays}`,
            message: `Proyek "${p.title}" mendekati batas target ${p.target_date} (tersisa ${diffDays} hari).`,
            category: 'projects',
            severity: 'warning',
            actionMenu: 'projects',
            entityId: p.id,
            actionLabel: 'Buka Proyek',
          },
          true,
          onNavigate
        );
      }
    }
  }

  // --- Real-time Evaluator: Scheduled Kajian Mudir Sessions ---
  public evaluateKajianSessions(
    todayKajian: KajianMudir[],
    onNavigate?: (menu: NavigationMenu, entityId?: string) => void
  ) {
    if (!todayKajian || todayKajian.length === 0) return;
    const todayStr = getJakartaDateString();
    const { hour, minute } = getJakartaHourAndMinute();
    const currentTotalMinutes = hour * 60 + minute;

    for (const k of todayKajian) {
      if (!k.time_start || !k.time_start.includes(':')) continue;

      const [khStr, kmStr] = k.time_start.split(':');
      const startMinutes = parseInt(khStr, 10) * 60 + parseInt(kmStr, 10);
      const diffMinutes = startMinutes - currentTotalMinutes;

      // 1. Alert 1 Jam Sebelum Kajian (30 - 65 menit)
      const cache1hKey = `kajian_1h_${k.id}_${todayStr}`;
      if (diffMinutes > 0 && diffMinutes <= 65 && !this.alertedKeys.has(cache1hKey)) {
        this.alertedKeys.add(cache1hKey);
        this.persist();
        this.addNotification(
          {
            title: `Pengingat Kajian Mudir: ${diffMinutes} Menit Lagi`,
            message: `Sesi "${k.title}" akan dimulai pukul ${k.time_start} WIB di ${k.location || 'Masjid/Aula'}. Siapkan catatan materi tausiyah.`,
            category: 'kajian',
            severity: 'warning',
            actionMenu: 'kajian',
            entityId: k.id,
            actionLabel: 'Buka Kajian',
          },
          true,
          onNavigate
        );
        continue;
      }

      // 2. Alert Sesi Dimulai Sekarang (0 - 15 menit)
      const cacheNowKey = `kajian_now_${k.id}_${todayStr}`;
      if (diffMinutes <= 0 && diffMinutes >= -15 && !this.alertedKeys.has(cacheNowKey)) {
        this.alertedKeys.add(cacheNowKey);
        this.persist();
        this.addNotification(
          {
            title: 'Kajian Mudir Sedang Berlangsung',
            message: `"${k.title}" (${k.time_start} - ${k.time_end || 'selesai'} WIB). Segera hadir & catat ringkasan pembahasan.`,
            category: 'kajian',
            severity: 'info',
            actionMenu: 'kajian',
            entityId: k.id,
            actionLabel: 'Catat Materi',
          },
          true,
          onNavigate
        );
      }
    }
  }

  // --- Real-time Backend Event Handler for Kajian Updates ---
  public notifyKajianUpdate(
    kajian: Partial<KajianMudir>,
    eventType: string,
    onNavigate?: (menu: NavigationMenu, entityId?: string) => void
  ) {
    if (!kajian || !kajian.title) return;
    const verb = eventType === 'INSERT' ? 'Ditambahkan' : 'Diperbarui';
    this.addNotification(
      {
        title: `Jadwal Kajian Mudir ${verb}`,
        message: `"${kajian.title}" (${kajian.time_start || 'Jadwal'} WIB) telah disinkronkan dari Supabase Cloud.`,
        category: 'kajian',
        severity: 'info',
        actionMenu: 'kajian',
        entityId: kajian.id,
        actionLabel: 'Lihat Jadwal',
      },
      true,
      onNavigate
    );
  }
}

export const realtimeNotificationEngine = new RealtimeNotificationManager();
