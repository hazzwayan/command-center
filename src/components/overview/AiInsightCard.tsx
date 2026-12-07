import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Sparkles,
  RefreshCw,
  Clock,
  Compass,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  HeartHandshake,
  BookOpen,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Zap,
} from 'lucide-react';
import { Task, Goal, JadwalPelajaran, KajianMudir, AppProfile } from '../../types';
import { getTodayDateString, INDONESIAN_DAYS, isTaskActiveForToday } from '../../lib/utils';

export interface AiPriorityItem {
  rank: number;
  title: string;
  category: 'Kajian' | 'Pelajaran' | 'Task' | 'Goal' | string;
  time: string;
  urgency: 'urgent' | 'high' | 'medium';
  reason: string;
}

export interface AiInsightData {
  greeting: string;
  executiveSummary: string;
  topPriorities: AiPriorityItem[];
  timelineAdvice: string;
  tazkiyahQuote: string;
  generatedAt?: string;
}

interface AiInsightCardProps {
  profile: AppProfile;
  tasks: Task[];
  goals: Goal[];
  pelajaranList: JadwalPelajaran[];
  kajianList: KajianMudir[];
  onNavigateToTasks?: () => void;
}

const STORAGE_KEY_AI_INSIGHT = 'cc_ai_insight_cache_v3';

export const AiInsightCard: React.FC<AiInsightCardProps> = ({
  profile,
  tasks,
  goals,
  pelajaranList,
  kajianList,
  onNavigateToTasks,
}) => {
  const [insight, setInsight] = useState<AiInsightData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState<boolean>(true);

  // Store latest data in refs so fetch function remains stable
  const dataRef = useRef({ profile, tasks, goals, pelajaranList, kajianList });
  useEffect(() => {
    dataRef.current = { profile, tasks, goals, pelajaranList, kajianList };
  }, [profile, tasks, goals, pelajaranList, kajianList]);

  const fetchAiInsight = useCallback(async (force = false) => {
    const todayDate = new Date();
    const dateStr = getTodayDateString();
    const dayName = INDONESIAN_DAYS[todayDate.getDay()];
    const weekOfMonth = Math.ceil(todayDate.getDate() / 7);

    // Read latest data from ref
    const {
      profile: currentProfile,
      tasks: currentTasks,
      goals: currentGoals,
      pelajaranList: currentPelajaran,
      kajianList: currentKajian,
    } = dataRef.current;

    const todayTasks = currentTasks.filter((t) => isTaskActiveForToday(t, dateStr));
    const todayGoals = currentGoals.filter((g) => g.is_daily_routine);
    const todayPelajaran = currentPelajaran.filter((p) => p.hari === todayDate.getDay());
    const todayKajian = currentKajian.filter((k) => {
      if (k.day_of_week !== todayDate.getDay()) return false;
      if (k.pattern_type === 'all_weeks') return true;
      return k.weeks.includes(weekOfMonth as any);
    });

    // Check cached version first if not forced
    if (!force) {
      try {
        const cachedRaw = localStorage.getItem(STORAGE_KEY_AI_INSIGHT);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          if (cached.date === dateStr && cached.data) {
            setInsight(cached.data);
            return;
          }
        }
      } catch (e) {
        console.warn('Cache parse error', e);
      }
    }

    setLoading(true);
    setError(null);

    try {
      const payload = {
        profile: currentProfile,
        tasks: todayTasks,
        goals: todayGoals,
        pelajaran: todayPelajaran,
        kajian: todayKajian,
        dateStr,
        dayName,
      };

      const response = await fetch('/api/ai-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Server status: ${response.status}`);
      }

      const data: AiInsightData = await response.json();
      data.generatedAt = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });

      setInsight(data);
      localStorage.setItem(
        STORAGE_KEY_AI_INSIGHT,
        JSON.stringify({ date: dateStr, data })
      );
    } catch (err: any) {
      console.warn('AI insight fetch note:', err?.message);
      // Fallback synthesizer
      const totalPendingToday = todayTasks.filter((t) => !t.completed).length;
      const fallbackData: AiInsightData = {
        greeting: `Assalamu'alaikum Warahmatullahi Wabarakatuh${currentProfile.name ? `, ${currentProfile.title_salutation || 'Ustadz'} ${currentProfile.name}` : ''}`,
        executiveSummary:
          todayKajian.length === 0 && todayPelajaran.length === 0 && totalPendingToday === 0
            ? 'Agenda hari ini dalam ritme yang fleksibel. Manfaatkan waktu untuk evaluasi kurikulum dan tilawah Al-Qur\'an.'
            : `Hari ini Anda memiliki ${todayKajian.length} agenda kajian mudir, ${todayPelajaran.length} jadwal pelajaran santri, dan ${totalPendingToday} task aktif.`,
        topPriorities: [
          ...(todayKajian.length > 0
            ? [
                {
                  rank: 1,
                  title: `Kajian Mudir: ${todayKajian[0].title}`,
                  category: 'Kajian',
                  time: `${todayKajian[0].time_start} WIB`,
                  urgency: 'urgent' as const,
                  reason: 'Kajian pimpinan wajib dihadiri dan dicatat rangkumannya pada pukul 21:00 WIB.',
                },
              ]
            : []),
          ...(todayTasks.filter((t) => !t.completed).length > 0
            ? [
                {
                  rank: 2,
                  title: todayTasks.filter((t) => !t.completed)[0].title,
                  category: 'Task',
                  time: todayTasks.filter((t) => !t.completed)[0].due_time || 'Hari Ini',
                  urgency: 'high' as const,
                  reason: 'Task aktif dengan prioritas tinggi untuk diselesaikan.',
                },
              ]
            : []),
          ...(todayPelajaran.length > 0
            ? [
                {
                  rank: 3,
                  title: `Pengajaran: ${todayPelajaran[0].mata_pelajaran}`,
                  category: 'Pelajaran',
                  time: `${todayPelajaran[0].jam_mulai} WIB`,
                  urgency: 'medium' as const,
                  reason: `Ta'lim santri di ruang ${todayPelajaran[0].ruang_kelas}.`,
                },
              ]
            : []),
        ],
        timelineAdvice: 'Fokuskan energi utama pada waktu Dhuha dan selesaikan notulensi sebelum waktu istirahat malam.',
        tazkiyahQuote: '"Barangsiapa yang meniti jalan menuntut ilmu, niscaya Allah mudahkan baginya jalan menuju Surga." (HR. Muslim)',
        generatedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      };
      setInsight(fallbackData);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAiInsight(false);
  }, [fetchAiInsight]);

  return (
    <div className="relative rounded-2xl bg-[#12141A]/70 border border-white/[0.08] backdrop-blur-2xl shadow-[0_16px_40px_-12px_rgba(0,0,0,0.6),inset_0_1px_0_0_rgba(255,255,255,0.08)] overflow-hidden transition-all duration-300">
      {/* Raycast Top Glow Mesh Highlight */}
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#FF6363]/40 to-transparent" />
      <div className="absolute top-0 right-1/4 w-80 h-32 bg-[#FF6363]/[0.03] rounded-full blur-3xl pointer-events-none" />

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 border-b border-white/[0.08] bg-white/[0.02]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-[#FF6363]/10 border border-[#FF6363]/25 flex items-center justify-center text-[#FF6363] shadow-[0_0_16px_rgba(255,99,99,0.2)] shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-white tracking-tight flex items-center gap-2">
                Executive AI Priority Advisor
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white/[0.06] text-zinc-300 border border-white/[0.1] font-medium">
                Gemini 3.8 Flash
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Analisis cerdas berdasarkan perpaduan Task, Kajian Mudir & Jadwal Pelajaran
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {insight?.generatedAt && (
            <span className="text-[10px] font-mono text-zinc-400 hidden md:inline">
              Pembaruan: {insight.generatedAt} WIB
            </span>
          )}

          <button
            onClick={() => fetchAiInsight(true)}
            disabled={loading}
            className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 text-xs font-medium border border-white/[0.08] flex items-center gap-1.5 transition-colors disabled:opacity-50"
            title="Segarkan analisis AI dengan data terbaru"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FF6363]' : ''}`} />
            <span>{loading ? 'Menganalisis...' : 'Segarkan'}</span>
          </button>

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06] rounded-lg transition-colors"
            title={isExpanded ? 'Ciutkan Panel' : 'Buka Panel'}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Card Content */}
      {isExpanded && (
        <div className="p-5 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-800/40 text-xs text-rose-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading && !insight ? (
            <div className="py-10 flex flex-col items-center justify-center space-y-3">
              <RefreshCw className="w-6 h-6 text-[#FF6363] animate-spin" />
              <p className="text-xs text-zinc-400">
                Gemini sedang membaca agenda hari ini dan menyusun prioritas Anda...
              </p>
            </div>
          ) : (
            insight && (
              <>
                {/* Executive Summary */}
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] space-y-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                  <div className="text-[11px] font-bold text-[#FF6363] flex items-center gap-1.5 uppercase tracking-wider font-mono">
                    <Compass className="w-3.5 h-3.5" />
                    Rangkuman Eksekutif Hari Ini
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
                    {insight.executiveSummary}
                  </p>
                </div>

                {/* Top 3 Priorities Recommendation */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[11px] font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5 font-mono">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      3 Prioritas Utama Hari Ini
                    </h4>
                    {onNavigateToTasks && (
                      <button
                        onClick={onNavigateToTasks}
                        className="text-xs text-[#FF6363] hover:text-[#FF8080] font-medium flex items-center gap-1 transition-colors"
                      >
                        Buka Semua Task <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {insight.topPriorities && insight.topPriorities.length > 0 ? (
                      insight.topPriorities.map((item, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] hover:border-white/[0.14] transition-all flex flex-col justify-between shadow-sm space-y-2.5 group"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="w-5 h-5 rounded-md bg-[#FF6363]/15 text-[#FF6363] border border-[#FF6363]/25 flex items-center justify-center font-mono font-bold text-[10px]">
                                #{item.rank || idx + 1}
                              </span>
                              <div className="flex items-center gap-1.5 text-[10px] text-zinc-400">
                                <span>{item.category}</span>
                                {item.urgency === 'urgent' && (
                                  <span className="text-rose-400 font-semibold">&bull; Mendesak</span>
                                )}
                              </div>
                            </div>

                            <h5 className="text-xs font-semibold text-zinc-100 leading-snug group-hover:text-white transition-colors">
                              {item.title}
                            </h5>

                            <p className="text-[11px] text-zinc-400 leading-relaxed line-clamp-2">
                              {item.reason}
                            </p>
                          </div>

                          <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[10px] text-zinc-400 font-mono">
                            <span className="flex items-center gap-1 text-zinc-300">
                              <Clock className="w-3 h-3 text-zinc-500" />
                              {item.time}
                            </span>
                            <span className="text-zinc-500">Prioritas AI</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-zinc-500 col-span-3 text-center py-4">
                        Tidak ada prioritas khusus yang mendesak hari ini.
                      </p>
                    )}
                  </div>
                </div>

                {/* Bottom Row: Timeline Advice & Tazkiyah Quote */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1">
                  {/* Timeline Advice */}
                  <div className="md:col-span-7 p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] text-xs space-y-1">
                    <div className="font-semibold text-zinc-300 flex items-center gap-1.5 text-[11px]">
                      <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                      Saran Ritme & Alokasi Waktu
                    </div>
                    <p className="text-zinc-400 leading-relaxed text-[11px]">
                      {insight.timelineAdvice}
                    </p>
                  </div>

                  {/* Tazkiyah Quote */}
                  <div className="md:col-span-5 p-3 rounded-xl bg-emerald-950/20 border border-emerald-800/30 text-xs space-y-1">
                    <div className="font-semibold text-emerald-300 flex items-center gap-1.5 text-[11px]">
                      <HeartHandshake className="w-3.5 h-3.5 text-emerald-400" />
                      Hikmah & Keberkahan Waktu
                    </div>
                    <p className="text-emerald-200/80 italic leading-relaxed text-[11px]">
                      {insight.tazkiyahQuote}
                    </p>
                  </div>
                </div>
              </>
            )
          )}
        </div>
      )}
    </div>
  );
};
