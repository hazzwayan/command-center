import React, { useState, useEffect } from 'react';
import {
  BookOpenCheck,
  Plus,
  Calendar,
  Clock,
  MapPin,
  User,
  CheckCircle2,
  AlertCircle,
  FileText,
  Search,
  Book,
  Sparkles,
  ChevronRight,
  X,
  Edit2,
  Trash2,
  Eye,
  Check,
} from 'lucide-react';
import { KajianMudir, KajianNoteEntry, WeekPattern, KajianPatternType } from '../../types';
import {
  INDONESIAN_DAYS,
  getTodayDateString,
  getWeekOfMonth,
  formatIndonesianDate,
  generateId,
  isDateValidForKajian,
  getRecentValidKajianDates,
} from '../../lib/utils';
import { ModalPortal } from '../common/ModalPortal';
import { getSavedWAGatewayConfig, fetchServerSchedulerStatus, build0330KajianReminderMessage } from '../../lib/whatsapp';
import { onWAGatewayConfigChange } from '../../lib/settingsSync';

interface KajianViewProps {
  kajianList: KajianMudir[];
  onSaveKajian: (kajian: KajianMudir) => void;
  onDeleteKajian: (id: string) => void;
  onSaveKajianNote: (kajianId: string, note: KajianNoteEntry) => void;
  onDeleteKajianNote?: (kajianId: string, noteEntryId: string) => void;
}

export const KajianView: React.FC<KajianViewProps> = ({
  kajianList,
  onSaveKajian,
  onDeleteKajian,
  onSaveKajianNote,
  onDeleteKajianNote,
}) => {
  const today = new Date();
  const todayStr = getTodayDateString();
  const currentDayOfWeek = today.getDay();
  const currentWeekOfMonth = getWeekOfMonth(today) as WeekPattern;

  const [activeTab, setActiveTab] = useState<'jadwal' | 'arsip'>('jadwal');
  const [searchQuery, setSearchQuery] = useState('');
  const [waConfig, setWaConfig] = useState(() => getSavedWAGatewayConfig());

  useEffect(() => {
    fetchServerSchedulerStatus()
      .then(() => {
        setWaConfig(getSavedWAGatewayConfig());
      })
      .catch(() => {});
    const unsub = onWAGatewayConfigChange((cfg) => {
      setWaConfig(cfg);
    });
    return unsub;
  }, []);

  const alertedTodayIds = waConfig.alertedKajian1hIds?.[todayStr] || [];

  // Modals
  const [modalKajianOpen, setModalKajianOpen] = useState(false);
  const [modalNoteOpen, setModalNoteOpen] = useState(false);
  const [modalViewNoteOpen, setModalViewNoteOpen] = useState(false);

  const [selectedKajian, setSelectedKajian] = useState<KajianMudir | null>(null);
  const [selectedNote, setSelectedNote] = useState<KajianNoteEntry | null>(null);

  // Form: Tambah / Edit Jadwal Kajian
  const [formTitle, setFormTitle] = useState('');
  const [formMudir, setFormMudir] = useState('');
  const [formPatternType, setFormPatternType] = useState<KajianPatternType>('all_weeks');
  const [formWeeks, setFormWeeks] = useState<WeekPattern[]>([1, 2, 3, 4, 5]);
  const [formDayOfWeek, setFormDayOfWeek] = useState<number>(1);
  const [formTimeStart, setFormTimeStart] = useState('05:30');
  const [formTimeEnd, setFormTimeEnd] = useState('06:45');
  const [formTimeSession, setFormTimeSession] = useState('');
  const [formIsFlexibleTime, setFormIsFlexibleTime] = useState(false);
  const [formSpecificDate, setFormSpecificDate] = useState('');
  const [formActiveToday, setFormActiveToday] = useState(false);
  const [formLocation, setFormLocation] = useState('Masjid Jami\' Utama');
  const [formMateri, setFormMateri] = useState('');
  const [formKitab, setFormKitab] = useState('');
  const [formWajibIsiJam21, setFormWajibIsiJam21] = useState(true);
  const [preview0330Open, setPreview0330Open] = useState(false);

  // Form: Catatan Kajian (Wajib Diisi Pukul 21:00)
  const [noteDate, setNoteDate] = useState(todayStr);
  const [noteRingkasan, setNoteRingkasan] = useState('');
  const [noteCatatanPenting, setNoteCatatanPenting] = useState('');
  const [noteMateriDibahas, setNoteMateriDibahas] = useState('');
  const [notePresensi, setNotePresensi] = useState<'hadir' | 'izin' | 'berhalangan'>('hadir');
  const [noteActionItems, setNoteActionItems] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);

  // Modal: Jadwalkan Tanggal Kajian (Waktu Gak Mesti / Fleksibel)
  const [modalScheduleOpen, setModalScheduleOpen] = useState(false);
  const [schedulingKajian, setSchedulingKajian] = useState<KajianMudir | null>(null);
  const [scheduleNewDate, setScheduleNewDate] = useState(todayStr);

  const openScheduleModal = (k: KajianMudir) => {
    setSchedulingKajian(k);
    setScheduleNewDate(todayStr);
    setModalScheduleOpen(true);
  };

  const handleAddScheduleDate = (dateToAdd: string) => {
    if (!schedulingKajian || !dateToAdd) return;
    const currentDates = Array.isArray(schedulingKajian.specific_dates) ? [...schedulingKajian.specific_dates] : [];
    if (!currentDates.includes(dateToAdd)) {
      currentDates.push(dateToAdd);
      currentDates.sort();
    }
    const updated: KajianMudir = {
      ...schedulingKajian,
      specific_dates: currentDates,
      specific_date: currentDates[0] || '',
      active_today: currentDates.includes(todayStr),
    };
    setSchedulingKajian(updated);
    onSaveKajian(updated);
  };

  const handleRemoveScheduleDate = (dateToRemove: string) => {
    if (!schedulingKajian) return;
    const currentDates = (schedulingKajian.specific_dates || []).filter((d) => d !== dateToRemove);
    const updated: KajianMudir = {
      ...schedulingKajian,
      specific_dates: currentDates,
      specific_date: currentDates[0] || '',
      active_today: currentDates.includes(todayStr),
    };
    setSchedulingKajian(updated);
    onSaveKajian(updated);
  };

  const openCreateKajianModal = () => {
    setSelectedKajian(null);
    setFormTitle('');
    setFormMudir('Dr. KH. Abdullah Syakir, M.A.');
    setFormPatternType('all_weeks');
    setFormWeeks([1, 2, 3, 4, 5]);
    setFormDayOfWeek(1);
    setFormTimeStart('05:30');
    setFormTimeEnd('06:45');
    setFormTimeSession('');
    setFormIsFlexibleTime(false);
    setFormSpecificDate('');
    setFormActiveToday(false);
    setFormLocation('Masjid Jami\' Utama');
    setFormMateri('');
    setFormKitab('');
    setFormWajibIsiJam21(true);
    setModalKajianOpen(true);
  };

  const openEditKajianModal = (k: KajianMudir) => {
    setSelectedKajian(k);
    setFormTitle(k.title);
    setFormMudir(k.mudir_name);
    setFormPatternType(k.pattern_type || 'all_weeks');
    setFormWeeks(k.weeks || [1, 2, 3, 4, 5]);
    setFormDayOfWeek(k.day_of_week ?? 1);
    setFormTimeStart(k.time_start || '05:30');
    setFormTimeEnd(k.time_end || '06:45');
    setFormTimeSession(k.time_session || '');
    setFormIsFlexibleTime(Boolean(k.is_flexible_time));
    setFormSpecificDate(k.specific_date || '');
    setFormActiveToday(Boolean(k.active_today));
    setFormLocation(k.location);
    setFormMateri(k.materi);
    setFormKitab(k.kitab_rujukan || '');
    setFormWajibIsiJam21(k.wajib_isi_jam_21);
    setModalKajianOpen(true);
  };

  const toggleWeekSelection = (weekNum: WeekPattern) => {
    if (formWeeks.includes(weekNum)) {
      if (formWeeks.length > 1) {
        setFormWeeks(formWeeks.filter((w) => w !== weekNum));
      }
    } else {
      setFormWeeks([...formWeeks, weekNum].sort());
    }
  };

  const handleSaveKajianSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    const newKajian: KajianMudir = {
      id: selectedKajian ? selectedKajian.id : generateId(),
      title: formTitle.trim(),
      mudir_name: formMudir.trim(),
      pattern_type: formPatternType,
      weeks: formPatternType === 'all_weeks' ? [1, 2, 3, 4, 5] : formWeeks,
      day_of_week: Number(formDayOfWeek),
      time_start: formTimeStart,
      time_end: formTimeEnd,
      time_session: formTimeSession.trim() || undefined,
      is_flexible_time: formIsFlexibleTime,
      specific_date: formSpecificDate.trim() || undefined,
      active_today: formActiveToday,
      location: formLocation,
      materi: formMateri,
      kitab_rujukan: formKitab || undefined,
      wajib_isi_jam_21: formWajibIsiJam21,
      notes_history: selectedKajian ? selectedKajian.notes_history : [],
      created_at: selectedKajian ? selectedKajian.created_at : new Date().toISOString(),
    };

    onSaveKajian(newKajian);
    setModalKajianOpen(false);
  };

  const openWriteNoteModal = (kajian: KajianMudir, presetDate?: string) => {
    setSelectedKajian(kajian);
    
    // Tentukan tanggal yang sah: jika hari ini ada kajian, gunakan hari ini.
    // Jika tidak, pilih tanggal kajian terdekat yang valid.
    let targetDate = presetDate;
    if (!targetDate) {
      if (isDateValidForKajian(todayStr, kajian)) {
        targetDate = todayStr;
      } else {
        const validDates = getRecentValidKajianDates(kajian, 90, 7);
        targetDate = validDates[0]?.dateStr || todayStr;
      }
    }

    setNoteDate(targetDate);
    setNoteMateriDibahas(kajian.materi);
    setNoteRingkasan('');
    setNoteCatatanPenting('');
    setNotePresensi('hadir');
    setNoteActionItems('');
    setNoteError(null);
    setModalNoteOpen(true);
  };

  const handleSaveNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedKajian || !noteRingkasan.trim()) return;

    // VALIDASI KETAT: Catatan HANYA bisa diisi pada tanggal jadwal berlangsungnya kajian
    if (!isDateValidForKajian(noteDate, selectedKajian)) {
      setNoteError(
        `Catatan kajian hanya dapat diisi pada tanggal berlangsungnya kajian (${INDONESIAN_DAYS[selectedKajian.day_of_week]}, ${
          selectedKajian.pattern_type === 'all_weeks' ? 'Tiap Pekan' : `Pekan ke-${selectedKajian.weeks.join(', ')}`
        }).`
      );
      return;
    }

    const entry: KajianNoteEntry = {
      id: generateId(),
      date: noteDate,
      filled_at: new Date().toISOString(),
      materi_dibahas: noteMateriDibahas || selectedKajian.materi,
      ringkasan: noteRingkasan.trim(),
      catatan_penting: noteCatatanPenting.trim(),
      presensi_kehadiran: notePresensi,
      action_items: noteActionItems
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    };

    onSaveKajianNote(selectedKajian.id, entry);
    setModalNoteOpen(false);
  };

  // Check if today matches any Kajian (mendukung rutin, pekan tertentu, tanggal khusus, maupun waktu fleksibel / tidak mesti)
  const todayKajianMatches = kajianList.filter((k) => isDateValidForKajian(todayStr, k));

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200">
      {/* Raycast Hero Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#12141A]/70 border border-white/[0.08] backdrop-blur-2xl p-6 sm:p-7 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.6),inset_0_1px_0_0_rgba(255,255,255,0.08)]">
        <div className="absolute top-0 right-0 w-96 h-48 bg-purple-500/[0.06] rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-64 h-32 bg-[#FF6363]/[0.04] rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-zinc-400">
              <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
              <span>Agenda Halaqah &amp; Tausiyah Mudir</span>
              <span className="text-zinc-600">&bull;</span>
              <span>{kajianList.length} Pola Jadwal</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Jadwal Kajian Mudir &amp; Arsip Catatan
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-xl leading-relaxed">
              Sistem penjadwalan berulang berbasis Pekan &amp; Hari. Otomatis menerbitkan tugas persiapan pukul 04:00 subuh serta mewajibkan pengisian catatan kajian pukul 21:00 WIB.
            </p>
          </div>

          <button
            onClick={openCreateKajianModal}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-2 shadow-[0_0_20px_rgba(255,99,99,0.3),inset_0_1px_0_rgba(255,255,255,0.3)] transition-all active:scale-[0.98] shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Tambah Jadwal Kajian</span>
          </button>
        </div>
      </div>

      {/* Today's Kajian Status Banner */}
      {todayKajianMatches.length > 0 ? (
        <div className="p-4 rounded-2xl bg-[#161822]/85 border border-purple-500/35 backdrop-blur-xl shadow-[0_12px_32px_-8px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-purple-500/15 text-purple-300 border border-purple-500/25 shrink-0 mt-0.5">
              <Sparkles className="w-5 h-5 text-purple-400 animate-pulse" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="font-semibold text-purple-300">
                  Ada Kajian Hari Ini ({INDONESIAN_DAYS[currentDayOfWeek]}, Pekan ke-{currentWeekOfMonth})
                </span>
                <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                <span className="text-emerald-400">
                  {todayKajianMatches[0].time_start} - {todayKajianMatches[0].time_end} WIB
                </span>
                {alertedTodayIds.includes(todayKajianMatches[0].id) ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    WA Pengingat 1 Jam: Selesai
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/15 border border-purple-500/30 text-[10px] font-medium text-purple-300">
                    <Clock className="w-3 h-3 text-purple-300" />
                    WA Pengingat 1 Jam: Menunggu H-1 Jam
                  </span>
                )}
              </div>
              <h3 className="text-sm font-semibold text-white mt-0.5">
                {todayKajianMatches[0].title}
              </h3>
              <p className="text-xs text-zinc-400">
                Pemateri: {todayKajianMatches[0].mudir_name} &middot; Lokasi: {todayKajianMatches[0].location}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => openWriteNoteModal(todayKajianMatches[0])}
              className="px-3.5 py-2 rounded-xl bg-white/[0.1] hover:bg-white/[0.16] border border-white/[0.14] text-white text-xs font-semibold flex items-center gap-2 transition-all shadow-md"
            >
              <FileText className="w-3.5 h-3.5 text-purple-300" />
              <span>Isi Catatan (Wajib 21:00)</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-[#12141A]/60 border border-white/[0.07] backdrop-blur-xl text-xs text-zinc-400 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-zinc-500 shrink-0" />
          <span>
            Hari ini ({INDONESIAN_DAYS[currentDayOfWeek]}, Pekan ke-{currentWeekOfMonth}) tidak ada jadwal kajian mudir. Jadwal akan berjalan otomatis pada pekan dan hari yang telah ditentukan.
          </span>
        </div>
      )}

      {/* Segmented Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#12141A]/80 border border-white/[0.08] backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] w-fit">
          <button
            onClick={() => setActiveTab('jadwal')}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'jadwal'
                ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            Pola Jadwal Kajian ({kajianList.length})
          </button>
          <button
            onClick={() => setActiveTab('arsip')}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'arsip'
                ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            Riwayat &amp; Arsip Catatan
          </button>
        </div>

        {activeTab === 'arsip' && (
          <div className="relative sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari ringkasan / catatan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#12141A]/80 border border-white/[0.08] text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.22] backdrop-blur-xl"
            />
          </div>
        )}
      </div>

      {/* Tab Content: Pola Jadwal Kajian */}
      {activeTab === 'jadwal' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {kajianList.map((kajian) => {
            const hasNotes = kajian.notes_history && kajian.notes_history.length > 0;
            const isToday = isDateValidForKajian(todayStr, kajian);
            const lastNote = hasNotes ? kajian.notes_history[0] : null;

            return (
              <div
                key={kajian.id}
                className={`group p-5 rounded-2xl bg-[#12141A]/65 hover:bg-[#161822]/85 border transition-all duration-200 flex flex-col justify-between backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),0_12px_32px_-8px_rgba(0,0,0,0.5)] ${
                  isToday
                    ? 'border-purple-500/45 ring-1 ring-purple-500/25'
                    : 'border-white/[0.08] hover:border-white/[0.15]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`text-[11px] font-mono font-semibold ${
                        kajian.pattern_type === 'all_weeks'
                          ? 'text-emerald-400'
                          : kajian.pattern_type === 'flexible_irregular'
                          ? 'text-amber-300'
                          : kajian.pattern_type === 'specific_dates'
                          ? 'text-sky-300'
                          : 'text-purple-300'
                      }`}
                    >
                      {kajian.pattern_type === 'all_weeks'
                        ? 'Tiap Pekan (Rutin)'
                        : kajian.pattern_type === 'flexible_irregular'
                        ? 'Waktu Gak Mesti / Fleksibel'
                        : kajian.pattern_type === 'specific_dates'
                        ? `Tanggal: ${kajian.specific_date || 'Khusus'}`
                        : `Pekan: ${kajian.weeks ? kajian.weeks.map((w) => `Ke-${w}`).join(', ') : ''}`}
                    </span>

                    <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => openEditKajianModal(kajian)}
                        className="p-1 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors"
                        title="Edit Pola Jadwal"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteKajian(kajian.id)}
                        className="p-1 text-zinc-400 hover:text-rose-400 hover:bg-white/[0.08] rounded-lg transition-colors"
                        title="Hapus Jadwal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-white leading-snug">
                      {kajian.title}
                    </h3>
                    <p className="text-xs text-purple-300 flex items-center gap-1.5 mt-1 font-medium">
                      <User className="w-3.5 h-3.5 shrink-0" />
                      {kajian.mudir_name}
                    </p>
                  </div>

                  <div className="space-y-1.5 text-xs text-zinc-400 pt-1">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      <span>
                        {kajian.pattern_type === 'flexible_irregular'
                          ? kajian.specific_date
                            ? `Tanggal: ${kajian.specific_date}`
                            : kajian.day_of_week !== undefined
                            ? `Hari ${INDONESIAN_DAYS[kajian.day_of_week]} (Waktu Fleksibel)`
                            : 'Waktu Tidak Mesti / Insidentil'
                          : kajian.pattern_type === 'specific_dates'
                          ? `Tanggal: ${kajian.specific_date || '-'}`
                          : `Setiap Hari ${INDONESIAN_DAYS[kajian.day_of_week]}`}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      <span className="font-mono text-emerald-400 flex items-center gap-1.5 flex-wrap">
                        {kajian.time_session && (
                          <span className="font-semibold text-amber-300 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20 text-[11px]">
                            {kajian.time_session}
                          </span>
                        )}
                        <span>{kajian.time_start} - {kajian.time_end} WIB</span>
                      </span>
                      {isToday && (
                        alertedTodayIds.includes(kajian.id) ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono font-semibold text-emerald-300">
                            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
                            WA 1 Jam: Selesai
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-purple-500/15 border border-purple-500/25 text-[10px] font-mono text-purple-300">
                            WA 1 Jam: Menunggu
                          </span>
                        )
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      <span className="truncate">{kajian.location}</span>
                    </div>

                    {kajian.kitab_rujukan && (
                      <div className="flex items-center gap-2">
                        <Book className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                        <span className="truncate text-zinc-300">{kajian.kitab_rujukan}</span>
                      </div>
                    )}

                    {(kajian.pattern_type === 'flexible_irregular' || kajian.pattern_type === 'specific_dates') && (
                      <div className="pt-2 space-y-2 border-t border-white/[0.06]">
                        {/* Status Tanggal Terjadwal */}
                        <div className="p-2 rounded-xl bg-white/[0.03] border border-white/[0.06] text-[11px] space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] uppercase font-mono tracking-wider text-zinc-400 font-semibold flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-amber-400" />
                              Jadwal Khusus:
                            </span>
                            {kajian.specific_dates && kajian.specific_dates.includes(todayStr) && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] font-bold border border-amber-500/40 animate-pulse">
                                <Sparkles className="w-2.5 h-2.5 text-amber-400" /> Aktif Hari Ini
                              </span>
                            )}
                          </div>
                          {kajian.specific_dates && kajian.specific_dates.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {kajian.specific_dates.map((d) => (
                                <span
                                  key={d}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                                    d === todayStr
                                      ? 'bg-amber-500/20 text-amber-200 border-amber-500/40 font-bold'
                                      : d > todayStr
                                      ? 'bg-purple-500/10 text-purple-200 border-purple-500/20'
                                      : 'bg-zinc-800 text-zinc-400 border-zinc-700 line-through'
                                  }`}
                                >
                                  {d}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[10px] text-zinc-500 italic">
                              Belum dijadwalkan (Tidak akan muncul di pengingat WA harian)
                            </p>
                          )}
                        </div>

                        {/* Button Jadwalkan Kajian buat Tgl... */}
                        <button
                          type="button"
                          onClick={() => openScheduleModal(kajian)}
                          className="w-full py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2 transition-all bg-gradient-to-r from-amber-500/15 via-amber-600/15 to-amber-500/15 hover:from-amber-500/25 hover:to-amber-600/25 text-amber-300 border-amber-500/30 hover:border-amber-500/50 shadow-sm"
                        >
                          <Calendar className="w-3.5 h-3.5 text-amber-400" />
                          <span>Jadwalkan Kajian Buat Tgl...</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {lastNote && (
                    <div className="pt-2 border-t border-white/[0.06] text-[11px]">
                      <strong className="text-zinc-400 font-semibold block mb-0.5 text-[10px] uppercase tracking-wider">
                        Tausiyah Sesi Lalu:
                      </strong>
                      <p className="line-clamp-2 text-zinc-300 italic">
                        {lastNote.materi_dibahas ? <span className="text-purple-300 not-italic font-medium">{lastNote.materi_dibahas} - </span> : ''}
                        "{lastNote.ringkasan || lastNote.catatan_penting || 'Belum ada catatan materi'}"
                      </p>
                    </div>
                  )}

                  <div className="pt-2 border-t border-white/[0.06] text-[11px] text-zinc-300">
                    <strong className="text-zinc-400 font-semibold block mb-0.5">Materi Kajian:</strong>
                    <p className="line-clamp-2 text-zinc-400">{kajian.materi}</p>
                  </div>
                </div>

                <div className="pt-4 border-t border-white/[0.06] mt-4 flex items-center justify-between gap-2">
                  <div className="text-[11px] text-zinc-500 font-mono">
                    {hasNotes ? `${kajian.notes_history.length} Catatan` : 'Belum ada catatan'}
                  </div>

                  <button
                    onClick={() => openWriteNoteModal(kajian)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-all ${
                      isToday
                        ? 'bg-gradient-to-r from-[#FF6363] to-[#FF5252] text-white border-transparent shadow-[0_0_16px_rgba(255,99,99,0.25)]'
                        : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.1] text-zinc-200'
                    }`}
                  >
                    <FileText className="w-3 h-3" />
                    <span>{isToday ? 'Isi Catatan Hari Ini' : 'Isi Catatan Pertemuan'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tab Content: Riwayat & Arsip Catatan */}
      {activeTab === 'arsip' && (
        <div className="space-y-4">
          {kajianList.every((k) => k.notes_history.length === 0) ? (
            <div className="py-16 text-center rounded-2xl bg-[#12141A]/50 border border-dashed border-white/[0.08] backdrop-blur-xl p-8 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-zinc-500 mx-auto flex items-center justify-center">
                <FileText className="w-6 h-6" />
              </div>
              <p className="text-sm font-medium text-zinc-200">Belum ada arsip catatan kajian</p>
              <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                Catatan kajian diisi setiap selesai pertemuan atau wajib pukul 21:00 malam untuk mendokumentasikan nasihat dan instruksi Mudir.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {kajianList.flatMap((kajian) =>
                kajian.notes_history
                  .filter((entry) => {
                    if (!searchQuery.trim()) return true;
                    const q = searchQuery.toLowerCase();
                    return (
                      entry.ringkasan.toLowerCase().includes(q) ||
                      entry.catatan_penting.toLowerCase().includes(q) ||
                      entry.materi_dibahas.toLowerCase().includes(q)
                    );
                  })
                  .map((entry) => (
                    <div
                      key={entry.id}
                      className="p-5 rounded-2xl bg-[#12141A]/65 hover:bg-[#161822]/85 border border-white/[0.08] hover:border-white/[0.15] transition-all backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),0_12px_32px_-8px_rgba(0,0,0,0.5)] space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-bold text-white">
                              {kajian.title}
                            </span>
                            <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                            <span className="text-zinc-400 font-mono text-[11px]">
                              {formatIndonesianDate(entry.date, { withDay: true })}
                            </span>
                            <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                            <span
                              className={`text-[11px] font-medium ${
                                entry.presensi_kehadiran === 'hadir'
                                  ? 'text-emerald-400'
                                  : 'text-amber-400'
                              }`}
                            >
                              Presensi: {entry.presensi_kehadiran}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-400 mt-1">
                            Materi: <strong className="text-zinc-200">{entry.materi_dibahas}</strong> (Oleh: {kajian.mudir_name})
                          </p>
                        </div>

                        <div className="flex items-center gap-3 sm:justify-end">
                          {entry.filled_at && (
                            <div className="text-[11px] font-mono text-zinc-500">
                              Disimpan pada: {new Date(entry.filled_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB
                            </div>
                          )}
                          {onDeleteKajianNote && (
                            <button
                              type="button"
                              onClick={() => onDeleteKajianNote(kajian.id, entry.id)}
                              className="p-1.5 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                              title="Hapus Catatan Kajian"
                              aria-label={`Hapus Catatan Kajian ${kajian.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-white/[0.06]">
                        <div className="text-xs space-y-1">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-purple-300">
                            Ringkasan Tausiyah
                          </span>
                          <p className="text-zinc-300 leading-relaxed">{entry.ringkasan}</p>
                        </div>

                        <div className="text-xs space-y-1">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                            Catatan Penting &amp; Arahan Mudir
                          </span>
                          <p className="text-zinc-300 leading-relaxed">{entry.catatan_penting}</p>
                        </div>
                      </div>

                      {entry.action_items && entry.action_items.length > 0 && (
                        <div className="pt-2 border-t border-white/[0.04]">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 block mb-1">
                            Tindak Lanjut / Action Items:
                          </span>
                          <ul className="list-disc list-inside text-xs text-zinc-300 space-y-1">
                            {entry.action_items.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Modal: Tambah / Edit Jadwal Kajian */}
      {modalKajianOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 backdrop-enter">
            <div className="w-full max-w-lg bg-[#12141A]/95 border border-white/[0.12] rounded-2xl shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.1)] backdrop-blur-2xl overflow-hidden modal-enter">
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-white/[0.02]">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <BookOpenCheck className="w-4 h-4 text-purple-400" />
                  {selectedKajian ? 'Edit Jadwal Kajian' : 'Tambah Jadwal Kajian Mudir'}
                </h3>
                <button
                  onClick={() => setModalKajianOpen(false)}
                  className="p-1 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveKajianSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Nama / Topik Kajian <span className="text-[#FF6363]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Kajian Kitab Tauhid & Fiqh Dakwah"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-white/[0.24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Nama Mudir / Pemateri <span className="text-[#FF6363]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Dr. KH. Abdullah Syakir, M.A."
                    value={formMudir}
                    onChange={(e) => setFormMudir(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                  />
                </div>

                {/* PENGATURAN POLA & WAKTU KAJIAN */}
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-3.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-purple-400" />
                      Pola Jadwal &amp; Waktu Kajian
                    </label>
                    <span className="text-[10px] font-mono text-purple-300">
                      {formPatternType === 'flexible_irregular' ? 'Waktu Gak Mesti' : 'Pola Jadwal'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setFormPatternType('all_weeks')}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        formPatternType === 'all_weeks'
                          ? 'bg-purple-500/15 border-purple-500/40 text-white'
                          : 'bg-white/[0.02] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <div className="font-semibold">Tiap Pekan</div>
                      <div className="text-[10px] text-zinc-400 mt-0.5">Rutin tiap minggu</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFormPatternType('specific_weeks')}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        formPatternType === 'specific_weeks'
                          ? 'bg-purple-500/15 border-purple-500/40 text-white'
                          : 'bg-white/[0.02] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <div className="font-semibold">Pekan Tertentu</div>
                      <div className="text-[10px] text-zinc-400 mt-0.5">Misal: Pekan 1 &amp; 3</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setFormPatternType('flexible_irregular');
                        setFormIsFlexibleTime(true);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        formPatternType === 'flexible_irregular'
                          ? 'bg-amber-500/20 border-amber-500/40 text-amber-200'
                          : 'bg-white/[0.02] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <div className="font-semibold">Waktu Gak Mesti</div>
                      <div className="text-[10px] text-zinc-400 mt-0.5">Fleksibel / Sesi Shalat</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFormPatternType('specific_dates')}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        formPatternType === 'specific_dates'
                          ? 'bg-sky-500/20 border-sky-500/40 text-sky-200'
                          : 'bg-white/[0.02] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <div className="font-semibold">Tanggal Tertentu</div>
                      <div className="text-[10px] text-zinc-400 mt-0.5">Kajian insidentil</div>
                    </button>
                  </div>

                  {/* Sesi Waktu (Ba'da Maghrib, Ba'da Isya, dll.) */}
                  <div className="pt-2 border-t border-white/[0.08] space-y-2">
                    <label className="text-[11px] font-medium text-zinc-300 block">
                      Sesi Waktu Kajian (Contoh: Ba'da Maghrib, Ba'da Isya, Ba'da Subuh)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {["Ba'da Maghrib", "Ba'da Isya", "Ba'da Subuh", "Ba'da Ashar", "Ba'da Dzuhur", "Waktu Bebas"].map((s) => (
                        <button
                          type="button"
                          key={s}
                          onClick={() => setFormTimeSession(s)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                            formTimeSession === s
                              ? 'bg-amber-500/25 border-amber-500/50 text-amber-200 shadow-sm'
                              : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      placeholder="Atau ketik sesi waktu kustom (misal: Ba'da Maghrib, ba'da isya)..."
                      value={formTimeSession}
                      onChange={(e) => setFormTimeSession(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/[0.24]"
                    />
                  </div>

                  {/* Pengaturan Pekan Tertentu */}
                  {formPatternType === 'specific_weeks' && (
                    <div className="pt-2 border-t border-white/[0.08]">
                      <span className="text-[11px] text-zinc-400 block mb-2">
                        Pilih pekan berlangsungnya kajian dalam satu bulan:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {([1, 2, 3, 4, 5] as WeekPattern[]).map((w) => {
                          const isChecked = formWeeks.includes(w);
                          return (
                            <button
                              type="button"
                              key={w}
                              onClick={() => toggleWeekSelection(w)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                                isChecked
                                  ? 'bg-white/[0.14] text-white border-white/[0.24]'
                                  : 'bg-white/[0.04] text-zinc-400 border-white/[0.08] hover:text-zinc-200'
                              }`}
                            >
                              Pekan ke-{w}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Tanggal Khusus atau Toggle Aktif Hari Ini */}
                  {(formPatternType === 'flexible_irregular' || formPatternType === 'specific_dates') && (
                    <div className="pt-2 border-t border-white/[0.08] space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] text-zinc-300">
                          {formPatternType === 'specific_dates' ? 'Pilih Tanggal Pelaksanaan' : 'Tanggal Opsional (Jika Terjadwal di Tanggal Tertentu)'}
                        </label>
                      </div>
                      <input
                        type="date"
                        value={formSpecificDate}
                        onChange={(e) => setFormSpecificDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#181A22] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                      />
                      <label className="flex items-center gap-2 cursor-pointer pt-1 text-xs text-amber-300">
                        <input
                          type="checkbox"
                          checked={formActiveToday}
                          onChange={(e) => setFormActiveToday(e.target.checked)}
                          className="rounded bg-white/[0.06] border-white/[0.15] text-amber-500"
                        />
                        <span>Aktifkan langsung untuk jadwal hari ini ({todayStr})</span>
                      </label>
                    </div>
                  )}
                </div>

                {/* Hari & Waktu */}
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Hari Kajian
                    </label>
                    <select
                      value={formDayOfWeek}
                      onChange={(e) => setFormDayOfWeek(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[#181A22] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                    >
                      {INDONESIAN_DAYS.map((day, idx) => (
                        <option key={idx} value={idx}>
                          {day}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Jam Mulai
                    </label>
                    <input
                      type="time"
                      value={formTimeStart}
                      onChange={(e) => setFormTimeStart(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Jam Selesai
                    </label>
                    <input
                      type="time"
                      value={formTimeEnd}
                      onChange={(e) => setFormTimeEnd(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Lokasi / Ruangan
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Masjid Jami' Lantai 2 / Aula Mudir"
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Materi Kajian <span className="text-[#FF6363]">*</span>
                  </label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Ringkasan materi atau silabus kajian yang dibahas..."
                    value={formMateri}
                    onChange={(e) => setFormMateri(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/[0.24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Kitab Rujukan (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Kitabut Tauhid / Riyadhus Shalihin"
                    value={formKitab}
                    onChange={(e) => setFormKitab(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                  />
                </div>

                {/* CRITICAL SETTING: Wajib Diisi Jam 9 Malam */}
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-1">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formWajibIsiJam21}
                      onChange={(e) => setFormWajibIsiJam21(e.target.checked)}
                      className="w-4 h-4 rounded text-amber-500 bg-white/[0.06] border-white/[0.15]"
                    />
                    <span className="text-xs font-semibold text-zinc-100">
                      Wajib diisi catatan kajian pada jam 9 malam (21:00 WIB)
                    </span>
                  </label>
                  <p className="text-[11px] text-zinc-400 pl-6 leading-snug">
                    Sistem otomatis membuat tugas checklist pengingat pukul 21:00 WIB pada setiap hari kajian berlangsung.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setModalKajianOpen(false)}
                    className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-zinc-300 text-xs font-medium"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold shadow-[0_0_20px_rgba(255,99,99,0.3)]"
                  >
                    {selectedKajian ? 'Simpan Perubahan' : 'Buat Jadwal Kajian'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal: Tulis Catatan Kajian (Wajib Jam 21:00) */}
      {modalNoteOpen && selectedKajian && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 backdrop-enter">
            <div className="w-full max-w-lg bg-[#12141A]/95 border border-white/[0.12] rounded-2xl shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.1)] backdrop-blur-2xl overflow-hidden modal-enter">
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-white/[0.02]">
                <div>
                  <h3 className="text-base font-semibold text-white flex items-center gap-2">
                    <FileText className="w-4 h-4 text-purple-400" />
                    Catatan &amp; Resume Kajian Mudir
                  </h3>
                  <p className="text-xs text-purple-300 mt-0.5">
                    {selectedKajian.title} ({selectedKajian.mudir_name})
                  </p>
                </div>
                <button
                  onClick={() => setModalNoteOpen(false)}
                  className="p-1 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveNoteSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
                {noteError && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between gap-2">
                    <span>{noteError}</span>
                    <button
                      type="button"
                      onClick={() => setNoteError(null)}
                      className="p-1 hover:bg-white/[0.1] rounded-lg shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* VALIDASI TANGGAL KAJIAN: Hanya tanggal yang ada jadwal kajian */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-purple-400" />
                      Tanggal Pertemuan Kajian <span className="text-[#FF6363]">*</span>
                    </label>
                    <span className="text-[10px] text-purple-300 font-medium">
                      Hanya sesuai jadwal kajian
                    </span>
                  </div>

                  {/* Dropdown Pilihan Tanggal Sah Berdasarkan Pola Pekan & Hari */}
                  {selectedKajian && (
                    <select
                      value={noteDate}
                      onChange={(e) => setNoteDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#181A22] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24] mb-2 font-sans"
                    >
                      {getRecentValidKajianDates(selectedKajian, 90, 7).map((vd) => (
                        <option key={vd.dateStr} value={vd.dateStr}>
                          {vd.label}
                        </option>
                      ))}
                      {!getRecentValidKajianDates(selectedKajian, 90, 7).some((vd) => vd.dateStr === noteDate) && (
                        <option value={noteDate}>Tanggal Dipilih: {noteDate}</option>
                      )}
                    </select>
                  )}

                  {/* Date Input Manual & Status Validasi */}
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={noteDate}
                      onChange={(e) => setNoteDate(e.target.value)}
                      className="flex-1 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24] font-mono"
                    />
                    {selectedKajian && (
                      <span
                        className={`text-[10px] px-2.5 py-1 rounded-lg border font-semibold shrink-0 ${
                          isDateValidForKajian(noteDate, selectedKajian)
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                        }`}
                      >
                        {isDateValidForKajian(noteDate, selectedKajian) ? '✓ Jadwal Sah' : '✗ Tidak Ada Kajian'}
                      </span>
                    )}
                  </div>

                  {/* Pesan Peringatan jika tanggal yang dipilih TIDAK ADA jadwal kajian */}
                  {selectedKajian && !isDateValidForKajian(noteDate, selectedKajian) && (
                    <div className="mt-2.5 p-3 rounded-xl bg-rose-950/40 border border-rose-800/60 text-xs text-rose-300 flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                      <div>
                        <span className="font-semibold text-rose-200">
                          Tanggal tidak sesuai jadwal kajian!
                        </span>
                        <p className="text-[11px] text-rose-300/90 mt-0.5 leading-relaxed">
                          Kajian <strong>&ldquo;{selectedKajian.title}&rdquo;</strong> hanya diselenggarakan pada: Setiap hari{' '}
                          <strong>{INDONESIAN_DAYS[selectedKajian.day_of_week]}</strong>
                          {selectedKajian.pattern_type === 'all_weeks'
                            ? ' (Tiap Pekan)'
                            : ` (Pekan ke-${selectedKajian.weeks.join(', ')})`}
                          . Catatan kajian hanya dapat diisi pada tanggal jadwal tersebut.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Presensi Kehadiran
                  </label>
                  <select
                    value={notePresensi}
                    onChange={(e) => setNotePresensi(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-[#181A22] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                  >
                    <option value="hadir">Hadir Langsung</option>
                    <option value="izin">Izin Dinas / Uzur</option>
                    <option value="berhalangan">Berhalangan</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Materi yang Dibahas
                  </label>
                  <input
                    type="text"
                    placeholder="Judul bab atau bahasan pertemuan ini"
                    value={noteMateriDibahas}
                    onChange={(e) => setNoteMateriDibahas(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Ringkasan Materi &amp; Tausiyah <span className="text-[#FF6363]">*</span>
                  </label>
                  <textarea
                    rows={4}
                    required
                    placeholder="Tuliskan poin penting yang disampaikan oleh Mudir..."
                    value={noteRingkasan}
                    onChange={(e) => setNoteRingkasan(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/[0.24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Catatan Penting &amp; Instruksi Khusus
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Instruksi bagi asatidz, santri, atau agenda tindak lanjut..."
                    value={noteCatatanPenting}
                    onChange={(e) => setNoteCatatanPenting(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/[0.24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Action Items (Satu per baris)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Contoh:&#10;Bagikan materi ke kelas XII&#10;Evaluasi hafalan matan"
                    value={noteActionItems}
                    onChange={(e) => setNoteActionItems(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/[0.24] font-mono"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setModalNoteOpen(false)}
                    className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-zinc-300 text-xs font-medium"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={!selectedKajian || !isDateValidForKajian(noteDate, selectedKajian) || !noteRingkasan.trim()}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold shadow-[0_0_20px_rgba(255,99,99,0.3)] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    Simpan Catatan Kajian
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}
      {/* Modal: Jadwalkan Tanggal Kajian (Waktu Gak Mesti / Fleksibel) */}
      {modalScheduleOpen && schedulingKajian && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
            <div className="w-full max-w-lg rounded-2xl bg-[#12141A] border border-white/[0.1] shadow-[0_24px_50px_-12px_rgba(0,0,0,0.8)] p-6 space-y-5 animate-scaleUp">
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white tracking-tight">
                        Jadwalkan Tanggal Kajian
                      </h3>
                      <p className="text-xs text-amber-300 font-medium font-mono">
                        {schedulingKajian.title}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-zinc-400 pt-1">
                    Pemateri: <span className="text-zinc-200">{schedulingKajian.mudir_name}</span> • Lokasi: <span className="text-zinc-200">{schedulingKajian.location}</span>
                  </p>
                </div>
                <button
                  onClick={() => setModalScheduleOpen(false)}
                  className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Notice Banner */}
              <div className="p-3 rounded-xl bg-amber-500/[0.08] border border-amber-500/20 text-xs text-amber-200/90 leading-relaxed space-y-1">
                <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  Aturan Pola Waktu Fleksibel / Tidak Mesti:
                </div>
                <p className="text-[11px] text-zinc-300">
                  Kajian ini <b>hanya akan aktif dan muncul di sistem serta pengingat WA harian pada tanggal-tanggal yang Anda jadwalkan di bawah</b>. Kajian tidak akan muncul sembarangan di hari lain.
                </p>
              </div>

              {/* Form Tambah Tanggal Baru */}
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.08] space-y-3">
                <label className="block text-xs font-semibold text-zinc-200">
                  Pilih Tanggal Pelaksanaan Kajian:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={scheduleNewDate}
                    onChange={(e) => setScheduleNewDate(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#181A22] border border-white/[0.1] text-xs font-mono text-white focus:outline-none focus:border-amber-500/50"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (scheduleNewDate) {
                        handleAddScheduleDate(scheduleNewDate);
                      }
                    }}
                    className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition-all shadow-[0_0_15px_rgba(245,158,11,0.25)] flex items-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Jadwalkan</span>
                  </button>
                </div>

                {/* Quick Presets */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] text-zinc-400 font-mono mr-1">Shortcut:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setScheduleNewDate(todayStr);
                      handleAddScheduleDate(todayStr);
                    }}
                    className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white border border-white/[0.06] text-[10px] font-mono transition-colors"
                  >
                    + Hari Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      d.setDate(d.getDate() + 1);
                      const tomorrowStr = d.toISOString().slice(0, 10);
                      setScheduleNewDate(tomorrowStr);
                      handleAddScheduleDate(tomorrowStr);
                    }}
                    className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white border border-white/[0.06] text-[10px] font-mono transition-colors"
                  >
                    + Besok
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      d.setDate(d.getDate() + 2);
                      const lusaStr = d.toISOString().slice(0, 10);
                      setScheduleNewDate(lusaStr);
                      handleAddScheduleDate(lusaStr);
                    }}
                    className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white border border-white/[0.06] text-[10px] font-mono transition-colors"
                  >
                    + Lusa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      // Find next Sunday (0)
                      const daysUntilSunday = (7 - d.getDay()) % 7 || 7;
                      d.setDate(d.getDate() + daysUntilSunday);
                      const nextSunStr = d.toISOString().slice(0, 10);
                      setScheduleNewDate(nextSunStr);
                      handleAddScheduleDate(nextSunStr);
                    }}
                    className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white border border-white/[0.06] text-[10px] font-mono transition-colors"
                  >
                    + Ahad Depan
                  </button>
                </div>
              </div>

              {/* Daftar Tanggal Terjadwal */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-zinc-300">
                  <span>Daftar Tanggal yang Telah Dijadwalkan ({schedulingKajian.specific_dates?.length || 0}):</span>
                  {schedulingKajian.specific_dates && schedulingKajian.specific_dates.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const updated: KajianMudir = {
                          ...schedulingKajian,
                          specific_dates: [],
                          specific_date: undefined,
                          active_today: false,
                        };
                        setSchedulingKajian(updated);
                        onSaveKajian(updated);
                      }}
                      className="text-[10px] text-rose-400 hover:underline font-mono"
                    >
                      Hapus Semua
                    </button>
                  )}
                </div>

                <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                  {schedulingKajian.specific_dates && schedulingKajian.specific_dates.length > 0 ? (
                    schedulingKajian.specific_dates.map((dateItem) => {
                      const isItemToday = dateItem === todayStr;
                      const isItemPast = dateItem < todayStr;
                      return (
                        <div
                          key={dateItem}
                          className={`p-2.5 rounded-xl border flex items-center justify-between transition-all ${
                            isItemToday
                              ? 'bg-amber-500/15 border-amber-500/30 text-amber-200'
                              : isItemPast
                              ? 'bg-white/[0.01] border-white/[0.04] text-zinc-500 opacity-60'
                              : 'bg-white/[0.03] border-white/[0.08] text-zinc-200'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <div>
                              <span className="font-mono text-xs font-bold">{dateItem}</span>
                              <span className="text-[11px] text-zinc-400 ml-2">
                                {formatIndonesianDate(dateItem)}
                              </span>
                            </div>
                            {isItemToday && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono font-bold">
                                Hari Ini
                              </span>
                            )}
                            {isItemPast && (
                              <span className="px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400 text-[10px] font-mono">
                                Sudah Lewat
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveScheduleDate(dateItem)}
                            className="p-1.5 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                            title="Hapus Tanggal"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] text-center text-xs text-zinc-500 space-y-1">
                      <p>Belum ada tanggal kajian yang dijadwalkan.</p>
                      <p className="text-[11px] text-zinc-600">
                        Kajian tidak akan muncul pada hari apapun sampai Anda menambahkan tanggal di atas.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setModalScheduleOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.12] text-white text-xs font-semibold transition-colors"
                >
                  Selesai &amp; Tutup
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
