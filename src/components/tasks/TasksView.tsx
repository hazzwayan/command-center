import React, { useState } from 'react';
import {
  CheckSquare,
  Plus,
  Clock,
  Calendar,
  Sparkles,
  Repeat,
  FolderKanban,
  BookOpenCheck,
  CheckCircle2,
  Circle,
  Trash2,
  Edit2,
  Filter,
  Search,
  AlertTriangle,
  X,
  XCircle,
  FileEdit,
  Check,
} from 'lucide-react';
import { Task, Priority, TaskCategory, Project, KajianMudir } from '../../types';
import {
  getTodayDateString,
  generateId,
  isTaskOverdue,
  getTaskOverdueDays,
  isTaskActiveForToday,
  isTaskFailed,
} from '../../lib/utils';
import { getTaskSettingsConfig, saveTaskSettingsConfig } from '../../lib/storage';
import { ModalPortal } from '../common/ModalPortal';

interface TasksViewProps {
  tasks: Task[];
  projects: Project[];
  kajianList: KajianMudir[];
  onSaveTask: (task: Task) => void;
  onDeleteTask: (taskId: string) => void;
  onToggleTask: (taskId: string) => void;
  onCompleteKajianSusulan?: (taskId: string, ringkasanText?: string, presensi?: 'hadir' | 'izin' | 'berhalangan') => void;
  onRun04AmSimulation?: () => void;
}

export const TasksView: React.FC<TasksViewProps> = ({
  tasks,
  projects,
  kajianList,
  onSaveTask,
  onDeleteTask,
  onToggleTask,
  onCompleteKajianSusulan,
  onRun04AmSimulation: _onRun04AmSimulation,
}) => {
  const todayStr = getTodayDateString();

  // Task Evaluation Settings state
  const [taskSettings, setTaskSettings] = useState(() => getTaskSettingsConfig());
  const handleToggleTaskSettings = () => {
    const next = { treatUncompletedAsFailed: !taskSettings.treatUncompletedAsFailed };
    saveTaskSettingsConfig(next);
    setTaskSettings(next);
  };

  // Filters & State
  const [activeTab, setActiveTab] = useState<'all' | 'today' | 'overdue' | 'failed' | 'routine' | 'kajian_auto' | 'completed'>('today');
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Susulan Modal State (Khusus Kajian Terlewat)
  const [susulanModalOpen, setSusulanModalOpen] = useState(false);
  const [susulanTask, setSusulanTask] = useState<Task | null>(null);
  const [susulanRingkasan, setSusulanRingkasan] = useState('');
  const [susulanPresensi, setSusulanPresensi] = useState<'hadir' | 'izin' | 'berhalangan'>('hadir');

  const handleOpenSusulan = (task: Task) => {
    setSusulanTask(task);
    setSusulanRingkasan('');
    setSusulanPresensi('hadir');
    setSusulanModalOpen(true);
  };

  const handleSaveSusulan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!susulanTask) return;
    if (onCompleteKajianSusulan) {
      onCompleteKajianSusulan(susulanTask.id, susulanRingkasan.trim() || undefined, susulanPresensi);
    } else {
      onSaveTask({
        ...susulanTask,
        completed: true,
        completed_at: new Date().toISOString(),
        is_susulan: true,
        is_failed: false,
        auto_closed_failed: false,
      });
    }
    setSusulanModalOpen(false);
  };

  // Form fields
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formDueDate, setFormDueDate] = useState(todayStr);
  const [formDueTime, setFormDueTime] = useState('09:00');
  const [formPriority, setFormPriority] = useState<Priority>('medium');
  const [formIsRoutine, setFormIsRoutine] = useState(false);
  const [formIsFailed, setFormIsFailed] = useState(false);
  const [formCategory, setFormCategory] = useState<TaskCategory>('umum');
  const [formProjectId, setFormProjectId] = useState<string>('');
  const [formKajianId, setFormKajianId] = useState<string>('');

  const openCreateModal = () => {
    setEditingTask(null);
    setFormTitle('');
    setFormDesc('');
    setFormDueDate(todayStr);
    setFormDueTime('09:00');
    setFormPriority('medium');
    setFormIsRoutine(false);
    setFormIsFailed(false);
    setFormCategory('umum');
    setFormProjectId('');
    setFormKajianId('');
    setModalOpen(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setFormTitle(task.title);
    setFormDesc(task.description || '');
    setFormDueDate(task.due_date || todayStr);
    setFormDueTime(task.due_time || '');
    setFormPriority(task.priority);
    setFormIsRoutine(task.is_daily_routine);
    setFormIsFailed(Boolean(task.is_failed));
    setFormCategory(task.category);
    setFormProjectId(task.project_id || '');
    setFormKajianId(task.kajian_id || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    const newTask: Task = {
      id: editingTask ? editingTask.id : generateId(),
      title: formTitle.trim(),
      description: formDesc.trim() || undefined,
      completed: editingTask ? editingTask.completed : false,
      completed_at: editingTask ? editingTask.completed_at : undefined,
      is_failed: formIsFailed,
      manually_cleared_fail: !formIsFailed,
      auto_closed_failed: formIsFailed ? editingTask?.auto_closed_failed : false,
      due_date: formDueDate || undefined,
      due_time: formDueTime || undefined,
      priority: formPriority,
      is_daily_routine: formIsRoutine,
      is_kajian_mudir_auto: editingTask ? editingTask.is_kajian_mudir_auto : Boolean(formKajianId),
      kajian_id: formKajianId || undefined,
      project_id: formProjectId || undefined,
      category: formCategory,
      created_at: editingTask ? editingTask.created_at : new Date().toISOString(),
    };

    onSaveTask(newTask);
    setModalOpen(false);
  };

  const handleCheck = (task: Task) => {
    onToggleTask(task.id);
  };

  const todayActiveTasksCount = tasks.filter((t) => isTaskActiveForToday(t, todayStr)).length;
  const overdueTasksCount = tasks.filter((t) => isTaskOverdue(t, todayStr)).length;
  const failedTasksCount = tasks.filter((t) =>
    isTaskFailed(t, todayStr, taskSettings.treatUncompletedAsFailed)
  ).length;

  // Filtered Tasks
  const filteredTasks = tasks
    .filter((t) => {
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = t.title.toLowerCase().includes(q);
        const matchDesc = t.description?.toLowerCase().includes(q);
        if (!matchTitle && !matchDesc) return false;
      }

      // Tabs
      if (activeTab === 'today') {
        // Menampilkan task hari ini SERTA task yang sudah melewati deadline tapi belum dikerjakan
        if (!isTaskActiveForToday(t, todayStr)) return false;
      } else if (activeTab === 'overdue') {
        if (!isTaskOverdue(t, todayStr)) return false;
      } else if (activeTab === 'failed') {
        if (!isTaskFailed(t, todayStr, taskSettings.treatUncompletedAsFailed)) return false;
      } else if (activeTab === 'routine') {
        if (!t.is_daily_routine) return false;
      } else if (activeTab === 'kajian_auto') {
        if (!t.is_kajian_mudir_auto) return false;
      } else if (activeTab === 'completed') {
        if (!t.completed) return false;
      }

      // Priority filter
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) {
        return false;
      }

      // Project filter
      if (projectFilter !== 'all' && t.project_id !== projectFilter) {
        return false;
      }

      return true;
    })
    .sort((a, b) => {
      // 1. Yang belum selesai di atas yang sudah selesai
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      // 2. Task yang sudah melewati deadline (overdue) diprioritaskan paling atas
      const aOverdue = isTaskOverdue(a, todayStr);
      const bOverdue = isTaskOverdue(b, todayStr);
      if (aOverdue !== bOverdue) return aOverdue ? -1 : 1;
      // 3. Jika sama-sama overdue, urutkan dari deadline yang paling lama terlewat
      if (aOverdue && bOverdue && a.due_date && b.due_date && a.due_date !== b.due_date) {
        return a.due_date.localeCompare(b.due_date);
      }
      // 4. Urutkan berdasarkan prioritas
      const prioOrder: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
      if (prioOrder[a.priority] !== prioOrder[b.priority]) {
        return prioOrder[a.priority] - prioOrder[b.priority];
      }
      return 0;
    });

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200">
      {/* Raycast Hero Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#12141A]/70 border border-white/[0.08] backdrop-blur-2xl p-6 sm:p-7 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.6),inset_0_1px_0_0_rgba(255,255,255,0.08)]">
        <div className="absolute top-0 right-0 w-96 h-48 bg-emerald-500/[0.05] rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-64 h-32 bg-[#FF6363]/[0.04] rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Manajemen Aktivitas &amp; Deadline</span>
              <span className="text-zinc-600">&bull;</span>
              <span>{tasks.filter((t) => t.completed).length}/{tasks.length} Selesai</span>
              {failedTasksCount > 0 && (
                <>
                  <span className="text-zinc-600">&bull;</span>
                  <span className="text-rose-400 font-semibold flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 text-rose-400" />
                    {failedTasksCount} Task False / Gagal
                  </span>
                </>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Task &amp; Todos Terpadu
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-xl leading-relaxed">
              Atur ceklis harian, tugas rutin berulang, serta evaluasi task yang tidak dikerjakan (otomatis dihitung sebagai False/Gagal dan mempengaruhi performa harian/bulanan).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Setting Toggle: Task Dianggap Tidak False/Gagal */}
            <button
              type="button"
              onClick={handleToggleTaskSettings}
              className={`px-3 py-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all ${
                taskSettings.treatUncompletedAsFailed
                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-300 hover:bg-rose-500/25 shadow-sm'
                  : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.08]'
              }`}
              title="Klik untuk mengubah aturan: Apakah task tidak dikerjakan dianggap gagal/false atau tidak"
            >
              <AlertTriangle className={`w-3.5 h-3.5 ${taskSettings.treatUncompletedAsFailed ? 'text-rose-400' : 'text-zinc-500'}`} />
              <span>
                Task False: {taskSettings.treatUncompletedAsFailed ? 'Dianggap Gagal (Aktif)' : 'Bukan Gagal (Nonaktif)'}
              </span>
            </button>

            <button
              onClick={openCreateModal}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-2 shadow-[0_0_20px_rgba(255,99,99,0.3),inset_0_1px_0_rgba(255,255,255,0.3)] transition-all active:scale-[0.98]"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Tambah Task</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Segmented Control Bar */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#12141A]/80 border border-white/[0.08] backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('today')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 flex items-center gap-1.5 ${
              activeTab === 'today'
                ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            <span>Hari Ini ({todayActiveTasksCount})</span>
            {overdueTasksCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-md bg-[#FF6363]/20 text-[#FF6363] font-mono text-[10px] font-bold">
                {overdueTasksCount} Terlewat
              </span>
            )}
          </button>
          {overdueTasksCount > 0 && (
            <button
              onClick={() => setActiveTab('overdue')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 flex items-center gap-1.5 ${
                activeTab === 'overdue'
                  ? 'bg-[#FF6363]/20 text-[#FF6363] border border-[#FF6363]/30 shadow-sm'
                  : 'text-[#FF6363]/80 hover:text-[#FF6363] border border-transparent'
              }`}
            >
              <AlertTriangle className="w-3 h-3 text-[#FF6363]" />
              <span>Belum Selesai / Lewat Deadline ({overdueTasksCount})</span>
            </button>
          )}
          {failedTasksCount > 0 && (
            <button
              onClick={() => setActiveTab('failed')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 flex items-center gap-1.5 ${
                activeTab === 'failed'
                  ? 'bg-rose-500/20 text-rose-200 border border-rose-500/30 shadow-sm'
                  : 'text-rose-400/80 hover:text-rose-300 border border-transparent'
              }`}
            >
              <AlertTriangle className="w-3 h-3 text-rose-400" />
              <span>Task False / Gagal ({failedTasksCount})</span>
            </button>
          )}
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 ${
              activeTab === 'all'
                ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            Semua Task ({tasks.length})
          </button>
          <button
            onClick={() => setActiveTab('routine')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 flex items-center gap-1.5 ${
              activeTab === 'routine'
                ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            <Repeat className="w-3 h-3 text-blue-400" />
            Rutin Harian ({tasks.filter((t) => t.is_daily_routine).length})
          </button>
          <button
            onClick={() => setActiveTab('kajian_auto')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 flex items-center gap-1.5 ${
              activeTab === 'kajian_auto'
                ? 'bg-purple-500/20 text-purple-200 border border-purple-500/30 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            <Sparkles className="w-3 h-3 text-purple-400" />
            Otomatis Kajian (04:00)
          </button>
          <button
            onClick={() => setActiveTab('completed')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 ${
              activeTab === 'completed'
                ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            Selesai
          </button>
        </div>

        {/* Search Bar & Dropdowns */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-60">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari task..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#12141A]/80 border border-white/[0.08] text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.22] backdrop-blur-xl"
            />
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#12141A]/80 border border-white/[0.08] text-xs text-zinc-300 focus:outline-none focus:border-white/[0.22] backdrop-blur-xl"
          >
            <option value="all">Semua Prioritas</option>
            <option value="urgent">Mendesak</option>
            <option value="high">Tinggi</option>
            <option value="medium">Sedang</option>
            <option value="low">Rendah</option>
          </select>
        </div>
      </div>

      {/* Task List */}
      <div className="space-y-2.5">
        {filteredTasks.length === 0 ? (
          <div className="py-16 text-center rounded-2xl bg-[#12141A]/50 border border-dashed border-white/[0.08] backdrop-blur-xl p-8 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-zinc-500 mx-auto flex items-center justify-center">
              <CheckSquare className="w-6 h-6" />
            </div>
            <p className="text-sm font-medium text-zinc-200">Tidak ada task yang cocok</p>
            <p className="text-xs text-zinc-500 max-w-sm mx-auto">
              Tidak ditemukan tugas dengan filter yang dipilih. Buat task baru atau ubah kriteria pencarian Anda.
            </p>
            <button
              onClick={openCreateModal}
              className="px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Task Baru
            </button>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const linkedProject = projects.find((p) => p.id === task.project_id);
            const linkedKajian = kajianList.find((k) => k.id === task.kajian_id);
            const overdue = isTaskOverdue(task, todayStr);
            const overdueDays = overdue ? getTaskOverdueDays(task.due_date, todayStr) : 0;
            const isKajianAuto = Boolean(task.is_kajian_mudir_auto);
            const isKajianPastUncompleted = isKajianAuto && Boolean(task.due_date && task.due_date < todayStr && !task.completed);
            const isFailed = isTaskFailed(task, todayStr, taskSettings.treatUncompletedAsFailed);

            return (
              <div
                key={task.id}
                className={`group p-4 rounded-2xl border transition-all duration-200 flex items-start gap-3.5 backdrop-blur-xl ${
                  task.completed
                    ? task.is_susulan
                      ? 'bg-[#18151F]/70 hover:bg-[#1E1928]/85 border-amber-500/30 shadow-[inset_0_1px_0_0_rgba(245,158,11,0.08)]'
                      : 'bg-[#12141A]/40 border-white/[0.04] opacity-65'
                    : isKajianPastUncompleted
                    ? 'bg-[#1C1215]/85 hover:bg-[#241418]/95 border-rose-500/35 hover:border-rose-500/55 shadow-[inset_0_1px_0_0_rgba(244,63,94,0.12),0_8px_24px_rgba(0,0,0,0.4)]'
                    : overdue
                    ? 'bg-[#16131A]/85 hover:bg-[#1C1620]/95 border-[#FF6363]/35 hover:border-[#FF6363]/55 shadow-[inset_0_1px_0_0_rgba(255,99,99,0.12),0_8px_24px_rgba(0,0,0,0.4)]'
                    : 'bg-[#12141A]/65 hover:bg-[#161822]/85 border-white/[0.08] hover:border-white/[0.15] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),0_8px_24px_rgba(0,0,0,0.35)]'
                }`}
              >
                {/* Checkbox Icon */}
                {isKajianPastUncompleted ? (
                  <button
                    type="button"
                    onClick={() => handleOpenSusulan(task)}
                    className="mt-0.5 text-rose-400 hover:text-amber-300 transition-colors shrink-0"
                    title="Kajian Terlewat / False - Klik untuk Kerjakan Susulan"
                    aria-label="Kerjakan Susulan Kajian Terlewat"
                  >
                    <XCircle className="w-5 h-5 text-rose-400 hover:scale-110 transition-transform" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleCheck(task)}
                    className="mt-0.5 text-zinc-500 hover:text-emerald-400 transition-colors shrink-0"
                    title={
                      task.completed
                        ? task.is_susulan
                          ? 'Selesai Susulan - Klik untuk ubah'
                          : 'Selesai - Klik untuk tandai belum selesai'
                        : 'Klik untuk selesaikan task'
                    }
                  >
                    {task.completed ? (
                      task.is_susulan ? (
                        <CheckCircle2 className="w-5 h-5 text-amber-400" />
                      ) : (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      )
                    ) : (
                      <Circle className={`w-5 h-5 ${overdue ? 'text-[#FF6363]/80 hover:text-emerald-400' : 'hover:text-emerald-400'}`} />
                    )}
                  </button>
                )}

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <h3
                        className={`text-sm font-semibold leading-snug ${
                          task.completed
                            ? 'line-through text-zinc-400'
                            : isKajianPastUncompleted
                            ? 'text-zinc-200'
                            : 'text-zinc-100'
                        }`}
                      >
                        {task.title}
                      </h3>

                      {/* Status Badges */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {/* 1. Khusus Kajian Otomatis Terlewat / False */}
                        {isKajianPastUncompleted && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-bold border bg-rose-500/20 border-rose-500/40 text-rose-300">
                            <XCircle className="w-3 h-3 text-rose-400" />
                            Terlewat / False
                          </span>
                        )}

                        {/* 2. Selesai Susulan */}
                        {task.completed && task.is_susulan && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-bold border bg-amber-500/15 border-amber-500/35 text-amber-300">
                            <CheckCircle2 className="w-3 h-3 text-amber-400" />
                            Selesai Susulan
                          </span>
                        )}

                        {/* 3. Task Biasa Terlewat / Carry-over Aktif */}
                        {overdue && !task.completed && !isKajianAuto && (
                          <div className="inline-flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#FF6363]">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>
                              Terlewat ({overdueDays} hari lalu &middot; {task.due_date})
                            </span>
                            <span className="text-zinc-500">&middot;</span>
                            <span className="text-amber-300/90 text-[10px]">
                              Carry-over Aktif
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1.5 opacity-100 sm:opacity-90 sm:group-hover:opacity-100 transition-opacity shrink-0">
                      {/* Tombol Kerjakan Susulan untuk Kajian Terlewat */}
                      {isKajianPastUncompleted && (
                        <button
                          type="button"
                          onClick={() => handleOpenSusulan(task)}
                          className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center gap-1 transition-all active:scale-95 shadow-sm"
                          title="Klik untuk mengisi resume & menandai Selesai Susulan"
                        >
                          <FileEdit className="w-3.5 h-3.5 text-amber-400" />
                          <span>Kerjakan / Isi Susulan</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditModal(task);
                        }}
                        className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors"
                        title={`Edit Task: ${task.title}`}
                        aria-label={`Edit Task ${task.title}`}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteTask(task.id);
                        }}
                        className="p-1.5 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                        title={`Hapus Task: ${task.title}`}
                        aria-label={`Hapus Task ${task.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {task.description && (
                    <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                      {task.description}
                    </p>
                  )}

                  {/* Clean Metadata Row */}
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-2.5 text-[11px] text-zinc-400">
                    {task.due_date && (
                      <span className="flex items-center gap-1 font-mono text-zinc-400">
                        <Calendar className="w-3 h-3 text-zinc-500" />
                        {task.due_date}
                      </span>
                    )}

                    {task.due_time && (
                      <>
                        <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                        <span className="text-emerald-400 flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3 text-emerald-500" />
                          {task.due_time} WIB
                        </span>
                      </>
                    )}

                    {task.is_daily_routine && (
                      <>
                        <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                        <span className="text-blue-400 flex items-center gap-1 font-medium">
                          <Repeat className="w-3 h-3" />
                          Rutin Harian
                        </span>
                      </>
                    )}

                    {task.is_kajian_mudir_auto && (
                      <>
                        <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                        <span className="text-purple-300 flex items-center gap-1 font-medium">
                          <Sparkles className="w-3 h-3 text-purple-400" />
                          Otomatis 04:00 Subuh
                        </span>
                      </>
                    )}

                    {linkedProject && (
                      <>
                        <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                        <span className="text-teal-300 flex items-center gap-1">
                          <FolderKanban className="w-3 h-3" />
                          {linkedProject.title}
                        </span>
                      </>
                    )}

                    {linkedKajian && (
                      <>
                        <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                        <span className="text-purple-300 flex items-center gap-1">
                          <BookOpenCheck className="w-3 h-3" />
                          {linkedKajian.title}
                        </span>
                      </>
                    )}

                    {task.priority === 'urgent' && (
                      <>
                        <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                        <span className="text-[#FF6363] font-semibold">
                          Prioritas Mendesak
                        </span>
                      </>
                    )}
                    {task.priority === 'high' && (
                      <>
                        <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                        <span className="text-amber-400 font-medium">
                          Prioritas Tinggi
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal: Tambah / Edit Task */}
      {modalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 backdrop-enter">
            <div className="w-full max-w-lg bg-[#12141A]/95 border border-white/[0.12] rounded-2xl shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.1)] backdrop-blur-2xl overflow-hidden modal-enter">
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-white/[0.02]">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-emerald-400" />
                  {editingTask ? 'Edit Task' : 'Tambah Task Baru'}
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
                    Judul Task <span className="text-[#FF6363]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Evaluasi Setoran Tahfidz Santri Kelas XII"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-white/[0.24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Deskripsi / Rincian
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Tuliskan catatan tambahan atau instruksi pengerjaan..."
                    value={formDesc}
                    onChange={(e) => setFormDesc(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/[0.24]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Tanggal Tenggat
                    </label>
                    <input
                      type="date"
                      value={formDueDate}
                      onChange={(e) => setFormDueDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Waktu (WIB)
                    </label>
                    <input
                      type="time"
                      value={formDueTime}
                      onChange={(e) => setFormDueTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Prioritas
                    </label>
                    <select
                      value={formPriority}
                      onChange={(e) => setFormPriority(e.target.value as Priority)}
                      className="w-full px-3 py-2 rounded-xl bg-[#181A22] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                    >
                      <option value="low">Rendah</option>
                      <option value="medium">Sedang</option>
                      <option value="high">Tinggi</option>
                      <option value="urgent">Mendesak</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Kategori
                    </label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value as TaskCategory)}
                      className="w-full px-3 py-2 rounded-xl bg-[#181A22] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                    >
                      <option value="umum">Umum</option>
                      <option value="kajian">Kajian Mudir</option>
                      <option value="pelajaran">Pelajaran / Asatidz</option>
                      <option value="project">Project</option>
                      <option value="ibadah">Ibadah / Dzikir</option>
                      <option value="rutin">Rutin Harian</option>
                    </select>
                  </div>
                </div>

                {/* CRITICAL SETTING: Jadikan Task Rutin Harian */}
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-1">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formIsRoutine}
                      onChange={(e) => setFormIsRoutine(e.target.checked)}
                      className="w-4 h-4 rounded text-emerald-500 bg-white/[0.06] border-white/[0.15]"
                    />
                    <span className="text-xs font-semibold text-zinc-100">
                      Jadikan Tugas Rutin Harian (Dibuat Otomatis)
                    </span>
                  </label>
                  <p className="text-[11px] text-zinc-400 pl-6 leading-snug">
                    Task ini akan otomatis diperbarui dan terbit setiap hari dalam jadwal harian Anda.
                  </p>
                </div>

                {/* Tandai Langsung Sebagai Task Gagal (False) */}
                <div className="p-3.5 rounded-xl bg-rose-500/[0.04] border border-rose-500/20 space-y-1">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formIsFailed}
                      onChange={(e) => setFormIsFailed(e.target.checked)}
                      className="w-4 h-4 rounded text-rose-500 bg-white/[0.06] border-white/[0.15] focus:ring-rose-500/30"
                    />
                    <span className="text-xs font-semibold text-rose-200 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                      Tandai Sebagai Task Gagal (False)
                    </span>
                  </label>
                  <p className="text-[11px] text-zinc-400 pl-6 leading-snug">
                    Jika dicentang, task ini akan langsung dihitung sebagai gagal dan masuk ke statistik kegagalan performa harian/bulanan.
                  </p>
                </div>

                {/* Tautkan ke Project */}
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Tautkan ke Project (Opsional)
                  </label>
                  <select
                    value={formProjectId}
                    onChange={(e) => setFormProjectId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#181A22] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                  >
                    <option value="">-- Tidak Terkait Project --</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Tautkan ke Kajian Mudir */}
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Tautkan ke Kajian Mudir (Opsional)
                  </label>
                  <select
                    value={formKajianId}
                    onChange={(e) => setFormKajianId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#181A22] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                  >
                    <option value="">-- Tidak Terkait Kajian --</option>
                    {kajianList.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.title} ({k.mudir_name})
                      </option>
                    ))}
                  </select>
                </div>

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
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold shadow-[0_0_20px_rgba(255,99,99,0.3)] transition-all"
                  >
                    {editingTask ? 'Simpan Perubahan' : 'Buat Task'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal: Kerjakan / Isi Susulan Kajian Terlewat */}
      {susulanModalOpen && susulanTask && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
            <div className="w-full max-w-lg bg-[#12141A]/95 border border-white/[0.12] rounded-2xl shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85)] backdrop-blur-2xl overflow-hidden modal-enter">
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-white/[0.02]">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <FileEdit className="w-4 h-4 text-amber-400" />
                  <span>Kerjakan / Isi Susulan Kajian</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setSusulanModalOpen(false)}
                  className="p-1 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveSusulan} className="p-6 space-y-4">
                <div className="p-3.5 rounded-xl bg-amber-500/[0.08] border border-amber-500/25 space-y-1">
                  <div className="text-xs font-semibold text-amber-300">
                    {susulanTask.title}
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Jadwal Semula: {susulanTask.due_date || '-'} &bull; Status: Tercatat Terlewat
                  </div>
                  <p className="text-[11px] text-amber-200/80 pt-1 leading-relaxed">
                    Mengerjakan tugas ini sekarang akan mencatatnya sebagai <strong>"Selesai Susulan"</strong> tanpa merusak riwayat bahwa kajian ini aslinya sempat terlewat.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Presensi Kehadiran
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['hadir', 'izin', 'berhalangan'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setSusulanPresensi(status)}
                        className={`py-2 px-3 rounded-xl text-xs font-medium capitalize border transition-all ${
                          susulanPresensi === status
                            ? 'bg-amber-500/20 border-amber-500/40 text-amber-300 shadow-sm font-semibold'
                            : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Ringkasan Materi &amp; Catatan Penting
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Tuliskan intisari pembahasan kajian atau resume yang telah dipelajari secara susulan..."
                    value={susulanRingkasan}
                    onChange={(e) => setSusulanRingkasan(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400/50"
                  />
                  <p className="text-[11px] text-zinc-500 mt-1">
                    Ringkasan ini akan otomatis tersimpan ke riwayat database Kajian Mudir.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setSusulanModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-zinc-300 text-xs font-medium transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:brightness-110 text-white text-xs font-semibold shadow-[0_0_20px_rgba(245,158,11,0.3)] transition-all flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Simpan Selesai Susulan</span>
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
