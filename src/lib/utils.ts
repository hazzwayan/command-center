import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const INDONESIAN_DAYS = [
  'Ahad',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export const INDONESIAN_MONTHS = [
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

export const HIJRI_MONTHS = [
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

export interface HijriDateInfo {
  day: number;
  month: number; // 1..12
  monthName: string;
  year: number;
  formatted: string; // e.g. "23 Rabiul Akhir 1448 H"
  shortFormatted: string; // e.g. "23 Rab. Akhir"
}

/**
 * Mengonversi tanggal Masehi ke Penanggalan Hijriah (Umm al-Qura / Tabular Fallback)
 */
export function getHijriDateInfo(dateStringOrDate: string | Date = new Date()): HijriDateInfo {
  let date: Date;
  if (typeof dateStringOrDate === 'string') {
    const parts = dateStringOrDate.split('-');
    if (parts.length === 3) {
      date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 12, 0, 0);
    } else {
      date = new Date(dateStringOrDate);
    }
  } else {
    date = new Date(
      dateStringOrDate.getFullYear(),
      dateStringOrDate.getMonth(),
      dateStringOrDate.getDate(),
      12,
      0,
      0
    );
  }

  if (isNaN(date.getTime())) {
    date = new Date();
  }

  try {
    const formatter = new Intl.DateTimeFormat('en-TN-u-ca-islamic-umalqura-nu-latn', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    const parts = formatter.formatToParts(date);
    const dayVal = parseInt(parts.find((p) => p.type === 'day')?.value || '1', 10);
    const monthVal = parseInt(parts.find((p) => p.type === 'month')?.value || '1', 10);
    const yearVal = parseInt(parts.find((p) => p.type === 'year')?.value || '1448', 10);

    if (!isNaN(dayVal) && !isNaN(monthVal) && !isNaN(yearVal) && monthVal >= 1 && monthVal <= 12) {
      const monthName = HIJRI_MONTHS[monthVal - 1] || 'Muharram';
      return {
        day: dayVal,
        month: monthVal,
        monthName,
        year: yearVal,
        formatted: `${dayVal} ${monthName} ${yearVal} H`,
        shortFormatted: `${dayVal} ${monthName}`,
      };
    }
  } catch {
    // Fallback ke perhitungan astronomis Kuwaiti jika Intl tidak mendukung islamic-umalqura
  }

  // Kuwaiti / Tabular Islamic Calendar Fallback
  const jd = Math.floor(date.getTime() / 86400000) + 2440588;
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
  const month = Math.min(12, Math.max(1, Math.floor((24 * l3) / 709)));
  const day = Math.max(1, l3 - Math.floor((709 * month) / 24));
  const year = 30 * n + j - 30;
  const monthName = HIJRI_MONTHS[month - 1] || 'Muharram';

  return {
    day,
    month,
    monthName,
    year,
    formatted: `${day} ${monthName} ${year} H`,
    shortFormatted: `${day} ${monthName}`,
  };
}

export function formatHijriDate(dateStringOrDate: string | Date = new Date()): string {
  return getHijriDateInfo(dateStringOrDate).formatted;
}

/**
 * Menghasilkan rentang bulan Hijriah untuk suatu bulan Masehi (contoh: "Rabiul Akhir – Jumadil Awal 1448 H")
 */
export function getHijriMonthSpanLabel(year: number, monthIndex: number): string {
  const startDay = new Date(year, monthIndex, 1);
  const endDay = new Date(year, monthIndex + 1, 0);
  const hStart = getHijriDateInfo(startDay);
  const hEnd = getHijriDateInfo(endDay);

  if (hStart.month === hEnd.month && hStart.year === hEnd.year) {
    return `${hStart.monthName} ${hStart.year} H`;
  }
  if (hStart.year === hEnd.year) {
    return `${hStart.monthName} – ${hEnd.monthName} ${hStart.year} H`;
  }
  return `${hStart.monthName} ${hStart.year} H – ${hEnd.monthName} ${hEnd.year} H`;
}

/**
 * Menghitung pekan ke berapa dalam bulan tertentu (1, 2, 3, 4, atau 5)
 */
export function getWeekOfMonth(date: Date = new Date()): number {
  const dayOfMonth = date.getDate();
  return Math.ceil(dayOfMonth / 7);
}

export function formatIndonesianDate(dateStringOrDate: string | Date, options?: { withDay?: boolean; withYear?: boolean }): string {
  const date = typeof dateStringOrDate === 'string' ? new Date(dateStringOrDate) : dateStringOrDate;
  if (isNaN(date.getTime())) return '-';

  const dayName = INDONESIAN_DAYS[date.getDay()];
  const day = date.getDate();
  const monthName = INDONESIAN_MONTHS[date.getMonth()];
  const year = date.getFullYear();

  let formatted = `${day} ${monthName}`;
  if (options?.withYear !== false) {
    formatted += ` ${year}`;
  }
  if (options?.withDay !== false) {
    formatted = `${dayName}, ${formatted}`;
  }
  return formatted;
}

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTimeWIB(date: Date = new Date()): string {
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/**
 * Format string waktu seperti "07:30"
 */
export function formatHourMinute(timeStr?: string): string {
  if (!timeStr) return '--:--';
  return timeStr;
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
}

/**
 * Memvalidasi apakah suatu tanggal tertentu sesuai dengan jadwal pelaksanaan kajian mudir
 * berdasarkan hari (day_of_week), pola pekan, tanggal khusus, atau jadwal fleksibel / tidak mesti.
 */
export function isDateValidForKajian(
  dateStringOrDate: string | Date,
  kajian: {
    day_of_week: number;
    pattern_type: 'all_weeks' | 'specific_weeks' | 'flexible_irregular' | 'specific_dates';
    weeks?: number[];
    specific_date?: string;
    specific_dates?: string[];
    active_today?: boolean;
  }
): boolean {
  let date: Date;
  let targetDateStr = '';
  if (typeof dateStringOrDate === 'string') {
    targetDateStr = dateStringOrDate;
    const parts = dateStringOrDate.split('-');
    if (parts.length === 3) {
      date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    } else {
      date = new Date(dateStringOrDate);
    }
  } else {
    date = dateStringOrDate;
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    targetDateStr = `${y}-${m}-${d}`;
  }
  if (isNaN(date.getTime())) return false;

  // 1. Pola Tanggal Khusus / Spesifik
  if (kajian.pattern_type === 'specific_dates') {
    if (kajian.specific_date && kajian.specific_date === targetDateStr) return true;
    if (Array.isArray(kajian.specific_dates) && kajian.specific_dates.includes(targetDateStr)) return true;
    return false;
  }

  // 2. Pola Waktu Gak Mesti / Fleksibel / Insidentil
  if (kajian.pattern_type === 'flexible_irregular') {
    // Jika ada tanggal khusus yang disetel
    if (kajian.specific_date && kajian.specific_date === targetDateStr) return true;
    if (Array.isArray(kajian.specific_dates) && kajian.specific_dates.includes(targetDateStr)) return true;
    // Jika ditandai aktif hari ini
    if (kajian.active_today && targetDateStr === getTodayDateString()) return true;
    // Waktu tidak mesti / fleksibel HANYA aktif pada tanggal-tanggal yang dijadwalkan secara spesifik
    return false;
  }

  // 3. Cek kecocokan hari (0: Ahad s/d 6: Sabtu) untuk kajian rutin
  if (date.getDay() !== kajian.day_of_week) return false;

  // Jika tiap pekan, maka sah di setiap pekan untuk hari tersebut
  if (kajian.pattern_type === 'all_weeks') return true;

  // Cek pekan keberapa dalam bulan tersebut (1..5)
  const weekOfMonth = Math.ceil(date.getDate() / 7);
  return Array.isArray(kajian.weeks) && kajian.weeks.includes(weekOfMonth);
}

/**
 * Menghasilkan daftar tanggal pelaksanaan kajian yang valid untuk mempermudah pemilihan tanggal
 */
export function getRecentValidKajianDates(
  kajian: {
    day_of_week: number;
    pattern_type: 'all_weeks' | 'specific_weeks' | 'flexible_irregular' | 'specific_dates';
    weeks?: number[];
    specific_date?: string;
    specific_dates?: string[];
    active_today?: boolean;
  },
  lookbackDays = 60,
  futureDays = 7
): { dateStr: string; label: string; isToday: boolean; weekNum: number }[] {
  const result: { dateStr: string; label: string; isToday: boolean; weekNum: number }[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = getTodayDateString();

  for (let offset = futureDays; offset >= -lookbackDays; offset--) {
    const d = new Date(today);
    d.setDate(today.getDate() + offset);

    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    if (isDateValidForKajian(dateStr, kajian)) {
      const isToday = dateStr === todayStr;
      const weekNum = Math.ceil(d.getDate() / 7);
      const dayName = INDONESIAN_DAYS[d.getDay()];
      const monthName = INDONESIAN_MONTHS[d.getMonth()];
      const hijriStr = formatHijriDate(d);

      let label = `${dayName}, ${d.getDate()} ${monthName} ${year} • ${hijriStr} (Pekan ke-${weekNum})`;
      if (isToday) {
        label = `Hari Ini - ${label}`;
      } else if (offset > 0) {
        label = `Mendatang - ${label}`;
      }

      result.push({
        dateStr,
        label,
        isToday,
        weekNum,
      });
    }
  }

  // Urutkan tanggal terbaru di atas
  result.sort((a, b) => b.dateStr.localeCompare(a.dateStr));
  return result;
}

/**
 * Mengecek apakah sebuah task sudah melewati tanggal tenggat (overdue) dan belum selesai dikerjakan
 */
export function isTaskOverdue(
  task: { due_date?: string; completed: boolean },
  referenceDateStr: string = getTodayDateString()
): boolean {
  if (task.completed) return false;
  if (!task.due_date) return false;
  return task.due_date < referenceDateStr;
}

/**
 * Menghitung selisih hari keterlambatan dari tanggal deadline ke tanggal acuan (default: hari ini)
 */
export function getTaskOverdueDays(
  dueDateStr?: string,
  referenceDateStr: string = getTodayDateString()
): number {
  if (!dueDateStr || dueDateStr >= referenceDateStr) return 0;
  const [y1, m1, d1] = dueDateStr.split('-').map(Number);
  const [y2, m2, d2] = referenceDateStr.split('-').map(Number);
  const dt1 = new Date(y1, m1 - 1, d1, 12, 0, 0);
  const dt2 = new Date(y2, m2 - 1, d2, 12, 0, 0);
  const diffMs = dt2.getTime() - dt1.getTime();
  return Math.max(1, Math.round(diffMs / 86400000));
}

/**
 * Mengecek apakah sebuah task harus ditampilkan pada daftar "Hari Ini"
 * - Task yang jatuh tempo hari ini
 * - Task biasa (umum, proyek, rutin) yang lewat hari dan belum selesai (Carry-over)
 * - Khusus Task Kajian Otomatis yang lewat hari: otomatis hilang dari daftar Hari Ini
 */
export function isTaskActiveForToday(
  task: {
    due_date?: string;
    completed: boolean;
    completed_at?: string;
    is_daily_routine?: boolean;
    is_kajian_mudir_auto?: boolean;
    is_failed?: boolean;
    is_susulan?: boolean;
  },
  todayStr: string = getTodayDateString()
): boolean {
  // 1. Task yang memang jatuh tempo hari ini
  if (task.due_date === todayStr) return true;

  // 2. Task rutin harian tanpa due_date spesifik
  if (!task.due_date && task.is_daily_routine) return true;

  // 3. Khusus Task Kajian Otomatis (Persiapan & Ringkasan Jam 21:00):
  // Jika hari itu sudah lewat (due_date < todayStr):
  // Otomatis HILANG dari daftar "Hari Ini" agar tidak mengotori tugas hari baru,
  // tapi tersimpan rapi di riwayat evaluasi sebagai kajian yang terlewat.
  if (task.is_kajian_mudir_auto && task.due_date && task.due_date < todayStr) {
    // Jika baru saja diselesaikan susulan pada hari ini, tampilkan sebagai selesai hari ini
    if (task.is_susulan && task.completed_at && task.completed_at.slice(0, 10) === todayStr) {
      return true;
    }
    return false;
  }

  // 4. Task Biasa (Umum, Proyek, Rutin):
  // Jika lewat hari dan belum selesai -> Statusnya Terlewat (Carry-over), TETAP muncul di daftar "Hari Ini" agar tidak terlupakan.
  if (task.due_date && task.due_date < todayStr) {
    if (!task.completed) return true;
    // Jika baru saja diselesaikan pada hari ini, tetap tampilkan hari ini sebagai selesai
    if (task.completed_at && task.completed_at.slice(0, 10) === todayStr) return true;
  }

  return false;
}

/**
 * Mengecek apakah sebuah task dianggap sebagai False / Gagal.
 * - Task biasa (umum, proyek, rutin) yang selesai: Berubah jadi Selesai (Hijau/Berhasil) secara normal. Tidak ada cap false sembarangan.
 * - Khusus Task Kajian Otomatis: Jika hari itu sudah lewat dan TIDAK dikerjakan -> Statusnya Terlewat / False.
 * - Khusus Task Kajian yang dikerjakan susulan (is_susulan): Berstatus Selesai Susulan (bukan kegagalan aktif).
 */
export function isTaskFailed(
  task: {
    due_date?: string;
    completed: boolean;
    completed_at?: string;
    is_failed?: boolean;
    is_susulan?: boolean;
    is_kajian_mudir_auto?: boolean;
    manually_cleared_fail?: boolean;
  },
  referenceDateStr: string = getTodayDateString(),
  treatUncompletedAsFailed: boolean = true
): boolean {
  // Jika pengguna secara eksplisit membatalkan status false
  if (task.manually_cleared_fail && !task.is_failed) return false;

  // Jika task telah diselesaikan susulan (is_susulan), statusnya adalah Selesai Susulan (bukan kegagalan aktif)
  if (task.is_susulan && task.completed) return false;

  // Task biasa (Umum, Proyek, Rutin) yang sudah selesai adalah Berhasil/Selesai secara normal.
  // Tidak ada cap false sembarangan!
  if (task.completed && !task.is_kajian_mudir_auto) return false;

  // Khusus Task Kajian Otomatis:
  // Jika sudah dikerjakan tepat waktu -> Berhasil (bukan false)
  if (task.is_kajian_mudir_auto && task.completed) return false;

  // Khusus Task Kajian Otomatis:
  // Jika hari itu sudah lewat dan TIDAK dikerjakan -> Statusnya Terlewat / False
  if (task.is_kajian_mudir_auto && task.due_date && task.due_date < referenceDateStr && !task.completed) {
    return true;
  }

  // Jika memang ditandai is_failed dan belum selesai
  if (task.is_failed && !task.completed) return true;

  // Task biasa yang belum selesai dan sudah melewati deadline saat mode evaluasi aktif
  if (!task.completed) {
    if (!treatUncompletedAsFailed) return false;
    if (task.due_date && task.due_date < referenceDateStr) return true;
  }

  return false;
}


