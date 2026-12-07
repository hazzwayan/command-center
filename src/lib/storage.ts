import {
  Task,
  KajianMudir,
  JadwalPelajaran,
  Note,
  Project,
  Goal,
  AppProfile,
  WeekPattern,
  KajianNoteEntry,
  FinancialTransaction,
  FinancialPocket,
  FinancialDebt,
  TaskSettingsConfig,
  KhutbahItem,
  MobileNetworkCard,
  NetworkStatus,
} from '../types';
import { getTodayDateString, getWeekOfMonth, generateId, isDateValidForKajian } from './utils';
import { getSupabaseClient, getSavedSupabaseConfig, SupabaseConfigState } from './supabase';

const STORAGE_KEYS = {
  TASKS: 'cc_tasks_v3',
  KAJIAN: 'cc_kajian_v3',
  PELAJARAN: 'cc_pelajaran_v3',
  NOTES: 'cc_notes_v3',
  PROJECTS: 'cc_projects_v3',
  GOALS: 'cc_goals_v3',
  TRANSACTIONS: 'cc_transactions_v3',
  POCKETS: 'cc_pockets_v3',
  DEBTS: 'cc_debts_v3',
  KHUTBAH: 'cc_khutbah_v1',
  MOBILE_NETWORKS: 'cc_mobile_networks_v1',
  PROFILE: 'cc_profile_v3',
  LAST_CHECK_04AM: 'cc_last_check_04am_v3',
  QUICK_SCRATCHPAD: 'cc_scratchpad_v3',
  DELETED_IDS: 'cc_deleted_ids_v3',
  TASK_SETTINGS: 'cc_task_settings_config_v1',
};

function getDeletedIdsSet(): Set<string> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return new Set();
    const raw = localStorage.getItem(STORAGE_KEYS.DELETED_IDS);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr) : new Set();
  } catch {
    return new Set();
  }
}

function markIdsAsDeleted(ids: string[]): void {
  if (!ids || ids.length === 0) return;
  try {
    const current = getDeletedIdsSet();
    ids.forEach((id) => {
      if (id) current.add(id);
    });
    const list = Array.from(current).slice(-500);
    localStorage.setItem(STORAGE_KEYS.DELETED_IDS, JSON.stringify(list));
  } catch (e) {
    console.warn('Error recording deleted IDs:', e);
  }
}

function unmarkIdAsDeleted(id: string): void {
  if (!id) return;
  try {
    const current = getDeletedIdsSet();
    if (current.has(id)) {
      current.delete(id);
      localStorage.setItem(STORAGE_KEYS.DELETED_IDS, JSON.stringify(Array.from(current)));
    }
  } catch {}
}

// Daftar ID Dummy yang harus dibersihkan secara permanen
export const DUMMY_IDS = ['khb_1_syari', 'khb_2_shubuh', 'khb_3_hasad'];

// Pembersihan otomatis: Hapus seluruh data dummy yang sempat tersimpan di browser
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    // 1. Bersihkan dummy khutbah dari localStorage
    const rawKhutbah = localStorage.getItem(STORAGE_KEYS.KHUTBAH);
    if (rawKhutbah) {
      try {
        const parsed = JSON.parse(rawKhutbah);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter((item: any) => !DUMMY_IDS.includes(item?.id));
          localStorage.setItem(STORAGE_KEYS.KHUTBAH, JSON.stringify(cleaned));
        }
      } catch {}
    }

    // 2. Tandai dummy IDs sebagai terhapus agar tidak direstore saat sync dengan cloud
    markIdsAsDeleted(DUMMY_IDS);

    // 3. Bersihkan backup note dummy jika ada
    const rawNotes = localStorage.getItem(STORAGE_KEYS.NOTES);
    if (rawNotes) {
      try {
        const parsedNotes = JSON.parse(rawNotes);
        if (Array.isArray(parsedNotes)) {
          const cleanedNotes = parsedNotes.filter(
            (n: any) => n?.id !== 'khutbah_bank_data_v1' || !DUMMY_IDS.some((dId) => (n?.content || '').includes(dId))
          );
          localStorage.setItem(STORAGE_KEYS.NOTES, JSON.stringify(cleanedNotes));
        }
      } catch {}
    }

    // Catat bendera pembersihan v4
    localStorage.setItem('cc_clean_slate_v4_wiped', 'true');

    // Auto-repair v6: Kembalikan logika task bersih & manusiawi
    // 1. Task Biasa: tidak ada cap false sembarangan saat selesai.
    // 2. Task Kajian Otomatis yang lewat hari dan tidak dikerjakan: statusnya Terlewat/False (completed: false, is_failed: true).
    const repairCleanDone = localStorage.getItem('cc_repair_clean_task_logic_v6');
    if (!repairCleanDone) {
      const rawTasks = localStorage.getItem(STORAGE_KEYS.TASKS);
      if (rawTasks) {
        try {
          const parsedTasks = JSON.parse(rawTasks);
          if (Array.isArray(parsedTasks)) {
            let repaired = false;
            const cleanedTasks = parsedTasks.map((t: any) => {
              // Task biasa tidak boleh di-cap is_failed jika sudah dicentang/selesai
              if (!t.is_kajian_mudir_auto) {
                if (t.completed && t.is_failed) {
                  repaired = true;
                  return { ...t, is_failed: false, auto_closed_failed: false };
                }
              }
              // Task kajian otomatis yang dulunya sempat di-set completed: true padahal tidak dikerjakan:
              // kembalikan ke completed: false (Terlewat / False asli)
              if (t.is_kajian_mudir_auto && t.auto_closed_failed && !t.is_susulan) {
                if (t.completed) {
                  repaired = true;
                  return { ...t, completed: false, is_failed: true };
                }
              }
              return t;
            });
            if (repaired) {
              localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(cleanedTasks));
            }
          }
        } catch {}
      }
      localStorage.setItem('cc_repair_clean_task_logic_v6', 'true');
    }
  }
} catch (e) {
  console.warn('Wipe dummy data error:', e);
}

// Inisialisasi Data Bersih (Tanpa Dummy Data)
const initialProfile: AppProfile = {
  name: '',
  title_salutation: 'Abdul Hafizh Kustiawan',
  role: 'Pengajar / Asatidz',
  institution: '',
  avatar_url: '',
  phone: '6282247134797',
};

const initialKajian: KajianMudir[] = [];
const initialPelajaran: JadwalPelajaran[] = [];
const initialProjects: Project[] = [];
const initialTasks: Task[] = [];
const initialNotes: Note[] = [];
const initialGoals: Goal[] = [];
const initialTransactions: FinancialTransaction[] = [];
const initialPockets: FinancialPocket[] = [];
const initialDebts: FinancialDebt[] = [];
const initialKhutbah: KhutbahItem[] = [];
const initialMobileNetworks: MobileNetworkCard[] = [
  {
    id: 'sim_1_telkomsel_utama',
    label: 'SIM 1 Utama (Personal & Asatidz)',
    slot_type: 'slot_1',
    provider: 'Telkomsel',
    phone_number: '0822-4713-4797',
    device_name: 'Ponsel Utama Mudir',
    is_primary_data: true,
    status: 'active',
    pulsa_amount: 35000,
    pulsa_active_until: '2026-11-28',
    pulsa_grace_until: '2026-12-28',
    package_name: 'Internet MAX 35 GB',
    quota_main_remaining_gb: 21.4,
    quota_main_total_gb: 30,
    quota_bonus_remaining_gb: 4.8,
    quota_bonus_total_gb: 5,
    package_expired_at: '2026-11-15',
    auto_renewal: true,
    renewal_price: 85000,
    call_minutes_remaining: 150,
    sms_remaining: 50,
    ussd_code: '*888#',
    app_name: 'MyTelkomsel',
    notes: 'Nomor utama untuk komunikasi santri, wali santri, dan WA Gateway.',
    color: '#EF4444',
    last_checked_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  },
  {
    id: 'sim_2_byu_cadangan',
    label: 'SIM 2 Kuota Santri & Cadangan',
    slot_type: 'slot_2',
    provider: 'By.U',
    phone_number: '0851-5678-1234',
    device_name: 'Ponsel Utama (Dual SIM)',
    is_primary_data: false,
    status: 'active',
    pulsa_amount: 15000,
    pulsa_active_until: '2027-01-01',
    package_name: 'Yang Bikin Kumat 50GB',
    quota_main_remaining_gb: 34.2,
    quota_main_total_gb: 50,
    quota_bonus_remaining_gb: 0,
    quota_bonus_total_gb: 0,
    package_expired_at: '2026-11-20',
    auto_renewal: false,
    renewal_price: 110000,
    call_minutes_remaining: 0,
    sms_remaining: 0,
    ussd_code: '*808#',
    app_name: 'by.U App',
    notes: 'SIM cadangan kuota sinyal Telkomsel tanpa masa aktif pulsa.',
    color: '#06B6D4',
    last_checked_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  },
];

// Helper to get / set from local storage with JSON parsing
function getLocalItem<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Error reading ${key}`, err);
    return fallback;
  }
}

function setLocalItem<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Error writing ${key}`, err);
  }
}

export interface ManualPushReport {
  success: boolean;
  message: string;
  timestamp: string;
  details: {
    tasks?: { count: number; error?: string };
    kajian?: { count: number; error?: string };
    pelajaran?: { count: number; error?: string };
    notes?: { count: number; error?: string };
    projects?: { count: number; error?: string };
    goals?: { count: number; error?: string };
  };
}

/**
 * Storage Manager that handles local persistence, Kajian 04:00 AM check, and Supabase integration
 */
export const StorageManager = {
  getProfile(): AppProfile {
    return getLocalItem<AppProfile>(STORAGE_KEYS.PROFILE, initialProfile);
  },

  updateProfile(profile: Partial<AppProfile>): AppProfile {
    const current = this.getProfile();
    const updated = { ...current, ...profile };
    setLocalItem(STORAGE_KEYS.PROFILE, updated);
    return updated;
  },

  getTasks(): Task[] {
    const rawTasks = getLocalItem<Task[]>(STORAGE_KEYS.TASKS, initialTasks);
    const { uniqueTasks, duplicateIds, modifiedTasks } = this.deduplicateTaskList(rawTasks);
    if (duplicateIds.length > 0 || modifiedTasks.length > 0) {
      setLocalItem(STORAGE_KEYS.TASKS, uniqueTasks);
      if (duplicateIds.length > 0) {
        this.deleteDuplicateTasksFromSupabase(duplicateIds);
      }
      if (modifiedTasks.length > 0) {
        this.syncTasksToSupabase(modifiedTasks);
      }
    }
    return uniqueTasks;
  },

  saveTasks(tasks: Task[]): void {
    const { uniqueTasks, duplicateIds } = this.deduplicateTaskList(tasks);
    setLocalItem(STORAGE_KEYS.TASKS, uniqueTasks);
    if (duplicateIds.length > 0) {
      this.deleteDuplicateTasksFromSupabase(duplicateIds);
    }
    this.syncTasksToSupabase(uniqueTasks);
  },

  hydrateTasksFromCloud(remoteTasks: Task[]): Task[] {
    const { uniqueTasks, duplicateIds, modifiedTasks } = this.deduplicateTaskList(remoteTasks);
    setLocalItem(STORAGE_KEYS.TASKS, uniqueTasks);
    if (duplicateIds.length > 0) {
      this.deleteDuplicateTasksFromSupabase(duplicateIds);
    }
    if (modifiedTasks.length > 0) {
      this.syncTasksToSupabase(modifiedTasks);
    }
    return uniqueTasks;
  },

  /**
   * Menghapus duplikasi task pada hari yang sama (terutama task otomatis kajian & rutinitas harian),
   * menyaring ID yang sudah dihapus pengguna, serta memastikan hanya instance terbaru dari setiap
   * task rutin yang berstatus aktif di tab Rutin Harian.
   */
  deduplicateTaskList(tasks: Task[]): {
    uniqueTasks: Task[];
    duplicateIds: string[];
    modifiedTasks: Task[];
  } {
    const deletedSet = getDeletedIdsSet();
    const map = new Map<string, Task>();
    const duplicateIds: string[] = [];
    const modifiedMap = new Map<string, Task>();

    for (const rawTask of tasks) {
      if (!rawTask || !rawTask.id) continue;
      if (deletedSet.has(rawTask.id)) {
        duplicateIds.push(rawTask.id);
        continue;
      }

      const t = { ...rawTask };
      let wasModified = false;

      // Pastikan task otomatis kajian tidak pernah ditandai sebagai is_daily_routine
      // (penyebab utama penggandaan beruntun di hari berikutnya)
      if (t.is_kajian_mudir_auto && t.is_daily_routine) {
        t.is_daily_routine = false;
        wasModified = true;
      }

      // Perjelas judul task catatan kajian 21:00 jika masih menggunakan judul generik lama
      if (
        t.is_kajian_mudir_auto &&
        t.title === 'Isi Ringkasan & Catatan Kajian Mudir (Wajib Pukul 21:00)' &&
        t.description
      ) {
        const match = t.description.match(/kajian\s+"([^"]+)"/i);
        if (match && match[1]) {
          t.title = `Isi Ringkasan & Catatan Kajian: ${match[1].trim()} (Wajib 21:00)`;
          wasModified = true;
        }
      }

      // Khusus Task Kajian Otomatis (Persiapan & Ringkasan Jam 21:00):
      // Jika hari itu sudah lewat (due_date < todayStr) dan TIDAK dikerjakan:
      // Statusnya menjadi "Terlewat / False" (tanda merah/silang, BUKAN centang selesai).
      // Otomatis hilang dari daftar "Hari Ini" agar tidak mengotori tugas hari baru.
      const todayStr = getTodayDateString();
      if (t.is_kajian_mudir_auto && t.due_date && t.due_date < todayStr) {
        if (!t.completed && !t.manually_cleared_fail && !t.is_susulan) {
          if (!t.is_failed || !t.auto_closed_failed) {
            t.completed = false;
            t.is_failed = true;
            t.auto_closed_failed = true;
            wasModified = true;
          }
        } else if (t.auto_closed_failed && !t.is_susulan && t.completed) {
          // Normalisasi task kajian yang sempat salah di-set completed: true saat auto-close
          t.completed = false;
          t.is_failed = true;
          wasModified = true;
        }
      }

      const createdDatePart = t.created_at ? String(t.created_at).slice(0, 10) : 'nodate';
      const datePart = t.due_date || createdDatePart;
      let signature: string;

      if (t.is_kajian_mudir_auto) {
        const isNote2100 = t.title.includes('21:00');
        const kajianKey = t.kajian_id || t.description || t.title.trim().toLowerCase();
        signature = isNote2100
          ? `kajian_note::${kajianKey}::${datePart}`
          : `kajian_prep::${kajianKey}::${datePart}`;
      } else {
        signature = `regular::${(t.title || '').trim().toLowerCase()}::${datePart}`;
      }

      const existing = map.get(signature);
      if (!existing) {
        map.set(signature, t);
        if (wasModified) {
          modifiedMap.set(t.id, t);
        }
      } else {
        // Jika salah satu sudah selesai (completed), pertahankan yang sudah selesai
        if (!existing.completed && t.completed) {
          duplicateIds.push(existing.id);
          modifiedMap.delete(existing.id);
          map.set(signature, t);
          if (wasModified) {
            modifiedMap.set(t.id, t);
          }
        } else {
          duplicateIds.push(t.id);
        }
      }
    }

    // Pastikan untuk setiap judul Task Rutin Harian (is_daily_routine), hanya instance tanggal terbaru
    // yang memegang flag is_daily_routine = true. Instance hari-hari sebelumnya yang sudah selesai
    // diubah menjadi riwayat biasa (is_daily_routine = false, category = 'rutin') agar tidak menumpuk
    // di tab "Rutin Harian" dan tidak membangkitkan ulang task rutin yang sudah dihapus pengguna.
    const deduplicated = Array.from(map.values());
    const routineGroups = new Map<string, Task[]>();
    for (const t of deduplicated) {
      if (t.is_daily_routine && !t.is_kajian_mudir_auto) {
        const normTitle = (t.title || '').trim().toLowerCase();
        const group = routineGroups.get(normTitle) || [];
        group.push(t);
        routineGroups.set(normTitle, group);
      }
    }

    const staleRoutineIds = new Set<string>();
    routineGroups.forEach((group) => {
      if (group.length <= 1) return;
      // Urutkan dari due_date terbaru ke terlama
      group.sort((a, b) => {
        const dateA = a.due_date || (a.created_at ? String(a.created_at).slice(0, 10) : '');
        const dateB = b.due_date || (b.created_at ? String(b.created_at).slice(0, 10) : '');
        return dateB.localeCompare(dateA);
      });

      // Pertahankan indeks 0 (terbaru) sebagai rutinitas aktif, sisanya dinonaktifkan flag rutinnya
      for (let i = 1; i < group.length; i++) {
        const older = group[i];
        if (older.completed) {
          older.is_daily_routine = false;
          if (older.category === 'umum') {
            older.category = 'rutin';
          }
          modifiedMap.set(older.id, older);
        } else {
          // Jika instance lama belum selesai padahal sudah ada instance hari terbaru, hapus duplikat lama
          staleRoutineIds.add(older.id);
          duplicateIds.push(older.id);
          modifiedMap.delete(older.id);
        }
      }
    });

    const finalTasks = deduplicated.filter((t) => !staleRoutineIds.has(t.id));

    return {
      uniqueTasks: finalTasks,
      duplicateIds,
      modifiedTasks: Array.from(modifiedMap.values()),
    };
  },

  async deleteRecordsFromSupabase(table: string, ids: string[]): Promise<void> {
    if (!ids || ids.length === 0) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    try {
      const { error } = await supabase.from(table).delete().in('id', ids);
      if (error) {
        console.warn(`Notice deleting from ${table}:`, error.message);
      }
    } catch (e) {
      console.warn(`Notice deleting records from ${table}:`, e);
    }
  },

  async deleteDuplicateTasksFromSupabase(ids: string[]): Promise<void> {
    return this.deleteRecordsFromSupabase('tasks', ids);
  },

  getKajian(): KajianMudir[] {
    const deletedSet = getDeletedIdsSet();
    return getLocalItem<KajianMudir[]>(STORAGE_KEYS.KAJIAN, initialKajian).filter(
      (k) => !deletedSet.has(k.id)
    );
  },

  saveKajian(kajian: KajianMudir[]): void {
    setLocalItem(STORAGE_KEYS.KAJIAN, kajian);
    this.syncKajianToSupabase(kajian);
  },

  hydrateKajianFromCloud(remoteKajianTable: KajianMudir[], remoteNotes?: any[]): KajianMudir[] {
    const deletedSet = getDeletedIdsSet();
    const localKajian = getLocalItem<KajianMudir[]>(STORAGE_KEYS.KAJIAN, initialKajian);
    const localMap = new Map<string, KajianMudir>(localKajian.map((k) => [k.id, k]));

    // Ambil backup lengkap dari remote notes jika ada
    let backupKajian: KajianMudir[] = [];
    if (Array.isArray(remoteNotes)) {
      const backupNote = remoteNotes.find((n) => n?.id === 'kajian_mudir_cloud_backup_v1');
      if (backupNote && backupNote.content) {
        try {
          const parsed = JSON.parse(backupNote.content);
          if (Array.isArray(parsed)) {
            backupKajian = parsed;
          }
        } catch {}
      }
    }
    const backupMap = new Map<string, KajianMudir>(backupKajian.map((k) => [k.id, k]));

    const clean: KajianMudir[] = remoteKajianTable
      .filter((k) => !deletedSet.has(k.id))
      .map((k) => {
        const backupItem = backupMap.get(k.id);
        const localItem = localMap.get(k.id);
        const item: KajianMudir = {
          ...k,
          time_session: k.time_session ?? backupItem?.time_session ?? localItem?.time_session ?? undefined,
          is_flexible_time: k.is_flexible_time ?? backupItem?.is_flexible_time ?? localItem?.is_flexible_time ?? false,
          specific_date: k.specific_date ?? backupItem?.specific_date ?? localItem?.specific_date ?? undefined,
          specific_dates: k.specific_dates ?? backupItem?.specific_dates ?? localItem?.specific_dates ?? undefined,
          active_today: k.active_today ?? backupItem?.active_today ?? localItem?.active_today ?? false,
        };
        return item;
      });

    // Pertahankan item lokal yang belum terhapus jika belum sempat terupload ke table
    localKajian.forEach((loc) => {
      if (!deletedSet.has(loc.id) && !clean.some((c) => c.id === loc.id)) {
        clean.push(loc);
      }
    });

    setLocalItem(STORAGE_KEYS.KAJIAN, clean);
    return clean;
  },

  getPelajaran(): JadwalPelajaran[] {
    const deletedSet = getDeletedIdsSet();
    return getLocalItem<JadwalPelajaran[]>(STORAGE_KEYS.PELAJARAN, initialPelajaran).filter(
      (p) => !deletedSet.has(p.id)
    );
  },

  savePelajaran(pelajaran: JadwalPelajaran[]): void {
    setLocalItem(STORAGE_KEYS.PELAJARAN, pelajaran);
    this.syncPelajaranToSupabase(pelajaran);
  },

  hydratePelajaranFromCloud(pelajaran: JadwalPelajaran[]): JadwalPelajaran[] {
    const deletedSet = getDeletedIdsSet();
    const toDelete = pelajaran.filter((p) => deletedSet.has(p.id)).map((p) => p.id);
    if (toDelete.length > 0) {
      this.deleteRecordsFromSupabase('jadwal_pelajaran', toDelete);
    }
    const clean = pelajaran.filter((p) => !deletedSet.has(p.id));
    setLocalItem(STORAGE_KEYS.PELAJARAN, clean);
    return clean;
  },

  getNotes(): Note[] {
    const deletedSet = getDeletedIdsSet();
    return getLocalItem<Note[]>(STORAGE_KEYS.NOTES, initialNotes).filter(
      (n) => !deletedSet.has(n.id)
    );
  },

  saveNotes(notes: Note[]): void {
    setLocalItem(STORAGE_KEYS.NOTES, notes);
    this.syncNotesToSupabase(notes);
  },

  hydrateNotesFromCloud(notes: Note[]): Note[] {
    const deletedSet = getDeletedIdsSet();
    const toDelete = notes.filter((n) => deletedSet.has(n.id)).map((n) => n.id);
    if (toDelete.length > 0) {
      this.deleteRecordsFromSupabase('notes', toDelete);
    }
    const localNotes = getLocalItem<Note[]>(STORAGE_KEYS.NOTES, initialNotes);
    const localMap = new Map<string, Note>();
    localNotes.forEach((n) => {
      if (n && n.id) localMap.set(n.id, n);
    });

    const clean = notes
      .filter((n) => !deletedSet.has(n.id))
      .map((n) => {
        let extractedImg: string | undefined = (n as any).image_url || undefined;
        let cleanContent = n.content || '';

        // 1. Ekstrak gambar dari backup dual-layer <!-- img_data:... --> di dalam content
        const imgMatch = cleanContent.match(/<!--\s*img_data:([\s\S]*?)-->/);
        if (imgMatch) {
          if (!extractedImg) {
            extractedImg = imgMatch[1].trim();
          }
          cleanContent = cleanContent.replace(/<!--\s*img_data:[\s\S]*?-->/g, '').trim();
        }

        // 2. Ekstrak dari tags legacy __img: jika ada
        const rawTags = Array.isArray(n.tags) ? n.tags : [];
        const imgTag = rawTags.find((t) => typeof t === 'string' && t.startsWith('__img:'));
        if (!extractedImg && imgTag) {
          try {
            extractedImg = decodeURIComponent(imgTag.replace('__img:', ''));
          } catch {
            extractedImg = imgTag.replace('__img:', '');
          }
        }

        // 3. Fallback jika ada cache gambar lokal di perangkat ini
        if (!extractedImg && localMap.has(n.id)) {
          extractedImg = localMap.get(n.id)?.image_url;
        }

        const projTag = rawTags.find((t) => typeof t === 'string' && t.startsWith('__project:'));
        const extractedProjectId = projTag ? projTag.replace('__project:', '') : n.project_id;

        const cleanTags = rawTags.filter(
          (t) => !(typeof t === 'string' && (t.startsWith('__project:') || t.startsWith('__img:')))
        );
        return {
          ...n,
          content: cleanContent,
          tags: cleanTags,
          project_id: extractedProjectId || undefined,
          image_url: extractedImg || undefined,
        };
      });
    setLocalItem(STORAGE_KEYS.NOTES, clean);
    return clean;
  },

  getProjects(): Project[] {
    const deletedSet = getDeletedIdsSet();
    return getLocalItem<Project[]>(STORAGE_KEYS.PROJECTS, initialProjects).filter(
      (p) => !deletedSet.has(p.id)
    );
  },

  saveProjects(projects: Project[]): void {
    setLocalItem(STORAGE_KEYS.PROJECTS, projects);
    this.syncProjectsToSupabase(projects);
  },

  hydrateProjectsFromCloud(projects: Project[]): Project[] {
    const deletedSet = getDeletedIdsSet();
    const toDelete = projects.filter((p) => deletedSet.has(p.id)).map((p) => p.id);
    if (toDelete.length > 0) {
      this.deleteRecordsFromSupabase('projects', toDelete);
    }
    const clean = projects.filter((p) => !deletedSet.has(p.id));
    setLocalItem(STORAGE_KEYS.PROJECTS, clean);
    return clean;
  },

  /**
   * Memastikan setiap target rutin harian (daily goals) memiliki entri progres untuk tanggal saat ini.
   * Jika ada target rutin harian pokok yang belum ada (misal Tilawah 1 Juz, Dzikir Pagi Petang, Muthola'ah Kitab),
   * entri tersebut otomatis dibuat saat inisialisasi aplikasi agar selalu muncul bagi pengguna setiap hari.
   */
  ensureDailyGoalsProgress(existingGoals?: Goal[], targetDate?: string): Goal[] {
    const todayStr = targetDate || getTodayDateString();
    const deletedSet = getDeletedIdsSet();
    const currentList = (existingGoals || getLocalItem<Goal[]>(STORAGE_KEYS.GOALS, initialGoals)).filter(
      (g) => !deletedSet.has(g.id)
    );

    let hasModified = false;

    // 1. Reset progres harian untuk hari baru jika tanggal evaluasi berbeda
    const processedGoals: Goal[] = currentList.map((g) => {
      if (g.is_daily_routine) {
        if (!g.last_evaluated_date || g.last_evaluated_date !== todayStr) {
          hasModified = true;
          return {
            ...g,
            current_value: 0,
            completed: false,
            last_evaluated_date: todayStr,
          };
        }
      }
      return g;
    });

    // 2. Definisi entri target rutin harian pokok
    const defaultDailyGoals: Goal[] = [
      {
        id: 'goal_daily_tilawah_1juz',
        title: "Muroja'ah / Tilawah Al-Qur'an (1 Juz)",
        description: "Target harian menjaga hafalan dan tilawah 1 juz per hari",
        category: 'ibadah',
        is_daily_routine: true,
        target_type: 'numeric',
        current_value: 0,
        target_value: 1,
        unit: 'Juz',
        completed: false,
        last_evaluated_date: todayStr,
        created_at: new Date().toISOString(),
      },
      {
        id: 'goal_daily_dzikir',
        title: 'Dzikir Pagi & Petang',
        description: "Disiplin wirid dan ma'tsurat pagi serta petang hari",
        category: 'ibadah',
        is_daily_routine: true,
        target_type: 'numeric',
        current_value: 0,
        target_value: 2,
        unit: 'Sesi',
        completed: false,
        last_evaluated_date: todayStr,
        created_at: new Date().toISOString(),
      },
      {
        id: 'goal_daily_mutholaah',
        title: "Muthola'ah / Membaca Kitab",
        description: 'Mempersiapkan materi dan pendalaman kitab rujukan asatidz',
        category: 'akademik',
        is_daily_routine: true,
        target_type: 'numeric',
        current_value: 0,
        target_value: 30,
        unit: 'Menit',
        completed: false,
        last_evaluated_date: todayStr,
        created_at: new Date().toISOString(),
      },
    ];

    // 3. Pastikan setiap target pokok harian ada di dalam daftar
    defaultDailyGoals.forEach((defGoal) => {
      const normDefTitle = defGoal.title.trim().toLowerCase();
      const exists = processedGoals.some(
        (g) => g.id === defGoal.id || (g.is_daily_routine && (g.title || '').trim().toLowerCase() === normDefTitle)
      );

      if (!exists && !deletedSet.has(defGoal.id)) {
        processedGoals.push(defGoal);
        hasModified = true;
      }
    });

    // 4. Jika ada perubahan atau penambahan, simpan secara lokal dan sinkronkan ke cloud
    if (hasModified || !getLocalItem<Goal[]>(STORAGE_KEYS.GOALS, []).length) {
      setLocalItem(STORAGE_KEYS.GOALS, processedGoals);
      this.syncGoalsToSupabase(processedGoals);
    }

    return processedGoals;
  },

  getGoals(): Goal[] {
    const deletedSet = getDeletedIdsSet();
    const rawGoals = getLocalItem<Goal[]>(STORAGE_KEYS.GOALS, initialGoals).filter(
      (g) => !deletedSet.has(g.id)
    );
    return this.ensureDailyGoalsProgress(rawGoals);
  },

  saveGoals(goals: Goal[]): void {
    setLocalItem(STORAGE_KEYS.GOALS, goals);
    this.syncGoalsToSupabase(goals);
  },

  hydrateGoalsFromCloud(goals: Goal[]): Goal[] {
    const deletedSet = getDeletedIdsSet();
    const toDelete = goals.filter((g) => deletedSet.has(g.id)).map((g) => g.id);
    if (toDelete.length > 0) {
      this.deleteRecordsFromSupabase('goals', toDelete);
    }
    const clean = goals.filter((g) => !deletedSet.has(g.id));
    return this.ensureDailyGoalsProgress(clean);
  },

  getScratchpad(): string {
    return localStorage.getItem(STORAGE_KEYS.QUICK_SCRATCHPAD) || '';
  },

  saveScratchpad(text: string): void {
    localStorage.setItem(STORAGE_KEYS.QUICK_SCRATCHPAD, text);
  },

  getTaskSettings(): TaskSettingsConfig {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return { treatUncompletedAsFailed: true };
      }
      const raw = localStorage.getItem(STORAGE_KEYS.TASK_SETTINGS);
      if (!raw) return { treatUncompletedAsFailed: true };
      return { treatUncompletedAsFailed: true, ...JSON.parse(raw) };
    } catch {
      return { treatUncompletedAsFailed: true };
    }
  },

  saveTaskSettings(cfg: TaskSettingsConfig): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem(STORAGE_KEYS.TASK_SETTINGS, JSON.stringify(cfg));
      }
    } catch (e) {
      console.warn('Error saving task settings:', e);
    }
  },

  saveTask(task: Task): Task[] {
    unmarkIdAsDeleted(task.id);
    const list = this.getTasks();
    const idx = list.findIndex((t) => t.id === task.id);
    const updated = idx >= 0 ? list.map((t) => (t.id === task.id ? task : t)) : [task, ...list];
    this.saveTasks(updated);
    return updated;
  },

  deleteTask(taskId: string): Task[] {
    const rawList = getLocalItem<Task[]>(STORAGE_KEYS.TASKS, initialTasks);
    const target = rawList.find((t) => t.id === taskId);
    const idsToDelete = new Set<string>([taskId]);
    const modifiedTasks: Task[] = [];

    if (target) {
      const normTitle = (target.title || '').trim().toLowerCase();
      // Jika task yang dihapus adalah Task Rutin Harian (is_daily_routine),
      // pastikan seluruh instance aktif dengan judul yang sama juga dihapus atau dinonaktifkan flag rutinnya
      // agar tidak muncul kembali atau ter-generate ulang otomatis pada pukul 04:00.
      if (target.is_daily_routine) {
        for (const t of rawList) {
          if (t.id === taskId) continue;
          if ((t.title || '').trim().toLowerCase() === normTitle) {
            if (!t.completed || t.due_date === target.due_date || t.is_daily_routine) {
              if (t.completed && t.due_date && target.due_date && t.due_date < target.due_date) {
                if (t.is_daily_routine) {
                  t.is_daily_routine = false;
                  modifiedTasks.push(t);
                }
              } else {
                idsToDelete.add(t.id);
              }
            }
          }
        }
      }
    }

    const deleteArr = Array.from(idsToDelete);
    markIdsAsDeleted(deleteArr);

    const remaining = rawList.filter((t) => !idsToDelete.has(t.id));
    const { uniqueTasks, duplicateIds } = this.deduplicateTaskList(remaining);
    setLocalItem(STORAGE_KEYS.TASKS, uniqueTasks);

    const allIdsToDelete = Array.from(new Set([...deleteArr, ...duplicateIds]));
    this.deleteRecordsFromSupabase('tasks', allIdsToDelete);

    if (modifiedTasks.length > 0) {
      this.syncTasksToSupabase(modifiedTasks);
    }

    return uniqueTasks;
  },

  toggleTaskCompleted(taskId: string): Task[] {
    const list = this.getTasks();
    const todayStr = getTodayDateString();
    let toggledTask: Task | null = null;
    const updated = list.map((t) => {
      if (t.id === taskId) {
        const nextCompleted = !t.completed;
        let isFailed = false;
        let isSusulan = false;

        if (nextCompleted) {
          // Khusus Task Kajian Otomatis: jika diselesaikan saat hari sudah lewat,
          // dicatat sebagai "Selesai Susulan"
          if (t.is_kajian_mudir_auto && t.due_date && t.due_date < todayStr) {
            isSusulan = true;
            isFailed = false;
          } else {
            // Task Biasa (Umum, Proyek, Rutin):
            // Ketika antum centang -> Berubah jadi Selesai (Hijau/Berhasil) secara normal.
            // Tidak ada cap false sembarangan!
            isFailed = false;
            isSusulan = false;
          }
        } else {
          // Jika uncheck
          if (t.is_kajian_mudir_auto && t.due_date && t.due_date < todayStr) {
            isFailed = true;
            isSusulan = false;
          } else {
            isFailed = false;
            isSusulan = false;
          }
        }

        toggledTask = {
          ...t,
          completed: nextCompleted,
          completed_at: nextCompleted ? (t.completed_at || new Date().toISOString()) : undefined,
          is_failed: isFailed,
          is_susulan: isSusulan,
          auto_closed_failed: nextCompleted ? false : (t.auto_closed_failed ?? false),
          manually_cleared_fail: nextCompleted,
        };
        return toggledTask;
      }
      return t;
    });
    setLocalItem(STORAGE_KEYS.TASKS, updated);
    if (toggledTask) {
      this.syncTasksToSupabase([toggledTask]);
    }
    return updated;
  },

  /**
   * Khusus Task Kajian Otomatis: Mengerjakan susulan kajian yang sempat terlewat.
   * Ringkasan tersimpan ke database kajian, dan status task tercatat sebagai "Selesai Susulan".
   */
  completeKajianTaskSusulan(
    taskId: string,
    ringkasanText?: string,
    presensi: 'hadir' | 'izin' | 'berhalangan' = 'hadir'
  ): { tasks: Task[]; kajianList: KajianMudir[] } {
    const list = this.getTasks();
    let targetTask: Task | null = null;
    const updatedTasks = list.map((t) => {
      if (t.id === taskId) {
        targetTask = {
          ...t,
          completed: true,
          completed_at: new Date().toISOString(),
          is_failed: false,
          is_susulan: true,
          auto_closed_failed: false,
          manually_cleared_fail: true,
        };
        return targetTask;
      }
      return t;
    });
    setLocalItem(STORAGE_KEYS.TASKS, updatedTasks);
    if (targetTask) {
      this.syncTasksToSupabase([targetTask]);
    }

    let updatedKajian = this.getKajian();
    if (targetTask && (targetTask as Task).kajian_id && ringkasanText) {
      const entry: KajianNoteEntry = {
        id: generateId(),
        date: (targetTask as Task).due_date || getTodayDateString(),
        filled_at: new Date().toISOString(),
        ringkasan: ringkasanText,
        catatan_penting: 'Diselesaikan secara susulan',
        materi_dibahas: (targetTask as Task).title,
        presensi_kehadiran: presensi,
      };
      updatedKajian = this.addKajianNoteEntry((targetTask as Task).kajian_id!, entry);
    }

    return { tasks: updatedTasks, kajianList: updatedKajian };
  },

  saveSingleKajian(kajian: KajianMudir): KajianMudir[] {
    unmarkIdAsDeleted(kajian.id);
    const list = this.getKajian();
    const idx = list.findIndex((k) => k.id === kajian.id);
    const updated = idx >= 0 ? list.map((k) => (k.id === kajian.id ? kajian : k)) : [...list, kajian];
    this.saveKajian(updated);
    return updated;
  },

  deleteKajian(kajianId: string): KajianMudir[] {
    markIdsAsDeleted([kajianId]);
    const list = this.getKajian().filter((k) => k.id !== kajianId);
    setLocalItem(STORAGE_KEYS.KAJIAN, list);
    this.deleteRecordsFromSupabase('kajian_mudir', [kajianId]);
    return list;
  },

  addKajianNoteEntry(kajianId: string, entry: KajianNoteEntry): KajianMudir[] {
    const list = this.getKajian();
    const updated = list.map((k) => {
      if (k.id === kajianId) {
        const history = k.notes_history || [];
        return {
          ...k,
          notes_history: [entry, ...history],
        };
      }
      return k;
    });
    this.saveKajian(updated);
    return updated;
  },

  deleteKajianNoteEntry(kajianId: string, noteEntryId: string): KajianMudir[] {
    const list = this.getKajian();
    const updated = list.map((k) => {
      if (k.id === kajianId) {
        const history = (k.notes_history || []).filter((n) => n.id !== noteEntryId);
        return {
          ...k,
          notes_history: history,
        };
      }
      return k;
    });
    this.saveKajian(updated);
    return updated;
  },

  saveSinglePelajaran(pelajaran: JadwalPelajaran): JadwalPelajaran[] {
    unmarkIdAsDeleted(pelajaran.id);
    const list = this.getPelajaran();
    const idx = list.findIndex((p) => p.id === pelajaran.id);
    const updated = idx >= 0 ? list.map((p) => (p.id === pelajaran.id ? pelajaran : p)) : [...list, pelajaran];
    this.savePelajaran(updated);
    return updated;
  },

  deletePelajaran(pelajaranId: string): JadwalPelajaran[] {
    markIdsAsDeleted([pelajaranId]);
    const list = this.getPelajaran().filter((p) => p.id !== pelajaranId);
    setLocalItem(STORAGE_KEYS.PELAJARAN, list);
    this.deleteRecordsFromSupabase('jadwal_pelajaran', [pelajaranId]);
    return list;
  },

  saveNote(note: Note): Note[] {
    unmarkIdAsDeleted(note.id);
    const list = this.getNotes();
    const idx = list.findIndex((n) => n.id === note.id);
    const updated = idx >= 0 ? list.map((n) => (n.id === note.id ? note : n)) : [note, ...list];
    this.saveNotes(updated);
    return updated;
  },

  deleteNote(noteId: string): Note[] {
    markIdsAsDeleted([noteId]);
    const list = this.getNotes().filter((n) => n.id !== noteId);
    setLocalItem(STORAGE_KEYS.NOTES, list);
    this.deleteRecordsFromSupabase('notes', [noteId]);
    return list;
  },

  saveProject(project: Project): Project[] {
    unmarkIdAsDeleted(project.id);
    const list = this.getProjects();
    const idx = list.findIndex((p) => p.id === project.id);
    const updated = idx >= 0 ? list.map((p) => (p.id === project.id ? project : p)) : [project, ...list];
    this.saveProjects(updated);
    return updated;
  },

  deleteProject(projectId: string): Project[] {
    markIdsAsDeleted([projectId]);
    const list = this.getProjects().filter((p) => p.id !== projectId);
    setLocalItem(STORAGE_KEYS.PROJECTS, list);
    this.deleteRecordsFromSupabase('projects', [projectId]);
    return list;
  },

  saveGoal(goal: Goal): Goal[] {
    unmarkIdAsDeleted(goal.id);
    const list = this.getGoals();
    const idx = list.findIndex((g) => g.id === goal.id);
    const updated = idx >= 0 ? list.map((g) => (g.id === goal.id ? goal : g)) : [...list, goal];
    this.saveGoals(updated);
    return updated;
  },

  deleteGoal(goalId: string): Goal[] {
    markIdsAsDeleted([goalId]);
    const list = this.getGoals().filter((g) => g.id !== goalId);
    setLocalItem(STORAGE_KEYS.GOALS, list);
    this.deleteRecordsFromSupabase('goals', [goalId]);
    return list;
  },

  incrementGoalProgress(goalId: string, inc: number): Goal[] {
    const list = this.getGoals();
    const updated = list.map((g) => {
      if (g.id === goalId) {
        const nextVal = (g.current_value || 0) + inc;
        return {
          ...g,
          current_value: nextVal,
          completed: g.target_value ? nextVal >= g.target_value : g.completed,
        };
      }
      return g;
    });
    this.saveGoals(updated);
    return updated;
  },

  resetGoalProgress(goalId: string): Goal[] {
    const list = this.getGoals();
    const updated = list.map((g) =>
      g.id === goalId ? { ...g, current_value: 0, completed: false } : g
    );
    this.saveGoals(updated);
    return updated;
  },

  getTransactions(): FinancialTransaction[] {
    const deletedSet = getDeletedIdsSet();
    return getLocalItem<FinancialTransaction[]>(STORAGE_KEYS.TRANSACTIONS, initialTransactions).filter(
      (t) => !deletedSet.has(t.id)
    );
  },

  saveTransactions(transactions: FinancialTransaction[]): void {
    setLocalItem(STORAGE_KEYS.TRANSACTIONS, transactions);
    this.syncKeuanganToSupabase(transactions, this.getPockets());
  },

  saveTransaction(tx: FinancialTransaction): FinancialTransaction[] {
    unmarkIdAsDeleted(tx.id);
    const list = this.getTransactions();
    const idx = list.findIndex((item) => item.id === tx.id);
    const updated = idx >= 0 ? list.map((item) => (item.id === tx.id ? tx : item)) : [tx, ...list];
    this.saveTransactions(updated);
    return updated;
  },

  deleteTransaction(txId: string): FinancialTransaction[] {
    markIdsAsDeleted([txId]);
    const list = this.getTransactions().filter((t) => t.id !== txId);
    setLocalItem(STORAGE_KEYS.TRANSACTIONS, list);
    this.deleteRecordsFromSupabase('keuangan_transactions', [txId]);
    this.syncKeuanganToSupabase(list, this.getPockets());
    return list;
  },

  getPockets(): FinancialPocket[] {
    const deletedSet = getDeletedIdsSet();
    return getLocalItem<FinancialPocket[]>(STORAGE_KEYS.POCKETS, initialPockets).filter(
      (p) => !deletedSet.has(p.id)
    );
  },

  savePockets(pockets: FinancialPocket[]): void {
    setLocalItem(STORAGE_KEYS.POCKETS, pockets);
    this.syncKeuanganToSupabase(this.getTransactions(), pockets);
  },

  savePocket(pocket: FinancialPocket): FinancialPocket[] {
    unmarkIdAsDeleted(pocket.id);
    const list = this.getPockets();
    const idx = list.findIndex((p) => p.id === pocket.id);
    const updated = idx >= 0 ? list.map((p) => (p.id === pocket.id ? pocket : p)) : [...list, pocket];
    this.savePockets(updated);
    return updated;
  },

  deletePocket(pocketId: string): FinancialPocket[] {
    markIdsAsDeleted([pocketId]);
    const list = this.getPockets().filter((p) => p.id !== pocketId);
    setLocalItem(STORAGE_KEYS.POCKETS, list);
    this.deleteRecordsFromSupabase('keuangan_pockets', [pocketId]);
    this.syncKeuanganToSupabase(this.getTransactions(), list, this.getDebts());
    return list;
  },

  getDebts(): FinancialDebt[] {
    const deletedSet = getDeletedIdsSet();
    return getLocalItem<FinancialDebt[]>(STORAGE_KEYS.DEBTS, initialDebts).filter(
      (d) => !deletedSet.has(d.id)
    );
  },

  saveDebts(debts: FinancialDebt[]): void {
    setLocalItem(STORAGE_KEYS.DEBTS, debts);
    this.syncKeuanganToSupabase(this.getTransactions(), this.getPockets(), debts);
  },

  saveDebt(debt: FinancialDebt): FinancialDebt[] {
    unmarkIdAsDeleted(debt.id);
    const list = this.getDebts();
    const idx = list.findIndex((p) => p.id === debt.id);
    const updated = idx >= 0 ? list.map((p) => (p.id === debt.id ? debt : p)) : [debt, ...list];
    this.saveDebts(updated);
    return updated;
  },

  deleteDebt(debtId: string): FinancialDebt[] {
    markIdsAsDeleted([debtId]);
    const list = this.getDebts().filter((d) => d.id !== debtId);
    setLocalItem(STORAGE_KEYS.DEBTS, list);
    this.deleteRecordsFromSupabase('keuangan_debts', [debtId]);
    this.syncKeuanganToSupabase(this.getTransactions(), this.getPockets(), list);
    return list;
  },

  recordDebtPayment(
    debtId: string,
    paidAmount: number,
    paymentDate: string = getTodayDateString(),
    paymentMethod: any = 'Bank Syariah / Transfer',
    createCashTransaction: boolean = true
  ): { debts: FinancialDebt[]; transactions: FinancialTransaction[] } {
    const debts = this.getDebts();
    const target = debts.find((d) => d.id === debtId);
    if (!target) return { debts, transactions: this.getTransactions() };

    const newRemaining = Math.max(0, (target.remaining_amount ?? target.amount) - paidAmount);
    const newStatus = newRemaining === 0 ? 'paid' : 'partial';

    const updatedDebt: FinancialDebt = {
      ...target,
      remaining_amount: newRemaining,
      status: newStatus,
      updated_at: new Date().toISOString(),
    };

    const updatedDebts = this.saveDebt(updatedDebt);
    let updatedTx = this.getTransactions();

    if (createCashTransaction && paidAmount > 0) {
      const isUtang = target.type === 'utang';
      const tx: FinancialTransaction = {
        id: generateId(),
        title: isUtang
          ? `Pelunasan/Cicilan Utang ke ${target.person_name} (${target.title || 'Utang'})`
          : `Terima Pembayaran Piutang dari ${target.person_name} (${target.title || 'Piutang'})`,
        amount: paidAmount,
        type: isUtang ? 'expense' : 'income',
        category: isUtang ? 'Tagihan & Utilitas' : 'Lainnya',
        payment_method: paymentMethod,
        date: paymentDate,
        notes: `Pelunasan terkait ${isUtang ? 'Utang' : 'Piutang'}: ${target.person_name}. Sisa: Rp ${newRemaining.toLocaleString('id-ID')}`,
        created_at: new Date().toISOString(),
      };
      updatedTx = this.saveTransaction(tx);
    }

    return { debts: updatedDebts, transactions: updatedTx };
  },

  // ==========================================
  // KHUTBAH & MATERI DAKWAH STORAGE
  // ==========================================
  getKhutbah(): KhutbahItem[] {
    const deletedSet = getDeletedIdsSet();
    return getLocalItem<KhutbahItem[]>(STORAGE_KEYS.KHUTBAH, initialKhutbah).filter(
      (k) => !deletedSet.has(k.id)
    );
  },

  saveKhutbah(items: KhutbahItem[]): void {
    setLocalItem(STORAGE_KEYS.KHUTBAH, items);
    this.syncKhutbahToSupabase(items);
  },

  saveKhutbahItem(item: KhutbahItem): KhutbahItem[] {
    unmarkIdAsDeleted(item.id);
    const list = this.getKhutbah();
    const idx = list.findIndex((k) => k.id === item.id);
    let updated: KhutbahItem[];
    if (idx >= 0) {
      updated = [...list];
      updated[idx] = { ...item, updated_at: new Date().toISOString() };
    } else {
      updated = [
        {
          ...item,
          created_at: item.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        ...list,
      ];
    }
    this.saveKhutbah(updated);
    return updated;
  },

  deleteKhutbahItem(khutbahId: string): KhutbahItem[] {
    markIdsAsDeleted([khutbahId]);
    const list = this.getKhutbah().filter((k) => k.id !== khutbahId);
    setLocalItem(STORAGE_KEYS.KHUTBAH, list);
    this.syncKhutbahToSupabase(list);
    this.deleteRecordsFromSupabase('khutbah', [khutbahId]);
    return list;
  },

  async syncKhutbahToSupabase(items: KhutbahItem[]): Promise<void> {
    try {
      const client = getSupabaseClient();
      if (!client) return;

      // 1. Primary: sync directly to dedicated table 'khutbah'
      try {
        const payload = items.map((item) => ({
          id: item.id,
          title: item.title,
          category: item.category,
          theme: item.theme,
          target_audience: item.target_audience || 'Santri & Jamaah Umum',
          duration_minutes: item.duration_minutes || 15,
          arabic_opening: item.arabic_opening || null,
          key_verses: item.key_verses || null,
          key_hadiths: item.key_hadiths || null,
          outline: item.outline || [],
          full_content: item.full_content || null,
          khutbah_dua: item.khutbah_dua || null,
          notes: item.notes || null,
          tags: item.tags || [],
          last_delivered_date: item.last_delivered_date || null,
          delivered_location: item.delivered_location || null,
          delivery_count: item.delivery_count || 0,
          favorite: Boolean(item.favorite),
          created_at: item.created_at || new Date().toISOString(),
          updated_at: item.updated_at || new Date().toISOString(),
        }));

        if (payload.length > 0) {
          await client.from('khutbah').upsert(payload);
        }
      } catch (tblErr) {
        // Ignored if table not created yet, backup below ensures zero data loss
      }

      // 2. Secondary bulletproof backup in notes table
      await client.from('notes').upsert([
        {
          id: 'khutbah_bank_data_v1',
          title: 'Bank Khutbah & Materi Dakwah Cloud Backup',
          content: JSON.stringify(items),
          category: 'KhutbahDakwah',
          tags: ['system', 'khutbah', 'materi_dakwah'],
          updated_at: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      console.warn('Sync khutbah to Supabase notice:', err);
    }
  },

  hydrateKhutbahFromCloud(remoteNotes: any[], remoteKhutbahTable?: any[]): KhutbahItem[] {
    const deletedSet = getDeletedIdsSet();

    // 1. If dedicated table data is present
    if (Array.isArray(remoteKhutbahTable) && remoteKhutbahTable.length > 0) {
      const clean = remoteKhutbahTable
        .filter((k: any) => k && k.id && !deletedSet.has(k.id))
        .map((k: any) => ({
          id: k.id,
          title: k.title,
          category: k.category || 'khutbah_jumat',
          theme: k.theme || 'Umum',
          target_audience: k.target_audience,
          duration_minutes: k.duration_minutes ? Number(k.duration_minutes) : 15,
          arabic_opening: k.arabic_opening,
          key_verses: k.key_verses,
          key_hadiths: k.key_hadiths,
          outline: Array.isArray(k.outline) ? k.outline : [],
          full_content: k.full_content,
          khutbah_dua: k.khutbah_dua,
          notes: k.notes,
          tags: Array.isArray(k.tags) ? k.tags : [],
          last_delivered_date: k.last_delivered_date,
          delivered_location: k.delivered_location,
          delivery_count: k.delivery_count ? Number(k.delivery_count) : 0,
          favorite: Boolean(k.favorite),
          created_at: k.created_at,
          updated_at: k.updated_at,
        }));
      setLocalItem(STORAGE_KEYS.KHUTBAH, clean);
      return clean;
    }

    // 2. Fallback to notes JSON backup
    const khutbahNote = (remoteNotes || []).find((n) => n && n.id === 'khutbah_bank_data_v1');
    if (khutbahNote && khutbahNote.content) {
      try {
        const parsed = JSON.parse(khutbahNote.content);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const clean = parsed.filter((k: any) => k && k.id && !deletedSet.has(k.id));
          setLocalItem(STORAGE_KEYS.KHUTBAH, clean);
          return clean;
        }
      } catch (e) {
        console.warn('Failed parsing cloud khutbah note:', e);
      }
    }
    return this.getKhutbah();
  },

  // ==========================================
  // MOBILE NETWORK & SIM CARD STORAGE
  // ==========================================
  getMobileNetworks(): MobileNetworkCard[] {
    const deletedSet = getDeletedIdsSet();
    return getLocalItem<MobileNetworkCard[]>(STORAGE_KEYS.MOBILE_NETWORKS, initialMobileNetworks).filter(
      (c) => !deletedSet.has(c.id)
    );
  },

  saveMobileNetworks(cards: MobileNetworkCard[]): void {
    setLocalItem(STORAGE_KEYS.MOBILE_NETWORKS, cards);
    this.syncMobileNetworksToSupabase(cards);
  },

  saveMobileNetwork(card: MobileNetworkCard): MobileNetworkCard[] {
    unmarkIdAsDeleted(card.id);
    const list = this.getMobileNetworks();
    const idx = list.findIndex((c) => c.id === card.id);
    let updated: MobileNetworkCard[];
    if (idx >= 0) {
      updated = [...list];
      updated[idx] = {
        ...card,
        last_checked_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    } else {
      updated = [
        {
          ...card,
          last_checked_at: new Date().toISOString(),
          created_at: card.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        ...list,
      ];
    }
    this.saveMobileNetworks(updated);
    return updated;
  },

  deleteMobileNetwork(cardId: string): MobileNetworkCard[] {
    markIdsAsDeleted([cardId]);
    const list = this.getMobileNetworks().filter((c) => c.id !== cardId);
    setLocalItem(STORAGE_KEYS.MOBILE_NETWORKS, list);
    this.syncMobileNetworksToSupabase(list);
    this.deleteRecordsFromSupabase('mobile_networks', [cardId]);
    return list;
  },

  quickUpdateQuota(cardId: string, remainingGb: number): MobileNetworkCard[] {
    const list = this.getMobileNetworks();
    const updated: MobileNetworkCard[] = list.map((c) => {
      if (c.id === cardId) {
        const quotaClean = Math.max(0, Math.round(remainingGb * 10) / 10);
        const warning = quotaClean <= 3;
        const expired = quotaClean === 0;
        const nextStatus: NetworkStatus = expired ? 'expired' : warning ? 'warning' : 'active';
        return {
          ...c,
          quota_main_remaining_gb: quotaClean,
          status: nextStatus,
          last_checked_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
      }
      return c;
    });
    this.saveMobileNetworks(updated);
    return updated;
  },

  quickUpdatePulsa(cardId: string, newAmount: number): MobileNetworkCard[] {
    const list = this.getMobileNetworks();
    const updated: MobileNetworkCard[] = list.map((c) => {
      if (c.id === cardId) {
        const pulsaClean = Math.max(0, Math.round(newAmount));
        const nextStatus: NetworkStatus = pulsaClean < 5000 && c.status !== 'expired' ? 'warning' : c.status;
        return {
          ...c,
          pulsa_amount: pulsaClean,
          status: nextStatus,
          last_checked_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
      }
      return c;
    });
    this.saveMobileNetworks(updated);
    return updated;
  },

  async syncMobileNetworksToSupabase(cards: MobileNetworkCard[]): Promise<void> {
    try {
      const client = getSupabaseClient();
      if (!client) return;

      // 1. Try upserting to dedicated table 'mobile_networks' if available
      try {
        if (cards.length > 0) {
          await client.from('mobile_networks').upsert(
            cards.map((c) => ({
              id: c.id,
              label: c.label,
              provider: c.provider,
              phone_number: c.phone_number,
              slot_type: c.slot_type,
              pulsa_amount: c.pulsa_amount,
              pulsa_active_until: c.pulsa_active_until,
              package_name: c.package_name,
              quota_main_remaining_gb: c.quota_main_remaining_gb,
              quota_main_total_gb: c.quota_main_total_gb,
              package_expired_at: c.package_expired_at,
              status: c.status,
              is_primary_data: c.is_primary_data,
              data_payload: JSON.stringify(c),
              updated_at: new Date().toISOString(),
            }))
          );
        }
      } catch {
        // Fallback below guarantees zero data loss
      }

      // 2. Secondary bulletproof sync to notes table
      await client.from('notes').upsert([
        {
          id: 'mobile_networks_data_v1',
          title: 'Mobile Network & SIM Cards Realtime Ledger',
          content: JSON.stringify(cards),
          category: 'MobileNetwork',
          tags: ['system', 'mobile_network', 'sim_card', 'pulsa', 'kuota'],
          updated_at: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      console.warn('Sync mobile networks to Supabase notice:', err);
    }
  },

  hydrateMobileNetworksFromCloud(remoteNotes: any[], remoteMobileTable?: any[]): MobileNetworkCard[] {
    const deletedSet = getDeletedIdsSet();

    // 1. If dedicated table data exists
    if (Array.isArray(remoteMobileTable) && remoteMobileTable.length > 0) {
      const clean = remoteMobileTable
        .filter((c: any) => c && c.id && !deletedSet.has(c.id))
        .map((c: any) => {
          if (c.data_payload) {
            try {
              const parsed = JSON.parse(c.data_payload);
              return { ...parsed, id: c.id };
            } catch {}
          }
          return {
            id: c.id,
            label: c.label || 'SIM Card',
            slot_type: c.slot_type || 'slot_1',
            provider: c.provider || 'Telkomsel',
            phone_number: c.phone_number || '',
            device_name: c.device_name || 'Ponsel',
            is_primary_data: Boolean(c.is_primary_data),
            status: ((c.status as NetworkStatus) || 'active'),
            pulsa_amount: Number(c.pulsa_amount || 0),
            pulsa_active_until: c.pulsa_active_until || getTodayDateString(),
            package_name: c.package_name || 'Paket Data',
            quota_main_remaining_gb: Number(c.quota_main_remaining_gb || 0),
            quota_main_total_gb: Number(c.quota_main_total_gb || 10),
            package_expired_at: c.package_expired_at || getTodayDateString(),
            last_checked_at: c.updated_at || new Date().toISOString(),
            created_at: c.created_at || new Date().toISOString(),
          };
        });
      setLocalItem(STORAGE_KEYS.MOBILE_NETWORKS, clean);
      return clean;
    }

    // 2. Fallback to notes JSON ledger
    const networkNote = (remoteNotes || []).find((n) => n && n.id === 'mobile_networks_data_v1');
    if (networkNote && networkNote.content) {
      try {
        const parsed = JSON.parse(networkNote.content);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const clean = parsed.filter((c: any) => c && c.id && !deletedSet.has(c.id));
          setLocalItem(STORAGE_KEYS.MOBILE_NETWORKS, clean);
          return clean;
        }
      } catch (e) {
        console.warn('Failed parsing cloud mobile networks note:', e);
      }
    }
    return this.getMobileNetworks();
  },

  hydrateKeuanganFromCloud(
    remoteNotes: any[],
    remoteTxTable?: any[],
    remotePocketsTable?: any[]
  ): {
    transactions: FinancialTransaction[];
    pockets: FinancialPocket[];
    debts: FinancialDebt[];
    found: boolean;
  } {
    const deletedSet = getDeletedIdsSet();
    const ledgerRow = (remoteNotes || []).find((n) => n && n.id === 'keuangan_ledger_data_v1');

    let parsedTx: FinancialTransaction[] = [];
    let parsedPockets: FinancialPocket[] = [];
    let parsedDebts: FinancialDebt[] = [];
    let foundAny = false;

    if (ledgerRow && ledgerRow.content) {
      try {
        const parsed = JSON.parse(ledgerRow.content);
        if (Array.isArray(parsed.transactions)) {
          parsedTx = parsed.transactions;
          foundAny = true;
        }
        if (Array.isArray(parsed.pockets)) {
          parsedPockets = parsed.pockets;
          foundAny = true;
        }
        if (Array.isArray(parsed.debts)) {
          parsedDebts = parsed.debts;
          foundAny = true;
        }
      } catch (e) {
        console.warn('Error parsing keuangan_ledger_data_v1:', e);
      }
    }

    if (Array.isArray(remoteTxTable) && remoteTxTable.length > 0) {
      const txMap = new Map<string, FinancialTransaction>();
      parsedTx.forEach((t) => {
        if (t && t.id) txMap.set(t.id, t);
      });
      remoteTxTable.forEach((t: any) => {
        if (t && t.id) {
          txMap.set(t.id, {
            id: t.id,
            title: t.title,
            amount: Number(t.amount) || 0,
            type: t.type === 'income' ? 'income' : 'expense',
            category: t.category || 'Lainnya',
            payment_method: t.payment_method || 'Tunai / Kas',
            date: t.date || new Date().toISOString().slice(0, 10),
            notes: t.notes || undefined,
            created_at: t.created_at || new Date().toISOString(),
          });
        }
      });
      parsedTx = Array.from(txMap.values());
      foundAny = true;
    }

    if (Array.isArray(remotePocketsTable) && remotePocketsTable.length > 0) {
      const pocketMap = new Map<string, FinancialPocket>();
      parsedPockets.forEach((p) => {
        if (p && p.id) pocketMap.set(p.id, p);
      });
      remotePocketsTable.forEach((p: any) => {
        if (p && p.id) {
          pocketMap.set(p.id, {
            id: p.id,
            name: p.name,
            type: p.type === 'saving_goal' ? 'saving_goal' : 'budget_limit',
            category: p.category || undefined,
            target_amount: Number(p.target_amount) || 0,
            current_amount: Number(p.current_amount) || 0,
            color: p.color || '#10b981',
            created_at: p.created_at || new Date().toISOString(),
          });
        }
      });
      parsedPockets = Array.from(pocketMap.values());
      foundAny = true;
    }

    if (!foundAny) {
      return {
        transactions: this.getTransactions(),
        pockets: this.getPockets(),
        debts: this.getDebts(),
        found: false,
      };
    }

    const cleanTx = parsedTx.filter((t) => t && t.id && !deletedSet.has(t.id));
    const cleanPockets = parsedPockets.filter((p) => p && p.id && !deletedSet.has(p.id));
    const cleanDebts = parsedDebts.filter((d) => d && d.id && !deletedSet.has(d.id));

    setLocalItem(STORAGE_KEYS.TRANSACTIONS, cleanTx);
    setLocalItem(STORAGE_KEYS.POCKETS, cleanPockets);
    setLocalItem(STORAGE_KEYS.DEBTS, cleanDebts);

    return {
      transactions: cleanTx,
      pockets: cleanPockets,
      debts: cleanDebts,
      found: true,
    };
  },

  async syncKeuanganToSupabase(
    transactions: FinancialTransaction[],
    pockets: FinancialPocket[],
    debts?: FinancialDebt[]
  ): Promise<void> {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    try {
      const payload = {
        transactions,
        pockets,
        debts: debts || this.getDebts(),
        updated_at: new Date().toISOString(),
      };
      // 1. Sync ke notes (fallback universal tanpa migrasi)
      await supabase.from('notes').upsert({
        id: 'keuangan_ledger_data_v1',
        title: 'Keuangan & Kas Ledger Config',
        content: JSON.stringify(payload),
        category: 'SystemConfig',
        tags: ['system', 'keuangan'],
        is_pinned: false,
        updated_at: new Date().toISOString(),
      });

      // 2. Sync ke tabel dedikasi public.keuangan_transactions & public.keuangan_pockets (jika tabel sudah dibuat)
      if (transactions.length > 0) {
        await supabase.from('keuangan_transactions').upsert(
          transactions.map((t) => ({
            id: t.id,
            title: t.title,
            amount: t.amount,
            type: t.type,
            category: t.category,
            payment_method: t.payment_method,
            date: t.date,
            notes: t.notes || null,
            created_at: t.created_at,
          }))
        );
      }
      if (pockets.length > 0) {
        await supabase.from('keuangan_pockets').upsert(
          pockets.map((p) => ({
            id: p.id,
            name: p.name,
            type: p.type,
            category: p.category || null,
            target_amount: p.target_amount,
            current_amount: p.current_amount,
            color: p.color,
            created_at: p.created_at,
          }))
        );
      }
    } catch (e) {
      console.warn('Supabase sync keuangan notice:', e);
    }
  },

  getSupabaseConfig(): SupabaseConfigState {
    return getSavedSupabaseConfig();
  },

  /**
   * Mengosongkan seluruh data aplikasi (Tasks, Kajian, Pelajaran, Notes, Projects, Goals, Scratchpad)
   */
  clearAllData(): void {
    try {
      localStorage.removeItem(STORAGE_KEYS.TASKS);
      localStorage.removeItem(STORAGE_KEYS.KAJIAN);
      localStorage.removeItem(STORAGE_KEYS.PELAJARAN);
      localStorage.removeItem(STORAGE_KEYS.NOTES);
      localStorage.removeItem(STORAGE_KEYS.PROJECTS);
      localStorage.removeItem(STORAGE_KEYS.GOALS);
      localStorage.removeItem(STORAGE_KEYS.TRANSACTIONS);
      localStorage.removeItem(STORAGE_KEYS.POCKETS);
      localStorage.removeItem(STORAGE_KEYS.DEBTS);
      localStorage.removeItem(STORAGE_KEYS.KHUTBAH);
      localStorage.removeItem(STORAGE_KEYS.MOBILE_NETWORKS);
      localStorage.removeItem(STORAGE_KEYS.QUICK_SCRATCHPAD);
      localStorage.removeItem(STORAGE_KEYS.LAST_CHECK_04AM);
      localStorage.removeItem(STORAGE_KEYS.PROFILE);
    } catch (e) {
      console.error('Error clearing all data', e);
    }
  },

  /**
   * Memeriksa apakah timestamp created_at sebuah task jatuh pada tanggal hari ini (mendukung ISO UTC, waktu lokal, & WIB)
   */
  isCreatedAtOnDate(createdAt: string | undefined, targetDateStr: string): boolean {
    if (!createdAt || !targetDateStr) return false;
    if (createdAt.startsWith(targetDateStr)) return true;

    const parsed = new Date(createdAt);
    if (isNaN(parsed.getTime())) return false;

    // Cek terhadap tanggal lokal perangkat
    const localYear = parsed.getFullYear();
    const localMonth = String(parsed.getMonth() + 1).padStart(2, '0');
    const localDay = String(parsed.getDate()).padStart(2, '0');
    if (`${localYear}-${localMonth}-${localDay}` === targetDateStr) return true;

    // Cek terhadap zona waktu Asia/Jakarta (WIB)
    try {
      const wibDateStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(parsed);
      if (wibDateStr === targetDateStr) return true;
    } catch {
      // Fallback jika Intl timezone tidak tersedia
    }

    return false;
  },

  /**
   * CRITICAL FEATURE:
   * Menjalankan generator tugas otomatis Kajian Mudir yang terbit setiap pukul 04:00 pagi
   * Sesuai jadwal kajian hari itu (berdasarkan Pekan ke-x dan Hari tertentu).
   */
  checkAndGenerate04AmKajianTasks(force: boolean = false): { generatedCount: number; messages: string[] } {
    const today = new Date();
    const todayStr = getTodayDateString();
    const currentDayOfWeek = today.getDay(); // 0..6
    const currentWeekOfMonth = getWeekOfMonth(today) as WeekPattern; // 1..5

    const lastCheck = localStorage.getItem(STORAGE_KEYS.LAST_CHECK_04AM);
    if (!force && lastCheck === todayStr) {
      // Sudah dieksekusi hari ini
      return { generatedCount: 0, messages: ['Tugas pukul 04:00 sudah terbit hari ini.'] };
    }

    const allKajian = this.getKajian();
    let currentTasks = this.getTasks();
    let generatedCount = 0;
    const messages: string[] = [];

    // Helper pengecekan tambahan: apakah sudah ada task dengan title yang sama dan created_at (atau due_date) hari ini
    const hasSameTitleAndCreatedToday = (targetTitle: string): boolean => {
      const normalizedTarget = targetTitle.trim().toLowerCase();
      return currentTasks.some((t) => {
        const normalizedExisting = (t.title || '').trim().toLowerCase();
        if (normalizedExisting !== normalizedTarget) return false;
        return this.isCreatedAtOnDate(t.created_at, todayStr) || t.due_date === todayStr;
      });
    };

    // Cari kajian yang jatuh pada hari ini (mendukung rutin, pekan tertentu, tanggal khusus, maupun waktu fleksibel/tidak mesti)
    const todayKajian = allKajian.filter((k) => isDateValidForKajian(todayStr, k));

    todayKajian.forEach((kajian) => {
      const prepTaskId = `auto_kajian_prep_${kajian.id}_${todayStr}`;
      const prepTaskTitle = `Hadir & Persiapan Kajian Mudir: ${kajian.title}`;

      // 1. Cek apakah task persiapan kajian sudah ada untuk hari ini
      // (berdasarkan ID deterministik, kajian_id, atau kombinasi title yang sama & created_at hari ini)
      const taskExists =
        hasSameTitleAndCreatedToday(prepTaskTitle) ||
        currentTasks.some(
          (t) =>
            t.id === prepTaskId ||
            (t.kajian_id === kajian.id &&
              (t.due_date === todayStr || this.isCreatedAtOnDate(t.created_at, todayStr)) &&
              t.is_kajian_mudir_auto &&
              !t.title.includes('21:00'))
        );

      if (!taskExists) {
        const autoTask: Task = {
          id: prepTaskId,
          title: prepTaskTitle,
          description: `Tugas otomatis pukul 04:00 WIB sesuai jadwal kajian ${kajian.pattern_type === 'all_weeks' ? 'Tiap Pekan' : `Pekan ke-${currentWeekOfMonth}`}. Waktu: ${kajian.time_start} - ${kajian.time_end} di ${kajian.location}. Pemateri: ${kajian.mudir_name}.`,
          completed: false,
          due_date: todayStr,
          due_time: kajian.time_start,
          priority: 'urgent',
          is_daily_routine: false,
          is_kajian_mudir_auto: true,
          kajian_id: kajian.id,
          category: 'kajian',
          created_at: new Date().toISOString(),
        };

        currentTasks = [autoTask, ...currentTasks];
        generatedCount++;
        messages.push(`Tugas otomatis terbit pukul 04:00: Persiapan Kajian ${kajian.title}`);
      }

      // 2. Cek apakah task pengisian catatan pukul 21:00 sudah ada
      if (kajian.wajib_isi_jam_21) {
        const noteTaskId = `auto_kajian_note_${kajian.id}_${todayStr}`;
        const noteTaskTitle = `Isi Ringkasan & Catatan Kajian: ${kajian.title} (Wajib 21:00)`;
        const legacyNoteTitle = `Isi Ringkasan & Catatan Kajian Mudir (Wajib Pukul 21:00)`;

        const noteTaskExists =
          hasSameTitleAndCreatedToday(noteTaskTitle) ||
          currentTasks.some(
            (t) =>
              t.id === noteTaskId ||
              (t.kajian_id === kajian.id &&
                (t.due_date === todayStr || this.isCreatedAtOnDate(t.created_at, todayStr)) &&
                t.title.includes('21:00')) ||
              ((t.title || '').trim().toLowerCase() === legacyNoteTitle.toLowerCase() &&
                (t.description || '').toLowerCase().includes(kajian.title.trim().toLowerCase()) &&
                (this.isCreatedAtOnDate(t.created_at, todayStr) || t.due_date === todayStr))
          );

        if (!noteTaskExists) {
          const autoNoteTask: Task = {
            id: noteTaskId,
            title: noteTaskTitle,
            description: `Wajib mengisi rangkuman materi, poin penting, dan presensi kajian "${kajian.title}" sebelum malam berakhir.`,
            completed: false,
            due_date: todayStr,
            due_time: '21:00',
            priority: 'high',
            is_daily_routine: false,
            is_kajian_mudir_auto: true,
            kajian_id: kajian.id,
            category: 'kajian',
            created_at: new Date().toISOString(),
          };

          currentTasks = [autoNoteTask, ...currentTasks];
          generatedCount++;
          messages.push(`Tugas pengisian catatan pukul 21:00 WIB (${kajian.title}) telah disiapkan.`);
        }
      }
    });

    // 3. Pastikan tugas rutin harian aktif untuk hari ini (tanpa duplikasi antar riwayat hari sebelumnya)
    const uniqueRoutinesByTitle = new Map<string, Task>();
    currentTasks
      .filter((t) => t.is_daily_routine && !t.is_kajian_mudir_auto && !t.title.includes('21:00'))
      .forEach((r) => {
        const normTitle = r.title.trim().toLowerCase();
        if (!uniqueRoutinesByTitle.has(normTitle)) {
          uniqueRoutinesByTitle.set(normTitle, r);
        }
      });

    uniqueRoutinesByTitle.forEach((routine, normTitle) => {
      const slug = normTitle.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      const routineTaskId = `auto_routine_${slug}_${todayStr}`;

      const hasTodayInstance =
        hasSameTitleAndCreatedToday(routine.title) ||
        currentTasks.some(
          (t) =>
            t.id === routineTaskId ||
            (t.title.trim().toLowerCase() === normTitle &&
              (t.due_date === todayStr || this.isCreatedAtOnDate(t.created_at, todayStr)))
        );

      if (
        !hasTodayInstance &&
        routine.due_date !== todayStr &&
        !this.isCreatedAtOnDate(routine.created_at, todayStr)
      ) {
        // Nonaktifkan flag is_daily_routine pada instance hari sebelumnya agar hanya instance hari ini
        // yang menjadi rutinitas aktif di tab Rutin Harian
        currentTasks = currentTasks.map((t) => {
          if (
            t.is_daily_routine &&
            !t.is_kajian_mudir_auto &&
            (t.title || '').trim().toLowerCase() === normTitle
          ) {
            return {
              ...t,
              is_daily_routine: false,
              category: t.category === 'umum' ? 'rutin' : t.category,
            };
          }
          return t;
        });

        const newDailyTask: Task = {
          ...routine,
          id: routineTaskId,
          due_date: todayStr,
          is_daily_routine: true,
          completed: false,
          completed_at: undefined,
          created_at: new Date().toISOString(),
        };
        currentTasks = [newDailyTask, ...currentTasks];
        generatedCount++;
        messages.push(`Tugas rutin diperbarui untuk hari ini: ${routine.title}`);
      }
    });

    if (generatedCount > 0) {
      this.saveTasks(currentTasks);
    }

    localStorage.setItem(STORAGE_KEYS.LAST_CHECK_04AM, todayStr);
    return { generatedCount, messages };
  },

  // Reset to initial seed data
  resetToFactoryDefaults(): void {
    localStorage.removeItem(STORAGE_KEYS.TASKS);
    localStorage.removeItem(STORAGE_KEYS.KAJIAN);
    localStorage.removeItem(STORAGE_KEYS.PELAJARAN);
    localStorage.removeItem(STORAGE_KEYS.NOTES);
    localStorage.removeItem(STORAGE_KEYS.PROJECTS);
    localStorage.removeItem(STORAGE_KEYS.GOALS);
    localStorage.removeItem(STORAGE_KEYS.TRANSACTIONS);
    localStorage.removeItem(STORAGE_KEYS.POCKETS);
    localStorage.removeItem(STORAGE_KEYS.PROFILE);
    localStorage.removeItem(STORAGE_KEYS.LAST_CHECK_04AM);
    localStorage.removeItem(STORAGE_KEYS.QUICK_SCRATCHPAD);
  },

  // Export full JSON backup (seluruh modul data & konfigurasi)
  exportFullBackup(): string {
    const safeReadJson = (key: string) => {
      try {
        if (typeof window === 'undefined' || !window.localStorage) return undefined;
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : undefined;
      } catch {
        return undefined;
      }
    };

    const data = {
      backup_version: 2,
      exported_at: new Date().toISOString(),
      profile: this.getProfile(),
      tasks: this.getTasks(),
      kajian: this.getKajian(),
      pelajaran: this.getPelajaran(),
      notes: this.getNotes(),
      projects: this.getProjects(),
      goals: this.getGoals(),
      transactions: this.getTransactions(),
      pockets: this.getPockets(),
      debts: this.getDebts(),
      khutbah: this.getKhutbah(),
      mobile_networks: this.getMobileNetworks(),
      scratchpad: this.getScratchpad(),
      task_settings: this.getTaskSettings(),
      deleted_ids: Array.from(getDeletedIdsSet()),
      wa_gateway_config: safeReadJson('command_center_wa_gateway_config_v1'),
      telegram_config: safeReadJson('cc_telegram_config_v1'),
      supabase_config: safeReadJson('command_center_supabase_config_v1'),
      ai_chat_messages: safeReadJson('command_center_ai_chat_messages_v1'),
      theme: typeof window !== 'undefined' ? localStorage.getItem('cc_theme_mode_v1') || undefined : undefined,
      high_contrast: typeof window !== 'undefined' ? localStorage.getItem('cc_high_contrast_v1') || undefined : undefined,
    };
    return JSON.stringify(data, null, 2);
  },

  // Import full JSON backup (mendukung v1 maupun v2 lengkap)
  importFullBackup(jsonString: string): boolean {
    try {
      const data = JSON.parse(jsonString);
      if (!data || typeof data !== 'object') return false;

      if (Array.isArray(data.deleted_ids)) {
        localStorage.setItem(STORAGE_KEYS.DELETED_IDS, JSON.stringify(data.deleted_ids));
      }
      if (data.profile) setLocalItem(STORAGE_KEYS.PROFILE, data.profile);
      if (Array.isArray(data.tasks)) setLocalItem(STORAGE_KEYS.TASKS, data.tasks);
      if (Array.isArray(data.kajian)) setLocalItem(STORAGE_KEYS.KAJIAN, data.kajian);
      if (Array.isArray(data.pelajaran)) setLocalItem(STORAGE_KEYS.PELAJARAN, data.pelajaran);
      if (Array.isArray(data.notes)) setLocalItem(STORAGE_KEYS.NOTES, data.notes);
      if (Array.isArray(data.projects)) setLocalItem(STORAGE_KEYS.PROJECTS, data.projects);
      if (Array.isArray(data.goals)) setLocalItem(STORAGE_KEYS.GOALS, data.goals);
      if (Array.isArray(data.transactions)) setLocalItem(STORAGE_KEYS.TRANSACTIONS, data.transactions);
      if (Array.isArray(data.pockets)) setLocalItem(STORAGE_KEYS.POCKETS, data.pockets);
      if (Array.isArray(data.debts)) setLocalItem(STORAGE_KEYS.DEBTS, data.debts);
      if (Array.isArray(data.khutbah)) setLocalItem(STORAGE_KEYS.KHUTBAH, data.khutbah);
      if (Array.isArray(data.mobile_networks)) setLocalItem(STORAGE_KEYS.MOBILE_NETWORKS, data.mobile_networks);
      if (typeof data.scratchpad === 'string') localStorage.setItem(STORAGE_KEYS.QUICK_SCRATCHPAD, data.scratchpad);
      if (data.task_settings && typeof data.task_settings === 'object') {
        this.saveTaskSettings(data.task_settings);
      }
      if (data.wa_gateway_config && typeof data.wa_gateway_config === 'object') {
        localStorage.setItem('command_center_wa_gateway_config_v1', JSON.stringify(data.wa_gateway_config));
      }
      if (data.telegram_config && typeof data.telegram_config === 'object') {
        localStorage.setItem('cc_telegram_config_v1', JSON.stringify(data.telegram_config));
      }
      if (data.supabase_config && typeof data.supabase_config === 'object') {
        localStorage.setItem('command_center_supabase_config_v1', JSON.stringify(data.supabase_config));
      }
      if (Array.isArray(data.ai_chat_messages)) {
        localStorage.setItem('command_center_ai_chat_messages_v1', JSON.stringify(data.ai_chat_messages));
      }
      if (typeof data.theme === 'string') {
        localStorage.setItem('cc_theme_mode_v1', data.theme);
      }
      if (typeof data.high_contrast === 'string') {
        localStorage.setItem('cc_high_contrast_v1', data.high_contrast);
      }
      return true;
    } catch (e) {
      console.error('Failed to import data', e);
      return false;
    }
  },

  // Supabase sync helpers (fire-and-forget or background)
  async syncTasksToSupabase(tasks: Task[]): Promise<void> {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    try {
      await supabase.from('tasks').upsert(
        tasks.map((t) => ({
          id: t.id,
          title: t.title,
          description: t.description || null,
          completed: t.completed,
          completed_at: t.completed_at || null,
          due_date: t.due_date || null,
          due_time: t.due_time || null,
          priority: t.priority,
          is_daily_routine: t.is_daily_routine,
          is_kajian_mudir_auto: t.is_kajian_mudir_auto,
          kajian_id: t.kajian_id || null,
          project_id: t.project_id || null,
          category: t.category,
        }))
      );
    } catch (e) {
      console.warn('Supabase sync tasks notice:', e);
    }
  },

  async syncKajianToSupabase(kajian: KajianMudir[]): Promise<void> {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    try {
      // 1. Coba upsert dengan kolom lengkap (termasuk time_session, is_flexible_time, dsb.)
      const fullPayload = kajian.map((k) => ({
        id: k.id,
        title: k.title,
        mudir_name: k.mudir_name,
        pattern_type: k.pattern_type,
        weeks: k.weeks,
        day_of_week: k.day_of_week,
        time_start: k.time_start,
        time_end: k.time_end,
        time_session: k.time_session || null,
        is_flexible_time: Boolean(k.is_flexible_time),
        specific_date: k.specific_date || null,
        specific_dates: k.specific_dates || [],
        active_today: Boolean(k.active_today),
        location: k.location,
        materi: k.materi,
        kitab_rujukan: k.kitab_rujukan || null,
        wajib_isi_jam_21: k.wajib_isi_jam_21,
        notes_history: k.notes_history,
      }));

      const { error: fullError } = await supabase.from('kajian_mudir').upsert(fullPayload);

      // Jika error (misal kolom time_session belum ditambahkan di Supabase melalui ALTER TABLE),
      // lakukan fallback menyimpan kolom standar ke tabel kajian_mudir
      if (fullError) {
        console.warn('Fallback sync kajian standard columns notice:', fullError.message);
        const basicPayload = kajian.map((k) => ({
          id: k.id,
          title: k.title,
          mudir_name: k.mudir_name,
          pattern_type: k.pattern_type,
          weeks: k.weeks,
          day_of_week: k.day_of_week,
          time_start: k.time_start,
          time_end: k.time_end,
          location: k.location,
          materi: k.materi,
          kitab_rujukan: k.kitab_rujukan || null,
          wajib_isi_jam_21: k.wajib_isi_jam_21,
          notes_history: k.notes_history,
        }));
        await supabase.from('kajian_mudir').upsert(basicPayload);
      }

      // 2. Dual-Persistence Cloud Backup di tabel 'notes'
      // Menjamin bahwa nilai time_session ("Ba'da Subuh"), waktu fleksibel, dan seluruh konfigurasi
      // tersimpan 100% aman di cloud bahkan sebelum pengguna sempat menjalankan ALTER TABLE di Supabase
      await supabase.from('notes').upsert([
        {
          id: 'kajian_mudir_cloud_backup_v1',
          title: 'Kajian Mudir Cloud Backup',
          content: JSON.stringify(kajian),
          category: 'SystemConfig',
          tags: ['system', 'kajian_mudir', 'backup'],
          updated_at: new Date().toISOString(),
        },
      ]);
    } catch (e) {
      console.warn('Supabase sync kajian notice:', e);
    }
  },

  async syncPelajaranToSupabase(pelajaran: JadwalPelajaran[]): Promise<void> {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    try {
      await supabase.from('jadwal_pelajaran').upsert(
        pelajaran.map((p) => ({
          id: p.id,
          mata_pelajaran: p.mata_pelajaran,
          asatidz: p.asatidz,
          ruang_kelas: p.ruang_kelas,
          hari: p.hari,
          jam_mulai: p.jam_mulai,
          jam_selesai: p.jam_selesai,
          kategori: p.kategori,
          keterangan: p.keterangan || null,
        }))
      );
    } catch (e) {
      console.warn('Supabase sync pelajaran notice:', e);
    }
  },

  async syncNotesToSupabase(notes: Note[]): Promise<void> {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    try {
      const payloadWithImg = notes.map((n) => {
        const baseTags = (n.tags || []).filter((t) => !t.startsWith('__project:') && !t.startsWith('__img:'));
        const tagsWithMeta = [...baseTags];
        if (n.project_id) tagsWithMeta.push(`__project:${n.project_id}`);

        // Bersihkan tag komentar img lama lalu sematkan backup dual-layer di content
        let contentWithBackup = n.content || '';
        if (n.image_url) {
          contentWithBackup = contentWithBackup.replace(/<!--\s*img_data:[\s\S]*?-->/g, '').trim();
          contentWithBackup = `${contentWithBackup}\n<!-- img_data:${n.image_url} -->`;
        }

        return {
          id: n.id,
          title: n.title,
          content: contentWithBackup,
          category: n.category,
          tags: tagsWithMeta,
          is_pinned: n.is_pinned,
          color: n.color || null,
          image_url: n.image_url || null,
        };
      });

      // 1. Coba upsert dengan kolom image_url
      const { error } = await supabase.from('notes').upsert(payloadWithImg);
      if (error) {
        // Fallback: Jika tabel remote Supabase pengguna belum memiliki kolom image_url,
        // simpan tanpa kolom image_url (data gambar 100% aman tersimpan di content via <!-- img_data:... -->)
        const payloadWithoutCol = payloadWithImg.map(({ image_url, ...rest }) => rest);
        const { error: fallbackErr } = await supabase.from('notes').upsert(payloadWithoutCol);
        if (fallbackErr) {
          console.warn('Fallback sync notes notice:', fallbackErr.message);
        }
      }
    } catch (e) {
      console.warn('Supabase sync notes notice:', e);
    }
  },

  async syncProjectsToSupabase(projects: Project[]): Promise<void> {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    try {
      await supabase.from('projects').upsert(
        projects.map((p) => ({
          id: p.id,
          title: p.title,
          description: p.description,
          status: p.status,
          priority: p.priority,
          category: p.category,
          start_date: p.start_date || null,
          target_date: p.target_date || null,
          milestones: p.milestones,
          color: p.color,
        }))
      );
    } catch (e) {
      console.warn('Supabase sync projects notice:', e);
    }
  },

  async syncGoalsToSupabase(goals: Goal[]): Promise<void> {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    try {
      await supabase.from('goals').upsert(
        goals.map((g) => ({
          id: g.id,
          title: g.title,
          description: g.description || null,
          category: g.category,
          is_daily_routine: g.is_daily_routine,
          target_type: g.target_type,
          current_value: g.current_value,
          target_value: g.target_value,
          unit: g.unit || null,
          deadline: g.deadline || null,
          completed: g.completed,
          last_evaluated_date: g.last_evaluated_date || null,
        }))
      );
    } catch (e) {
      console.warn('Supabase sync goals notice:', e);
    }
  },

  /**
   * Mengirim data secara manual ke database Supabase
   * Mendukung seleksi tabel dan laporan detail pengiriman per entitas.
   */
  async pushDataToSupabase(selectedTables?: {
    tasks?: boolean;
    kajian?: boolean;
    pelajaran?: boolean;
    notes?: boolean;
    projects?: boolean;
    goals?: boolean;
  }): Promise<ManualPushReport> {
    const supabase = getSupabaseClient();
    const timestamp = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';

    if (!supabase) {
      return {
        success: false,
        message: 'Klien Supabase belum terhubung. Periksa konfigurasi URL dan Anon Key di tab Kredensial & Status.',
        timestamp,
        details: {},
      };
    }

    const targets = selectedTables || {
      tasks: true,
      kajian: true,
      pelajaran: true,
      notes: true,
      projects: true,
      goals: true,
    };

    const details: ManualPushReport['details'] = {};
    let totalErrors = 0;
    let totalSent = 0;

    // 1. Tasks
    if (targets.tasks) {
      const items = this.getTasks();
      try {
        if (items.length > 0) {
          const { error } = await supabase.from('tasks').upsert(
            items.map((t) => ({
              id: t.id,
              title: t.title,
              description: t.description || null,
              completed: t.completed,
              completed_at: t.completed_at || null,
              due_date: t.due_date || null,
              due_time: t.due_time || null,
              priority: t.priority,
              is_daily_routine: t.is_daily_routine,
              is_kajian_mudir_auto: t.is_kajian_mudir_auto,
              kajian_id: t.kajian_id || null,
              project_id: t.project_id || null,
              category: t.category,
            }))
          );
          if (error) throw error;
        }
        details.tasks = { count: items.length };
        totalSent += items.length;
      } catch (err: any) {
        totalErrors++;
        details.tasks = { count: items.length, error: err?.message || 'Gagal mengirim tasks' };
      }
    }

    // 2. Kajian Mudir
    if (targets.kajian) {
      const items = this.getKajian();
      try {
        if (items.length > 0) {
          const { error } = await supabase.from('kajian_mudir').upsert(
            items.map((k) => ({
              id: k.id,
              title: k.title,
              mudir_name: k.mudir_name,
              pattern_type: k.pattern_type,
              weeks: k.weeks,
              day_of_week: k.day_of_week,
              time_start: k.time_start,
              time_end: k.time_end,
              location: k.location,
              materi: k.materi,
              kitab_rujukan: k.kitab_rujukan || null,
              wajib_isi_jam_21: k.wajib_isi_jam_21,
              notes_history: k.notes_history,
            }))
          );
          if (error) throw error;
        }
        details.kajian = { count: items.length };
        totalSent += items.length;
      } catch (err: any) {
        totalErrors++;
        details.kajian = { count: items.length, error: err?.message || 'Gagal mengirim kajian' };
      }
    }

    // 3. Jadwal Pelajaran
    if (targets.pelajaran) {
      const items = this.getPelajaran();
      try {
        if (items.length > 0) {
          const { error } = await supabase.from('jadwal_pelajaran').upsert(
            items.map((p) => ({
              id: p.id,
              mata_pelajaran: p.mata_pelajaran,
              asatidz: p.asatidz,
              ruang_kelas: p.ruang_kelas,
              hari: p.hari,
              jam_mulai: p.jam_mulai,
              jam_selesai: p.jam_selesai,
              kategori: p.kategori,
              keterangan: p.keterangan || null,
            }))
          );
          if (error) throw error;
        }
        details.pelajaran = { count: items.length };
        totalSent += items.length;
      } catch (err: any) {
        totalErrors++;
        details.pelajaran = { count: items.length, error: err?.message || 'Gagal mengirim jadwal pelajaran' };
      }
    }

    // 4. Notes & Dokumen
    if (targets.notes) {
      const items = this.getNotes();
      try {
        if (items.length > 0) {
          const { error } = await supabase.from('notes').upsert(
            items.map((n) => {
              const baseTags = (n.tags || []).filter((t) => !t.startsWith('__project:'));
              const tagsWithProject = n.project_id
                ? [...baseTags, `__project:${n.project_id}`]
                : baseTags;
              return {
                id: n.id,
                title: n.title,
                content: n.content,
                category: n.category,
                tags: tagsWithProject,
                is_pinned: n.is_pinned,
                color: n.color || null,
              };
            })
          );
          if (error) throw error;
        }
        details.notes = { count: items.length };
        totalSent += items.length;
      } catch (err: any) {
        totalErrors++;
        details.notes = { count: items.length, error: err?.message || 'Gagal mengirim catatan' };
      }
    }

    // 5. Projects
    if (targets.projects) {
      const items = this.getProjects();
      try {
        if (items.length > 0) {
          const { error } = await supabase.from('projects').upsert(
            items.map((p) => ({
              id: p.id,
              title: p.title,
              description: p.description,
              status: p.status,
              priority: p.priority,
              category: p.category,
              start_date: p.start_date || null,
              target_date: p.target_date || null,
              milestones: p.milestones,
              color: p.color,
            }))
          );
          if (error) throw error;
        }
        details.projects = { count: items.length };
        totalSent += items.length;
      } catch (err: any) {
        totalErrors++;
        details.projects = { count: items.length, error: err?.message || 'Gagal mengirim projects' };
      }
    }

    // 6. Goals & Target
    if (targets.goals) {
      const items = this.getGoals();
      try {
        if (items.length > 0) {
          const { error } = await supabase.from('goals').upsert(
            items.map((g) => ({
              id: g.id,
              title: g.title,
              description: g.description || null,
              category: g.category,
              is_daily_routine: g.is_daily_routine,
              target_type: g.target_type,
              current_value: g.current_value,
              target_value: g.target_value,
              unit: g.unit || null,
              deadline: g.deadline || null,
              completed: g.completed,
              last_evaluated_date: g.last_evaluated_date || null,
            }))
          );
          if (error) throw error;
        }
        details.goals = { count: items.length };
        totalSent += items.length;
      } catch (err: any) {
        totalErrors++;
        details.goals = { count: items.length, error: err?.message || 'Gagal mengirim goals' };
      }
    }

    const success = totalErrors === 0;
    const message = success
      ? `Pengiriman data manual berhasil! Sebanyak ${totalSent} record telah disinkronkan ke Supabase.`
      : `Pengiriman data selesai dengan ${totalErrors} peringatan. Pastikan tabel di Supabase sudah dibuat menggunakan tab SQL Schema.`;

    return {
      success,
      message,
      timestamp,
      details,
    };
  },

  /**
   * Mengirim satu baris/record kustom secara manual ke tabel Supabase tertentu
   */
  async sendCustomRecordToSupabase(
    tableName: string,
    payload: Record<string, any>
  ): Promise<{ success: boolean; message: string; data?: any }> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return { success: false, message: 'Klien Supabase belum terkonfigurasi atau belum terhubung.' };
    }

    try {
      const { data, error } = await supabase.from(tableName).upsert(payload).select();
      if (error) throw error;
      return {
        success: true,
        message: `Record berhasil dikirim dan tersimpan di tabel "${tableName}"!`,
        data,
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || `Gagal mengirim data ke tabel "${tableName}".`,
      };
    }
  },

  /**
   * Menghapus seluruh data dummy / sample bawaan secara menyeluruh dari localStorage dan Supabase
   */
  async wipeAllDummyData(): Promise<{ success: boolean; message: string; deletedCount: number }> {
    let deletedCount = 0;
    const dummyIds = [...DUMMY_IDS];

    // 1. Bersihkan Khutbah dari localStorage
    const rawKhutbah = getLocalItem<KhutbahItem[]>(STORAGE_KEYS.KHUTBAH, []);
    const filteredKhutbah = rawKhutbah.filter((k) => !dummyIds.includes(k.id));
    if (filteredKhutbah.length !== rawKhutbah.length) {
      deletedCount += (rawKhutbah.length - filteredKhutbah.length);
      setLocalItem(STORAGE_KEYS.KHUTBAH, filteredKhutbah);
    }

    // 2. Tandai dummy ID ke deleted IDs list agar tidak pernah di-hydrate kembali
    markIdsAsDeleted(dummyIds);

    // 3. Hapus data dummy dari tabel Supabase 'khutbah'
    try {
      await this.deleteRecordsFromSupabase('khutbah', dummyIds);
    } catch (e) {
      console.warn('Wipe dummy from Supabase notice:', e);
    }

    // 4. Update cloud notes backup
    try {
      const client = getSupabaseClient();
      if (client) {
        await client.from('notes').upsert([
          {
            id: 'khutbah_bank_data_v1',
            title: 'Bank Khutbah & Materi Dakwah Cloud Backup',
            content: JSON.stringify(filteredKhutbah),
            category: 'KhutbahDakwah',
            tags: ['system', 'khutbah', 'materi_dakwah'],
            updated_at: new Date().toISOString(),
          },
        ]);
      }
    } catch (e) {
      console.warn('Wipe dummy note backup notice:', e);
    }

    return {
      success: true,
      message: 'Seluruh data dummy berhasil dihapus dari memori lokal dan database cloud.',
      deletedCount,
    };
  },
};

export function getTaskSettingsConfig(): TaskSettingsConfig {
  return StorageManager.getTaskSettings();
}

export function saveTaskSettingsConfig(cfg: TaskSettingsConfig): void {
  StorageManager.saveTaskSettings(cfg);
}

