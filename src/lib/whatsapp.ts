import { Task, KajianMudir, JadwalPelajaran, Goal, AppProfile, WAGatewayConfig, WADispatchLog, WAGatewayProvider } from '../types';
import { formatIndonesianDate, getTodayDateString, generateId, formatHijriDate } from './utils';
import { getSupabaseClient } from './supabase';

const STORAGE_KEY_WA_CONFIG = 'command_center_wa_gateway_config_v1';
const STORAGE_KEY_WA_LOGS = 'command_center_wa_dispatch_logs_v1';

export interface WhatsAppBriefingOptions {
  profile: AppProfile;
  tasks: Task[];
  kajian: KajianMudir[];
  pelajaran: JadwalPelajaran[];
  goals: Goal[];
  recipientPhone?: string;
  category?: 'full' | 'tasks' | 'kajian' | 'kajian_0330' | 'pelajaran' | 'goals';
  allKajianList?: KajianMudir[];
  lastWeekKajianNotes?: string;
}

export const DEFAULT_WA_GATEWAY_CONFIG: WAGatewayConfig = {
  enabled: true,
  provider: 'fonnte',
  apiKey: 'EV1vietWqNJdn7BbTxtp',
  apiUrl: 'https://api.fonnte.com/send',
  recipientPhone: '6282247134797',
  autoSend0330: true,
  autoSend0530: true,
  autoSend2100: true,
};

export function getSavedWAGatewayConfig(): WAGatewayConfig {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY_WA_CONFIG);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_WA_GATEWAY_CONFIG,
          ...parsed,
          apiKey: (parsed.apiKey && String(parsed.apiKey).trim())
            ? String(parsed.apiKey).trim()
            : DEFAULT_WA_GATEWAY_CONFIG.apiKey,
          recipientPhone: (parsed.recipientPhone && String(parsed.recipientPhone).trim() && parsed.recipientPhone !== '081234567890')
            ? formatWhatsAppPhoneNumber(String(parsed.recipientPhone).trim())
            : DEFAULT_WA_GATEWAY_CONFIG.recipientPhone,
        };
      }
    }
  } catch (e) {
    console.error('Failed to parse WA gateway config:', e);
  }
  return DEFAULT_WA_GATEWAY_CONFIG;
}

export function saveWAGatewayConfig(config: WAGatewayConfig): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_WA_CONFIG, JSON.stringify(config));
    }
  } catch (e) {
    console.error('Failed to save WA gateway config:', e);
  }
}

export function getWADispatchLogs(): WADispatchLog[] {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY_WA_LOGS);
      if (raw) {
        return JSON.parse(raw);
      }
    }
  } catch (e) {
    console.error('Failed to parse WA logs:', e);
  }
  return [];
}

export function saveWADispatchLog(log: WADispatchLog): void {
  try {
    const logs = getWADispatchLogs();
    const updated = [log, ...logs].slice(0, 50); // Keep last 50 logs
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_WA_LOGS, JSON.stringify(updated));
    }
  } catch (e) {
    console.error('Failed to save WA log:', e);
  }
}

export function clearWADispatchLogs(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY_WA_LOGS);
    }
  } catch (e) {
    console.error('Failed to clear WA logs:', e);
  }
}

/**
 * Membersihkan nomor telepon agar sesuai format internasional WhatsApp (628xxx)
 */
export function formatWhatsAppPhoneNumber(phone: string): string {
  let cleaned = String(phone || '').replace(/[^0-9]/g, '');
  if (cleaned.startsWith('0')) {
    cleaned = '62' + cleaned.slice(1);
  } else if (cleaned.startsWith('+62')) {
    cleaned = cleaned.slice(1);
  } else if (!cleaned.startsWith('62') && cleaned.length > 5) {
    cleaned = '62' + cleaned;
  }
  return cleaned;
}

/**
 * Ekstraksi catatan minggu lalu KHUSUS untuk kajian yang terjadwal HARI INI saja.
 * Aturan tegas:
 * 1. Jika hari ini tidak ada kajian, return null (jangan kirim catatan apapun).
 * 2. Hanya ambil catatan dari kajian yang sama persis yang terjadwal hari ini (bukan catatan kajian lain).
 *    Misal: Hari ini Selasa ada Kajian 1, maka hanya ambil catatan sesi pekan lalu dari Kajian 1 itu sendiri.
 * 3. Jika kajian hari ini belum memiliki catatan di sesi sebelumnya (pekan lalu), return null (jangan kirim catatan).
 */
export function buildTodayKajianLastWeekNotes(todayKajian: KajianMudir[], todayDateStr?: string): string | null {
  if (!todayKajian || todayKajian.length === 0) {
    return null;
  }

  const todayStr = todayDateStr || getTodayDateString();
  const notesEntries: string[] = [];

  todayKajian.forEach((k) => {
    if (!k.notes_history || k.notes_history.length === 0) return;

    // Ambil HANYA catatan sebelum hari ini (sesi pertemuan pekan sebelumnya), diurutkan tanggal terbaru
    const priorNotes = [...k.notes_history]
      .filter((n) => n.date && n.date < todayStr)
      .sort((a, b) => (b.date > a.date ? 1 : -1));

    // Jika tidak ada catatan sebelum hari ini, berarti belum ada catatan sesi pekan lalu
    if (priorNotes.length === 0) {
      return;
    }

    const lastNote = priorNotes[0];
    const hasContent = Boolean(
      (lastNote.materi_dibahas && lastNote.materi_dibahas.trim()) ||
      (lastNote.ringkasan && lastNote.ringkasan.trim()) ||
      (lastNote.catatan_penting && lastNote.catatan_penting.trim())
    );

    if (lastNote && hasContent) {
      let text = `• *${k.title}* (_${k.mudir_name}_) - Sesi Lalu (${lastNote.date}):\n`;
      if (lastNote.materi_dibahas && lastNote.materi_dibahas.trim()) {
        text += `   - Pembahasan Lalu: _${lastNote.materi_dibahas.trim()}_\n`;
      }
      if (lastNote.ringkasan && lastNote.ringkasan.trim()) {
        text += `   - Ringkasan Tausiyah: "${lastNote.ringkasan.trim()}"\n`;
      }
      if (lastNote.catatan_penting && lastNote.catatan_penting.trim()) {
        text += `   - Poin Penting: ${lastNote.catatan_penting.trim()}`;
      }
      notesEntries.push(text.trimEnd());
    }
  });

  if (notesEntries.length === 0) {
    return null;
  }

  return notesEntries.join('\n\n');
}

/**
 * Format pengingat kajian mudir pukul 03:30 Subuh sesuai format tepat yang diminta:
 * Bismillah,
 * Kegitan hari ini (Selasa Ke - 1)
 * - Masjid Fathurrahman, Ba'da Maghrib (terakhir: Ali Imran 157-162 - belajar dari peristiwa perang uhud )
 * - masjid at taqwa, ba'da isya (terakhir: )
 *
 * terakhir = ringkasan tausiyah kajian lalu
 */
export function build0330KajianReminderMessage(options: {
  kajian: KajianMudir[];
  date?: Date;
  dayName?: string;
  weekOfMonth?: number;
}): string {
  const targetDate = options.date || new Date();
  const todayStr = getTodayDateString();
  const dayNames = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const dayName = options.dayName || dayNames[targetDate.getDay()];
  const weekOfMonth = options.weekOfMonth || Math.min(5, Math.max(1, Math.ceil(targetDate.getDate() / 7)));

  let msg = `Bismillah,\nKegitan hari ini (${dayName} Ke - ${weekOfMonth})\n`;

  const validKajian = options.kajian || [];
  if (validKajian.length === 0) {
    msg += `- (Tidak ada agenda kajian mudir terjadwal untuk hari ini)`;
    return msg;
  }

  const lines = validKajian.map((k) => {
    const loc = k.location?.trim() || 'Masjid Jami\'';

    // Sesi / waktu kajian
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

    // Ambil ringkasan tausiyah sesi sebelumnya
    let lastSummary = '';
    if (k.notes_history && Array.isArray(k.notes_history) && k.notes_history.length > 0) {
      const priorNotes = [...k.notes_history]
        .filter((n) => !n.date || n.date < todayStr)
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

      const lastNote = priorNotes[0] || k.notes_history[0];
      if (lastNote) {
        const parts: string[] = [];
        if (lastNote.materi_dibahas && lastNote.materi_dibahas.trim()) {
          parts.push(lastNote.materi_dibahas.trim());
        }
        if (lastNote.ringkasan && lastNote.ringkasan.trim()) {
          parts.push(lastNote.ringkasan.trim());
        }
        if (parts.length > 0) {
          lastSummary = parts.join(' - ');
        } else if (lastNote.catatan_penting && lastNote.catatan_penting.trim()) {
          lastSummary = lastNote.catatan_penting.trim();
        }
      }
    }

    const terakhirLabel = lastSummary ? `(terakhir: ${lastSummary} )` : `(terakhir: )`;
    return `- ${loc}, ${timeLabel} ${terakhirLabel}`;
  });

  msg += lines.join('\n');
  return msg;
}

/**
 * Alias untuk kompatibilitas ke belakang
 */
export function buildLastWeekKajianNotesSummary(kajianList: KajianMudir[]): string {
  const result = buildTodayKajianLastWeekNotes(kajianList);
  return result || '';
}

/**
 * Menyusun pesan laporan & notifikasi terstruktur khas WhatsApp
 */
export function generateWhatsAppMessage(options: WhatsAppBriefingOptions): string {
  const { profile, tasks, kajian, pelajaran, goals, category = 'full', lastWeekKajianNotes } = options;
  const today = new Date();
  const dateStr = formatIndonesianDate(today, { withDay: true, withYear: true });
  const hijriStr = formatHijriDate(today);
  const todayStr = getTodayDateString();

  const titleSalutation = profile.title_salutation || 'Ustadz';
  const name = profile.name || '';
  const institution = profile.institution || '';
  const role = profile.role || 'Pengajar';

  // Filter items for today
  const pendingTasks = tasks.filter((t) => !t.completed);
  const hasKajianToday = kajian && kajian.length > 0;

  // Catatan pekan lalu HANYA untuk kajian yang terjadwal HARI INI:
  // "kalau gada kajian gausah dikirm catatanya"
  // "misal minggu lalu hari selasa kajian 1 ada catatan bla bla, kemudian yg dikirm ada catatan yg itu, bukan catatan kajian yg lain"
  let effectiveLastWeekNotes: string | null = null;
  if (hasKajianToday) {
    if (lastWeekKajianNotes !== undefined) {
      effectiveLastWeekNotes = lastWeekKajianNotes.trim() ? lastWeekKajianNotes.trim() : null;
    } else {
      effectiveLastWeekNotes = buildTodayKajianLastWeekNotes(kajian, todayStr);
    }
  }

  // 1. FULL EXECUTIVE DAILY BRIEFING (DIKIRIM OTOMATIS PUKUL 04:00 SUBUH)
  if (category === 'full') {
    let sectionNum = 1;
    let msg = `━━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `*COMMAND CENTER EKSEKUTIF*\n`;
    // msg += `*${institution.toUpperCase()}*\n`;
    msg += `*BRIEFING HARIAN SUBUH 04:00 WIB*\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;
    msg += `📅 *Hari/Tanggal:* ${dateStr}\n`;
    msg += `🌙 *Penanggalan Hijriah:* ${hijriStr}\n\n`;

    // A. AGENDA KAJIAN MUDIR HARI INI
    msg += `🕌 *${sectionNum++}. AGENDA KAJIAN MUDIR HARI INI:*\n`;
    if (hasKajianToday) {
      kajian.forEach((k, idx) => {
        msg += `${idx + 1}. *[${k.time_start} - ${k.time_end} WIB]* ${k.title}\n`;
        msg += `   • Pemateri: _${k.mudir_name}_\n`;
        msg += `   • Lokasi: ${k.location}\n`;
        msg += `   • Materi: ${k.materi}\n`;
        if (k.wajib_isi_jam_21) {
          msg += `   ⚠️ _*Wajib Mengisi Catatan Tausiyah Pukul 21:00 WIB*_\n`;
        }
      });
    } else {
      msg += `• _Tidak ada agenda kajian mudir terjadwal untuk hari ini._\n`;
    }
    msg += `\n`;

    // B. CATATAN KAJIAN MINGGU LALU (HANYA MUNCUL JIKA ADA KAJIAN HARI INI DAN ADA CATATANNYA)
    if (effectiveLastWeekNotes) {
      msg += `📚 *${sectionNum++}. CATATAN KAJIAN MINGGU LALU (Lanjutan Materi):*\n`;
      msg += `${effectiveLastWeekNotes}\n\n`;
    }

    // C. JADWAL PELAJARAN / HALAQAH
    msg += `🎓 *${sectionNum++}. JADWAL PELAJARAN & HALAQAH SANTRI:*\n`;
    if (pelajaran.length > 0) {
      pelajaran.forEach((p, idx) => {
        msg += `${idx + 1}. *[${p.jam_mulai} - ${p.jam_selesai} WIB]* ${p.mata_pelajaran}\n`;
        msg += `   • Pengajar: ${p.asatidz} | Ruang: ${p.ruang_kelas} (${p.kategori})\n`;
      });
    } else {
      msg += `• _Tidak ada jadwal KBM/halaqah khusus hari ini._\n`;
    }
    msg += `\n`;

    // D. TUGAS & PRIORITAS
    msg += `📋 *${sectionNum++}. TUGAS & PRIORITAS HARI INI (${pendingTasks.length} Pending):*\n`;
    if (pendingTasks.length > 0) {
      pendingTasks.forEach((t, idx) => {
        const pBadge = t.priority === 'urgent' || t.priority === 'high' ? '🔴 [HIGH]' : t.priority === 'medium' ? '🟡 [MED]' : '🟢 [LOW]';
        const isOverdue = Boolean(t.due_date && t.due_date < todayStr);
        const overdueTag = isOverdue ? ` ⚠️ _[Terlewat Deadline: ${t.due_date}]_` : '';
        const due = t.due_time ? ` (Tenggat: ${t.due_time} WIB)` : '';
        msg += `${idx + 1}. ${pBadge} *${t.title}*${due}${overdueTag}\n`;
        if (t.description) msg += `   _${t.description}_\n`;
      });
    } else {
      msg += `• ✅ _Seluruh tugas hari ini telah rampung diselesaikan._\n`;
    }
    msg += `\n`;

    // E. TARGET & CAPAIAN
    msg += `🎯 *${sectionNum++}. TARGET CAPAIAN & DISIPLIN:*\n`;
    if (goals.length > 0) {
      goals.slice(0, 4).forEach((g) => {
        const pct = Math.min(100, Math.round((g.current_value / (g.target_value || 1)) * 100));
        const check = g.completed ? '✅' : '⏳';
        msg += `• ${check} *${g.title}*: ${g.current_value}/${g.target_value} ${g.unit || ''} (${pct}%)\n`;
      });
    } else {
      msg += `• _Target berkala aktif terpantau normal._\n`;
    }
    msg += `\n`;

    msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `💡 _"Barangsiapa yang meniti jalan menuntut ilmu, niscaya Allah mudahkan baginya jalan menuju Surga." (HR. Muslim)_\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `_Diterbitkan otomatis pada pukul 04:00 WIB dari Command Center Pribadi_`;
    return msg;
  }

  // 2. KAJIAN REMINDER ONLY (DETIL)
  if (category === 'kajian') {
    let msg = `🕌 *PENGINGAT KAJIAN MUDIR & CATATAN 21:00 WIB*\n`;
    msg += `📅 *${dateStr}* • 🌙 *${hijriStr}*\n\n`;
    if (hasKajianToday) {
      kajian.forEach((k, idx) => {
        msg += `*${idx + 1}. ${k.title}*\n`;
        msg += `⏰ Waktu: ${k.time_session || `${k.time_start} - ${k.time_end} WIB`}\n`;
        msg += `👤 Pemateri: ${k.mudir_name}\n`;
        msg += `📍 Lokasi: ${k.location}\n`;
        msg += `📖 Materi: ${k.materi}\n`;
        if (k.wajib_isi_jam_21) {
          msg += `\n📌 *PENGINGAT PENTING:* Mohon mengisi rangkuman materi & catatan evaluasi kajian mudir di Command Center sebelum pukul 21:00 WIB.\n`;
        }
      });
      if (effectiveLastWeekNotes) {
        msg += `\n📚 *CATATAN KAJIAN MINGGU LALU:*\n`;
        msg += `${effectiveLastWeekNotes}\n`;
      }
    } else {
      msg += `Tidak ada agenda kajian mudir terjadwal untuk hari ini. Tetap istiqamah menjalankan amanah dakwah!`;
    }
    return msg;
  }

  // 2B. PENGINGAT KAJIAN 03:30 SUBUH (FORMAT KHUSUS: Bismillah, Kegiatan hari ini (Selasa Ke - 1)...)
  if (category === 'kajian_0330') {
    return build0330KajianReminderMessage({
      kajian,
      date: today,
    });
  }

  // 3. TASKS ONLY
  if (category === 'tasks') {
    let msg = `📋 *DAFTAR TUGAS & PRIORITAS HARI INI*\n`;
    msg += `📅 *${dateStr}* • 🌙 *${hijriStr}*\n• *${pendingTasks.length} Tugas Pending*\n\n`;
    if (pendingTasks.length > 0) {
      pendingTasks.forEach((t, idx) => {
        const priorityTag = t.priority === 'high' ? '🔴 [TINGGI]' : t.priority === 'medium' ? '🟡 [SEDANG]' : '🟢 [RENDAH]';
        const timeInfo = t.due_time ? ` (Pukul ${t.due_time} WIB)` : '';
        msg += `${idx + 1}. ${priorityTag} *${t.title}*${timeInfo}\n`;
        if (t.description) msg += `   _${t.description}_\n`;
      });
    } else {
      msg += `Alhamdulillah, semua tugas hari ini telah diselesaikan!`;
    }
    return msg;
  }

  // 4. JADWAL PELAJARAN ONLY
  if (category === 'pelajaran') {
    let msg = `🎓 *JADWAL KBM & HALAQAH HARI INI*\n`;
    msg += `📅 *${dateStr}* • 🌙 *${hijriStr}*\n\n`;
    if (pelajaran.length > 0) {
      pelajaran.forEach((p, idx) => {
        msg += `*${idx + 1}. ${p.mata_pelajaran}*\n`;
        msg += `⏰ ${p.jam_mulai} - ${p.jam_selesai} WIB\n`;
        msg += `👤 Pengajar: ${p.asatidz}\n`;
        msg += `📍 Ruang: ${p.ruang_kelas} | Kategori: ${p.kategori}\n\n`;
      });
    } else {
      msg += `Tidak ada jadwal pelajaran terjadwal hari ini.`;
    }
    return msg;
  }

  // 5. GOALS ONLY
  if (category === 'goals') {
    let msg = `🎯 *TARGET CAPAIAN & DISIPLIN*\n`;
    msg += `📅 *${dateStr}* • 🌙 *${hijriStr}*\n\n`;
    if (goals.length > 0) {
      goals.forEach((g, idx) => {
        const pct = Math.min(100, Math.round((g.current_value / (g.target_value || 1)) * 100));
        const check = g.completed ? '✅' : '⏳';
        msg += `${idx + 1}. ${check} *${g.title}*\n`;
        msg += `   Progres: ${g.current_value}/${g.target_value} ${g.unit || ''} (${pct}%)\n`;
      });
    } else {
      msg += `Tidak ada target aktif yang tercatat.`;
    }
    return msg;
  }

  return '';
}

/**
 * Mengirim pesan WhatsApp melalui endpoint Gateway
 */
export async function sendWhatsAppViaGateway(options: {
  phone: string;
  message: string;
  config: WAGatewayConfig;
  category?: string;
}): Promise<{ success: boolean; message: string; provider: string; rawResponse?: any }> {
  const { phone, message, config } = options;
  const cleanPhone = formatWhatsAppPhoneNumber(phone);

  if (!cleanPhone) {
    return {
      success: false,
      message: 'Nomor telepon penerima tidak valid.',
      provider: config.provider,
    };
  }

  // JIKA PROVIDER: DIRECT WA (FALLBACK LINK WA ME)
  if (config.provider === 'direct_wa') {
    openWhatsAppDirect(cleanPhone, message);
    const log: WADispatchLog = {
      id: generateId(),
      timestamp: new Date().toISOString(),
      recipient: cleanPhone,
      provider: 'direct_wa',
      category: options.category || 'Direct Link',
      status: 'success',
      messagePreview: message.slice(0, 100) + '...',
      apiResponse: 'Opened via WhatsApp Web/App Direct URL',
    };
    saveWADispatchLog(log);

    return {
      success: true,
      message: 'Pesan diteruskan ke WhatsApp Web / Aplikasi.',
      provider: 'direct_wa',
    };
  }

  // JIKA PROVIDER GATEWAY API (Fonnte, Wablas, Starsender, WAHA, Webhook)
  try {
    const payload = {
      phone: cleanPhone,
      message,
      provider: config.provider,
      apiKey: config.apiKey,
      apiUrl: config.apiUrl,
      senderNumber: config.senderNumber,
    };

    const res = await fetch('/api/wa/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    const dispatchLog: WADispatchLog = {
      id: generateId(),
      timestamp: new Date().toISOString(),
      recipient: cleanPhone,
      provider: config.provider,
      category: options.category || 'Briefing',
      status: data.success ? 'success' : 'failed',
      messagePreview: message.slice(0, 100) + '...',
      apiResponse: JSON.stringify(data),
    };
    saveWADispatchLog(dispatchLog);

    if (data.success) {
      // Langsung kunci status hari ini sebagai SELESAI dan sinkronkan ke seluruh komponen di aplikasi
      const todayStr = getJakartaDateString();
      const latestConfig = getSavedWAGatewayConfig();
      latestConfig.lastSent0530Date = todayStr;
      latestConfig.lastSent0400Date = todayStr;
      saveWAGatewayConfig(latestConfig);
      if (options.category && options.category.toLowerCase().includes('briefing')) {
        setBriefingLock(todayStr, 'completed', 'client');
        syncBriefingLockToDatabase(todayStr).catch(() => {});
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('wa_gateway_config_updated', { detail: latestConfig }));
      }

      return {
        success: true,
        message: data.message || `Pesan berhasil dikirim via ${config.provider.toUpperCase()}!`,
        provider: config.provider,
        rawResponse: data,
      };
    } else {
      return {
        success: false,
        message: data.error || 'Gagal mengirim pesan melalui WhatsApp Gateway',
        provider: config.provider,
        rawResponse: data,
      };
    }
  } catch (err: any) {
    console.error('Fetch error dispatching to WA Gateway:', err);
    const dispatchLog: WADispatchLog = {
      id: generateId(),
      timestamp: new Date().toISOString(),
      recipient: cleanPhone,
      provider: config.provider,
      category: options.category || 'Briefing',
      status: 'failed',
      messagePreview: message.slice(0, 100) + '...',
      apiResponse: err?.message || 'Network error',
    };
    saveWADispatchLog(dispatchLog);

    return {
      success: false,
      message: err?.message || 'Gagal terhubung ke API WhatsApp Gateway',
      provider: config.provider,
    };
  }
}

/**
 * Membuka link pengiriman WhatsApp langsung di browser / app
 */
export function openWhatsAppDirect(phone: string, message: string): void {
  const cleanPhone = formatWhatsAppPhoneNumber(phone);
  const encodedText = encodeURIComponent(message);
  const url = cleanPhone
    ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodedText}`
    : `https://api.whatsapp.com/send?text=${encodedText}`;
  window.open(url, '_blank');
}

// ==========================================
// ROBUST BRIEFING DISPATCH LOCK SYSTEM
// Mencegah duplikasi akibat re-render App.tsx & multiple device sync
// ==========================================
export const BRIEFING_LOCK_STORAGE_PREFIX = 'command_center_wa_briefing_lock_';
export const BRIEFING_INFLIGHT_MUTEX_KEY = 'command_center_wa_briefing_inflight_mutex';

export interface BriefingDispatchLock {
  date: string;
  status: 'in_progress' | 'completed' | 'skipped';
  timestamp: number;
  lockedAt: string;
  completedAt?: string;
  source: 'client' | 'server' | 'database';
  deviceId?: string;
}

// In-memory mutex for current runtime session (0ms synchronous block across re-renders)
let inMemoryBriefingInFlightDate: string | null = null;
let lastBriefingCheckTimestamp = 0;

export function getJakartaDateString(targetDate: Date = new Date()): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(targetDate);
  } catch {
    return getTodayDateString();
  }
}

export function getJakartaHourAndMinute(targetDate: Date = new Date()): { hour: number; minute: number } {
  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(targetDate);
    const h = parseInt(parts.find((p) => p.type === 'hour')?.value || '0', 10);
    const m = parseInt(parts.find((p) => p.type === 'minute')?.value || '0', 10);
    return { hour: h, minute: m };
  } catch {
    return { hour: targetDate.getHours(), minute: targetDate.getMinutes() };
  }
}

/**
 * Membaca status kunci briefing harian untuk tanggal tertentu dari localStorage
 */
export function getBriefingLock(dateStr: string): BriefingDispatchLock | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(`${BRIEFING_LOCK_STORAGE_PREFIX}${dateStr}`);
    if (raw) {
      return JSON.parse(raw);
    }
    // Fallback: Jika tanggal tercatat di konfigurasi gateway, sinkronkan ke lock
    const cfg = getSavedWAGatewayConfig();
    if (cfg.lastSent0530Date === dateStr || cfg.lastSent0400Date === dateStr) {
      const reconstructed: BriefingDispatchLock = {
        date: dateStr,
        status: 'completed',
        timestamp: Date.now(),
        lockedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        source: 'client',
      };
      localStorage.setItem(`${BRIEFING_LOCK_STORAGE_PREFIX}${dateStr}`, JSON.stringify(reconstructed));
      return reconstructed;
    }
  } catch (e) {
    console.warn('Error reading briefing lock:', e);
  }
  return null;
}

/**
 * Menyimpan flag kunci briefing harian ke localStorage dan memperbarui WAGatewayConfig
 */
export function setBriefingLock(
  dateStr: string,
  status: 'in_progress' | 'completed' | 'skipped',
  source: 'client' | 'server' | 'database' = 'client'
): void {
  try {
    if (typeof localStorage === 'undefined') return;

    const existing = getBriefingLock(dateStr);
    const lockObj: BriefingDispatchLock = {
      date: dateStr,
      status,
      timestamp: Date.now(),
      lockedAt: existing?.lockedAt || new Date().toISOString(),
      completedAt: status === 'completed' ? new Date().toISOString() : existing?.completedAt,
      source,
    };

    localStorage.setItem(`${BRIEFING_LOCK_STORAGE_PREFIX}${dateStr}`, JSON.stringify(lockObj));

    if (status === 'completed') {
      const cfg = getSavedWAGatewayConfig();
      if (cfg.lastSent0530Date !== dateStr || cfg.lastSent0400Date !== dateStr) {
        cfg.lastSent0530Date = dateStr;
        cfg.lastSent0400Date = dateStr;
        saveWAGatewayConfig(cfg);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('wa_gateway_config_updated', { detail: cfg }));
        }
      }
      // Hapus in-flight mutex jika sudah selesai
      localStorage.removeItem(BRIEFING_INFLIGHT_MUTEX_KEY);
      inMemoryBriefingInFlightDate = null;
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('briefing_dispatch_locked', { detail: lockObj }));
    }
  } catch (e) {
    console.warn('Error setting briefing lock:', e);
  }
}

/**
 * Mengecek apakah briefing untuk tanggal ini sudah dikunci (completed atau skipped)
 */
export function isBriefingLockedForDate(dateStr: string): boolean {
  const lock = getBriefingLock(dateStr);
  if (lock && (lock.status === 'completed' || lock.status === 'skipped')) {
    return true;
  }
  const cfg = getSavedWAGatewayConfig();
  if (cfg.lastSent0530Date === dateStr || cfg.lastSent0400Date === dateStr) {
    return true;
  }
  return false;
}

/**
 * Mengambil tiket mutex in-flight untuk mencegah tab / re-render paralel mengirim bersamaan
 */
export function acquireBriefingInFlightLock(dateStr: string): boolean {
  if (inMemoryBriefingInFlightDate === dateStr) {
    return false; // Sedang dieksekusi di memori tab ini
  }

  if (isBriefingLockedForDate(dateStr)) {
    return false; // Sudah selesai
  }

  try {
    if (typeof localStorage !== 'undefined') {
      const rawMutex = localStorage.getItem(BRIEFING_INFLIGHT_MUTEX_KEY);
      if (rawMutex) {
        try {
          const parsed = JSON.parse(rawMutex);
          // Jika mutex milik tanggal yang sama dan umurnya kurang dari 45 detik (lease timeout)
          if (parsed.date === dateStr && Date.now() - parsed.timestamp < 45000) {
            return false;
          }
        } catch {}
      }

      // Kunci berhasil diambil
      const mutexObj = {
        date: dateStr,
        timestamp: Date.now(),
        lockedAt: new Date().toISOString(),
      };
      localStorage.setItem(BRIEFING_INFLIGHT_MUTEX_KEY, JSON.stringify(mutexObj));
    }
    inMemoryBriefingInFlightDate = dateStr;
    return true;
  } catch {
    inMemoryBriefingInFlightDate = dateStr;
    return true;
  }
}

/**
 * Melepas tiket mutex in-flight jika pengiriman gagal atau selesai
 */
export function releaseBriefingInFlightLock(dateStr: string): void {
  inMemoryBriefingInFlightDate = null;
  try {
    if (typeof localStorage !== 'undefined') {
      const rawMutex = localStorage.getItem(BRIEFING_INFLIGHT_MUTEX_KEY);
      if (rawMutex) {
        try {
          const parsed = JSON.parse(rawMutex);
          if (parsed.date === dateStr) {
            localStorage.removeItem(BRIEFING_INFLIGHT_MUTEX_KEY);
          }
        } catch {
          localStorage.removeItem(BRIEFING_INFLIGHT_MUTEX_KEY);
        }
      }
    }
  } catch {}
}

/**
 * Sinkronisasi status kunci briefing ke Supabase Cloud (tabel 'notes')
 */
export async function syncBriefingLockToDatabase(dateStr: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  try {
    const nowIso = new Date().toISOString();
    const lockId = `wa_briefing_lock_${dateStr}`;
    const { error } = await supabase.from('notes').upsert([
      {
        id: lockId,
        title: `Status Pengiriman WA Briefing ${dateStr}`,
        content: JSON.stringify({
          date: dateStr,
          status: 'selesai',
          completedAt: nowIso,
          source: 'client_lock',
        }),
        category: 'SystemConfig',
        tags: ['system', 'wa_briefing_lock', 'selesai'],
        is_pinned: false,
        updated_at: nowIso,
      },
      {
        id: 'wa_gateway_global_config',
        title: 'WhatsApp Gateway Global System Settings',
        content: JSON.stringify({
          ...getSavedWAGatewayConfig(),
          lastSent0400Date: dateStr,
          lastSent0530Date: dateStr,
        }),
        category: 'SystemConfig',
        tags: ['system', 'whatsapp_gateway', 'config'],
        is_pinned: false,
        updated_at: nowIso,
      },
    ]);

    return !error;
  } catch (e) {
    console.warn('[Briefing Lock DB Sync Notice]:', e);
    return false;
  }
}

/**
 * Memeriksa status remote database Supabase dan server daemon
 */
export async function checkRemoteDatabaseBriefingLock(dateStr: string): Promise<boolean> {
  // 1. Cek dari Supabase langsung jika online
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const lockId = `wa_briefing_lock_${dateStr}`;
      const { data, error } = await supabase
        .from('notes')
        .select('id, content')
        .eq('id', lockId)
        .maybeSingle();

      if (!error && data && data.content) {
        try {
          const parsed = JSON.parse(data.content);
          if (parsed.status === 'selesai' || parsed.status === 'completed') {
            setBriefingLock(dateStr, 'completed', 'database');
            return true;
          }
        } catch {}
      }
    } catch {}
  }

  // 2. Cek dari Server Daemon status
  try {
    const serverStatus = await fetchServerSchedulerStatus();
    if (
      serverStatus.lastSent0530Date === dateStr ||
      (serverStatus as any).lastSent0400Date === dateStr ||
      (serverStatus as any).dailyBriefingStatus === 'selesai'
    ) {
      setBriefingLock(dateStr, 'completed', 'server');
      return true;
    }
  } catch {}

  return false;
}

export interface LockIntegrityReport {
  date: string;
  isConsistent: boolean;
  localStatus: 'completed' | 'in_progress' | 'skipped' | 'none';
  localLockDetail: BriefingDispatchLock | null;
  remoteDbStatus: 'completed' | 'none' | 'offline_or_error';
  remoteDbDetail: any | null;
  serverDaemonStatus: 'completed' | 'pending' | 'offline';
  serverDaemonDetail: {
    lastSent0400Date?: string;
    lastSent0530Date?: string;
    serverTimeWib?: string;
    active: boolean;
  } | null;
  statusBadge: 'SINKRON_TERKUNCI' | 'SINKRON_MENUNGGU' | 'PERLU_SINKRONISASI' | 'OFFLINE';
  message: string;
  autoHealed: boolean;
  checkedAt: string;
}

/**
 * Memverifikasi integritas flag kunci harian di localStorage dengan membandingkannya secara real-time
 * terhadap data last_sent di Supabase Cloud (tabel notes) dan Server Daemon.
 * Mendukung auto-healing: jika cloud sudah mengunci briefing hari ini namun client belum,
 * client secara otomatis disinkronkan ke status 'completed' untuk mencegah duplikasi.
 */
export async function verifyDailyBriefingLockIntegrity(
  targetDate?: string,
  autoHeal: boolean = true
): Promise<LockIntegrityReport> {
  const dateStr = targetDate || getJakartaDateString();
  const checkedAt = new Date().toISOString();

  // 1. Periksa status lokal di localStorage
  const localLock = getBriefingLock(dateStr);
  const localCfg = getSavedWAGatewayConfig();
  const localIsCompleted =
    localLock?.status === 'completed' ||
    localCfg.lastSent0400Date === dateStr ||
    localCfg.lastSent0530Date === dateStr;

  let localStatus: 'completed' | 'in_progress' | 'skipped' | 'none' = 'none';
  if (localIsCompleted) {
    localStatus = 'completed';
  } else if (localLock?.status === 'in_progress') {
    localStatus = 'in_progress';
  } else if (localLock?.status === 'skipped') {
    localStatus = 'skipped';
  }

  // 2. Periksa status Supabase Cloud (tabel notes)
  let remoteDbStatus: 'completed' | 'none' | 'offline_or_error' = 'none';
  let remoteDbDetail: any = null;
  const supabase = getSupabaseClient();

  if (supabase) {
    try {
      const lockId = `wa_briefing_lock_${dateStr}`;
      const { data, error } = await supabase
        .from('notes')
        .select('id, content, updated_at')
        .eq('id', lockId)
        .maybeSingle();

      if (error) {
        remoteDbStatus = 'offline_or_error';
      } else if (data && data.content) {
        try {
          remoteDbDetail = JSON.parse(data.content);
          if (remoteDbDetail.status === 'selesai' || remoteDbDetail.status === 'completed') {
            remoteDbStatus = 'completed';
          }
        } catch {
          remoteDbDetail = data.content;
        }
      }

      // Cek juga fallback konfigurasi global di tabel notes
      if (remoteDbStatus !== 'completed') {
        const { data: globalCfgData } = await supabase
          .from('notes')
          .select('content')
          .eq('id', 'wa_gateway_global_config')
          .maybeSingle();

        if (globalCfgData && globalCfgData.content) {
          try {
            const parsedGlobal = JSON.parse(globalCfgData.content);
            if (
              parsedGlobal.lastSent0400Date === dateStr ||
              parsedGlobal.lastSent0530Date === dateStr
            ) {
              remoteDbStatus = 'completed';
              remoteDbDetail = parsedGlobal;
            }
          } catch {}
        }
      }
    } catch {
      remoteDbStatus = 'offline_or_error';
    }
  } else {
    remoteDbStatus = 'offline_or_error';
  }

  // 3. Periksa status Server Daemon Autonomous Scheduler
  let serverDaemonStatus: 'completed' | 'pending' | 'offline' = 'pending';
  let serverDaemonDetail: any = null;
  try {
    const sStatus = await fetchServerSchedulerStatus();
    serverDaemonDetail = {
      lastSent0400Date: sStatus.lastSent0400Date || sStatus.lastSent0530Date,
      lastSent0530Date: sStatus.lastSent0530Date,
      dailyBriefingStatus: sStatus.dailyBriefingStatus,
      serverTimeWib: sStatus.serverTimeWib,
      active: sStatus.active,
    };
    if (
      sStatus.dailyBriefingStatus === 'selesai' ||
      sStatus.lastSent0530Date === dateStr ||
      sStatus.lastSent0400Date === dateStr
    ) {
      serverDaemonStatus = 'completed';
    }
  } catch {
    serverDaemonStatus = 'offline';
  }

  // 4. Hitung Konsistensi & Evaluasi Auto-Healing
  let autoHealed = false;
  let isConsistent = true;
  let statusBadge: 'SINKRON_TERKUNCI' | 'SINKRON_MENUNGGU' | 'PERLU_SINKRONISASI' | 'OFFLINE' =
    'SINKRON_MENUNGGU';
  let message = '';

  const cloudOrDaemonCompleted = remoteDbStatus === 'completed' || serverDaemonStatus === 'completed';

  if (localIsCompleted && cloudOrDaemonCompleted) {
    isConsistent = true;
    statusBadge = 'SINKRON_TERKUNCI';
    message = `Integritas Sempurna: Flag kunci lokal & cloud sama-sama telah TERKUNCI (SELESAI) untuk ${dateStr}. Tidak ada risiko pengiriman ganda.`;
  } else if (!localIsCompleted && !cloudOrDaemonCompleted) {
    isConsistent = true;
    statusBadge = 'SINKRON_MENUNGGU';
    message = `Integritas Normal: Belum ada pengiriman briefing untuk ${dateStr}. Sistem standby menunggu jadwal 04:00 WIB.`;
  } else if (!localIsCompleted && cloudOrDaemonCompleted) {
    isConsistent = false;
    statusBadge = 'PERLU_SINKRONISASI';
    if (autoHeal) {
      setBriefingLock(dateStr, 'completed', remoteDbStatus === 'completed' ? 'database' : 'server');
      autoHealed = true;
      isConsistent = true;
      statusBadge = 'SINKRON_TERKUNCI';
      message = `Auto-Heal Berhasil: Status SELESAI dari cloud/server telah disinkronkan ke penyimpanan lokal perangkat ini. Anti-duplikasi diaktifkan!`;
    } else {
      message = `Perhatian: Server/Cloud sudah mengirim briefing hari ini (${dateStr}), namun kunci lokal belum aktif. Perlu sinkronisasi.`;
    }
  } else if (localIsCompleted && !cloudOrDaemonCompleted) {
    isConsistent = false;
    statusBadge = 'PERLU_SINKRONISASI';
    if (autoHeal && supabase) {
      const syncOk = await syncBriefingLockToDatabase(dateStr);
      if (syncOk) {
        autoHealed = true;
        isConsistent = true;
        statusBadge = 'SINKRON_TERKUNCI';
        message = `Auto-Heal Berhasil: Flag kunci lokal telah disinkronkan ke database Supabase Cloud agar seluruh perangkat lain mengetahui briefing telah terkirim.`;
      } else {
        message = `Kunci lokal telah SELESAI, namun sinkronisasi ke Supabase Cloud sedang tertunda koneksi.`;
      }
    } else {
      message = `Kunci lokal SELESAI, namun belum tercatat di Supabase Cloud. Disarankan klik tombol sinkronisasi.`;
    }
  }

  return {
    date: dateStr,
    isConsistent,
    localStatus,
    localLockDetail: localLock,
    remoteDbStatus,
    remoteDbDetail,
    serverDaemonStatus,
    serverDaemonDetail,
    statusBadge,
    message,
    autoHealed,
    checkedAt,
  };
}

/**
 * Memeriksa status pengiriman otomatis laporan harian pukul 04:00 Subuh.
 * Dilengkapi sistem flag 'lock' multi-tier di localStorage, in-memory mutex, dan Supabase Cloud
 * untuk MENJAMIN pengiriman hanya terjadi tepat 1 kali dan kebal terhadap re-render App.tsx.
 */
export async function checkAndTrigger0530AutoDispatch(
  context: WhatsAppBriefingOptions,
  force: boolean = false
): Promise<{ triggered: boolean; message: string; log?: WADispatchLog }> {
  const todayStr = getJakartaDateString();
  const config = getSavedWAGatewayConfig();

  // 1. Synchronous Immediate Check: Cek lock lokal di localStorage
  // 0ms latency - langsung menolak jika sudah selesai, mencegah badai re-render di App.tsx
  if (!force && isBriefingLockedForDate(todayStr)) {
    return {
      triggered: false,
      message: `Briefing harian ${todayStr} sudah berstatus SELESAI. Anti-duplikasi aktif.`,
    };
  }

  // 2. Mode Otomatis: Validasi konfigurasi & jendela waktu Subuh WIB
  if (!force) {
    if (!config.enabled || config.autoSend0530 === false) {
      return {
        triggered: false,
        message: 'Pengiriman otomatis briefing dinonaktifkan dalam pengaturan WhatsApp Gateway.',
      };
    }

    const { hour, minute } = getJakartaHourAndMinute();

    // Terlalu dini (sebelum jam 04:00 WIB)
    if (hour < 4) {
      return {
        triggered: false,
        message: `Belum memasuki jadwal briefing Subuh 04:00 WIB (WIB sekarang: ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}).`,
      };
    }

    // Lewat jendela waktu Subuh (setelah jam 08:00 WIB pagi)
    // Otomatis tandai lock agar tidak pernah terkirim di siang, sore, atau malam hari!
    if (hour >= 8) {
      setBriefingLock(todayStr, 'skipped', 'client');
      return {
        triggered: false,
        message: `Jendela briefing Subuh 04:00 WIB hari ini telah berlalu (WIB sekarang: ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}). Otomatis dilewati.`,
      };
    }
  }

  // 3. Throttle check untuk mencegah panggilan bertubi-tubi dalam jeda < 3 detik
  const nowMs = Date.now();
  if (!force && nowMs - lastBriefingCheckTimestamp < 3000) {
    return {
      triggered: false,
      message: 'Pemeriksaan briefing sedang berjalan...',
    };
  }
  lastBriefingCheckTimestamp = nowMs;

  // 4. Ambil Mutex In-Flight (Mencegah re-render atau tab lain mengeksekusi bersamaan)
  if (!acquireBriefingInFlightLock(todayStr)) {
    return {
      triggered: false,
      message: 'Pengiriman briefing hari ini sedang diproses oleh tab/perangkat lain...',
    };
  }

  try {
    // 5. Cek database Supabase & status Server Daemon
    // Jika server daemon atau perangkat lain telah mengirimnya, segera sinkronkan status 'SELESAI'
    const isAlreadySentRemotely = await checkRemoteDatabaseBriefingLock(todayStr);
    if (isAlreadySentRemotely) {
      releaseBriefingInFlightLock(todayStr);
      setBriefingLock(todayStr, 'completed', 'database');
      return {
        triggered: false,
        message: `Status Briefing WA 04:00 WIB hari ini (${todayStr}): SELESAI TERKIRIM (Tersinkron ke semua perangkat).`,
      };
    }

    // 6. Jalankan pengiriman briefing via Gateway API
    const briefingMessage = generateWhatsAppMessage({
      ...context,
      category: 'full',
    });

    const targetPhone = formatWhatsAppPhoneNumber(config.recipientPhone || context.profile.phone || '6282247134797');
    if (!targetPhone) {
      releaseBriefingInFlightLock(todayStr);
      return {
        triggered: false,
        message: 'Nomor WhatsApp tujuan belum diisi.',
      };
    }

    const result = await sendWhatsAppViaGateway({
      phone: targetPhone,
      message: briefingMessage,
      config,
      category: force ? 'Briefing 04:00 Subuh (Manual Test)' : 'Briefing 04:00 Subuh (Auto Dispatch)',
    });

    if (result.success || (result.rawResponse as any)?.alreadyCompleted) {
      // 7. Kunci status di localStorage, memori, dan sinkronkan ke database Supabase
      setBriefingLock(todayStr, 'completed', 'client');
      await syncBriefingLockToDatabase(todayStr);

      return {
        triggered: true,
        message: result.message || `Briefing harian 04:00 WIB berhasil dikirim ke nomor ${targetPhone} & status hari ini dikunci menjadi SELESAI!`,
      };
    } else {
      // Jika gagal kirim, lepaskan tiket in-flight agar bisa dicoba ulang pada siklus berikutnya
      releaseBriefingInFlightLock(todayStr);
      return {
        triggered: false,
        message: `Gagal mengirim: ${result.message}`,
      };
    }
  } catch (err: any) {
    releaseBriefingInFlightLock(todayStr);
    return {
      triggered: false,
      message: `Error saat memproses briefing: ${err?.message || 'Gangguan koneksi'}`,
    };
  }
}

/**
 * Sinkronisasi snapshot state lokal ke cache server backend (untuk memastikan background worker server memiliki data terbaru 24/7)
 */
export async function syncStateToServerBackground(state: {
  profile?: AppProfile;
  tasks?: Task[];
  kajian?: KajianMudir[];
  pelajaran?: JadwalPelajaran[];
  goals?: Goal[];
  gatewayConfig?: WAGatewayConfig;
}): Promise<{ success: boolean; message?: string; dailyBriefingStatus?: string; lastSent0530Date?: string }> {
  try {
    const res = await fetch('/api/wa/sync-state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
    const data = await res.json();

    // Jika server melaporkan briefing hari ini atau pengingat 1 jam kajian sudah SELESAI, langsung sinkronkan ke localStorage & seluruh UI
    const todayStr = getTodayDateString();
    if (data) {
      const currentCfg = getSavedWAGatewayConfig();
      let changed = false;

      if (data.lastSent0330Date === todayStr) {
        if (currentCfg.lastSent0330Date !== todayStr) {
          currentCfg.lastSent0330Date = todayStr;
          changed = true;
        }
      }

      if (data.lastSent0530Date === todayStr || data.lastSent0400Date === todayStr || data.dailyBriefingStatus === 'selesai') {
        if (currentCfg.lastSent0530Date !== todayStr || currentCfg.lastSent0400Date !== todayStr) {
          currentCfg.lastSent0530Date = todayStr;
          currentCfg.lastSent0400Date = todayStr;
          changed = true;
        }
        setBriefingLock(todayStr, 'completed', 'server');
      }

      if (Array.isArray(data.alertedKajian1hIdsToday) && data.alertedKajian1hIdsToday.length > 0) {
        const existingToday = currentCfg.alertedKajian1hIds?.[todayStr] || [];
        const merged = Array.from(new Set([...existingToday, ...data.alertedKajian1hIdsToday]));
        if (merged.length !== existingToday.length) {
          currentCfg.alertedKajian1hIds = {
            ...(currentCfg.alertedKajian1hIds || {}),
            [todayStr]: merged,
          };
          changed = true;
        }
      }

      if (changed) {
        saveWAGatewayConfig(currentCfg);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('wa_gateway_config_updated', { detail: currentCfg }));
        }
      }
    }

    return data;
  } catch (err: any) {
    console.warn('Notice syncing state to server background worker:', err?.message);
    return { success: false, message: err?.message };
  }
}

export interface FonnteDeviceStatus {
  success: boolean;
  connected: boolean;
  provider: string;
  device?: string;
  name?: string;
  deviceStatus?: string;
  quota?: string | number;
  expired?: string;
  package?: string;
  messages?: string | number;
  reason?: string;
}

export interface ServerSchedulerStatusResponse {
  active: boolean;
  serverTimeWib: string;
  wibDateStr: string;
  wibHour: number;
  wibMinute: number;
  lastSent0330Date?: string;
  skipped0330Date?: string;
  kajian0330Status?: 'selesai' | 'terlewat' | 'menunggu';
  lastSent0530Date?: string;
  lastSent0400Date?: string;
  skipped0400Date?: string;
  dailyBriefingStatus?: 'selesai' | 'terlewat' | 'menunggu';
  lastSent2100Date?: string;
  alertedKajian1hIdsToday?: string[];
  todayKajian1hStatuses?: Array<{ id: string; title: string; time_start?: string; status: string }>;
  autoSend0330?: boolean;
  autoSend0530: boolean;
  autoSend2100: boolean;
  provider: string;
  recipientPhone: string;
  todayKajianCount: number;
  todayTasksCount: number;
  dataSource: string;
  supabaseStatus?: {
    status: string;
    blockedUntil?: string;
    lastError?: string;
    consecutiveErrors?: number;
  };
  telegramPolling?: {
    active: boolean;
    mode: string;
    generation: number;
    lastPollAttemptAt?: string;
    lastPollSuccessAt?: string;
    lastUpdateAt?: string;
    lastHttpStatus?: number;
    lastError?: string;
    consecutiveErrors: number;
    updatesProcessed: number;
  };
  lastSchedulerCycleAt?: string;
  lastSchedulerError?: string;
  uptimeSeconds: number;
  dispatchLogs?: WADispatchLog[];
}

/**
 * Mengambil status device pengirim Fonnte secara real-time tanpa mengirim pesan
 */
export async function fetchFonnteDeviceStatus(): Promise<FonnteDeviceStatus> {
  try {
    const res = await fetch('/api/wa/device-status');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err: any) {
    return {
      success: false,
      connected: false,
      provider: 'fonnte',
      deviceStatus: 'error',
      reason: err?.message || 'Gagal menghubungi server device status',
    };
  }
}

/**
 * Mengambil status terkini dari Server Background Autonomous Scheduler Daemon
 */
export async function fetchServerSchedulerStatus(): Promise<ServerSchedulerStatusResponse> {
  try {
    const res = await fetch('/api/wa/scheduler-status');
    if (!res.ok) throw new Error(`Status ${res.status}`);
    return await res.json();
  } catch (err: any) {
    console.warn('Failed to fetch server scheduler status:', err?.message);
    return {
      active: false,
      serverTimeWib: 'Offline / Connecting...',
      wibDateStr: getTodayDateString(),
      wibHour: 0,
      wibMinute: 0,
      autoSend0330: true,
      autoSend0530: true,
      autoSend2100: true,
      provider: 'fonnte',
      recipientPhone: '',
      todayKajianCount: 0,
      todayTasksCount: 0,
      dataSource: 'local',
      uptimeSeconds: 0,
    };
  }
}

/**
 * Memicu eksekusi uji cron 03:30 Pengingat Kajian Mudir langsung dari sisi backend server
 */
export async function simulateServerCron0330(): Promise<{ success: boolean; message: string; serverTimeWib?: string; dispatchedMessagePreview?: string }> {
  try {
    const res = await fetch('/api/wa/cron/simulate-0330', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, message: 'Gagal menghubungi background server: ' + err?.message };
  }
}

/**
 * Memicu eksekusi uji cron 05:30 langsung dari sisi backend server (Simulasi eksekusi server saat aplikasi ditutup)
 */
export async function simulateServerCron0530(): Promise<{ success: boolean; message: string; log?: any }> {
  try {
    const res = await fetch('/api/wa/cron/simulate-0530', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    return await res.json();
  } catch (err: any) {
    return { success: false, message: 'Gagal menghubungi background server: ' + err?.message };
  }
}

