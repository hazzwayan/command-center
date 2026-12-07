import React, { useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  BookOpenCheck,
  CheckSquare,
  GraduationCap,
  FolderKanban,
  Clock,
  MapPin,
  Calendar as CalendarIcon,
  X,
  Layers,
  CheckCircle2,
  Circle,
  AlertTriangle,
} from 'lucide-react';
import { Task, KajianMudir, JadwalPelajaran, Project } from '../../types';
import {
  INDONESIAN_DAYS,
  INDONESIAN_MONTHS,
  getTodayDateString,
  getWeekOfMonth,
  formatIndonesianDate,
  getHijriDateInfo,
  formatHijriDate,
  getHijriMonthSpanLabel,
} from '../../lib/utils';
import { ModalPortal } from '../common/ModalPortal';

interface CalendarViewProps {
  tasks: Task[];
  kajianList: KajianMudir[];
  pelajaranList: JadwalPelajaran[];
  projects: Project[];
  onToggleTask?: (taskId: string) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  tasks,
  kajianList,
  pelajaranList,
  projects,
  onToggleTask,
}) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(getTodayDateString());
  const [inspectorOpen, setInspectorOpen] = useState(false);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // First day of month (0: Sunday .. 6: Saturday)
  const firstDay = new Date(year, month, 1).getDay();
  // Total days in month
  const totalDays = new Date(year, month + 1, 0).getDate();

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handleGoToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDateStr(getTodayDateString());
  };

  // Helper to get items on a specific date
  const todayStr = getTodayDateString();

  const getAgendasOnDate = (dateObj: Date) => {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${d}`;
    const dayOfWeek = dateObj.getDay();
    const weekOfMonth = Math.ceil(dateObj.getDate() / 7);

    // 1. Kajian Mudir on this day
    const kajian = kajianList.filter((k) => {
      if (k.day_of_week !== dayOfWeek) return false;
      if (k.pattern_type === 'all_weeks') return true;
      return k.weeks.includes(weekOfMonth as any);
    });

    // 2. Tasks due on this day OR carried over from a past deadline up to TODAY (real current date) only
    const dueTasks = tasks
      .filter((t) => {
        if (t.due_date === dateStr) return true;
        // Jika task sudah melewati deadline (due_date < dateStr) dan bukan duplikat rutin harian:
        // Batasi kemunculan HANYA sampai tanggal hari ini (dateStr <= todayStr),
        // sehingga tidak otomatis memenuhi kalender untuk 1 bulan ke depan sebelum harinya tiba secara real-time.
        if (
          t.due_date &&
          t.due_date < dateStr &&
          dateStr <= todayStr &&
          !t.is_daily_routine &&
          t.category !== 'rutin'
        ) {
          // Muncul hanya sampai hari real saat ini selama belum dikerjakan
          if (!t.completed) return true;
          // Jika sudah dikerjakan di kemudian hari, tampilkan pada rentang hari hingga tanggal selesai
          if (t.completed_at && t.completed_at.slice(0, 10) >= dateStr) return true;
        }
        return false;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const aCarry = a.due_date !== dateStr;
        const bCarry = b.due_date !== dateStr;
        if (aCarry !== bCarry) return aCarry ? -1 : 1;
        return 0;
      });

    // 3. Pelajaran on this day of week
    const pelajaran = pelajaranList.filter((p) => p.hari === dayOfWeek);

    // 4. Project delivery on this day
    const projectDeliveries = projects.filter((p) => p.target_date === dateStr);

    return {
      dateStr,
      kajian,
      dueTasks,
      pelajaran,
      projectDeliveries,
      totalCount: kajian.length + dueTasks.length + pelajaran.length + projectDeliveries.length,
    };
  };

  // Days array for calendar grid
  const daysGrid = [];
  // Empty padding cells before 1st day of month
  for (let i = 0; i < firstDay; i++) {
    daysGrid.push(null);
  }
  // Days 1..totalDays
  for (let day = 1; day <= totalDays; day++) {
    const d = new Date(year, month, day);
    daysGrid.push(d);
  }

  const [selY, selM, selD] = selectedDateStr.split('-').map(Number);
  const selectedDateObj =
    selY && selM && selD ? new Date(selY, selM - 1, selD, 12, 0, 0) : new Date(selectedDateStr);
  const selectedAgenda = getAgendasOnDate(selectedDateObj);

  const handleDayClick = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dayNum = String(d.getDate()).padStart(2, '0');
    setSelectedDateStr(`${y}-${m}-${dayNum}`);
    setInspectorOpen(true);
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200">
      {/* Raycast Hero Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#12141A]/70 border border-white/[0.08] backdrop-blur-2xl p-6 sm:p-7 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.08)]">
        {/* Ambient Raycast Glows */}
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-purple-500/10 blur-3xl" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] text-indigo-400 text-[11px] font-medium tracking-wide">
              <CalendarDays className="w-3.5 h-3.5" />
              <span>KALENDER AGENDA TERPADU</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex flex-wrap items-center gap-2.5">
              <span>{INDONESIAN_MONTHS[month]} {year}</span>
              <span className="text-xs sm:text-sm font-medium px-2.5 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-mono">
                🌙 {getHijriMonthSpanLabel(year, month)}
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-xl leading-relaxed">
              Tampilan kalender lebar untuk memantau agenda kajian mudir, tenggat task, project delivery, dan halaqah pelajaran.
            </p>
          </div>

          {/* Month Navigation Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleGoToday}
              className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-100 text-xs font-medium border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)] transition-all"
            >
              Hari Ini
            </button>
            <div className="flex items-center bg-[#12141A]/90 border border-white/[0.08] rounded-xl overflow-hidden shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
              <button
                onClick={handlePrevMonth}
                className="p-2 text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                title="Bulan Sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 text-xs font-semibold text-zinc-200 font-mono">
                {INDONESIAN_MONTHS[month].slice(0, 3)}
              </span>
              <button
                onClick={handleNextMonth}
                className="p-2 text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                title="Bulan Berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-xl bg-[#12141A]/55 border border-white/[0.06] backdrop-blur-xl text-xs text-zinc-400">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.6)]" />
          Kajian Mudir
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-500 shadow-[0_0_8px_rgba(14,165,233,0.6)]" />
          Pelajaran / Halaqah
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]" />
          Deadline Task
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FF6363] shadow-[0_0_8px_rgba(255,99,99,0.6)]" />
          Task Lewat Deadline (Carry-over)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-teal-500 shadow-[0_0_8px_rgba(20,184,166,0.6)]" />
          Project Delivery
        </span>
      </div>

      {/* WIDE CALENDAR GRID */}
      <div className="rounded-2xl bg-[#12141A]/75 border border-white/[0.08] backdrop-blur-2xl shadow-[0_24px_48px_-12px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.06)] overflow-hidden">
        {/* Days of Week Header */}
        <div className="grid grid-cols-7 border-b border-white/[0.08] bg-black/40 text-center py-3 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
          {INDONESIAN_DAYS.map((d, idx) => (
            <div
              key={idx}
              className={idx === 0 || idx === 5 ? 'text-emerald-400' : 'text-zinc-400'}
            >
              {d}
            </div>
          ))}
        </div>

        {/* Days Grid - Tall, spacious cells */}
        <div className="grid grid-cols-7 auto-rows-[130px] sm:auto-rows-[145px] divide-x divide-y divide-white/[0.06]">
          {daysGrid.map((dayDate, index) => {
            if (!dayDate) {
              return (
                <div
                  key={`empty-${index}`}
                  className="bg-black/25 p-2 opacity-30 cursor-default"
                />
              );
            }

            const y = dayDate.getFullYear();
            const m = String(dayDate.getMonth() + 1).padStart(2, '0');
            const d = String(dayDate.getDate()).padStart(2, '0');
            const dayStr = `${y}-${m}-${d}`;
            const isToday = dayStr === getTodayDateString();
            const isSelected = dayStr === selectedDateStr;

            const agenda = getAgendasOnDate(dayDate);
            const hijriInfo = getHijriDateInfo(dayDate);

            return (
              <div
                key={dayStr}
                onClick={() => handleDayClick(dayDate)}
                className={`p-2.5 transition-all cursor-pointer flex flex-col justify-between group overflow-hidden relative ${
                  isSelected
                    ? 'bg-white/[0.07] ring-1 ring-inset ring-indigo-500/60 z-10'
                    : isToday
                    ? 'bg-emerald-500/[0.06] hover:bg-white/[0.05]'
                    : 'bg-transparent hover:bg-white/[0.04]'
                }`}
              >
                {/* Top cell row: Day number, Hijriah date & count badge */}
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`w-6 h-6 shrink-0 flex items-center justify-center text-xs font-bold rounded-lg transition-transform group-hover:scale-105 ${
                        isToday
                          ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 text-white shadow-[0_4px_12px_rgba(16,185,129,0.4)]'
                          : isSelected
                          ? 'bg-gradient-to-b from-indigo-500 to-indigo-600 text-white shadow-[0_4px_12px_rgba(99,102,241,0.4)]'
                          : 'text-zinc-300'
                      }`}
                    >
                      {dayDate.getDate()}
                    </span>
                    <span
                      className={`text-[10px] font-mono truncate ${
                        hijriInfo.day === 1
                          ? 'text-emerald-400 font-semibold'
                          : 'text-zinc-500 group-hover:text-zinc-400'
                      }`}
                      title={hijriInfo.formatted}
                    >
                      {hijriInfo.day === 1 || dayDate.getDate() === 1
                        ? `${hijriInfo.day} ${hijriInfo.monthName}`
                        : `${hijriInfo.day} H`}
                    </span>
                  </div>

                  {agenda.totalCount > 0 && (
                    <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.08] text-zinc-300 group-hover:text-white shrink-0">
                      {agenda.totalCount}
                    </span>
                  )}
                </div>

                {/* Agenda Badges inside day cell */}
                <div className="flex-1 overflow-y-auto space-y-1 my-1 scrollbar-none">
                  {agenda.kajian.map((k) => (
                    <div
                      key={k.id}
                      className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-purple-500/15 text-purple-300 border border-purple-500/25 truncate"
                      title={`Kajian: ${k.title} (${k.time_start} WIB)`}
                    >
                      🕌 {k.title}
                    </div>
                  ))}

                  {agenda.dueTasks.slice(0, 2).map((t) => {
                    const isCarryOver = t.due_date && t.due_date < dayStr && !t.completed;
                    return (
                      <div
                        key={t.id}
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium truncate ${
                          t.completed
                            ? 'bg-white/[0.04] text-zinc-500 line-through'
                            : isCarryOver
                            ? 'bg-[#FF6363]/15 text-[#FF6363] border border-[#FF6363]/30'
                            : 'bg-amber-500/15 text-amber-300 border border-amber-500/25'
                        }`}
                        title={
                          isCarryOver
                            ? `Carry-over (Lewat Deadline ${t.due_date}): ${t.title}`
                            : `Task: ${t.title}`
                        }
                      >
                        {isCarryOver ? '↪' : '✓'} {t.title}
                      </div>
                    );
                  })}

                  {agenda.projectDeliveries.map((p) => (
                    <div
                      key={p.id}
                      className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-teal-500/15 text-teal-300 border border-teal-500/25 truncate"
                      title={`Project: ${p.title}`}
                    >
                      🚀 {p.title}
                    </div>
                  ))}

                  {agenda.pelajaran.length > 0 && agenda.kajian.length === 0 && (
                    <div
                      className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-sky-500/15 text-sky-300 border border-sky-500/25 truncate"
                      title={`${agenda.pelajaran.length} Kelas Pelajaran`}
                    >
                      📚 {agenda.pelajaran.length} Pelajaran
                    </div>
                  )}
                </div>

                {/* Bottom hint on hover */}
                <div className="text-[9px] text-zinc-500 opacity-0 group-hover:opacity-100 transition-opacity truncate">
                  Klik untuk detail
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Day Detail Inspector Modal */}
      {inspectorOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 backdrop-enter">
            <div className="w-full max-w-lg bg-[#12141A]/95 border border-white/[0.12] rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.1)] overflow-hidden max-h-[85vh] flex flex-col modal-enter">
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-white/[0.02]">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
                    <CalendarIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Agenda: {formatIndonesianDate(selectedDateObj, { withDay: true })}
                    </h3>
                    <p className="text-xs text-emerald-400 font-mono">
                      🌙 {formatHijriDate(selectedDateObj)} &bull;{' '}
                      <span className="text-zinc-400 font-sans">{selectedAgenda.totalCount} agenda terdaftar</span>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setInspectorOpen(false)}
                  className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-4 flex-1">
                {/* 1. Kajian Mudir */}
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-purple-300 flex items-center gap-1.5 uppercase tracking-wide">
                    <BookOpenCheck className="w-3.5 h-3.5" />
                    Kajian Mudir
                  </h4>
                  {selectedAgenda.kajian.length === 0 ? (
                    <p className="text-xs text-zinc-500">Tidak ada jadwal kajian mudir.</p>
                  ) : (
                    selectedAgenda.kajian.map((k) => (
                      <div
                        key={k.id}
                        className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/25 text-xs space-y-1"
                      >
                        <div className="font-semibold text-purple-200">{k.title}</div>
                        <div className="text-zinc-300">Pemateri: {k.mudir_name}</div>
                        <div className="text-purple-300 flex items-center gap-2 pt-1 font-mono">
                          <Clock className="w-3 h-3" />
                          {k.time_start} - {k.time_end} WIB • {k.location}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* 2. Tasks Due & Carry-Over */}
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-amber-300 flex items-center gap-1.5 uppercase tracking-wide">
                    <CheckSquare className="w-3.5 h-3.5" />
                    Task & Todos (Deadline & Carry-Over)
                  </h4>
                  {selectedAgenda.dueTasks.length === 0 ? (
                    <p className="text-xs text-zinc-500">Tidak ada deadline task pada tanggal ini.</p>
                  ) : (
                    selectedAgenda.dueTasks.map((t) => {
                      const isCarryOver = Boolean(t.due_date && t.due_date < selectedAgenda.dateStr);
                      return (
                        <div
                          key={t.id}
                          className={`p-3 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                            isCarryOver && !t.completed
                              ? 'bg-[#FF6363]/[0.07] border-[#FF6363]/30'
                              : 'bg-white/[0.04] border-white/[0.08]'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            {onToggleTask && (
                              <button
                                type="button"
                                onClick={() => {
                                  onToggleTask(t.id);
                                }}
                                className="mt-0.5 text-zinc-400 hover:text-emerald-400 transition-colors shrink-0"
                                title={t.completed ? 'Tandai Belum Selesai' : 'Tandai Selesai Dikerjakan'}
                              >
                                {t.completed ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                ) : (
                                  <Circle className={`w-4 h-4 ${isCarryOver ? 'text-[#FF6363]' : ''}`} />
                                )}
                              </button>
                            )}
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className={t.completed ? 'line-through text-zinc-500' : 'text-zinc-100 font-medium'}>
                                {t.title}
                              </div>
                              {isCarryOver && !t.completed && (
                                <div className="text-[11px] text-[#FF6363] flex items-center gap-1 font-medium">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  <span>
                                    Lewat Deadline ({t.due_date}) &bull; Tampil s/d hari ini sampai dikerjakan
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                          {t.due_time && (
                            <span className="text-[10px] font-mono text-emerald-400 shrink-0">
                              {t.due_time} WIB
                            </span>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* 3. Pelajaran */}
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-sky-300 flex items-center gap-1.5 uppercase tracking-wide">
                    <GraduationCap className="w-3.5 h-3.5" />
                    Jadwal Halaqah & Pelajaran
                  </h4>
                  {selectedAgenda.pelajaran.length === 0 ? (
                    <p className="text-xs text-zinc-500">Tidak ada jadwal pelajaran.</p>
                  ) : (
                    selectedAgenda.pelajaran.map((p) => (
                      <div
                        key={p.id}
                        className="p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-xs flex items-center justify-between"
                      >
                        <div>
                          <div className="font-medium text-zinc-200">{p.mata_pelajaran}</div>
                          <div className="text-[11px] text-zinc-400">
                            {p.asatidz} ({p.ruang_kelas})
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/25">
                          {p.jam_mulai} - {p.jam_selesai}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                {/* 4. Project Delivery */}
                {selectedAgenda.projectDeliveries.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-teal-300 flex items-center gap-1.5 uppercase tracking-wide">
                      <FolderKanban className="w-3.5 h-3.5" />
                      Target Project Delivery
                    </h4>
                    {selectedAgenda.projectDeliveries.map((p) => (
                      <div
                        key={p.id}
                        className="p-3 rounded-xl bg-teal-500/10 border border-teal-500/25 text-xs"
                      >
                        <div className="font-semibold text-teal-200">{p.title}</div>
                        <p className="text-zinc-300 mt-0.5">{p.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="px-6 py-3 border-t border-white/[0.08] bg-white/[0.02] flex justify-end">
                <button
                  onClick={() => setInspectorOpen(false)}
                  className="px-4 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 text-xs font-medium transition-colors"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
