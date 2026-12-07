import React, { useState, useRef } from 'react';
import Masonry from 'react-masonry-css';
import {
  FileText,
  Plus,
  Pin,
  Tag,
  Search,
  Calendar,
  Edit2,
  Trash2,
  Folder,
  FolderKanban,
  X,
  Check,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Columns,
  LayoutGrid,
  Upload,
  Eye,
  Palette,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { Note, Project } from '../../types';
import { formatIndonesianDate, generateId } from '../../lib/utils';
import { ModalPortal } from '../common/ModalPortal';
import { compressImageForNote } from '../../lib/imageCompressor';

// Responsive Breakpoints for Masonry Grid
const masonryBreakpointCols = {
  default: 4,
  1600: 4,
  1280: 3,
  768: 2,
  500: 1,
};

export interface CategoryTheme {
  color: string;
  bgTint: string;
  borderTint: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
}

export const CURATED_PALETTE = [
  '#3B82F6', // Blue (Work)
  '#EC4899', // Pink (Personal)
  '#F59E0B', // Amber (Ideas)
  '#6366F1', // Indigo (Meeting)
  '#10B981', // Emerald (Kajian)
  '#06B6D4', // Cyan (Project)
  '#A855F7', // Purple (Referensi)
  '#F97316', // Orange
  '#14B8A6', // Teal
  '#E11D48', // Rose
];

export const getDefaultColorForCategory = (category: string): string => {
  const norm = category.trim().toLowerCase();
  if (norm === 'work' || norm === 'pekerjaan' || norm === 'tugas kantor') return '#3B82F6';
  if (norm === 'personal' || norm === 'pribadi' || norm === 'keluarga') return '#EC4899';
  if (norm === 'ideas' || norm === 'ide' || norm.includes('ide & strategi')) return '#F59E0B';
  if (norm === 'meeting' || norm === 'rapat' || norm === 'musyawarah') return '#6366F1';
  if (norm === 'kajian' || norm.includes('dakwah') || norm === 'halaqoh') return '#10B981';
  if (norm.includes('project') || norm.includes('proyek')) return '#06B6D4';
  if (norm.includes('referensi') || norm.includes('kitab') || norm === 'buku') return '#A855F7';
  if (norm.includes('keuangan') || norm.includes('finansial')) return '#14B8A6';

  // Deterministic fallback based on category string hash
  let hash = 0;
  for (let i = 0; i < category.length; i++) {
    hash = category.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % CURATED_PALETTE.length;
  return CURATED_PALETTE[index];
};

export const hexToRgba = (hex: string, alpha: number): string => {
  const cleanHex = hex.replace('#', '');
  let r = 59, g = 130, b = 246;
  if (cleanHex.length === 6) {
    r = parseInt(cleanHex.substring(0, 2), 16);
    g = parseInt(cleanHex.substring(2, 4), 16);
    b = parseInt(cleanHex.substring(4, 6), 16);
  } else if (cleanHex.length === 3) {
    r = parseInt(cleanHex[0] + cleanHex[0], 16);
    g = parseInt(cleanHex[1] + cleanHex[1], 16);
    b = parseInt(cleanHex[2] + cleanHex[2], 16);
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

export const getCategoryTheme = (category: string, explicitColor?: string): CategoryTheme => {
  const primaryColor = explicitColor && explicitColor.trim() && explicitColor !== '#10b981'
    ? explicitColor.trim()
    : getDefaultColorForCategory(category);

  return {
    color: primaryColor,
    bgTint: hexToRgba(primaryColor, 0.035),
    borderTint: hexToRgba(primaryColor, 0.28),
    badgeBg: hexToRgba(primaryColor, 0.12),
    badgeText: primaryColor,
    badgeBorder: hexToRgba(primaryColor, 0.35),
  };
};

interface NotesViewProps {
  notes: Note[];
  projects: Project[];
  onSaveNote: (note: Note) => void;
  onDeleteNote: (id: string) => void;
  onTogglePinNote: (id: string) => void;
}

// Helper: mendeteksi apakah teks mengandung huruf Arab
const isArabicText = (text: string): boolean => {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);
};

// Helper: format teks dengan rendering link URL, bold **teks**, dan bullet point
const renderFormattedContent = (content: string) => {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const lines = content.split('\n');

  return lines.map((line, lineIdx) => {
    const isLineArabic = isArabicText(line);

    // Deteksi heading markdown sederhana (### Judul)
    const isHeading = line.trim().startsWith('###') || line.trim().startsWith('##');
    const cleanHeading = line.replace(/^#{2,3}\s*/, '');

    // Deteksi bullet point (- atau *)
    const isBullet = line.trim().startsWith('- ') || line.trim().startsWith('* ');
    const bulletContent = isBullet ? line.trim().replace(/^[-*]\s+/, '') : line;

    // Render span dengan link & bold
    const renderInline = (str: string) => {
      const parts = str.split(urlRegex);
      return parts.map((part, partIdx) => {
        if (part.match(urlRegex)) {
          return (
            <a
              key={partIdx}
              href={part}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-teal-400 hover:text-teal-300 underline underline-offset-2 break-all"
            >
              <span>{part}</span>
              <ExternalLink className="w-2.5 h-2.5 inline shrink-0" />
            </a>
          );
        }

        // Handle **bold**
        const boldParts = part.split(/(\*\*[^*]+\*\*)/g);
        return (
          <span key={partIdx}>
            {boldParts.map((bPart, bIdx) => {
              if (bPart.startsWith('**') && bPart.endsWith('**')) {
                return (
                  <strong key={bIdx} className="font-semibold text-white">
                    {bPart.slice(2, -2)}
                  </strong>
                );
              }
              return bPart;
            })}
          </span>
        );
      });
    };

    if (isHeading) {
      return (
        <div
          key={lineIdx}
          dir={isLineArabic ? 'rtl' : 'ltr'}
          className={`font-bold text-white mt-2 mb-1 ${
            isLineArabic ? 'text-base font-serif leading-relaxed' : 'text-xs uppercase tracking-wider text-amber-300'
          }`}
        >
          {renderInline(cleanHeading)}
        </div>
      );
    }

    if (isBullet) {
      return (
        <div
          key={lineIdx}
          dir={isLineArabic ? 'rtl' : 'ltr'}
          className="flex items-start gap-2 my-0.5"
        >
          <span className="text-zinc-500 select-none mt-0.5">•</span>
          <div className={`flex-1 ${isLineArabic ? 'font-serif text-[15px] leading-loose text-zinc-100' : ''}`}>
            {renderInline(bulletContent)}
          </div>
        </div>
      );
    }

    return (
      <p
        key={lineIdx}
        dir={isLineArabic ? 'rtl' : 'auto'}
        className={`min-h-[1.2em] my-0.5 ${
          isLineArabic
            ? 'font-serif text-[15px] sm:text-[16px] leading-[1.9] text-amber-50/95 tracking-wide text-right'
            : ''
        }`}
      >
        {renderInline(line)}
      </p>
    );
  });
};

export const NotesView: React.FC<NotesViewProps> = ({
  notes,
  projects,
  onSaveNote,
  onDeleteNote,
  onTogglePinNote,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [layoutMode, setLayoutMode] = useState<'masonry' | 'grid'>('masonry');

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);

  // Form Fields
  const [formTitle, setFormTitle] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formCategory, setFormCategory] = useState('Work');
  const [formProjectId, setFormProjectId] = useState('');
  const [formNewCategoryInput, setFormNewCategoryInput] = useState('');
  const [isCreatingNewCategory, setIsCreatingNewCategory] = useState(false);
  const [formTags, setFormTags] = useState('');
  const [formIsPinned, setFormIsPinned] = useState(false);
  const [formColor, setFormColor] = useState('#3B82F6');
  const [formImageUrl, setFormImageUrl] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Lightbox / Image Preview Modal
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Copy Feedback State (noteId -> boolean)
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Extract all existing unique categories + support standard categories (Work, Personal, Ideas, etc.)
  const categories = Array.from(
    new Set(notes.map((n) => n.category).filter(Boolean))
  );
  if (!categories.includes('Work')) categories.push('Work');
  if (!categories.includes('Personal')) categories.push('Personal');
  if (!categories.includes('Ideas')) categories.push('Ideas');
  if (!categories.includes('Meeting')) categories.push('Meeting');
  if (!categories.includes('Kajian')) categories.push('Kajian');
  if (!categories.includes('Ide & Strategi')) categories.push('Ide & Strategi');
  if (!categories.includes('Catatan Project')) categories.push('Catatan Project');
  if (!categories.includes('Referensi')) categories.push('Referensi');

  const openCreateModal = () => {
    setEditingNote(null);
    setFormTitle('');
    setFormContent('');
    const targetCat = selectedCategory !== 'all' ? selectedCategory : 'Work';
    setFormCategory(targetCat);
    setFormProjectId(selectedProjectId !== 'all' ? selectedProjectId : '');
    setIsCreatingNewCategory(false);
    setFormNewCategoryInput('');
    setFormTags('');
    setFormIsPinned(false);
    setFormColor(getDefaultColorForCategory(targetCat));
    setFormImageUrl('');
    setModalOpen(true);
  };

  const openEditModal = (note: Note) => {
    setEditingNote(note);
    setFormTitle(note.title);
    setFormContent(note.content);
    setFormCategory(note.category);
    setFormProjectId(note.project_id || '');
    setIsCreatingNewCategory(false);
    setFormNewCategoryInput('');
    setFormTags(note.tags.join(', '));
    setFormIsPinned(note.is_pinned);
    setFormColor(note.color || getDefaultColorForCategory(note.category));
    setFormImageUrl(note.image_url || '');
    setModalOpen(true);
  };

  const handleCopyNote = (note: Note) => {
    const fullText = `${note.title}\n\n${note.content}`;
    navigator.clipboard.writeText(fullText);
    setCopiedId(note.id);
    setTimeout(() => {
      setCopiedId((curr) => (curr === note.id ? null : curr));
    }, 2000);
  };

  const [isCompressingImage, setIsCompressingImage] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Mohon pilih file gambar (PNG, JPG, WebP, GIF)');
      return;
    }

    try {
      setIsCompressingImage(true);
      // Kompres gambar otomatis ke resolusi optimal (~60KB - 100KB) agar sync ke Supabase dan HP instan
      const compressedDataUrl = await compressImageForNote(file, 1200, 0.78);
      setFormImageUrl(compressedDataUrl);
    } catch (err) {
      console.error('Error compressing image, fallback to standard reader:', err);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setFormImageUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    } finally {
      setIsCompressingImage(false);
      // Reset input agar pengguna bisa memilih file yang sama lagi jika diinginkan
      if (e.target) e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formContent.trim()) return;

    const finalCategory = isCreatingNewCategory && formNewCategoryInput.trim()
      ? formNewCategoryInput.trim()
      : formCategory;

    const tagsArray = formTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const newNote: Note = {
      id: editingNote ? editingNote.id : generateId(),
      title: formTitle.trim(),
      content: formContent.trim(),
      category: finalCategory,
      tags: tagsArray,
      is_pinned: formIsPinned,
      project_id: formProjectId || undefined,
      color: formColor,
      image_url: formImageUrl.trim() || undefined,
      created_at: editingNote ? editingNote.created_at : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    onSaveNote(newNote);
    setModalOpen(false);
  };

  // Filtered Notes
  const filteredNotes = notes
    .filter((n) => {
      if (selectedCategory !== 'all' && n.category !== selectedCategory) return false;
      if (selectedProjectId !== 'all' && n.project_id !== selectedProjectId) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    })
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

  // Split into Pinned (Disematkan) and Others (Lainnya)
  const pinnedNotes = filteredNotes.filter((n) => n.is_pinned);
  const otherNotes = filteredNotes.filter((n) => !n.is_pinned);

  // Render individual note card with category-based color-coding
  const renderNoteCard = (note: Note) => {
    const linkedProject = note.project_id
      ? projects.find((p) => p.id === note.project_id)
      : undefined;
    const isNoteArabic = isArabicText(note.content) || isArabicText(note.title);
    const isCopied = copiedId === note.id;
    const theme = getCategoryTheme(note.category, note.color);

    return (
      <div
        key={note.id}
        onClick={() => openEditModal(note)}
        style={{
          borderColor: note.is_pinned ? 'rgba(245, 158, 11, 0.55)' : theme.borderTint,
          backgroundColor: theme.bgTint,
        }}
        className={`group w-full p-4 sm:p-5 rounded-2xl hover:bg-[#171822] border transition-all duration-200 backdrop-blur-xl relative cursor-pointer select-text shadow-[0_8px_24px_-8px_rgba(0,0,0,0.5),inset_0_1px_0_0_rgba(255,255,255,0.06)] hover:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.7)] ${
          note.is_pinned
            ? 'ring-1 ring-amber-500/30'
            : 'hover:border-white/[0.22]'
        }`}
      >
        {/* Subtle Category Color Accent Bar on Top */}
        <div
          className="absolute top-0 left-4 right-4 h-1 rounded-b-full transition-all duration-300 opacity-80 group-hover:opacity-100"
          style={{ backgroundColor: theme.color }}
        />

        {/* Optional Attached Image (Keep style) */}
        {note.image_url && (
          <div className="relative rounded-xl overflow-hidden mb-3.5 border border-white/[0.08] bg-black/40 group/img">
            <img
              src={note.image_url}
              alt={note.title}
              className="w-full max-h-80 object-cover object-top hover:scale-[1.01] transition-transform duration-300"
              loading="lazy"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPreviewImage(note.image_url || null);
              }}
              className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-black/70 hover:bg-black/90 text-white/90 border border-white/10 opacity-0 group-hover/img:opacity-100 transition-opacity text-[10px] flex items-center gap-1 backdrop-blur-sm"
              title="Perbesar Gambar"
            >
              <Eye className="w-3 h-3" />
              <span>Zoom</span>
            </button>
          </div>
        )}

        {/* Card Header: Category Badge & Action Buttons */}
        <div className="flex items-start justify-between gap-2 mb-2.5">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {/* Category Color-Coded Badge */}
            <span
              className="text-[10px] sm:text-[11px] font-mono font-medium flex items-center gap-1.5 px-2.5 py-0.5 rounded-md transition-all shadow-sm"
              style={{
                backgroundColor: theme.badgeBg,
                color: theme.badgeText,
                border: `1px solid ${theme.badgeBorder}`,
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: theme.color }}
              />
              <span className="truncate">{note.category}</span>
            </span>

            {linkedProject && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-teal-500/15 border border-teal-500/30 text-[10px] font-medium text-teal-300 max-w-[150px] truncate">
                <FolderKanban className="w-2.5 h-2.5 shrink-0" />
                <span className="truncate">{linkedProject.title}</span>
              </span>
            )}
          </div>

          {/* Quick Action Icons */}
          <div
            className="flex items-center gap-0.5 opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => handleCopyNote(note)}
              className={`p-1.5 rounded-lg transition-colors ${
                isCopied
                  ? 'text-emerald-400 bg-emerald-500/15'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.08]'
              }`}
              title="Salin Isi Catatan"
            >
              {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => onTogglePinNote(note.id)}
              className={`p-1.5 rounded-lg transition-colors ${
                note.is_pinned
                  ? 'text-amber-400 bg-amber-500/15'
                  : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.08]'
              }`}
              title={note.is_pinned ? 'Lepas Sematan' : 'Sematkan di Atas'}
            >
              <Pin className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => openEditModal(note)}
              className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors"
              title="Edit Catatan"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onDeleteNote(note.id)}
              className="p-1.5 text-zinc-400 hover:text-rose-400 hover:bg-white/[0.08] rounded-lg transition-colors"
              title="Hapus Catatan"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Card Title */}
        <h3
          dir={isArabicText(note.title) ? 'rtl' : 'auto'}
          className={`text-[13px] sm:text-sm font-bold text-white leading-snug mb-2 ${
            isArabicText(note.title) ? 'font-serif text-[15px] text-right' : ''
          }`}
        >
          {note.title}
        </h3>

        {/* Card Body: Dynamic Content Length (No Line Clamp!) */}
        <div
          className={`text-xs text-zinc-300 leading-relaxed break-words ${
            isNoteArabic ? 'text-zinc-100' : ''
          }`}
        >
          {renderFormattedContent(note.content)}
        </div>

        {/* Card Footer: Tags & Timestamp */}
        <div className="pt-3.5 border-t border-white/[0.06] mt-3.5 space-y-2">
          {note.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-400 font-mono">
              {note.tags.map((tag, idx) => (
                <span
                  key={idx}
                  className="px-1.5 py-0.5 rounded bg-white/[0.03] text-zinc-400 hover:text-zinc-200 transition-colors"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between text-[10px] text-zinc-500 font-mono pt-0.5">
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3 text-zinc-500" />
              {formatIndonesianDate(note.updated_at, { withDay: false })}
            </span>
            <span className="text-[9px] text-zinc-600">
              {note.content.length} kar
            </span>
          </div>
        </div>
      </div>
    );
  };

  // Helper to render a group of notes in either Masonry or Grid mode
  const renderNotesGroup = (groupNotes: Note[]) => {
    if (layoutMode === 'masonry') {
      return (
        <Masonry
          breakpointCols={masonryBreakpointCols}
          className="flex w-auto -ml-3.5 sm:-ml-4"
          columnClassName="pl-3.5 sm:pl-4 bg-clip-padding space-y-3.5 sm:space-y-4"
        >
          {groupNotes.map((note) => renderNoteCard(note))}
        </Masonry>
      );
    }
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4 items-start">
        {groupNotes.map((note) => renderNoteCard(note))}
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-200">
      {/* Raycast Hero Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#12141A]/70 border border-white/[0.08] backdrop-blur-2xl p-6 sm:p-7 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.6),inset_0_1px_0_0_rgba(255,255,255,0.08)]">
        <div className="absolute top-0 right-0 w-96 h-48 bg-amber-500/[0.05] rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-64 h-32 bg-[#FF6363]/[0.04] rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-zinc-400">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span>Dokumentasi &amp; Catatan Terpadu</span>
              <span className="text-zinc-600">&bull;</span>
              <span>{notes.length} Catatan Tersimpan</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <span>Notes &amp; Dokumen</span>
              <span className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20 text-[11px] font-normal text-amber-300">
                Color-Coded Masonry
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-xl leading-relaxed">
              Catatan dilengkapi sistem kode warna kategori cerdas (Work, Personal, Ideas, Meeting, dll.) dengan batas halus dan badge visual.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Layout Toggle: Masonry (Keep) vs Grid */}
            <div className="flex items-center p-1 rounded-xl bg-black/40 border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setLayoutMode('masonry')}
                className={`p-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                  layoutMode === 'masonry'
                    ? 'bg-white/[0.12] text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
                title="Tampilan Masonry (Panjang menyesuaikan isi seperti Google Keep)"
              >
                <Columns className="w-3.5 h-3.5" />
                <span className="hidden sm:inline text-[11px]">Masonry</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('grid')}
                className={`p-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                  layoutMode === 'grid'
                    ? 'bg-white/[0.12] text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
                title="Tampilan Grid Rata"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline text-[11px]">Grid Rata</span>
              </button>
            </div>

            <button
              onClick={openCreateModal}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-2 shadow-[0_0_20px_rgba(255,99,99,0.3),inset_0_1px_0_rgba(255,255,255,0.3)] transition-all active:scale-[0.98] shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Tulis Catatan</span>
            </button>
          </div>
        </div>
      </div>

      {/* Category Segmented Bar with Color Dots, Project Filter, & Search */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#12141A]/80 border border-white/[0.08] backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] overflow-x-auto no-scrollbar">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 ${
              selectedCategory === 'all'
                ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            Semua ({notes.length})
          </button>
          {categories.map((cat) => {
            const count = notes.filter((n) => n.category === cat).length;
            const catTheme = getCategoryTheme(cat);
            const isSelected = selectedCategory === cat;

            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-white/[0.12] text-white border shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
                style={isSelected ? { borderColor: catTheme.borderTint } : undefined}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: catTheme.color }}
                />
                <span>{cat}</span>
                {count > 0 && (
                  <span className="text-[10px] text-zinc-500 font-mono">({count})</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {projects.length > 0 && (
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#12141A]/80 border border-white/[0.08] text-xs text-zinc-200 focus:outline-none focus:border-teal-500/50 backdrop-blur-xl"
            >
              <option value="all">Semua Project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  Project: {p.title}
                </option>
              ))}
            </select>
          )}

          <div className="relative sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari judul, kata kunci, isi..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#12141A]/80 border border-white/[0.08] text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/[0.22] backdrop-blur-xl"
            />
          </div>
        </div>
      </div>

      {/* Notes Masonry / Dynamic Content Height Container */}
      {filteredNotes.length === 0 ? (
        <div className="py-20 text-center rounded-2xl bg-[#12141A]/50 border border-dashed border-white/[0.08] backdrop-blur-xl p-8 space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-zinc-500 mx-auto flex items-center justify-center">
            <FileText className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium text-zinc-200">Belum ada catatan ditemukan</p>
          <p className="text-xs text-zinc-500 max-w-sm mx-auto">
            {searchQuery
              ? 'Tidak ada catatan yang sesuai dengan kata kunci pencarian.'
              : 'Mulai tulis catatan baru untuk menyimpan ide, materi kajian, kutipan kitab, atau lampiran foto.'}
          </p>
          <button
            onClick={openCreateModal}
            className="px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Tulis Catatan Sekarang
          </button>
        </div>
      ) : pinnedNotes.length > 0 ? (
        <div className="space-y-8 animate-in fade-in duration-200">
          {/* Bagian DISEMATKAN */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 px-1">
              <span className="text-[11px] font-mono font-bold tracking-wider text-zinc-400 uppercase flex items-center gap-1.5">
                <Pin className="w-3.5 h-3.5 text-amber-400 fill-amber-400/20" />
                <span>Disematkan</span>
              </span>
              <span className="text-[10px] font-mono text-zinc-500 bg-white/[0.04] px-1.5 py-0.5 rounded border border-white/[0.06]">
                {pinnedNotes.length}
              </span>
            </div>
            {renderNotesGroup(pinnedNotes)}
          </section>

          {/* Bagian LAINNYA */}
          {otherNotes.length > 0 && (
            <section className="space-y-3 pt-2">
              <div className="flex items-center gap-2 px-1">
                <span className="text-[11px] font-mono font-bold tracking-wider text-zinc-400 uppercase">
                  Lainnya
                </span>
                <span className="text-[10px] font-mono text-zinc-500 bg-white/[0.04] px-1.5 py-0.5 rounded border border-white/[0.06]">
                  {otherNotes.length}
                </span>
              </div>
              {renderNotesGroup(otherNotes)}
            </section>
          )}
        </div>
      ) : (
        <div className="space-y-3 animate-in fade-in duration-200">
          {renderNotesGroup(otherNotes)}
        </div>
      )}

      {/* Image Zoom Lightbox Modal */}
      {previewImage && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-in fade-in duration-150"
            onClick={() => setPreviewImage(null)}
          >
            <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center">
              <button
                onClick={() => setPreviewImage(null)}
                className="absolute -top-10 right-0 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                title="Tutup"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={previewImage}
                alt="Pratinjau Gambar"
                className="max-w-full max-h-[85vh] object-contain rounded-2xl border border-white/10 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Modal: Tulis / Edit Catatan */}
      {modalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 backdrop-blur-md p-4 backdrop-enter">
            <div className="w-full max-w-xl bg-[#12141A]/95 border border-white/[0.12] rounded-2xl shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.1)] backdrop-blur-2xl overflow-hidden modal-enter flex flex-col max-h-[90vh]">
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-white/[0.02] shrink-0">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-amber-400" />
                  {editingNote ? 'Edit Catatan' : 'Tulis Catatan Baru'}
                </h3>
                <button
                  onClick={() => setModalOpen(false)}
                  className="p-1 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Judul Catatan <span className="text-[#FF6363]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Dokumen Kerja, Rencana Pribadi, Ide Fitur, Evaluasi..."
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    dir={isArabicText(formTitle) ? 'rtl' : 'auto'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-white/[0.24]"
                  />
                </div>

                {/* Kategori Catatan + Buat Kategori Baru */}
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Kategori Catatan <span className="text-[#FF6363]">*</span>
                  </label>
                  {!isCreatingNewCategory ? (
                    <div className="flex gap-2">
                      <select
                        value={formCategory}
                        onChange={(e) => {
                          const newCat = e.target.value;
                          setFormCategory(newCat);
                          // Otomatis sesuaikan warna aksen dengan default kategori
                          setFormColor(getDefaultColorForCategory(newCat));
                        }}
                        className="flex-1 px-3 py-2 rounded-xl bg-[#181A22] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                      >
                        {categories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setIsCreatingNewCategory(true)}
                        className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-amber-300 border border-white/[0.1] text-xs font-medium transition-colors shrink-0"
                      >
                        + Kategori Baru
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Nama kategori baru (contoh: Work, Personal, Ideas)..."
                        value={formNewCategoryInput}
                        onChange={(e) => {
                          setFormNewCategoryInput(e.target.value);
                          if (e.target.value.trim()) {
                            setFormColor(getDefaultColorForCategory(e.target.value.trim()));
                          }
                        }}
                        className="flex-1 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                      />
                      <button
                        type="button"
                        onClick={() => setIsCreatingNewCategory(false)}
                        className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-zinc-400 text-xs transition-colors shrink-0"
                      >
                        Pilih Yang Ada
                      </button>
                    </div>
                  )}
                </div>

                {/* Pilihan Warna Kategori / Aksen */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-amber-400" />
                      <span>Warna Aksen Kategori</span>
                    </label>
                    <span className="text-[11px] font-mono text-zinc-400 flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block shadow-sm"
                        style={{ backgroundColor: formColor }}
                      />
                      <span>{formColor}</span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                    {CURATED_PALETTE.map((presetColor) => {
                      const isSelected = formColor.toLowerCase() === presetColor.toLowerCase();
                      return (
                        <button
                          key={presetColor}
                          type="button"
                          onClick={() => setFormColor(presetColor)}
                          className={`w-7 h-7 rounded-lg transition-all flex items-center justify-center relative ${
                            isSelected
                              ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#12141A]'
                              : 'hover:scale-105 opacity-80 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: presetColor }}
                          title={presetColor}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => {
                        const targetCat = isCreatingNewCategory && formNewCategoryInput.trim()
                          ? formNewCategoryInput.trim()
                          : formCategory;
                        setFormColor(getDefaultColorForCategory(targetCat));
                      }}
                      className="ml-auto px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-[11px] text-zinc-300 border border-white/[0.08] transition-colors"
                    >
                      Reset ke Kategori
                    </button>
                  </div>
                </div>

                {/* Kaitkan dengan Project Terkait */}
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1 flex items-center gap-1.5">
                    <FolderKanban className="w-3.5 h-3.5 text-teal-400" />
                    <span>Kaitkan dengan Project Terkait (Opsional)</span>
                  </label>
                  <select
                    value={formProjectId}
                    onChange={(e) => setFormProjectId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#181A22] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-teal-500"
                  >
                    <option value="">-- Tidak dikaitkan ke project tertentu --</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.category})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Lampiran Gambar (URL atau Upload File) */}
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                      <span>Lampiran Gambar (Opsional)</span>
                    </span>
                    {formImageUrl && (
                      <button
                        type="button"
                        onClick={() => setFormImageUrl('')}
                        className="text-[10px] text-rose-400 hover:underline"
                      >
                        Hapus Foto
                      </button>
                    )}
                  </label>

                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="url"
                        placeholder="Tempel URL gambar (https://...)..."
                        value={formImageUrl}
                        onChange={(e) => setFormImageUrl(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/[0.24]"
                      />
                      <button
                        type="button"
                        disabled={isCompressingImage}
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-zinc-300 border border-white/[0.1] text-xs font-medium flex items-center gap-1.5 shrink-0 disabled:opacity-60 cursor-pointer"
                      >
                        {isCompressingImage ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF6363]" />
                            <span>Mengompresi...</span>
                          </>
                        ) : (
                          <>
                            <Upload className="w-3.5 h-3.5" />
                            <span>Upload File</span>
                          </>
                        )}
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleFileUpload}
                      />
                    </div>

                    {formImageUrl && (
                      <div className="relative rounded-xl overflow-hidden border border-white/10 max-h-40 bg-black/40">
                        <img
                          src={formImageUrl}
                          alt="Pratinjau"
                          className="w-full h-36 object-cover object-top"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Isi Catatan */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-zinc-300">
                      Isi Catatan / Dokumen <span className="text-[#FF6363]">*</span>
                    </label>
                    <span className="text-[10px] text-zinc-500 font-mono">
                      Mendukung tulisan Arab, bullet point (-), &amp; bold (**)
                    </span>
                  </div>
                  <textarea
                    rows={8}
                    required
                    placeholder="Tuliskan isi catatan lengkap... Panjang kartu di tampilan utama akan menyesuaikan panjang tulisan Anda tanpa terpotong."
                    value={formContent}
                    onChange={(e) => setFormContent(e.target.value)}
                    dir={isArabicText(formContent) ? 'rtl' : 'auto'}
                    className={`w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-white/[0.24] leading-relaxed font-sans ${
                      isArabicText(formContent) ? 'font-serif text-[15px] leading-loose' : ''
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Tag / Label (Pisahkan dengan koma)
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Work, Personal, Ideas, Meeting, Hadits, Fatihah"
                    value={formTags}
                    onChange={(e) => setFormTags(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-white/[0.24]"
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formIsPinned}
                      onChange={(e) => setFormIsPinned(e.target.checked)}
                      className="w-4 h-4 rounded text-amber-500 bg-white/[0.06] border-white/[0.15]"
                    />
                    <span className="text-xs font-medium text-zinc-200">
                      Sematkan catatan ini di posisi paling atas (Pin)
                    </span>
                  </label>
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
                    {editingNote ? 'Simpan Catatan' : 'Buat Catatan'}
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
