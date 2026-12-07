export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export type TaskCategory = 'umum' | 'ibadah' | 'kajian' | 'pelajaran' | 'project' | 'rutin';

export interface Task {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  completed_at?: string;
  is_failed?: boolean; // True jika task ditandai/dianggap gagal (False) karena tidak dikerjakan
  is_susulan?: boolean; // True jika task dikerjakan susulan setelah sempat terlewat
  auto_closed_failed?: boolean; // True jika task ditutup otomatis sebagai false karena hari telah lewat dan belum dikerjakan
  manually_cleared_fail?: boolean; // True jika pengguna sengaja membatalkan status false
  due_date?: string; // YYYY-MM-DD
  due_time?: string; // HH:mm
  priority: Priority;
  is_daily_routine: boolean; // Tugas rutin harian yang dibuat otomatis
  is_kajian_mudir_auto: boolean; // Terbit otomatis pukul 04:00 pagi sesuai jadwal kajian
  kajian_id?: string;
  project_id?: string; // Terkait project
  category: TaskCategory;
  created_at: string;
}

export interface TaskSettingsConfig {
  treatUncompletedAsFailed: boolean; // Jika true, task yang tidak dikerjakan lewat deadline dianggap False/Gagal dan mempengaruhi performa harian/mingguan/bulanan
}

export type WeekPattern = 1 | 2 | 3 | 4 | 5; // Pekan ke-1 s/d ke-5
export type KajianPatternType = 'all_weeks' | 'specific_weeks' | 'flexible_irregular' | 'specific_dates';

export interface KajianNoteEntry {
  id: string;
  date: string; // YYYY-MM-DD
  filled_at?: string;
  ringkasan: string;
  catatan_penting: string;
  materi_dibahas: string;
  presensi_kehadiran: 'hadir' | 'izin' | 'berhalangan';
  action_items?: string[];
}

export interface KajianMudir {
  id: string;
  title: string;
  mudir_name: string;
  pattern_type: KajianPatternType; // Tiap pekan, pekan tertentu, atau waktu gak mesti / fleksibel / tanggal tertentu
  weeks: WeekPattern[]; // [1] atau [2, 3] atau [1, 2, 3, 4, 5]
  day_of_week: number; // 0: Ahad, 1: Senin, 2: Selasa, 3: Rabu, 4: Kamis, 5: Jumat, 6: Sabtu
  time_start: string; // e.g. "05:30"
  time_end: string; // e.g. "06:45"
  time_session?: string; // Sesi waktu: "Ba'da Maghrib", "Ba'da Isya", "Ba'da Subuh", "Ba'da Ashar", atau teks bebas
  is_flexible_time?: boolean; // Waktu pelaksanaan fleksibel / tidak mesti jam pasti
  specific_date?: string; // YYYY-MM-DD jika tanggal insidentil tertentu
  specific_dates?: string[]; // Daftar tanggal jika ada
  active_today?: boolean; // Aktif untuk hari ini jika waktu sewaktu-waktu / kondisional
  location: string;
  materi: string;
  kitab_rujukan?: string;
  wajib_isi_jam_21: boolean; // Wajib diisi pada jam 9 malam
  notes_history: KajianNoteEntry[];
  created_at: string;
}

export type PelajaranKategori = 'Tahfidz' | 'Diniyyah' | 'Bahasa Arab' | 'Umum' | 'Lainnya';

export interface JadwalPelajaran {
  id: string;
  mata_pelajaran: string;
  asatidz: string; // Guru / Ustadz pengajar
  ruang_kelas: string; // Ruang kelas / Halaqah
  hari: number; // 0: Ahad, 1: Senin, 2: Selasa, 3: Rabu, 4: Kamis, 5: Jumat, 6: Sabtu
  jam_mulai: string; // HH:mm
  jam_selesai: string; // HH:mm
  kategori: PelajaranKategori;
  keterangan?: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  is_pinned: boolean;
  project_id?: string; // Terkait project
  color?: string;
  image_url?: string; // Lampiran gambar (seperti Google Keep / screenshot)
  created_at: string;
  updated_at: string;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  completed: boolean;
  due_date?: string;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  status: 'planning' | 'in_progress' | 'on_hold' | 'completed';
  priority: Priority;
  category: string;
  start_date: string;
  target_date: string;
  milestones: ProjectMilestone[];
  color: string;
  created_at: string;
}

export type GoalCategory = 'ibadah' | 'akademik' | 'dakwah' | 'personal' | 'karir';

export interface Goal {
  id: string;
  title: string;
  description?: string;
  category: GoalCategory;
  is_daily_routine: boolean; // Target rutin harian atau target terukur
  target_type: 'boolean' | 'numeric';
  current_value: number;
  target_value: number;
  unit?: string; // e.g. "Juz", "Halaman", "Menit", "Kali"
  deadline?: string;
  completed: boolean;
  last_evaluated_date?: string;
  created_at: string;
}

export interface AppProfile {
  name: string;
  title_salutation: string;
  role: string;
  institution: string;
  phone?: string;
  avatar_url?: string;
}

export type NavigationMenu = 
  | 'overview'
  | 'tasks'
  | 'kajian'
  | 'pelajaran'
  | 'notes'
  | 'projects'
  | 'calendar'
  | 'goals'
  | 'keuangan'
  | 'mobile_network'
  | 'khutbah';

export type KhutbahCategory = 'khutbah_jumat' | 'kultum_subuh' | 'kajian_tematik' | 'ceramah_umum' | 'tazkiyah';

export interface KhutbahItem {
  id: string;
  title: string;
  category: KhutbahCategory;
  theme: string;
  target_audience?: string;
  duration_minutes?: number;
  arabic_opening?: string;
  key_verses?: string;
  key_hadiths?: string;
  outline?: string[];
  full_content?: string;
  khutbah_dua?: string;
  notes?: string;
  tags?: string[];
  last_delivered_date?: string;
  delivered_location?: string;
  delivery_count?: number;
  favorite?: boolean;
  created_at: string;
  updated_at?: string;
}

export type TransactionType = 'income' | 'expense';

export type PaymentMethod = 'Tunai / Kas' | 'Bank Syariah / Transfer' | 'E-Wallet / QRIS';

export interface FinancialTransaction {
  id: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  payment_method: PaymentMethod;
  date: string; // YYYY-MM-DD
  notes?: string;
  created_at: string;
}

export interface FinancialPocket {
  id: string;
  name: string;
  type: 'budget_limit' | 'saving_goal';
  category?: string;
  target_amount: number;
  current_amount: number;
  color: string;
  created_at: string;
}

export type DebtType = 'utang' | 'piutang'; // 'utang' = saya berutang (wajib bayar ke orang lain), 'piutang' = orang berutang ke saya (hak tagih)

export type DebtStatus = 'unpaid' | 'partial' | 'paid';

export interface FinancialDebt {
  id: string;
  title: string; // Deskripsi singkat / keperluan utang (misal: "Beli Laptop Santri", "Pinjaman Kas Usaha")
  person_name: string; // Nama pihak / kreditur / debitur (misal: "Pak Ahmad", "Toko Al-Falah")
  phone?: string; // Nomor kontak / WhatsApp
  type: DebtType; // 'utang' | 'piutang'
  amount: number; // Total nominal utang/piutang
  remaining_amount: number; // Sisa nominal yang belum lunas
  due_date?: string; // YYYY-MM-DD (tanggal jatuh tempo pelunasan)
  created_date: string; // YYYY-MM-DD
  status: DebtStatus; // 'unpaid' | 'partial' | 'paid'
  notes?: string; // Catatan akad / perjanjian
  payment_method?: PaymentMethod; // Kas yang digunakan
  created_at: string;
  updated_at?: string;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  connected: boolean;
  lastSynced?: string;
}

export type WAGatewayProvider = 'fonnte' | 'wablas' | 'starsender' | 'waha' | 'custom_webhook' | 'direct_wa';

export interface WAGatewayConfig {
  enabled: boolean;
  provider: WAGatewayProvider;
  apiKey: string; // Token API / Authorization key
  apiUrl?: string; // Custom endpoint URL if provider is custom_webhook or waha
  senderNumber?: string; // Nomor pengirim (opsional)
  recipientPhone: string; // Nomor penerima default
  autoSend0330: boolean; // Kirim pengingat kajian mudir setiap jam 03:30 WIB
  autoSend0530: boolean; // Kirim briefing harian otomatis setiap jam 04:00 / 05:30 WIB
  autoSend2100: boolean; // Kirim pengingat catatan kajian setiap jam 21:00 WIB
  lastSent0330Date?: string; // YYYY-MM-DD
  lastSent0400Date?: string; // YYYY-MM-DD (Briefing Subuh 04:00)
  lastSent0530Date?: string; // YYYY-MM-DD
  lastSent2100Date?: string; // YYYY-MM-DD
  alertedKajian1hIds?: Record<string, string[]>; // Map YYYY-MM-DD -> array of kajian IDs whose 1-hr WA reminder is SELESAI
}

export interface WADispatchLog {
  id: string;
  timestamp: string;
  recipient: string;
  provider: WAGatewayProvider;
  category: string;
  status: 'success' | 'failed' | 'simulated';
  messagePreview: string;
  apiResponse?: string;
}

export interface TelegramBotConfig {
  enabled: boolean;
  botToken: string; // Token API dari @BotFather (e.g. 123456789:ABCdefGHI...)
  chatId: string; // Chat ID Telegram pengguna / grup tujuan
  botUsername?: string; // Username bot (e.g. @MyCommandCenterBot)
  webhookUrl?: string; // Endpoint webhook terdaftar
  webhookActive?: boolean; // Status webhook aktif
  allowAllUsers?: boolean; // Jika false, hanya chatId yang terdaftar yang dilayani
  autoSendBriefing?: boolean; // Kirim briefing harian subuh via Telegram
  autoSendKajian?: boolean; // Kirim pengingat kajian mudir via Telegram
  lastSynced?: string;
}

export interface TelegramMessageLog {
  id: string;
  timestamp: string;
  direction: 'incoming' | 'outgoing';
  chatId: string;
  senderName?: string;
  commandOrText: string;
  replyText?: string;
  status: 'success' | 'failed';
  error?: string;
}

// ==========================================
// MOBILE NETWORK & SIM CARD TYPES
// ==========================================
export type SimSlotType = 'slot_1' | 'slot_2' | 'esim' | 'modem_mifi' | 'router' | 'cadangan' | 'lainnya';

export type CellularProvider =
  | 'Telkomsel'
  | 'Indosat Ooredoo'
  | 'XL Axiata'
  | 'Smartfren'
  | 'Tri'
  | 'By.U'
  | 'Live.On'
  | 'Axis'
  | 'Lainnya';

export type NetworkStatus = 'active' | 'warning' | 'expired' | 'grace_period';

export interface MobileNetworkCard {
  id: string;
  label: string; // e.g. "SIM 1 Utama (Pribadi)", "SIM 2 Kuota Santri", "Modem Orbit Markaz"
  slot_type: SimSlotType;
  provider: CellularProvider;
  phone_number: string; // e.g. "0812-3456-7890"
  device_name?: string; // e.g. "iPhone 15 Pro", "Samsung Galaxy", "Modem Orbit Star 2"
  is_primary_data?: boolean; // Menandakan kartu data aktif utama
  status: NetworkStatus; // active, warning, expired, grace_period

  // Informasi Pulsa
  pulsa_amount: number; // Nominal pulsa dalam Rupiah (e.g. 35000)
  pulsa_active_until: string; // YYYY-MM-DD
  pulsa_grace_until?: string; // YYYY-MM-DD (masa tenggang)

  // Informasi Kuota / Paketan Data Internet
  package_name: string; // e.g. "Internet MAX 35GB", "Freedom Combo 50GB"
  quota_main_remaining_gb: number; // Sisa kuota utama (GB)
  quota_main_total_gb: number; // Total kuota utama (GB)
  quota_bonus_remaining_gb?: number; // Kuota malam / aplikasi / sosmed (GB)
  quota_bonus_total_gb?: number; // Total kuota bonus (GB)
  package_expired_at: string; // YYYY-MM-DD (masa aktif kuota)
  auto_renewal?: boolean; // Perpanjangan paket otomatis
  renewal_price?: number; // Nominal perpanjangan paket (Rupiah)

  // Bonus Nelpon & SMS (Opsional)
  call_minutes_remaining?: number; // Sisa menit nelpon
  sms_remaining?: number; // Sisa SMS

  // Akses & Shortcut Cepat
  ussd_code?: string; // e.g. "*888#", "*123#"
  app_name?: string; // e.g. "MyTelkomsel", "myIM3", "myXL", "bima+"
  notes?: string; // Catatan tambahan / lokasi fisik SIM
  color?: string; // Hex color custom jika ada
  last_checked_at: string; // ISO string waktu terakhir diperiksa/disinkronkan
  created_at: string;
  updated_at?: string;
}

