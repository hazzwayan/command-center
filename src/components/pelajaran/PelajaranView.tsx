import React, { useState } from 'react';
import {
  GraduationCap,
  Plus,
  Clock,
  MapPin,
  UserCheck,
  Search,
  BookOpen,
  Calendar,
  Layers,
  Edit2,
  Trash2,
  X,
} from 'lucide-react';
import { JadwalPelajaran, PelajaranKategori } from '../../types';
import { INDONESIAN_DAYS, generateId } from '../../lib/utils';
import { ModalPortal } from '../common/ModalPortal';

interface PelajaranViewProps {
  pelajaranList: JadwalPelajaran[];
  onSavePelajaran: (pelajaran: JadwalPelajaran) => void;
  onDeletePelajaran: (id: string) => void;
}

export const PelajaranView: React.FC<PelajaranViewProps> = ({
  pelajaranList,
  onSavePelajaran,
  onDeletePelajaran,
}) => {
  const todayDayOfWeek = new Date().getDay();

  const [selectedDay, setSelectedDay] = useState<number | 'all'>(todayDayOfWeek);
  const [selectedKategori, setSelectedKategori] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPelajaran, setEditingPelajaran] = useState<JadwalPelajaran | null>(null);

  // Form Fields
  const [formMapel, setFormMapel] = useState('');
  const [formAsatidz, setFormAsatidz] = useState('');
  const [formRuang, setFormRuang] = useState('');
  const [formHari, setFormHari] = useState<number>(todayDayOfWeek);
  const [formJamMulai, setFormJamMulai] = useState('07:30');
  const [formJamSelesai, setFormJamSelesai] = useState('09:00');
  const [formKategori, setFormKategori] = useState<PelajaranKategori>('Diniyyah');
  const [formKeterangan, setFormKeterangan] = useState('');

  const openCreateModal = () => {
    setEditingPelajaran(null);
    setFormMapel('');
    setFormAsatidz('');
    setFormRuang('');
    setFormHari(selectedDay === 'all' ? todayDayOfWeek : selectedDay);
    setFormJamMulai('07:30');
    setFormJamSelesai('09:00');
    setFormKategori('Diniyyah');
    setFormKeterangan('');
    setModalOpen(true);
  };

  const openEditModal = (p: JadwalPelajaran) => {
    setEditingPelajaran(p);
    setFormMapel(p.mata_pelajaran);
    setFormAsatidz(p.asatidz);
    setFormRuang(p.ruang_kelas);
    setFormHari(p.hari);
    setFormJamMulai(p.jam_mulai);
    setFormJamSelesai(p.jam_selesai);
    setFormKategori(p.kategori);
    setFormKeterangan(p.keterangan || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formMapel.trim() || !formAsatidz.trim() || !formRuang.trim()) return;

    const newPelajaran: JadwalPelajaran = {
      id: editingPelajaran ? editingPelajaran.id : generateId(),
      mata_pelajaran: formMapel.trim(),
      asatidz: formAsatidz.trim(),
      ruang_kelas: formRuang.trim(),
      hari: Number(formHari),
      jam_mulai: formJamMulai,
      jam_selesai: formJamSelesai,
      kategori: formKategori,
      keterangan: formKeterangan.trim() || undefined,
    };

    onSavePelajaran(newPelajaran);
    setModalOpen(false);
  };

  // Filtered List
  const filteredList = pelajaranList
    .filter((p) => {
      if (selectedDay !== 'all' && p.hari !== selectedDay) return false;
      if (selectedKategori !== 'all' && p.kategori !== selectedKategori) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          p.mata_pelajaran.toLowerCase().includes(q) ||
          p.asatidz.toLowerCase().includes(q) ||
          p.ruang_kelas.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (a.hari !== b.hari) return a.hari - b.hari;
      return a.jam_mulai.localeCompare(b.jam_mulai);
    });

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200">
      {/* Raycast Hero Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#12141A]/70 border border-white/[0.08] backdrop-blur-2xl p-6 sm:p-7 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.6),inset_0_1px_0_0_rgba(255,255,255,0.08)]">
        <div className="absolute top-0 right-0 w-96 h-48 bg-blue-500/[0.05] rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-64 h-32 bg-emerald-500/[0.04] rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-zinc-400">
              <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
              <span>Akademik &amp; Halaqah Al-Qur&apos;an</span>
              <span className="text-zinc-600">&bull;</span>
              <span>{pelajaranList.length} Sesi Terjadwal</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Jadwal Pelajaran &amp; Halaqah Asatidz
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-xl leading-relaxed">
              Agenda jadwal pengajaran, halaqah Tahfidz, ruangan kelas, dan asatidz pengajar setiap harinya secara rapi dan terstruktur.
            </p>
          </div>

          <button
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-2 shadow-[0_0_20px_rgba(255,99,99,0.3),inset_0_1px_0_rgba(255,255,255,0.3)] transition-all active:scale-[0.98] shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Tambah Pelajaran</span>
          </button>
        </div>
      </div>

      {/* Day Filter Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#12141A]/80 border border-white/[0.08] backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] overflow-x-auto no-scrollbar">
        <button
          onClick={() => setSelectedDay(todayDayOfWeek)}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 ${
            selectedDay === todayDayOfWeek
              ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
          }`}
        >
          Hari Ini ({INDONESIAN_DAYS[todayDayOfWeek]})
        </button>
        <button
          onClick={() => setSelectedDay('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 ${
            selectedDay === 'all'
              ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
          }`}
        >
          Semua Hari ({pelajaranList.length})
        </button>
        {INDONESIAN_DAYS.map((dayName, idx) => (
          <button
            key={idx}
            onClick={() => setSelectedDay(idx)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 ${
              selectedDay === idx
                ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            {dayName}
          </button>
        ))}
      </div>

      {/* Category Filter & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {['all', 'Tahfidz', 'Diniyyah', 'Bahasa Arab', 'Umum'].map((kat) => (
            <button
              key={kat}
              onClick={() => setSelectedKategori(kat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all shrink-0 ${
                selectedKategori === kat
                  ? 'bg-white/[0.1] text-white border border-white/[0.14]'
                  : 'bg-[#12141A]/60 text-zinc-400 border border-white/[0.06] hover:text-zinc-200 hover:border-white/[0.12]'
              }`}
            >
              {kat === 'all' ? 'Semua Kategori' : kat}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari mapel, asatidz, kelas..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#12141A]/80 border border-white/[0.08] text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.22] backdrop-blur-xl"
          />
        </div>
      </div>

      {/* Grid of Pelajaran Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredList.length === 0 ? (
          <div className="col-span-full py-16 text-center rounded-2xl bg-[#12141A]/50 border border-dashed border-white/[0.08] backdrop-blur-xl p-8 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-zinc-500 mx-auto flex items-center justify-center">
              <GraduationCap className="w-6 h-6" />
            </div>
            <p className="text-sm font-medium text-zinc-200">Tidak ada jadwal pelajaran</p>
            <p className="text-xs text-zinc-500 max-w-sm mx-auto">
              Tidak ada agenda halaqah atau pelajaran untuk kriteria hari dan kategori yang dipilih.
            </p>
            <button
              onClick={openCreateModal}
              className="px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Pelajaran
            </button>
          </div>
        ) : (
          filteredList.map((pel) => {
            const isToday = pel.hari === todayDayOfWeek;

            return (
              <div
                key={pel.id}
                className={`group p-5 rounded-2xl bg-[#12141A]/65 hover:bg-[#161822]/85 border transition-all duration-200 flex flex-col justify-between backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),0_12px_32px_-8px_rgba(0,0,0,0.5)] ${
                  isToday
                    ? 'border-blue-500/40 ring-1 ring-blue-500/20'
                    : 'border-white/[0.08] hover:border-white/[0.15]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-400">
                      <span className="text-blue-400 font-semibold">{pel.kategori}</span>
                      <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                      <span>{INDONESIAN_DAYS[pel.hari]}</span>
                    </div>

                    <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => openEditModal(pel)}
                        className="p-1 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors"
                        title="Edit Pelajaran"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeletePelajaran(pel.id)}
                        className="p-1 text-zinc-400 hover:text-rose-400 hover:bg-white/[0.08] rounded-lg transition-colors"
                        title="Hapus Pelajaran"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-white leading-snug">
                      {pel.mata_pelajaran}
                    </h3>
                  </div>

                  <div className="space-y-2 text-xs text-zinc-400 pt-1">
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span className="text-zinc-200 font-medium">{pel.asatidz}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      <span>{pel.ruang_kelas}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="font-mono text-emerald-400 font-semibold">
                        {pel.jam_mulai} - {pel.jam_selesai} WIB
                      </span>
                    </div>
                  </div>

                  {pel.keterangan && (
                    <div className="pt-2.5 border-t border-white/[0.06] text-[11px] text-zinc-300">
                      <strong className="text-zinc-400 font-semibold block mb-0.5">Materi / Silabus:</strong>
                      <p className="text-zinc-400 leading-relaxed">{pel.keterangan}</p>
                    </div>
                  )}
                </div>

                {isToday && (
                  <div className="mt-3 pt-2.5 border-t border-white/[0.06] text-[10px] text-blue-400 font-medium flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-ping" />
                    Jadwal Berlangsung Hari Ini
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Modal: Tambah / Edit Pelajaran */}
      {modalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 backdrop-enter">
            <div className="w-full max-w-lg bg-[#12141A]/95 border border-white/[0.12] rounded-2xl shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.1)] backdrop-blur-2xl overflow-hidden modal-enter">
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-white/[0.02]">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-blue-400" />
                  {editingPelajaran ? 'Edit Jadwal Pelajaran' : 'Tambah Jadwal Pelajaran'}
                </h3>
                <button
                  onClick={() => setModalOpen(false)}
                  className="p-1 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Mata Pelajaran / Halaqah <span className="text-[#FF6363]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Nahwu Wadhikh / Halaqah Tahfidz Subuh"
                    value={formMapel}
                    onChange={(e) => setFormMapel(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-white/[0.24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Guru / Asatidz Pengajar <span className="text-[#FF6363]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Ustadz Ahmad Fuad, Lc."
                    value={formAsatidz}
                    onChange={(e) => setFormAsatidz(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/[0.24]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Ruang Kelas / Tempat <span className="text-[#FF6363]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Kelas XII A / Aula Utama"
                      value={formRuang}
                      onChange={(e) => setFormRuang(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/[0.24]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Kategori Pelajaran
                    </label>
                    <select
                      value={formKategori}
                      onChange={(e) => setFormKategori(e.target.value as PelajaranKategori)}
                      className="w-full px-3 py-2 rounded-xl bg-[#181A22] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                    >
                      <option value="Tahfidz">Tahfidz</option>
                      <option value="Diniyyah">Diniyyah</option>
                      <option value="Bahasa Arab">Bahasa Arab</option>
                      <option value="Umum">Umum</option>
                      <option value="Lainnya">Lainnya</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Hari Pelajaran
                    </label>
                    <select
                      value={formHari}
                      onChange={(e) => setFormHari(Number(e.target.value))}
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
                      value={formJamMulai}
                      onChange={(e) => setFormJamMulai(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Jam Selesai
                    </label>
                    <input
                      type="time"
                      value={formJamSelesai}
                      onChange={(e) => setFormJamSelesai(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Keterangan / Silabus Tambahan
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Target hafalan juz, bab yang dibahas, atau catatan presensi..."
                    value={formKeterangan}
                    onChange={(e) => setFormKeterangan(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/[0.24]"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-zinc-300 text-xs font-medium"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold shadow-[0_0_20px_rgba(255,99,99,0.3)]"
                  >
                    {editingPelajaran ? 'Simpan Perubahan' : 'Buat Pelajaran'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
