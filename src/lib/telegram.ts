import {
  Task,
  KajianMudir,
  JadwalPelajaran,
  Goal,
  AppProfile,
  TelegramBotConfig,
  TelegramMessageLog,
} from '../types';
import { getTodayDateString, isDateValidForKajian } from './utils';

const STORAGE_KEYS = {
  TELEGRAM_CONFIG: 'cc_telegram_config_v1',
  TELEGRAM_LOGS: 'cc_telegram_logs_v1',
};

export const DEFAULT_TELEGRAM_CONFIG: TelegramBotConfig = {
  enabled: true,
  botToken: '8827713176:AAEFllzqATttvaJmjacH4HhXlypwwPQ-hiY',
  chatId: '1368186385',
  botUsername: 'erson_commandcenter_bot',
  webhookUrl: '',
  webhookActive: false,
  allowAllUsers: false,
  autoSendBriefing: true,
  autoSendKajian: true,
};

/**
 * Mendapatkan konfigurasi Telegram Bot yang tersimpan di browser
 */
export function getSavedTelegramConfig(): TelegramBotConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_TELEGRAM_CONFIG;
    }
    const raw = localStorage.getItem(STORAGE_KEYS.TELEGRAM_CONFIG);
    if (!raw) return DEFAULT_TELEGRAM_CONFIG;
    return { ...DEFAULT_TELEGRAM_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_TELEGRAM_CONFIG;
  }
}

/**
 * Menyimpan konfigurasi Telegram Bot ke localStorage dan sinkronisasi ke server
 */
export function saveTelegramConfig(config: TelegramBotConfig): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(STORAGE_KEYS.TELEGRAM_CONFIG, JSON.stringify(config));
    }
  } catch (err) {
    console.warn('Gagal menyimpan telegram config ke localStorage:', err);
  }
}

/**
 * Mengambil riwayat log pesan Telegram
 */
export function getTelegramLogs(): TelegramMessageLog[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = localStorage.getItem(STORAGE_KEYS.TELEGRAM_LOGS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Menambahkan catatan log ke daftar log Telegram
 */
export function appendTelegramLog(log: Omit<TelegramMessageLog, 'id' | 'timestamp'>): void {
  try {
    const current = getTelegramLogs();
    const newEntry: TelegramMessageLog = {
      id: `tg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      ...log,
    };
    const updated = [newEntry, ...current].slice(0, 50);
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(STORAGE_KEYS.TELEGRAM_LOGS, JSON.stringify(updated));
    }
  } catch (err) {
    console.warn('Gagal menyimpan log telegram:', err);
  }
}

export function clearTelegramLogs(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.removeItem(STORAGE_KEYS.TELEGRAM_LOGS);
    }
  } catch {}
}

/**
 * Validasi token dan ambil profil bot dari Telegram API
 */
export async function getTelegramBotMe(botToken: string): Promise<{ success: boolean; data?: any; message: string }> {
  const token = botToken.trim();
  if (!token) {
    return { success: false, message: 'Bot Token belum diisi' };
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    const data = await res.json();
    if (data.ok) {
      return {
        success: true,
        data: data.result,
        message: `Terhubung dengan @${data.result.username || data.result.first_name}`,
      };
    }
    return {
      success: false,
      message: data.description || 'Gagal memverifikasi token bot',
    };
  } catch (err: any) {
    return {
      success: false,
      message: 'Gagal menghubungi Telegram API: ' + (err?.message || 'Network error'),
    };
  }
}

/**
 * Mengirim pesan teks ke pengguna Telegram melalui Telegram Bot API
 */
export async function sendTelegramMessage(options: {
  botToken?: string;
  chatId?: string;
  text: string;
  parseMode?: 'Markdown' | 'HTML';
}): Promise<{ success: boolean; message: string; data?: any }> {
  const cfg = getSavedTelegramConfig();
  const token = (options.botToken || cfg.botToken || '').trim();
  const targetChatId = (options.chatId || cfg.chatId || '').trim();

  if (!token) {
    return { success: false, message: 'Bot Token Telegram belum dikonfigurasi.' };
  }
  if (!targetChatId) {
    return { success: false, message: 'Chat ID Telegram penerima belum diisi.' };
  }
  if (!options.text || !options.text.trim()) {
    return { success: false, message: 'Pesan Telegram tidak boleh kosong.' };
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: targetChatId,
        text: options.text,
        parse_mode: options.parseMode || 'HTML',
        disable_web_page_preview: true,
      }),
    });

    const data = await res.json();
    if (data.ok) {
      appendTelegramLog({
        direction: 'outgoing',
        chatId: targetChatId,
        commandOrText: options.text.slice(0, 100),
        status: 'success',
      });
      return { success: true, message: 'Pesan Telegram berhasil dikirim!', data: data.result };
    }

    appendTelegramLog({
      direction: 'outgoing',
      chatId: targetChatId,
      commandOrText: options.text.slice(0, 100),
      status: 'failed',
      error: data.description || 'Gagal mengirim pesan',
    });
    return { success: false, message: data.description || 'Gagal mengirim pesan via Telegram' };
  } catch (err: any) {
    appendTelegramLog({
      direction: 'outgoing',
      chatId: targetChatId,
      commandOrText: options.text.slice(0, 100),
      status: 'failed',
      error: err?.message,
    });
    return { success: false, message: 'Kesalahan jaringan Telegram: ' + err?.message };
  }
}

/**
 * Mendaftarkan Webhook URL ke Telegram Bot API
 */
export async function setTelegramWebhook(botToken: string, webhookUrl: string): Promise<{ success: boolean; message: string; data?: any }> {
  const token = botToken.trim();
  const url = webhookUrl.trim();

  if (!token) return { success: false, message: 'Bot Token belum diisi' };
  if (!url) return { success: false, message: 'Webhook URL belum diisi' };

  try {
    const endpoint = `https://api.telegram.org/bot${token}/setWebhook?url=${encodeURIComponent(url)}&drop_pending_updates=true`;
    const res = await fetch(endpoint);
    const data = await res.json();

    if (data.ok) {
      return {
        success: true,
        message: 'Webhook Telegram berhasil diaktifkan: ' + data.description,
        data: data.result,
      };
    }
    return { success: false, message: data.description || 'Gagal mengaktifkan webhook' };
  } catch (err: any) {
    return { success: false, message: 'Gagal mengatur webhook: ' + err?.message };
  }
}

/**
 * Mengecek status Webhook saat ini di Telegram
 */
export async function getTelegramWebhookInfo(botToken: string): Promise<{ success: boolean; data?: any; message: string }> {
  const token = botToken.trim();
  if (!token) return { success: false, message: 'Bot Token belum diisi' };

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
    const data = await res.json();
    if (data.ok) {
      return { success: true, data: data.result, message: 'Status webhook berhasil dimuat' };
    }
    return { success: false, message: data.description || 'Gagal membaca webhook info' };
  } catch (err: any) {
    return { success: false, message: err?.message };
  }
}

/**
 * Menghapus webhook (kembali ke mode getUpdates/polling jika diinginkan)
 */
export async function deleteTelegramWebhook(botToken: string): Promise<{ success: boolean; message: string }> {
  const token = botToken.trim();
  if (!token) return { success: false, message: 'Bot Token belum diisi' };

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`);
    const data = await res.json();
    if (data.ok) {
      return { success: true, message: 'Webhook berhasil dihapus.' };
    }
    return { success: false, message: data.description || 'Gagal menghapus webhook' };
  } catch (err: any) {
    return { success: false, message: err?.message };
  }
}

/**
 * Sinkronkan konfigurasi Telegram ke server backend
 */
export async function syncTelegramConfigToServer(config: TelegramBotConfig): Promise<{ success: boolean; message: string }> {
  try {
    const res = await fetch('/api/telegram/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return { success: data.success, message: data.message || 'Konfigurasi tersinkron ke server daemon' };
  } catch (err: any) {
    return { success: false, message: 'Gagal sinkron ke server: ' + err?.message };
  }
}

// ============================================================================
// FORMATTERS & COMMAND BUILDERS
// ============================================================================

/**
 * Format balasan HTML untuk perintah /tugas
 */
export function buildTodayTasksReply(tasks: Task[], todayStr: string): string {
  const pendingTasks = tasks.filter((t) => {
    if (t.completed) return false;
    return (
      t.due_date === todayStr ||
      Boolean(t.due_date && t.due_date < todayStr) ||
      (!t.due_date && t.is_daily_routine)
    );
  });

  const completedToday = tasks.filter((t) => t.completed && (t.due_date === todayStr || t.created_at?.startsWith(todayStr)));

  let msg = `📋 <b>DAFTAR TUGAS HARI INI</b>\n`;
  msg += `📅 Tanggal: <code>${todayStr}</code>\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

  if (pendingTasks.length === 0) {
    msg += `✅ <b>Alhamdulillah, semua tugas hari ini telah rampung!</b>\n`;
    if (completedToday.length > 0) {
      msg += `<i>(${completedToday.length} tugas selesai hari ini)</i>\n`;
    }
  } else {
    msg += `⏳ <b>${pendingTasks.length} Tugas Menunggu Diselesaikan:</b>\n\n`;

    pendingTasks.forEach((t, idx) => {
      const pBadge =
        t.priority === 'urgent'
          ? '🔴 [URGENT]'
          : t.priority === 'high'
          ? '🔴 [HIGH]'
          : t.priority === 'medium'
          ? '🟡 [MED]'
          : '🟢 [LOW]';

      const isOverdue = Boolean(t.due_date && t.due_date < todayStr);
      const overdueTag = isOverdue ? ` ⚠️ <i>[Terlewat Deadline: ${t.due_date}]</i>` : '';
      const timeTag = t.due_time ? ` (Pukul ${t.due_time} WIB)` : '';

      msg += `${idx + 1}. ${pBadge} <b>${escapeHtml(t.title)}</b>${timeTag}${overdueTag}\n`;
      if (t.description) {
        msg += `   <i>${escapeHtml(t.description)}</i>\n`;
      }
    });

    if (completedToday.length > 0) {
      msg += `\n✅ <i>${completedToday.length} tugas lainnya sudah selesai hari ini.</i>\n`;
    }
  }

  msg += `\n━━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `💡 <i>Ketik /bantuan untuk melihat perintah lainnya.</i>`;
  return msg;
}

/**
 * Format balasan HTML untuk perintah /kajian
 */
export function buildTodayKajianReply(kajianList: KajianMudir[], todayStr: string): string {
  const todayKajian = kajianList.filter((k) => isDateValidForKajian(todayStr, k));

  let msg = `🕌 <b>AGENDA KAJIAN MUDIR HARI INI</b>\n`;
  msg += `📅 Tanggal: <code>${todayStr}</code>\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

  if (todayKajian.length === 0) {
    msg += `• <i>Tidak ada agenda kajian mudir yang terjadwal untuk hari ini.</i>\n`;
  } else {
    todayKajian.forEach((k, idx) => {
      let timeLabel = '';
      if (k.time_session && k.time_session.trim()) {
        timeLabel = k.time_session.trim();
      } else if (k.time_start && k.time_end) {
        timeLabel = `${k.time_start} - ${k.time_end} WIB`;
      } else if (k.time_start) {
        timeLabel = `${k.time_start} WIB`;
      } else {
        timeLabel = 'Waktu Fleksibel';
      }

      msg += `<b>${idx + 1}. ${escapeHtml(k.title)}</b>\n`;
      msg += `   ⏰ Waktu: <b>${timeLabel}</b>\n`;
      msg += `   👤 Pemateri: <i>${escapeHtml(k.mudir_name)}</i>\n`;
      msg += `   📍 Lokasi: ${escapeHtml(k.location)}\n`;
      msg += `   📖 Materi: ${escapeHtml(k.materi)}\n`;
      if (k.kitab_rujukan) {
        msg += `   📚 Kitab: <i>${escapeHtml(k.kitab_rujukan)}</i>\n`;
      }

      // Catatan pertemuan lalu jika ada
      if (k.notes_history && k.notes_history.length > 0) {
        const priorNotes = [...k.notes_history]
          .filter((n) => !n.date || n.date < todayStr)
          .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        const lastNote = priorNotes[0] || k.notes_history[0];
        if (lastNote && (lastNote.ringkasan || lastNote.materi_dibahas)) {
          const summary = lastNote.ringkasan || lastNote.materi_dibahas;
          msg += `   📝 <i>Sesi Lalu: "${escapeHtml(summary)}"</i>\n`;
        }
      }

      if (k.wajib_isi_jam_21) {
        msg += `   ⚠️ <i>Wajib mengisi resume tausiyah pukul 21:00 WIB</i>\n`;
      }
      msg += `\n`;
    });
  }

  msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `💡 <i>Ketik /tugas untuk memeriksa daftar pekerjaan hari ini.</i>`;
  return msg;
}

/**
 * Format balasan HTML untuk perintah /pelajaran
 */
export function buildTodayPelajaranReply(pelajaranList: JadwalPelajaran[], dayOfWeek: number, todayStr: string): string {
  const todayPelajaran = pelajaranList.filter((p) => p.hari === dayOfWeek);

  let msg = `🎓 <b>JADWAL PELAJARAN & HALAQAH SANTRI</b>\n`;
  msg += `📅 Tanggal: <code>${todayStr}</code>\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

  if (todayPelajaran.length === 0) {
    msg += `• <i>Tidak ada jadwal pelajaran santri terjadwal hari ini.</i>\n`;
  } else {
    todayPelajaran.forEach((p, idx) => {
      msg += `<b>${idx + 1}. [${p.jam_mulai} - ${p.jam_selesai} WIB] ${escapeHtml(p.mata_pelajaran)}</b>\n`;
      msg += `   • Pengajar: <i>${escapeHtml(p.asatidz)}</i>\n`;
      msg += `   • Ruang: ${escapeHtml(p.ruang_kelas)} (${p.kategori})\n`;
      if (p.keterangan) {
        msg += `   • Keterangan: <i>${escapeHtml(p.keterangan)}</i>\n`;
      }
    });
  }

  msg += `\n━━━━━━━━━━━━━━━━━━━━━`;
  return msg;
}

/**
 * Format balasan HTML untuk perintah /target atau /goals
 */
export function buildTodayGoalsReply(goals: Goal[]): string {
  let msg = `🎯 <b>PROGRES TARGET & DISIPLIN HARIAN</b>\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

  if (goals.length === 0) {
    msg += `• <i>Belum ada target yang dikonfigurasi.</i>\n`;
  } else {
    goals.forEach((g, idx) => {
      const pct = g.target_value > 0 ? Math.min(100, Math.round((g.current_value / g.target_value) * 100)) : 0;
      const statusIcon = g.completed || pct >= 100 ? '✅' : '⏳';
      const typeLabel = g.is_daily_routine ? 'Harian' : 'Jangka Panjang';

      msg += `${statusIcon} <b>${idx + 1}. ${escapeHtml(g.title)}</b> (${typeLabel})\n`;
      msg += `   Capaian: <b>${g.current_value}/${g.target_value} ${g.unit || ''}</b> (${pct}%)\n`;
      if (g.description) {
        msg += `   <i>${escapeHtml(g.description)}</i>\n`;
      }
    });
  }

  msg += `\n━━━━━━━━━━━━━━━━━━━━━`;
  return msg;
}

/**
 * Format balasan bantuan /start & /bantuan
 */
export function buildHelpReply(profile?: AppProfile): string {
  const salutation = profile?.title_salutation || 'Ustadz';
  const name = profile?.name ? ` ${profile.name}` : '';

  let msg = `🤖 <b>COMMAND CENTER TELEGRAM ASISTEN</b>\n`;
  msg += `Assalamu'alaikum Warahmatullahi Wabarakatuh, ${salutation}${name}.\n\n`;
  msg += `Asisten siap membantu Anda memantau seluruh aktivitas markaz secara realtime.\n\n`;
  msg += `📌 <b>Perintah Cepat yang Tersedia:</b>\n`;
  msg += `• /tugas — Menampilkan daftar tugas pending hari ini\n`;
  msg += `• /kajian — Jadwal kajian mudir & materi pertemuan lalu\n`;
  msg += `• /pelajaran — Jadwal KBM & halaqah santri hari ini\n`;
  msg += `• /target — Progres capaian target rutin harian (tilawah, dzikir, dll)\n`;
  msg += `• /briefing — Ringkasan lengkap eksekutif harian\n`;
  msg += `• /tambah &lt;judul tugas&gt; — Tambah tugas baru ke Command Center\n`;
  msg += `• /bantuan — Tampilkan daftar panduan perintah ini\n\n`;
  msg += `💡 <i>Anda juga bisa bertanya langsung secara santai, misalnya: "ada tugas apa aja hari ini?"</i>`;
  return msg;
}

/**
 * Format balasan HTML untuk ringkasan briefing eksekutif
 */
export function buildExecutiveBriefingReply(context: {
  profile?: AppProfile;
  tasks: Task[];
  kajianList: KajianMudir[];
  pelajaranList: JadwalPelajaran[];
  goals: Goal[];
  todayStr: string;
}): string {
  const { profile, tasks, kajianList, pelajaranList, goals, todayStr } = context;
  const salutation = profile?.title_salutation || 'Ustadz';
  const name = profile?.name ? ` ${profile.name}` : '';

  const pendingTasks = tasks.filter((t) => !t.completed);
  const urgentTasks = pendingTasks.filter((t) => t.priority === 'urgent' || t.priority === 'high');
  const todayKajian = kajianList.filter((k) => isDateValidForKajian(todayStr, k));
  const dateObj = new Date(todayStr);
  const dayOfWeek = isNaN(dateObj.getDay()) ? 1 : dateObj.getDay();
  const todayPelajaran = pelajaranList.filter((p) => p.hari === dayOfWeek);

  let msg = `🌅 <b>BRIEFING EKSEKUTIF HARIAN COMMAND CENTER</b>\n`;
  msg += `📅 Tanggal: <code>${todayStr}</code>\n`;
  msg += `👤 Ditujukan untuk: <b>${escapeHtml(salutation)}${escapeHtml(name)}</b>\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

  msg += `📊 <b>Ringkasan Beban Kerja Hari Ini:</b>\n`;
  msg += `• 🕌 Kajian Mudir: <b>${todayKajian.length} agenda</b>\n`;
  msg += `• 🎓 Jadwal Santri: <b>${todayPelajaran.length} sesi ta'lim</b>\n`;
  msg += `• 📋 Tugas Aktif: <b>${pendingTasks.length} task</b> (${urgentTasks.length} prioritas tinggi)\n`;
  msg += `• 🎯 Target Disiplin: <b>${goals.length} target rutin</b>\n\n`;

  if (todayKajian.length > 0) {
    msg += `🕌 <b>Kajian Hari Ini:</b>\n`;
    todayKajian.forEach((k, i) => {
      const time = k.time_session || (k.time_start ? `${k.time_start} WIB` : 'Fleksibel');
      msg += `  ${i + 1}. <b>${escapeHtml(k.title)}</b> (${time} @ ${escapeHtml(k.location)})\n`;
    });
    msg += `\n`;
  }

  if (urgentTasks.length > 0) {
    msg += `⚡ <b>Tugas Utama / Prioritas:</b>\n`;
    urgentTasks.slice(0, 3).forEach((t, i) => {
      msg += `  ${i + 1}. <b>${escapeHtml(t.title)}</b>${t.due_time ? ` (${t.due_time} WIB)` : ''}\n`;
    });
    msg += `\n`;
  }

  msg += `💡 <i>Ketik /tugas untuk rincian semua pekerjaan atau /kajian untuk detail materi.</i>\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━`;
  return msg;
}

export interface TelegramPollingTelemetry {
  active: boolean;
  mode: 'polling' | 'webhook' | 'stopped';
  generation: number;
  startedAt?: string;
  lastPollAttemptAt?: string;
  lastPollSuccessAt?: string;
  lastUpdateAt?: string;
  lastHttpStatus?: number;
  lastError?: string;
  consecutiveErrors: number;
  updatesProcessed: number;
}

export interface ServerTelegramStatusResponse {
  success: boolean;
  config?: TelegramBotConfig;
  logs?: TelegramMessageLog[];
  pollingStatus?: TelegramPollingTelemetry;
  supabaseStatus?: {
    status: string;
    blockedUntil?: string;
    lastError?: string;
    consecutiveErrors?: number;
  };
}

/**
 * Mengambil konfigurasi dari server daemon
 */
export async function fetchServerTelegramConfig(): Promise<TelegramBotConfig | null> {
  try {
    const res = await fetch('/api/telegram/config');
    if (!res.ok) return null;
    const data = await res.json();
    return data.config || null;
  } catch {
    return null;
  }
}

/**
 * Mengambil status lengkap server daemon Telegram (config, logs, polling watchdog, supabase status)
 */
export async function fetchServerTelegramStatus(): Promise<ServerTelegramStatusResponse> {
  try {
    const res = await fetch('/api/telegram/config');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err: any) {
    return {
      success: false,
      pollingStatus: {
        active: false,
        mode: 'stopped',
        generation: 0,
        consecutiveErrors: 1,
        updatesProcessed: 0,
        lastError: err?.message || 'Gagal terhubung ke backend server',
      },
    };
  }
}

/**
 * Memaksa restart loop Telegram Long Polling pada backend server
 */
export async function restartServerTelegramPolling(): Promise<{
  success: boolean;
  message?: string;
  pollingStatus?: TelegramPollingTelemetry;
  error?: string;
}> {
  try {
    const res = await fetch('/api/telegram/restart-polling', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    return await res.json();
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Gagal me-restart polling Telegram',
    };
  }
}

/**
 * Mengirim pesan uji coba langsung melalui backend server
 */
export async function sendTestMessageViaServer(text?: string): Promise<{ success: boolean; message: string; response?: any }> {
  try {
    const res = await fetch('/api/telegram/test-send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text }),
    });
    const data = await res.json();
    return data;
  } catch (err: any) {
    return { success: false, message: 'Gagal mengirim pesan uji coba: ' + (err?.message || 'Network error') };
  }
}

/**
 * Memproses kata kunci berbasis waktu seperti 'besok', 'hari ini', 'kemarin', atau 'pekan ini'
 * dan memetakannya ke rentang tanggal atau tanggal target yang sesuai.
 */
export function parseIntent(text: string): {
  intent: 'tugas' | 'kajian' | 'pelajaran' | 'target' | 'briefing' | 'bantuan' | 'unknown';
  targetDateStr: string;
  dateLabel: string;
} {
  const raw = (text || '').trim().toLowerCase();
  const now = new Date();
  
  // Tanggal Hari Ini (WIB/Local reference)
  const todayDate = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const todayStr = todayDate.toISOString().slice(0, 10);

  // Tanggal Besok
  const tomorrowDate = new Date(todayDate);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowStr = tomorrowDate.toISOString().slice(0, 10);

  // Tanggal Kemarin
  const yesterdayDate = new Date(todayDate);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayStr = yesterdayDate.toISOString().slice(0, 10);

  let targetDateStr = todayStr;
  let dateLabel = 'Hari Ini';

  if (raw.includes('besok')) {
    targetDateStr = tomorrowStr;
    dateLabel = 'Besok';
  } else if (raw.includes('kemarin')) {
    targetDateStr = yesterdayStr;
    dateLabel = 'Kemarin';
  } else if (raw.includes('lusa')) {
    const lusaDate = new Date(todayDate);
    lusaDate.setDate(lusaDate.getDate() + 2);
    targetDateStr = lusaDate.toISOString().slice(0, 10);
    dateLabel = 'Lusa';
  }

  let intent: 'tugas' | 'kajian' | 'pelajaran' | 'target' | 'briefing' | 'bantuan' | 'unknown' = 'unknown';

  if (raw.startsWith('/start') || raw.startsWith('/bantuan') || raw.startsWith('/help') || raw.includes('bantuan') || raw.includes('tolong')) {
    intent = 'bantuan';
  } else if (raw.includes('tugas') || raw.includes('pekerjaan') || raw.includes('kerjaan') || raw.includes('ada apa aja')) {
    intent = 'tugas';
  } else if (raw.includes('kajian') || raw.includes('mudir') || raw.includes('tausiyah') || raw.includes('majelis')) {
    intent = 'kajian';
  } else if (raw.includes('pelajaran') || raw.includes('jadwal') || raw.includes('santri') || raw.includes('halaqah') || raw.includes('mengajar')) {
    intent = 'pelajaran';
  } else if (raw.includes('target') || raw.includes('tilawah') || raw.includes('dzikir') || raw.includes('mutabaah') || raw.includes('goals')) {
    intent = 'target';
  } else if (raw.includes('briefing') || raw.includes('ringkasan')) {
    intent = 'briefing';
  } else if (raw.startsWith('/tugas')) {
    intent = 'tugas';
  } else if (raw.startsWith('/kajian')) {
    intent = 'kajian';
  } else if (raw.startsWith('/pelajaran')) {
    intent = 'pelajaran';
  } else if (raw.startsWith('/target')) {
    intent = 'target';
  } else if (raw.startsWith('/briefing')) {
    intent = 'briefing';
  }

  return {
    intent,
    targetDateStr,
    dateLabel,
  };
}

/**
 * Simulasi pemrosesan perintah interaktif bot di sisi client
 */
export function simulateIncomingCommand(
  inputCommand: string,
  context: {
    tasks: Task[];
    kajianList: KajianMudir[];
    pelajaranList: JadwalPelajaran[];
    goals: Goal[];
    profile?: AppProfile;
  }
): { command: string; reply: string } {
  const parsed = parseIntent(inputCommand);
  const targetStr = parsed.targetDateStr;
  const dateObj = new Date(targetStr);
  const dayOfWeek = isNaN(dateObj.getDay()) ? new Date().getDay() : dateObj.getDay();

  const formattedIndoDate = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'full',
    timeZone: 'Asia/Jakarta',
  }).format(dateObj);

  if (parsed.intent === 'bantuan') {
    return {
      command: '/bantuan',
      reply: buildHelpReply(context.profile),
    };
  }

  if (parsed.intent === 'tugas') {
    const tasksForDate = context.tasks.filter((t) => {
      if (parsed.dateLabel === 'Besok') {
        return t.due_date === targetStr;
      }
      return (
        t.due_date === targetStr ||
        Boolean(t.due_date && t.due_date < targetStr && !t.completed) ||
        (!t.due_date && t.is_daily_routine)
      );
    });
    
    let msg = `📋 <b>DAFTAR TUGAS (${parsed.dateLabel.toUpperCase()})</b>\n`;
    msg += `📅 Tanggal: <code>${targetStr}</code> (${formattedIndoDate})\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

    if (tasksForDate.length === 0) {
      msg += `✅ <b>Tidak ada tugas tertunda untuk ${parsed.dateLabel.toLowerCase()}.</b>\n`;
    } else {
      msg += `⏳ <b>${tasksForDate.length} Tugas Tercatat:</b>\n\n`;
      tasksForDate.forEach((t, idx) => {
        const pBadge =
          t.priority === 'urgent'
            ? '🔴 [URGENT]'
            : t.priority === 'high'
            ? '🔴 [HIGH]'
            : t.priority === 'medium'
            ? '🟡 [MED]'
            : '🟢 [LOW]';
        const timeTag = t.due_time ? ` (${t.due_time} WIB)` : '';
        const statusIcon = t.completed ? '✅' : '⏳';
        msg += `${statusIcon} ${idx + 1}. ${pBadge} <b>${escapeHtml(t.title)}</b>${timeTag}\n`;
        if (t.description) {
          msg += `   <i>${escapeHtml(t.description)}</i>\n`;
        }
      });
    }
    msg += `\n━━━━━━━━━━━━━━━━━━━━━`;
    return { command: '/tugas', reply: msg };
  }

  if (parsed.intent === 'kajian') {
    const matchingKajian = context.kajianList.filter((k) => isDateValidForKajian(targetStr, k));
    let msg = `🕌 <b>AGENDA KAJIAN MUDIR (${parsed.dateLabel.toUpperCase()})</b>\n`;
    msg += `📅 Tanggal: <code>${targetStr}</code> (${formattedIndoDate})\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

    if (matchingKajian.length === 0) {
      msg += `• <i>Tidak ada agenda kajian mudir yang terjadwal untuk ${parsed.dateLabel.toLowerCase()}.</i>\n`;
    } else {
      matchingKajian.forEach((k, idx) => {
        let timeLabel = k.time_session || (k.time_start ? `${k.time_start} - ${k.time_end || ''} WIB` : 'Waktu Fleksibel');
        msg += `<b>${idx + 1}. ${escapeHtml(k.title)}</b>\n`;
        msg += `   ⏰ Waktu: <b>${timeLabel}</b>\n`;
        msg += `   👤 Pemateri: <i>${escapeHtml(k.mudir_name)}</i>\n`;
        msg += `   📍 Lokasi: ${escapeHtml(k.location)}\n`;
        msg += `   📖 Materi: ${escapeHtml(k.materi)}\n\n`;
      });
    }
    msg += `━━━━━━━━━━━━━━━━━━━━━`;
    return { command: '/kajian', reply: msg };
  }

  if (parsed.intent === 'pelajaran') {
    const matchingPelajaran = context.pelajaranList.filter((p) => p.hari === dayOfWeek);
    let msg = `🎓 <b>JADWAL PELAJARAN & HALAQAH (${parsed.dateLabel.toUpperCase()})</b>\n`;
    msg += `📅 Tanggal: <code>${targetStr}</code> (${formattedIndoDate})\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

    if (matchingPelajaran.length === 0) {
      msg += `• <i>Tidak ada jadwal pelajaran santri untuk ${parsed.dateLabel.toLowerCase()}.</i>\n`;
    } else {
      matchingPelajaran.forEach((p, idx) => {
        msg += `<b>${idx + 1}. [${p.jam_mulai} - ${p.jam_selesai} WIB] ${escapeHtml(p.mata_pelajaran)}</b>\n`;
        msg += `   • Pengajar: <i>${escapeHtml(p.asatidz)}</i>\n`;
        msg += `   • Ruang: ${escapeHtml(p.ruang_kelas)} (${p.kategori})\n`;
        if (p.keterangan) {
          msg += `   • Keterangan: <i>${escapeHtml(p.keterangan)}</i>\n`;
        }
      });
    }
    msg += `\n━━━━━━━━━━━━━━━━━━━━━`;
    return { command: '/pelajaran', reply: msg };
  }

  if (parsed.intent === 'target') {
    return { command: '/target', reply: buildTodayGoalsReply(context.goals) };
  }

  if (parsed.intent === 'briefing') {
    return { command: '/briefing', reply: buildExecutiveBriefingReply({ ...context, todayStr: targetStr }) };
  }

  // Fallback
  return {
    command: inputCommand,
    reply: `🤖 <b>Command Center Bot</b>\n\nPerintah atau pertanyaan <i>"${escapeHtml(inputCommand)}"</i> tidak dikenali.\n\nKetik <b>/tugas</b> atau tanyakan jadwal hari ini / besok (contoh: <i>"besok ada kajian apa?"</i>).`,
  };
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * TelegramBotService namespace
 */
export const TelegramBotService = {
  getSavedConfig: getSavedTelegramConfig,
  saveConfig: saveTelegramConfig,
  getLogs: getTelegramLogs,
  appendLog: appendTelegramLog,
  clearLogs: clearTelegramLogs,
  getBotMe: getTelegramBotMe,
  sendMessage: sendTelegramMessage,
  setWebhook: setTelegramWebhook,
  getWebhookInfo: getTelegramWebhookInfo,
  deleteWebhook: deleteTelegramWebhook,
  syncConfigToServer: syncTelegramConfigToServer,
  fetchServerConfig: fetchServerTelegramConfig,
  fetchServerStatus: fetchServerTelegramStatus,
  restartPolling: restartServerTelegramPolling,
  testServerSend: sendTestMessageViaServer,
  parseIntent,
  simulateIncomingCommand,
  buildTodayTasksReply,
  buildTodayKajianReply,
  buildTodayPelajaranReply,
  buildTodayGoalsReply,
  buildExecutiveBriefingReply,
  buildHelpReply,
};

