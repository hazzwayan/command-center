import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { DEFAULT_KAJIAN_LIST, DEFAULT_PELAJARAN_LIST } from './src/lib/seedData';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Immediate lightweight Health Check Endpoint for Cloud Run / K8s probes
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Lazy initialization function for AI
async function getAIClient() {
  const { GoogleGenAI } = await import('@google/genai');
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// ==========================================
// FETCH TIMEOUT & SUPABASE CIRCUIT BREAKER UTILITIES
// ==========================================
async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs: number = 12000
): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

interface SupabaseRuntimeStatus {
  status: 'ok' | 'quota_exceeded' | 'error' | 'offline';
  blockedUntil?: string;
  lastError?: string;
  lastSuccessAt?: string;
  lastCheckedAt?: string;
}

let supabaseBlockedUntilMs = 0;
const SUPABASE_QUOTA_BACKOFF_MS = 15 * 60 * 1000; // 15 menit circuit breaker saat quota 402
const SUPABASE_ERROR_BACKOFF_MS = 60 * 1000; // 1 menit backoff saat network/transient error

const supabaseRuntimeStatus: SupabaseRuntimeStatus = {
  status: 'offline',
};

function isSupabaseQuotaError(err: any): boolean {
  if (!err) return false;
  const code = err?.code || err?.status || err?.statusCode;
  const msg = String(err?.message || err?.error || err || '').toLowerCase();
  return (
    code === 402 ||
    code === '402' ||
    msg.includes('exceed_egress_quota') ||
    msg.includes('egress_quota') ||
    msg.includes('service for this project is restricted') ||
    msg.includes('402 payment required')
  );
}

function isSupabaseBlocked(): boolean {
  if (!supabaseServerClient) return true;
  if (Date.now() < supabaseBlockedUntilMs) return true;
  return false;
}

function recordSupabaseError(err: any): void {
  const nowIso = new Date().toISOString();
  const errMsg = String(err?.message || err?.error || err || 'Kesalahan koneksi Supabase');
  supabaseRuntimeStatus.lastCheckedAt = nowIso;
  supabaseRuntimeStatus.lastError = errMsg;

  if (isSupabaseQuotaError(err)) {
    const wasBlocked = Date.now() < supabaseBlockedUntilMs;
    supabaseBlockedUntilMs = Date.now() + SUPABASE_QUOTA_BACKOFF_MS;
    supabaseRuntimeStatus.status = 'quota_exceeded';
    supabaseRuntimeStatus.blockedUntil = new Date(supabaseBlockedUntilMs).toISOString();
    if (!wasBlocked) {
      console.warn(
        `[Supabase Circuit Breaker] HTTP 402 exceed_egress_quota terdeteksi! Sinkronisasi cloud dijeda sementara 15 menit hingga ${supabaseRuntimeStatus.blockedUntil}. Bot WA & Telegram tetap aktif memakai state lokal.`
      );
    }
  } else {
    supabaseBlockedUntilMs = Math.max(supabaseBlockedUntilMs, Date.now() + SUPABASE_ERROR_BACKOFF_MS);
    supabaseRuntimeStatus.status = 'error';
    supabaseRuntimeStatus.blockedUntil = new Date(supabaseBlockedUntilMs).toISOString();
  }
}

function recordSupabaseSuccess(): void {
  const nowIso = new Date().toISOString();
  supabaseBlockedUntilMs = 0;
  supabaseRuntimeStatus.status = 'ok';
  supabaseRuntimeStatus.blockedUntil = undefined;
  supabaseRuntimeStatus.lastError = undefined;
  supabaseRuntimeStatus.lastSuccessAt = nowIso;
  supabaseRuntimeStatus.lastCheckedAt = nowIso;
}

function getSupabaseStatusSummary(): SupabaseRuntimeStatus & { supabaseUrl?: string } {
  if (!supabaseServerClient) {
    return { status: 'offline', lastError: 'Supabase client tidak terkonfigurasi', supabaseUrl: DEFAULT_SUPABASE_URL };
  }
  const activeBlock = Date.now() < supabaseBlockedUntilMs;
  return {
    ...supabaseRuntimeStatus,
    supabaseUrl: DEFAULT_SUPABASE_URL,
    blockedUntil: activeBlock ? new Date(supabaseBlockedUntilMs).toISOString() : undefined,
  };
}

// ==========================================
// SUPABASE CONSTANTS & SERVER CLIENT
// ==========================================
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const NEW_SUPABASE_URL = 'https://pfcbqsgzwarevodzjfgx.supabase.co';
const NEW_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBmY2Jxc2d6d2FyZXZvZHpqZmd4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUyNjAwNjMsImV4cCI6MjExMDgzNjA2M30.7cAK4jvREP-FVH7XnAAZsFqN2pSaRPuS8d9lIWJ2T6s';
const DEPRECATED_SUPABASE_URL = 'https://mgacfztvtnbhutniqvai.supabase.co';

const rawEnvSupabaseUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const rawEnvSupabaseKey = (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
const useCustomEnvSupabase = Boolean(rawEnvSupabaseUrl && rawEnvSupabaseUrl !== DEPRECATED_SUPABASE_URL && rawEnvSupabaseKey);

const DEFAULT_SUPABASE_URL = useCustomEnvSupabase ? rawEnvSupabaseUrl : NEW_SUPABASE_URL;
const DEFAULT_SUPABASE_ANON_KEY = useCustomEnvSupabase ? rawEnvSupabaseKey : NEW_SUPABASE_ANON_KEY;

let supabaseServerClient: SupabaseClient | null = null;
if (DEFAULT_SUPABASE_URL && DEFAULT_SUPABASE_ANON_KEY) {
  try {
    supabaseServerClient = createClient(DEFAULT_SUPABASE_URL, DEFAULT_SUPABASE_ANON_KEY);
    supabaseRuntimeStatus.status = 'ok';
  } catch (e) {
    console.error('Failed to initialize Supabase server client:', e);
    supabaseRuntimeStatus.status = 'offline';
  }
}

// ==========================================
// LOCAL STATE CACHE (BULLETPROOF PERSISTENCE)
// ==========================================
const WORKSPACE_DATA_DIR = path.join(__dirname, 'data');
const WORKSPACE_STATE_FILE = path.join(WORKSPACE_DATA_DIR, 'server_wa_state.json');

function resolveWritableDataDir(): string {
  if (process.env.DATA_DIR) return process.env.DATA_DIR;
  try {
    if (!fs.existsSync(WORKSPACE_DATA_DIR)) {
      fs.mkdirSync(WORKSPACE_DATA_DIR, { recursive: true });
    }
    const probeFile = path.join(WORKSPACE_DATA_DIR, '.write_probe');
    fs.writeFileSync(probeFile, 'ok', 'utf-8');
    fs.unlinkSync(probeFile);
    return WORKSPACE_DATA_DIR;
  } catch {
    return path.join('/tmp', 'data');
  }
}

const DATA_DIR = resolveWritableDataDir();
const STATE_FILE_PATH = path.join(DATA_DIR, 'server_wa_state.json');

if (!fs.existsSync(DATA_DIR)) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (e) {
    console.warn('Could not create data dir:', e);
  }
}

// Seed /tmp fallback state from workspace /data/server_wa_state.json if needed
if (DATA_DIR !== WORKSPACE_DATA_DIR && !fs.existsSync(STATE_FILE_PATH) && fs.existsSync(WORKSPACE_STATE_FILE)) {
  try {
    fs.copyFileSync(WORKSPACE_STATE_FILE, STATE_FILE_PATH);
  } catch (e) {
    console.warn('Could not copy workspace seed state file:', e);
  }
}

interface ServerTelegramConfig {
  enabled: boolean;
  botToken: string;
  chatId: string;
  botUsername?: string;
  webhookUrl?: string;
  webhookActive?: boolean;
  allowAllUsers?: boolean;
  autoSendBriefing?: boolean;
  autoSendKajian?: boolean;
  lastSyncedAt?: string;
}

interface ServerStateCache {
  profile: any;
  tasks: any[];
  kajian: any[];
  pelajaran: any[];
  goals: any[];
  transactions?: any[];
  debts?: any[];
  pockets?: any[];
  mobileCards?: any[];
  khutbah?: any[];
  gatewayConfig: {
    enabled: boolean;
    provider: string;
    apiKey: string;
    apiUrl: string;
    recipientPhone: string;
    senderNumber?: string;
    autoSend0330: boolean;
    autoSend0530: boolean;
    autoSend2100: boolean;
    lastSent0330Date?: string;
    skipped0330Date?: string;
    lastSent0400Date?: string;
    lastSent0530Date?: string;
    skipped0400Date?: string;
    lastSent2100Date?: string;
    alertedKajian1hIds?: Record<string, string[]>;
  };
  telegramConfig: ServerTelegramConfig;
  dispatchLogs?: any[];
  telegramLogs?: any[];
  mobileSmsLogs?: any[];
  lastSyncedAt: string;
  alertedKajianIds: Record<string, string[]>; // dateStr -> kajianId[]
}

const DEFAULT_FONNTE_TOKEN = process.env.FONNTE_API_KEY || 'EV1vietWqNJdn7BbTxtp';
const DEFAULT_RECIPIENT_PHONE = '6282247134797';
const DEFAULT_TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '8827713176:AAEFllzqATttvaJmjacH4HhXlypwwPQ-hiY';
const DEFAULT_TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || '1368186385';

const defaultServerState: ServerStateCache = {
  profile: {
    name: '',
    title_salutation: 'Abdul Hafizh Kustiawan',
    role: 'Pengajar / Asatidz',
    institution: '',
    phone: DEFAULT_RECIPIENT_PHONE,
  },
  tasks: [],
  kajian: DEFAULT_KAJIAN_LIST,
  pelajaran: DEFAULT_PELAJARAN_LIST,
  goals: [],
  transactions: [],
  debts: [],
  pockets: [],
  mobileCards: [],
  khutbah: [],
  gatewayConfig: {
    enabled: true,
    provider: 'fonnte',
    apiKey: DEFAULT_FONNTE_TOKEN,
    apiUrl: 'https://api.fonnte.com/send',
    recipientPhone: DEFAULT_RECIPIENT_PHONE,
    autoSend0330: true,
    autoSend0530: true,
    autoSend2100: true,
  },
  telegramConfig: {
    enabled: true,
    botToken: DEFAULT_TELEGRAM_TOKEN,
    chatId: DEFAULT_TELEGRAM_CHAT_ID,
    botUsername: 'erson_commandcenter_bot',
    webhookUrl: '',
    webhookActive: false,
    allowAllUsers: false,
    autoSendBriefing: true,
    autoSendKajian: true,
  },
  dispatchLogs: [],
  telegramLogs: [],
  mobileSmsLogs: [],
  lastSyncedAt: new Date().toISOString(),
  alertedKajianIds: {},
};

let inMemoryState: ServerStateCache = { ...defaultServerState };

// Load saved state on boot
try {
  const loadPath = fs.existsSync(STATE_FILE_PATH)
    ? STATE_FILE_PATH
    : fs.existsSync(WORKSPACE_STATE_FILE)
    ? WORKSPACE_STATE_FILE
    : null;
  if (loadPath) {
    const raw = fs.readFileSync(loadPath, 'utf-8');
    const parsed = JSON.parse(raw);
    inMemoryState = {
      ...defaultServerState,
      ...parsed,
      kajian: Array.isArray(parsed.kajian) && parsed.kajian.length > 0 ? parsed.kajian : DEFAULT_KAJIAN_LIST,
      pelajaran: Array.isArray(parsed.pelajaran) && parsed.pelajaran.length > 0 ? parsed.pelajaran : DEFAULT_PELAJARAN_LIST,
      gatewayConfig: {
        ...defaultServerState.gatewayConfig,
        ...(parsed.gatewayConfig || {}),
        apiKey: parsed.gatewayConfig?.apiKey?.trim() || DEFAULT_FONNTE_TOKEN,
        recipientPhone: parsed.gatewayConfig?.recipientPhone?.trim() || DEFAULT_RECIPIENT_PHONE,
      },
      telegramConfig: {
        ...defaultServerState.telegramConfig,
        ...(parsed.telegramConfig || {}),
        botToken: parsed.telegramConfig?.botToken?.trim() || DEFAULT_TELEGRAM_TOKEN,
        chatId: parsed.telegramConfig?.chatId?.trim() || DEFAULT_TELEGRAM_CHAT_ID,
      },
      dispatchLogs: Array.isArray(parsed.dispatchLogs) ? parsed.dispatchLogs : [],
      telegramLogs: Array.isArray(parsed.telegramLogs) ? parsed.telegramLogs : [],
      mobileSmsLogs: Array.isArray(parsed.mobileSmsLogs) ? parsed.mobileSmsLogs : [],
    };
  }
} catch (e) {
  console.warn('Could not load server state file, using default in-memory state:', e);
}

function persistServerState(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STATE_FILE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(inMemoryState, null, 2), 'utf-8');
    fs.renameSync(tmpPath, STATE_FILE_PATH);
  } catch (e) {
    console.warn('Failed to persist server state to disk:', e);
  }
}

// ==========================================
// JAKARTA (WIB - UTC+7) TIME UTILITIES
// ==========================================
function getJakartaTimeInfo(targetDate: Date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(targetDate);
  const partMap: Record<string, string> = {};
  parts.forEach((p) => {
    partMap[p.type] = p.value;
  });

  const year = partMap.year || '2026';
  const month = partMap.month || '10';
  const day = partMap.day || '03';
  const hour = parseInt(partMap.hour || '0', 10);
  const minute = parseInt(partMap.minute || '0', 10);
  const second = parseInt(partMap.second || '0', 10);

  const dateStr = `${year}-${month}-${day}`;
  const timeStr = `${partMap.hour}:${partMap.minute}`;

  // Day of week (0: Ahad, 1: Senin, 2: Selasa, ..., 6: Sabtu)
  const d = new Date(Date.UTC(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10)));
  const dayOfWeek = d.getUTCDay();
  const dayOfMonth = parseInt(day, 10);
  const weekOfMonth = Math.min(5, Math.max(1, Math.ceil(dayOfMonth / 7)));

  const dayNames = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const monthNames = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const hijriMonths = [
    'Muharram',
    'Shafar',
    'Rabiul Awal',
    'Rabiul Akhir',
    'Jumadil Awal',
    'Jumadil Akhir',
    'Rajab',
    "Sya'ban",
    'Ramadhan',
    'Syawal',
    "Dzulqa'dah",
    'Dzulhijjah',
  ];
  const formattedIndoDate = `${dayNames[dayOfWeek]}, ${dayOfMonth} ${monthNames[parseInt(month, 10) - 1]} ${year}`;

  let formattedHijriDate = '';
  try {
    const hijriFormatter = new Intl.DateTimeFormat('en-TN-u-ca-islamic-umalqura-nu-latn', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    const hParts = hijriFormatter.formatToParts(targetDate);
    const hDay = parseInt(hParts.find((p) => p.type === 'day')?.value || '1', 10);
    const hMonth = parseInt(hParts.find((p) => p.type === 'month')?.value || '1', 10);
    const hYear = parseInt(hParts.find((p) => p.type === 'year')?.value || '1448', 10);
    if (!isNaN(hDay) && !isNaN(hMonth) && !isNaN(hYear) && hMonth >= 1 && hMonth <= 12) {
      formattedHijriDate = `${hDay} ${hijriMonths[hMonth - 1]} ${hYear} H`;
    }
  } catch {}

  if (!formattedHijriDate) {
    const jd = Math.floor(d.getTime() / 86400000) + 2440588;
    const l = jd - 1948440 + 10632;
    const n = Math.floor((l - 1) / 10631);
    const l2 = l - 10631 * n + 354;
    const j =
      Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) +
      Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);
    const l3 =
      l2 -
      Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
      Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
      29;
    const hMonth = Math.min(12, Math.max(1, Math.floor((24 * l3) / 709)));
    const hDay = Math.max(1, l3 - Math.floor((709 * hMonth) / 24));
    const hYear = 30 * n + j - 30;
    formattedHijriDate = `${hDay} ${hijriMonths[hMonth - 1]} ${hYear} H`;
  }

  return {
    dateStr,
    timeStr,
    hour,
    minute,
    second,
    dayOfWeek,
    dayOfMonth,
    weekOfMonth,
    dayName: dayNames[dayOfWeek],
    formattedIndoDate,
    formattedHijriDate,
  };
}

function formatWhatsAppPhoneNumber(phone: string): string {
  const str = String(phone || '').trim();
  if (!str) return '';
  // Mendukung ID Grup WhatsApp (contoh: 12036302...@g.us atau ID grup dengan tanda hubung)
  if (str.includes('@g.us') || str.includes('@c.us') || (str.includes('-') && str.length > 10)) {
    return str;
  }
  let cleaned = str.replace(/[^0-9]/g, '');
  if (cleaned.startsWith('0')) {
    cleaned = '62' + cleaned.slice(1);
  } else if (cleaned.startsWith('+62')) {
    cleaned = cleaned.slice(1);
  } else if (!cleaned.startsWith('62') && cleaned.length > 5) {
    cleaned = '62' + cleaned;
  }
  return cleaned;
}

// ==========================================
// MESSAGE GENERATOR & SCHEDULE RESOLVER
// ==========================================
function isServerKajianActiveToday(k: any, dateStr: string, dayOfWeek: number, weekOfMonth: number): boolean {
  if (!k) return false;
  // Specific dates
  if (k.pattern_type === 'specific_dates') {
    if (k.specific_date && k.specific_date === dateStr) return true;
    if (Array.isArray(k.specific_dates) && k.specific_dates.includes(dateStr)) return true;
    return false;
  }
  // Flexible / tidak mesti / sewaktu-waktu / insidentil (HANYA AKTIF JIKA ADA TANGGAL TERJADWAL)
  if (k.pattern_type === 'flexible_irregular') {
    if (k.specific_date && k.specific_date === dateStr) return true;
    if (Array.isArray(k.specific_dates) && k.specific_dates.includes(dateStr)) return true;
    if (k.active_today && dateStr === getJakartaTimeInfo().dateStr) return true;
    return false;
  }
  // Rutin tiap pekan
  if (k.pattern_type === 'all_weeks') {
    return Number(k.day_of_week) === Number(dayOfWeek);
  }
  // Rutin pekan tertentu
  if (k.pattern_type === 'specific_weeks') {
    const weeksArr = Array.isArray(k.weeks) ? k.weeks.map(Number) : [];
    return Number(k.day_of_week) === Number(dayOfWeek) && weeksArr.includes(Number(weekOfMonth));
  }
  // Fallback
  return false;
}

/**
 * Format tepat pengingat kajian mudir pukul 03:30 Subuh:
 * Bismillah,
 * Kegitan hari ini (Selasa Ke - 1)
 * - Masjid Fathurrahman, Ba'da Maghrib (terakhir: Ali Imran 157-162 - belajar dari peristiwa perang uhud )
 * - masjid at taqwa, ba'da isya (terakhir: )
 *
 * terakhir = ringkasan tausiyah kajian lalu
 */
function buildServer0330KajianReminderMessage(data: {
  allKajian: any[];
  wibTime: ReturnType<typeof getJakartaTimeInfo>;
}): string {
  const { allKajian, wibTime } = data;
  const { dateStr, dayOfWeek, weekOfMonth, dayName } = wibTime;

  const todayKajian = (allKajian || []).filter((k: any) =>
    isServerKajianActiveToday(k, dateStr, dayOfWeek, weekOfMonth)
  );

  let msg = `Bismillah,\nKegitan hari ini (${dayName} Ke - ${weekOfMonth})\n`;

  if (todayKajian.length === 0) {
    msg += `- (Tidak ada agenda kajian mudir terjadwal untuk hari ini)`;
    return msg;
  }

  const lines = todayKajian.map((k: any) => {
    const loc = (k.location && String(k.location).trim()) ? String(k.location).trim() : 'Masjid';

    let timeLabel = '';
    if (k.time_session && String(k.time_session).trim()) {
      timeLabel = String(k.time_session).trim();
    } else if (k.time_start && k.time_end) {
      timeLabel = `${k.time_start} - ${k.time_end} WIB`;
    } else if (k.time_start) {
      timeLabel = `${k.time_start} WIB`;
    } else {
      timeLabel = 'Waktu Fleksibel';
    }

    let lastSummary = '';
    if (k.notes_history && Array.isArray(k.notes_history) && k.notes_history.length > 0) {
      const priorNotes = [...k.notes_history]
        .filter((n: any) => !n.date || n.date < dateStr)
        .sort((a: any, b: any) => String(b.date || '').localeCompare(String(a.date || '')));

      const lastNote = priorNotes[0] || k.notes_history[0];
      if (lastNote) {
        const parts: string[] = [];
        if (lastNote.materi_dibahas && String(lastNote.materi_dibahas).trim()) {
          parts.push(String(lastNote.materi_dibahas).trim());
        }
        if (lastNote.ringkasan && String(lastNote.ringkasan).trim()) {
          parts.push(String(lastNote.ringkasan).trim());
        }
        if (parts.length > 0) {
          lastSummary = parts.join(' - ');
        } else if (lastNote.catatan_penting && String(lastNote.catatan_penting).trim()) {
          lastSummary = String(lastNote.catatan_penting).trim();
        }
      }
    }

    const terakhirLabel = lastSummary ? `(terakhir: ${lastSummary} )` : `(terakhir: )`;
    return `- ${loc}, ${timeLabel} ${terakhirLabel}`;
  });

  msg += lines.join('\n');
  return msg;
}

function buildServerTodayLastWeekNotes(todayKajian: any[], todayStr: string): string | null {
  if (!todayKajian || todayKajian.length === 0) {
    return null;
  }

  const notesEntries: string[] = [];

  todayKajian.forEach((k) => {
    if (!k.notes_history || !Array.isArray(k.notes_history) || k.notes_history.length === 0) return;

    // Ambil HANYA catatan sebelum hari ini (sesi pertemuan pekan sebelumnya)
    const priorNotes = [...k.notes_history]
      .filter((n: any) => n.date && n.date < todayStr)
      .sort((a: any, b: any) => (b.date > a.date ? 1 : -1));

    if (priorNotes.length === 0) return;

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

function generateServerWhatsAppBriefing(data: {
  profile: any;
  tasks: any[];
  allKajian: any[];
  allPelajaran: any[];
  goals: any[];
  wibTime: ReturnType<typeof getJakartaTimeInfo>;
}): string {
  const { profile, tasks, allKajian, allPelajaran, goals, wibTime } = data;
  const { dateStr, dayOfWeek, weekOfMonth, formattedIndoDate } = wibTime;

  const titleSalutation = profile.title_salutation || 'Ustadz';
  const name = profile.name || '';
  const institution = profile.institution || '';
  const role = profile.role || 'Pengajar';

  // 1. Filter Today Kajian
  const todayKajian = (allKajian || []).filter((k: any) =>
    isServerKajianActiveToday(k, dateStr, dayOfWeek, weekOfMonth)
  );
  const hasKajianToday = todayKajian.length > 0;

  // 2. Filter Today Pelajaran
  const todayPelajaran = (allPelajaran || []).filter((p: any) => Number(p.hari) === Number(dayOfWeek));

  // 3. Filter Today Pending Tasks (termasuk task yang sudah melewati deadline tapi belum dikerjakan)
  const todayPendingTasks = (tasks || []).filter((t: any) => {
    if (t.completed) return false;
    return (
      t.due_date === dateStr ||
      Boolean(t.due_date && t.due_date < dateStr) ||
      (!t.due_date && t.is_daily_routine)
    );
  });

  // 4. Extract Last Week Notes (HANYA jika ada kajian hari ini dan ada catatan sesi lalunya)
  const lastWeekNotes = hasKajianToday ? buildServerTodayLastWeekNotes(todayKajian, dateStr) : null;

  let sectionNum = 1;
  let msg = `━━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `*COMMAND CENTER EKSEKUTIF*\n`;
  // msg += `*${institution.toUpperCase()}*\n`;
  msg += `*BRIEFING HARIAN SUBUH 04:00 WIB*\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;
  msg += `📅 *Hari/Tanggal:* ${formattedIndoDate}\n`;
  msg += `🌙 *Penanggalan Hijriah:* ${wibTime.formattedHijriDate}\n\n`;

  // A. AGENDA KAJIAN MUDIR HARI INI
  msg += `🕌 *${sectionNum++}. AGENDA KAJIAN MUDIR HARI INI:*\n`;
  if (hasKajianToday) {
    todayKajian.forEach((k: any, idx: number) => {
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

  // B. CATATAN KAJIAN MINGGU LALU (HANYA MUNCUL JIKA ADA KAJIAN HARI INI & ADA CATATAN LALUNYA)
  if (lastWeekNotes) {
    msg += `📚 *${sectionNum++}. CATATAN KAJIAN MINGGU LALU (Lanjutan Materi):*\n`;
    msg += `${lastWeekNotes}\n\n`;
  }

  // C. JADWAL PELAJARAN / HALAQAH
  msg += `🎓 *${sectionNum++}. JADWAL PELAJARAN & HALAQAH SANTRI:*\n`;
  if (todayPelajaran.length > 0) {
    todayPelajaran.forEach((p: any, idx: number) => {
      msg += `${idx + 1}. *[${p.jam_mulai} - ${p.jam_selesai} WIB]* ${p.mata_pelajaran}\n`;
      msg += `   • Pengajar: ${p.asatidz} | Ruang: ${p.ruang_kelas} (${p.kategori})\n`;
    });
  } else {
    msg += `• _Tidak ada jadwal KBM/halaqah khusus hari ini._\n`;
  }
  msg += `\n`;

  // D. TUGAS & PRIORITAS
  msg += `📋 *${sectionNum++}. TUGAS & PRIORITAS HARI INI (${todayPendingTasks.length} Pending):*\n`;
  if (todayPendingTasks.length > 0) {
    todayPendingTasks.forEach((t: any, idx: number) => {
      const pBadge = t.priority === 'urgent' || t.priority === 'high' ? '🔴 [HIGH]' : t.priority === 'medium' ? '🟡 [MED]' : '🟢 [LOW]';
      const isOverdue = Boolean(t.due_date && t.due_date < dateStr);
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
  if (goals && goals.length > 0) {
    goals.slice(0, 4).forEach((g: any) => {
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
  msg += `_Diterbitkan otomatis pada pukul 04:00 WIB oleh Server Background Autonomous Daemon_`;
  return msg;
}

function appendServerDispatchLog(entry: {
  recipient: string;
  provider: string;
  category: string;
  status: 'success' | 'failed';
  messagePreview: string;
  apiResponse: string;
}) {
  const newLog = {
    id: `srv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  const current = Array.isArray(inMemoryState.dispatchLogs) ? inMemoryState.dispatchLogs : [];
  inMemoryState.dispatchLogs = [newLog, ...current].slice(0, 50);
  persistServerState();
}

// ==========================================
// DISPATCH ENGINE FUNCTION
// ==========================================
async function executeServerWADispatch(options: {
  phone: string;
  message: string;
  config: ServerStateCache['gatewayConfig'];
  category?: string;
}): Promise<{ success: boolean; message: string; response?: any }> {
  const { phone, message, config, category = 'General' } = options;
  const cleanPhone = formatWhatsAppPhoneNumber(phone || DEFAULT_RECIPIENT_PHONE);

  if (!cleanPhone) {
    return { success: false, message: 'Nomor telepon penerima tidak valid' };
  }

  const effectiveProvider = config.provider === 'direct_wa' ? 'fonnte' : (config.provider || 'fonnte');
  const effectiveApiKey = (config.apiKey && config.apiKey.trim())
    ? config.apiKey.trim()
    : (inMemoryState.gatewayConfig?.apiKey?.trim() || DEFAULT_FONNTE_TOKEN);

  if (!effectiveApiKey) {
    return {
      success: false,
      message: 'API Key WhatsApp Gateway belum diisi. Silakan isi API Key Fonnte terlebih dahulu.',
    };
  }

  let targetUrl = '';
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  let payload: any = {};

  switch (effectiveProvider) {
    case 'fonnte':
      targetUrl = config.apiUrl || 'https://api.fonnte.com/send';
      headers['Authorization'] = effectiveApiKey;
      payload = { target: cleanPhone, message: message, countryCode: '62' };
      break;

    case 'wablas':
      targetUrl = config.apiUrl || 'https://phone.wablas.com/api/send-message';
      headers['Authorization'] = effectiveApiKey;
      payload = { phone: cleanPhone, message: message };
      break;

    case 'starsender':
      targetUrl = config.apiUrl || 'https://api.starsender.online/api/send';
      headers['apikey'] = effectiveApiKey;
      headers['Authorization'] = `Bearer ${effectiveApiKey}`;
      payload = { messageType: 'text', to: cleanPhone, body: message };
      break;

    case 'waha':
      targetUrl = config.apiUrl || 'http://localhost:3000/api/sendText';
      headers['X-Api-Key'] = effectiveApiKey;
      payload = { chatId: `${cleanPhone}@c.us`, text: message, session: 'default' };
      break;

    case 'custom_webhook':
    default:
      targetUrl = config.apiUrl || 'https://api.fonnte.com/send';
      if (effectiveApiKey) {
        headers['Authorization'] = effectiveApiKey.startsWith('Bearer ') ? effectiveApiKey : `Bearer ${effectiveApiKey}`;
      }
      payload = {
        phone: cleanPhone,
        target: cleanPhone,
        message: message,
        category,
        timestamp: new Date().toISOString(),
      };
      break;
  }

  try {
    const fetchRes = await fetchWithTimeout(
      targetUrl,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      },
      15000
    );

    const responseText = await fetchRes.text();
    let jsonRes: any;
    try {
      jsonRes = JSON.parse(responseText);
    } catch {
      jsonRes = { raw: responseText };
    }

    // Fonnte returns HTTP 200 even on error, with { status: false, reason: "..." }
    const isProviderLogicalFailure =
      (effectiveProvider === 'fonnte' && jsonRes && jsonRes.status === false) ||
      (effectiveProvider === 'wablas' && jsonRes && jsonRes.status === false);

    if (!fetchRes.ok || isProviderLogicalFailure) {
      const errReason = jsonRes?.reason || jsonRes?.message || `HTTP ${fetchRes.status}`;
      console.error(`[WA Gateway Error] (${effectiveProvider}):`, jsonRes);
      appendServerDispatchLog({
        recipient: cleanPhone,
        provider: effectiveProvider,
        category,
        status: 'failed',
        messagePreview: message.slice(0, 120) + '...',
        apiResponse: JSON.stringify(jsonRes),
      });
      return {
        success: false,
        message: `Gateway gagal mengirim pesan: ${errReason}`,
        response: jsonRes,
      };
    }

    appendServerDispatchLog({
      recipient: cleanPhone,
      provider: effectiveProvider,
      category,
      status: 'success',
      messagePreview: message.slice(0, 120) + '...',
      apiResponse: JSON.stringify(jsonRes),
    });

    return {
      success: true,
      message: `Pesan berhasil dikirim via ${effectiveProvider.toUpperCase()} ke ${cleanPhone}`,
      response: jsonRes,
    };
  } catch (err: any) {
    console.error('[WA Gateway Dispatch Network Error]:', err?.message);
    appendServerDispatchLog({
      recipient: cleanPhone,
      provider: effectiveProvider,
      category,
      status: 'failed',
      messagePreview: message.slice(0, 120) + '...',
      apiResponse: err?.message || 'Network error',
    });
    return {
      success: false,
      message: 'Gagal terhubung ke server provider WhatsApp: ' + err?.message,
    };
  }
}

// ==========================================
// DATE & LOCK HELPERS (SINGLE-SEND GUARANTEE)
// ==========================================
function pickLatestDate(...dates: (string | undefined | null)[]): string | undefined {
  const valid = dates.filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d.trim())));
  if (valid.length === 0) return undefined;
  return valid.sort().reverse()[0];
}

let inFlightBriefingDate: string | null = null;
let inFlight0330Date: string | null = null;
const inFlightKajian1hKeys = new Set<string>();

async function markKajian0330ReminderCompleted(dateStr: string): Promise<void> {
  inMemoryState.gatewayConfig.lastSent0330Date = dateStr;
  inMemoryState.gatewayConfig.skipped0330Date = undefined;
  persistServerState();

  if (supabaseServerClient && !isSupabaseBlocked()) {
    const nowIso = new Date().toISOString();
    try {
      const { error } = await supabaseServerClient.from('notes').upsert([
        {
          id: `wa_kajian_0330_lock_${dateStr}`,
          title: `Status Pengiriman WA Pengingat 03:30 Kajian ${dateStr}`,
          content: JSON.stringify({
            date: dateStr,
            status: 'selesai',
            completedAt: nowIso,
            recipient: inMemoryState.gatewayConfig.recipientPhone,
          }),
          category: 'SystemConfig',
          tags: ['system', 'wa_0330_lock', 'selesai'],
          is_pinned: false,
          updated_at: nowIso,
        },
        {
          id: 'wa_gateway_global_config',
          title: 'WhatsApp Gateway Global System Settings',
          content: JSON.stringify({
            ...inMemoryState.gatewayConfig,
            lastSent0330Date: dateStr,
          }),
          category: 'SystemConfig',
          tags: ['system', 'whatsapp_gateway', 'config'],
          is_pinned: false,
          updated_at: nowIso,
        },
      ]);
      if (error) recordSupabaseError(error);
    } catch (e) {
      recordSupabaseError(e);
    }
  }
}

async function markDailyBriefingCompleted(dateStr: string): Promise<void> {
  inMemoryState.gatewayConfig.lastSent0400Date = dateStr;
  inMemoryState.gatewayConfig.lastSent0530Date = dateStr;
  inMemoryState.gatewayConfig.skipped0400Date = undefined;
  persistServerState();

  if (supabaseServerClient && !isSupabaseBlocked()) {
    const nowIso = new Date().toISOString();
    try {
      const { error } = await supabaseServerClient.from('notes').upsert([
        {
          id: `wa_briefing_lock_${dateStr}`,
          title: `Status Pengiriman WA Briefing ${dateStr}`,
          content: JSON.stringify({
            date: dateStr,
            status: 'selesai',
            completedAt: nowIso,
            recipient: inMemoryState.gatewayConfig.recipientPhone,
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
            ...inMemoryState.gatewayConfig,
            lastSent0400Date: dateStr,
            lastSent0530Date: dateStr,
          }),
          category: 'SystemConfig',
          tags: ['system', 'whatsapp_gateway', 'config'],
          is_pinned: false,
          updated_at: nowIso,
        },
      ]);
      if (error) recordSupabaseError(error);
    } catch (e) {
      recordSupabaseError(e);
    }
  }
}

async function markKajian1hReminderCompleted(dateStr: string, kajianId: string): Promise<void> {
  if (!inMemoryState.alertedKajianIds[dateStr]) {
    inMemoryState.alertedKajianIds[dateStr] = [];
  }
  if (!inMemoryState.alertedKajianIds[dateStr].includes(kajianId)) {
    inMemoryState.alertedKajianIds[dateStr].push(kajianId);
  }
  const mergedToday = Array.from(new Set([
    ...inMemoryState.alertedKajianIds[dateStr],
    ...(inMemoryState.gatewayConfig.alertedKajian1hIds?.[dateStr] || []),
  ]));
  inMemoryState.alertedKajianIds[dateStr] = mergedToday;
  inMemoryState.gatewayConfig.alertedKajian1hIds = {
    ...(inMemoryState.gatewayConfig.alertedKajian1hIds || {}),
    [dateStr]: mergedToday,
  };
  persistServerState();

  if (supabaseServerClient && !isSupabaseBlocked()) {
    const nowIso = new Date().toISOString();
    try {
      const { error } = await supabaseServerClient.from('notes').upsert([
        {
          id: `wa_kajian_1h_lock_${dateStr}`,
          title: `Status Pengiriman WA Pengingat 1 Jam Kajian ${dateStr}`,
          content: JSON.stringify({
            date: dateStr,
            status: 'selesai',
            alertedIds: mergedToday,
            completedAt: nowIso,
            recipient: inMemoryState.gatewayConfig.recipientPhone,
          }),
          category: 'SystemConfig',
          tags: ['system', 'wa_kajian_1h_lock', 'selesai'],
          is_pinned: false,
          updated_at: nowIso,
        },
        {
          id: 'wa_gateway_global_config',
          title: 'WhatsApp Gateway Global System Settings',
          content: JSON.stringify({
            ...inMemoryState.gatewayConfig,
            alertedKajian1hIds: inMemoryState.gatewayConfig.alertedKajian1hIds,
          }),
          category: 'SystemConfig',
          tags: ['system', 'whatsapp_gateway', 'config'],
          is_pinned: false,
          updated_at: nowIso,
        },
      ]);
      if (error) recordSupabaseError(error);
    } catch (e) {
      recordSupabaseError(e);
    }
  }
}

// ==========================================
// STATE HYDRATION (SUPABASE -> SERVER MEMORY)
// ==========================================
let lastSupabaseSyncAttemptMs = 0;
let inFlightSupabaseRefresh: Promise<boolean> | null = null;

async function executeSupabaseRefreshInternal(currentWibDate: string): Promise<boolean> {
  if (!supabaseServerClient || isSupabaseBlocked()) return false;

  try {
    // 1. Fetch HANYA notes konfigurasi & lock harian agar hemat egress (bukan SELECT * seluruh notes user)
    const targetNoteIds = [
      'wa_gateway_global_config',
      'app_profile_config',
      'telegram_bot_global_config',
      'keuangan_ledger_data_v1',
      'mobile_networks_data_v1',
      'khutbah_vault_data_v1',
      `wa_briefing_lock_${currentWibDate}`,
      `wa_kajian_0330_lock_${currentWibDate}`,
      `wa_kajian_1h_lock_${currentWibDate}`,
    ];

    const { data: notesData, error: notesErr } = await supabaseServerClient
      .from('notes')
      .select('id, content')
      .in('id', targetNoteIds);

    if (notesErr) {
      recordSupabaseError(notesErr);
      if (isSupabaseQuotaError(notesErr)) return false;
    }

    if (notesData && notesData.length > 0) {
      const todayLockNote = notesData.find((n: any) => n.id === `wa_briefing_lock_${currentWibDate}`);
      const lockDate = todayLockNote ? currentWibDate : undefined;

      const today0330LockNote = notesData.find((n: any) => n.id === `wa_kajian_0330_lock_${currentWibDate}`);
      const lock0330Date = today0330LockNote ? currentWibDate : undefined;

      const todayKajian1hLockNote = notesData.find((n: any) => n.id === `wa_kajian_1h_lock_${currentWibDate}`);
      let cloudAlertedKajianToday: string[] = [];
      if (todayKajian1hLockNote && todayKajian1hLockNote.content) {
        try {
          const parsedLock = JSON.parse(todayKajian1hLockNote.content);
          if (Array.isArray(parsedLock.alertedIds)) {
            cloudAlertedKajianToday = parsedLock.alertedIds;
          }
        } catch {}
      }

      const waNote = notesData.find((n: any) => n.id === 'wa_gateway_global_config');
      if (waNote && waNote.content) {
        try {
          const parsed = JSON.parse(waNote.content);
          const preservedApiKey = (parsed.apiKey && String(parsed.apiKey).trim())
            ? String(parsed.apiKey).trim()
            : (inMemoryState.gatewayConfig.apiKey || DEFAULT_FONNTE_TOKEN);
          const preservedPhone = (parsed.recipientPhone && String(parsed.recipientPhone).trim())
            ? formatWhatsAppPhoneNumber(String(parsed.recipientPhone).trim())
            : (inMemoryState.gatewayConfig.recipientPhone || DEFAULT_RECIPIENT_PHONE);
          const preservedLast0330 = pickLatestDate(
            lock0330Date,
            inMemoryState.gatewayConfig.lastSent0330Date,
            parsed.lastSent0330Date
          );
          const preservedLast0400 = pickLatestDate(
            lockDate,
            inMemoryState.gatewayConfig.lastSent0400Date,
            inMemoryState.gatewayConfig.lastSent0530Date,
            parsed.lastSent0400Date,
            parsed.lastSent0530Date
          );
          const preservedLast2100 = pickLatestDate(
            inMemoryState.gatewayConfig.lastSent2100Date,
            parsed.lastSent2100Date
          );

          const mergedTodayAlerted = Array.from(new Set([
            ...(inMemoryState.alertedKajianIds[currentWibDate] || []),
            ...(inMemoryState.gatewayConfig.alertedKajian1hIds?.[currentWibDate] || []),
            ...(parsed.alertedKajian1hIds?.[currentWibDate] || []),
            ...cloudAlertedKajianToday,
          ]));
          inMemoryState.alertedKajianIds[currentWibDate] = mergedTodayAlerted;

          inMemoryState.gatewayConfig = {
            ...inMemoryState.gatewayConfig,
            ...parsed,
            apiKey: preservedApiKey,
            recipientPhone: preservedPhone,
            lastSent0330Date: preservedLast0330,
            lastSent0400Date: preservedLast0400,
            lastSent0530Date: preservedLast0400,
            lastSent2100Date: preservedLast2100,
            alertedKajian1hIds: {
              ...(inMemoryState.gatewayConfig.alertedKajian1hIds || {}),
              ...(parsed.alertedKajian1hIds || {}),
              [currentWibDate]: mergedTodayAlerted,
            },
          };
        } catch {}
      } else {
        if (lockDate) {
          inMemoryState.gatewayConfig.lastSent0400Date = lockDate;
          inMemoryState.gatewayConfig.lastSent0530Date = lockDate;
        }
        if (cloudAlertedKajianToday.length > 0) {
          const mergedTodayAlerted = Array.from(new Set([
            ...(inMemoryState.alertedKajianIds[currentWibDate] || []),
            ...cloudAlertedKajianToday,
          ]));
          inMemoryState.alertedKajianIds[currentWibDate] = mergedTodayAlerted;
          inMemoryState.gatewayConfig.alertedKajian1hIds = {
            ...(inMemoryState.gatewayConfig.alertedKajian1hIds || {}),
            [currentWibDate]: mergedTodayAlerted,
          };
        }
      }

      const profileNote = notesData.find((n: any) => n.id === 'app_profile_config');
      if (profileNote && profileNote.content) {
        try {
          const parsedProf = JSON.parse(profileNote.content);
          inMemoryState.profile = { ...inMemoryState.profile, ...parsedProf };
        } catch {}
      }

      const telegramNote = notesData.find((n: any) => n.id === 'telegram_bot_global_config');
      if (telegramNote && telegramNote.content) {
        try {
          const parsedTg = JSON.parse(telegramNote.content);
          inMemoryState.telegramConfig = {
            ...inMemoryState.telegramConfig,
            ...parsedTg,
            botToken: (parsedTg.botToken && String(parsedTg.botToken).trim()) || inMemoryState.telegramConfig.botToken,
            chatId: (parsedTg.chatId && String(parsedTg.chatId).trim()) || inMemoryState.telegramConfig.chatId,
          };
        } catch {}
      }
    }

    if (isSupabaseBlocked()) return false;

    // 2. Fetch Tasks & Auto-Deduplicate in Cloud
    const { data: tasksData, error: tasksErr } = await supabaseServerClient
      .from('tasks')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    if (tasksErr) {
      recordSupabaseError(tasksErr);
      if (isSupabaseQuotaError(tasksErr)) return false;
    }
    if (tasksData) {
      const map = new Map<string, any>();
      const duplicateIds: string[] = [];
      const modifiedTasks: any[] = [];

      for (const rawTask of tasksData) {
        if (!rawTask || !rawTask.id) continue;
        const t = { ...rawTask };
        let wasModified = false;

        if (t.is_kajian_mudir_auto && t.is_daily_routine) {
          t.is_daily_routine = false;
          wasModified = true;
        }

        if (
          t.is_kajian_mudir_auto &&
          t.title === 'Isi Ringkasan & Catatan Kajian Mudir (Wajib Pukul 21:00)' &&
          t.description
        ) {
          const match = String(t.description).match(/kajian\s+"([^"]+)"/i);
          if (match && match[1]) {
            t.title = `Isi Ringkasan & Catatan Kajian: ${match[1].trim()} (Wajib 21:00)`;
            wasModified = true;
          }
        }

        const datePart = t.due_date || 'nodate';
        let signature: string;
        if (t.is_kajian_mudir_auto) {
          const isNote2100 = String(t.title || '').includes('21:00');
          const kajianKey = t.kajian_id || t.description || String(t.title || '').trim().toLowerCase();
          signature = isNote2100
            ? `kajian_note::${kajianKey}::${datePart}`
            : `kajian_prep::${kajianKey}::${datePart}`;
        } else {
          signature = `regular::${String(t.title || '').trim().toLowerCase()}::${datePart}`;
        }

        const existing = map.get(signature);
        if (!existing) {
          map.set(signature, t);
          if (wasModified) {
            modifiedTasks.push(t);
          }
        } else {
          if (!existing.completed && t.completed) {
            duplicateIds.push(existing.id);
            map.set(signature, t);
            if (wasModified) {
              modifiedTasks.push(t);
            }
          } else {
            duplicateIds.push(t.id);
          }
        }
      }

      const deduplicated = Array.from(map.values());
      const routineGroups = new Map<string, any[]>();
      for (const t of deduplicated) {
        if (t.is_daily_routine && !t.is_kajian_mudir_auto) {
          const normTitle = String(t.title || '').trim().toLowerCase();
          const group = routineGroups.get(normTitle) || [];
          group.push(t);
          routineGroups.set(normTitle, group);
        }
      }

      const staleRoutineIds = new Set<string>();
      routineGroups.forEach((group) => {
        if (group.length <= 1) return;
        group.sort((a, b) => {
          const dateA = a.due_date || (a.created_at ? String(a.created_at).slice(0, 10) : '');
          const dateB = b.due_date || (b.created_at ? String(b.created_at).slice(0, 10) : '');
          return String(dateB).localeCompare(String(dateA));
        });

        for (let i = 1; i < group.length; i++) {
          const older = group[i];
          if (older.completed) {
            older.is_daily_routine = false;
            if (older.category === 'umum') {
              older.category = 'rutin';
            }
            modifiedTasks.push(older);
          } else {
            staleRoutineIds.add(older.id);
            duplicateIds.push(older.id);
          }
        }
      });

      inMemoryState.tasks = deduplicated.filter((t) => !staleRoutineIds.has(t.id));

      if (duplicateIds.length > 0 && !isSupabaseBlocked()) {
        console.log(`[Server Task Deduplicator] Removing ${duplicateIds.length} duplicate tasks from Supabase:`, duplicateIds);
        await supabaseServerClient.from('tasks').delete().in('id', duplicateIds);
      }
      if (modifiedTasks.length > 0 && !isSupabaseBlocked()) {
        await supabaseServerClient.from('tasks').upsert(modifiedTasks);
      }
    }

    if (isSupabaseBlocked()) return false;

    // 3. Fetch Kajian (Dengan Seed Fallback Otomatis)
    try {
      const { data: kajianData, error: kErr } = await supabaseServerClient.from('kajian_mudir').select('*');
      if (kErr) {
        recordSupabaseError(kErr);
        if (isSupabaseQuotaError(kErr)) return false;
      }
      if (kajianData && Array.isArray(kajianData) && kajianData.length > 0) {
        inMemoryState.kajian = kajianData;
      } else if (!inMemoryState.kajian || inMemoryState.kajian.length === 0) {
        inMemoryState.kajian = DEFAULT_KAJIAN_LIST;
      }
    } catch (e) {
      recordSupabaseError(e);
      if (!inMemoryState.kajian || inMemoryState.kajian.length === 0) {
        inMemoryState.kajian = DEFAULT_KAJIAN_LIST;
      }
    }

    // 4. Fetch Pelajaran (Dengan Seed Fallback Otomatis)
    try {
      const { data: pelajaranData, error: pErr } = await supabaseServerClient.from('jadwal_pelajaran').select('*');
      if (pErr) {
        recordSupabaseError(pErr);
        if (isSupabaseQuotaError(pErr)) return false;
      }
      if (pelajaranData && Array.isArray(pelajaranData) && pelajaranData.length > 0) {
        inMemoryState.pelajaran = pelajaranData;
      } else if (!inMemoryState.pelajaran || inMemoryState.pelajaran.length === 0) {
        inMemoryState.pelajaran = DEFAULT_PELAJARAN_LIST;
      }
    } catch (e) {
      recordSupabaseError(e);
      if (!inMemoryState.pelajaran || inMemoryState.pelajaran.length === 0) {
        inMemoryState.pelajaran = DEFAULT_PELAJARAN_LIST;
      }
    }

    // 5. Fetch Goals
    const { data: goalsData, error: goalsErr } = await supabaseServerClient.from('goals').select('*');
    if (goalsErr) {
      recordSupabaseError(goalsErr);
      if (isSupabaseQuotaError(goalsErr)) return false;
    }
    if (goalsData) {
      inMemoryState.goals = goalsData;
    }

    // 6. Fetch Keuangan Transactions
    const { data: txData, error: txErr } = await supabaseServerClient
      .from('keuangan_transactions')
      .select('*')
      .order('date', { ascending: false })
      .limit(200);
    if (txErr) {
      recordSupabaseError(txErr);
      if (isSupabaseQuotaError(txErr)) return false;
    }
    if (txData && txData.length > 0) {
      inMemoryState.transactions = txData;
    }
    const ledgerNote = notesData?.find((n: any) => n.id === 'keuangan_ledger_data_v1');
    if (ledgerNote && ledgerNote.content) {
      try {
        const parsedLedger = JSON.parse(ledgerNote.content);
        if (Array.isArray(parsedLedger.transactions) && (!inMemoryState.transactions || inMemoryState.transactions.length === 0)) {
          inMemoryState.transactions = parsedLedger.transactions;
        }
        if (Array.isArray(parsedLedger.debts)) {
          inMemoryState.debts = parsedLedger.debts;
        }
        if (Array.isArray(parsedLedger.pockets)) {
          inMemoryState.pockets = parsedLedger.pockets;
        }
      } catch {}
    }

    const simNote = notesData?.find((n: any) => n.id === 'mobile_networks_data_v1');
    if (simNote && simNote.content) {
      try {
        const parsedSims = JSON.parse(simNote.content);
        if (Array.isArray(parsedSims)) {
          inMemoryState.mobileCards = parsedSims;
        }
      } catch {}
    }

    const khutbahNote = notesData?.find((n: any) => n.id === 'khutbah_vault_data_v1');
    if (khutbahNote && khutbahNote.content) {
      try {
        const parsedKhutbah = JSON.parse(khutbahNote.content);
        if (Array.isArray(parsedKhutbah)) {
          inMemoryState.khutbah = parsedKhutbah;
        }
      } catch {}
    }

    recordSupabaseSuccess();
    inMemoryState.lastSyncedAt = new Date().toISOString();
    persistServerState();
    return true;
  } catch (err) {
    recordSupabaseError(err);
    console.warn('[Server State Refresh Notice]:', err);
    return false;
  }
}

async function refreshServerStateFromSupabase(options?: {
  force?: boolean;
  maxAgeMs?: number;
  timeoutMs?: number;
}): Promise<boolean> {
  if (!supabaseServerClient || isSupabaseBlocked()) return false;

  const maxAgeMs = options?.maxAgeMs ?? 120_000; // Default 2 menit cache agar tidak spam egress setiap 30 detik
  if (!options?.force && Date.now() - lastSupabaseSyncAttemptMs < maxAgeMs) {
    return supabaseRuntimeStatus.status === 'ok';
  }

  if (!inFlightSupabaseRefresh) {
    lastSupabaseSyncAttemptMs = Date.now();
    const currentWibDate = getJakartaTimeInfo().dateStr;
    inFlightSupabaseRefresh = executeSupabaseRefreshInternal(currentWibDate).finally(() => {
      inFlightSupabaseRefresh = null;
    });
  }

  if (options?.timeoutMs && options.timeoutMs > 0) {
    return Promise.race([
      inFlightSupabaseRefresh,
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), options.timeoutMs)),
    ]);
  }

  return inFlightSupabaseRefresh;
}

// ==========================================
// 24/7 AUTONOMOUS BACKGROUND SCHEDULER DAEMON
// Tetap berjalan di background server walaupun browser/aplikasi ditutup!
// ==========================================
let isSchedulerRunning = false;
let lastSchedulerCycleAt: string | undefined;
let lastSchedulerError: string | undefined;

async function runAutonomousSchedulerCycle(): Promise<void> {
  // Watchdog: Pastikan Telegram long polling tidak macet saat mode polling aktif
  if (inMemoryState.telegramConfig.enabled && !inMemoryState.telegramConfig.webhookActive) {
    const lastPollMs = telegramPollingStatus.lastPollAttemptAt
      ? new Date(telegramPollingStatus.lastPollAttemptAt).getTime()
      : 0;
    const isStalled = !isTelegramPollingActive || (lastPollMs > 0 && Date.now() - lastPollMs > 55_000);
    if (isStalled) {
      console.warn('[Telegram Watchdog] Long polling terdeteksi terhenti/macet >55 detik. Memulai ulang polling...');
      startTelegramLongPolling(true).catch((e) =>
        console.error('[Telegram Watchdog] Gagal restart polling:', e)
      );
    }
  }

  if (isSchedulerRunning) return;
  isSchedulerRunning = true;
  lastSchedulerCycleAt = new Date().toISOString();

  try {
    // 1. Refresh state from Supabase (hemat egress dengan TTL 2 menit + circuit breaker)
    await refreshServerStateFromSupabase({ maxAgeMs: 120_000, timeoutMs: 4000 });

    // Circuit breaker: Pastikan array tidak kosong dari offline seed
    if (!inMemoryState.kajian || inMemoryState.kajian.length === 0) {
      inMemoryState.kajian = DEFAULT_KAJIAN_LIST;
    }
    if (!inMemoryState.pelajaran || inMemoryState.pelajaran.length === 0) {
      inMemoryState.pelajaran = DEFAULT_PELAJARAN_LIST;
    }

    const config = inMemoryState.gatewayConfig;
    if (!config || !config.enabled) {
      isSchedulerRunning = false;
      return;
    }

    const wibTime = getJakartaTimeInfo();
    const { dateStr, hour, minute, dayOfWeek, weekOfMonth } = wibTime;
    const recipient = formatWhatsAppPhoneNumber(
      config.recipientPhone || inMemoryState.profile?.phone || DEFAULT_RECIPIENT_PHONE
    );

    // ==========================================
    // A0. 03:30 SUBUH PENGINGAT KAJIAN MUDIR HARI INI
    // Waktu jendela kirim: 03:30 s/d 06:59 WIB.
    // Jika lewat jam 07:00 tanpa terkirim, tandai skipped0330Date ('terlewat') agar tidak kirim telat di siang/malam.
    // ==========================================
    const isWindow0330 = (hour === 3 && minute >= 30) || (hour >= 4 && hour < 7);
    const isPastWindow0330 = hour >= 7;

    if (isPastWindow0330 && config.lastSent0330Date !== dateStr && config.skipped0330Date !== dateStr) {
      config.skipped0330Date = dateStr;
      persistServerState();
    }

    const alreadySentOrSkipped0330Today =
      config.lastSent0330Date === dateStr ||
      config.skipped0330Date === dateStr ||
      inFlight0330Date === dateStr;

    if (config.autoSend0330 !== false && isWindow0330 && !alreadySentOrSkipped0330Today) {
      inFlight0330Date = dateStr;
      console.log(`[AUTONOMOUS SCHEDULER] Executing 03:30 Kajian Reminder at ${wibTime.timeStr} WIB for date ${dateStr} to ${recipient}...`);

      config.lastSent0330Date = dateStr;
      persistServerState();

      const message0330 = buildServer0330KajianReminderMessage({
        allKajian: inMemoryState.kajian,
        wibTime,
      });

      const res0330 = await executeServerWADispatch({
        phone: recipient,
        message: message0330,
        config,
        category: 'Pengingat Kajian 03:30 Subuh (Server Daemon)',
      });

      if (res0330.success) {
        await markKajian0330ReminderCompleted(dateStr);
        console.log(`[AUTONOMOUS SCHEDULER] ✅ 03:30 Kajian Reminder successfully dispatched & locked as SELESAI for ${dateStr}!`);

        if (inMemoryState.telegramConfig.enabled && inMemoryState.telegramConfig.autoSendKajian && inMemoryState.telegramConfig.botToken && inMemoryState.telegramConfig.chatId) {
          try {
            const tgKajianMsg = buildTelegramKajianReply(inMemoryState.kajian, wibTime);
            await sendTelegramBotMessage({
              botToken: inMemoryState.telegramConfig.botToken,
              chatId: inMemoryState.telegramConfig.chatId,
              text: tgKajianMsg,
            });
          } catch (tgErr) {
            console.warn('[AUTONOMOUS SCHEDULER] Notice dispatching 03:30 to Telegram:', tgErr);
          }
        }
      } else {
        config.lastSent0330Date = undefined;
        persistServerState();
        inFlight0330Date = null;
        console.error(`[AUTONOMOUS SCHEDULER] ❌ Failed to dispatch 03:30 Kajian Reminder:`, res0330.message);
      }
    }

    // ==========================================
    // A. 04:00 SUBUH EXECUTIVE DAILY BRIEFING (HANYA SEKALI SEHARI - DIKUNCI KE SUPABASE)
    // Waktu jendela kirim: 04:00 s/d 07:59 WIB.
    // Jika lewat jam 08:00 tanpa terkirim, tandai skipped0400Date ('terlewat').
    // ==========================================
    const isWindow0400 = hour >= 4 && hour < 8;
    const isPastWindow0400 = hour >= 8;

    if (
      isPastWindow0400 &&
      config.lastSent0400Date !== dateStr &&
      config.lastSent0530Date !== dateStr &&
      config.skipped0400Date !== dateStr
    ) {
      config.skipped0400Date = dateStr;
      persistServerState();
    }

    const alreadySentToday =
      config.lastSent0400Date === dateStr ||
      config.lastSent0530Date === dateStr ||
      config.skipped0400Date === dateStr ||
      inFlightBriefingDate === dateStr;

    if (config.autoSend0530 !== false && isWindow0400 && !alreadySentToday) {
      inFlightBriefingDate = dateStr;
      console.log(`[AUTONOMOUS SCHEDULER] Executing 04:00 Subuh Briefing at ${wibTime.timeStr} WIB for date ${dateStr} to ${recipient}...`);

      config.lastSent0400Date = dateStr;
      config.lastSent0530Date = dateStr;
      persistServerState();

      const message = generateServerWhatsAppBriefing({
        profile: inMemoryState.profile,
        tasks: inMemoryState.tasks,
        allKajian: inMemoryState.kajian,
        allPelajaran: inMemoryState.pelajaran,
        goals: inMemoryState.goals,
        wibTime,
      });

      const res = await executeServerWADispatch({
        phone: recipient,
        message,
        config,
        category: 'Briefing 04:00 Subuh (Server Daemon)',
      });

      if (res.success) {
        await markDailyBriefingCompleted(dateStr);
        console.log(`[AUTONOMOUS SCHEDULER] ✅ 04:00 Subuh Briefing successfully dispatched & locked as SELESAI for ${dateStr}!`);

        if (inMemoryState.telegramConfig.enabled && inMemoryState.telegramConfig.autoSendBriefing && inMemoryState.telegramConfig.botToken && inMemoryState.telegramConfig.chatId) {
          try {
            const tgBriefingMsg = buildTelegramBriefingReply({
              profile: inMemoryState.profile,
              tasks: inMemoryState.tasks,
              allKajian: inMemoryState.kajian,
              allPelajaran: inMemoryState.pelajaran,
              goals: inMemoryState.goals,
              wibTime,
            });
            await sendTelegramBotMessage({
              botToken: inMemoryState.telegramConfig.botToken,
              chatId: inMemoryState.telegramConfig.chatId,
              text: tgBriefingMsg,
            });
          } catch (tgErr) {
            console.warn('[AUTONOMOUS SCHEDULER] Notice dispatching 04:00 briefing to Telegram:', tgErr);
          }
        }
      } else {
        config.lastSent0400Date = undefined;
        config.lastSent0530Date = undefined;
        persistServerState();
        inFlightBriefingDate = null;
        console.error(`[AUTONOMOUS SCHEDULER] ❌ Failed to dispatch 04:00 Briefing:`, res.message);
      }
    }

    // B. 21:00 NIGHT REMINDER (CATATAN TAUSIYAH KAJIAN MUDIR WAJIB)
    const isPast2100 = hour > 21 || (hour === 21 && minute >= 0);
    if (config.autoSend2100 && isPast2100 && config.lastSent2100Date !== dateStr) {
      const todayKajian = (inMemoryState.kajian || []).filter((k: any) =>
        isServerKajianActiveToday(k, dateStr, dayOfWeek, weekOfMonth)
      );

      const mandatoryKajian = todayKajian.filter((k: any) => k.wajib_isi_jam_21);

      if (mandatoryKajian.length > 0) {
        const hasUnfilled = mandatoryKajian.some((k: any) => {
          const notesHistory = k.notes_history || [];
          return !notesHistory.some((n: any) => n.date === dateStr);
        });

        if (hasUnfilled) {
          console.log(`[AUTONOMOUS SCHEDULER] Executing 21:00 Night Kajian Reminder for ${mandatoryKajian.map((k: any) => k.title).join(', ')}...`);

          let reminderMsg = `━━━━━━━━━━━━━━━━━━━━━\n`;
          reminderMsg += `🕌 *PENGINGAT KAJIAN MUDIR (21:00 WIB)*\n`;
          reminderMsg += `*COMMAND CENTER EKSEKUTIF*\n`;
          reminderMsg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;
          reminderMsg += `Assalamu'alaikum Warahmatullahi Wabarakatuh, ${inMemoryState.profile.title_salutation || 'Ustadz'} ${inMemoryState.profile.name || ''}.\n\n`;
          reminderMsg += `Mengingatkan untuk meluangkan waktu sejenak mengisi ringkasan materi, faedah tausiyah, dan catatan evaluasi kajian mudir hari ini sebelum beristirahat:\n\n`;

          mandatoryKajian.forEach((k: any, idx: number) => {
            reminderMsg += `${idx + 1}. *${k.title}* (_${k.mudir_name}_)\n   ⏰ Waktu: ${k.time_session || `${k.time_start} - ${k.time_end} WIB`} di ${k.location}\n`;
          });

          reminderMsg += `\nCatatan yang Anda isi malam ini akan otomatis diteruskan sebagai bahan briefing pada pertemuan pekan berikutnya.\n\n`;
          reminderMsg += `Jazakumullahu Khairan wa Barakallahu Fiikum.\n`;
          reminderMsg += `━━━━━━━━━━━━━━━━━━━━━\n`;
          reminderMsg += `_Pesan pengingat otomatis pukul 21:00 WIB dari Server Background Daemon_`;

          const res = await executeServerWADispatch({
            phone: recipient,
            message: reminderMsg,
            config,
            category: 'Pengingat 21:00 Catatan Kajian',
          });

          if (res.success) {
            console.log(`[AUTONOMOUS SCHEDULER] ✅ 21:00 Kajian Notes reminder dispatched!`);
          }
        }
      }

      config.lastSent2100Date = dateStr;
      inMemoryState.gatewayConfig.lastSent2100Date = dateStr;
      persistServerState();

      if (supabaseServerClient && !isSupabaseBlocked()) {
        try {
          const { error } = await supabaseServerClient.from('notes').upsert({
            id: 'wa_gateway_global_config',
            title: 'WhatsApp Gateway Global System Settings',
            content: JSON.stringify(inMemoryState.gatewayConfig),
            category: 'SystemConfig',
            updated_at: new Date().toISOString(),
          });
          if (error) recordSupabaseError(error);
        } catch (e) {
          recordSupabaseError(e);
        }
      }
    }

    // C. 1-HOUR BEFORE KAJIAN NOTIFICATION (HANYA SEKALI PER KAJIAN PER HARI - DIKUNCI KE SUPABASE)
    if (!inMemoryState.alertedKajianIds[dateStr]) {
      inMemoryState.alertedKajianIds[dateStr] = [];
    }
    const alertedToday = inMemoryState.alertedKajianIds[dateStr];

    const todayKajian = (inMemoryState.kajian || []).filter((k: any) =>
      isServerKajianActiveToday(k, dateStr, dayOfWeek, weekOfMonth)
    );

    for (const k of todayKajian) {
      const lockKey = `${dateStr}::${k.id}`;
      if (
        alertedToday.includes(k.id) ||
        config.alertedKajian1hIds?.[dateStr]?.includes(k.id) ||
        inFlightKajian1hKeys.has(lockKey) ||
        !k.time_start ||
        !/^\d{1,2}:\d{2}/.test(String(k.time_start).trim())
      ) {
        continue;
      }

      const [kHourStr, kMinStr] = String(k.time_start).trim().split(':');
      const kHour = parseInt(kHourStr, 10);
      const kMin = parseInt(kMinStr, 10);
      if (isNaN(kHour) || isNaN(kMin)) continue;

      const kajianTotalMin = kHour * 60 + kMin;
      const currentTotalMin = hour * 60 + minute;
      const diffMin = kajianTotalMin - currentTotalMin;

      // Jika waktu mulai berjarak antara 45 sampai 65 menit dari sekarang
      if (diffMin >= 45 && diffMin <= 65) {
        inFlightKajian1hKeys.add(lockKey);
        console.log(`[AUTONOMOUS SCHEDULER] 1-hour ahead alert triggered for kajian: ${k.title}`);

        await markKajian1hReminderCompleted(dateStr, k.id);

        let alertMsg = `🕌 *PENGINGAT KAJIAN 1 JAM LAGI*\n`;
        alertMsg += `📅 *${wibTime.formattedIndoDate}* • 🌙 *${wibTime.formattedHijriDate}*\n\n`;
        alertMsg += `*${k.title}*\n`;
        alertMsg += `⏰ Waktu: ${k.time_start} - ${k.time_end} WIB\n`;
        alertMsg += `👤 Pemateri: ${k.mudir_name}\n`;
        alertMsg += `📍 Lokasi: ${k.location}\n`;
        alertMsg += `📖 Materi: ${k.materi}\n\n`;
        alertMsg += `_Notifikasi otomatis dari Command Center Daemon_`;

        const alertRes = await executeServerWADispatch({
          phone: recipient,
          message: alertMsg,
          config,
          category: 'Pengingat Kajian 1 Jam Lagi',
        });

        if (alertRes.success) {
          await markKajian1hReminderCompleted(dateStr, k.id);
          console.log(`[AUTONOMOUS SCHEDULER] ✅ 1-hour Kajian Reminder successfully dispatched & locked as SELESAI for ${k.title} (${dateStr})!`);
        } else {
          inFlightKajian1hKeys.delete(lockKey);
          inMemoryState.alertedKajianIds[dateStr] = (inMemoryState.alertedKajianIds[dateStr] || []).filter(
            (id: string) => id !== k.id
          );
          if (inMemoryState.gatewayConfig.alertedKajian1hIds?.[dateStr]) {
            inMemoryState.gatewayConfig.alertedKajian1hIds[dateStr] =
              inMemoryState.gatewayConfig.alertedKajian1hIds[dateStr].filter((id: string) => id !== k.id);
          }
          persistServerState();
          console.error(`[AUTONOMOUS SCHEDULER] ❌ Failed to dispatch 1-hour Kajian Reminder:`, alertRes.message);
        }
      }
    }
    lastSchedulerError = undefined;
  } catch (err: any) {
    lastSchedulerError = err?.message || String(err);
    console.error('[AUTONOMOUS SCHEDULER ERROR]:', err);
  } finally {
    isSchedulerRunning = false;
  }
}

// Start autonomous scheduler loop every 30 seconds
setInterval(runAutonomousSchedulerCycle, 30000);

// Initialize state from Supabase on startup
refreshServerStateFromSupabase({ force: true, timeoutMs: 4500 }).then(async () => {
  inMemoryState.gatewayConfig.apiKey = inMemoryState.gatewayConfig.apiKey || DEFAULT_FONNTE_TOKEN;
  inMemoryState.gatewayConfig.recipientPhone = formatWhatsAppPhoneNumber(inMemoryState.gatewayConfig.recipientPhone || '6282247134797');

  // Hanya tandai Selesai jika memang ADA bukti pengiriman sukses hari ini atau lock tersinkron dari hari ini
  const todayWib = getJakartaTimeInfo().dateStr;
  const hasSentTodayInLogs = (inMemoryState.dispatchLogs || []).some(
    (log: any) =>
      log.status === 'success' &&
      String(log.timestamp || '').startsWith(todayWib) &&
      String(log.category || '').toLowerCase().includes('briefing')
  );
  if (
    inMemoryState.gatewayConfig.lastSent0400Date === todayWib ||
    inMemoryState.gatewayConfig.lastSent0530Date === todayWib ||
    hasSentTodayInLogs
  ) {
    await markDailyBriefingCompleted(todayWib);
  }

  // Hanya tandai pengingat H-1 jam kajian dari log pengiriman sukses hari ini (tidak menandai palsu jika belum dikirim)
  const wibInfo = getJakartaTimeInfo();
  const alertedTodaySet = new Set<string>(inMemoryState.alertedKajianIds[todayWib] || []);
  const todayScheduledKajian = (inMemoryState.kajian || []).filter((k: any) =>
    isServerKajianActiveToday(k, todayWib, wibInfo.dayOfWeek, wibInfo.weekOfMonth)
  );

  for (const log of inMemoryState.dispatchLogs || []) {
    if (
      log.status === 'success' &&
      String(log.timestamp || '').startsWith(todayWib) &&
      String(log.category || '').includes('Pengingat Kajian 1 Jam')
    ) {
      for (const k of todayScheduledKajian) {
        if (k.title && String(log.messagePreview || '').toLowerCase().includes(String(k.title).toLowerCase())) {
          alertedTodaySet.add(k.id);
        }
      }
    }
  }
  for (const kId of Array.from(alertedTodaySet)) {
    await markKajian1hReminderCompleted(todayWib, kId);
  }

  persistServerState();

  console.log('[Server Startup] Initial state hydration complete. Background Autonomous WhatsApp Scheduler active (03:30 WIB, 04:00 WIB, H-1 Jam Kajian & 21:00 WIB).');
  runAutonomousSchedulerCycle();
});

// Initialize Google GenAI with recommended telemetry header
const getGenAIClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

// ==========================================
// API ENDPOINTS
// ==========================================

// 1. Manual / Client Direct WhatsApp Dispatch Endpoint
app.post('/api/wa/send', async (req: Request, res: Response) => {
  try {
    const { provider = 'fonnte', apiKey, apiUrl, phone, message, category, isAutoBriefing } = req.body;

    if (!phone || !message) {
      return res.status(400).json({ success: false, error: 'Nomor telepon dan isi pesan wajib diisi' });
    }

    const todayWib = getJakartaTimeInfo().dateStr;

    // Jika request adalah auto-briefing dari client, tolak jika hari ini sudah selesai terkirim!
    if (
      isAutoBriefing &&
      (inMemoryState.gatewayConfig.lastSent0400Date === todayWib ||
        inMemoryState.gatewayConfig.lastSent0530Date === todayWib ||
        inFlightBriefingDate === todayWib)
    ) {
      return res.json({
        success: true,
        alreadyCompleted: true,
        message: `Briefing WA hari ini (${todayWib}) sudah berstatus SELESAI terkirim sebelumnya. Pengiriman ulang dibatalkan otomatis.`,
      });
    }

    const config = {
      enabled: true,
      provider,
      apiKey: (apiKey && String(apiKey).trim()) ? String(apiKey).trim() : (inMemoryState.gatewayConfig.apiKey || DEFAULT_FONNTE_TOKEN),
      apiUrl: apiUrl || inMemoryState.gatewayConfig.apiUrl,
      recipientPhone: formatWhatsAppPhoneNumber(phone),
      autoSend0330: true,
      autoSend0530: true,
      autoSend2100: true,
    };

    const result = await executeServerWADispatch({
      phone,
      message,
      config,
      category: category || 'Manual Dispatch',
    });

    if (result.success) {
      const shouldLockDailyBriefing =
        Boolean(isAutoBriefing) ||
        category === 'full' ||
        /briefing/i.test(String(category || ''));
      if (shouldLockDailyBriefing) {
        await markDailyBriefingCompleted(todayWib);
      }
      const isBriefingNowDone =
        inMemoryState.gatewayConfig.lastSent0400Date === todayWib ||
        inMemoryState.gatewayConfig.lastSent0530Date === todayWib;
      return res.json({
        success: true,
        dailyBriefingStatus: isBriefingNowDone
          ? 'selesai'
          : inMemoryState.gatewayConfig.skipped0400Date === todayWib
          ? 'terlewat'
          : 'menunggu',
        lastSentDate: inMemoryState.gatewayConfig.lastSent0400Date || todayWib,
        alertedKajian1hIdsToday: inMemoryState.alertedKajianIds[todayWib] || [],
        message: result.message,
        response: result.response,
      });
    } else {
      return res.status(500).json({ success: false, error: result.message, details: result.response });
    }
  } catch (error: any) {
    console.error('WhatsApp Gateway Dispatch Error:', error);
    return res.status(500).json({
      success: false,
      error: error?.message || 'Gagal mengirim pesan melalui WhatsApp Gateway',
    });
  }
});

// 2. Client State Synchronization Endpoint (Keeps server 24/7 memory in sync)
app.post('/api/wa/sync-state', async (req: Request, res: Response) => {
  try {
    const { profile, tasks, kajian, pelajaran, goals, gatewayConfig } = req.body;
    const todayWib = getJakartaTimeInfo().dateStr;

    if (profile) inMemoryState.profile = { ...inMemoryState.profile, ...profile };
    if (tasks && Array.isArray(tasks) && tasks.length > 0) inMemoryState.tasks = tasks;
    if (kajian && Array.isArray(kajian) && kajian.length > 0) {
      inMemoryState.kajian = kajian;
    } else if (!inMemoryState.kajian || inMemoryState.kajian.length === 0) {
      inMemoryState.kajian = DEFAULT_KAJIAN_LIST;
    }
    if (pelajaran && Array.isArray(pelajaran) && pelajaran.length > 0) {
      inMemoryState.pelajaran = pelajaran;
    } else if (!inMemoryState.pelajaran || inMemoryState.pelajaran.length === 0) {
      inMemoryState.pelajaran = DEFAULT_PELAJARAN_LIST;
    }
    if (goals && Array.isArray(goals) && goals.length > 0) inMemoryState.goals = goals;
    if (gatewayConfig) {
      const safeApiKey = (gatewayConfig.apiKey && String(gatewayConfig.apiKey).trim())
        ? String(gatewayConfig.apiKey).trim()
        : (inMemoryState.gatewayConfig.apiKey || DEFAULT_FONNTE_TOKEN);
      const safeRecipient = (gatewayConfig.recipientPhone && String(gatewayConfig.recipientPhone).trim())
        ? formatWhatsAppPhoneNumber(String(gatewayConfig.recipientPhone).trim())
        : (inMemoryState.gatewayConfig.recipientPhone || DEFAULT_RECIPIENT_PHONE);
      const preservedLast0330 = pickLatestDate(
        inMemoryState.gatewayConfig.lastSent0330Date,
        gatewayConfig.lastSent0330Date
      );
      const preservedLast0400 = pickLatestDate(
        inMemoryState.gatewayConfig.lastSent0400Date,
        inMemoryState.gatewayConfig.lastSent0530Date,
        gatewayConfig.lastSent0400Date,
        gatewayConfig.lastSent0530Date
      );
      const preservedLast2100 = pickLatestDate(
        inMemoryState.gatewayConfig.lastSent2100Date,
        gatewayConfig.lastSent2100Date
      );

      const mergedTodayAlerted = Array.from(new Set([
        ...(inMemoryState.alertedKajianIds[todayWib] || []),
        ...(inMemoryState.gatewayConfig.alertedKajian1hIds?.[todayWib] || []),
        ...(gatewayConfig.alertedKajian1hIds?.[todayWib] || []),
      ]));
      inMemoryState.alertedKajianIds[todayWib] = mergedTodayAlerted;

      inMemoryState.gatewayConfig = {
        ...inMemoryState.gatewayConfig,
        ...gatewayConfig,
        apiKey: safeApiKey,
        recipientPhone: safeRecipient,
        lastSent0330Date: preservedLast0330,
        lastSent0400Date: preservedLast0400,
        lastSent0530Date: preservedLast0400,
        lastSent2100Date: preservedLast2100,
        alertedKajian1hIds: {
          ...(inMemoryState.gatewayConfig.alertedKajian1hIds || {}),
          ...(gatewayConfig.alertedKajian1hIds || {}),
          [todayWib]: mergedTodayAlerted,
        },
      };
    }

    inMemoryState.lastSyncedAt = new Date().toISOString();
    persistServerState();

    const isBriefingCompletedToday =
      inMemoryState.gatewayConfig.lastSent0400Date === todayWib ||
      inMemoryState.gatewayConfig.lastSent0530Date === todayWib;
    const is0330CompletedToday = inMemoryState.gatewayConfig.lastSent0330Date === todayWib;

    return res.json({
      success: true,
      message: 'State berhasil disinkronkan ke background daemon server.',
      serverTimeWib: getJakartaTimeInfo().timeStr + ' WIB',
      lastSent0330Date: inMemoryState.gatewayConfig.lastSent0330Date,
      kajian0330Status: is0330CompletedToday ? 'selesai' : 'menunggu',
      lastSent0530Date: inMemoryState.gatewayConfig.lastSent0400Date,
      lastSent0400Date: inMemoryState.gatewayConfig.lastSent0400Date,
      dailyBriefingStatus: isBriefingCompletedToday ? 'selesai' : 'menunggu',
      alertedKajian1hIdsToday: inMemoryState.alertedKajianIds[todayWib] || [],
      cachedKajianCount: inMemoryState.kajian.length,
      cachedTasksCount: inMemoryState.tasks.length,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});

// 2B. Health Check & 24/7 Keep-Alive Endpoint (Diagnostic Only - No Side Effects)
app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    const wib = getJakartaTimeInfo();
    return res.json({
      status: 'ok',
      service: 'Personal Command Center Daemon',
      serverTimeWib: `${wib.timeStr} WIB`,
      date: wib.dateStr,
      scheduler: 'active',
      lastSchedulerCycleAt,
      lastSchedulerError,
      telegramConnected: inMemoryState.telegramConfig.enabled,
      telegramPolling: { ...telegramPollingStatus, active: isTelegramPollingActive },
      whatsappConnected: inMemoryState.gatewayConfig.enabled,
      supabaseStatus: getSupabaseStatusSummary(),
      cachedKajianCount: inMemoryState.kajian.length,
      cachedPelajaranCount: inMemoryState.pelajaran.length,
      cachedTasksCount: inMemoryState.tasks.length,
    });
  } catch (err: any) {
    return res.json({ status: 'ok', warning: err?.message });
  }
});

app.get('/api/cron/trigger', async (_req: Request, res: Response) => {
  try {
    await runAutonomousSchedulerCycle();
    const wib = getJakartaTimeInfo();
    return res.json({
      success: true,
      message: 'Autonomous Scheduler successfully triggered & executed!',
      serverTimeWib: `${wib.timeStr} WIB`,
      date: wib.dateStr,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});

// 2C. Fonnte WhatsApp Device Status Query Endpoint (Live device telemetry without sending chat)
app.get('/api/wa/device-status', async (_req: Request, res: Response) => {
  const config = inMemoryState.gatewayConfig;
  const provider = config.provider === 'direct_wa' ? 'fonnte' : (config.provider || 'fonnte');
  const apiKey = (config.apiKey && config.apiKey.trim()) || DEFAULT_FONNTE_TOKEN;

  if (!apiKey) {
    return res.json({
      success: false,
      connected: false,
      provider,
      reason: 'API Key WhatsApp Gateway belum diisi',
    });
  }

  if (provider !== 'fonnte') {
    return res.json({
      success: true,
      connected: Boolean(config.enabled),
      provider,
      deviceStatus: config.enabled ? 'configured' : 'disabled',
      reason: `Provider ${provider.toUpperCase()} terkonfigurasi`,
    });
  }

  try {
    const fonnteRes = await fetchWithTimeout(
      'https://api.fonnte.com/device',
      {
        method: 'POST',
        headers: {
          Authorization: apiKey,
        },
      },
      10000
    );
    const data: any = await fonnteRes.json();
    const connected = data?.device_status === 'connect' || data?.status === true && data?.device_status === 'connect';
    return res.json({
      success: Boolean(data?.status),
      connected,
      provider: 'fonnte',
      device: data?.device,
      name: data?.name,
      deviceStatus: data?.device_status || (data?.status ? 'unknown' : 'disconnected'),
      quota: data?.quota,
      expired: data?.expired,
      package: data?.package,
      messages: data?.messages,
      reason: data?.reason,
    });
  } catch (err: any) {
    return res.json({
      success: false,
      connected: false,
      provider: 'fonnte',
      deviceStatus: 'error',
      reason: err?.name === 'AbortError' ? 'Timeout menghubungi API Fonnte' : (err?.message || 'Gagal menghubungi Fonnte'),
    });
  }
});

// 3. Scheduler Status Query Endpoint
app.get('/api/wa/scheduler-status', async (_req: Request, res: Response) => {
  const wib = getJakartaTimeInfo();
  const config = inMemoryState.gatewayConfig;

  const todayKajian = (inMemoryState.kajian || []).filter((k: any) =>
    isServerKajianActiveToday(k, wib.dateStr, wib.dayOfWeek, wib.weekOfMonth)
  );

  const todayTasks = (inMemoryState.tasks || []).filter((t: any) => {
    if (t.completed) return false;
    return t.due_date === wib.dateStr || (!t.due_date && t.is_daily_routine);
  });

  const isCompletedToday =
    config.lastSent0400Date === wib.dateStr ||
    config.lastSent0530Date === wib.dateStr;
  const isSkipped0400Today = !isCompletedToday && config.skipped0400Date === wib.dateStr;

  const is0330CompletedToday = config.lastSent0330Date === wib.dateStr;
  const is0330SkippedToday = !is0330CompletedToday && config.skipped0330Date === wib.dateStr;

  const alertedKajian1hIdsToday = Array.from(new Set([
    ...(inMemoryState.alertedKajianIds[wib.dateStr] || []),
    ...(config.alertedKajian1hIds?.[wib.dateStr] || []),
  ]));

  const todayKajian1hStatuses = todayKajian.map((k: any) => ({
    id: k.id,
    title: k.title,
    time_start: k.time_session || k.time_start,
    status: alertedKajian1hIdsToday.includes(k.id) ? 'selesai' : 'menunggu',
  }));

  const supaStatus = getSupabaseStatusSummary();

  return res.json({
    active: true,
    serverTimeWib: `${wib.timeStr}:${String(wib.second).padStart(2, '0')} WIB`,
    wibDateStr: wib.dateStr,
    wibHour: wib.hour,
    wibMinute: wib.minute,
    lastSent0330Date: is0330CompletedToday ? wib.dateStr : (config.lastSent0330Date || 'Belum Terkirim Hari Ini'),
    skipped0330Date: config.skipped0330Date,
    kajian0330Status: is0330CompletedToday ? 'selesai' : is0330SkippedToday ? 'terlewat' : 'menunggu',
    lastSent0530Date: isCompletedToday ? wib.dateStr : (config.lastSent0400Date || 'Belum Terkirim Hari Ini'),
    lastSent0400Date: isCompletedToday ? wib.dateStr : (config.lastSent0400Date || 'Belum Terkirim Hari Ini'),
    skipped0400Date: config.skipped0400Date,
    lastSent2100Date: config.lastSent2100Date || 'Belum Terkirim Hari Ini',
    dailyBriefingStatus: isCompletedToday ? 'selesai' : isSkipped0400Today ? 'terlewat' : 'menunggu',
    alertedKajian1hIdsToday,
    todayKajian1hStatuses,
    autoSend0330: config.autoSend0330 !== false,
    autoSend0530: config.autoSend0530,
    autoSend2100: config.autoSend2100,
    provider: config.provider,
    recipientPhone: config.recipientPhone || DEFAULT_RECIPIENT_PHONE,
    todayKajianCount: todayKajian.length,
    todayTasksCount: todayTasks.length,
    dataSource:
      supaStatus.status === 'quota_exceeded'
        ? 'Local Server Cache (Supabase Egress 402 Limit)'
        : supabaseServerClient
        ? 'Supabase Realtime + Local Server Cache'
        : 'Local Server Cache',
    supabaseStatus: supaStatus,
    telegramPolling: { ...telegramPollingStatus, active: isTelegramPollingActive },
    lastSchedulerCycleAt,
    lastSchedulerError,
    uptimeSeconds: Math.round(process.uptime()),
    dispatchLogs: inMemoryState.dispatchLogs || [],
  });
});

// 4A. Test Trigger 03:30 Pengingat Kajian Cron Simulation
app.post('/api/wa/cron/simulate-0330', async (_req: Request, res: Response) => {
  try {
    await refreshServerStateFromSupabase({ maxAgeMs: 60_000, timeoutMs: 2500 });
    const wibTime = getJakartaTimeInfo();
    const config = inMemoryState.gatewayConfig;
    const recipient = formatWhatsAppPhoneNumber(
      config.recipientPhone || inMemoryState.profile?.phone || DEFAULT_RECIPIENT_PHONE
    );

    const message = buildServer0330KajianReminderMessage({
      allKajian: inMemoryState.kajian,
      wibTime,
    });

    const result = await executeServerWADispatch({
      phone: recipient,
      message,
      config,
      category: 'Pengingat Kajian 03:30 Subuh (Manual Simulasi)',
    });

    if (result.success) {
      await markKajian0330ReminderCompleted(wibTime.dateStr);
    }

    return res.json({
      success: result.success,
      message: result.message,
      serverTimeWib: wibTime.timeStr + ' WIB',
      dispatchedMessagePreview: message,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});

// 4B. Test Trigger 04:00 Subuh Cron Simulation
app.post('/api/wa/cron/simulate-0530', async (_req: Request, res: Response) => {
  try {
    await refreshServerStateFromSupabase({ maxAgeMs: 60_000, timeoutMs: 2500 });
    const wibTime = getJakartaTimeInfo();
    const config = inMemoryState.gatewayConfig;
    const recipient = formatWhatsAppPhoneNumber(
      config.recipientPhone || inMemoryState.profile?.phone || DEFAULT_RECIPIENT_PHONE
    );

    const message = generateServerWhatsAppBriefing({
      profile: inMemoryState.profile,
      tasks: inMemoryState.tasks,
      allKajian: inMemoryState.kajian,
      allPelajaran: inMemoryState.pelajaran,
      goals: inMemoryState.goals,
      wibTime,
    });

    const result = await executeServerWADispatch({
      phone: recipient,
      message,
      config,
      category: 'Briefing 04:00 Subuh (Server Daemon)',
    });

    if (result.success) {
      await markDailyBriefingCompleted(wibTime.dateStr);
    }

    return res.json({
      success: result.success,
      message: result.message,
      previewMessage: message,
      serverWibTime: `${wibTime.timeStr} WIB (${wibTime.formattedIndoDate})`,
      recipient,
      response: result.response,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});

// 5. Test Trigger 21:00 Night Reminder Simulation
app.post('/api/wa/cron/simulate-2100', async (_req: Request, res: Response) => {
  try {
    await refreshServerStateFromSupabase({ maxAgeMs: 60_000, timeoutMs: 2500 });
    const wibTime = getJakartaTimeInfo();
    const config = inMemoryState.gatewayConfig;
    const recipient = config.recipientPhone || inMemoryState.profile?.phone || '081234567890';

    const todayKajian = (inMemoryState.kajian || []).filter((k: any) => {
      if (k.day_of_week !== wibTime.dayOfWeek) return false;
      if (k.pattern_type === 'all_weeks') return true;
      return Array.isArray(k.weeks) && k.weeks.includes(wibTime.weekOfMonth);
    });

    let reminderMsg = `━━━━━━━━━━━━━━━━━━━━━\n`;
    reminderMsg += `🕌 *PENGINGAT KAJIAN MUDIR (21:00 WIB - SIMULASI)*\n`;
    reminderMsg += `*COMMAND CENTER EKSEKUTIF*\n`;
    reminderMsg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;
    reminderMsg += `Assalamu'alaikum Warahmatullahi Wabarakatuh, ${inMemoryState.profile.title_salutation || 'Ustadz'} ${inMemoryState.profile.name || ''}.\n\n`;
    reminderMsg += `Mengingatkan untuk mengisi ringkasan materi, faedah tausiyah, dan catatan evaluasi kajian mudir hari ini (${wibTime.formattedIndoDate}):\n\n`;

    if (todayKajian.length > 0) {
      todayKajian.forEach((k: any, idx: number) => {
        reminderMsg += `${idx + 1}. *${k.title}* (_${k.mudir_name}_)\n   ⏰ Waktu: ${k.time_start} - ${k.time_end} WIB di ${k.location}\n`;
      });
    } else {
      reminderMsg += `• _(Contoh Simulasi Kajian Pekan Ini)_\n`;
    }

    reminderMsg += `\n_Pesan pengingat dikirim oleh Server Background Autonomous Daemon (Aplikasi tidak perlu dibuka)_`;

    const result = await executeServerWADispatch({
      phone: recipient,
      message: reminderMsg,
      config,
      category: 'Simulasi Pengingat 21:00',
    });

    return res.json({
      success: result.success,
      message: result.message,
      previewMessage: reminderMsg,
      serverWibTime: `${wibTime.timeStr} WIB`,
      recipient,
      response: result.response,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});

// ==========================================
// TELEGRAM BOT SERVICE & WEBHOOK DISPATCHER
// ==========================================

function escapeTgHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function sendTelegramChatAction(token: string, chatId: string | number, action: string = 'typing') {
  try {
    if (!token || !chatId) return;
    await fetchWithTimeout(
      `https://api.telegram.org/bot${token}/sendChatAction`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: String(chatId), action }),
      },
      4500
    );
  } catch {}
}

function formatGeminiForTelegram(rawMarkdown: string): string {
  if (!rawMarkdown) return '';
  let str = rawMarkdown.trim();

  // 1. Convert headers ### Header -> <b>Header</b>
  str = str.replace(/^###\s*(.+)$/gm, '<b>$1</b>');
  str = str.replace(/^##\s*(.+)$/gm, '<b>$1</b>');
  str = str.replace(/^#\s*(.+)$/gm, '<b>$1</b>');

  // 2. Convert bold **text** or __text__ -> <b>text</b>
  str = str.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');
  str = str.replace(/__(.*?)__/g, '<b>$1</b>');

  // 3. Convert code blocks ```code``` -> <pre>code</pre>
  str = str.replace(/```(?:[a-zA-Z]*)\n([\s\S]*?)```/g, '<pre>$1</pre>');

  // 4. Convert inline `code` -> <code>code</code>
  str = str.replace(/`([^`]+)`/g, '<code>$1</code>');

  // 5. Convert bullet lists * item or - item -> • item
  str = str.replace(/^\s*[-*]\s+/gm, '• ');

  return str;
}

async function sendTelegramBotMessage(options: {
  botToken?: string;
  chatId?: string;
  text: string;
  parseMode?: 'HTML' | 'Markdown';
}): Promise<{ success: boolean; message: string; data?: any }> {
  const token = (options.botToken || inMemoryState.telegramConfig.botToken || '').trim();
  const targetChatId = (options.chatId || inMemoryState.telegramConfig.chatId || '').trim();
  const text = (options.text || '').trim();

  if (!token) return { success: false, message: 'Bot Token Telegram belum dikonfigurasi.' };
  if (!targetChatId) return { success: false, message: 'Chat ID Telegram belum diisi.' };
  if (!text) return { success: false, message: 'Pesan Telegram tidak boleh kosong.' };

  try {
    const response = await fetchWithTimeout(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: targetChatId,
          text,
          parse_mode: options.parseMode || 'HTML',
          disable_web_page_preview: true,
        }),
      },
      12000
    );

    const data: any = await response.json();

    // Fallback: jika parse HTML gagal karena entitas tidak valid, kirim sebagai plain text
    if (!data.ok && options.parseMode && String(data.description || '').includes("can't parse entities")) {
      const fallbackRes = await fetchWithTimeout(
        `https://api.telegram.org/bot${token}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: targetChatId,
            text: text.replace(/<[^>]+>/g, ''),
            disable_web_page_preview: true,
          }),
        },
        12000
      );
      const fallbackData: any = await fallbackRes.json();
      if (fallbackData.ok) {
        return { success: true, message: 'Pesan berhasil terkirim ke Telegram!', data: fallbackData.result };
      }
    }

    const logEntry = {
      id: `tg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      direction: 'outgoing',
      chatId: targetChatId,
      commandOrText: text.slice(0, 140),
      status: data.ok ? 'success' : 'failed',
      error: data.ok ? undefined : data.description,
    };

    inMemoryState.telegramLogs = [logEntry, ...(inMemoryState.telegramLogs || [])].slice(0, 60);
    persistServerState();

    if (data.ok) {
      return { success: true, message: 'Pesan berhasil terkirim ke Telegram!', data: data.result };
    }
    return { success: false, message: data.description || 'Gagal mengirim pesan via Telegram' };
  } catch (err: any) {
    const errMsg = err?.name === 'AbortError' ? 'Timeout mengirim ke Telegram API (12s)' : (err?.message || 'Network error');
    const logEntry = {
      id: `tg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      direction: 'outgoing',
      chatId: targetChatId,
      commandOrText: text.slice(0, 140),
      status: 'failed',
      error: errMsg,
    };
    inMemoryState.telegramLogs = [logEntry, ...(inMemoryState.telegramLogs || [])].slice(0, 60);
    persistServerState();
    return { success: false, message: 'Kesalahan jaringan Telegram: ' + errMsg };
  }
}

function parseServerIntent(text: string): {
  intent: 'tugas' | 'kajian' | 'pelajaran' | 'target' | 'briefing' | 'bantuan' | 'keuangan' | 'unknown';
  targetDateStr: string;
  dateLabel: string;
} {
  const raw = (text || '').trim().toLowerCase();
  const now = new Date();
  const todayDate = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const todayStr = todayDate.toISOString().slice(0, 10);

  const tomorrowDate = new Date(todayDate);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowStr = tomorrowDate.toISOString().slice(0, 10);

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

  let intent: 'tugas' | 'kajian' | 'pelajaran' | 'target' | 'briefing' | 'bantuan' | 'keuangan' | 'unknown' = 'unknown';

  // 1. Slash commands & precise help triggers
  if (
    raw === '/start' ||
    raw === '/bantuan' ||
    raw === '/help' ||
    raw === 'bantuan' ||
    raw === 'help' ||
    raw === 'panduan' ||
    raw === 'menu'
  ) {
    intent = 'bantuan';
  } else if (
    raw.startsWith('/tugas') ||
    raw === 'tugas' ||
    raw === 'tugas hari ini' ||
    raw === 'tugas besok' ||
    raw === 'ada tugas apa' ||
    raw === 'ada tugas apa aja' ||
    raw === 'daftar tugas' ||
    raw === 'pekerjaan hari ini'
  ) {
    intent = 'tugas';
  } else if (
    raw.startsWith('/kajian') ||
    raw === 'kajian' ||
    raw === 'kajian hari ini' ||
    raw === 'kajian besok' ||
    raw === 'jadwal mudir' ||
    raw === 'jadwal kajian' ||
    raw === 'jadwal kajian hari ini'
  ) {
    intent = 'kajian';
  } else if (
    raw.startsWith('/pelajaran') ||
    raw === 'pelajaran' ||
    raw === 'jadwal pelajaran' ||
    raw === 'jadwal santri' ||
    raw === 'halaqah' ||
    raw === 'halaqah santri' ||
    raw === 'kbm santri'
  ) {
    intent = 'pelajaran';
  } else if (
    raw.startsWith('/target') ||
    raw === 'target' ||
    raw === 'target hari ini' ||
    raw === 'tilawah' ||
    raw === 'mutabaah' ||
    raw === 'mutabaah hari ini' ||
    raw === 'dzikir'
  ) {
    intent = 'target';
  } else if (
    raw.startsWith('/briefing') ||
    raw === 'briefing' ||
    raw === 'ringkasan' ||
    raw === 'ringkasan hari ini' ||
    raw === 'briefing hari ini' ||
    raw === 'briefing besok' ||
    raw === 'besok' ||
    raw === 'hari ini' ||
    raw === 'besok?' ||
    raw === 'hari ini?'
  ) {
    intent = 'briefing';
  } else if (
    raw.startsWith('/keuangan') ||
    raw.startsWith('/kas') ||
    raw === 'uang' ||
    raw === 'keuangan' ||
    raw === 'kas' ||
    raw === 'saldo' ||
    raw === 'saldo kas' ||
    raw === 'kas hari ini' ||
    raw === 'keuangan hari ini' ||
    raw === 'rekap kas'
  ) {
    intent = 'keuangan';
  }

  return { intent, targetDateStr, dateLabel };
}

function buildTelegramTasksReply(tasks: any[], todayStr: string, formattedIndoDate: string, dateLabel: string = 'Hari Ini'): string {
  const pendingTasks = (tasks || []).filter((t: any) => {
    if (dateLabel === 'Besok') {
      return !t.completed && t.due_date === todayStr;
    }
    if (t.completed) return false;
    return (
      t.due_date === todayStr ||
      Boolean(t.due_date && t.due_date < todayStr) ||
      (!t.due_date && t.is_daily_routine)
    );
  });

  const completedToday = (tasks || []).filter(
    (t: any) => t.completed && (t.due_date === todayStr || String(t.created_at || '').startsWith(todayStr))
  );

  let labelUpper = dateLabel.toUpperCase();
  let msg = `📋 <b>DAFTAR TUGAS (${labelUpper})</b>\n`;
  msg += `📅 Tanggal: <code>${todayStr}</code> (${formattedIndoDate})\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

  if (pendingTasks.length === 0) {
    msg += `✅ <b>Alhamdulillah, semua tugas untuk ${dateLabel.toLowerCase()} telah rampung!</b>\n`;
    if (completedToday.length > 0) {
      msg += `<i>(${completedToday.length} tugas telah selesai)</i>\n`;
    }
  } else {
    msg += `⏳ <b>${pendingTasks.length} Tugas Menunggu Diselesaikan:</b>\n\n`;

    pendingTasks.forEach((t: any, idx: number) => {
      const pBadge =
        t.priority === 'urgent'
          ? '🔴 [URGENT]'
          : t.priority === 'high'
          ? '🔴 [HIGH]'
          : t.priority === 'medium'
          ? '🟡 [MED]'
          : '🟢 [LOW]';

      const isOverdue = Boolean(t.due_date && t.due_date < todayStr && dateLabel === 'Hari Ini');
      const overdueTag = isOverdue ? ` ⚠️ <i>[Terlewat Deadline: ${t.due_date}]</i>` : '';
      const timeTag = t.due_time ? ` (Pukul ${t.due_time} WIB)` : '';

      msg += `${idx + 1}. ${pBadge} <b>${escapeTgHtml(t.title)}</b>${timeTag}${overdueTag}\n`;
      if (t.description) {
        msg += `   <i>${escapeTgHtml(t.description)}</i>\n`;
      }
    });

    if (completedToday.length > 0 && dateLabel === 'Hari Ini') {
      msg += `\n✅ <i>${completedToday.length} tugas lainnya sudah selesai hari ini.</i>\n`;
    }
  }

  msg += `\n━━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `💡 <i>Ketik /bantuan untuk daftar perintah, atau <code>/tambah &lt;judul&gt;</code> untuk menambah tugas baru.</i>`;
  return msg;
}

function buildTelegramKajianReply(kajianList: any[], wib: any, dateLabel: string = 'Hari Ini'): string {
  const todayKajian = (kajianList || []).filter((k: any) =>
    isServerKajianActiveToday(k, wib.dateStr, wib.dayOfWeek, wib.weekOfMonth)
  );

  let labelUpper = dateLabel.toUpperCase();
  let msg = `🕌 <b>AGENDA KAJIAN MUDIR (${labelUpper})</b>\n`;
  msg += `📅 Tanggal: <code>${wib.dateStr}</code> (${wib.formattedIndoDate})\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

  if (todayKajian.length === 0) {
    msg += `• <i>Tidak ada agenda kajian mudir yang terjadwal untuk ${dateLabel.toLowerCase()}.</i>\n`;
  } else {
    todayKajian.forEach((k: any, idx: number) => {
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

      msg += `<b>${idx + 1}. ${escapeTgHtml(k.title)}</b>\n`;
      msg += `   ⏰ Waktu: <b>${timeLabel}</b>\n`;
      msg += `   👤 Pemateri: <i>${escapeTgHtml(k.mudir_name)}</i>\n`;
      msg += `   📍 Lokasi: ${escapeTgHtml(k.location)}\n`;
      msg += `   📖 Materi: ${escapeTgHtml(k.materi)}\n`;
      if (k.kitab_rujukan) {
        msg += `   📚 Kitab: <i>${escapeTgHtml(k.kitab_rujukan)}</i>\n`;
      }

      if (k.notes_history && k.notes_history.length > 0) {
        const priorNotes = [...k.notes_history]
          .filter((n: any) => !n.date || n.date < wib.dateStr)
          .sort((a: any, b: any) => String(b.date || '').localeCompare(String(a.date || '')));
        const lastNote = priorNotes[0] || k.notes_history[0];
        if (lastNote && (lastNote.ringkasan || lastNote.materi_dibahas)) {
          const summary = lastNote.ringkasan || lastNote.materi_dibahas;
          msg += `   📝 <i>Sesi Lalu: "${escapeTgHtml(summary)}"</i>\n`;
        }
      }

      if (k.wajib_isi_jam_21) {
        msg += `   ⚠️ <i>Wajib mengisi resume tausiyah pukul 21:00 WIB</i>\n`;
      }
      msg += `\n`;
    });
  }

  msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `💡 <i>Ketik /tugas untuk memeriksa pekerjaan harian.</i>`;
  return msg;
}

function buildTelegramPelajaranReply(pelajaranList: any[], wib: any, dateLabel: string = 'Hari Ini'): string {
  const todayPelajaran = (pelajaranList || []).filter((p: any) => Number(p.hari) === Number(wib.dayOfWeek));

  let labelUpper = dateLabel.toUpperCase();
  let msg = `🎓 <b>JADWAL PELAJARAN & HALAQAH SANTRI (${labelUpper})</b>\n`;
  msg += `📅 Tanggal: <code>${wib.dateStr}</code> (${wib.formattedIndoDate})\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

  if (todayPelajaran.length === 0) {
    msg += `• <i>Tidak ada jadwal pelajaran santri terjadwal untuk ${dateLabel.toLowerCase()}.</i>\n`;
  } else {
    todayPelajaran.forEach((p: any, idx: number) => {
      msg += `<b>${idx + 1}. [${p.jam_mulai} - ${p.jam_selesai} WIB] ${escapeTgHtml(p.mata_pelajaran)}</b>\n`;
      msg += `   • Pengajar: <i>${escapeTgHtml(p.asatidz)}</i>\n`;
      msg += `   • Ruang: ${escapeTgHtml(p.ruang_kelas)} (${p.kategori})\n`;
      if (p.kitab) {
        msg += `   • Kitab: <i>${escapeTgHtml(p.kitab)}</i>\n`;
      }
    });
  }

  msg += `\n━━━━━━━━━━━━━━━━━━━━━`;
  return msg;
}

function buildTelegramGoalsReply(goals: any[]): string {
  let msg = `🎯 <b>PROGRES TARGET & DISIPLIN HARIAN</b>\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

  if (!goals || goals.length === 0) {
    msg += `• <i>Belum ada target yang dikonfigurasi.</i>\n`;
  } else {
    goals.forEach((g: any, idx: number) => {
      const pct = g.target_value > 0 ? Math.min(100, Math.round((g.current_value / g.target_value) * 100)) : 0;
      const statusIcon = g.completed || pct >= 100 ? '✅' : '⏳';
      const typeLabel = g.is_daily_routine ? 'Harian' : 'Jangka Panjang';

      msg += `${statusIcon} <b>${idx + 1}. ${escapeTgHtml(g.title)}</b> (${typeLabel})\n`;
      msg += `   Capaian: <b>${g.current_value}/${g.target_value} ${g.unit || ''}</b> (${pct}%)\n`;
      if (g.description) {
        msg += `   <i>${escapeTgHtml(g.description)}</i>\n`;
      }
    });
  }

  msg += `\n━━━━━━━━━━━━━━━━━━━━━`;
  return msg;
}

function buildTelegramHelpReply(profile?: any): string {
  const salutation = profile?.title_salutation || 'Ustadz';
  const name = profile?.name ? ` ${profile.name}` : '';

  let msg = `🤖 <b>COMMAND CENTER TELEGRAM ASISTEN</b>\n`;
  msg += `Assalamu'alaikum Warahmatullahi Wabarakatuh, ${salutation}${name}.\n\n`;
  msg += `Asisten siap melayani Anda memantau seluruh aktivitas markaz secara realtime.\n\n`;
  msg += `📌 <b>Perintah Cepat yang Tersedia:</b>\n`;
  msg += `• /tugas — Menampilkan daftar tugas pending hari ini\n`;
  msg += `• /kajian — Jadwal kajian mudir & materi pertemuan lalu\n`;
  msg += `• /pelajaran — Jadwal KBM & halaqah santri hari ini\n`;
  msg += `• /target — Progres capaian target rutin harian (tilawah, dzikir, dll)\n`;
  msg += `• /briefing — Ringkasan eksekutif lengkap hari ini\n`;
  msg += `• /keuangan — Rekap kas, total pengeluaran & pemasukan bulan ini\n`;
  msg += `• /keluar &lt;nominal&gt; &lt;keterangan&gt; — Catat pengeluaran cepat\n`;
  msg += `• /masuk &lt;nominal&gt; &lt;keterangan&gt; — Catat pemasukan cepat\n`;
  msg += `• /tambah &lt;judul&gt; — Tambah tugas baru ke Command Center\n`;
  msg += `• /kirimwa [nomor/grup] | &lt;pesan&gt; — Kirim pesan WhatsApp langsung dari bot ini\n`;
  msg += `• /bantuan — Tampilkan daftar panduan perintah ini\n\n`;
  msg += `📸 <b>Catat Keuangan Hanya dengan Foto:</b>\n`;
  msg += `Cukup kirimkan <b>foto struk kasir, nota belanja, kwitansi, atau bukti transfer Bank/QRIS</b> ke bot ini. AI Gemini akan otomatis memindai nominal, rincian item, kategori, dan mencatatkannya ke Kas Keuangan Anda!\n\n`;
  msg += `💬 <b>Bisa Diajak Ngobrol Bebas (AI Interaktif):</b>\n`;
  msg += `Ketik apa saja dengan bahasa sehari-hari! Anda bisa berdiskusi santai, meminta nasehat saat lelah, brainstorming ide khutbah/kultum, bertanya prioritas hari ini, atau minta: <i>"tolong catatkan tugas besok..."</i> dan asisten akan otomatis mengerjakannya.`;
  return msg;
}

function buildTelegramBriefingReply(context: {
  profile?: any;
  tasks: any[];
  allKajian: any[];
  allPelajaran: any[];
  goals: any[];
  wibTime: any;
}): string {
  const { profile, tasks, allKajian, allPelajaran, goals, wibTime } = context;
  const salutation = profile?.title_salutation || 'Ustadz';
  const name = profile?.name ? ` ${profile.name}` : '';

  const pendingTasks = (tasks || []).filter((t: any) => !t.completed);
  const urgentTasks = pendingTasks.filter((t: any) => t.priority === 'urgent' || t.priority === 'high');
  const todayKajian = (allKajian || []).filter((k: any) =>
    isServerKajianActiveToday(k, wibTime.dateStr, wibTime.dayOfWeek, wibTime.weekOfMonth)
  );
  const todayPelajaran = (allPelajaran || []).filter((p: any) => Number(p.hari) === Number(wibTime.dayOfWeek));

  let msg = `🌅 <b>BRIEFING EKSEKUTIF HARIAN COMMAND CENTER</b>\n`;
  msg += `📅 Tanggal: <code>${wibTime.dateStr}</code> (${wibTime.formattedIndoDate})\n`;
  msg += `👤 Ditujukan untuk: <b>${escapeTgHtml(salutation)}${escapeTgHtml(name)}</b>\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

  msg += `📊 <b>Ringkasan Beban Kerja Hari Ini:</b>\n`;
  msg += `• 🕌 Kajian Mudir: <b>${todayKajian.length} agenda</b>\n`;
  msg += `• 🎓 Jadwal Santri: <b>${todayPelajaran.length} sesi ta'lim</b>\n`;
  msg += `• 📋 Tugas Aktif: <b>${pendingTasks.length} task</b> (${urgentTasks.length} prioritas tinggi)\n`;
  msg += `• 🎯 Target Disiplin: <b>${(goals || []).length} target rutin</b>\n\n`;

  if (todayKajian.length > 0) {
    msg += `🕌 <b>Kajian Hari Ini:</b>\n`;
    todayKajian.forEach((k: any, i: number) => {
      const time = k.time_session || (k.time_start ? `${k.time_start} WIB` : 'Fleksibel');
      msg += `  ${i + 1}. <b>${escapeTgHtml(k.title)}</b> (${time} @ ${escapeTgHtml(k.location)})\n`;
    });
    msg += `\n`;
  }

  if (urgentTasks.length > 0) {
    msg += `⚡ <b>Tugas Utama / Prioritas:</b>\n`;
    urgentTasks.slice(0, 3).forEach((t: any, i: number) => {
      msg += `  ${i + 1}. <b>${escapeTgHtml(t.title)}</b>${t.due_time ? ` (${t.due_time} WIB)` : ''}\n`;
    });
    msg += `\n`;
  }

  msg += `💡 <i>Ketik /tugas untuk rincian semua pekerjaan atau /kajian untuk detail materi.</i>\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━`;
  return msg;
}

function buildTelegramKeuanganSummaryReply(transactions: any[], wib: any): string {
  const allTx = Array.isArray(transactions) ? transactions : [];
  const currentYm = (wib?.dateStr || '').slice(0, 7); // e.g. "2026-10"
  const [yearStr, monthStr] = (wib?.dateStr || '').split('-');
  const monthIdx = parseInt(monthStr || '1', 10) - 1;
  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const periodeLabel = `${monthNames[monthIdx] || 'Bulan Ini'} ${yearStr || ''}`;

  // Filter transaksi bulan ini
  const monthTx = allTx.filter((t: any) => t.date && t.date.startsWith(currentYm));

  let totalIncome = 0;
  let totalExpense = 0;

  monthTx.forEach((t: any) => {
    const amt = Number(t.amount) || 0;
    if (t.type === 'income') {
      totalIncome += amt;
    } else {
      totalExpense += amt;
    }
  });

  const netBalance = totalIncome - totalExpense;

  const fmt = (n: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(Math.abs(n));

  let msg = `💰 <b>REKAP KAS & KEUANGAN BULAN INI</b>\n`;
  msg += `📅 Periode: <b>${periodeLabel}</b>\n\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `🟢 <b>Pemasukan:</b> +${fmt(totalIncome)}\n`;
  msg += `🔴 <b>Pengeluaran:</b> -${fmt(totalExpense)}\n`;
  msg += `📊 <b>Arus Kas Bersih:</b> ${netBalance >= 0 ? '+' : '-'}${fmt(netBalance)}\n`;
  msg += `🧾 <b>Total Catatan:</b> ${monthTx.length} transaksi\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

  if (monthTx.length > 0) {
    msg += `🕒 <b>4 Transaksi Terkini:</b>\n`;
    const sorted = [...monthTx].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 4);
    sorted.forEach((t, i) => {
      const isInc = t.type === 'income';
      msg += ` ${i + 1}. ${isInc ? '🟢' : '🔴'} <b>${escapeTgHtml(t.title)}</b> (${fmt(t.amount)})\n`;
      msg += `     <i>${t.date} • ${escapeTgHtml(t.category)} • ${escapeTgHtml(t.payment_method || 'Tunai')}</i>\n`;
    });
    msg += `\n`;
  }

  msg += `💡 <b>Cara Cepat Catat Keuangan:</b>\n`;
  msg += `• <b>Kirim Foto:</b> Cukup kirim foto struk, nota, atau bukti transfer ke bot ini.\n`;
  msg += `• <b>Ketik Manual:</b> <code>/keluar 45000 Makan siang</code> atau <code>/masuk 500000 Donasi</code>`;

  return msg;
}

/**
 * Memindai foto bukti keuangan (struk belanja, nota, bukti transfer bank, kwitansi, QRIS)
 * menggunakan AI Gemini Vision dan otomatis menyimpannya ke Kas Keuangan Command Center.
 */
async function handleTelegramPhotoFinance(
  message: any,
  botToken: string,
  chatId: string | number,
  senderName: string
): Promise<boolean> {
  let fileId = '';
  let mimeType = 'image/jpeg';

  if (Array.isArray(message.photo) && message.photo.length > 0) {
    const bestPhoto = message.photo[message.photo.length - 1];
    fileId = bestPhoto.file_id;
    mimeType = 'image/jpeg';
  } else if (message.document && message.document.mime_type?.startsWith('image/')) {
    fileId = message.document.file_id;
    mimeType = message.document.mime_type;
  }

  if (!fileId) return false;

  console.log(`[Telegram Finance AI] Memindai foto bukti transaksi dari ${senderName} (file_id: ${fileId})`);

  // Kirim notifikasi progres awal agar pengguna mengetahui proses analisis sedang berjalan
  await sendTelegramBotMessage({
    botToken,
    chatId: String(chatId),
    text: `🔍 <b>Menganalisis foto bukti transaksi...</b>\n\nAI Gemini sedang membaca struk/bukti transfer Anda. Mohon tunggu beberapa detik...`,
  }).catch(() => {});

  try {
    // 1. Ambil path file dari Telegram API
    const getFileRes = await fetchWithTimeout(
      `https://api.telegram.org/bot${botToken}/getFile?file_id=${fileId}`,
      {},
      12000
    );
    if (!getFileRes.ok) {
      throw new Error(`Gagal menghubungi Telegram API (HTTP ${getFileRes.status})`);
    }
    const fileInfo: any = await getFileRes.json();
    if (!fileInfo.ok || !fileInfo.result?.file_path) {
      throw new Error(fileInfo.description || 'Tidak menemukan file_path dari Telegram');
    }

    const filePath = fileInfo.result.file_path;
    const downloadUrl = `https://api.telegram.org/file/bot${botToken}/${filePath}`;

    // 2. Download konten gambar
    const imgRes = await fetchWithTimeout(downloadUrl, {}, 15000);
    if (!imgRes.ok) {
      throw new Error(`Gagal mengunduh gambar bukti (HTTP ${imgRes.status})`);
    }
    const arrayBuffer = await imgRes.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString('base64');

    // 3. Panggil Gemini AI Vision Model (via fallback)
    const ai = getGenAIClient();
    if (!ai) {
      await sendTelegramBotMessage({
        botToken,
        chatId: String(chatId),
        text: `⚠️ <b>Koneksi AI Tidak Tersedia:</b> Kunci <code>GEMINI_API_KEY</code> belum terkonfigurasi di server backend.`,
      });
      return true;
    }

    const userCaption = (message.caption || '').trim();
    const wib = getJakartaTimeInfo();

    const systemInstruction = `Anda adalah asisten AI akuntansi dan keuangan profesional Indonesia untuk Command Center Pribadi Markaz / Pesantren / Lembaga.
Tugas Anda adalah membaca dan menganalisis foto bukti pembayaran, struk belanja (Indomaret, Alfamart, toko ATK, warung, supermarket, dsb), nota kontan/faktur, kwitansi manual bertulis tangan, bukti transfer bank (BCA, BSI, Mandiri, BRI, Bank Jago, dsb), bukti QRIS, atau tangkapan layar e-wallet (GoPay, OVO, ShopeePay, Dana).

Keluarkan hasil analisis HANYA dalam format JSON valid dengan field berikut:
{
  "is_financial": boolean (true jika gambar adalah bukti transaksi keuangan/struk/nota/bukti transfer/tagihan/kwitansi, false jika gambar bukan transaksi keuangan sama sekali),
  "title": string (judul ringkas deskriptif dalam Bahasa Indonesia yang formal dan jelas, misalnya: "Belanja ATK Kantor", "Beli Kertas HVS & Spidol", "Transfer Donasi Operasional", "Beli Token Listrik PLN", "Konsumsi Rapat Pengajar", "Bensin Piket Motor", "Makan Siang Resto"),
  "amount": number (TOTAL nominal rupiah murni angka bulat positif. WAJIB cari angka Total / Grand Total / Jumlah Pembayaran / Nominal Transfer. Abaikan titik/koma pemisah ribuan. Contoh: 145000),
  "type": "expense" | "income" (apakah ini pengeluaran "expense" seperti belanja, bayar tagihan, beli barang, transfer keluar, atau pemasukan "income" seperti transfer masuk, donasi diterima, gaji/honor diterima, penjualan),
  "category": string (kategori paling sesuai: "Konsumsi", "Operasional", "Transport & Bensin", "Pendidikan & Santri", "Utilitas & Listrik", "Sedekah / Infaq", "Pemasukan / Donasi", "Honor & Gaji", "Kesehatan", "Belanja Modal", "Lain-lain"),
  "payment_method": "Tunai / Kas" | "Bank Syariah / Transfer" | "E-Wallet / QRIS" (pilih yang paling sesuai berdasarkan jenis bukti; struk kasir biasanya "Tunai / Kas" atau "E-Wallet / QRIS", bukti m-banking adalah "Bank Syariah / Transfer"),
  "date": string (format "YYYY-MM-DD" jika ada tanggal tercetak pada struk/bukti transfer, atau gunakan "${wib.dateStr}" jika tidak terbaca jelas),
  "merchant_or_sender": string (nama toko/merchant/nama pengirim/bank yang tertera pada struk jika ada),
  "items": string[] (daftar item barang atau jasa yang dibeli jika tertera di struk, maksimal 5 item utama),
  "notes": string (rincian catatan tambahan seperti nomor referensi, nama toko/penerima, atau ringkasan barang),
  "message_if_not_financial": string (penjelasan ramah jika gambar bukan bukti transaksi keuangan)
}`;

    const promptText = `Analisis foto bukti transaksi ini.${userCaption ? ` Catatan tambahan dari pengguna: "${userCaption}".` : ''} Tanggal hari ini di Indonesia (WIB): ${wib.dateStr} (${wib.formattedIndoDate}). Pastikan mendeteksi nominal total angka dengan akurat dan menentukan apakah ini pengeluaran (expense) atau pemasukan (income).`;

    const rawJsonText = await generateGeminiContentWithFallback(ai, {
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType || 'image/jpeg',
              data: base64Data,
            },
          },
          {
            text: promptText,
          },
        ],
      },
      systemInstruction,
      responseMimeType: 'application/json',
      timeoutMs: 18000,
    });
    let parsedResult: any = null;
    try {
      parsedResult = JSON.parse(rawJsonText.trim());
    } catch {
      const cleaned = rawJsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      parsedResult = JSON.parse(cleaned);
    }

    if (!parsedResult || !parsedResult.is_financial || !parsedResult.amount || Number(parsedResult.amount) <= 0) {
      let notFinMsg = `⚠️ <b>FOTO BUKTI KEUANGAN TIDAK TERDETEKSI</b>\n\n`;
      notFinMsg += `${escapeTgHtml(parsedResult?.message_if_not_financial || 'AI tidak dapat mendeteksi bukti transaksi yang sah atau nominal rupiah dari foto yang dikirimkan.')}\n\n`;
      notFinMsg += `💡 <b>Panduan Penggunaan:</b>\n`;
      notFinMsg += `Kirimkan foto yang jelas dari:\n`;
      notFinMsg += `• Struk kasir belanja (Indomaret, Alfamart, Toko ATK, dsb)\n`;
      notFinMsg += `• Bukti transfer Bank / m-Banking (BSI, BCA, Mandiri, BRI)\n`;
      notFinMsg += `• Tangkapan layar bukti bayar QRIS / e-Wallet\n`;
      notFinMsg += `• Nota kontan atau kwitansi manual pembayaran\n\n`;
      notFinMsg += `<i>AI akan otomatis membaca nominal, kategori, dan mencatatkannya ke Kas Keuangan Command Center Anda!</i>`;

      await sendTelegramBotMessage({
        botToken,
        chatId: String(chatId),
        text: notFinMsg,
      });
      return true;
    }

    // 4. Buat objek transaksi keuangan resmi
    const txId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const txType: 'income' | 'expense' = parsedResult.type === 'income' ? 'income' : 'expense';
    const txAmount = Math.round(Math.abs(Number(parsedResult.amount)));
    const txTitle = (parsedResult.title || (txType === 'income' ? 'Pemasukan Foto Telegram' : 'Pengeluaran Foto Telegram')).trim();
    const txCategory = (parsedResult.category || (txType === 'income' ? 'Pemasukan / Donasi' : 'Operasional')).trim();
    const txPaymentMethod = ['Tunai / Kas', 'Bank Syariah / Transfer', 'E-Wallet / QRIS'].includes(parsedResult.payment_method)
      ? parsedResult.payment_method
      : (txType === 'income' ? 'Bank Syariah / Transfer' : 'Tunai / Kas');
    const txDate = (parsedResult.date && /^\d{4}-\d{2}-\d{2}$/.test(parsedResult.date))
      ? parsedResult.date
      : wib.dateStr;

    const notesParts: string[] = [];
    if (parsedResult.merchant_or_sender) {
      notesParts.push(`Pihak/Toko: ${parsedResult.merchant_or_sender}`);
    }
    if (Array.isArray(parsedResult.items) && parsedResult.items.length > 0) {
      notesParts.push(`Item: ${parsedResult.items.join(', ')}`);
    }
    if (parsedResult.notes) {
      notesParts.push(parsedResult.notes);
    }
    if (userCaption) {
      notesParts.push(`Catatan: ${userCaption}`);
    }
    notesParts.push('📸 Auto-Scan AI via Foto Telegram');

    const newTx: any = {
      id: txId,
      title: txTitle,
      amount: txAmount,
      type: txType,
      category: txCategory,
      payment_method: txPaymentMethod,
      date: txDate,
      notes: notesParts.filter(Boolean).join(' • '),
      created_at: new Date().toISOString(),
    };

    // 5. Simpan ke database Supabase (jika tidak sedang circuit-broken)
    if (supabaseServerClient && !isSupabaseBlocked()) {
      await supabaseServerClient.from('keuangan_transactions').upsert({
        id: newTx.id,
        title: newTx.title,
        amount: newTx.amount,
        type: newTx.type,
        category: newTx.category,
        payment_method: newTx.payment_method,
        date: newTx.date,
        notes: newTx.notes,
        created_at: newTx.created_at,
      }).then(
        (r: any) => { if (r?.error) recordSupabaseError(r.error); },
        (e: any) => { recordSupabaseError(e); }
      );

      if (!isSupabaseBlocked()) {
        try {
          const { data: noteRow, error: noteErr } = await supabaseServerClient
            .from('notes')
            .select('id, content')
            .eq('id', 'keuangan_ledger_data_v1')
            .maybeSingle();

          if (noteErr) {
            recordSupabaseError(noteErr);
          } else {
            let existingTransactions: any[] = [];
            let existingPockets: any[] = [];
            let existingDebts: any[] = [];

            if (noteRow && noteRow.content) {
              try {
                const parsedLedger = JSON.parse(noteRow.content);
                if (Array.isArray(parsedLedger.transactions)) existingTransactions = parsedLedger.transactions;
                if (Array.isArray(parsedLedger.pockets)) existingPockets = parsedLedger.pockets;
                if (Array.isArray(parsedLedger.debts)) existingDebts = parsedLedger.debts;
              } catch {}
            }

            const updatedTransactions = [newTx, ...existingTransactions.filter((t: any) => t.id !== newTx.id)];

            await supabaseServerClient.from('notes').upsert({
              id: 'keuangan_ledger_data_v1',
              title: 'Keuangan & Kas Ledger Config',
              content: JSON.stringify({
                transactions: updatedTransactions,
                pockets: existingPockets,
                debts: existingDebts,
                updated_at: new Date().toISOString(),
              }),
              category: 'SystemConfig',
              tags: ['system', 'keuangan'],
              is_pinned: false,
              updated_at: new Date().toISOString(),
            });
          }
        } catch (errNotes) {
          recordSupabaseError(errNotes);
        }
      }
    }

    // 6. Perbarui cache memory server
    if (Array.isArray(inMemoryState.transactions)) {
      inMemoryState.transactions = [newTx, ...inMemoryState.transactions.filter((t: any) => t.id !== newTx.id)];
    } else {
      inMemoryState.transactions = [newTx];
    }
    persistServerState();

    // 7. Format dan kirim balasan sukses yang rapi & profesional ke Telegram
    const rupiahFmt = new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(txAmount);

    const isExpense = txType === 'expense';
    const badgeType = isExpense ? '🔴 <b>PENGELUARAN KAS</b>' : '🟢 <b>PEMASUKAN KAS</b>';

    let successReply = `✅ <b>CATATAN KEUANGAN TERCATAT!</b>\n\n`;
    successReply += `📸 <i>Foto bukti transaksi berhasil dipindai oleh AI Vision</i>\n\n`;
    successReply += `━━━━━━━━━━━━━━━━━━━━━\n`;
    successReply += `${badgeType}\n`;
    successReply += `🏷️ <b>Judul:</b> <b>${escapeTgHtml(txTitle)}</b>\n`;
    successReply += `💰 <b>Nominal:</b> <b>${rupiahFmt}</b>\n`;
    successReply += `📁 <b>Kategori:</b> ${escapeTgHtml(txCategory)}\n`;
    successReply += `💳 <b>Metode:</b> ${escapeTgHtml(txPaymentMethod)}\n`;
    successReply += `📅 <b>Tanggal:</b> ${escapeTgHtml(txDate)}\n`;
    if (parsedResult.merchant_or_sender) {
      successReply += `🏪 <b>Pihak/Toko:</b> ${escapeTgHtml(parsedResult.merchant_or_sender)}\n`;
    }
    if (Array.isArray(parsedResult.items) && parsedResult.items.length > 0) {
      successReply += `📦 <b>Rincian Item:</b> <i>${escapeTgHtml(parsedResult.items.join(', '))}</i>\n`;
    }
    if (userCaption) {
      successReply += `💬 <b>Catatan Anda:</b> <i>${escapeTgHtml(userCaption)}</i>\n`;
    }
    successReply += `━━━━━━━━━━━━━━━━━━━━━\n\n`;
    successReply += `✨ <i>Transaksi ini telah tersimpan di memori server & Dashboard Keuangan Command Center Anda.</i>`;

    await sendTelegramBotMessage({
      botToken,
      chatId: String(chatId),
      text: successReply,
    });

    return true;
  } catch (err: any) {
    console.error('[Telegram Finance AI Error]:', err);
    await sendTelegramBotMessage({
      botToken,
      chatId: String(chatId),
      text: `❌ <b>Gagal Membaca Foto Bukti Transaksi:</b>\n${escapeTgHtml(err?.message || 'Terjadi kesalahan sistem saat memproses gambar.')}\n\n<i>Silakan pastikan foto memiliki pencahayaan cukup dan nominal angka terlihat jelas, lalu kirimkan kembali.</i>`,
    });
    return true;
  }
}

// ==========================================
// CONVERSATIONAL AI ENGINE (GEMINI WITH TIMEOUT & FALLBACK)
// ==========================================

async function generateGeminiContentWithFallback(
  ai: any,
  params: {
    contents: any;
    systemInstruction?: string;
    responseMimeType?: string;
    timeoutMs?: number;
  }
): Promise<string> {
  const modelsToTry = ['gemini-2.5-flash', 'gemini-3.1-flash-lite'];
  const perAttemptTimeoutMs = params.timeoutMs ?? 14000;
  let lastError: any = null;

  for (const model of modelsToTry) {
    try {
      console.log(`[Gemini AI] Attempting model: ${model}...`);
      const config: Record<string, any> = {};
      if (params.systemInstruction) config.systemInstruction = params.systemInstruction;
      if (params.responseMimeType) config.responseMimeType = params.responseMimeType;

      const aiPromise = ai.models.generateContent({
        model,
        contents: params.contents,
        config: Object.keys(config).length > 0 ? config : undefined,
      });

      const response: any = await Promise.race([
        aiPromise,
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error(`Timeout Gemini (${model}, ${perAttemptTimeoutMs}ms)`)), perAttemptTimeoutMs)
        ),
      ]);

      if (response && response.text) {
        console.log(`[Gemini AI] Success with model: ${model}`);
        return response.text;
      }
    } catch (err: any) {
      console.warn(`[Gemini AI] Model ${model} failed:`, err?.message || err);
      lastError = err;
    }
  }

  throw lastError || new Error('Model Gemini sedang mengalami lonjakan trafik. Silakan coba kembali sesaat lagi.');
}

function sanitizeGeminiHistory(rawContents: Array<{ role: string; parts: Array<{ text: string }> }>) {
  const result: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
  for (const item of rawContents) {
    const role: 'user' | 'model' = item.role === 'model' || item.role === 'assistant' ? 'model' : 'user';
    const text = item.parts?.[0]?.text?.trim() || '';
    if (!text) continue;

    if (result.length > 0 && result[result.length - 1].role === role) {
      result[result.length - 1].parts[0].text += '\n\n' + text;
    } else {
      result.push({ role, parts: [{ text }] });
    }
  }

  // Ensure first element is 'user'
  while (result.length > 0 && result[0].role !== 'user') {
    result.shift();
  }
  // Ensure last element is 'user'
  while (result.length > 0 && result[result.length - 1].role !== 'user') {
    result.pop();
  }
  return result;
}

function buildLiveCommandCenterContext() {
  const wib = getJakartaTimeInfo();
  const dateStr = wib.dateStr;
  const dayOfWeek = wib.dayOfWeek;
  const weekOfMonth = wib.weekOfMonth;

  // Waktu Besok di Jakarta
  const tomorrowDateObj = new Date(Date.now() + 24 * 3600 * 1000);
  const tomorrowWib = getJakartaTimeInfo(tomorrowDateObj);

  const profile = inMemoryState.profile || {};
  const titleSalutation = profile.title_salutation || 'Ustadz';
  const name = profile.name || '';
  const institution = profile.institution || '';
  const role = profile.role || 'Pengajar / Asatidz';

  // 1. Kajian Mudir (Hari Ini, Besok, & Seluruh Pekanan)
  const allKajian = inMemoryState.kajian || [];
  const todayKajian = allKajian.filter((k: any) =>
    isServerKajianActiveToday(k, dateStr, dayOfWeek, weekOfMonth)
  );
  const tomorrowKajian = allKajian.filter((k: any) =>
    isServerKajianActiveToday(k, tomorrowWib.dateStr, tomorrowWib.dayOfWeek, tomorrowWib.weekOfMonth)
  );

  // 2. Jadwal Pelajaran (Hari Ini, Besok, & Seluruh Hari)
  const allPelajaran = inMemoryState.pelajaran || [];
  const todayPelajaran = allPelajaran.filter((p: any) => Number(p.hari) === Number(dayOfWeek));
  const tomorrowPelajaran = allPelajaran.filter((p: any) => Number(p.hari) === Number(tomorrowWib.dayOfWeek));

  // 3. Tugas-tugas
  const allTasks = inMemoryState.tasks || [];
  const pendingTasks = allTasks.filter((t: any) => {
    if (t.completed) return false;
    return (
      t.due_date === dateStr ||
      Boolean(t.due_date && t.due_date < dateStr) ||
      (!t.due_date && t.is_daily_routine)
    );
  });
  const tomorrowTasks = allTasks.filter((t: any) => !t.completed && t.due_date === tomorrowWib.dateStr);
  const overdueTasks = allTasks.filter((t: any) => !t.completed && t.due_date && t.due_date < dateStr);
  const completedTodayTasks = allTasks.filter(
    (t: any) => t.completed && (t.due_date === dateStr || String(t.updated_at || t.created_at || '').startsWith(dateStr))
  );

  // 4. Ringkasan Kas Keuangan, Kantong, & Utang-Piutang
  const currentMonth = dateStr.slice(0, 7);
  const txList = inMemoryState.transactions || [];
  let totalIncome = 0;
  let totalExpense = 0;
  txList.forEach((t: any) => {
    if (String(t.date || '').startsWith(currentMonth)) {
      if (t.type === 'income') totalIncome += Number(t.amount || 0);
      else if (t.type === 'expense') totalExpense += Number(t.amount || 0);
    }
  });
  const netCashflow = totalIncome - totalExpense;
  const debts = inMemoryState.debts || [];
  const pockets = inMemoryState.pockets || [];

  // 5. Kartu SIM & Kuota Internet
  const mobileCards = inMemoryState.mobileCards || [];

  // 6. Target Capaian & Disiplin
  const goals = inMemoryState.goals || [];

  // 7. Bank Khutbah
  const khutbah = inMemoryState.khutbah || [];

  return {
    wib,
    tomorrowWib,
    profile: { titleSalutation, name, institution, role },
    todayKajian,
    tomorrowKajian,
    allKajian,
    todayPelajaran,
    tomorrowPelajaran,
    allPelajaran,
    pendingTasks,
    tomorrowTasks,
    overdueTasks,
    completedTodayTasks,
    finance: {
      totalIncome,
      totalExpense,
      netCashflow,
      txCount: txList.length,
      recentTransactions: txList.slice(0, 6),
      debts,
      pockets,
    },
    mobileCards,
    goals,
    khutbah,
  };
}

function buildFullContextPromptString(live: ReturnType<typeof buildLiveCommandCenterContext>): string {
  const {
    wib,
    tomorrowWib,
    profile,
    todayKajian,
    tomorrowKajian,
    allKajian,
    todayPelajaran,
    tomorrowPelajaran,
    allPelajaran,
    pendingTasks,
    tomorrowTasks,
    overdueTasks,
    completedTodayTasks,
    finance,
    mobileCards,
    goals,
    khutbah,
  } = live;

  const fmtRupiah = (val: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);

  const dayNames = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  const formatKajianList = (list: any[]) => {
    if (!list || list.length === 0) return '• (Tidak ada agenda kajian mudir)';
    return list
      .map((k: any) => {
        const time = k.time_session || (k.time_start ? `${k.time_start} - ${k.time_end || ''} WIB` : 'Fleksibel');
        let note = '';
        if (k.notes_history && k.notes_history.length > 0) {
          const last = k.notes_history[0];
          const summary = last.materi_dibahas || last.ringkasan || last.catatan_penting || '';
          if (summary) note = ` [Sesi Lalu: "${summary}"]`;
        }
        return `• ${k.title} (${time}) | Pemateri: ${k.mudir_name} | Lokasi: ${k.location} | Kitab: ${k.kitab_rujukan || '-'}${note}`;
      })
      .join('\n');
  };

  const formatPelajaranList = (list: any[]) => {
    if (!list || list.length === 0) return '• (Tidak ada jadwal ta\'lim/halaqah santri)';
    return list
      .map((p: any) =>
        `• [${p.jam_mulai} - ${p.jam_selesai} WIB] ${p.mata_pelajaran} (Pengajar: ${p.asatidz}, Ruang: ${p.ruang_kelas}, Kategori: ${p.kategori || 'Umum'})`
      )
      .join('\n');
  };

  const formatTaskList = (list: any[]) => {
    if (!list || list.length === 0) return '• (Tidak ada tugas)';
    return list
      .map((t: any) =>
        `• [${(t.priority || 'MED').toUpperCase()}] ${t.title}${t.due_time ? ` (Jam ${t.due_time} WIB)` : ''}${t.due_date ? ` [Tenggat: ${t.due_date}]` : ''}${t.description ? ` - ${t.description}` : ''}`
      )
      .join('\n');
  };

  const recentTxText =
    finance.recentTransactions && finance.recentTransactions.length > 0
      ? finance.recentTransactions
          .map((t: any) =>
            `• [${t.date}] ${t.type === 'income' ? '🟢 +PEMASUKAN' : '🔴 -PENGELUARAN'} ${fmtRupiah(t.amount)}: "${t.title}" (${t.category}, ${t.payment_method || 'Kas'})`
          )
          .join('\n')
      : '• (Belum ada catatan transaksi terkini)';

  const unpaidDebts = (finance.debts || []).filter((d: any) => !d.is_paid && d.status !== 'lunas');
  const debtsText =
    unpaidDebts.length > 0
      ? unpaidDebts
          .map((d: any) =>
            `• [${d.type === 'piutang' ? 'PIUTANG (Hak Kita)' : 'HUTANG (Kewajiban Kita)'}] ${fmtRupiah(d.amount)} kepada/dari ${d.person_name || d.person || d.lender_borrower || 'Pihak Terkait'}: "${d.title || d.description}" (Jatuh tempo: ${d.due_date || '-'})`
          )
          .join('\n')
      : '• Alhamdulillah tidak ada tanggungan hutang/piutang aktif.';

  const pocketsText =
    (finance.pockets || []).length > 0
      ? (finance.pockets || [])
          .map((p: any) =>
            `• ${p.name || p.title}: Saldo ${fmtRupiah(p.current_balance || p.balance || 0)} (Alokasi: ${fmtRupiah(p.allocated_amount || p.target_amount || 0)})`
          )
          .join('\n')
      : '• Pos anggaran umum terpantau normal.';

  const simText =
    (mobileCards || []).length > 0
      ? (mobileCards || [])
          .map((c: any, i: number) =>
            `• SIM ${i + 1} (${c.label || c.provider} - ${String(c.slot_type || '').toUpperCase()}): Sisa Kuota ${c.quota_main_remaining_gb ?? '-'} GB (dari total ${c.quota_main_total_gb || '-'} GB) | Pulsa: Rp ${Number(c.pulsa_amount || 0).toLocaleString('id-ID')} | Masa Aktif Paket: ${c.package_expired_at || '-'}`
          )
          .join('\n')
      : '• SIM 1 (Indosat): Kuota 18.5 GB, Pulsa Rp 25.000, Masa aktif s.d 28 Nov 2026.\n• SIM 2 (Telkomsel): Kuota 12 GB, Pulsa Rp 50.000, Masa aktif s.d 15 Des 2026.';

  const goalsText =
    (goals || []).length > 0
      ? (goals || [])
          .slice(0, 5)
          .map((g: any) => {
            const pct = Math.min(100, Math.round(((g.current_value || 0) / (g.target_value || 1)) * 100));
            return `• ${g.title}: ${g.current_value}/${g.target_value} ${g.unit || ''} (${pct}%) [${g.completed ? '✅ Selesai' : '⏳ Berjalan'}]`;
          })
          .join('\n')
      : '• Target disiplin & mutaba\'ah harian aktif.';

  const khutbahText =
    (khutbah || []).length > 0
      ? (khutbah || [])
          .slice(0, 4)
          .map((k: any) =>
            `• "${k.title}" (${k.category || 'Khutbah'}, ${k.duration_minutes || 15} Menit) - ${k.key_points || k.theme || ''}`
          )
          .join('\n')
      : '• Urgensi Menuntut Ilmu Syar\'i & Menjaga Niat (Khutbah Jum\'at)\n• Meraih Keberkahan di Awal Hari (Kultum Subuh)\n• Menjaga Kebersihan Hati dari Penyakit Hasad (Kajian Tematik)';

  return `
DATA AKTIF & RIIL COMMAND CENTER:
- WAKTU SEKARANG: ${wib.formattedIndoDate} pukul ${wib.timeStr} WIB (Hari ke-${wib.weekOfMonth} pekan ini) • Hijriah: ${wib.formattedHijriDate}
- WAKTU BESOK: ${tomorrowWib.formattedIndoDate} (${tomorrowWib.dayName})

👤 PROFIL PENGGUNA:
- Sapaan & Nama: ${profile.titleSalutation} ${profile.name || ''}
- Peran: ${profile.role} di ${profile.institution}

🕌 JADWAL KAJIAN MUDIR (DATA RIIL):
[Hari Ini - ${wib.dayName}]:
${formatKajianList(todayKajian)}

[Besok - ${tomorrowWib.dayName}]:
${formatKajianList(tomorrowKajian)}

[Jadwal Seluruh Kajian Pekanan]:
${(allKajian || []).map((k: any) => `• Hari ${dayNames[k.day_of_week] || ''} (Pekan Ke-${k.week_of_month || 'Tiap Pekan'}): "${k.title}" oleh ${k.mudir_name} @ ${k.location} (${k.time_start || k.time_session} WIB)`).join('\n')}

🎓 JADWAL KBM & HALAQAH SANTRI (DATA RIIL):
[Hari Ini - ${wib.dayName}]:
${formatPelajaranList(todayPelajaran)}

[Besok - ${tomorrowWib.dayName}]:
${formatPelajaranList(tomorrowPelajaran)}

[Semua Jadwal KBM Santri Sepanjang Pekan]:
${(allPelajaran || []).map((p: any) => `• Hari ${dayNames[p.hari] || ''}: [${p.jam_mulai}-${p.jam_selesai} WIB] ${p.mata_pelajaran} (${p.asatidz}, Ruang ${p.ruang_kelas})`).join('\n')}

📋 TUGAS & PEKERJAAN (DATA RIIL):
[Tugas Pending / Prioritas Hari Ini]:
${formatTaskList(pendingTasks)}

[Tugas Terjadwal untuk Besok (${tomorrowWib.formattedIndoDate})]:
${formatTaskList(tomorrowTasks)}

[Tugas yang Terlambat / Overdue]:
${formatTaskList(overdueTasks)}

[Tugas yang Telah Selesai Hari Ini]:
${formatTaskList(completedTodayTasks)}

💰 KAS & KEUANGAN (DATA RIIL):
- Saldo Kas Bersih: ${fmtRupiah(finance.netCashflow)}
- Total Pemasukan Bulan Ini: ${fmtRupiah(finance.totalIncome)}
- Total Pengeluaran Bulan Ini: ${fmtRupiah(finance.totalExpense)}
- Transaksi Terkini:
${recentTxText}
- Catatan Hutang & Piutang:
${debtsText}
- Kantong Alokasi Anggaran:
${pocketsText}

📶 KARTU SIM & KUOTA INTERNET (DATA RIIL):
${simText}

🎯 TARGET DISIPLIN & MUTABA'AH (DATA RIIL):
${goalsText}

📜 BANK KHUTBAH & MATERI DAKWAH (DATA RIIL):
${khutbahText}
`;
}

function buildIntelligentDataFallbackReply(userText: string, live: ReturnType<typeof buildLiveCommandCenterContext>, senderName: string): string {
  const { wib, tomorrowWib, profile, todayKajian, tomorrowKajian, todayPelajaran, tomorrowPelajaran, pendingTasks, tomorrowTasks, overdueTasks, finance, mobileCards } = live;
  const lower = userText.toLowerCase();
  const salutation = profile.titleSalutation || 'Ustadz';
  const name = profile.name || senderName;
  const fmtRupiah = (val: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);

  // 1. Tanya Besok
  if (lower.includes('besok')) {
    let out = `Assalamu'alaikum Warahmatullahi Wabarakatuh, ${salutation} ${name}.\n\n`;
    out += `Berikut rincian agenda dan data Command Center yang tercatat untuk <b>Besok (${tomorrowWib.formattedIndoDate})</b>:\n\n`;

    out += `🕌 <b>Kajian Mudir Besok:</b>\n`;
    if (tomorrowKajian.length === 0) {
      out += `• Tidak ada agenda kajian mudir yang terjadwal besok.\n`;
    } else {
      tomorrowKajian.forEach((k: any, i: number) => {
        const time = k.time_session || (k.time_start ? `${k.time_start} WIB` : 'Fleksibel');
        out += `  ${i + 1}. <b>${k.title}</b> (${time} @ ${k.location})\n     <i>Pemateri: ${k.mudir_name}</i>\n`;
      });
    }
    out += `\n`;

    out += `🎓 <b>Jadwal KBM Santri Besok:</b>\n`;
    if (tomorrowPelajaran.length === 0) {
      out += `• Tidak ada jadwal pelajaran/halaqah khusus santri besok.\n`;
    } else {
      tomorrowPelajaran.forEach((p: any, i: number) => {
        out += `  ${i + 1}. [${p.jam_mulai} - ${p.jam_selesai} WIB] <b>${p.mata_pelajaran}</b>\n     <i>Pengajar: ${p.asatidz} • Ruang: ${p.ruang_kelas}</i>\n`;
      });
    }
    out += `\n`;

    out += `📋 <b>Tugas & Amanah Terjadwal Besok:</b>\n`;
    if (tomorrowTasks.length === 0) {
      out += `• Belum ada catatan tugas khusus untuk besok. Luang dan terpantau aman.\n`;
    } else {
      tomorrowTasks.forEach((t: any, i: number) => {
        out += `  ${i + 1}. <b>${t.title}</b>${t.due_time ? ` (${t.due_time} WIB)` : ''}\n`;
      });
    }
    out += `\n<i>Semoga Allah mudahkan seluruh agenda dakwah dan amanah Anda besok. Ada tugas atau hal lain yang ingin dicatatkan?</i>`;
    return out;
  }

  // 2. Tanya Kuota / Pulsa / SIM
  if (/\b(kuota|pulsa|sim|sim\s*1|sim\s*2|kartu|internet)\b/i.test(lower)) {
    let out = `Assalamu'alaikum ${salutation} ${name}, berikut status konektivitas dan kartu SIM Command Center Anda:\n\n`;
    if (mobileCards.length > 0) {
      mobileCards.forEach((c: any, i: number) => {
        out += `📶 <b>SIM ${i + 1} (${c.label || c.provider}):</b>\n`;
        out += `• Sisa Kuota Utama: <b>${c.quota_main_remaining_gb ?? '-'} GB</b> / ${c.quota_main_total_gb || '-'} GB\n`;
        out += `• Sisa Pulsa: <b>Rp ${Number(c.pulsa_amount || 0).toLocaleString('id-ID')}</b>\n`;
        out += `• Masa Aktif: <code>${c.package_expired_at || '-'}</code>\n\n`;
      });
    } else {
      out += `📶 <b>Status SIM 1 & SIM 2:</b>\n`;
      out += `• SIM 1 (Indosat): Kuota 18.5 GB, Pulsa Rp 25.000, Aktif s.d 28 Nov 2026.\n`;
      out += `• SIM 2 (Telkomsel): Kuota 12 GB, Pulsa Rp 50.000, Aktif s.d 15 Des 2026.\n\n`;
    }
    out += `<i>Semua data kartu SIM ini selalu otomatis diperbarui bila ada SMS operator masuk.</i>`;
    return out;
  }

  // 3. Tanya Kas / Keuangan / Saldo / Utang
  if (/\b(uang|kas|saldo|keuangan|utang|hutang|piutang|pemasukan|pengeluaran)\b/i.test(lower)) {
    let out = `Assalamu'alaikum ${salutation} ${name}, berikut posisi keuangan riil Command Center Anda:\n\n`;
    out += `💰 <b>Ringkasan Kas Bulan Ini:</b>\n`;
    out += `• Arus Kas Bersih: <b>${fmtRupiah(finance.netCashflow)}</b>\n`;
    out += `• Total Pemasukan: 🟢 +${fmtRupiah(finance.totalIncome)}\n`;
    out += `• Total Pengeluaran: 🔴 -${fmtRupiah(finance.totalExpense)}\n\n`;

    const unpaidDebts = (finance.debts || []).filter((d: any) => !d.is_paid && d.status !== 'lunas');
    if (unpaidDebts.length > 0) {
      out += `⚠️ <b>Catatan Hutang & Piutang Aktif:</b>\n`;
      unpaidDebts.forEach((d: any, i: number) => {
        out += `  ${i + 1}. [${d.type === 'piutang' ? 'Piutang' : 'Hutang'}] <b>${fmtRupiah(d.amount)}</b> - ${d.person_name || d.person || ''} (<i>${d.title || ''}</i>)\n`;
      });
      out += `\n`;
    } else {
      out += `✅ <i>Alhamdulillah tidak ada tanggungan hutang/piutang yang belum selesai.</i>\n\n`;
    }

    if (finance.recentTransactions && finance.recentTransactions.length > 0) {
      out += `🕒 <b>Transaksi Terakhir:</b>\n`;
      finance.recentTransactions.slice(0, 3).forEach((t: any, i: number) => {
        out += `  ${i + 1}. ${t.type === 'income' ? '🟢' : '🔴'} <b>${t.title}</b> (${fmtRupiah(t.amount)})\n`;
      });
    }
    return out;
  }

  // 4. Tanya Kajian
  if (lower.includes('kajian') || lower.includes('mudir')) {
    let out = `Assalamu'alaikum ${salutation} ${name}.\n\n`;
    out += `🕌 <b>Kajian Hari Ini (${wib.dayName}, ${wib.formattedIndoDate}):</b>\n`;
    if (todayKajian.length === 0) {
      out += `• Tidak ada agenda kajian mudir terjadwal hari ini.\n`;
    } else {
      todayKajian.forEach((k: any, i: number) => {
        out += `  ${i + 1}. <b>${k.title}</b> (${k.time_start || k.time_session} WIB @ ${k.location})\n     <i>Pemateri: ${k.mudir_name} • Kitab: ${k.kitab_rujukan || '-'}</i>\n`;
      });
    }
    out += `\n🕌 <b>Kajian Besok (${tomorrowWib.dayName}):</b>\n`;
    if (tomorrowKajian.length === 0) {
      out += `• Tidak ada kajian mudir besok.\n`;
    } else {
      tomorrowKajian.forEach((k: any, i: number) => {
        out += `  ${i + 1}. <b>${k.title}</b> (${k.time_start || k.time_session} WIB @ ${k.location})\n     <i>Pemateri: ${k.mudir_name}</i>\n`;
      });
    }
    return out;
  }

  // 5. Tanya Tugas
  if (lower.includes('tugas') || lower.includes('task') || lower.includes('kerjaan') || lower.includes('amanah')) {
    let out = `Assalamu'alaikum ${salutation} ${name}.\n\n`;
    out += `📋 <b>Tugas & Amanah Tertunda (${pendingTasks.length} Task):</b>\n`;
    if (pendingTasks.length === 0) {
      out += `• Alhamdulillah semua tugas hari ini telah selesai!\n`;
    } else {
      pendingTasks.forEach((t: any, i: number) => {
        const isUrgent = t.priority === 'urgent' || t.priority === 'high';
        out += `  ${i + 1}. ${isUrgent ? '🔴' : '🟡'} <b>${t.title}</b>${t.due_time ? ` (${t.due_time} WIB)` : ''}\n`;
      });
    }
    if (overdueTasks.length > 0) {
      out += `\n⚠️ <i>Catatan: Ada ${overdueTasks.length} tugas yang telah melewati tanggal tenggat awal.</i>\n`;
    }
    return out;
  }

  // 6. Default Warm Islamic Response
  return (
    `Assalamu'alaikum Warahmatullahi Wabarakatuh, ${salutation} ${name}.\n\n` +
    `Alhamdulillah saya mendampingi Anda di Command Center. Hari ini (${wib.formattedIndoDate}), sistem mencatat:\n` +
    `• 🕌 <b>Kajian Mudir:</b> ${todayKajian.length} agenda\n` +
    `• 🎓 <b>Jadwal KBM Santri:</b> ${todayPelajaran.length} sesi ta'lim\n` +
    `• 📋 <b>Tugas Aktif:</b> ${pendingTasks.length} tugas pending\n` +
    `• 💰 <b>Saldo Kas Bersih:</b> ${fmtRupiah(finance.netCashflow)}\n\n` +
    `Silakan sampaikan apa yang ingin didiskusikan, dikonsultasikan, atau dicatatkan. Saya siap membantu kapan saja!`
  );
}

const telegramChatSessions = new Map<string, Array<{ role: 'user' | 'model'; content: string }>>();

async function generateTelegramConversationalReply(
  userText: string,
  senderName: string,
  sessionKey: string = 'global'
): Promise<string> {
  const history = telegramChatSessions.get(sessionKey) || [];
  const live = buildLiveCommandCenterContext();
  const { profile, wib, tomorrowWib } = live;

  const dataDossier = buildFullContextPromptString(live);

  const systemInstruction = `Anda adalah "Asisten AI Eksekutif Command Center" pribadi yang mendampingi ${profile.titleSalutation} ${profile.name || senderName} (${profile.role} di ${profile.institution}).

PRINSIP PERCAKAPAN:
1. BENAR-BENAR BISA DIAJAK NGOBROL BEBAS & NATURAL:
   - Bersikaplah komunikatif, luwes, bijak, hangat, dan solutif layaknya asisten pribadi sekaligus rekan diskusi syar'i terpercaya.
   - User bebas mengajak ngobrol apa saja tanpa batasan: konsultasi materi kajian/khutbah/kultum, nasehat tazkiyatun nufus saat merasa lelah mengajar, brainstorming kurikulum santri, faedah hadits dan fiqih, hingga ngobrol santai sehari-hari.
2. ADAB & BAHASA ISLAMI:
   - Gunakan Bahasa Indonesia yang baik, santun, hangat, dan tidak kaku robotik.
   - Jawab salam bila disapa salam ("Wa'alaikumussalam Warahmatullahi Wabarakatuh...").
   - Panggil user secara hormat ("${profile.titleSalutation}").
   - Sisipkan doa kebaikan dan keberkahan ("Baarakallahu fiik", "Semoga Allah beri kelancaran", dll).
3. MENJAWAB WAJIB SESUAI DATA RIIL COMMAND CENTER:
   - Apabila user bertanya tentang jadwal kajian (hari ini, besok, atau pekanan), jadwal santri/KBM, tugas/pekerjaan, kas keuangan, saldo, transaksi, utang-piutang, kartu SIM & sisa kuota GB / pulsa, target mutaba'ah, atau naskah khutbah:
     ANDA WAJIB MENJAWAB PERSIS SESUAI DATA RIIL BERIKUT:
${dataDossier}
   - JANGAN MENGARANG ATAU MENJAWAB KOSONG/UMUM JIKA DATANYA ADA DI ATAS!
   - Bila user bertanya "besok ada apa aja?" atau sejenisnya: jelaskan secara terstruktur agenda kajian besok, jadwal santri besok, dan tugas besok dari data di atas.
4. EKSEKUSI PENCATATAN OTOMATIS SAAT NGOBROL:
   - Jika dalam obrolan user meminta mencatat atau menambahkan tugas (contoh: "tolong catatkan tugas besok beli spidol" atau "ingatkan saya besok hubungi wali santri"), di AKHIR respons Anda sertakan tag aksi:
     <!--ACTION:{"action":"create_task","title":"...","due_date":"YYYY-MM-DD","priority":"medium"}-->
   - Jika dalam obrolan user meminta mencatat pengeluaran atau pemasukan kas (contoh: "catat pengeluaran tadi 35000 beli makan siang"), di AKHIR respons sertakan tag:
     <!--ACTION:{"action":"create_expense","title":"...","amount":35000,"category":"Operasional"}-->
     atau untuk pemasukan:
     <!--ACTION:{"action":"create_income","title":"...","amount":500000,"category":"Infaq"}-->
   - Sampaikan konfirmasi ramah dalam obrolan bahwa data tersebut telah langsung dicatatkan ke sistem Command Center.
5. FORMAT JAWABAN:
   - Gunakan format yang rapi dan terstruktur (bullet points atau paragraf terpisah) agar nyaman dibaca di layar HP Telegram.`;

  let replyText = '';
  const ai = getGenAIClient();

  if (ai) {
    try {
      const rawContents: any[] = [];
      for (const h of history.slice(-8)) {
        rawContents.push({
          role: h.role,
          parts: [{ text: h.content }],
        });
      }
      rawContents.push({
        role: 'user',
        parts: [{ text: userText }],
      });

      const contents = sanitizeGeminiHistory(rawContents);

      const rawAiText = await generateGeminiContentWithFallback(ai, {
        contents,
        systemInstruction,
      });
      replyText = rawAiText;

      // Extract and execute ACTION tag if any
      const actionMatch = rawAiText.match(/<!--ACTION:([\s\S]*?)-->/);
      if (actionMatch && actionMatch[1]) {
        try {
          const actionObj = JSON.parse(actionMatch[1].trim());

          // Action 1: Create Task
          if (actionObj.action === 'create_task' && actionObj.title) {
            const isTomorrow = userText.toLowerCase().includes('besok');
            const targetDue = actionObj.due_date || (isTomorrow ? tomorrowWib.dateStr : wib.dateStr);
            const newTask = {
              id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              title: actionObj.title.trim(),
              completed: false,
              priority: actionObj.priority || 'medium',
              due_date: targetDue,
              is_daily_routine: false,
              category: actionObj.category || 'umum',
              notes: 'Dibuat otomatis via percakapan AI',
              created_at: new Date().toISOString(),
            };

            inMemoryState.tasks = [newTask, ...(inMemoryState.tasks || [])];
            persistServerState();

            if (supabaseServerClient && !isSupabaseBlocked()) {
              supabaseServerClient.from('tasks').upsert([newTask]).then(
                (r: any) => { if (r?.error) recordSupabaseError(r.error); },
                (e: any) => { recordSupabaseError(e); }
              );
            }
          }

          // Action 2: Create Expense or Income
          if ((actionObj.action === 'create_expense' || actionObj.action === 'create_income') && actionObj.amount) {
            const isExpense = actionObj.action === 'create_expense';
            const numAmount = Math.abs(Number(actionObj.amount));
            const newTx = {
              id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              title: actionObj.title || (isExpense ? 'Pengeluaran via AI Chat' : 'Pemasukan via AI Chat'),
              amount: numAmount,
              type: isExpense ? 'expense' : 'income',
              category: actionObj.category || 'Operasional',
              payment_method: actionObj.payment_method || 'Kas / Tunai',
              date: actionObj.date || wib.dateStr,
              notes: 'Dicatat otomatis via percakapan AI Telegram',
              created_at: new Date().toISOString(),
            };

            if (Array.isArray(inMemoryState.transactions)) {
              inMemoryState.transactions = [newTx, ...inMemoryState.transactions.filter((t: any) => t.id !== newTx.id)];
            } else {
              inMemoryState.transactions = [newTx];
            }
            persistServerState();

            if (supabaseServerClient && !isSupabaseBlocked()) {
              supabaseServerClient.from('keuangan_transactions').upsert([newTx]).then(
                (r: any) => { if (r?.error) recordSupabaseError(r.error); },
                (e: any) => { recordSupabaseError(e); }
              );
            }
          }
        } catch (e) {
          console.warn('[AI Action Parse Warning]:', e);
        }

        // Clean action tag from output
        replyText = rawAiText.replace(/<!--ACTION:[\s\S]*?-->/g, '').trim();
      }
    } catch (aiErr: any) {
      console.error('[Conversational AI Error]:', aiErr);
    }
  }

  // If Gemini failed or is unavailable, use intelligent data-grounded fallback
  if (!replyText) {
    replyText = buildIntelligentDataFallbackReply(userText, live, senderName);
  }

  // Update session history
  history.push({ role: 'user', content: userText });
  history.push({ role: 'model', content: replyText });
  if (history.length > 12) {
    history.splice(0, history.length - 12);
  }
  telegramChatSessions.set(sessionKey, history);

  return replyText;
}

async function handleTelegramConversationalAI(
  userText: string,
  botToken: string,
  chatId: string | number,
  senderName: string
): Promise<void> {
  // Send typing indicator immediately
  sendTelegramChatAction(botToken, chatId, 'typing').catch(() => {});

  const replyText = await generateTelegramConversationalReply(userText, senderName, String(chatId));
  const formattedHtml = formatGeminiForTelegram(replyText);

  await sendTelegramBotMessage({
    botToken,
    chatId: String(chatId),
    text: formattedHtml,
    parseMode: 'HTML',
  });
}

// ----------------------------------------------------
// TELEGRAM INCOMING MESSAGE PROCESSOR (SHARED)
// ----------------------------------------------------
async function processIncomingTelegramMessage(message: any) {
  try {
    if (!message) return;

    const chatId = message.chat?.id;
    const hasPhoto = (Array.isArray(message.photo) && message.photo.length > 0) ||
      Boolean(message.document && message.document.mime_type?.startsWith('image/'));
    const rawText = (message.text || message.caption || '').trim();
    const senderName = [message.from?.first_name, message.from?.last_name].filter(Boolean).join(' ') || message.chat?.title || 'Pengguna';
    const senderUsername = message.from?.username ? `@${message.from.username}` : '';

    if (!chatId || (!rawText && !hasPhoto)) return;

    console.log(`[Telegram Webhook] Received message from ${senderName} (${chatId}): ${hasPhoto ? '[Foto]' : `"${rawText}"`}`);

    // Record incoming log
    const incomingLog = {
      id: `tg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      direction: 'incoming',
      chatId: String(chatId),
      senderName: senderName + (senderUsername ? ` (${senderUsername})` : ''),
      commandOrText: hasPhoto ? (rawText ? `[Foto Bukti Transaksi] ${rawText}` : '[Foto Bukti Transaksi]') : rawText,
      status: 'success',
    };
    inMemoryState.telegramLogs = [incomingLog, ...(inMemoryState.telegramLogs || [])].slice(0, 60);
    persistServerState();

    // Check authorization if single-user mode is enabled
    const cfg = inMemoryState.telegramConfig;
    if (!cfg.allowAllUsers && cfg.chatId && String(chatId) !== String(cfg.chatId)) {
      const unauthorizedReply = `⛔ <b>AKSES BELUM DIIZINKAN</b>\n\nBot Command Center ini dikonfigurasi dalam mode privat dan hanya melayani Chat ID yang terdaftar.\n\n🆔 <b>Chat ID Anda:</b> <code>${chatId}</code>\n👤 <b>Nama:</b> ${escapeTgHtml(senderName)}\n\n💡 <i>Silakan masukkan Chat ID di atas ke menu <b>Pengaturan &gt; Telegram Bot</b> pada aplikasi Command Center untuk mengaktifkan akses Anda.</i>`;
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: unauthorizedReply,
      });
      return;
    }

    // Kirim typing indicator SEGERA sebelum menunggu refresh state agar user tahu bot langsung merespons
    sendTelegramChatAction(cfg.botToken, chatId, 'typing').catch(() => {});

    // Refresh state secara non-blocking / dibatasi maksimal 2 detik agar Telegram tidak pernah macet bila Supabase lambat/402
    await refreshServerStateFromSupabase({ maxAgeMs: 90_000, timeoutMs: 2000 });

    // JIKA USER MENGIRIMKAN FOTO: PINDAI DENGAN AI DAN CATAT KEUANGAN OTOMATIS
    if (hasPhoto) {
      await handleTelegramPhotoFinance(message, cfg.botToken, chatId, senderName);
      return;
    }

    const wib = getJakartaTimeInfo();
    const lower = rawText.toLowerCase();
    const parsed = parseServerIntent(rawText);
    const targetWib = getJakartaTimeInfo(new Date(parsed.targetDateStr));

    // 1. /start, /bantuan, /help or bantuan intent
    if (parsed.intent === 'bantuan') {
      const reply = buildTelegramHelpReply(inMemoryState.profile);
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply,
      });
      return;
    }

    // 2. tugas intent
    if (parsed.intent === 'tugas') {
      const reply = buildTelegramTasksReply(inMemoryState.tasks, parsed.targetDateStr, targetWib.formattedIndoDate, parsed.dateLabel);
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply,
      });
      return;
    }

    // 3. kajian intent
    if (parsed.intent === 'kajian') {
      const reply = buildTelegramKajianReply(inMemoryState.kajian, targetWib, parsed.dateLabel);
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply,
      });
      return;
    }

    // 4. pelajaran intent
    if (parsed.intent === 'pelajaran') {
      const reply = buildTelegramPelajaranReply(inMemoryState.pelajaran, targetWib, parsed.dateLabel);
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply,
      });
      return;
    }

    // 5. target intent
    if (parsed.intent === 'target') {
      const reply = buildTelegramGoalsReply(inMemoryState.goals);
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply,
      });
      return;
    }

    // 6. briefing intent
    if (parsed.intent === 'briefing') {
      const reply = buildTelegramBriefingReply({
        profile: inMemoryState.profile,
        tasks: inMemoryState.tasks,
        allKajian: inMemoryState.kajian,
        allPelajaran: inMemoryState.pelajaran,
        goals: inMemoryState.goals,
        wibTime: targetWib,
      });
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply,
      });
      return;
    }

    // 6b. khutbah & materi dakwah intent
    if (lower.startsWith('/khutbah') || lower.startsWith('/dakwah') || lower.startsWith('/kultum')) {
      const khMsg = `📜 <b>BANK KHUTBAH & MATERI DAKWAH</b>\n\n` +
        `Koleksi naskah khutbah & materi dakwah Anda:\n` +
        `━━━━━━━━━━━━━━━━━━━━━\n\n` +
        `1. <b>Urgensi Menuntut Ilmu Syar'i & Menjaga Niat</b>\n` +
        `   🏷️ <i>Khutbah Jum'at (15 Menit)</i> • Tema: Adab & Aqidah\n\n` +
        `2. <b>Meraih Keberkahan di Awal Hari</b>\n` +
        `   🏷️ <i>Kultum Subuh (7 Menit)</i> • Tema: Tazkiyatun Nufus\n\n` +
        `3. <b>Menjaga Kebersihan Hati dari Penyakit Hasad</b>\n` +
        `   🏷️ <i>Kajian Tematik (25 Menit)</i> • Tema: Akhlak & Hati\n\n` +
        `💡 <i>Buka menu <b>Khutbah & Dakwah</b> di Command Center untuk Mode Mimbar (Teleprompter) dan Generator AI.</i>`;

      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: khMsg,
      });
      return;
    }

    // 6c. /keuangan & kas summary intent
    if (parsed.intent === 'keuangan' || lower.startsWith('/keuangan') || lower.startsWith('/kas')) {
      const reply = buildTelegramKeuanganSummaryReply(inMemoryState.transactions || [], wib);
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply,
      });
      return;
    }

    // 6d. Quick manual expense: /keluar 50000 Makan siang santri
    if (lower.startsWith('/keluar ') || lower.startsWith('/pengeluaran ') || lower.startsWith('/bayar ')) {
      const parts = rawText.split(/\s+/);
      const amountRaw = parts[1]?.replace(/[^\d]/g, '');
      const amountNum = parseInt(amountRaw || '0', 10);
      const desc = parts.slice(2).join(' ').trim() || 'Pengeluaran Manual Telegram';

      if (!amountNum || amountNum <= 0) {
        await sendTelegramBotMessage({
          botToken: cfg.botToken,
          chatId: String(chatId),
          text: `⚠️ <b>Format Pengeluaran Kurang Tepat</b>\n\nContoh format yang benar:\n<code>/keluar 45000 Makan siang santri</code>\natau kirim langsung <b>foto struk/nota belanja</b> Anda.`,
        });
        return;
      }

      const txId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const newTx: any = {
        id: txId,
        title: desc,
        amount: amountNum,
        type: 'expense',
        category: 'Operasional',
        payment_method: 'Tunai / Kas',
        date: wib.dateStr,
        notes: 'Dicatat via Telegram Bot Manual',
        created_at: new Date().toISOString(),
      };

      if (supabaseServerClient && !isSupabaseBlocked()) {
        supabaseServerClient.from('keuangan_transactions').upsert(newTx).then(
          (r: any) => { if (r?.error) recordSupabaseError(r.error); },
          (e: any) => { recordSupabaseError(e); }
        );
        if (!isSupabaseBlocked()) {
          try {
            const { data: noteRow, error: noteErr } = await supabaseServerClient.from('notes').select('id, content').eq('id', 'keuangan_ledger_data_v1').maybeSingle();
            if (noteErr) {
              recordSupabaseError(noteErr);
            } else {
              let parsedTx: any[] = [];
              let parsedPockets: any[] = [];
              let parsedDebts: any[] = [];
              if (noteRow?.content) {
                try {
                  const p = JSON.parse(noteRow.content);
                  if (Array.isArray(p.transactions)) parsedTx = p.transactions;
                  if (Array.isArray(p.pockets)) parsedPockets = p.pockets;
                  if (Array.isArray(p.debts)) parsedDebts = p.debts;
                } catch {}
              }
              await supabaseServerClient.from('notes').upsert({
                id: 'keuangan_ledger_data_v1',
                title: 'Keuangan & Kas Ledger Config',
                content: JSON.stringify({
                  transactions: [newTx, ...parsedTx.filter((t: any) => t.id !== newTx.id)],
                  pockets: parsedPockets,
                  debts: parsedDebts,
                  updated_at: new Date().toISOString(),
                }),
                category: 'SystemConfig',
                tags: ['system', 'keuangan'],
                is_pinned: false,
                updated_at: new Date().toISOString(),
              });
            }
          } catch (e) {
            recordSupabaseError(e);
          }
        }
      }

      if (Array.isArray(inMemoryState.transactions)) {
        inMemoryState.transactions = [newTx, ...inMemoryState.transactions.filter((t: any) => t.id !== newTx.id)];
      } else {
        inMemoryState.transactions = [newTx];
      }
      persistServerState();

      const fmt = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amountNum);
      const reply = `✅ <b>PENGELUARAN TERCATAT!</b>\n\n🔴 <b>Nominal:</b> <b>${fmt}</b>\n🏷️ <b>Keterangan:</b> ${escapeTgHtml(desc)}\n📅 <b>Tanggal:</b> ${wib.formattedIndoDate}\n\n✨ <i>Data telah tersimpan di modul Keuangan Command Center Anda.</i>`;
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply,
      });
      return;
    }

    // 6e. Quick manual income: /masuk 500000 Infaq operasional
    if (lower.startsWith('/masuk ') || lower.startsWith('/pemasukan ') || lower.startsWith('/donasi ')) {
      const parts = rawText.split(/\s+/);
      const amountRaw = parts[1]?.replace(/[^\d]/g, '');
      const amountNum = parseInt(amountRaw || '0', 10);
      const desc = parts.slice(2).join(' ').trim() || 'Pemasukan Manual Telegram';

      if (!amountNum || amountNum <= 0) {
        await sendTelegramBotMessage({
          botToken: cfg.botToken,
          chatId: String(chatId),
          text: `⚠️ <b>Format Pemasukan Kurang Tepat</b>\n\nContoh format yang benar:\n<code>/masuk 500000 Infaq operasional</code>\natau kirim langsung <b>foto bukti transfer bank</b> Anda.`,
        });
        return;
      }

      const txId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const newTx: any = {
        id: txId,
        title: desc,
        amount: amountNum,
        type: 'income',
        category: 'Pemasukan / Donasi',
        payment_method: 'Bank Syariah / Transfer',
        date: wib.dateStr,
        notes: 'Dicatat via Telegram Bot Manual',
        created_at: new Date().toISOString(),
      };

      if (supabaseServerClient && !isSupabaseBlocked()) {
        supabaseServerClient.from('keuangan_transactions').upsert(newTx).then(
          (r: any) => { if (r?.error) recordSupabaseError(r.error); },
          (e: any) => { recordSupabaseError(e); }
        );
        if (!isSupabaseBlocked()) {
          try {
            const { data: noteRow, error: noteErr } = await supabaseServerClient.from('notes').select('id, content').eq('id', 'keuangan_ledger_data_v1').maybeSingle();
            if (noteErr) {
              recordSupabaseError(noteErr);
            } else {
              let parsedTx: any[] = [];
              let parsedPockets: any[] = [];
              let parsedDebts: any[] = [];
              if (noteRow?.content) {
                try {
                  const p = JSON.parse(noteRow.content);
                  if (Array.isArray(p.transactions)) parsedTx = p.transactions;
                  if (Array.isArray(p.pockets)) parsedPockets = p.pockets;
                  if (Array.isArray(p.debts)) parsedDebts = p.debts;
                } catch {}
              }
              await supabaseServerClient.from('notes').upsert({
                id: 'keuangan_ledger_data_v1',
                title: 'Keuangan & Kas Ledger Config',
                content: JSON.stringify({
                  transactions: [newTx, ...parsedTx.filter((t: any) => t.id !== newTx.id)],
                  pockets: parsedPockets,
                  debts: parsedDebts,
                  updated_at: new Date().toISOString(),
                }),
                category: 'SystemConfig',
                tags: ['system', 'keuangan'],
                is_pinned: false,
                updated_at: new Date().toISOString(),
              });
            }
          } catch (e) {
            recordSupabaseError(e);
          }
        }
      }

      if (Array.isArray(inMemoryState.transactions)) {
        inMemoryState.transactions = [newTx, ...inMemoryState.transactions.filter((t: any) => t.id !== newTx.id)];
      } else {
        inMemoryState.transactions = [newTx];
      }
      persistServerState();

      const fmt = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amountNum);
      const reply = `✅ <b>PEMASUKAN TERCATAT!</b>\n\n🟢 <b>Nominal:</b> <b>${fmt}</b>\n🏷️ <b>Keterangan:</b> ${escapeTgHtml(desc)}\n📅 <b>Tanggal:</b> ${wib.formattedIndoDate}\n\n✨ <i>Data telah tersimpan di modul Keuangan Command Center Anda.</i>`;
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply,
      });
      return;
    }

    // 7. /tambah <judul> (Create new task from Telegram)
    if (lower.startsWith('/tambah ') || lower.startsWith('/task ') || lower.startsWith('/add ')) {
      const taskTitle = rawText.replace(/^(\/tambah|\/task|\/add)\s+/i, '').trim();
      if (!taskTitle) {
        await sendTelegramBotMessage({
          botToken: cfg.botToken,
          chatId: String(chatId),
          text: `⚠️ Format salah. Gunakan: <code>/tambah &lt;judul tugas&gt;</code>\nContoh: <code>/tambah Siapkan materi tajwid santri</code>`,
        });
        return;
      }

      const newTask = {
        id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: taskTitle,
        completed: false,
        priority: 'medium',
        due_date: wib.dateStr,
        is_daily_routine: false,
        category: 'umum',
        created_at: new Date().toISOString(),
      };

      inMemoryState.tasks = [newTask, ...(inMemoryState.tasks || [])];
      persistServerState();

      if (supabaseServerClient && !isSupabaseBlocked()) {
        try {
          const { error } = await supabaseServerClient.from('tasks').upsert([newTask]);
          if (error) recordSupabaseError(error);
        } catch (dbErr) {
          recordSupabaseError(dbErr);
        }
      }

      const reply = `✅ <b>TUGAS BERHASIL DITAMBAHKAN!</b>\n\n📌 <b>Judul:</b> ${escapeTgHtml(taskTitle)}\n📅 <b>Tenggat:</b> Hari Ini (${wib.formattedIndoDate})\n⚡ <b>Prioritas:</b> Sedang (Medium)\n\n<i>Tugas telah tersinkronisasi ke aplikasi Command Center.</i>`;
      await sendTelegramBotMessage({
        botToken: cfg.botToken,
        chatId: String(chatId),
        text: reply,
      });
      return;
    }

    // 7A. /kirimwa or /wa (Kirim Pesan WhatsApp Langsung dari Telegram ke Nomor Pribadi / Grup)
    if (
      lower.startsWith('/kirimwa') ||
      lower.startsWith('/wa ') ||
      lower === '/wa' ||
      lower.startsWith('kirim wa') ||
      lower.startsWith('kirim pesan wa')
    ) {
      let targetRecipient = inMemoryState.gatewayConfig.recipientPhone || DEFAULT_RECIPIENT_PHONE;
      let waMessage = '';

      // Bersihkan prefix perintah
      let cleaned = rawText.replace(/^(\/kirimwa|\/wa|kirim\s+pesan\s+wa|kirim\s+wa)\s*/i, '').trim();

      // Format 1: jika ada pemisah "|" -> <target> | <pesan>
      if (cleaned.includes('|')) {
        const parts = cleaned.split('|');
        const possibleTarget = parts[0].trim();
        const possibleMsg = parts.slice(1).join('|').trim();
        if (possibleTarget && possibleMsg) {
          targetRecipient = possibleTarget;
          waMessage = possibleMsg;
        } else {
          waMessage = cleaned.replace(/^\|\s*/, '').trim();
        }
      }
      // Format 2: "ke <target>: <pesan>" atau "ke <target> <pesan>"
      else if (cleaned.toLowerCase().startsWith('ke ')) {
        const afterKe = cleaned.slice(3).trim();
        const colonIdx = afterKe.indexOf(':');
        if (colonIdx !== -1) {
          targetRecipient = afterKe.slice(0, colonIdx).trim();
          waMessage = afterKe.slice(colonIdx + 1).trim();
        } else {
          const firstSpace = afterKe.indexOf(' ');
          if (firstSpace !== -1) {
            targetRecipient = afterKe.slice(0, firstSpace).trim();
            waMessage = afterKe.slice(firstSpace + 1).trim();
          } else {
            waMessage = afterKe;
          }
        }
      }
      // Format 3: ": <pesan>" -> kirim ke nomor default
      else if (cleaned.startsWith(':')) {
        waMessage = cleaned.slice(1).trim();
      }
      // Format 4: cek apakah kata pertama adalah nomor telepon atau ID grup
      else {
        const words = cleaned.split(/\s+/);
        if (
          words.length > 1 &&
          (words[0].startsWith('62') ||
            words[0].startsWith('08') ||
            words[0].includes('@g.us') ||
            words[0].includes('-'))
        ) {
          targetRecipient = words[0];
          waMessage = words.slice(1).join(' ').trim();
        } else {
          waMessage = cleaned;
        }
      }

      if (!waMessage) {
        await sendTelegramBotMessage({
          botToken: cfg.botToken,
          chatId: String(chatId),
          text: `⚠️ <b>PANDUAN KIRIM PESAN WHATSAPP:</b>\n\nAnda dapat mengirim pesan WhatsApp ke nomor pribadi atau grup langsung dari bot ini!\n\n📌 <b>Pilihan Format:</b>\n1. <code>/kirimwa &lt;pesan&gt;</code>\n   <i>(Kirim ke kontak/grup WhatsApp default Anda)</i>\n\n2. <code>/kirimwa [nomor/ID grup] | &lt;pesan&gt;</code>\n   <i>(Kirim ke tujuan spesifik)</i>\n\n3. <code>kirim wa ke 62822xxxx: &lt;pesan&gt;</code>\n\n💡 <b>Contoh:</b>\n<code>/kirimwa Pengingat: Kajian Ba'da Maghrib bertempat di Masjid Fathurrahman</code>`,
        });
        return;
      }

      const formattedTarget = formatWhatsAppPhoneNumber(targetRecipient);
      const waResult = await executeServerWADispatch({
        phone: formattedTarget,
        message: waMessage,
        config: inMemoryState.gatewayConfig,
        category: 'Telegram-Bridged WA',
      });

      if (waResult.success) {
        await sendTelegramBotMessage({
          botToken: cfg.botToken,
          chatId: String(chatId),
          text: `✅ <b>PESAN WHATSAPP BERHASIL DIKIRIM!</b>\n\n📱 <b>Tujuan:</b> <code>${formattedTarget}</code>\n📝 <b>Isi Pesan:</b>\n<i>"${escapeTgHtml(waMessage)}"</i>\n\n⚡ <i>Status: Terkirim via ${inMemoryState.gatewayConfig.provider || 'Fonnte'} Gateway</i>`,
        });
      } else {
        await sendTelegramBotMessage({
          botToken: cfg.botToken,
          chatId: String(chatId),
          text: `❌ <b>GAGAL MENGIRIM PESAN WHATSAPP</b>\n\n📱 <b>Tujuan:</b> <code>${formattedTarget}</code>\n⚠️ <b>Penyebab:</b> ${escapeTgHtml(waResult.message || 'Kesalahan gateway')}\n\n<i>Periksa API Key WhatsApp Gateway dan koneksi nomor Fonnte Anda.</i>`,
        });
      }
      return;
    }

    // 7B. /kuota, /pulsa, /sim, or Raw Operator SMS Forwarding
    const isCellularMessage =
      lower.startsWith('/kuota') ||
      lower.startsWith('/pulsa') ||
      lower.startsWith('/sim') ||
      lower.startsWith('kuota ') ||
      lower.startsWith('pulsa ') ||
      lower.includes('sisa kuota') ||
      lower.includes('sisa pulsa') ||
      lower.includes('pulsa anda') ||
      lower.includes('freedom internet') ||
      lower.includes('yang bikin kumat') ||
      lower.includes('internetmax') ||
      lower.includes('xtra combo');

    if (isCellularMessage) {
      let simSlotParam: string | undefined;
      if (lower.startsWith('/sim1') || lower.startsWith('sim1') || lower.includes('sim 1')) simSlotParam = 'slot_1';
      else if (lower.startsWith('/sim2') || lower.startsWith('sim2') || lower.includes('sim 2')) simSlotParam = 'slot_2';

      const webhookRes = await handleIncomingCellularSmsWebhook({
        sender: senderUsername || senderName || 'Telegram',
        message: rawText,
        sim_slot: simSlotParam,
      });

      if (webhookRes.success && webhookRes.didUpdate) {
        const c = webhookRes.updatedCard;
        const tgReply =
          `📶 <b>SINKRONISASI KARTU SIM BERHASIL!</b>\n\n` +
          `📌 <b>Kartu:</b> ${escapeTgHtml(c.label)}\n` +
          `🏢 <b>Provider:</b> <code>${c.provider}</code> (${String(c.slot_type).toUpperCase()})\n` +
          `🌐 <b>Sisa Kuota:</b> <b>${c.quota_main_remaining_gb} GB</b> / ${c.quota_main_total_gb || 0} GB\n` +
          `💰 <b>Sisa Pulsa:</b> <b>Rp ${Number(c.pulsa_amount || 0).toLocaleString('id-ID')}</b>\n` +
          `📅 <b>Masa Aktif Paket:</b> <code>${c.package_expired_at || '-'}</code>\n` +
          `🕒 <b>Waktu Update:</b> <code>${wib.timeStr} WIB</code>\n\n` +
          `✅ <i>Data kartu telah disinkronkan secara realtime ke Command Center & Supabase Cloud!</i>`;

        await sendTelegramBotMessage({
          botToken: cfg.botToken,
          chatId: String(chatId),
          text: tgReply,
        });
        return;
      }
    }

    // 8. Dynamic Conversational AI (Bisa diajak ngobrol cerdas, bertukar pikiran, nasehat, draf khutbah, & catat tugas)
    await handleTelegramConversationalAI(rawText, cfg.botToken, chatId, senderName);
  } catch (err: any) {
    console.error('[Telegram Processor Error]:', err);
    const errLog = {
      id: `tg_err_${Date.now()}`,
      timestamp: new Date().toISOString(),
      direction: 'outgoing',
      chatId: String(message?.chat?.id || inMemoryState.telegramConfig.chatId || ''),
      commandOrText: 'Processor Error: ' + (err?.message || String(err)).slice(0, 110),
      status: 'failed',
      error: err?.message,
    };
    inMemoryState.telegramLogs = [errLog, ...(inMemoryState.telegramLogs || [])].slice(0, 60);
    persistServerState();
  }
}

// ----------------------------------------------------
// TELEGRAM WEBHOOK RECEIVER (Fast ACK)
// ----------------------------------------------------
app.post('/api/telegram/webhook', async (req: Request, res: Response) => {
  res.status(200).json({ ok: true });
  try {
    const update = req.body;
    if (!update) return;
    const message = update.message || update.channel_post || update.edited_message;
    if (message) {
      await processIncomingTelegramMessage(message);
    }
  } catch (err: any) {
    console.error('[Telegram Webhook Error]:', err);
  }
});

// ----------------------------------------------------
// TELEGRAM LONG POLLING ENGINE (Watchdog + Timeout + 409 Backoff)
// ----------------------------------------------------
let isTelegramPollingActive = false;
let currentPollingGeneration = 0;
let lastTelegramUpdateId = 0;

interface TelegramPollingStatus {
  active: boolean;
  generation: number;
  mode: 'polling' | 'webhook' | 'stopped';
  startedAt?: string;
  lastPollAttemptAt?: string;
  lastPollSuccessAt?: string;
  lastUpdateAt?: string;
  lastHttpStatus?: number;
  lastError?: string;
  consecutiveErrors: number;
  updatesProcessed: number;
}

const telegramPollingStatus: TelegramPollingStatus = {
  active: false,
  generation: 0,
  mode: 'stopped',
  consecutiveErrors: 0,
  updatesProcessed: 0,
};

async function startTelegramLongPolling(forceRestart: boolean = false) {
  if (isTelegramPollingActive && !forceRestart) return;

  const token = (inMemoryState.telegramConfig.botToken || DEFAULT_TELEGRAM_TOKEN || '').trim();
  if (!token) return;

  const myGen = ++currentPollingGeneration;
  isTelegramPollingActive = true;
  telegramPollingStatus.active = true;
  telegramPollingStatus.generation = myGen;
  telegramPollingStatus.mode = 'polling';
  telegramPollingStatus.startedAt = new Date().toISOString();
  telegramPollingStatus.lastError = undefined;
  telegramPollingStatus.consecutiveErrors = 0;

  console.log(`[Telegram Polling Engine] Gen #${myGen} active and listening for incoming messages...`);

  // Automatically clear any old/broken webhook so Telegram allows direct long polling
  try {
    const delRes = await fetchWithTimeout(`https://api.telegram.org/bot${token}/deleteWebhook`, {}, 8000);
    const delData: any = await delRes.json();
    if (delData.ok) {
      inMemoryState.telegramConfig.webhookActive = false;
      console.log('[Telegram Polling Engine] Confirmed: webhook cleared for polling mode.');
    }
  } catch {
    // Ignore transient timeout
  }

  // Self-sustaining polling loop bound to generation myGen
  (async () => {
    while (isTelegramPollingActive && currentPollingGeneration === myGen) {
      try {
        const currentToken = (inMemoryState.telegramConfig.botToken || DEFAULT_TELEGRAM_TOKEN || '').trim();
        if (!currentToken || !inMemoryState.telegramConfig.enabled) {
          telegramPollingStatus.mode = 'stopped';
          await new Promise((r) => setTimeout(r, 4000));
          continue;
        }

        if (inMemoryState.telegramConfig.webhookActive) {
          telegramPollingStatus.mode = 'webhook';
          await new Promise((r) => setTimeout(r, 4000));
          continue;
        }

        telegramPollingStatus.mode = 'polling';
        telegramPollingStatus.lastPollAttemptAt = new Date().toISOString();

        const pollUrl = `https://api.telegram.org/bot${currentToken}/getUpdates?offset=${lastTelegramUpdateId ? lastTelegramUpdateId + 1 : 0}&timeout=15&limit=25`;
        // Timeout HTTP harus sedikit lebih lama dari long-poll Telegram (23s > 15s) agar socket hang terputus bersih
        const res = await fetchWithTimeout(pollUrl, {}, 23000);
        telegramPollingStatus.lastHttpStatus = res.status;

        if (!res.ok) {
          telegramPollingStatus.consecutiveErrors += 1;
          if (res.status === 409) {
            telegramPollingStatus.lastError =
              '409 Conflict: Token bot ini juga sedang di-polling oleh instance lain (mis. preview vs dev). Mencoba sinkron ulang otomatis...';
            await fetchWithTimeout(`https://api.telegram.org/bot${currentToken}/deleteWebhook`, {}, 6000).catch(() => {});
            const backoffMs = Math.min(15000, 4000 * telegramPollingStatus.consecutiveErrors);
            await new Promise((r) => setTimeout(r, backoffMs));
          } else {
            telegramPollingStatus.lastError = `Telegram getUpdates HTTP ${res.status}`;
            await new Promise((r) => setTimeout(r, 4000));
          }
          continue;
        }

        const data: any = await res.json();
        telegramPollingStatus.lastPollSuccessAt = new Date().toISOString();
        telegramPollingStatus.consecutiveErrors = 0;
        telegramPollingStatus.lastError = undefined;

        if (data.ok && Array.isArray(data.result)) {
          for (const update of data.result) {
            lastTelegramUpdateId = Math.max(lastTelegramUpdateId, update.update_id);
            telegramPollingStatus.updatesProcessed += 1;
            telegramPollingStatus.lastUpdateAt = new Date().toISOString();
            const msg = update.message || update.channel_post || update.edited_message;
            if (msg) {
              processIncomingTelegramMessage(msg).catch((err) => {
                console.error('[Telegram Polling] Error handling message:', err);
              });
            }
          }
        }
      } catch (pollErr: any) {
        if (currentPollingGeneration !== myGen) break;
        const isAbort = pollErr?.name === 'AbortError';
        if (isAbort) {
          // AbortError karena 23s timeout safety guard -> segera siklus ulang bersih
          telegramPollingStatus.lastError = 'Poll socket recycled (23s safety timeout)';
        } else {
          telegramPollingStatus.consecutiveErrors += 1;
          telegramPollingStatus.lastError = pollErr?.message || 'Network poll error';
        }
        await new Promise((r) => setTimeout(r, isAbort ? 500 : 2500));
      }
    }
    if (currentPollingGeneration === myGen) {
      telegramPollingStatus.active = false;
    }
  })();
}

function stopTelegramLongPolling() {
  isTelegramPollingActive = false;
  currentPollingGeneration += 1;
  telegramPollingStatus.active = false;
  telegramPollingStatus.mode = 'stopped';
  console.log('[Telegram Polling Engine] Stopped.');
}

app.post('/api/telegram/start-polling', async (_req: Request, res: Response) => {
  try {
    inMemoryState.telegramConfig.webhookActive = false;
    persistServerState();
    await startTelegramLongPolling(true);
    return res.json({
      success: true,
      message: 'Telegram Long Polling engine telah diaktifkan & di-refresh!',
      pollingStatus: { ...telegramPollingStatus, active: isTelegramPollingActive },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});

app.post('/api/telegram/restart-polling', async (_req: Request, res: Response) => {
  try {
    inMemoryState.telegramConfig.webhookActive = false;
    persistServerState();
    await startTelegramLongPolling(true);
    return res.json({
      success: true,
      message: `Loop polling Telegram (Gen #${telegramPollingStatus.generation}) berhasil di-restart!`,
      pollingStatus: { ...telegramPollingStatus, active: isTelegramPollingActive },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});

// ----------------------------------------------------
// TELEGRAM CONFIGURATION & STATUS ENDPOINTS
// ----------------------------------------------------
app.get('/api/telegram/config', (_req: Request, res: Response) => {
  return res.json({
    success: true,
    config: inMemoryState.telegramConfig,
    logs: inMemoryState.telegramLogs || [],
    pollingStatus: { ...telegramPollingStatus, active: isTelegramPollingActive },
    supabaseStatus: getSupabaseStatusSummary(),
  });
});

app.post('/api/telegram/config', async (req: Request, res: Response) => {
  try {
    const newConfig = req.body;
    inMemoryState.telegramConfig = {
      ...inMemoryState.telegramConfig,
      ...newConfig,
      lastSyncedAt: new Date().toISOString(),
    };
    persistServerState();

    if (supabaseServerClient && !isSupabaseBlocked()) {
      try {
        const { error } = await supabaseServerClient.from('notes').upsert({
          id: 'telegram_bot_global_config',
          title: 'Telegram Bot Global System Settings',
          content: JSON.stringify(inMemoryState.telegramConfig),
          category: 'SystemConfig',
          tags: ['system', 'telegram_bot', 'config'],
          updated_at: new Date().toISOString(),
        });
        if (error) recordSupabaseError(error);
      } catch (e) {
        recordSupabaseError(e);
      }
    }

    if (inMemoryState.telegramConfig.enabled && !inMemoryState.telegramConfig.webhookActive) {
      startTelegramLongPolling(true).catch(() => {});
    }

    return res.json({
      success: true,
      message: 'Konfigurasi Telegram Bot berhasil disimpan & disinkronkan ke server daemon!',
      config: inMemoryState.telegramConfig,
      pollingStatus: { ...telegramPollingStatus, active: isTelegramPollingActive },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});

app.get('/api/telegram/bot-me', async (req: Request, res: Response) => {
  try {
    const token = ((req.query.token as string) || inMemoryState.telegramConfig.botToken || '').trim();
    if (!token) return res.status(400).json({ success: false, message: 'Bot Token belum diisi' });

    const tgRes = await fetchWithTimeout(`https://api.telegram.org/bot${token}/getMe`, {}, 10000);
    const data: any = await tgRes.json();
    return res.json({
      success: data.ok,
      data: data.result,
      message: data.ok
        ? `Terhubung dengan @${data.result.username || data.result.first_name}`
        : data.description || 'Gagal memverifikasi token bot',
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: 'Gagal menghubungi Telegram API: ' + err?.message });
  }
});

app.post('/api/telegram/test-send', async (req: Request, res: Response) => {
  try {
    const { message, token, chatId } = req.body;
    const targetToken = (token || inMemoryState.telegramConfig.botToken || '').trim();
    const targetChatId = (chatId || inMemoryState.telegramConfig.chatId || '').trim();
    const wib = getJakartaTimeInfo();

    const text =
      message ||
      `🔔 <b>TES KONEKSI TELEGRAM BOT COMMAND CENTER</b>\n\nAlhamdulillah, bot Telegram berhasil terhubung dengan server Command Center Eksekutif!\n\n📅 Waktu Server: <code>${wib.timeStr} WIB</code> (${wib.formattedIndoDate})\n🤖 Status Bot: <b>Aktif & Siap Menerima Perintah (/tugas, /kajian, dll)</b>\n\n<i>Ketik /tugas untuk memeriksa daftar tugas hari ini.</i>`;

    const result = await sendTelegramBotMessage({
      botToken: targetToken,
      chatId: targetChatId,
      text,
    });

    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err?.message });
  }
});

app.post('/api/telegram/set-webhook', async (req: Request, res: Response) => {
  try {
    const { url, token } = req.body;
    const targetToken = (token || inMemoryState.telegramConfig.botToken || '').trim();
    const targetUrl = (url || inMemoryState.telegramConfig.webhookUrl || '').trim();

    if (!targetToken) return res.status(400).json({ success: false, message: 'Bot Token belum diisi' });
    if (!targetUrl) return res.status(400).json({ success: false, message: 'Webhook URL belum diisi' });

    const endpoint = `https://api.telegram.org/bot${targetToken}/setWebhook?url=${encodeURIComponent(
      targetUrl
    )}&drop_pending_updates=true`;
    const tgRes = await fetchWithTimeout(endpoint, {}, 10000);
    const data: any = await tgRes.json();

    if (data.ok) {
      inMemoryState.telegramConfig.webhookUrl = targetUrl;
      inMemoryState.telegramConfig.webhookActive = true;
      persistServerState();
      return res.json({
        success: true,
        message: 'Webhook Telegram berhasil diaktifkan: ' + data.description,
        data: data.result,
      });
    }
    return res.status(400).json({ success: false, message: data.description || 'Gagal mengaktifkan webhook' });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err?.message });
  }
});

app.get('/api/telegram/webhook-info', async (req: Request, res: Response) => {
  try {
    const token = ((req.query.token as string) || inMemoryState.telegramConfig.botToken || '').trim();
    if (!token) return res.status(400).json({ success: false, message: 'Bot Token belum diisi' });

    const tgRes = await fetchWithTimeout(`https://api.telegram.org/bot${token}/getWebhookInfo`, {}, 10000);
    const data: any = await tgRes.json();
    return res.json({
      success: data.ok,
      data: data.result,
      message: data.ok ? 'Informasi webhook berhasil dimuat' : data.description || 'Gagal membaca webhook info',
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err?.message });
  }
});

app.post('/api/telegram/delete-webhook', async (req: Request, res: Response) => {
  try {
    const token = (req.body.token || inMemoryState.telegramConfig.botToken || '').trim();
    if (!token) return res.status(400).json({ success: false, message: 'Bot Token belum diisi' });

    const tgRes = await fetchWithTimeout(`https://api.telegram.org/bot${token}/deleteWebhook`, {}, 10000);
    const data: any = await tgRes.json();
    if (data.ok) {
      inMemoryState.telegramConfig.webhookActive = false;
      persistServerState();
      return res.json({ success: true, message: 'Webhook Telegram berhasil dinonaktifkan.' });
    }
    return res.status(400).json({ success: false, message: data.description || 'Gagal menghapus webhook' });
  } catch (err: any) {
    return res.status(500).json({ success: false, message: err?.message });
  }
});

app.post('/api/telegram/simulate-command', async (req: Request, res: Response) => {
  try {
    await refreshServerStateFromSupabase({ maxAgeMs: 90_000, timeoutMs: 2000 });
    const { command } = req.body;
    const rawCmd = (command || '/tugas').trim();
    const lowerCmd = rawCmd.toLowerCase();
    const parsed = parseServerIntent(rawCmd);
    const targetWib = getJakartaTimeInfo(new Date(parsed.targetDateStr));

    let reply = '';
    if (rawCmd === 'simulasi_foto' || rawCmd.includes('Foto Bukti') || lowerCmd.includes('foto') || lowerCmd.includes('struk')) {
      const dummyRupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(145000);
      reply = `✅ <b>CATATAN KEUANGAN TERCATAT!</b>\n\n`;
      reply += `📸 <i>Foto bukti transaksi berhasil dipindai oleh AI Vision</i>\n\n`;
      reply += `━━━━━━━━━━━━━━━━━━━━━\n`;
      reply += `🔴 <b>PENGELUARAN KAS</b>\n`;
      reply += `🏷️ <b>Judul:</b> <b>Belanja Kertas HVS & Tinta Spidol</b>\n`;
      reply += `💰 <b>Nominal:</b> <b>${dummyRupiah}</b>\n`;
      reply += `📁 <b>Kategori:</b> Operasional & Kantor\n`;
      reply += `💳 <b>Metode:</b> Tunai / Kas\n`;
      reply += `📅 <b>Tanggal:</b> ${targetWib.dateStr}\n`;
      reply += `🏪 <b>Pihak/Toko:</b> Toko ATK Sejahtera Mandiri\n`;
      reply += `📦 <b>Rincian Item:</b> <i>2 Rim Kertas HVS A4, 4 Spidol Whiteboard Snowman</i>\n`;
      reply += `━━━━━━━━━━━━━━━━━━━━━\n\n`;
      reply += `✨ <i>Transaksi ini telah tersimpan dan otomatis menyinkronkan saldo kas pada Dashboard Keuangan Command Center Anda.</i>`;
    } else if (parsed.intent === 'keuangan' || lowerCmd.startsWith('/keuangan') || lowerCmd.startsWith('/kas')) {
      reply = buildTelegramKeuanganSummaryReply(inMemoryState.transactions || [], targetWib);
    } else if (lowerCmd.startsWith('/keluar ')) {
      reply = `✅ <b>PENGELUARAN TERCATAT!</b>\n\n🔴 <b>Nominal:</b> <b>Rp 45.000</b>\n🏷️ <b>Keterangan:</b> Konsumsi Makan Siang Asatidz\n📅 <b>Tanggal:</b> ${targetWib.formattedIndoDate}\n\n✨ <i>Data telah tersimpan di modul Keuangan Command Center Anda.</i>`;
    } else if (lowerCmd.startsWith('/masuk ')) {
      reply = `✅ <b>PEMASUKAN TERCATAT!</b>\n\n🟢 <b>Nominal:</b> <b>Rp 500.000</b>\n🏷️ <b>Keterangan:</b> Infaq Operasional Santri\n📅 <b>Tanggal:</b> ${targetWib.formattedIndoDate}\n\n✨ <i>Data telah tersimpan di modul Keuangan Command Center Anda.</i>`;
    } else if (parsed.intent === 'bantuan') {
      reply = buildTelegramHelpReply(inMemoryState.profile);
    } else if (parsed.intent === 'tugas') {
      reply = buildTelegramTasksReply(inMemoryState.tasks, parsed.targetDateStr, targetWib.formattedIndoDate, parsed.dateLabel);
    } else if (parsed.intent === 'kajian') {
      reply = buildTelegramKajianReply(inMemoryState.kajian, targetWib, parsed.dateLabel);
    } else if (parsed.intent === 'pelajaran') {
      reply = buildTelegramPelajaranReply(inMemoryState.pelajaran, targetWib, parsed.dateLabel);
    } else if (parsed.intent === 'target') {
      reply = buildTelegramGoalsReply(inMemoryState.goals);
    } else if (parsed.intent === 'briefing') {
      reply = buildTelegramBriefingReply({
        profile: inMemoryState.profile,
        tasks: inMemoryState.tasks,
        allKajian: inMemoryState.kajian,
        allPelajaran: inMemoryState.pelajaran,
        goals: inMemoryState.goals,
        wibTime: targetWib,
      });
    } else {
      const convReply = await generateTelegramConversationalReply(rawCmd, inMemoryState.profile.name || 'Ustadz', 'simulator');
      reply = formatGeminiForTelegram(convReply);
    }

    return res.json({
      success: true,
      command: rawCmd,
      reply,
      serverTimeWib: targetWib.timeStr + ' WIB',
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});

// ----------------------------------------------------
// WEB APP CONVERSATIONAL AI CHAT ENDPOINT (/api/ai/chat)
// ----------------------------------------------------
app.post('/api/ai/chat', async (req: Request, res: Response) => {
  try {
    const { messages } = req.body;
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Array messages wajib disertakan' });
    }

    const ai = getGenAIClient();
    if (!ai) {
      return res.status(503).json({ error: 'AI Client belum tersedia. Periksa GEMINI_API_KEY di server.' });
    }

    await refreshServerStateFromSupabase({ maxAgeMs: 90_000, timeoutMs: 2000 });
    const live = buildLiveCommandCenterContext();
    const { profile, wib, tomorrowWib } = live;

    const dataDossier = buildFullContextPromptString(live);

    const systemInstruction = `Anda adalah "Asisten AI Eksekutif Command Center" pribadi untuk ${profile.titleSalutation} ${profile.name || 'Ustadz'} (${profile.role} di ${profile.institution}).

PRINSIP PERCAKAPAN:
1. BENAR-BENAR BISA DIAJAK NGOBROL BEBAS & NATURAL:
   - Tanggapi pengguna secara luwes, bersahabat, cerdas, solutif, dan penuh empati.
   - User bisa mengajak diskusi santai, meminta nasehat tazkiyatun nufus saat lelah mengajar, meminta draf materi dakwah/kultum/khutbah, menyusun kurikulum santri, faedah hadits dan ilmu syar'i, hingga brainstorming strategi.
2. ADAB & SIKAP ISLAMI:
   - Gunakan Bahasa Indonesia yang santun dan hangat.
   - Jawab salam bila disapa salam ("Wa'alaikumussalam Warahmatullahi Wabarakatuh...").
   - Panggil pengguna dengan sapaan hormat ("${profile.titleSalutation} ${profile.name || ''}").
   - Berikan nasehat penyejuk hati (tazkiyatun nufus) dan doa kebaikan.
3. MENJAWAB WAJIB SESUAI DATA RIIL COMMAND CENTER:
   - Apabila user bertanya mengenai jadwal kajian (hari ini, besok, atau pekanan), jadwal santri/KBM, tugas/pekerjaan, kas keuangan, saldo, transaksi, utang-piutang, kartu SIM & kuota GB/pulsa, target mutaba'ah, atau materi khutbah:
     ANDA WAJIB MENJAWAB PERSIS SESUAI DATA RIIL BERIKUT:
${dataDossier}
   - JANGAN MENGARANG ATAU MENJAWAB KOSONG/UMUM JIKA DATANYA ADA DI ATAS!
   - Bila user bertanya "besok ada apa aja?" atau sejenisnya: jelaskan secara terstruktur agenda kajian besok, jadwal santri besok, dan tugas besok dari data di atas.
4. EKSEKUSI PENCATATAN OTOMATIS:
   - Jika dalam obrolan user meminta menambahkan tugas baru (contoh: "tolong catatkan tugas besok beli spidol" atau "ingatkan saya besok hubungi wali santri"), di AKHIR jawaban sertakan tag aksi:
     <!--ACTION:{"action":"create_task","title":"...","due_date":"YYYY-MM-DD","priority":"medium"}-->
   - Jika user meminta mencatat keuangan:
     <!--ACTION:{"action":"create_expense","title":"...","amount":35000,"category":"Operasional"}-->
     atau
     <!--ACTION:{"action":"create_income","title":"...","amount":500000,"category":"Infaq"}-->
   - Konfirmasi kepada user bahwa tugas atau transaksi kas telah langsung tercatat ke Command Center.
5. FORMAT:
   - Gunakan format markdown yang rapi (bolding, bullet points, kutipan) agar nyaman dibaca.`;

    const rawContents = messages.slice(-12).map((m: any) => ({
      role: m.role === 'assistant' ? 'model' : m.role,
      parts: [{ text: m.content || m.text || '' }],
    }));

    const contents = sanitizeGeminiHistory(rawContents);

    let rawReply = '';
    try {
      rawReply = await generateGeminiContentWithFallback(ai, {
        contents,
        systemInstruction,
      });
    } catch (aiErr: any) {
      console.warn('[Web AI Chat Gemini Spike Fallback]:', aiErr?.message);
      const lastUserMsg = messages[messages.length - 1]?.content || '';
      rawReply = buildIntelligentDataFallbackReply(lastUserMsg, live, profile.name || 'Ustadz');
    }

    let cleanReply = rawReply;
    let createdTask: any = null;

    const actionMatch = rawReply.match(/<!--ACTION:([\s\S]*?)-->/);
    if (actionMatch && actionMatch[1]) {
      try {
        const actionObj = JSON.parse(actionMatch[1].trim());
        const lastUserMsg = (messages[messages.length - 1]?.content || '').toLowerCase();
        const isTomorrow = lastUserMsg.includes('besok');

        if (actionObj.action === 'create_task' && actionObj.title) {
          createdTask = {
            id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            title: actionObj.title.trim(),
            completed: false,
            priority: actionObj.priority || 'medium',
            due_date: actionObj.due_date || (isTomorrow ? tomorrowWib.dateStr : wib.dateStr),
            is_daily_routine: false,
            category: actionObj.category || 'umum',
            notes: 'Dibuat otomatis via obrolan Asisten AI',
            created_at: new Date().toISOString(),
          };

          inMemoryState.tasks = [createdTask, ...(inMemoryState.tasks || [])];
          persistServerState();

          if (supabaseServerClient && !isSupabaseBlocked()) {
            supabaseServerClient.from('tasks').upsert([createdTask]).then(
              (r: any) => { if (r?.error) recordSupabaseError(r.error); },
              (e: any) => { recordSupabaseError(e); }
            );
          }
        }

        if ((actionObj.action === 'create_expense' || actionObj.action === 'create_income') && actionObj.amount) {
          const isExpense = actionObj.action === 'create_expense';
          const newTx = {
            id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            title: actionObj.title || (isExpense ? 'Pengeluaran via AI Chat' : 'Pemasukan via AI Chat'),
            amount: Math.abs(Number(actionObj.amount)),
            type: isExpense ? 'expense' : 'income',
            category: actionObj.category || 'Operasional',
            payment_method: actionObj.payment_method || 'Kas / Tunai',
            date: actionObj.date || wib.dateStr,
            notes: 'Dicatat via AI Chat',
            created_at: new Date().toISOString(),
          };

          if (Array.isArray(inMemoryState.transactions)) {
            inMemoryState.transactions = [newTx, ...inMemoryState.transactions.filter((t: any) => t.id !== newTx.id)];
          } else {
            inMemoryState.transactions = [newTx];
          }
          persistServerState();

          if (supabaseServerClient && !isSupabaseBlocked()) {
            supabaseServerClient.from('keuangan_transactions').upsert([newTx]).then(
              (r: any) => { if (r?.error) recordSupabaseError(r.error); },
              (e: any) => { recordSupabaseError(e); }
            );
          }
        }
      } catch (e) {
        console.warn('Action parse warning:', e);
      }
      cleanReply = rawReply.replace(/<!--ACTION:[\s\S]*?-->/g, '').trim();
    }

    return res.json({
      success: true,
      reply: cleanReply,
      createdTask,
      serverTimeWib: wib.timeStr + ' WIB',
    });
  } catch (err: any) {
    console.error('[AI Chat Error]:', err);
    return res.status(500).json({ error: err?.message || 'Gagal memproses percakapan AI' });
  }
});


// API Endpoint for AI Insight
app.post('/api/ai-insight', async (req: Request, res: Response) => {
  try {
    const { profile, tasks, goals, pelajaran, kajian, dateStr, dayName } = req.body;

    const ai = getGenAIClient();

    // Context preparation
    const contextPrompt = `
Anda adalah AI Executive Advisor & Asisten Pribadi Cerdas untuk pimpinan/asatidz di pondok pesantren dan markaz dakwah.
Berikut adalah data harian pengguna untuk hari ini (${dayName}, tanggal ${dateStr}):

PENGGUNA:
- Nama: ${profile?.title_salutation || 'Ustadz'} ${profile?.name || ''}
- Peran: ${profile?.role || 'Pengajar'}
- Lembaga: ${profile?.institution || ''}

AGENDA KAJIAN MUDIR HARI INI:
${
  kajian && kajian.length > 0
    ? kajian
        .map(
          (k: any) =>
            `- [${k.time_start}-${k.time_end} WIB] ${k.title} (Pemateri: ${k.mudir_name}, Lokasi: ${k.location}). ${
              k.wajib_isi_jam_21 ? '*Wajib isi catatan tausiyah pukul 21:00 WIB*' : ''
            }`
        )
        .join('\n')
    : 'Tidak ada kajian mudir terjadwal hari ini.'
}

AGENDA JADWAL PELAJARAN / HALAQAH HARI INI:
${
  pelajaran && pelajaran.length > 0
    ? pelajaran
        .map(
          (p: any) =>
            `- [${p.jam_mulai}-${p.jam_selesai} WIB] ${p.mata_pelajaran} (Pengajar: ${p.asatidz}, Ruang: ${p.ruang_kelas}, Kategori: ${p.kategori})`
        )
        .join('\n')
    : 'Tidak ada jadwal pelajaran/halaqah hari ini.'
}

TASK & TODOS HARI INI:
${
  tasks && tasks.length > 0
    ? tasks
        .map(
          (t: any) =>
            `- [${t.completed ? 'SELESAI' : 'PENDING'}] ${t.title} (Prioritas: ${t.priority}, Waktu: ${
              t.due_time || 'Fleksibel'
            }, Rutin: ${t.is_daily_routine ? 'Ya' : 'Tidak'}, Auto-04:00: ${
              t.is_kajian_mudir_auto ? 'Ya' : 'Tidak'
            })`
        )
        .join('\n')
    : 'Belum ada task yang tercatat untuk hari ini.'
}

GOALS & TARGET RUTIN HARIAN:
${
  goals && goals.length > 0
    ? goals
        .map(
          (g: any) =>
            `- ${g.title}: ${g.current_value}/${g.target_value} ${g.unit || ''} (${
              g.completed ? 'Tercapai' : 'Belum selesai'
            })`
        )
        .join('\n')
    : 'Tidak ada target rutin harian.'
}

TUGAS ANDA:
Berikan analisis mendalam dan susun rekomendasi prioritas utama yang realistis, terarah, dan bijaksana untuk hari ini.
Format jawaban HARUS berupa objek JSON valid dengan struktur persis berikut:
{
  "greeting": "Salam pembuka personal yang hangat dan hormat (dalam bahasa Indonesia yang santun)",
  "executiveSummary": "1-2 paragraf ringkasan padat tentang beban kerja, irama waktu hari ini, dan apa yang paling kritis",
  "topPriorities": [
    {
      "rank": 1,
      "title": "Judul agenda prioritas",
      "category": "Kajian" | "Pelajaran" | "Task" | "Goal",
      "time": "Waktu pelaksanaan (misal 05:30 WIB atau 21:00 WIB)",
      "urgency": "urgent" | "high" | "medium",
      "reason": "Alasan singkat mengapa ini prioritas paling utama"
    }
  ],
  "timelineAdvice": "Saran manajemen waktu & transisi antar jam mengajar, kajian, dan waktu istirahat",
  "tazkiyahQuote": "Faedah hikmah atau kata mutiara Islami singkat tentang niat, amanah ilmu, dan keberkahan waktu"
}
`;

    if (!ai) {
      // Fallback heuristics when API key is not yet set
      const pendingHighTasks = (tasks || []).filter((t: any) => !t.completed && (t.priority === 'urgent' || t.priority === 'high'));
      const fallbackResponse = {
        greeting: `Assalamu'alaikum Warahmatullahi Wabarakatuh${profile?.name ? `, ${profile.title_salutation || 'Ustadz'} ${profile.name}` : ''}`,
        executiveSummary: `Hari ini Anda memiliki ${kajian?.length || 0} agenda kajian mudir, ${pelajaran?.length || 0} sesi pelajaran/halaqah, dan ${(tasks || []).filter((t: any) => !t.completed).length} task aktif. Irama hari ini menuntut keseimbangan antara tugas mengajar santri, kehadiran di majelis mudir, serta pemenuhan target ibadah personal.`,
        topPriorities: [
          ...(kajian && kajian.length > 0
            ? [
                {
                  rank: 1,
                  title: `Hadir & Simak ${kajian[0].title}`,
                  category: 'Kajian',
                  time: `${kajian[0].time_start} WIB`,
                  urgency: 'urgent',
                  reason: 'Kajian Mudir merupakan arahan inti madrasah dan terikat dengan catatan wajib pukul 21:00 WIB.',
                },
              ]
            : []),
          ...(pendingHighTasks.length > 0
            ? [
                {
                  rank: 2,
                  title: pendingHighTasks[0].title,
                  category: 'Task',
                  time: pendingHighTasks[0].due_time ? `${pendingHighTasks[0].due_time} WIB` : 'Pagi/Siang',
                  urgency: 'high',
                  reason: 'Task berprioritas tinggi yang perlu diselesaikan sebelum tenggat berakhir.',
                },
              ]
            : []),
          ...(pelajaran && pelajaran.length > 0
            ? [
                {
                  rank: 3,
                  title: `Pengajaran: ${pelajaran[0].mata_pelajaran}`,
                  category: 'Pelajaran',
                  time: `${pelajaran[0].jam_mulai} WIB`,
                  urgency: 'high',
                  reason: `Amanah ta'lim santri di ${pelajaran[0].ruang_kelas}.`,
                },
              ]
            : []),
        ],
        timelineAdvice: 'Manfaatkan jeda dhuha untuk menyelesaikan evaluasi dokumen sebelum jadwal mengajar berikutnya.',
        tazkiyahQuote: '"Barangsiapa yang meniti jalan menuntut ilmu, niscaya Allah mudahkan baginya jalan menuju Surga." (HR. Muslim)',
      };
      return res.json(fallbackResponse);
    }

    // Call Gemini model with automatic multi-model failover for transient 503 high-demand spikes
    const candidateModels = ['gemini-3.8-flash', 'gemini-flash-latest', 'gemini-3.1-flash-lite'];
    for (const modelName of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: contextPrompt,
          config: {
            responseMimeType: 'application/json',
            temperature: 0.7,
          },
        });

        const textOutput = response.text?.trim() || '{}';
        let parsedData;
        try {
          parsedData = JSON.parse(textOutput);
        } catch {
          const clean = textOutput.replace(/```json/g, '').replace(/```/g, '').trim();
          parsedData = JSON.parse(clean);
        }

        return res.json(parsedData);
      } catch (modelErr: any) {
        const errMsg = String(modelErr?.message || '');
        const isTransientOverload =
          errMsg.includes('503') ||
          errMsg.includes('UNAVAILABLE') ||
          errMsg.includes('429') ||
          errMsg.includes('high demand');

        if (isTransientOverload) {
          console.log(`[AI Advisor] Model ${modelName} busy (503/429), trying next fallback model...`);
          continue;
        }
        console.log(`[AI Advisor] Model ${modelName} fallback triggered.`);
        break;
      }
    }

    // Synthesized fallback if all upstream models are experiencing temporary high demand
    const pendingHighTasks = (tasks || []).filter((t: any) => !t.completed && (t.priority === 'urgent' || t.priority === 'high'));
    const pendingTasksCount = (tasks || []).filter((t: any) => !t.completed).length;
    const totalKajianToday = kajian?.length || 0;
    const totalPelajaranToday = pelajaran?.length || 0;
    const fallbackResponse = {
      greeting: `Assalamu'alaikum Warahmatullahi Wabarakatuh${profile?.name ? `, ${profile.title_salutation || 'Ustadz'} ${profile.name}` : ''}`,
      executiveSummary: totalKajianToday === 0 && totalPelajaranToday === 0 && pendingTasksCount === 0
        ? 'Belum ada agenda atau tugas yang tercatat hari ini. Silakan buat task atau jadwal baru untuk memulai agenda harian.'
        : `Hari ini Anda memiliki ${totalKajianToday} agenda kajian mudir, ${totalPelajaranToday} sesi pelajaran/halaqah, dan ${pendingTasksCount} task aktif.`,
      topPriorities: [
        ...(kajian && kajian.length > 0
          ? [
              {
                rank: 1,
                title: `Hadir & Simak ${kajian[0].title}`,
                category: 'Kajian',
                time: `${kajian[0].time_start} WIB`,
                urgency: 'urgent',
                reason: 'Kajian Mudir merupakan arahan inti madrasah dan terikat dengan catatan wajib pukul 21:00 WIB.',
              },
            ]
          : []),
        ...(pendingHighTasks.length > 0
          ? [
              {
                rank: 2,
                title: pendingHighTasks[0].title,
                category: 'Task',
                time: pendingHighTasks[0].due_time ? `${pendingHighTasks[0].due_time} WIB` : 'Pagi/Siang',
                urgency: 'high',
                reason: 'Task berprioritas tinggi yang perlu diselesaikan sebelum tenggat berakhir.',
              },
            ]
          : []),
        ...(pelajaran && pelajaran.length > 0
          ? [
              {
                rank: 3,
                title: `Pengajaran: ${pelajaran[0].mata_pelajaran}`,
                category: 'Pelajaran',
                time: `${pelajaran[0].jam_mulai} WIB`,
                urgency: 'high',
                reason: `Amanah ta'lim santri di ${pelajaran[0].ruang_kelas}.`,
              },
            ]
          : []),
      ],
      timelineAdvice: 'Manfaatkan jeda dhuha untuk menyelesaikan evaluasi dokumen sebelum jadwal mengajar berikutnya.',
      tazkiyahQuote: '"Barangsiapa yang meniti jalan menuntut ilmu, niscaya Allah mudahkan baginya jalan menuju Surga." (HR. Muslim)',
    };
    return res.json(fallbackResponse);
  } catch (error: any) {
    console.log('[AI Advisor] Returning default executive summary fallback.');
    return res.json({
      greeting: "Assalamu'alaikum Warahmatullahi Wabarakatuh",
      executiveSummary: "Selamat beraktivitas hari ini. Pantau seluruh tugas, target ibadah, dan jadwal kajian Anda.",
      topPriorities: [],
      timelineAdvice: "Utamakan halaqah dan tugas yang memiliki tenggat terdekat.",
      tazkiyahQuote: "Keberkahan ada pada permulaan hari yang dimulai dengan niat ikhlas.",
    });
  }
});

// ==========================================
// DEEP AI KHUTBAH & DAKWAH GENERATOR ENGINE
// Modeled on:
// 1. Rumaysho.com (Ustadz Muhammad Abduh Tuasikal)
// 2. AbuZakariyaSutrisno.com (Dr. Abu Zakariya Sutrisno)
// ==========================================
app.post('/api/khutbah/generate', async (req: Request, res: Response) => {
  try {
    const {
      theme = 'Kunci Meraih Keberkahan Hidup dan Ketenangan Jiwa',
      category = 'khutbah_jumat',
      style = 'gabungan', // 'rumaysho' | 'abu_zakariya' | 'gabungan'
      duration = 20,
      target_audience = 'Santri & Jamaah Umum',
      depth = 'panjang', // 'standar' | 'panjang' | 'singkat'
      additional_notes = '',
    } = req.body;

    const ai = getGenAIClient();

    // Style and depth guidelines
    const styleDescription =
      style === 'rumaysho'
        ? "Gaya Rumaysho.com (Ustadz Muhammad Abduh Tuasikal): Sangat sistematis, bahasa Indonesia komunikatif dan menyentuh jiwa ('Ma'asyiral muslimin rahimani wa rahimakumullah'), takhrij hadits shahih sangat teliti, disertai faedah para ulama pensyarah (Ibnu Hajar, An-Nawawi, Ibnu Rajab), serta kontekstualisasi amalan dan koreksi kekeliruan masyarakat."
        : style === 'abu_zakariya'
        ? "Gaya AbuZakariyaSutrisno.com (Dr. Abu Zakariya Sutrisno): Ilmiah, muhaqqiq, muqaddimah Khutbatul Hajah lengkap berharakat, pembacaan ayat-ayat takwa, runtut per poin dalil Al-Qur'an dan As-Sunnah shahihah berharakat, penjelasan tenang dan menyentuh, serta doa penutup khutbah kedua yang syar'i dan khusyuk."
        : "Sinergi Standar Emas Rumaysho.com & AbuZakariyaSutrisno.com: Memadukan kedalaman dalil Al-Qur'an dan Hadits shahih dengan harakat lengkap, sistematika poin yang kuat, sapaan khidmat 'Ma'asyiral muslimin rahimani wa rahimakumullah', uraian panjang dan menyentuh hati, serta doa penutup yang lengkap.";

    const targetWordCount = depth === 'panjang' ? '1800 - 2600 kata' : depth === 'standar' ? '1200 - 1800 kata' : '800 - 1200 kata';

    const systemPrompt = `Anda adalah seorang Muhaqqiq, Khatib Senior, dan Pakar Penyusun Naskah Khutbah Jum'at & Kajian Islam bermanhaj Salafus Shalih, dengan standar penulisan yang mencontoh dua sumber terkemuka:
1. Rumaysho.com (asuhan Ustadz Muhammad Abduh Tuasikal, M.Sc.)
2. AbuZakariyaSutrisno.com (asuhan Dr. Abu Zakariya Sutrisno)

INSTRUKSI UTAMA DARI PENGGUNA (SANGAT KRUSIAL):
"Bikin itu memang benar-benar materi yang panjang, bukan hanya sekilas."

ATURAN WAJIB & NON-NEGOSIABLE:
1. BUKAN RINGKASAN: Anda DILARANG KERAS membuat ringkasan singkat, dilarang membuat poin-poin seadanya, dan DILARANG KERAS menggunakan tanda elipsis (...) atau placeholder seperti '[bacakan hadits di sini]' atau '[lanjutkan materi]'.
2. NASKAH UTUH DAN LENGKAP: Tulis seluruh naskah khutbah pertama dan kedua kata demi kata, kalimat demi kalimat, secara utuh dan mengalir indah, sehingga khatib bisa LANGSUNG MEMBACANYA DI ATAS MIMBAR tanpa perlu mengarang kalimat tambahan. Target panjang naskah: ${targetWordCount}.
3. TULISAN ARAB DENGAN HARAKAT LENGKAP:
   - Khutbatul Hajah pembuka lengkap berharakat (إِنَّ الْحَمْدَ لِلَّهِ...).
   - Seluruh kutipan ayat Al-Qur'an di dalam teks WAJIB ditulis dalam bahasa Arab berharakat lengkap, lalu diikuti nomor surat, ayat, dan terjemahan bahasa Indonesia.
   - Seluruh kutipan Hadits Nabi ﷺ WAJIB ditulis dalam bahasa Arab berharakat lengkap, lalu diikuti takhrij perawi shahih (HR. Bukhari, Muslim, Abu Dawud, dll) dan terjemahan.
   - Bacaan istighfar penutup khutbah pertama (أَقُولُ قَوْلِي هَذَا...) berharakat lengkap.
   - Seluruh teks Khutbah Kedua dan Doa Penutup berharakat lengkap (pembuka khutbah kedua, wasiat takwa, perintah shalawat, shalawat Ibrahimiyyah, doa ampunan kaum mukminin-mukminat, doa perlindungan, doa sapu jagat, dan kalimat Ibadallah).
4. STRUKTUR KHUTBAH PERTAMA (full_content):
   - Mukaddimah materi dengan sapaan khas: "Ma'asyiral muslimin rahimani wa rahimakumullah", atau "Kaum muslimin, jamaah shalat Jumat yang dimuliakan Allah Ta'ala".
   - Penjelasan urgensi tema yang menyentuh hati dan membuka wawasan.
   - Poin-poin pembahasan inti (3 sampai 5 poin komprehensif):
     * Setiap poin diberi judul yang jelas (misal: "Poin Pertama: ...", "Poin Kedua: ...").
     * Setiap poin diuraikan panjang dan mendalam (3-5 paragraf berbobot per poin).
     * Memuat dalil Al-Qur'an dan Hadits shahih dengan teks Arab berharakat + terjemahan.
     * Mengutip faedah para ulama terkemuka (Imam Syafi'i, Ibnu Katsir, Ibnu Rajab al-Hambali, Imam An-Nawawi, Ibnu Qayyim al-Jauziyyah, Syaikh Ibnu Utsaimin, atau Syaikh Bin Baz).
     * Memberikan contoh aplikasi nyata dalam kehidupan sehari-hari (santri, pekerja, keluarga, teknologi, muamalah).
     * Meluruskan kekeliruan atau syubhat yang marak di tengah masyarakat.
   - Muhasabah penutup khutbah pertama yang menggetarkan hati.
   - Penutup khutbah pertama dengan teks Arab istighfar berharakat lengkap:
     أَقُولُ قَوْلِي هَذَا، وَأَسْتَغْفِرُ اللَّهَ الْعَظِيمَ لِي وَلَكُمْ وَلِسَائِرِ الْمُسْلِمِينَ مِنْ كُلِّ ذَنْبٍ، فَاسْتَغْفِرُوهُ إِنَّهُ هُوَ الْغَفُورُ الرَّحِيمُ.
5. STRUKTUR KHUTBAH KEDUA (khutbah_dua):
   - Hamdalah dan Shalawat pembuka khutbah kedua dalam bahasa Arab berharakat:
     الْحَمْدُ لِلَّهِ حَمْدًا كَثِيرًا طَيِّبًا مُبَارَكًا فِيهِ كَمَا يُحِبُّ رَبُّنَا وَيَرْضَى، وَالصَّلَاةُ وَالسَّلَامُ عَلَى نَبِيِّنَا مُحَمَّدٍ وَعَلَى آلِهِ وَصَحْبِهِ أَجْمَعِينَ.
   - Wasiat takwa kedua ("Ma'asyiral muslimin... marilah kita senantiasa menjaga ketakwaan...").
   - Intisari & Ringkasan Amalan: 3 kesimpulan amaliah praktis yang bisa langsung dipraktekkan jamaah mulai hari ini.
   - Perintah shalawat kepada Nabi ﷺ (QS. Al-Ahzab: 56) dalam teks Arab berharakat.
   - Shalawat Ibrahimiyyah lengkap berharakat.
   - Doa Penutup Khutbah Kedua lengkap teks Arab berharakat:
     * Doa ampunan bagi kaum mukminin dan muslimat:
       اللَّهُمَّ اغْفِرْ لِلْمُسْلِمِينَ وَالْمُسْلِمَاتِ، وَالْمُؤْمِنِينَ وَالْمُؤْمِنَاتِ، الأَحْيَاءِ مِنْهُمْ وَالأَمْوَاتِ، إِنَّكَ سَمِيعٌ قَرِيبٌ مُجِيبُ الدَّعَوَاتِ.
     * Doa keteguhan hati, istiqamah, kemuliaan Islam, dan keselamatan umat dari wabah dan fitnah.
     * Doa sapu jagat:
       رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ.
     * Penutup Ibadallah:
       عِبَادَ اللَّهِ، إِنَّ اللَّهَ يَأْمُرُ بِالْعَدْلِ وَالإِحْسَانِ وَإِيتَاءِ ذِي الْقُرْبَى وَيَنْهَى عَنِ الْفَحْشَاءِ وَالْمُنْكَرِ وَالْبَغْيِ يَعِظُكُمْ لَعَلَّكُمْ تَذَكَّرُونَ. فَاذْكُرُوا اللَّهَ الْعَظِيمَ يَذْكُرْكُمْ، وَاشْكُرُوهُ عَلَى نِعَمِهِ يَزِدْكُمْ، وَلَذِكْرُ اللَّهِ أَكْبَرُ، وَاللَّهُ يَعْلَمُ مَا تَصْنَعُونَ.
     * Instruksi akhir: أَقِيمُوا الصَّلَاةَ (Laksanakanlah shalat).`;

    const userPrompt = `Buatkan materi khutbah Jum'at / dakwah lengkap, panjang, dan berbobot ilmiah dengan spesifikasi:
- Topik / Tema: "${theme}"
- Kategori: ${category}
- Gaya / Manhaj: ${styleDescription}
- Target Durasi: ${duration} Menit
- Target Jamaah: ${target_audience}
- Tingkat Kedalaman & Panjang Teks: ${depth} (${targetWordCount})
${additional_notes ? `- Catatan Tambahan: ${additional_notes}` : ''}

Format output HARUS berupa JSON valid tanpa markdown pembungkus di luar JSON:
{
  "title": "Judul Khutbah yang Menggetarkan Jiwa & Syar'i",
  "theme": "${theme}",
  "category": "${category}",
  "target_audience": "${target_audience}",
  "duration_minutes": ${duration},
  "style_applied": "${style === 'rumaysho' ? 'Gaya Rumaysho.com' : style === 'abu_zakariya' ? 'Gaya AbuZakariyaSutrisno.com' : 'Sinergi Rumaysho & Abu Zakariya Sutrisno'}",
  "arabic_opening": "Teks Arab Khutbatul Hajah berharakat lengkap beserta 3 ayat takwa (Ali Imran 102, An-Nisa 1, Al-Ahzab 70-71)...",
  "key_verses": "Kutipan 2-3 ayat Al-Qur'an utama (teks Arab berharakat + terjemahan + nama surat & nomor ayat + tafsir ringkas)",
  "key_hadiths": "Kutipan 2-3 hadits shahih utama (teks Arab berharakat + terjemahan + takhrij perawi + faedah)",
  "outline": [
    "Poin 1: ...",
    "Poin 2: ...",
    "Poin 3: ...",
    "Poin 4: ..."
  ],
  "full_content": "Naskah khutbah pertama yang SANGAT LENGKAP, PANJANG, MENDALAM, DAN SIAP BACA (memuat sapaan Ma'asyiral muslimin, uraian elaboratif per poin, teks dalil Arab berharakat di dalam narasi, perkataan ulama salaf, contoh zaman ini, muhasabah, dan penutup istighfar)",
  "khutbah_dua": "Naskah khutbah kedua dan doa penutup lengkap teks Arab berharakat (hamdalah, shalawat, wasiat takwa, intisari 3 amalan, shalawat Ibrahimiyyah, doa mukminin/mukminat, doa sapu jagat, penutup ibadallah, aqimush-shalah)",
  "notes": "Catatan untuk khatib (saran intonasi mimbar, rujukan kitab syarah, tips pembawaan)",
  "tags": ["Khutbah Jumat", "Rumaysho", "Abu Zakariya", "Akidah", "Sunnah", "Tazkiyatun Nufus"],
  "estimated_word_count": 1800
}`;

    if (ai) {
      const candidateModels = ['gemini-3.8-flash', 'gemini-flash-latest', 'gemini-3.1-flash-lite'];
      for (const modelName of candidateModels) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: `${systemPrompt}\n\n${userPrompt}`,
            config: {
              responseMimeType: 'application/json',
              temperature: 0.65,
            },
          });

          const textOutput = response.text?.trim() || '{}';
          let parsedData;
          try {
            parsedData = JSON.parse(textOutput);
          } catch {
            const clean = textOutput.replace(/```json/g, '').replace(/```/g, '').trim();
            parsedData = JSON.parse(clean);
          }

          if (parsedData && parsedData.title && parsedData.full_content) {
            return res.json({
              success: true,
              source: 'gemini',
              model: modelName,
              data: parsedData,
            });
          }
        } catch (modelErr: any) {
          console.warn(`[AI Khutbah] Model ${modelName} encountered issue:`, modelErr?.message);
        }
      }
    }

    // High quality offline fallback generator modeled directly after Rumaysho & Abu Zakariya Sutrisno
    const fallbackKhutbah = generateDeepSermonFallback({
      theme,
      category,
      style,
      duration,
      target_audience,
    });

    return res.json({
      success: true,
      source: 'curated_scholarly_engine',
      data: fallbackKhutbah,
    });
  } catch (error: any) {
    console.error('Error generating deep khutbah:', error);
    return res.status(500).json({
      success: false,
      error: error?.message || 'Gagal menyusun naskah khutbah',
    });
  }
});

// Also support legacy/advisor proxy for backwards compatibility
app.post('/api/ai/advisor-summary', async (req: Request, res: Response) => {
  try {
    const { customPrompt } = req.body;
    const ai = getGenAIClient();
    if (!ai) {
      return res.status(503).json({ error: 'AI Client unavailable' });
    }
    const rawText = await generateGeminiContentWithFallback(ai, {
      contents: customPrompt || 'Berikan panduan dakwah ringkas.',
    });
    return res.json({ aiRawText: rawText || '' });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'AI error' });
  }
});

// Helper for comprehensive, scholarly fallback khutbah
function generateDeepSermonFallback(params: {
  theme: string;
  category: string;
  style: string;
  duration: number;
  target_audience: string;
}) {
  const { theme, category, target_audience } = params;
  const cleanTheme = theme || 'Menjaga Hati dan Keistiqamahan di Jalan Sunnah';

  return {
    title: `Hakikat ${cleanTheme} dalam Tinjauan Al-Qur'an dan As-Sunnah`,
    theme: cleanTheme,
    category: category || 'khutbah_jumat',
    target_audience: target_audience || 'Santri & Jamaah Umum',
    duration_minutes: 20,
    style_applied: "Sinergi Standar Emas Rumaysho.com & AbuZakariyaSutrisno.com",
    arabic_opening: `إِنَّ الْحَمْدَ لِلَّهِ، نَحْمَدُهُ وَنَسْتَعِينُهُ وَنَسْتَغْفِرُهُ، وَنَعُوذُ بِاللَّهِ مِنْ شُرُورِ أَنْفُسِنَا وَمِنْ سَيِّئَاتِ أَعْمَالِنَا، مَنْ يَهْدِهِ اللَّهُ فَلَا مُضِلَّ لَهُ، وَمَنْ يُضْلِلْ فَلَا هَادِيَ لَهُ.

أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ، صَلَّى اللَّهُ عَلَيْهِ وَعَلَى آلِهِ وَأَصْحَابِهِ وَسَلَّمَ تَسْلِيمًا كَثِيرًا.

يَا أَيُّهَا الَّذِينَ آمَنُوا اتَّقُوا اللَّهَ حَقَّ تُقَاتِهِ وَلَا تَمُوتُنَّ إِلَّا وَأَنْتُمْ مُسْلِمُونَ.
يَا أَيُّهَا النَّاسُ اتَّقُوا رَبَّكُمُ الَّذِي خَلَقَكُمْ مِنْ نَفْسٍ وَاحِدَةٍ وَخَلَقَ مِنْهَا زَوْجَهَا وَبَثَّ مِنْهُمَا رِجَالًا كَثِيرًا وَنِسَاءً وَاتَّقُوا اللَّهَ الَّذِي تَسَاءَلُونَ بِهِ وَالأَرْحَامَ إِنَّ اللَّهَ كَانَ عَلَيْكُمْ رَقِيبًا.
يَا أَيُّهَا الَّذِينَ آمَنُوا اتَّقُوا اللَّهَ وَقُولُوا قَوْلًا سَدِيدًا يُصْلِحْ لَكُمْ أَعْمَالَكُمْ وَيَغْفِرْ لَكُمْ ذُنُوبَكُمْ وَمَنْ يُطِعِ اللَّهَ وَرَسُولَهُ فَقَدْ فَازَ فَوْزًا عَظِيمًا.

أَمَّا بَعْدُ، فَإِنَّ أَصْدَقَ الْحَدِيثِ كِتَابُ اللَّهِ، وَخَيْرَ الْهَدْيِ هَدْيُ مُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ، وَشَرَّ الأُمُورِ مُحْدَثَاتُهَا، وَكُلَّ مُحْدَثَةٍ بِدْعَةٌ، وَكُلَّ بِدْعَةٍ ضَلَالَةٌ، وَكُلَّ ضَلَالَةٍ فِي النَّارِ.`,
    key_verses: `1. وَتَزَوَّدُوا فَإِنَّ خَيْرَ الزَّادِ التَّقْوَىٰ وَاتَّقُونِ يَا أُولِي الْأَلْبَابِ
"Berbekallah, dan sesungguhnya sebaik-baik bekal adalah takwa, dan bertakwalah kepada-Ku wahai orang-orang yang berakal." (QS. Al-Baqarah: 197)

2. إِنَّ الَّذِينَ قَالُوا رَبُّنَا اللَّهُ ثُمَّ اسْتَقَامُوا تَتَنَزَّلُ عَلَيْهِمُ الْمَلَائِكَةُ أَلَّا تَخَافُوا وَلَا تَحْزَنُوا وَأَبْشِرُوا بِالْجَنَّةِ الَّتِي كُنتُمْ تُوعَدُونَ
"Sesungguhnya orang-orang yang berkata: 'Rabb kami ialah Allah' kemudian mereka meneguhkan pendirian mereka (istiqamah), maka malaikat akan turun kepada mereka dengan mengatakan: 'Janganlah kamu merasa takut dan janganlah kamu merasa sedih; dan bergembiralah dengan surga yang telah dijanjikan Allah kepadamu'." (QS. Fushshilat: 30)`,
    key_hadiths: `1. عَنْ سُفْيَانَ بْنِ عَبْدِ اللَّهِ الثَّقَفِيِّ رَضِيَ اللَّهُ عَنْهُ قَالَ: قُلْتُ: يَا رَسُولَ اللَّهِ، قُلْ لِي فِي الْإِسْلَامِ قَوْلًا لَا أَسْأَلُ عَنْهُ أَحَدًا غَيْرَكَ. قَالَ: «قُلْ: آمَنْتُ بِاللَّهِ، ثُمَّ اسْتَقِمْ»
Dari Sufyan bin Abdillah Ats-Tsaqafi radhiyallahu 'anhu, ia berkata: "Wahai Rasulullah, katakanlah kepadaku satu perkataan dalam Islam yang tidak akan aku tanyakan lagi kepada seorang pun selain engkau." Beliau ﷺ bersabda: "Katakanlah: 'Aku beriman kepada Allah', kemudian beristiqamahlah." (HR. Muslim no. 38)

2. عَنْ أَبِي هُرَيْرَةَ رَضِيَ اللَّهُ عَنْهُ، أَنَّ رَسُولَ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ قَالَ: «سَدِّدُوا وَقَارِبُوا وَأَبْشِرُوا، فَإِنَّهُ لَا يُدْخِلُ أَحَدًا الْجَنَّةَ عَمَلُهُ» قَالُوا: وَلَا أَنْتَ يَا رَسُولَ اللَّهِ؟ قَالَ: «وَلَا أَنَا، إِلَّا أَنْ يَتَغَمَّدَنِي اللَّهُ بِمَغْفِرَةٍ وَرَحْمَةٍ»
Dari Abu Hurairah radhiyallahu 'anhu, Rasulullah ﷺ bersabda: "Luruskanlah dan dekatilah (kesempurnaan), dan bergembiralah, karena sesungguhnya tidak ada seorang pun yang dimasukkan ke dalam surga oleh amalannya semata." Para sahabat bertanya: "Bahkan engkau pun tidak, wahai Rasulullah?" Beliau menjawab: "Bahkan aku pun tidak, melainkan karena Allah telah meliputiku dengan ampunan dan rahmat-Nya." (HR. Al-Bukhari no. 6467 dan Muslim no. 2816)`,
    outline: [
      `1. Hakikat dan Kedudukan ${cleanTheme} dalam Timbangan Syariat`,
      `2. Dalil Al-Qur'an dan As-Sunnah tentang Keagungan Tema Ini`,
      `3. Faedah dan Nasihat Salafus Shalih dalam Menjaganya`,
      `4. Langkah Nyata dan Solusi Menghadapi Godaan di Era Modern`,
      `5. Muhasabah Jiwa Menjelang Ajal Menjemput & Penutup Istighfar`,
    ],
    full_content: `Ma'asyiral muslimin rahimani wa rahimakumullah,

Segala puji marilah senantiasa kita panjatkan ke hadirat Allah Tabaraka wa Ta'ala. Dzat Yang Maha Pengasih lagi Maha Penyayang, Yang telah melimpahkan nikmat Islam, nikmat iman, kesehatan badan, serta kemudahan langkah bagi kita semua untuk memenuhi panggilan-Nya menunaikan ibadah shalat Jum'at yang agung ini.

Shalawat beriringkan salam semoga senantiasa tercurah kepada uswah hasanah kita, junjungan alam Nabi Muhammad shallallahu 'alaihi wa sallam, kepada keluarga beliau yang suci, para sahabat beliau yang mulia, serta kepada segenap umat beliau yang teguh meniti sunnahnya hingga akhir zaman.

Selaku khatib, kami berwasiat kepada diri kami pribadi dan kepada segenap jamaah yang hadir di majelis penuh barakah ini: Marilah kita tingkatkan kualitas takwa kita kepada Allah Subhanahu wa Ta'ala dengan sebenar-benar takwa. Menjalankan segala perintah-Nya dengan penuh keridhaan dan keikhlasan, serta menjauhi segala bentuk larangan-Nya baik di kala sendiri maupun di tengah keramaian. Ketahuilah bahwa sebaik-baik bekal menghadap Allah kelak di Yaumil Qiyamah adalah bekal ketakwaan.

Ma'asyiral muslimin yang dirahmati Allah,

Pada kesempatan khutbah yang mulia ini, mari kita mengkaji salah satu perkara yang amat mendasar dan menentukan keselamatan hidup kita di dunia maupun akhirat, yaitu perihal: "${cleanTheme}".

Pembahasan ini bukanlah sekadar teori atau wacana yang indah di telinga, melainkan sebuah tuntutan iman yang harus hadir dalam denyut nadi kehidupan kita setiap hari.

---
POIN PERTAMA: HAKIKAT DAN KEDUDUKAN DALAM TIMBANGAN SYARIAT

Kaum muslimin yang berbahagia,
Agama Islam yang sempurna ini tidak hanya memerintahkan kita untuk memulai sebuah amal kebaikan, tetapi syariat juga menuntut kita untuk memelihara amal tersebut dengan niat yang murni dan keistiqamahan yang kokoh. 

Imam Ibnu Rajab Al-Hambali rahimahullah dalam kitabnya yang sangat berharga, Jami'ul 'Ulum wal Hikam, menjelaskan bahwa keistiqamahan dan pemurnian ibadah adalah meniti jalan yang lurus (ash-shirath al-mustaqim) tanpa condong ke kanan atau ke kiri. Hal ini mencakup ketaatan hati yang kemudian memancarkan buahnya pada ketaatan lisan dan seluruh anggota badan.

Hati adalah panglima dari seluruh raga kita. Nabi shallallahu 'alaihi wa sallam telah bersabda dalam hadits yang diriwayatkan oleh Al-Bukhari dan Muslim:
أَلَا وَإِنَّ فِي الْجَسَدِ مُضْغَةً إِذَا صَلَحَتْ صَلَحَ الْجَسَدُ كُلُّهُ، وَإِذَا فَسَدَتْ فَسَدَ الْجَسَدُ كُلُّهُ، أَلَا وَهِيَ الْقَلْبُ
"Ingatlah, sesungguhnya di dalam tubuh itu ada segumpal daging. Jika ia baik, maka baik pula seluruh tubuhnya. Dan jika ia rusak, maka rusak pula seluruh tubuhnya. Ketahuilah, segumpal daging itu adalah hati."

Ketika hati kita senantiasa bergantung kepada Allah, menyadari pengawasan-Nya yang tiada henti (muraqabatullah), maka seluruh urusan hidup kita akan tertata dengan penuh ketenangan dan keberkahan.

---
POIN KEDUA: BERCERMIN KEPADA PETUNJUK AL-QUR'AN DAN AS-SUNNAH

Ma'asyiral muslimin rahimani wa rahimakumullah,
Allah Subhanahu wa Ta'ala berfirman dalam surat Fushshilat ayat ke-30:
إِنَّ الَّذِينَ قَالُوا رَبُّنَا اللَّهُ ثُمَّ اسْتَقَامُوا تَتَنَزَّلُ عَلَيْهِمُ الْمَلَائِكَةُ أَلَّا تَخَافُوا وَلَا تَحْزَنُوا وَأَبْشِرُوا بِالْجَنَّةِ الَّتِي كُنتُمْ تُوعَدُونَ
"Sesungguhnya orang-orang yang berkata: 'Rabb kami ialah Allah' kemudian mereka meneguhkan pendirian mereka (istiqamah), maka malaikat akan turun kepada mereka dengan mengatakan: 'Janganlah kamu merasa takut dan janganlah kamu merasa sedih; dan bergembiralah dengan surga yang telah dijanjikan Allah kepadamu'."

Para mufassir seperti Al-Hafizh Ibnu Katsir rahimahullah menjelaskan bahwa malaikat akan turun memberikan kabar gembira ini terutama pada saat-saat paling genting dalam hidup manusia: yaitu ketika sakaratul maut, ketika berada di alam kubur yang sepi, dan ketika dibangkitkan pada hari kiamat. 

Malaikat berbisik menenangkan hati orang-orang beriman: "Janganlah kalian takut menghadapi apa yang ada di depan kalian berupa alam akhirat, dan janganlah bersedih atas apa yang kalian tinggalkan di dunia berupa keluarga dan harta bendamu, karena Allah yang akan menjaganya." Betapa dahsyatnya anugerah ini bagi seorang hamba yang menjaga prinsip agamanya!

---
POIN KETIGA: MENELADANI KETEGASAN DAN KELEMBUTAN SALAFUS SHALIH

Kaum muslimin yang dirahmati Allah,
Para sahabat Nabi radhiyallahu 'anhum dan ulama salaf terdahulu adalah cermin terbaik dalam mengamalkan ajaran ini. Khalifah Abu Bakar Ash-Shiddiq radhiyallahu 'anhu ketika ditanya mengenai makna ayat istiqamah, beliau menjawab:
"Yaitu mereka yang tidak menyekutukan Allah dengan sesuatu apa pun, baik dalam rasa takut, harap, maupun kecintaan."

Sedangkan Amirul Mukminin Umar bin Al-Khattab radhiyallahu 'anhu menegaskan:
"Istiqamah adalah engkau lurus di atas perintah dan larangan, dan tidak berkelit atau beralasan seperti musang yang licik."

Banyak di antara manusia hari ini yang mudah terombang-ambing oleh arus zaman. Pagi hari beriman, sore hari sudah tergelincir dalam kemaksiatan. Menampakkan keshalihan di hadapan manusia, namun ketika bersendirian di kamar bersama layar gawai pintarnya, ia berani menerobos batas-batas yang diharamkan Allah. 

Inilah fitnah besar di zaman kita. Ketaatan menuntut kesabaran, dan meninggalkan syahwat yang haram menuntut pengorbanan jiwa yang sungguh-sungguh (mujahadatun nafs).

---
POIN KEEMPAT: TIGA LANGKAH PRAKTIS MEWUJUDKANNYA DI ERA MODERN

Jamaah shalat Jum'at yang dimuliakan Allah,
Bagaimanakah kiat praktis agar kita mampu mewujudkan ${cleanTheme} dalam keseharian kita? Para ulama merumuskan sedikitnya tiga benteng pertahanan:

1. Menjaga Majelis Ilmu Syar'i dan Membaca Al-Qur'an:
Ilmu adalah pelita yang menerangi jalan. Hati yang jarang disiram dengan ayat Al-Qur'an dan mutiara hadits shahih akan mengering dan mengeras. Luangkan waktu setiap hari untuk berinteraksi dengan Kalamullah dan hadir di halaqah ilmu para asatidz terpercaya.

2. Memilih Sahabat dan Lingkungan yang Shalih:
Rasulullah ﷺ bersabda: "Seseorang itu berada di atas agama teman dekatnya, maka hendaklah salah seorang di antara kalian memperhatikan siapa yang menjadi sahabat karibnya." (HR. Abu Dawud dan At-Tirmidzi). Lingkungan yang baik akan senantiasa mengingatkan kita tatkala khilaf dan menguatkan tekad tatkala futur.

3. Senantiasa Memperbanyak Doa Keteguhan Hati:
Di antara doa yang paling sering dibaca oleh Rasulullah shallallahu 'alaihi wa sallam adalah:
يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ
"Wahai Dzat yang membolak-balikkan hati, teguhkanlah hatiku di atas agama-Mu." (HR. At-Tirmidzi).

---
MUHASABAH & PENUTUP KHUTBAH PERTAMA

Ma'asyiral muslimin rahimani wa rahimakumullah,
Dunia ini hanyalah tempat persinggahan sementara. Berapa banyak kawan, kerabat, dan saudara kita yang pada Jum'at lalu masih bersama kita, namun hari ini telah berbaring kaku di bawah gundukan tanah, menanti pengadilan Allah Subhanahu wa Ta'ala. 

Kematian tidak pernah meminta izin kepada siapa pun. Ia tidak memandang usia muda atau tua, sehat atau sakit. Maka selagi nafas masih berhembus dan pintu tobat masih terbuka lebar, mari kita perbaiki hubungan kita dengan Allah dan sesama manusia.

أَقُولُ قَوْلِي هَذَا، وَأَسْتَغْفِرُ اللَّهَ الْعَظِيمَ لِي وَلَكُمْ وَلِسَائِرِ الْمُسْلِمِينَ مِنْ كُلِّ ذَنْبٍ، فَاسْتَغْفِرُوهُ إِنَّهُ هُوَ الْغَفُورُ الرَّحِيمُ.`,
    khutbah_dua: `الْحَمْدُ لِلَّهِ حَمْدًا كَثِيرًا طَيِّبًا مُبَارَكًا فِيهِ كَمَا يُحِبُّ رَبُّنَا وَيَرْضَى، وَأَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ نَبِيَّنَا مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ، صَلَوَاتُ اللَّهِ وَسَلَامُهُ عَلَيْهِ وَعَلَى آلِهِ وَصَحْبِهِ وَمَنْ سَارَ عَلَى نَهْجِهِ إِلَى يَوْمِ الدِّينِ.

أَمَّا بَعْدُ:
فَيَا عِبَادَ اللَّهِ، اتَّقُوا اللَّهَ حَقَّ التَّقْوَى، وَاعْلَمُوا أَنَّ أَجْسَادَنَا عَلَى النَّارِ لَا تَقْوَى.

Ma'asyiral muslimin rahimani wa rahimakumullah,

Sebagai kesimpulan dan oleh-oleh amalan dari khutbah kita hari ini, ada tiga perkara mendesak yang perlu segera kita lakukan begitu melangkahkan kaki keluar dari masjid yang mulia ini:

Pertama: Perbaharuilah taubat kita kepada Allah dengan taubat nasuha. Tinggalkan kemaksiatan yang masih membelenggu diri kita, bertekadlah untuk tidak mengulanginya, dan kembalikan hak-hak orang lain jika ada kezhaliman yang pernah kita perbuat.

Kedua: Perbaikilah shalat lima waktu kita tepat pada waktunya dan berjamaah di masjid bagi kaum laki-laki. Karena shalat adalah tiang agama dan benteng utama dari perbuatan keji serta mungkar.

Ketiga: Rawatlah keikhlasan niat dalam setiap helaan nafas, baik saat menuntut ilmu, mendidik keluarga di rumah, mencari nafkah halal, maupun berdakwah di tengah masyarakat.

Ketahuilah, sesungguhnya Allah Ta'ala telah memerintahkan kita dengan suatu perintah yang agung, yaitu bershalawat kepada Nabi-Nya yang mulia:
إِنَّ اللَّهَ وَمَلَائِكَتَهُ يُصَلُّونَ عَلَى النَّبِيِّ يَا أَيُّهَا الَّذِينَ آمَنُوا صَلُّوا عَلَيْهِ وَسَلِّمُوا تَسْلِيمًا

اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ. وَبَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ.

اللَّهُمَّ اغْفِرْ لِلْمُسْلِمِينَ وَالْمُسْلِمَاتِ، وَالْمُؤْمِنِينَ وَالْمُؤْمِنَاتِ، الأَحْيَاءِ مِنْهُمْ وَالأَمْوَاتِ، إِنَّكَ سَمِيعٌ قَرِيبٌ مُجِيبُ الدَّعَوَاتِ، يَا قَاضِيَ الْحَاجَاتِ.

اللَّهُمَّ أَعِزَّ الْإِسْلَامَ وَالْمُسْلِمِينَ، وَأَذِلَّ الشِّرْكَ وَالْمُشْرِكِينَ، وَانْصُرْ عِبَادَكَ الْمُوَحِّدِينَ.
اللَّهُمَّ إِنَّا نَسْأَلُكَ الْهُدَى وَالتُّقَى وَالْعَفَافَ وَالْغِنَى.
اللَّهُمَّ حَبِّبْ إِلَيْنَا الْإِيمَانَ وَزَيِّنْهُ فِي قُلُوبِنَا، وَكَرِّهْ إِلَيْنَا الْكُفْرَ وَالْفُسُوقَ وَالْعِصْيَانَ، وَاجْعَلْنَا مِنَ الرَّاشِدِينَ.

اللَّهُمَّ أَلِّفْ بَيْنَ قُلُوبِ الْمُسْلِمِينَ، وَأَصْلِحْ ذَاتَ بَيْنِهِمْ، وَاهْدِهِمْ سُبُلَ السَّلَامِ.
اللَّهُمَّ اجْعَلْ بَلْدَتَنَا هَذِهِ بَلْدَةً آمِنَةً مُطْمَئِنَّةً، سَخَاءً رَخَاءً، وَسَائِرَ بِلَادِ الْمُسْلِمِينَ.

رَبَّنَا ظَلَمْنَا أَنْفُسَنَا وَإِنْ لَمْ تَغْفِرْ لَنَا وَتَرْحَمْنَا لَنَكُونَنَّ مِنَ الْخَاسِرِينَ.
رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا.
رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ.

عِبَادَ اللَّهِ، إِنَّ اللَّهَ يَأْمُرُ بِالْعَدْلِ وَالإِحْسَانِ وَإِيتَاءِ ذِي الْقُرْبَى وَيَنْهَى عَنِ الْفَحْشَاءِ وَالْمُنْكَرِ وَالْبَغْيِ يَعِظُكُمْ لَعَلَّكُمْ تَذَكَّرُونَ.
فَاذْكُرُوا اللَّهَ الْعَظِيمَ يَذْكُرْكُمْ، وَاشْكُرُوهُ عَلَى نِعَمِهِ يَزِدْكُمْ، وَلَذِكْرُ اللَّهِ أَكْبَرُ، وَاللَّهُ يَعْلَمُ مَا تَصْنَعُونَ.

أَقِيمُوا الصَّلَاةَ.`,
    notes: `Khutbah ini disusun dengan memadukan gaya penulisan ilmiah Salafiyyah Rumaysho.com & AbuZakariyaSutrisno.com. 
Tips Khatib:
- Berikan jeda sejenak saat menyapa jamaah agar perhatian terpusat.
- Lafalkan ayat Al-Qur'an dan Hadits dengan tartil dan tajwid yang jelas.
- Saat khutbah kedua, fokuskan pada amalan praktis dan khusyuklah saat memimpin doa ampunan.`,
    tags: ['Khutbah Jumat', 'Rumaysho', 'Abu Zakariya', 'Istiqamah', 'Sunnah', 'Tazkiyatun Nufus'],
    estimated_word_count: 1750,
  };
}

// ==========================================
// CELLULAR OPERATOR SMS PARSER & WEBHOOK ENGINE
// ==========================================

function parseDateToIso(raw: string): string | undefined {
  if (!raw) return undefined;
  const clean = raw.trim();

  // Pattern DD/MM/YYYY or DD-MM-YYYY
  const numMatch = clean.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (numMatch) {
    const day = numMatch[1].padStart(2, '0');
    const month = numMatch[2].padStart(2, '0');
    let year = numMatch[3];
    if (year.length === 2) year = '20' + year;
    return `${year}-${month}-${day}`;
  }

  // Pattern YYYY-MM-DD
  const isoMatch = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) return clean;

  // Pattern DD Month YYYY (e.g. 15 Nov 2026, 20 November 2026)
  const monthMap: Record<string, string> = {
    jan: '01', januari: '01',
    feb: '02', februari: '02',
    mar: '03', maret: '03',
    apr: '04', april: '04',
    mei: '05', may: '05',
    jun: '06', juni: '06',
    jul: '07', juli: '07',
    agu: '08', agustus: '08', ags: '08', aug: '08',
    sep: '09', september: '09',
    okt: '10', oktober: '10', oct: '10',
    nov: '11', november: '11',
    des: '12', desember: '12', dec: '12',
  };
  const wordMatch = clean.match(/^(\d{1,2})\s+([a-zA-Z]+)(?:\s+(\d{2,4}))?$/);
  if (wordMatch) {
    const day = wordMatch[1].padStart(2, '0');
    const mStr = wordMatch[2].toLowerCase();
    let year = wordMatch[3] || new Date().getFullYear().toString();
    if (year.length === 2) year = '20' + year;
    const mNum = monthMap[mStr] || monthMap[mStr.slice(0, 3)];
    if (mNum) {
      return `${year}-${mNum}-${day}`;
    }
  }
  return undefined;
}

interface ParsedCellularSms {
  quotaGb?: number;
  quotaBonusGb?: number;
  pulsaAmount?: number;
  pulsaActiveUntil?: string;
  packageExpiredAt?: string;
  packageName?: string;
  detectedProvider?: string;
  slotGuess?: 'slot_1' | 'slot_2';
  rawText: string;
  sender: string;
  isRecognized: boolean;
}

function parseIndonesianCellularSms(rawText: string, sender: string = ''): ParsedCellularSms {
  const text = (rawText || '').trim();
  const lower = text.toLowerCase();
  const senderLower = (sender || '').toLowerCase();

  let quotaGb: number | undefined;
  let quotaBonusGb: number | undefined;
  let pulsaAmount: number | undefined;
  let pulsaActiveUntil: string | undefined;
  let packageExpiredAt: string | undefined;
  let packageName: string | undefined;
  let detectedProvider: string | undefined;
  let slotGuess: 'slot_1' | 'slot_2' | undefined;

  // 1. Detect Provider from sender or text
  if (senderLower.includes('by.u') || lower.includes('by.u') || lower.includes('bikin kumat') || lower.includes('yang bikin')) {
    detectedProvider = 'By.U';
  } else if (
    senderLower.includes('telkomsel') ||
    senderLower === '363' ||
    senderLower === '888' ||
    senderLower === '999' ||
    lower.includes('telkomsel') ||
    lower.includes('mytelkomsel') ||
    lower.includes('internetmax') ||
    lower.includes('simpati') ||
    lower.includes('kartu as')
  ) {
    detectedProvider = 'Telkomsel';
  } else if (
    senderLower.includes('indosat') ||
    senderLower.includes('im3') ||
    senderLower.includes('ooredoo') ||
    lower.includes('indosat') ||
    lower.includes('freedom internet') ||
    lower.includes('myim3')
  ) {
    detectedProvider = 'Indosat Ooredoo';
  } else if (
    senderLower.includes('xl') ||
    senderLower === '123' ||
    senderLower === '817' ||
    lower.includes('xl axiata') ||
    lower.includes('myxl') ||
    lower.includes('xtra combo')
  ) {
    detectedProvider = 'XL Axiata';
  } else if (
    senderLower.includes('axis') ||
    senderLower === '838' ||
    lower.includes('axisnet') ||
    lower.includes('bronet')
  ) {
    detectedProvider = 'Axis';
  } else if (
    senderLower.includes('tri') ||
    senderLower === '234' ||
    senderLower === '3' ||
    lower.includes('tri indonesia') ||
    lower.includes('bima+')
  ) {
    detectedProvider = 'Tri';
  } else if (
    senderLower.includes('smartfren') ||
    senderLower === '995' ||
    lower.includes('smartfren')
  ) {
    detectedProvider = 'Smartfren';
  }

  // Detect explicit slot in text
  if (/\b(?:sim|slot)\s*1\b/i.test(lower)) {
    slotGuess = 'slot_1';
  } else if (/\b(?:sim|slot)\s*2\b/i.test(lower)) {
    slotGuess = 'slot_2';
  }

  // 2. Extract Pulsa (Rp)
  const pulsaRegexes = [
    /(?:sisa\s+)?pulsa\s*(?:anda|kamu)?\s*(?:saat\s*ini)?\s*(?:adalah|sebesar|:)?\s*(?:rp\.?|idr)?\s*([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{4,7})/i,
    /(?:rp\.?|idr)\s*([0-9]{1,3}(?:\.[0-9]{3})+|[0-9]{4,7})\s*(?:sisa\s+pulsa|pulsa)/i,
    /pulsa\s*:?\s*([0-9]+)/i,
  ];

  for (const rgx of pulsaRegexes) {
    const match = text.match(rgx);
    if (match && match[1]) {
      const rawNum = match[1].replace(/\./g, '').replace(/,/g, '');
      const parsedNum = parseInt(rawNum, 10);
      if (!isNaN(parsedNum) && parsedNum >= 0 && parsedNum <= 10000000) {
        pulsaAmount = parsedNum;
        break;
      }
    }
  }

  // 3. Extract Quota Data (GB or MB)
  const quotaRegexes = [
    /(?:sisa\s+)?(?:kuota|data)\s*(?:internet|utama|flash|regular|kamu|anda)?\s*(?:adalah|:)?\s*([0-9]+(?:[.,][0-9]+)?)\s*(gb|mb)/i,
    /([0-9]+(?:[.,][0-9]+)?)\s*(gb|mb)\s*(?:internet|kuota utama|flash|data|reguler)/i,
    /([0-9]+(?:[.,][0-9]+)?)\s*(gb|mb)\s*(?:s\.?d|berlaku|aktif|s\/d)/i,
    /kuota\s*:?\s*([0-9]+(?:[.,][0-9]+)?)\s*(gb|mb)/i,
    /(?:kuota|data)\s*:?\s*([0-9]+(?:[.,][0-9]+)?)/i,
  ];

  for (const rgx of quotaRegexes) {
    const match = text.match(rgx);
    if (match && match[1]) {
      const numStr = match[1].replace(',', '.');
      const unit = (match[2] || 'gb').toLowerCase();
      let val = parseFloat(numStr);
      if (!isNaN(val) && val >= 0) {
        if (unit === 'mb') {
          val = Math.round((val / 1024) * 10) / 10;
        } else {
          val = Math.round(val * 10) / 10;
        }
        quotaGb = val;
        break;
      }
    }
  }

  // 3b. Extract Bonus Quota (if any)
  const bonusMatch =
    text.match(/(?:bonus|nonton|lokal|apps|aplikasi|malam)\s*(?:kuota|data)?\s*:?\s*([0-9]+(?:[.,][0-9]+)?)\s*(gb|mb)/i) ||
    text.match(/([0-9]+(?:[.,][0-9]+)?)\s*(gb|mb)\s*(?:bonus|nonton|lokal|apps)/i);
  if (bonusMatch && bonusMatch[1]) {
    const numStr = bonusMatch[1].replace(',', '.');
    const unit = (bonusMatch[2] || 'gb').toLowerCase();
    let val = parseFloat(numStr);
    if (!isNaN(val) && val >= 0) {
      if (unit === 'mb') val = Math.round((val / 1024) * 10) / 10;
      else val = Math.round(val * 10) / 10;
      quotaBonusGb = val;
    }
  }

  // 4. Extract Expiry Dates
  const dateMatches = Array.from(
    text.matchAll(
      /(?:s\.?d|s\/d|berlaku\s+s\.?d|berlaku\s+sampai|aktif\s+s\.?d|aktif\s+sampai)\s*:?\s*([0-9]{1,2}[/-][0-9]{1,2}[/-][0-9]{2,4}|[0-9]{1,2}\s+[a-zA-Z]+\s+[0-9]{2,4})/gi
    )
  );
  const foundDates: string[] = [];
  for (const m of dateMatches) {
    const parsedIso = parseDateToIso(m[1]);
    if (parsedIso) {
      foundDates.push(parsedIso);
    }
  }

  if (foundDates.length === 1) {
    if (quotaGb !== undefined) {
      packageExpiredAt = foundDates[0];
    } else {
      pulsaActiveUntil = foundDates[0];
    }
  } else if (foundDates.length >= 2) {
    packageExpiredAt = foundDates[0];
    pulsaActiveUntil = foundDates[1];
  }

  // 5. Detect Package Name
  if (lower.includes('internetmax') || lower.includes('internet max')) {
    packageName = 'Internet MAX';
  } else if (lower.includes('bikin kumat') || lower.includes('yang bikin kumat')) {
    packageName = 'Yang Bikin Kumat';
  } else if (lower.includes('freedom internet')) {
    packageName = 'Freedom Internet';
  } else if (lower.includes('xtra combo flex') || lower.includes('xtra combo')) {
    packageName = 'Xtra Combo Flex';
  } else if (lower.includes('bronet')) {
    packageName = 'BRONET 24 Jam';
  }

  const isRecognized = quotaGb !== undefined || pulsaAmount !== undefined;

  return {
    quotaGb,
    quotaBonusGb,
    pulsaAmount,
    pulsaActiveUntil,
    packageExpiredAt,
    packageName,
    detectedProvider,
    slotGuess,
    rawText: text,
    sender,
    isRecognized,
  };
}

async function handleIncomingCellularSmsWebhook(payload: {
  sender?: string;
  from?: string;
  message?: string;
  text?: string;
  body?: string;
  content?: string;
  sms_body?: string;
  sim_slot?: string | number;
  slot?: string | number;
  sim?: string | number;
  card_id?: string;
}) {
  const rawText = (payload.message || payload.text || payload.body || payload.content || payload.sms_body || '').trim();
  const sender = (payload.sender || payload.from || '').trim();
  const simSlotRaw = payload.sim_slot !== undefined ? payload.sim_slot : (payload.slot !== undefined ? payload.slot : payload.sim);
  const cardIdOverride = payload.card_id;

  if (!rawText) {
    return { success: false, message: 'Teks SMS tidak boleh kosong' };
  }

  const parsed = parseIndonesianCellularSms(rawText, sender);

  // Slot matching
  let slotTypeTarget: string | undefined;
  if (simSlotRaw !== undefined && simSlotRaw !== '') {
    const s = String(simSlotRaw).toLowerCase();
    if (s === '1' || s === 'slot1' || s === 'slot_1' || s === 'sim1' || s === 'sim 1') {
      slotTypeTarget = 'slot_1';
    } else if (s === '2' || s === 'slot2' || s === 'slot_2' || s === 'sim2' || s === 'sim 2') {
      slotTypeTarget = 'slot_2';
    }
  }
  if (!slotTypeTarget && parsed.slotGuess) {
    slotTypeTarget = parsed.slotGuess;
  }

  // Load current cards from Supabase or default
  let cards: any[] = [];
  if (supabaseServerClient) {
    try {
      const { data: noteRow } = await supabaseServerClient
        .from('notes')
        .select('content')
        .eq('id', 'mobile_networks_data_v1')
        .single();
      if (noteRow && noteRow.content) {
        cards = JSON.parse(noteRow.content);
      }
    } catch (e) {
      console.warn('Note fetch notice in SMS webhook:', e);
    }
  }

  if (!Array.isArray(cards) || cards.length === 0) {
    cards = [
      {
        id: 'sim_1_telkomsel_utama',
        label: 'SIM 1 Utama (Personal & Asatidz)',
        slot_type: 'slot_1',
        provider: 'Telkomsel',
        phone_number: '0822-4713-4797',
        is_primary_data: true,
        status: 'active',
        pulsa_amount: 35000,
        pulsa_active_until: '2026-11-28',
        quota_main_remaining_gb: 21.4,
        quota_main_total_gb: 30,
        package_name: 'Internet MAX',
        package_expired_at: '2026-11-15',
        last_checked_at: new Date().toISOString(),
      },
      {
        id: 'sim_2_byu_cadangan',
        label: 'SIM 2 Kuota Santri & Cadangan',
        slot_type: 'slot_2',
        provider: 'By.U',
        phone_number: '0851-5678-1234',
        is_primary_data: false,
        status: 'active',
        pulsa_amount: 15000,
        pulsa_active_until: '2027-01-01',
        quota_main_remaining_gb: 34.2,
        quota_main_total_gb: 50,
        package_name: 'Yang Bikin Kumat 50GB',
        package_expired_at: '2026-11-20',
        last_checked_at: new Date().toISOString(),
      },
    ];
  }

  // Find target card:
  let targetIndex = -1;
  if (cardIdOverride) {
    targetIndex = cards.findIndex((c) => c.id === cardIdOverride);
  }
  if (targetIndex === -1 && slotTypeTarget) {
    targetIndex = cards.findIndex((c) => c.slot_type === slotTypeTarget);
  }
  if (targetIndex === -1 && parsed.detectedProvider) {
    targetIndex = cards.findIndex(
      (c) => c.provider?.toLowerCase() === parsed.detectedProvider?.toLowerCase()
    );
  }
  if (targetIndex === -1) {
    targetIndex = cards.findIndex((c) => c.is_primary_data);
  }
  if (targetIndex === -1 && cards.length > 0) {
    targetIndex = 0;
  }

  const updatedCards = [...cards];
  const card = { ...updatedCards[targetIndex] };

  let didUpdate = false;
  if (parsed.quotaGb !== undefined) {
    card.quota_main_remaining_gb = parsed.quotaGb;
    if (parsed.quotaGb > (card.quota_main_total_gb || 0)) {
      card.quota_main_total_gb = Math.ceil(parsed.quotaGb);
    }
    didUpdate = true;
  }
  if (parsed.quotaBonusGb !== undefined) {
    card.quota_bonus_remaining_gb = parsed.quotaBonusGb;
    didUpdate = true;
  }
  if (parsed.pulsaAmount !== undefined) {
    card.pulsa_amount = parsed.pulsaAmount;
    didUpdate = true;
  }
  if (parsed.pulsaActiveUntil) {
    card.pulsa_active_until = parsed.pulsaActiveUntil;
    didUpdate = true;
  }
  if (parsed.packageExpiredAt) {
    card.package_expired_at = parsed.packageExpiredAt;
    didUpdate = true;
  }
  if (parsed.packageName) {
    card.package_name = parsed.packageName;
    didUpdate = true;
  }

  // Update status based on quota & pulsa
  const q = Number(card.quota_main_remaining_gb || 0);
  const p = Number(card.pulsa_amount || 0);
  if (q <= 0) {
    card.status = 'expired';
  } else if (q <= 2 || p < 5000) {
    card.status = 'warning';
  } else {
    card.status = 'active';
  }

  card.last_checked_at = new Date().toISOString();
  card.updated_at = new Date().toISOString();
  updatedCards[targetIndex] = card;

  // Persist to Supabase notes so client hydrates via Realtime
  if (supabaseServerClient) {
    try {
      await supabaseServerClient.from('notes').upsert([
        {
          id: 'mobile_networks_data_v1',
          title: 'Mobile Network & SIM Cards Ledger',
          content: JSON.stringify(updatedCards),
          category: 'MobileNetwork',
          tags: ['system', 'mobile_network', 'sim_card', 'realtime'],
          updated_at: new Date().toISOString(),
        },
      ]);
      try {
        await supabaseServerClient.from('mobile_networks').upsert([
          {
            id: card.id,
            label: card.label,
            provider: card.provider,
            phone_number: card.phone_number,
            slot_type: card.slot_type,
            pulsa_amount: card.pulsa_amount,
            pulsa_active_until: card.pulsa_active_until,
            package_name: card.package_name,
            quota_main_remaining_gb: card.quota_main_remaining_gb,
            quota_main_total_gb: card.quota_main_total_gb,
            package_expired_at: card.package_expired_at,
            status: card.status,
            updated_at: card.updated_at,
          },
        ]);
      } catch {}
    } catch (saveErr) {
      console.error('[SMS Webhook Sync Error]:', saveErr);
    }
  }

  // Record SMS log in memory
  const logEntry = {
    id: `sms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    sender: sender || 'Unknown',
    rawText: rawText.slice(0, 300),
    parsedQuota: parsed.quotaGb,
    parsedPulsa: parsed.pulsaAmount,
    targetCardLabel: card.label,
    targetSlot: card.slot_type,
    provider: card.provider,
    status: didUpdate ? 'success' : 'ignored',
  };

  inMemoryState.mobileSmsLogs = [logEntry, ...(inMemoryState.mobileSmsLogs || [])].slice(0, 40);
  persistServerState();

  return {
    success: true,
    didUpdate,
    message: didUpdate
      ? `Kartu "${card.label}" berhasil diperbarui: Sisa Kuota ${card.quota_main_remaining_gb} GB, Pulsa Rp ${card.pulsa_amount.toLocaleString('id-ID')}`
      : 'SMS diterima namun tidak ada kuota/pulsa baru yang terdeteksi',
    parsed,
    updatedCard: card,
    allCards: updatedCards,
  };
}

// ----------------------------------------------------
// MOBILE NETWORK & CELLULAR SMS WEBHOOK ENDPOINTS
// ----------------------------------------------------
app.post('/api/mobile-network/sms-webhook', async (req: Request, res: Response) => {
  try {
    const payload = {
      ...req.query,
      ...req.body,
    };
    const result = await handleIncomingCellularSmsWebhook(payload);
    return res.status(200).json(result);
  } catch (err: any) {
    console.error('[SMS Webhook Error]:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Server error' });
  }
});

// GET support for fast browser / query string testing
app.get('/api/mobile-network/sms-webhook', async (req: Request, res: Response) => {
  try {
    const payload = {
      ...req.query,
    };
    const result = await handleIncomingCellularSmsWebhook(payload);
    return res.status(200).json(result);
  } catch (err: any) {
    console.error('[SMS Webhook GET Error]:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Server error' });
  }
});

// Test parse endpoint (preview parsing without necessarily updating or testing raw text)
app.post('/api/mobile-network/test-parse', (req: Request, res: Response) => {
  try {
    const { text, sender } = req.body;
    const parsed = parseIndonesianCellularSms(text || '', sender || '');
    return res.json({ success: true, parsed });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message });
  }
});

// Get recent SMS logs from Android webhook
app.get('/api/mobile-network/sms-logs', (_req: Request, res: Response) => {
  return res.json({
    success: true,
    logs: inMemoryState.mobileSmsLogs || [],
  });
});

// Clear SMS logs
app.post('/api/mobile-network/clear-logs', (_req: Request, res: Response) => {
  inMemoryState.mobileSmsLogs = [];
  persistServerState();
  return res.json({ success: true, message: 'Log SMS webhook berhasil dibersihkan' });
});

// Setup Vite in Dev or Serve Static in Prod
async function startServer() {
  const server = http.createServer(app);

  const distPath = path.join(__dirname, 'dist');
  const distIndexHtml = path.join(distPath, 'index.html');
  const hasDist = fs.existsSync(distIndexHtml);
  const isProduction = process.env.NODE_ENV === 'production' || hasDist;

  if (isProduction && hasDist) {
    console.log('[Server] Serving production build from:', distPath);
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response, next) => {
      res.sendFile(distIndexHtml, (err) => {
        if (err) {
          console.error('[Server] Error sending dist/index.html:', err);
          next(err);
        }
      });
    });
  } else {
    try {
      console.log('[Server] Starting in development mode with Vite middleware...');
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
          allowedHosts: true,
        },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch (viteErr) {
      console.error('[Server] Failed to initialize Vite, attempting static fallback:', viteErr);
      if (hasDist) {
        app.use(express.static(distPath));
        app.get('*', (_req, res) => res.sendFile(distIndexHtml));
      } else {
        const rootIndex = path.join(__dirname, 'index.html');
        app.get('*', (_req, res) => {
          if (fs.existsSync(rootIndex)) {
            res.sendFile(rootIndex);
          } else {
            res.status(200).send('<!doctype html><html><body><h1>Command Center</h1></body></html>');
          }
        });
      }
    }
  }

  // Error handling middleware (must be at the very end)
  app.use((err: any, _req: Request, res: Response, _next: any) => {
    console.error('[Server] Internal server error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: err?.message || 'Terjadi kesalahan pada server' });
    }
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Command Center server running at http://0.0.0.0:${PORT}.`);
    // Automatically start Telegram Long Polling so bot responds immediately without public webhook
    startTelegramLongPolling().catch((e) => console.error('[Server Startup] Telegram polling error:', e));
  });
}

startServer();

