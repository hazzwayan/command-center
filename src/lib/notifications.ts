// Web Notification, Audio Chime, Background Watchdog & Service Worker Engine

export interface NotificationPayload {
  title: string;
  body: string;
  tag?: string;
  icon?: string;
  badge?: string;
  data?: any;
}

const NOTIFICATION_HISTORY_KEY = 'command_center_notif_history_v1';

class NotificationEngine {
  private hasPermission: boolean = false;
  private soundEnabled: boolean = true;
  private triggeredTagHistory: Set<string> = new Set();
  private watchdogInterval: any = null;

  constructor() {
    if (typeof window !== 'undefined') {
      if ('Notification' in window) {
        this.hasPermission = Notification.permission === 'granted';
      }
      try {
        const stored = localStorage.getItem(NOTIFICATION_HISTORY_KEY);
        if (stored) {
          const list: string[] = JSON.parse(stored);
          this.triggeredTagHistory = new Set(list);
        }
      } catch (e) {
        console.warn('Failed to load notif history:', e);
      }
    }
  }

  private persistHistory() {
    try {
      const arr = Array.from(this.triggeredTagHistory).slice(-100);
      localStorage.setItem(NOTIFICATION_HISTORY_KEY, JSON.stringify(arr));
    } catch (e) {
      // Ignore
    }
  }

  public isSupported(): boolean {
    return typeof window !== 'undefined' && 'Notification' in window;
  }

  public getPermissionStatus(): NotificationPermission {
    if (!this.isSupported()) return 'denied';
    return Notification.permission;
  }

  public async requestPermission(): Promise<boolean> {
    if (!this.isSupported()) return false;
    try {
      const perm = await Notification.requestPermission();
      this.hasPermission = perm === 'granted';
      return this.hasPermission;
    } catch (e) {
      console.warn('Error requesting notification permission:', e);
      return false;
    }
  }

  public setSoundEnabled(enabled: boolean) {
    this.soundEnabled = enabled;
  }

  public isSoundEnabled(): boolean {
    return this.soundEnabled;
  }

  /**
   * Play an elegant audio chime for reminders
   */
  public playReminderSound(): void {
    if (!this.soundEnabled || typeof window === 'undefined') return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now); // D5
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.15); // A5

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.25, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.5);
    } catch {
      // Audio autoplay policy fallback
    }
  }

  /**
   * Dispatch a native browser notification (handles ServiceWorker registration and window fallback)
   */
  public async showNotification(payload: NotificationPayload): Promise<boolean> {
    const tag = payload.tag || `${payload.title}-${payload.body}`;
    if (this.triggeredTagHistory.has(tag)) {
      return false; // Prevent duplicate popup
    }
    this.triggeredTagHistory.add(tag);
    this.persistHistory();

    // Play chime
    this.playReminderSound();

    if (!this.isSupported()) return false;

    if (Notification.permission !== 'granted') {
      const granted = await this.requestPermission();
      if (!granted) return false;
    }

    try {
      // Try via ServiceWorker registration first for background delivery
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration && 'showNotification' in registration) {
          await registration.showNotification(payload.title, {
            body: payload.body,
            icon: payload.icon || '/pwa-192x192.png',
            badge: payload.badge || '/pwa-192x192.png',
            tag: payload.tag,
            data: payload.data,
          });
          return true;
        }
      }

      // Fallback to standard window Notification
      const notif = new Notification(payload.title, {
        body: payload.body,
        icon: payload.icon || '/pwa-192x192.png',
        tag: payload.tag,
      });

      notif.onclick = () => {
        window.focus();
        notif.close();
      };
      return true;
    } catch (e) {
      console.warn('Native notification notice:', e);
      return false;
    }
  }

  /**
   * Trigger an immediate test notification with sound to verify permission & appearance
   */
  public async testNotification(): Promise<boolean> {
    return this.showNotification({
      title: '🕌 Notifikasi Command Center Aktif',
      body: 'Sistem pengingat 1 jam sebelum kajian dan tugas belum selesai berhasil diaktifkan.',
      tag: `test_notif_${Date.now()}`,
    });
  }

  /**
   * Evaluate all intelligent reminders:
   * 1. 1 Hour before Kajian Mudir starts
   * 2. Tasks with upcoming deadline
   * 3. Uncompleted high/urgent priority tasks reminder ("jangan lupa mengerjakan...")
   * 4. 21:00 WIB mandatory review note reminder
   * 5. 05:30 WIB Subuh daily briefing reminder
   */
  public evaluateSmartReminders(params: {
    tasks: any[];
    kajian: any[];
    todayStr: string;
    currentTime: Date;
    onTriggerToast?: (msg: string, type: 'success' | 'info' | 'alert') => void;
  }): void {
    const { tasks, kajian, todayStr, currentTime, onTriggerToast } = params;
    const currentHour = currentTime.getHours();
    const currentMin = currentTime.getMinutes();
    const currentMinutesOfDay = currentHour * 60 + currentMin;
    const currentDayOfWeek = currentTime.getDay();
    const currentWeekOfMonth = Math.min(5, Math.max(1, Math.ceil(currentTime.getDate() / 7)));

    // Filter HANYA kajian yang benar-benar terjadwal pada hari & pekan ini
    const todayScheduledKajian = (kajian || []).filter((k) => {
      if (k.day_of_week !== currentDayOfWeek) return false;
      if (k.pattern_type === 'all_weeks') return true;
      return Array.isArray(k.weeks) && k.weeks.includes(currentWeekOfMonth);
    });

    // 1. KAJIAN 1 HOUR BEFORE REMINDER & 21:00 NOTE REMINDER (Hanya jika hari ini ada jadwal kajian)
    todayScheduledKajian.forEach((k) => {
      if (k.time_start) {
        const [kHour, kMin] = k.time_start.split(':').map(Number);
        if (!isNaN(kHour) && !isNaN(kMin)) {
          const kajianMinutes = kHour * 60 + kMin;
          const diffMinutes = kajianMinutes - currentMinutesOfDay;

          // Exactly between 40 and 60 minutes before kajian
          if (diffMinutes > 0 && diffMinutes <= 60) {
            const tag = `reminder_kajian_1hr_${k.id}_${todayStr}`;
            if (!this.triggeredTagHistory.has(tag)) {
              const title = `🕌 1 Jam Lagi Kajian: ${k.title}`;
              const body = `Kajian dimulai pukul ${k.time_start} WIB di ${k.location}. Pemateri: ${k.mudir_name}. Jangan lupa siapkan kitab dan catatan!`;
              this.showNotification({ title, body, tag });
              onTriggerToast?.(body, 'info');
            }
          }
        }
      }

      // Wajib isi catatan jam 21:00 malam (HANYA jika hari ini ada kajian tersebut & catatan hari ini belum diisi)
      const alreadyFilledToday =
        Array.isArray(k.notes_history) && k.notes_history.some((n: any) => n.date === todayStr);

      if (k.wajib_isi_jam_21 && currentHour >= 21 && !alreadyFilledToday) {
        const tag = `reminder_catatan_21_${k.id}_${todayStr}`;
        if (!this.triggeredTagHistory.has(tag)) {
          const title = `📝 Wajib Isi Catatan Kajian 21:00 WIB`;
          const body = `Mohon mengisi rangkuman tausiyah & evaluasi Kajian Mudir hari ini: "${k.title}" di Command Center.`;
          this.showNotification({ title, body, tag });
          onTriggerToast?.(body, 'alert');
        }
      }
    });

    // 2. UNCOMPLETED TASK REMINDERS
    tasks.forEach((t) => {
      if (t.completed || t.due_date !== todayStr) return;

      // A. Approaching deadline within 30 minutes
      if (t.due_time) {
        const [tHour, tMin] = t.due_time.split(':').map(Number);
        if (!isNaN(tHour) && !isNaN(tMin)) {
          const taskMinutes = tHour * 60 + tMin;
          const diffMinutes = taskMinutes - currentMinutesOfDay;

          if (diffMinutes > 0 && diffMinutes <= 30) {
            const tag = `reminder_task_30m_${t.id}_${todayStr}`;
            if (!this.triggeredTagHistory.has(tag)) {
              const title = `⏰ Jangan Lupa Mengerjakan: ${t.title}`;
              const body = `Tenggat waktu pukul ${t.due_time} WIB (${diffMinutes} menit lagi). Segera selesaikan tugas ini!`;
              this.showNotification({ title, body, tag });
              onTriggerToast?.(body, 'info');
            }
          }
        }
      }

      // B. High / Urgent priority uncompleted tasks reminder
      if ((t.priority === 'urgent' || t.priority === 'high') && currentHour >= 11) {
        const tag = `reminder_task_urgent_${t.id}_${todayStr}`;
        if (!this.triggeredTagHistory.has(tag)) {
          const title = `⚠️ Jangan Lupa Mengerjakan: ${t.title}`;
          const body = `Tugas prioritas ${t.priority.toUpperCase()} hari ini belum diselesaikan. Segera tuntaskan ikhtiar Anda.`;
          this.showNotification({ title, body, tag });
          onTriggerToast?.(body, 'alert');
        }
      }
    });

    // 3. SUBUH BRIEFING REMINDER (Around 04:00)
    if (currentHour === 4 && currentMin >= 0) {
      const tag = `reminder_subuh_briefing_${todayStr}`;
      if (!this.triggeredTagHistory.has(tag)) {
        const title = `🌅 Waktunya Briefing Subuh 04:00 WIB`;
        const body = `Buka Command Center untuk memeriksa jadwal kajian mudir, tugas prioritas, dan agenda pelajaran santri hari ini.`;
        this.showNotification({ title, body, tag });
        onTriggerToast?.(body, 'info');
      }
    }
  }

  /**
   * Start background watchdog timer (runs every 30s)
   */
  public startBackgroundWatchdog(getter: () => { tasks: any[]; kajian: any[]; todayStr: string; onTriggerToast?: any }) {
    if (this.watchdogInterval) clearInterval(this.watchdogInterval);
    this.watchdogInterval = setInterval(() => {
      try {
        const { tasks, kajian, todayStr, onTriggerToast } = getter();
        this.evaluateSmartReminders({
          tasks,
          kajian,
          todayStr,
          currentTime: new Date(),
          onTriggerToast,
        });
      } catch (e) {
        // silent
      }
    }, 30000);
  }

  public stopBackgroundWatchdog() {
    if (this.watchdogInterval) {
      clearInterval(this.watchdogInterval);
      this.watchdogInterval = null;
    }
  }
}

export const NotificationService = new NotificationEngine();
