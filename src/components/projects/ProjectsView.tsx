import React, { useState } from 'react';
import {
  FolderKanban,
  Plus,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  CheckSquare,
  AlertCircle,
  Edit2,
  Trash2,
  ChevronDown,
  ChevronUp,
  X,
  Sparkles,
  FileText,
  Pin,
} from 'lucide-react';
import { Project, Task, Note, Priority, ProjectMilestone } from '../../types';
import { getTodayDateString, generateId, formatIndonesianDate } from '../../lib/utils';
import { ModalPortal } from '../common/ModalPortal';

interface ProjectsViewProps {
  projects: Project[];
  tasks: Task[];
  notes: Note[];
  onSaveProject: (project: Project) => void;
  onDeleteProject: (id: string) => void;
  onToggleTask: (taskId: string) => void;
  onAddTaskToProject: (projectId: string, taskTitle: string) => void;
  onSaveNote: (note: Note) => void;
  onDeleteNote: (noteId: string) => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  tasks,
  notes,
  onSaveProject,
  onDeleteProject,
  onToggleTask,
  onAddTaskToProject,
  onSaveNote,
  onDeleteNote,
}) => {
  const todayStr = getTodayDateString();

  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(
    projects.length > 0 ? projects[0].id : null
  );

  // Project Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  // Project Note Modal State
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteTargetProject, setNoteTargetProject] = useState<Project | null>(null);
  const [editingProjectNote, setEditingProjectNote] = useState<Note | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteCategory, setNoteCategory] = useState('Catatan Project');
  const [noteTags, setNoteTags] = useState('');
  const [noteIsPinned, setNoteIsPinned] = useState(false);

  // Quick Task Input per project
  const [newTaskTitle, setNewTaskTitle] = useState<{ [projectId: string]: string }>({});

  // Form Fields
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formStatus, setFormStatus] = useState<Project['status']>('in_progress');
  const [formPriority, setFormPriority] = useState<Priority>('medium');
  const [formCategory, setFormCategory] = useState('Akademik');
  const [formStartDate, setFormStartDate] = useState(todayStr);
  const [formTargetDate, setFormTargetDate] = useState('2026-11-30');
  const [formMilestones, setFormMilestones] = useState<string[]>(['']);
  const [formColor, setFormColor] = useState('#10b981');

  const openCreateModal = () => {
    setEditingProject(null);
    setFormTitle('');
    setFormDesc('');
    setFormStatus('in_progress');
    setFormPriority('medium');
    setFormCategory('Akademik');
    setFormStartDate(todayStr);
    setFormTargetDate('2026-11-30');
    setFormMilestones(['Penyusunan Draf Awal', 'Uji Coba Lapangan', 'Evaluasi Akhir']);
    setFormColor('#10b981');
    setModalOpen(true);
  };

  const openEditModal = (p: Project) => {
    setEditingProject(p);
    setFormTitle(p.title);
    setFormDesc(p.description);
    setFormStatus(p.status);
    setFormPriority(p.priority);
    setFormCategory(p.category);
    setFormStartDate(p.start_date);
    setFormTargetDate(p.target_date);
    setFormMilestones(p.milestones.map((m) => m.title));
    setFormColor(p.color || '#10b981');
    setModalOpen(true);
  };

  const openCreateProjectNoteModal = (project: Project) => {
    setNoteTargetProject(project);
    setEditingProjectNote(null);
    setNoteTitle('');
    setNoteContent('');
    setNoteCategory('Catatan Project');
    setNoteTags(project.category ? `${project.category}, Project` : 'Project');
    setNoteIsPinned(false);
    setExpandedProjectId(project.id);
    setNoteModalOpen(true);
  };

  const openEditProjectNoteModal = (project: Project, note: Note) => {
    setNoteTargetProject(project);
    setEditingProjectNote(note);
    setNoteTitle(note.title);
    setNoteContent(note.content);
    setNoteCategory(note.category || 'Catatan Project');
    setNoteTags((note.tags || []).join(', '));
    setNoteIsPinned(note.is_pinned);
    setNoteModalOpen(true);
  };

  const handleSaveProjectNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTargetProject || !noteTitle.trim() || !noteContent.trim()) return;

    const tagsArray = noteTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const newNote: Note = {
      id: editingProjectNote ? editingProjectNote.id : generateId(),
      title: noteTitle.trim(),
      content: noteContent.trim(),
      category: noteCategory.trim() || 'Catatan Project',
      tags: tagsArray,
      is_pinned: noteIsPinned,
      project_id: noteTargetProject.id,
      color: noteTargetProject.color || '#10b981',
      created_at: editingProjectNote ? editingProjectNote.created_at : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    onSaveNote(newNote);
    setNoteModalOpen(false);
  };

  const handleMilestoneAdd = () => {
    setFormMilestones([...formMilestones, '']);
  };

  const handleMilestoneChange = (index: number, val: string) => {
    const copy = [...formMilestones];
    copy[index] = val;
    setFormMilestones(copy);
  };

  const handleMilestoneRemove = (index: number) => {
    if (formMilestones.length > 1) {
      setFormMilestones(formMilestones.filter((_, i) => i !== index));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    const milestones: ProjectMilestone[] = formMilestones
      .filter((m) => m.trim().length > 0)
      .map((m, idx) => ({
        id: editingProject?.milestones[idx]?.id || generateId(),
        title: m.trim(),
        completed: editingProject?.milestones[idx]?.completed || false,
      }));

    const newProj: Project = {
      id: editingProject ? editingProject.id : generateId(),
      title: formTitle.trim(),
      description: formDesc.trim(),
      status: formStatus,
      priority: formPriority,
      category: formCategory,
      start_date: formStartDate,
      target_date: formTargetDate,
      milestones,
      color: formColor,
      created_at: editingProject ? editingProject.created_at : new Date().toISOString(),
    };

    onSaveProject(newProj);
    setModalOpen(false);
  };

  const toggleMilestone = (project: Project, milestoneId: string) => {
    const updatedMilestones = project.milestones.map((m) =>
      m.id === milestoneId ? { ...m, completed: !m.completed } : m
    );
    onSaveProject({
      ...project,
      milestones: updatedMilestones,
    });
  };

  const handleQuickAddTask = (projectId: string) => {
    const title = newTaskTitle[projectId]?.trim();
    if (!title) return;
    onAddTaskToProject(projectId, title);
    setNewTaskTitle({ ...newTaskTitle, [projectId]: '' });
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200">
      {/* Raycast Hero Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#12141A]/70 border border-white/[0.08] backdrop-blur-2xl p-6 sm:p-7 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.08)]">
        {/* Ambient Raycast Glows */}
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-teal-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] text-teal-400 text-[11px] font-medium tracking-wide">
              <FolderKanban className="w-3.5 h-3.5" />
              <span>INISIATIF STRATEGIS & MANAJEMEN PROYEK</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Projects & Capaian Milestone
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-xl leading-relaxed">
              Kelola proyek strategis, pantau progres milestone, kaitkan task, dan catat dokumentasi/note penting untuk setiap project terkait.
            </p>
          </div>

          <button
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-b from-teal-500 to-teal-600 hover:from-teal-400 hover:to-teal-500 text-white text-xs font-semibold flex items-center gap-2 shadow-[0_8px_20px_-4px_rgba(20,184,166,0.45),inset_0_1px_0_0_rgba(255,255,255,0.25)] transition-all hover:scale-[1.01] active:scale-[0.98] shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Project Baru</span>
          </button>
        </div>
      </div>

      {/* Projects List */}
      <div className="space-y-4">
        {projects.length === 0 ? (
          <div className="py-16 text-center rounded-2xl bg-[#12141A]/40 border border-dashed border-white/[0.08] backdrop-blur-xl p-8 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-zinc-500 mx-auto flex items-center justify-center">
              <FolderKanban className="w-6 h-6" />
            </div>
            <p className="text-sm font-medium text-zinc-300">Belum ada project aktif</p>
            <p className="text-xs text-zinc-500 max-w-sm mx-auto">
              Buat project baru untuk mengorganisir tugas, catatan, kurikulum, atau pembangunan sarana madrasah.
            </p>
            <button
              onClick={openCreateModal}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-teal-500 to-teal-600 hover:from-teal-400 hover:to-teal-500 text-white text-xs font-medium inline-flex items-center gap-1.5 shadow-[0_4px_12px_rgba(20,184,166,0.3)] transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              Buat Project Baru
            </button>
          </div>
        ) : (
          projects.map((project) => {
            const projectTasks = tasks.filter((t) => t.project_id === project.id);
            const completedTasks = projectTasks.filter((t) => t.completed);
            const projectNotes = notes
              .filter((n) => n.project_id === project.id)
              .sort((a, b) => {
                if (a.is_pinned && !b.is_pinned) return -1;
                if (!a.is_pinned && b.is_pinned) return 1;
                return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
              });
            const isExpanded = expandedProjectId === project.id;

            // Combined progress: Milestones (50% weight) + Tasks (50% weight)
            const msCompleted = project.milestones.filter((m) => m.completed).length;
            const msRatio = project.milestones.length > 0 ? msCompleted / project.milestones.length : 0;
            const taskRatio = projectTasks.length > 0 ? completedTasks.length / projectTasks.length : 0;

            const totalProgress = project.milestones.length > 0 && projectTasks.length > 0
              ? Math.round(((msRatio + taskRatio) / 2) * 100)
              : projectTasks.length > 0
              ? Math.round(taskRatio * 100)
              : project.milestones.length > 0
              ? Math.round(msRatio * 100)
              : 0;

            return (
              <div
                key={project.id}
                className="p-5 sm:p-6 rounded-2xl bg-[#12141A]/65 border border-white/[0.08] backdrop-blur-xl shadow-[0_16px_36px_-12px_rgba(0,0,0,0.6),inset_0_1px_0_0_rgba(255,255,255,0.06)] space-y-4 transition-all hover:border-white/[0.14]"
              >
                {/* Project Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-teal-500/15 text-teal-300 border border-teal-500/25">
                        {project.category}
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-md font-semibold border ${
                          project.status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25'
                            : project.status === 'in_progress'
                            ? 'bg-sky-500/15 text-sky-300 border-sky-500/25'
                            : 'bg-amber-500/15 text-amber-300 border-amber-500/25'
                        }`}
                      >
                        {project.status === 'in_progress'
                          ? 'Sedang Berjalan'
                          : project.status === 'completed'
                          ? 'Selesai'
                          : 'Perencanaan'}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-zinc-100 tracking-tight">{project.title}</h3>
                    <p className="text-xs text-zinc-400 max-w-2xl leading-relaxed">{project.description}</p>
                  </div>

                  {/* Actions & Progress pill */}
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openCreateProjectNoteModal(project)}
                      className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0"
                      title="Tambah Catatan untuk Project Ini"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>+ Note</span>
                    </button>

                    <div className="text-right px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                      <div className="text-lg font-mono font-bold text-teal-400 leading-none">
                        {totalProgress}%
                      </div>
                      <div className="text-[10px] text-zinc-500 mt-0.5">Kemajuan Total</div>
                    </div>

                    <div className="flex items-center gap-1 border-l border-white/[0.08] pl-3">
                      <button
                        onClick={() => openEditModal(project)}
                        className="p-2 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors"
                        title="Edit Project"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteProject(project.id)}
                        className="p-2 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                        title="Hapus Project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setExpandedProjectId(isExpanded ? null : project.id)}
                        className="p-2 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="w-full bg-white/[0.06] rounded-full h-2 overflow-hidden p-0.5 border border-white/[0.05]">
                    <div
                      className="bg-gradient-to-r from-teal-500 to-emerald-400 h-full rounded-full transition-all duration-500 shadow-[0_0_12px_rgba(20,184,166,0.5)]"
                      style={{ width: `${totalProgress}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 pt-0.5">
                    <span>
                      Milestone: <strong className="text-zinc-300 font-mono">{msCompleted}/{project.milestones.length}</strong> • Task Terkait:{' '}
                      <strong className="text-zinc-300 font-mono">{completedTasks.length}/{projectTasks.length}</strong> • Catatan:{' '}
                      <strong className="text-amber-300 font-mono">{projectNotes.length}</strong>
                    </span>
                    <span className="font-mono text-zinc-400">Target Selesai: {formatIndonesianDate(project.target_date, { withDay: false })}</span>
                  </div>
                </div>

                {/* Expanded Details: Milestones, Linked Tasks, & Project Notes */}
                {isExpanded && (
                  <div className="pt-4 border-t border-white/[0.07] space-y-6 animate-in fade-in">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Column 1: Milestones */}
                      <div className="space-y-2.5">
                        <h4 className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-teal-400" />
                          Milestones & Titik Capaian
                        </h4>
                        <div className="space-y-1.5">
                          {project.milestones.map((ms) => (
                            <div
                              key={ms.id}
                              onClick={() => toggleMilestone(project, ms.id)}
                              className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center gap-2.5 cursor-pointer hover:bg-white/[0.06] hover:border-white/[0.12] transition-all"
                            >
                              <button className="text-zinc-400">
                                {ms.completed ? (
                                  <CheckCircle2 className="w-4 h-4 text-teal-400" />
                                ) : (
                                  <Circle className="w-4 h-4" />
                                )}
                              </button>
                              <span
                                className={`text-xs ${
                                  ms.completed ? 'line-through text-zinc-500' : 'text-zinc-200 font-medium'
                                }`}
                              >
                                {ms.title}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Column 2: Linked Tasks */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                            <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
                            Task Terkait Project Ini ({projectTasks.length})
                          </h4>
                        </div>

                        {/* Quick Add Task to this project */}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Tambah task untuk project ini..."
                            value={newTaskTitle[project.id] || ''}
                            onChange={(e) =>
                              setNewTaskTitle({ ...newTaskTitle, [project.id]: e.target.value })
                            }
                            onKeyDown={(e) => e.key === 'Enter' && handleQuickAddTask(project.id)}
                            className="flex-1 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-teal-500/60"
                          />
                          <button
                            type="button"
                            onClick={() => handleQuickAddTask(project.id)}
                            className="px-3 py-1.5 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 border border-teal-500/30 text-teal-300 text-xs font-semibold transition-all shrink-0"
                          >
                            + Tambah
                          </button>
                        </div>

                        {/* Linked Task List */}
                        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                          {projectTasks.length === 0 ? (
                            <p className="text-xs text-zinc-500 py-2">
                              Belum ada task yang dikaitkan ke project ini.
                            </p>
                          ) : (
                            projectTasks.map((task) => (
                              <div
                                key={task.id}
                                onClick={() => {
                                  onToggleTask(task.id);
                                }}
                                className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-2 cursor-pointer hover:bg-white/[0.06] hover:border-white/[0.12] transition-all"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <button className="text-zinc-400">
                                    {task.completed ? (
                                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                    ) : (
                                      <Circle className="w-4 h-4" />
                                    )}
                                  </button>
                                  <span
                                    className={`text-xs truncate ${
                                      task.completed ? 'line-through text-zinc-500' : 'text-zinc-200 font-medium'
                                    }`}
                                  >
                                    {task.title}
                                  </span>
                                </div>
                                {task.due_date && (
                                  <span className="text-[10px] text-zinc-500 font-mono shrink-0">
                                    {task.due_date}
                                  </span>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Section 3: Linked Notes / Catatan Project */}
                    <div className="pt-4 border-t border-white/[0.06] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-amber-400" />
                          Catatan & Dokumentasi Project ({projectNotes.length})
                        </h4>
                        <button
                          type="button"
                          onClick={() => openCreateProjectNoteModal(project)}
                          className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center gap-1.5 transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Tambah Note Project</span>
                        </button>
                      </div>

                      {projectNotes.length === 0 ? (
                        <div className="p-4 rounded-xl bg-white/[0.02] border border-dashed border-white/[0.08] text-center space-y-1.5">
                          <p className="text-xs text-zinc-400">
                            Belum ada catatan untuk project <strong className="text-zinc-300">{project.title}</strong>.
                          </p>
                          <button
                            type="button"
                            onClick={() => openCreateProjectNoteModal(project)}
                            className="text-[11px] text-amber-400 hover:text-amber-300 font-medium underline underline-offset-2"
                          >
                            + Buat catatan pertama untuk project ini
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {projectNotes.map((note) => (
                            <div
                              key={note.id}
                              className={`p-3.5 rounded-xl bg-white/[0.03] border transition-all flex flex-col justify-between gap-2.5 ${
                                note.is_pinned
                                  ? 'border-amber-500/40 bg-amber-500/[0.04]'
                                  : 'border-white/[0.07] hover:border-white/[0.14]'
                              }`}
                            >
                              <div className="space-y-1.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    {note.is_pinned && (
                                      <Pin className="w-3 h-3 text-amber-400 shrink-0" />
                                    )}
                                    <h5 className="text-xs font-bold text-zinc-100 truncate">
                                      {note.title}
                                    </h5>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => openEditProjectNoteModal(project, note)}
                                      className="p-1 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-md transition-colors"
                                      title="Edit Catatan"
                                    >
                                      <Edit2 className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onDeleteNote(note.id)}
                                      className="p-1 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition-colors"
                                      title="Hapus Catatan"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                                <p className="text-xs text-zinc-300 whitespace-pre-line line-clamp-4 leading-relaxed">
                                  {note.content}
                                </p>
                              </div>

                              <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-2 border-t border-white/[0.05] font-mono">
                                <span className="text-amber-300/80">{note.category}</span>
                                <span>{formatIndonesianDate(note.updated_at, { withDay: false })}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Modal: Tambah / Edit Project */}
      {modalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 backdrop-enter">
            <div className="w-full max-w-lg bg-[#12141A]/95 border border-white/[0.12] rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.1)] overflow-hidden modal-enter">
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-white/[0.02]">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <FolderKanban className="w-4 h-4 text-teal-400" />
                  {editingProject ? 'Edit Project' : 'Project Strategis Baru'}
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
                    Nama Project / Inisiatif <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Digitalisasi Kurikulum Tahfidz & Rapor Asatidz"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Deskripsi Proyek
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Tujuan utama, ruang lingkup, dan hasil yang diharapkan..."
                    value={formDesc}
                    onChange={(e) => setFormDesc(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Kategori
                    </label>
                    <input
                      type="text"
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      placeholder="Akademik / Sarana / Dakwah"
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Status
                    </label>
                    <select
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl bg-[#181A22] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-teal-500"
                    >
                      <option value="planning">Perencanaan</option>
                      <option value="in_progress">Sedang Berjalan</option>
                      <option value="on_hold">Ditunda (On Hold)</option>
                      <option value="completed">Selesai</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Tanggal Mulai
                    </label>
                    <input
                      type="date"
                      value={formStartDate}
                      onChange={(e) => setFormStartDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Target Selesai
                    </label>
                    <input
                      type="date"
                      value={formTargetDate}
                      onChange={(e) => setFormTargetDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-teal-500"
                    />
                  </div>
                </div>

                {/* Milestones list inputs */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-zinc-300">
                      Milestones (Titik Capaian Penting)
                    </label>
                    <button
                      type="button"
                      onClick={handleMilestoneAdd}
                      className="text-xs text-teal-400 hover:text-teal-300 font-semibold"
                    >
                      + Tambah Milestone
                    </button>
                  </div>

                  {formMilestones.map((ms, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        type="text"
                        placeholder={`Milestone ${idx + 1}`}
                        value={ms}
                        onChange={(e) => handleMilestoneChange(idx, e.target.value)}
                        className="flex-1 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-teal-500"
                      />
                      {formMilestones.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleMilestoneRemove(idx)}
                          className="p-1.5 text-zinc-500 hover:text-rose-400 rounded-lg hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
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
                    className="px-4 py-2 rounded-xl bg-gradient-to-b from-teal-500 to-teal-600 hover:from-teal-400 hover:to-teal-500 text-white text-xs font-semibold shadow-[0_8px_20px_-4px_rgba(20,184,166,0.45)] transition-all"
                  >
                    {editingProject ? 'Simpan Project' : 'Buat Project'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal: Tambah / Edit Note untuk Project Terkait */}
      {noteModalOpen && noteTargetProject && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 backdrop-enter">
            <div className="w-full max-w-lg bg-[#12141A]/95 border border-white/[0.12] rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.1)] overflow-hidden modal-enter">
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-white/[0.02]">
                <div className="space-y-0.5">
                  <h3 className="text-base font-semibold text-white flex items-center gap-2">
                    <FileText className="w-4 h-4 text-amber-400" />
                    {editingProjectNote ? 'Edit Catatan Project' : 'Tambah Catatan Project'}
                  </h3>
                  <p className="text-[11px] text-teal-400 font-medium flex items-center gap-1">
                    <FolderKanban className="w-3 h-3" />
                    <span>Project: {noteTargetProject.title}</span>
                  </p>
                </div>
                <button
                  onClick={() => setNoteModalOpen(false)}
                  className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveProjectNoteSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Judul Catatan / Dokumentasi <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Notulensi Koordinasi Tim & Rincian Kebutuhan"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Kategori Catatan
                    </label>
                    <input
                      type="text"
                      placeholder="Catatan Project / Evaluasi / Referensi"
                      value={noteCategory}
                      onChange={(e) => setNoteCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Tag / Label (Pisahkan koma)
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Kurikulum, Rapat, Progres"
                      value={noteTags}
                      onChange={(e) => setNoteTags(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Isi Catatan Project <span className="text-rose-400">*</span>
                  </label>
                  <textarea
                    rows={6}
                    required
                    placeholder="Tuliskan poin diskusi, keputusan rapat project, kendala lapangan, atau tautan dokumen penting..."
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500 leading-relaxed"
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={noteIsPinned}
                      onChange={(e) => setNoteIsPinned(e.target.checked)}
                      className="w-4 h-4 rounded text-amber-500 bg-white/[0.06] border-white/[0.15]"
                    />
                    <span className="text-xs font-medium text-zinc-200">
                      Sematkan catatan ini di urutan teratas (Pin)
                    </span>
                  </label>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setNoteModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-zinc-300 text-xs font-medium transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-white text-xs font-semibold shadow-[0_8px_20px_-4px_rgba(245,158,11,0.4)] transition-all"
                  >
                    {editingProjectNote ? 'Simpan Perubahan' : 'Simpan Catatan Project'}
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
