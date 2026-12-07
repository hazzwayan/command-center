import React, { useState } from 'react';
import {
  Target,
  Plus,
  Repeat,
  Calendar,
  CheckCircle2,
  Circle,
  TrendingUp,
  Award,
  Sparkles,
  Edit2,
  Trash2,
  X,
  RotateCcw,
} from 'lucide-react';
import { Goal, GoalCategory } from '../../types';
import { generateId, formatIndonesianDate } from '../../lib/utils';
import { ModalPortal } from '../common/ModalPortal';

interface GoalsViewProps {
  goals: Goal[];
  onSaveGoal: (goal: Goal) => void;
  onDeleteGoal: (id: string) => void;
  onUpdateGoalProgress: (goalId: string, increment: number) => void;
  onResetGoalProgress: (goalId: string) => void;
}

export const GoalsView: React.FC<GoalsViewProps> = ({
  goals,
  onSaveGoal,
  onDeleteGoal,
  onUpdateGoalProgress,
  onResetGoalProgress,
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'routine' | 'long_term' | 'completed'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

  // Form Fields
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formCategory, setFormCategory] = useState<GoalCategory>('ibadah');
  const [formIsDailyRoutine, setFormIsDailyRoutine] = useState(true);
  const [formCurrentVal, setFormCurrentVal] = useState<number>(0);
  const [formTargetVal, setFormTargetVal] = useState<number>(1);
  const [formUnit, setFormUnit] = useState('Juz');
  const [formDeadline, setFormDeadline] = useState('');

  const openCreateModal = () => {
    setEditingGoal(null);
    setFormTitle('');
    setFormDesc('');
    setFormCategory('ibadah');
    setFormIsDailyRoutine(true);
    setFormCurrentVal(0);
    setFormTargetVal(1);
    setFormUnit('Juz');
    setFormDeadline('');
    setModalOpen(true);
  };

  const openEditModal = (g: Goal) => {
    setEditingGoal(g);
    setFormTitle(g.title);
    setFormDesc(g.description || '');
    setFormCategory(g.category);
    setFormIsDailyRoutine(g.is_daily_routine);
    setFormCurrentVal(g.current_value);
    setFormTargetVal(g.target_value);
    setFormUnit(g.unit || '');
    setFormDeadline(g.deadline || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    const newGoal: Goal = {
      id: editingGoal ? editingGoal.id : generateId(),
      title: formTitle.trim(),
      description: formDesc.trim() || undefined,
      category: formCategory,
      is_daily_routine: formIsDailyRoutine,
      target_type: 'numeric',
      current_value: Number(formCurrentVal),
      target_value: Number(formTargetVal) || 1,
      unit: formUnit.trim() || undefined,
      deadline: formDeadline || undefined,
      completed: Number(formCurrentVal) >= Number(formTargetVal),
      created_at: editingGoal ? editingGoal.created_at : new Date().toISOString(),
    };

    onSaveGoal(newGoal);
    setModalOpen(false);
  };

  const handleIncrement = (goalId: string, amount: number, _current: number, _target: number) => {
    onUpdateGoalProgress(goalId, amount);
  };

  // Filtered Goals
  const filteredGoals = goals.filter((g) => {
    if (activeTab === 'routine' && !g.is_daily_routine) return false;
    if (activeTab === 'long_term' && g.is_daily_routine) return false;
    if (activeTab === 'completed' && !g.completed) return false;
    if (categoryFilter !== 'all' && g.category !== categoryFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200">
      {/* Raycast Hero Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#12141A]/70 border border-white/[0.08] backdrop-blur-2xl p-6 sm:p-7 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.08)]">
        {/* Ambient Raycast Glows */}
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-rose-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-amber-500/10 blur-3xl" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] text-rose-400 text-[11px] font-medium tracking-wide">
              <Target className="w-3.5 h-3.5" />
              <span>PENGUKURAN CAPAIAN & DISIPLIN DIRI</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Goals & Target Terukur
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-xl leading-relaxed">
              Pantau capaian jangka pendek dan jangka panjang secara kuantitatif. Dilengkapi pengaturan target rutin harian dan evaluasi berkelanjutan.
            </p>
          </div>

          <button
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 text-white text-xs font-semibold flex items-center gap-2 shadow-[0_8px_20px_-4px_rgba(244,63,94,0.45),inset_0_1px_0_0_rgba(255,255,255,0.25)] transition-all hover:scale-[1.01] active:scale-[0.98] shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Tambah Target</span>
          </button>
        </div>
      </div>

      {/* Tabs & Category Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-[#12141A]/75 border border-white/[0.08] backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 ${
              activeTab === 'all'
                ? 'bg-gradient-to-b from-rose-500 to-rose-600 text-white shadow-[0_2px_10px_rgba(244,63,94,0.35)]'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
            }`}
          >
            Semua Target ({goals.length})
          </button>
          <button
            onClick={() => setActiveTab('routine')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 flex items-center gap-1.5 ${
              activeTab === 'routine'
                ? 'bg-gradient-to-b from-rose-500 to-rose-600 text-white shadow-[0_2px_10px_rgba(244,63,94,0.35)]'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
            }`}
          >
            <Repeat className="w-3 h-3" />
            Target Rutin Harian
          </button>
          <button
            onClick={() => setActiveTab('long_term')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 flex items-center gap-1.5 ${
              activeTab === 'long_term'
                ? 'bg-gradient-to-b from-rose-500 to-rose-600 text-white shadow-[0_2px_10px_rgba(244,63,94,0.35)]'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
            }`}
          >
            <TrendingUp className="w-3 h-3" />
            Jangka Panjang
          </button>
          <button
            onClick={() => setActiveTab('completed')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 ${
              activeTab === 'completed'
                ? 'bg-gradient-to-b from-rose-500 to-rose-600 text-white shadow-[0_2px_10px_rgba(244,63,94,0.35)]'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
            }`}
          >
            Tercapai
          </button>
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl bg-[#12141A]/80 border border-white/[0.08] text-xs text-zinc-200 focus:outline-none focus:border-rose-500/60"
        >
          <option value="all">Semua Kategori</option>
          <option value="ibadah">Ibadah</option>
          <option value="akademik">Akademik</option>
          <option value="dakwah">Dakwah</option>
          <option value="personal">Personal</option>
        </select>
      </div>

      {/* Goals Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredGoals.length === 0 ? (
          <div className="col-span-full py-16 text-center rounded-2xl bg-[#12141A]/40 border border-dashed border-white/[0.08] backdrop-blur-xl p-8 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-zinc-500 mx-auto flex items-center justify-center">
              <Target className="w-6 h-6" />
            </div>
            <p className="text-sm font-medium text-zinc-300">Belum ada target yang cocok</p>
            <p className="text-xs text-zinc-500 max-w-sm mx-auto">
              Tetapkan target kuantitatif baru untuk memotivasi produktivitas dan ibadah harian.
            </p>
            <button
              onClick={openCreateModal}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 text-white text-xs font-medium inline-flex items-center gap-1.5 shadow-[0_4px_12px_rgba(244,63,94,0.3)] transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Target Baru
            </button>
          </div>
        ) : (
          filteredGoals.map((goal) => {
            const percent = Math.min(100, Math.round((goal.current_value / goal.target_value) * 100));
            const isFinished = goal.current_value >= goal.target_value;

            return (
              <div
                key={goal.id}
                className={`p-5 rounded-2xl bg-[#12141A]/65 backdrop-blur-xl border transition-all flex flex-col justify-between shadow-[0_16px_36px_-12px_rgba(0,0,0,0.6),inset_0_1px_0_0_rgba(255,255,255,0.06)] ${
                  isFinished
                    ? 'border-emerald-500/40 ring-1 ring-emerald-500/25'
                    : 'border-white/[0.08] hover:border-white/[0.14]'
                }`}
              >
                <div className="space-y-3">
                  {/* Top tags & actions */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 border border-rose-500/25 uppercase">
                        {goal.category}
                      </span>
                      {goal.is_daily_routine ? (
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 border border-sky-500/25 flex items-center gap-1 font-medium">
                          <Repeat className="w-2.5 h-2.5" />
                          Target Harian
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-300 border border-purple-500/25 font-medium">
                          Jangka Panjang
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditModal(goal)}
                        className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors"
                        title="Edit Target"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteGoal(goal.id)}
                        className="p-1.5 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                        title="Hapus Target"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-zinc-100 leading-snug tracking-tight">
                      {goal.title}
                    </h3>
                    {goal.description && (
                      <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                        {goal.description}
                      </p>
                    )}
                  </div>

                  {/* Numbers & Progress */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-baseline justify-between">
                      <div className="text-lg font-mono font-bold text-white flex items-baseline gap-1">
                        <span>{goal.current_value}</span>
                        <span className="text-xs text-zinc-500 font-normal">/ {goal.target_value}</span>
                        {goal.unit && <span className="text-xs text-rose-400 font-medium">{goal.unit}</span>}
                      </div>
                      <span className={`text-xs font-mono font-bold ${isFinished ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {percent}%
                      </span>
                    </div>

                    <div className="w-full bg-white/[0.06] rounded-full h-2 overflow-hidden p-0.5 border border-white/[0.05]">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isFinished
                            ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]'
                            : 'bg-gradient-to-r from-rose-500 to-amber-500 shadow-[0_0_10px_rgba(244,63,94,0.4)]'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Bottom Controls (+1, +5, Reset) */}
                <div className="pt-4 border-t border-white/[0.07] mt-4 space-y-2">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleIncrement(goal.id, 1, goal.current_value, goal.target_value)}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-semibold transition-all"
                      >
                        +1 {goal.unit || ''}
                      </button>
                      <button
                        onClick={() => handleIncrement(goal.id, 5, goal.current_value, goal.target_value)}
                        className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 text-xs font-medium transition-all"
                      >
                        +5
                      </button>
                    </div>

                    <button
                      onClick={() => onResetGoalProgress(goal.id)}
                      className="p-1.5 text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] rounded-lg transition-colors"
                      title="Reset progress ke 0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {goal.deadline && (
                    <div className="text-[10px] text-zinc-500 flex items-center gap-1 pt-1 font-mono">
                      <Calendar className="w-3 h-3" />
                      Target Selesai: {formatIndonesianDate(goal.deadline, { withDay: false })}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal: Tambah / Edit Target */}
      {modalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 backdrop-enter">
            <div className="w-full max-w-lg bg-[#12141A]/95 border border-white/[0.12] rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.1)] overflow-hidden modal-enter">
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-white/[0.02]">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <Target className="w-4 h-4 text-rose-400" />
                  {editingGoal ? 'Edit Target' : 'Tambah Target Baru'}
                </h3>
                <button
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Nama Target / Goal <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Muroja'ah Hafalan Al-Qur'an (1 Juz)"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Deskripsi / Keterangan
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Catatan pelaksanaan atau motivasi..."
                    value={formDesc}
                    onChange={(e) => setFormDesc(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Kategori
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value as GoalCategory)}
                      className="w-full px-3 py-2 rounded-xl bg-[#181A22] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-rose-500"
                    >
                      <option value="ibadah">Ibadah</option>
                      <option value="akademik">Akademik</option>
                      <option value="dakwah">Dakwah</option>
                      <option value="personal">Personal</option>
                      <option value="karir">Karir / Kelembagaan</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Satuan Target (Unit)
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Juz, Halaman, Menit, Kali"
                      value={formUnit}
                      onChange={(e) => setFormUnit(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Capaian Saat Ini
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formCurrentVal}
                      onChange={(e) => setFormCurrentVal(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-rose-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Nilai Target
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={formTargetVal}
                      onChange={(e) => setFormTargetVal(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>

                {/* CRITICAL SETTING: Pengaturan Target Rutin Harian atau Tidak */}
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 space-y-1">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formIsDailyRoutine}
                      onChange={(e) => setFormIsDailyRoutine(e.target.checked)}
                      className="w-4 h-4 rounded text-rose-600 bg-black/40 border-white/[0.15] focus:ring-rose-500"
                    />
                    <span className="text-xs font-semibold text-rose-200">
                      Jadikan Target Rutin Harian
                    </span>
                  </label>
                  <p className="text-[11px] text-rose-300/80 pl-6 leading-snug">
                    Target ini akan dievaluasi dan direset setiap hari (misal tilawah harian 1 juz, sholat berjama'ah 5 waktu).
                    Jika tidak dicentang, ini dianggap sebagai target terukur jangka panjang.
                  </p>
                </div>

                {!formIsDailyRoutine && (
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Tenggat Waktu / Deadline (Opsional)
                    </label>
                    <input
                      type="date"
                      value={formDeadline}
                      onChange={(e) => setFormDeadline(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-rose-500"
                    />
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-zinc-300 text-xs font-medium transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 text-white text-xs font-semibold shadow-[0_8px_20px_-4px_rgba(244,63,94,0.45)] transition-all"
                  >
                    {editingGoal ? 'Simpan Target' : 'Buat Target'}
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
