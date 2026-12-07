import { createClient, SupabaseClient } from '@supabase/supabase-js';

const STORAGE_KEY_SUPABASE = 'command_center_supabase_config_v1';

export interface SupabaseConfigState {
  url: string;
  anonKey: string;
  connected: boolean;
  lastSynced?: string;
  error?: string;
}

export interface TableDiagnosticResult {
  tableName: string;
  label: string;
  exists: boolean;
  canRead: boolean;
  canWrite: boolean;
  rowCount: number;
  localRowCount: number;
  status: 'healthy' | 'missing' | 'permission_denied' | 'error';
  errorMessage?: string;
  latencyMs: number;
  suggestedSql: string;
}

export interface SchemaDiagnosticReport {
  overallStatus: 'all_healthy' | 'partial_healthy' | 'not_configured' | 'critical_error';
  testedAt: string;
  url: string;
  connected: boolean;
  tables: TableDiagnosticResult[];
  healthyCount: number;
  missingCount: number;
  errorCount: number;
  totalLatencyMs: number;
  remediationSql: string;
  quotaExceeded?: boolean;
  errorSummary?: string;
}

let lastQuotaExceededAt: string | null = null;
let lastQuotaErrorMessage: string | null = null;

export function isSupabaseQuotaExceededError(err: any): boolean {
  if (!err) return false;
  const status = Number(err?.status || err?.code || 0);
  const raw = String(
    err?.message || err?.error_description || err?.details || err?.hint || (typeof err === 'string' ? err : '')
  ).toLowerCase();
  return (
    status === 402 ||
    raw.includes('exceed_egress_quota') ||
    raw.includes('egress_quota') ||
    raw.includes('egress quota') ||
    raw.includes('status code 402') ||
    (raw.includes('restricted') && raw.includes('quota'))
  );
}

export function getClientSupabaseHealth(): { quotaExceeded: boolean; lastError?: string; detectedAt?: string } {
  return {
    quotaExceeded: Boolean(lastQuotaExceededAt),
    lastError: lastQuotaErrorMessage || undefined,
    detectedAt: lastQuotaExceededAt || undefined,
  };
}

export const TABLE_SCHEMAS: Record<
  string,
  { label: string; sql: string; policySql: string; probeData: (id: string) => any }
> = {
  tasks: {
    label: 'Tasks & Todos',
    sql: `CREATE TABLE IF NOT EXISTS public.tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  completed BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  due_date DATE,
  due_time TEXT,
  priority TEXT DEFAULT 'medium',
  is_daily_routine BOOLEAN DEFAULT FALSE,
  is_kajian_mudir_auto BOOLEAN DEFAULT FALSE,
  kajian_id TEXT,
  project_id TEXT,
  category TEXT DEFAULT 'umum',
  created_at TIMESTAMPTZ DEFAULT NOW()
);`,
    policySql: `ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public all for tasks" ON public.tasks;
CREATE POLICY "Allow public all for tasks" ON public.tasks FOR ALL USING (true) WITH CHECK (true);`,
    probeData: (id: string) => ({
      id,
      title: '__diagnostic_probe__',
      completed: false,
    }),
  },
  kajian_mudir: {
    label: 'Kajian Mudir',
    sql: `CREATE TABLE IF NOT EXISTS public.kajian_mudir (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  mudir_name TEXT NOT NULL,
  pattern_type TEXT DEFAULT 'all_weeks',
  weeks INT[] DEFAULT '{1,2,3,4,5}',
  day_of_week INT NOT NULL,
  time_start TEXT NOT NULL,
  time_end TEXT NOT NULL,
  time_session TEXT,
  is_flexible_time BOOLEAN DEFAULT FALSE,
  specific_date DATE,
  specific_dates JSONB DEFAULT '[]'::jsonb,
  active_today BOOLEAN DEFAULT FALSE,
  location TEXT,
  materi TEXT NOT NULL,
  kitab_rujukan TEXT,
  wajib_isi_jam_21 BOOLEAN DEFAULT TRUE,
  notes_history JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);`,
    policySql: `ALTER TABLE public.kajian_mudir ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public all for kajian_mudir" ON public.kajian_mudir;
CREATE POLICY "Allow public all for kajian_mudir" ON public.kajian_mudir FOR ALL USING (true) WITH CHECK (true);`,
    probeData: (id: string) => ({
      id,
      title: '__diagnostic_probe__',
      mudir_name: 'Probe',
      day_of_week: 1,
      time_start: '00:00',
      time_end: '00:00',
      materi: 'Probe',
    }),
  },
  jadwal_pelajaran: {
    label: 'Jadwal Pelajaran',
    sql: `CREATE TABLE IF NOT EXISTS public.jadwal_pelajaran (
  id TEXT PRIMARY KEY,
  mata_pelajaran TEXT NOT NULL,
  asatidz TEXT NOT NULL,
  ruang_kelas TEXT NOT NULL,
  hari INT NOT NULL,
  jam_mulai TEXT NOT NULL,
  jam_selesai TEXT NOT NULL,
  kategori TEXT NOT NULL,
  keterangan TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);`,
    policySql: `ALTER TABLE public.jadwal_pelajaran ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public all for jadwal_pelajaran" ON public.jadwal_pelajaran;
CREATE POLICY "Allow public all for jadwal_pelajaran" ON public.jadwal_pelajaran FOR ALL USING (true) WITH CHECK (true);`,
    probeData: (id: string) => ({
      id,
      mata_pelajaran: '__diagnostic_probe__',
      asatidz: 'Probe',
      ruang_kelas: 'Probe',
      hari: 1,
      jam_mulai: '00:00',
      jam_selesai: '00:00',
      kategori: 'Probe',
    }),
  },
  notes: {
    label: 'Notes & Dokumen',
    sql: `CREATE TABLE IF NOT EXISTS public.notes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT DEFAULT 'Umum',
  tags TEXT[] DEFAULT '{}',
  is_pinned BOOLEAN DEFAULT FALSE,
  color TEXT,
  image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);`,
    policySql: `ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public all for notes" ON public.notes;
CREATE POLICY "Allow public all for notes" ON public.notes FOR ALL USING (true) WITH CHECK (true);`,
    probeData: (id: string) => ({
      id,
      title: '__diagnostic_probe__',
      content: 'Probe',
      image_url: 'https://example.com/probe.jpg',
    }),
  },
  projects: {
    label: 'Projects',
    sql: `CREATE TABLE IF NOT EXISTS public.projects (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'in_progress',
  priority TEXT DEFAULT 'medium',
  category TEXT DEFAULT 'Umum',
  start_date DATE,
  target_date DATE,
  milestones JSONB DEFAULT '[]'::jsonb,
  color TEXT DEFAULT '#10b981',
  created_at TIMESTAMPTZ DEFAULT NOW()
);`,
    policySql: `ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public all for projects" ON public.projects;
CREATE POLICY "Allow public all for projects" ON public.projects FOR ALL USING (true) WITH CHECK (true);`,
    probeData: (id: string) => ({
      id,
      title: '__diagnostic_probe__',
      description: 'Probe',
    }),
  },
  goals: {
    label: 'Goals & Target',
    sql: `CREATE TABLE IF NOT EXISTS public.goals (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT DEFAULT 'ibadah',
  is_daily_routine BOOLEAN DEFAULT FALSE,
  target_type TEXT DEFAULT 'numeric',
  current_value NUMERIC DEFAULT 0,
  target_value NUMERIC DEFAULT 100,
  unit TEXT,
  deadline DATE,
  completed BOOLEAN DEFAULT FALSE,
  last_evaluated_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);`,
    policySql: `ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public all for goals" ON public.goals;
CREATE POLICY "Allow public all for goals" ON public.goals FOR ALL USING (true) WITH CHECK (true);`,
    probeData: (id: string) => ({
      id,
      title: '__diagnostic_probe__',
      category: 'ibadah',
    }),
  },
  keuangan_transactions: {
    label: 'Keuangan (Mutasi Kas)',
    sql: `CREATE TABLE IF NOT EXISTS public.keuangan_transactions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  amount NUMERIC NOT NULL DEFAULT 0,
  type TEXT NOT NULL DEFAULT 'expense',
  category TEXT NOT NULL DEFAULT 'Lainnya',
  payment_method TEXT NOT NULL DEFAULT 'Tunai / Kas',
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);`,
    policySql: `ALTER TABLE public.keuangan_transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public all for keuangan_transactions" ON public.keuangan_transactions;
CREATE POLICY "Allow public all for keuangan_transactions" ON public.keuangan_transactions FOR ALL USING (true) WITH CHECK (true);`,
    probeData: (id: string) => ({
      id,
      title: '__diagnostic_probe__',
      amount: 0,
      type: 'expense',
      category: 'Probe',
      payment_method: 'Tunai / Kas',
      date: new Date().toISOString().slice(0, 10),
    }),
  },
  keuangan_pockets: {
    label: 'Keuangan (Pos Anggaran & Dana)',
    sql: `CREATE TABLE IF NOT EXISTS public.keuangan_pockets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'budget_limit',
  category TEXT,
  target_amount NUMERIC NOT NULL DEFAULT 0,
  current_amount NUMERIC NOT NULL DEFAULT 0,
  color TEXT DEFAULT '#10b981',
  created_at TIMESTAMPTZ DEFAULT NOW()
);`,
    policySql: `ALTER TABLE public.keuangan_pockets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public all for keuangan_pockets" ON public.keuangan_pockets;
CREATE POLICY "Allow public all for keuangan_pockets" ON public.keuangan_pockets FOR ALL USING (true) WITH CHECK (true);`,
    probeData: (id: string) => ({
      id,
      name: '__diagnostic_probe__',
      type: 'budget_limit',
      target_amount: 1000,
      current_amount: 0,
    }),
  },
  khutbah: {
    label: 'Bank Khutbah & Materi Dakwah',
    sql: `CREATE TABLE IF NOT EXISTS public.khutbah (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'khutbah_jumat',
  theme TEXT NOT NULL DEFAULT 'Umum',
  target_audience TEXT DEFAULT 'Santri & Jamaah Umum',
  duration_minutes INTEGER DEFAULT 15,
  arabic_opening TEXT,
  key_verses TEXT,
  key_hadiths TEXT,
  outline JSONB DEFAULT '[]'::jsonb,
  full_content TEXT,
  khutbah_dua TEXT,
  notes TEXT,
  tags JSONB DEFAULT '[]'::jsonb,
  last_delivered_date DATE,
  delivered_location TEXT,
  delivery_count INTEGER DEFAULT 0,
  favorite BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);`,
    policySql: `ALTER TABLE public.khutbah ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public all for khutbah" ON public.khutbah;
CREATE POLICY "Allow public all for khutbah" ON public.khutbah FOR ALL USING (true) WITH CHECK (true);`,
    probeData: (id: string) => ({
      id,
      title: '__diagnostic_probe__',
      category: 'khutbah_jumat',
      theme: 'Probe',
    }),
  },
};

/**
 * Menjalankan uji diagnostik mendalam untuk seluruh skema tabel di Supabase
 */
export async function runSchemaDiagnostics(
  localCounts: Record<string, number> = {}
): Promise<SchemaDiagnosticReport> {
  const config = getSavedSupabaseConfig();
  const testedAt = new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }) + ' WIB';

  if (!config.url || !config.anonKey) {
    return {
      overallStatus: 'not_configured',
      testedAt,
      url: config.url,
      connected: false,
      tables: [],
      healthyCount: 0,
      missingCount: 0,
      errorCount: 0,
      totalLatencyMs: 0,
      remediationSql: '-- Supabase belum dikonfigurasi. Masukkan URL dan Anon Key terlebih dahulu.',
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      overallStatus: 'critical_error',
      testedAt,
      url: config.url,
      connected: false,
      tables: [],
      healthyCount: 0,
      missingCount: 0,
      errorCount: 0,
      totalLatencyMs: 0,
      remediationSql: '-- Gagal menginisialisasi klien Supabase.',
    };
  }

  const tableKeys = [
    'tasks',
    'kajian_mudir',
    'jadwal_pelajaran',
    'notes',
    'projects',
    'goals',
    'keuangan_transactions',
    'keuangan_pockets',
  ];
  const results: TableDiagnosticResult[] = [];
  const remediationParts: string[] = [];
  let totalLatency = 0;

  let quotaExceededHit = false;
  let quotaErrorMsg = '';

  for (const tableName of tableKeys) {
    const meta = TABLE_SCHEMAS[tableName];
    const localCount = localCounts[tableName] || 0;
    const start = performance.now();

    let exists = false;
    let canRead = false;
    let canWrite = false;
    let rowCount = 0;
    let status: TableDiagnosticResult['status'] = 'healthy';
    let errorMessage: string | undefined;

    try {
      // 1. Uji Baca & Keberadaan Tabel
      const { count, error: selectErr } = await client
        .from(tableName)
        .select('*', { count: 'exact', head: true });

      if (selectErr) {
        if (isSupabaseQuotaExceededError(selectErr)) {
          quotaExceededHit = true;
          quotaErrorMsg = selectErr.message || 'HTTP 402 exceed_egress_quota';
          lastQuotaExceededAt = new Date().toISOString();
          lastQuotaErrorMessage = quotaErrorMsg;
          status = 'error';
          errorMessage = 'Kuota Egress Supabase habis (HTTP 402 exceed_egress_quota).';
        } else {
          const msg = selectErr.message.toLowerCase();
          if (
            selectErr.code === '42P01' ||
            msg.includes('does not exist') ||
            msg.includes('relation') ||
            selectErr.code === 'PGRST204' ||
            selectErr.code === 'PGRST205'
          ) {
            exists = false;
            canRead = false;
            status = 'missing';
            errorMessage = `Tabel "${tableName}" belum dibuat di database.`;
            remediationParts.push(`-- Buat tabel ${meta.label}\n${meta.sql}\n${meta.policySql}\n`);
          } else if (selectErr.code === '42501' || msg.includes('permission denied') || msg.includes('security policy')) {
            exists = true;
            canRead = false;
            status = 'permission_denied';
            errorMessage = 'Izin akses dibatasi oleh Row Level Security (RLS).';
            remediationParts.push(`-- Perbaiki kebijakan akses (RLS) ${meta.label}\n${meta.policySql}\n`);
          } else {
            exists = false;
            status = 'error';
            errorMessage = selectErr.message;
          }
        }
      } else {
        exists = true;
        canRead = true;
        rowCount = count ?? 0;

        // 2. Uji Tulis & Hapus Menggunakan Probe Row
        try {
          const probeId = `__probe_diag_${Date.now()}`;
          const probeRow = meta.probeData(probeId);
          const { error: insertErr } = await client.from(tableName).upsert(probeRow);

          if (!insertErr) {
            canWrite = true;
            // Bersihkan baris probe pengujian
            await client.from(tableName).delete().eq('id', probeId);
            status = 'healthy';
          } else if (isSupabaseQuotaExceededError(insertErr)) {
            quotaExceededHit = true;
            quotaErrorMsg = insertErr.message || 'HTTP 402 exceed_egress_quota';
            lastQuotaExceededAt = new Date().toISOString();
            lastQuotaErrorMessage = quotaErrorMsg;
            status = 'error';
            errorMessage = 'Kuota Egress Supabase habis (HTTP 402 exceed_egress_quota).';
          } else {
            canWrite = false;
            status = 'permission_denied';
            errorMessage = `Tidak dapat menulis ke tabel: ${insertErr.message}`;
            remediationParts.push(`-- Perbaiki kebijakan akses (RLS) ${meta.label}\n${meta.policySql}\n`);
          }
        } catch (probeErr: any) {
          if (isSupabaseQuotaExceededError(probeErr)) {
            quotaExceededHit = true;
            quotaErrorMsg = probeErr?.message || 'HTTP 402 exceed_egress_quota';
            lastQuotaExceededAt = new Date().toISOString();
            lastQuotaErrorMessage = quotaErrorMsg;
          }
          canWrite = false;
          status = 'error';
          errorMessage = probeErr?.message;
        }
      }
    } catch (networkErr: any) {
      if (isSupabaseQuotaExceededError(networkErr)) {
        quotaExceededHit = true;
        quotaErrorMsg = networkErr?.message || 'HTTP 402 exceed_egress_quota';
        lastQuotaExceededAt = new Date().toISOString();
        lastQuotaErrorMessage = quotaErrorMsg;
      }
      status = 'error';
      errorMessage = networkErr?.message || 'Gagal berkomunikasi dengan server Supabase.';
    }

    const duration = Math.round(performance.now() - start);
    totalLatency += duration;

    results.push({
      tableName,
      label: meta.label,
      exists,
      canRead,
      canWrite,
      rowCount,
      localRowCount: localCount,
      status,
      errorMessage,
      latencyMs: duration,
      suggestedSql: `${meta.sql}\n\n${meta.policySql}`,
    });

    if (quotaExceededHit) {
      break;
    }
  }

  if (quotaExceededHit) {
    return {
      overallStatus: 'critical_error',
      testedAt,
      url: config.url,
      connected: config.connected,
      tables: results,
      healthyCount: 0,
      missingCount: 0,
      errorCount: results.length,
      totalLatencyMs: totalLatency,
      quotaExceeded: true,
      errorSummary:
        'Project Supabase terkena batas kuota egress (HTTP 402 exceed_egress_quota). Tabel tetap ada di cloud, namun akses REST dibatasi sementara oleh Supabase hingga kuota di-reset/upgrade. Data lokal & bot server tetap berjalan normal.',
      remediationSql:
        '-- Tidak ada skema SQL yang perlu dijalankan.\n-- Project Supabase mengembalikan HTTP 402 (exceed_egress_quota).\n-- Buka Supabase Dashboard -> Organization -> Billing / Usage untuk memulihkan akses REST.',
    };
  }

  lastQuotaExceededAt = null;
  lastQuotaErrorMessage = null;

  const healthyCount = results.filter((r) => r.status === 'healthy').length;
  const missingCount = results.filter((r) => r.status === 'missing').length;
  const errorCount = results.filter((r) => r.status === 'error' || r.status === 'permission_denied').length;

  let overallStatus: SchemaDiagnosticReport['overallStatus'] = 'all_healthy';
  if (healthyCount === tableKeys.length) {
    overallStatus = 'all_healthy';
  } else if (healthyCount > 0) {
    overallStatus = 'partial_healthy';
  } else {
    overallStatus = 'critical_error';
  }

  const remediationSql =
    remediationParts.length > 0
      ? `-- ==========================================\n-- SCRIPT PERBAIKAN OTOMATIS (SKEMA DIAGNOSTIK)\n-- Eksekusi script ini di Supabase SQL Editor\n-- ==========================================\n\n` +
        remediationParts.join('\n')
      : `-- Seluruh skema tabel (${tableKeys.length}/${tableKeys.length}) dalam kondisi sehat! Tidak ada perbaikan yang diperlukan.`;

  return {
    overallStatus,
    testedAt,
    url: config.url,
    connected: config.connected,
    tables: results,
    healthyCount,
    missingCount,
    errorCount,
    totalLatencyMs: totalLatency,
    remediationSql,
  };
}

export const DEFAULT_SUPABASE_URL = 'https://pfcbqsgzwarevodzjfgx.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBmY2Jxc2d6d2FyZXZvZHpqZmd4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUyNjAwNjMsImV4cCI6MjExMDgzNjA2M30.7cAK4jvREP-FVH7XnAAZsFqN2pSaRPuS8d9lIWJ2T6s';

const DEPRECATED_SUPABASE_URLS = ['https://mgacfztvtnbhutniqvai.supabase.co'];

export function getSavedSupabaseConfig(): SupabaseConfigState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SUPABASE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.url && parsed.anonKey) {
        if (DEPRECATED_SUPABASE_URLS.includes(String(parsed.url).trim().replace(/\/+$/, ''))) {
          const migrated: SupabaseConfigState = {
            ...parsed,
            url: DEFAULT_SUPABASE_URL,
            anonKey: DEFAULT_SUPABASE_ANON_KEY,
            connected: true,
          };
          localStorage.setItem(STORAGE_KEY_SUPABASE, JSON.stringify(migrated));
          return migrated;
        }
        return parsed;
      }
    }
  } catch (e) {
    console.error('Failed to parse Supabase config', e);
  }

  // Fallback to env or default project credentials provided (ignoring deprecated URL if injected)
  const rawEnvUrl = String((import.meta as any).env?.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const rawEnvKey = String((import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '').trim();
  const useEnv = Boolean(rawEnvUrl && !DEPRECATED_SUPABASE_URLS.includes(rawEnvUrl) && rawEnvKey);

  const envUrl = useEnv ? rawEnvUrl : DEFAULT_SUPABASE_URL;
  const envKey = useEnv ? rawEnvKey : DEFAULT_SUPABASE_ANON_KEY;

  return {
    url: envUrl,
    anonKey: envKey,
    connected: Boolean(envUrl && envKey),
  };
}

export function saveSupabaseConfig(config: SupabaseConfigState): void {
  localStorage.setItem(STORAGE_KEY_SUPABASE, JSON.stringify(config));
}

let supabaseInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  const config = getSavedSupabaseConfig();
  if (!config.url || !config.anonKey) {
    return null;
  }

  if (!supabaseInstance) {
    try {
      supabaseInstance = createClient(config.url, config.anonKey, {
        realtime: {
          params: {
            eventsPerSecond: 10,
          },
        },
      });
    } catch (e) {
      console.error('Error creating Supabase client:', e);
      return null;
    }
  }
  return supabaseInstance;
}

export function resetSupabaseClient(): void {
  if (supabaseInstance) {
    supabaseInstance.removeAllChannels();
  }
  supabaseInstance = null;
}

/**
 * Setup Supabase Realtime Subscriptions on all core tables
 */
export function subscribeToSupabaseRealtime(callbacks: {
  onTasksChange?: () => void;
  onKajianChange?: () => void;
  onPelajaranChange?: () => void;
  onNotesChange?: () => void;
  onProjectsChange?: () => void;
  onGoalsChange?: () => void;
  onKhutbahChange?: () => void;
  onAnyChange?: (table: string, eventType: string, newRecord: any, oldRecord: any) => void;
}) {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const channel = client
      .channel('command_center_realtime_hub')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, (payload) => {
        callbacks.onTasksChange?.();
        callbacks.onAnyChange?.('tasks', payload.eventType, payload.new, payload.old);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kajian_mudir' }, (payload) => {
        callbacks.onKajianChange?.();
        callbacks.onAnyChange?.('kajian_mudir', payload.eventType, payload.new, payload.old);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'jadwal_pelajaran' }, (payload) => {
        callbacks.onPelajaranChange?.();
        callbacks.onAnyChange?.('jadwal_pelajaran', payload.eventType, payload.new, payload.old);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notes' }, (payload) => {
        const newRecord: any = payload.new;
        if (newRecord?.id === 'wa_gateway_global_config' && newRecord.content) {
          try {
            const parsed = JSON.parse(newRecord.content);
            if (typeof window !== 'undefined') {
              localStorage.setItem('command_center_wa_gateway_v2', JSON.stringify(parsed));
              window.dispatchEvent(new CustomEvent('wa_gateway_config_updated', { detail: parsed }));
            }
          } catch (e) {
            console.warn('Failed to parse remote WA config:', e);
          }
        }
        callbacks.onNotesChange?.();
        callbacks.onAnyChange?.('notes', payload.eventType, payload.new, payload.old);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, (payload) => {
        callbacks.onProjectsChange?.();
        callbacks.onAnyChange?.('projects', payload.eventType, payload.new, payload.old);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'goals' }, (payload) => {
        callbacks.onGoalsChange?.();
        callbacks.onAnyChange?.('goals', payload.eventType, payload.new, payload.old);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'keuangan_transactions' }, (payload) => {
        callbacks.onAnyChange?.('keuangan_transactions', payload.eventType, payload.new, payload.old);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'keuangan_pockets' }, (payload) => {
        callbacks.onAnyChange?.('keuangan_pockets', payload.eventType, payload.new, payload.old);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'khutbah' }, (payload) => {
        callbacks.onKhutbahChange?.();
        callbacks.onAnyChange?.('khutbah', payload.eventType, payload.new, payload.old);
      })
      .subscribe((status) => {
        console.log(`[Supabase Realtime] Channel status: ${status}`);
      });

    return channel;
  } catch (err) {
    console.warn('Realtime subscription error:', err);
    return null;
  }
}

/**
 * Fetch latest full records from Supabase tables to hydrate state
 */
export async function fetchFullDataFromSupabase(): Promise<{
  success: boolean;
  data?: {
    tasks?: any[];
    kajian?: any[];
    pelajaran?: any[];
    notes?: any[];
    projects?: any[];
    goals?: any[];
    keuangan_transactions?: any[];
    keuangan_pockets?: any[];
    khutbah?: any[];
  };
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, error: 'Klien Supabase belum terhubung' };
  }

  try {
    const [
      tasksRes,
      kajianRes,
      pelajaranRes,
      notesRes,
      projectsRes,
      goalsRes,
      txRes,
      pocketsRes,
      khutbahRes,
    ] = await Promise.all([
      client.from('tasks').select('*').order('created_at', { ascending: false }),
      client.from('kajian_mudir').select('*').order('day_of_week', { ascending: true }),
      client.from('jadwal_pelajaran').select('*').order('hari', { ascending: true }),
      client.from('notes').select('*').order('is_pinned', { ascending: false }),
      client.from('projects').select('*').order('created_at', { ascending: false }),
      client.from('goals').select('*').order('created_at', { ascending: false }),
      client.from('keuangan_transactions').select('*').order('date', { ascending: false }),
      client.from('keuangan_pockets').select('*').order('created_at', { ascending: false }),
      client.from('khutbah').select('*').order('created_at', { ascending: false }),
    ]);

    const firstQuotaErr = [
      tasksRes.error,
      kajianRes.error,
      pelajaranRes.error,
      notesRes.error,
      projectsRes.error,
      goalsRes.error,
      txRes.error,
      pocketsRes.error,
      khutbahRes.error,
    ].find((err) => isSupabaseQuotaExceededError(err));

    if (firstQuotaErr) {
      lastQuotaExceededAt = new Date().toISOString();
      lastQuotaErrorMessage = firstQuotaErr.message || 'HTTP 402 exceed_egress_quota';
      return {
        success: false,
        error: 'Kuota Egress Supabase habis sementara (HTTP 402 exceed_egress_quota) — menggunakan data cache lokal.',
      };
    }

    lastQuotaExceededAt = null;
    lastQuotaErrorMessage = null;

    return {
      success: true,
      data: {
        tasks: tasksRes.data || undefined,
        kajian: kajianRes.data || undefined,
        pelajaran: pelajaranRes.data || undefined,
        notes: notesRes.data || undefined,
        projects: projectsRes.data || undefined,
        goals: goalsRes.data || undefined,
        keuangan_transactions: !txRes.error && txRes.data ? txRes.data : undefined,
        keuangan_pockets: !pocketsRes.error && pocketsRes.data ? pocketsRes.data : undefined,
        khutbah: !khutbahRes.error && khutbahRes.data ? khutbahRes.data : undefined,
      },
    };
  } catch (e: any) {
    return {
      success: false,
      error: e?.message || 'Gagal memuat data dari Supabase',
    };
  }
}

export async function testSupabaseConnection(url: string, anonKey: string): Promise<{ success: boolean; message: string }> {
  try {
    if (!url.startsWith('https://')) {
      return { success: false, message: 'URL Supabase harus dimulai dengan https://' };
    }
    const testClient = createClient(url, anonKey);
    // Simple ping check
    const { error } = await testClient.from('tasks').select('count', { count: 'exact', head: true });

    if (error && isSupabaseQuotaExceededError(error)) {
      lastQuotaExceededAt = new Date().toISOString();
      lastQuotaErrorMessage = error.message || 'HTTP 402 exceed_egress_quota';
      return {
        success: false,
        message: 'HTTP 402 (exceed_egress_quota): Kuota Egress project Supabase Anda habis sementara. Bot & cache lokal tetap aktif, namun sinkronisasi Supabase tertunda sampai kuota di-reset/upgrade di Dashboard Supabase.',
      };
    }

    // Note: If table doesn't exist yet, it will return a 404 or table error, but network connection is valid
    if (error && error.code !== 'PGRST116' && !error.message.includes('relation "public.tasks" does not exist')) {
      return { 
        success: true, 
        message: 'Koneksi ke server Supabase berhasil! Pastikan tabel sudah dibuat menggunakan SQL Schema yang disediakan.' 
      };
    }

    lastQuotaExceededAt = null;
    lastQuotaErrorMessage = null;
    return { 
      success: true, 
      message: 'Koneksi ke Supabase berhasil dan siap digunakan!' 
    };
  } catch (err: any) {
    return { 
      success: false, 
      message: err?.message || 'Gagal menghubungi Supabase. Periksa URL dan Anon Key.' 
    };
  }
}

export const KEUANGAN_SQL_SCHEMA = `-- ==========================================
-- SQL SCHEMA KHUSUS MODUL KEUANGAN & KAS
-- Salin dan jalankan di Supabase SQL Editor
-- ==========================================

-- 1. Tabel Mutasi Transaksi Keuangan (Pemasukan & Pengeluaran)
CREATE TABLE IF NOT EXISTS public.keuangan_transactions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  amount NUMERIC NOT NULL DEFAULT 0,
  type TEXT NOT NULL DEFAULT 'expense', -- 'income' | 'expense'
  category TEXT NOT NULL DEFAULT 'Lainnya',
  payment_method TEXT NOT NULL DEFAULT 'Tunai / Kas',
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Tabel Pos Anggaran & Target Tabungan Dana
CREATE TABLE IF NOT EXISTS public.keuangan_pockets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'budget_limit', -- 'budget_limit' | 'saving_goal'
  category TEXT,
  target_amount NUMERIC NOT NULL DEFAULT 0,
  current_amount NUMERIC NOT NULL DEFAULT 0,
  color TEXT DEFAULT '#10b981',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Aktifkan Row Level Security (RLS) & Policy Akses
ALTER TABLE public.keuangan_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.keuangan_pockets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public all for keuangan_transactions" ON public.keuangan_transactions;
CREATE POLICY "Allow public all for keuangan_transactions"
  ON public.keuangan_transactions FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public all for keuangan_pockets" ON public.keuangan_pockets;
CREATE POLICY "Allow public all for keuangan_pockets"
  ON public.keuangan_pockets FOR ALL USING (true) WITH CHECK (true);

-- 4. Aktifkan Supabase Realtime untuk Sinkronisasi Langsung Multi-Device
ALTER PUBLICATION supabase_realtime ADD TABLE public.keuangan_transactions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.keuangan_pockets;
`;

export const KHUTBAH_SQL_SCHEMA = `-- ==========================================
-- SQL SCHEMA KHUSUS BANK KHUTBAH & DAKWAH
-- Salin dan jalankan di Supabase SQL Editor
-- ==========================================

-- 1. Tabel Bank Khutbah & Materi Dakwah
CREATE TABLE IF NOT EXISTS public.khutbah (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'khutbah_jumat', -- 'khutbah_jumat' | 'kultum_subuh' | 'kajian_tematik' | 'ceramah_umum' | 'tazkiyah'
  theme TEXT NOT NULL DEFAULT 'Umum',
  target_audience TEXT DEFAULT 'Santri & Jamaah Umum',
  duration_minutes INTEGER DEFAULT 15,
  arabic_opening TEXT,
  key_verses TEXT,
  key_hadiths TEXT,
  outline JSONB DEFAULT '[]'::jsonb,
  full_content TEXT,
  khutbah_dua TEXT,
  notes TEXT,
  tags JSONB DEFAULT '[]'::jsonb,
  last_delivered_date DATE,
  delivered_location TEXT,
  delivery_count INTEGER DEFAULT 0,
  favorite BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Aktifkan Row Level Security (RLS) & Policy Akses
ALTER TABLE public.khutbah ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public all for khutbah" ON public.khutbah;
CREATE POLICY "Allow public all for khutbah"
  ON public.khutbah FOR ALL USING (true) WITH CHECK (true);

-- 3. Aktifkan Supabase Realtime untuk Sinkronisasi Multi-Device
ALTER PUBLICATION supabase_realtime ADD TABLE public.khutbah;
`;

export const KAJIAN_MIGRATION_SQL = `-- ==========================================
-- SCRIPT MIGRASI KAJIAN & LAMPIRAN GAMBAR NOTES
-- Jalankan script ini di Supabase SQL Editor agar sesi waktu kajian
-- dan kolom lampiran gambar notes aktif langsung di tabel database.
-- ==========================================
ALTER TABLE public.kajian_mudir ADD COLUMN IF NOT EXISTS time_session TEXT;
ALTER TABLE public.kajian_mudir ADD COLUMN IF NOT EXISTS is_flexible_time BOOLEAN DEFAULT FALSE;
ALTER TABLE public.kajian_mudir ADD COLUMN IF NOT EXISTS specific_date DATE;
ALTER TABLE public.kajian_mudir ADD COLUMN IF NOT EXISTS specific_dates JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.kajian_mudir ADD COLUMN IF NOT EXISTS active_today BOOLEAN DEFAULT FALSE;

-- Lampiran Gambar pada Catatan & Dokumen
ALTER TABLE public.notes ADD COLUMN IF NOT EXISTS image_url TEXT;
`;

export const SUPABASE_SQL_SCHEMA = `-- ==========================================
-- COMMAND CENTER PRIBADI - SUPABASE SCHEMA (9 TABEL LENGKAP)
-- Salin dan jalankan script ini di Supabase SQL Editor
-- ==========================================

-- 1. Tabel Tasks & Todos
CREATE TABLE IF NOT EXISTS public.tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  completed BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  due_date DATE,
  due_time TEXT,
  priority TEXT DEFAULT 'medium',
  is_daily_routine BOOLEAN DEFAULT FALSE,
  is_kajian_mudir_auto BOOLEAN DEFAULT FALSE,
  kajian_id TEXT,
  project_id TEXT,
  category TEXT DEFAULT 'umum',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Tabel Kajian Mudir
CREATE TABLE IF NOT EXISTS public.kajian_mudir (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  mudir_name TEXT NOT NULL,
  pattern_type TEXT DEFAULT 'all_weeks',
  weeks INT[] DEFAULT '{1,2,3,4,5}',
  day_of_week INT NOT NULL,
  time_start TEXT NOT NULL,
  time_end TEXT NOT NULL,
  time_session TEXT,
  is_flexible_time BOOLEAN DEFAULT FALSE,
  specific_date DATE,
  specific_dates JSONB DEFAULT '[]'::jsonb,
  active_today BOOLEAN DEFAULT FALSE,
  location TEXT,
  materi TEXT NOT NULL,
  kitab_rujukan TEXT,
  wajib_isi_jam_21 BOOLEAN DEFAULT TRUE,
  notes_history JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tabel Jadwal Pelajaran
CREATE TABLE IF NOT EXISTS public.jadwal_pelajaran (
  id TEXT PRIMARY KEY,
  mata_pelajaran TEXT NOT NULL,
  asatidz TEXT NOT NULL,
  ruang_kelas TEXT NOT NULL,
  hari INT NOT NULL,
  jam_mulai TEXT NOT NULL,
  jam_selesai TEXT NOT NULL,
  kategori TEXT NOT NULL,
  keterangan TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Tabel Notes
CREATE TABLE IF NOT EXISTS public.notes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT DEFAULT 'Umum',
  tags TEXT[] DEFAULT '{}',
  is_pinned BOOLEAN DEFAULT FALSE,
  color TEXT,
  image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Tabel Projects
CREATE TABLE IF NOT EXISTS public.projects (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'in_progress',
  priority TEXT DEFAULT 'medium',
  category TEXT DEFAULT 'Umum',
  start_date DATE,
  target_date DATE,
  milestones JSONB DEFAULT '[]'::jsonb,
  color TEXT DEFAULT '#10b981',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Tabel Goals & Target
CREATE TABLE IF NOT EXISTS public.goals (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT DEFAULT 'ibadah',
  is_daily_routine BOOLEAN DEFAULT FALSE,
  target_type TEXT DEFAULT 'numeric',
  current_value NUMERIC DEFAULT 0,
  target_value NUMERIC DEFAULT 100,
  unit TEXT,
  deadline DATE,
  completed BOOLEAN DEFAULT FALSE,
  last_evaluated_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Tabel Keuangan: Mutasi Transaksi Kas (Pemasukan & Pengeluaran)
CREATE TABLE IF NOT EXISTS public.keuangan_transactions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  amount NUMERIC NOT NULL DEFAULT 0,
  type TEXT NOT NULL DEFAULT 'expense',
  category TEXT NOT NULL DEFAULT 'Lainnya',
  payment_method TEXT NOT NULL DEFAULT 'Tunai / Kas',
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Tabel Keuangan: Pos Anggaran & Target Tabungan Dana
CREATE TABLE IF NOT EXISTS public.keuangan_pockets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'budget_limit',
  category TEXT,
  target_amount NUMERIC NOT NULL DEFAULT 0,
  current_amount NUMERIC NOT NULL DEFAULT 0,
  color TEXT DEFAULT '#10b981',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Tabel Bank Khutbah & Materi Dakwah
CREATE TABLE IF NOT EXISTS public.khutbah (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'khutbah_jumat',
  theme TEXT NOT NULL DEFAULT 'Umum',
  target_audience TEXT DEFAULT 'Santri & Jamaah Umum',
  duration_minutes INTEGER DEFAULT 15,
  arabic_opening TEXT,
  key_verses TEXT,
  key_hadiths TEXT,
  outline JSONB DEFAULT '[]'::jsonb,
  full_content TEXT,
  khutbah_dua TEXT,
  notes TEXT,
  tags JSONB DEFAULT '[]'::jsonb,
  last_delivered_date DATE,
  delivered_location TEXT,
  delivery_count INTEGER DEFAULT 0,
  favorite BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security (RLS) & Public access policies
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kajian_mudir ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jadwal_pelajaran ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.keuangan_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.keuangan_pockets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.khutbah ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public all for tasks" ON public.tasks;
CREATE POLICY "Allow public all for tasks" ON public.tasks FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public all for kajian_mudir" ON public.kajian_mudir;
CREATE POLICY "Allow public all for kajian_mudir" ON public.kajian_mudir FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public all for jadwal_pelajaran" ON public.jadwal_pelajaran;
CREATE POLICY "Allow public all for jadwal_pelajaran" ON public.jadwal_pelajaran FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public all for notes" ON public.notes;
CREATE POLICY "Allow public all for notes" ON public.notes FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public all for projects" ON public.projects;
CREATE POLICY "Allow public all for projects" ON public.projects FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public all for goals" ON public.goals;
CREATE POLICY "Allow public all for goals" ON public.goals FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public all for keuangan_transactions" ON public.keuangan_transactions;
CREATE POLICY "Allow public all for keuangan_transactions" ON public.keuangan_transactions FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public all for keuangan_pockets" ON public.keuangan_pockets;
CREATE POLICY "Allow public all for keuangan_pockets" ON public.keuangan_pockets FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public all for khutbah" ON public.khutbah;
CREATE POLICY "Allow public all for khutbah" ON public.khutbah FOR ALL USING (true) WITH CHECK (true);

-- Enable Supabase Realtime Replication for instant live updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.tasks;
ALTER PUBLICATION supabase_realtime ADD TABLE public.kajian_mudir;
ALTER PUBLICATION supabase_realtime ADD TABLE public.jadwal_pelajaran;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.projects;
ALTER PUBLICATION supabase_realtime ADD TABLE public.goals;
ALTER PUBLICATION supabase_realtime ADD TABLE public.keuangan_transactions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.keuangan_pockets;
ALTER PUBLICATION supabase_realtime ADD TABLE public.khutbah;
`;
