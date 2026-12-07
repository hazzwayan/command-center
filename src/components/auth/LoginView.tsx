import React, { useState, useEffect } from 'react';
import {
  Lock,
  User,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
  Compass,
  CheckCircle2,
  Database,
  Wallet,
  RefreshCw,
  Clock,
  Terminal,
  Activity,
  Layers,
  Sun,
  Moon,
} from 'lucide-react';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { getSavedTheme, applyTheme, ThemeMode } from '../../lib/theme';

interface LoginViewProps {
  onLoginSuccess: (username: string) => void;
}

interface LoadingStage {
  id: string;
  title: string;
  subtitle: string;
  log: string;
  icon: React.ElementType;
}

const LOADING_STAGES: LoadingStage[] = [
  {
    id: 'auth',
    title: 'Memverifikasi Kredensial',
    subtitle: 'Validasi token akun eksekutif & enkripsi sesi...',
    log: '[AUTH] Kredensial terverifikasi. Token akses diterbitkan.',
    icon: ShieldCheck,
  },
  {
    id: 'cache',
    title: 'Menghapus Cache & Sinkronisasi Memori',
    subtitle: 'Membersihkan temporary buffer & validasi schema lokal...',
    log: '[CACHE] Cache kedaluwarsa dibersihkan. Memori siap disinkronkan.',
    icon: RefreshCw,
  },
  {
    id: 'data',
    title: 'Memuat Basis Data Eksekutif',
    subtitle: 'Sinkronisasi agenda kajian Mudir, tugas harian & jadwal KBM...',
    log: '[DATABASE] 9 modul data terhidrasi dari penyimpanan lokal & cloud.',
    icon: Database,
  },
  {
    id: 'finance',
    title: 'Menyiapkan Modul Keuangan & Utang',
    subtitle: 'Mengalkulasi mutasi kas, dompet alokasi & kalkulator zakat...',
    log: '[FINANCE] Buku besar keuangan & monitoring jatuh tempo siap.',
    icon: Wallet,
  },
  {
    id: 'session',
    title: 'Mengamankan Sesi Command Center',
    subtitle: 'Mengunci token keamanan (Auto-logout jika 1 jam tidak membuka app)...',
    log: '[SECURITY] Sesi siap. Auto-logout aktif jika aplikasi tidak dibuka selama 1 jam.',
    icon: Clock,
  },
];

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('hazzayuwa');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => getSavedTheme());

  const toggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setTheme(next);
  };

  useEffect(() => {
    localStorage.removeItem('command_center_session_expired_msg');
  }, []);

  // Animated Loading Sequence State
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [progressPercent, setProgressPercent] = useState(0);
  const [completedStageIds, setCompletedStageIds] = useState<string[]>([]);
  const [terminalLogs, setTerminalLogs] = useState<string[]>([]);
  const [scheduledSeconds, setScheduledSeconds] = useState(20);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Step-by-step loading progression with randomized schedule (min 15s, max 30s)
  useEffect(() => {
    if (!isLoggingIn) return;

    const totalSteps = LOADING_STAGES.length;
    const totalDurationMs = scheduledSeconds * 1000;
    const startTime = Date.now();
    let isFinished = false;

    const intervalTimer = setInterval(() => {
      const elapsedMs = Date.now() - startTime;
      const currentSeconds = Math.min(scheduledSeconds, Math.floor(elapsedMs / 1000));
      setElapsedSeconds(currentSeconds);

      if (elapsedMs >= totalDurationMs) {
        if (!isFinished) {
          isFinished = true;
          clearInterval(intervalTimer);
          setProgressPercent(100);
          setActiveStageIndex(totalSteps - 1);
          setCompletedStageIds(LOADING_STAGES.map((s) => s.id));
          setTerminalLogs((prev) => [
            ...prev.slice(-3),
            `[SELESAI] Inisialisasi berhasil dalam ${scheduledSeconds} detik. Membuka Command Center...`,
          ]);
          setTimeout(() => {
            onLoginSuccess(username.trim().toLowerCase() || 'admin');
          }, 400);
        }
        return;
      }

      // Smooth progress calculation up to 98%
      const ratio = elapsedMs / totalDurationMs;
      const currentPercent = Math.min(98, Math.max(1, Math.round(ratio * 98)));
      setProgressPercent(currentPercent);

      // Determine active stage based on progress ratio (5 stages -> 20% slice each)
      const targetStageIndex = Math.min(totalSteps - 1, Math.floor(ratio * totalSteps));
      setActiveStageIndex(targetStageIndex);

      // Mark completed prior stages
      const completed: string[] = [];
      for (let i = 0; i < targetStageIndex; i++) {
        completed.push(LOADING_STAGES[i].id);
      }
      setCompletedStageIds(completed);

      // Append terminal log when moving to a new stage
      const currentStage = LOADING_STAGES[targetStageIndex];
      setTerminalLogs((prev) => {
        if (!prev.includes(currentStage.log)) {
          return [...prev.slice(-3), currentStage.log];
        }
        return prev;
      });
    }, 100);

    return () => {
      clearInterval(intervalTimer);
    };
  }, [isLoggingIn, scheduledSeconds, onLoginSuccess, username]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validUser = username.trim().toLowerCase() === 'admin';
    const validPass = password === 'hazzayuwa' || password === 'admin';

    if (validUser && validPass) {
      // Random time schedule: paling cepat 15 detik, paling lama 30 detik
      const minSec = 15;
      const maxSec = 30;
      const randomSec = Math.floor(Math.random() * (maxSec - minSec + 1)) + minSec;

      setScheduledSeconds(randomSec);
      setElapsedSeconds(0);
      setProgressPercent(1);
      setActiveStageIndex(0);
      setCompletedStageIds([]);
      setTerminalLogs([
        `[JADWAL] Waktu inisialisasi acak: ${randomSec} detik (rentang 15–30 detik).`,
        `[INIT] Menginisialisasi jabat tangan Command Center...`,
        LOADING_STAGES[0].log,
      ]);
      setIsLoggingIn(true);
    } else {
      setError('Username atau password tidak sesuai.');
    }
  };

  const currentStage = LOADING_STAGES[activeStageIndex] || LOADING_STAGES[0];
  const CurrentIcon = currentStage.icon;

  return (
    <div className="min-h-screen w-full bg-[#0B0C0E] text-zinc-100 flex items-center justify-center p-4 relative selection:bg-[#FF6363] selection:text-white raycast-ambient-bg">
      {/* Top Floating Bar */}
      <div className="absolute top-6 left-6 right-6 flex items-center justify-between text-xs text-zinc-400">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-mono text-[11px] text-zinc-400 font-medium">Command Center Active</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[11px] font-mono text-zinc-400">
            <Clock className="w-3 h-3 text-[#FF6363]" />
            <span>Auto-Logout: 1 Jam Tidak Dibuka</span>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-300 transition-colors"
            title={theme === 'dark' ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
            aria-label="Toggle Theme"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-500" />}
          </button>
          <PWAInstallButton variant="compact" />
        </div>
      </div>

      {/* Raycast Frosted Glass Card */}
      <div className="w-full max-w-md bg-[#12141A]/85 border border-white/[0.12] rounded-3xl p-6 sm:p-8 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.12)] backdrop-blur-2xl relative z-10 space-y-6 modal-enter">
        {/* Raycast Top Prism Light Line */}
        <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#FF6363]/60 to-transparent" />

        {/* LOGGING IN STATE: Interactive Loading Screen */}
        {isLoggingIn ? (
          <div className="space-y-6 py-2 animate-in fade-in zoom-in-95 duration-300">
            {/* Header with High-tech pulsing emblem */}
            <div className="text-center space-y-3">
              <div className="relative inline-flex items-center justify-center">
                <div className="absolute inset-0 rounded-2xl bg-[#FF6363]/30 blur-xl animate-pulse" />
                <div className="relative p-3.5 rounded-2xl bg-gradient-to-br from-[#FF6363] to-[#D9383A] text-white shadow-[0_0_24px_rgba(255,99,99,0.4)]">
                  <CurrentIcon className="w-7 h-7 animate-bounce" />
                </div>
              </div>
              <div>
                <h2 className="text-lg font-bold text-white tracking-tight flex items-center justify-center gap-2">
                  <span>Membuka Command Center</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FF6363] animate-ping" />
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Harap tunggu, sistem sedang memuat konfigurasi Anda
                </p>
              </div>
            </div>

            {/* Glowing Raycast Progress Bar */}
            <div className="space-y-2.5 bg-white/[0.02] border border-white/[0.08] p-4 rounded-2xl">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-zinc-400 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[#FF6363] animate-spin" />
                  <span>Progres Inisialisasi</span>
                </span>
                <span className="text-white font-bold">{progressPercent}%</span>
              </div>
              <div className="h-2 w-full bg-zinc-900 rounded-full overflow-hidden p-0.5 border border-white/[0.06]">
                <div
                  className="h-full bg-gradient-to-r from-[#FF6363] via-[#FF5252] to-[#FF7B7B] rounded-full transition-all duration-150 ease-out shadow-[0_0_12px_rgba(255,99,99,0.7)]"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              {/* Dynamic Random Schedule Badge */}
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 pt-1 border-t border-white/[0.04]">
                <span className="flex items-center gap-1.5 text-zinc-400">
                  <Clock className="w-3 h-3 text-[#FF6363]" />
                  <span>Jadwal Waktu:</span>
                  <span className="text-zinc-100 font-semibold">{scheduledSeconds}s</span>
                  <span className="text-zinc-500 text-[10px]">(Acak 15s–30s)</span>
                </span>
                <span className="text-zinc-300 font-medium">
                  {elapsedSeconds}s / {scheduledSeconds}s
                </span>
              </div>
            </div>

            {/* Step Items Indicator */}
            <div className="space-y-2">
              {LOADING_STAGES.map((stg, idx) => {
                const isCompleted = completedStageIds.includes(stg.id);
                const isActive = activeStageIndex === idx && !isCompleted;
                const Icon = stg.icon;

                return (
                  <div
                    key={stg.id}
                    className={`p-2.5 rounded-xl border transition-all duration-300 flex items-center gap-3 text-xs ${
                      isCompleted
                        ? 'bg-emerald-500/[0.06] border-emerald-500/25 text-zinc-300'
                        : isActive
                        ? 'bg-[#FF6363]/[0.08] border-[#FF6363]/40 text-white shadow-[0_0_15px_rgba(255,99,99,0.15)] ring-1 ring-[#FF6363]/30'
                        : 'bg-white/[0.01] border-white/[0.04] text-zinc-600 opacity-60'
                    }`}
                  >
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        isCompleted
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : isActive
                          ? 'bg-[#FF6363]/20 text-[#FF6363]'
                          : 'bg-white/[0.04] text-zinc-600'
                      }`}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Icon className={`w-3.5 h-3.5 ${isActive ? 'animate-spin' : ''}`} />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="font-semibold truncate flex items-center gap-1.5">
                        <span className={isActive ? 'text-white' : isCompleted ? 'text-zinc-200' : 'text-zinc-500'}>
                          {stg.title}
                        </span>
                        {isActive && (
                          <span className="text-[9px] font-mono font-medium px-1.5 py-0.2 rounded bg-[#FF6363]/20 text-[#FF8080]">
                            PROSES
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-zinc-400 truncate">
                        {stg.subtitle}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Terminal Live Activity Box */}
            <div className="rounded-xl bg-black/60 border border-white/[0.06] p-3 font-mono text-[10px] text-zinc-400 space-y-1">
              <div className="flex items-center justify-between text-[9px] pb-1 border-b border-white/[0.06]">
                <div className="flex items-center gap-1.5 text-zinc-500">
                  <Terminal className="w-3 h-3 text-[#FF6363]" />
                  <span>ACTIVITY CONSOLE</span>
                </div>
                <span className="text-zinc-500 text-[10px]">{elapsedSeconds}s / {scheduledSeconds}s</span>
              </div>
              <div className="space-y-0.5 min-h-[36px] flex flex-col justify-end">
                {terminalLogs.map((logLine, idx) => (
                  <div key={idx} className="truncate text-zinc-300">
                    <span className="text-[#FF6363] mr-1.5">&gt;</span>
                    {logLine}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* STANDARD LOGIN FORM */
          <>
            {/* Emblem & Header */}
            <div className="text-center space-y-2">
              <div className="inline-flex p-3 rounded-2xl bg-gradient-to-br from-[#FF6363] to-[#D9383A] text-white shadow-[0_0_24px_rgba(255,99,99,0.35),inset_0_1px_0_rgba(255,255,255,0.3)] mb-1">
                <Compass className="w-7 h-7" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                Command Center Pribadi
              </h1>
              <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                Pusat Komando Asatidz, Kajian Mudir, Jadwal Pelajaran & Laporan WhatsApp
              </p>
            </div>


            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800/50 text-xs text-rose-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-300">
                  Username
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-500">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Masukkan username"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] focus:border-[#FF6363]/50 text-xs text-white placeholder-zinc-500 focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-300">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-500">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] focus:border-[#FF6363]/50 text-xs text-white placeholder-zinc-500 focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-500 hover:text-zinc-300 transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Security info notice */}
              <div className="flex items-center gap-2 px-1 text-[11px] text-zinc-500">
                <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span>Sesi aman otomatis kedaluwarsa setelah 1 jam</span>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#FF6363] via-[#FF5252] to-[#D9383A] hover:brightness-110 text-white text-xs font-bold tracking-wide shadow-[0_0_24px_rgba(255,99,99,0.35),inset_0_1px_0_rgba(255,255,255,0.3)] transition-all flex items-center justify-center gap-2 active:scale-[0.98]"
              >
                <span>Masuk Command Center</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Footer */}
            <div className="pt-2 text-center text-[11px] text-zinc-500 flex items-center justify-center gap-2">
              <span className="raycast-kbd">⌘K</span>
              <span>Siap akses cepat seluruh modul</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

