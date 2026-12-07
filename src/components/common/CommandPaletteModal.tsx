import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  LayoutDashboard,
  CheckSquare,
  BookOpenCheck,
  GraduationCap,
  FileText,
  FolderKanban,
  CalendarDays,
  Target,
  MessageSquare,
  Settings,
  Plus,
  ArrowRight,
  Sparkles,
  Zap,
  X,
  Clock,
  Wallet,
  Receipt,
  TrendingUp,
  TrendingDown,
  CornerDownLeft,
  Flame,
  ScrollText,
  Send,
  Signal,
  Sun,
  Moon,
} from 'lucide-react';
import {
  NavigationMenu,
  Task,
  KajianMudir,
  JadwalPelajaran,
  Note,
  Project,
  Goal,
  FinancialTransaction,
  FinancialDebt,
  Priority,
  TaskCategory,
  PaymentMethod,
} from '../../types';
import { ModalPortal } from './ModalPortal';
import { getTodayDateString, generateId } from '../../lib/utils';
import { ThemeMode } from '../../lib/theme';

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMenu: (menu: NavigationMenu, subMenu?: 'mutasi' | 'anggaran' | 'utang' | 'zakat') => void;
  onQuickAction: (actionType: 'task' | 'kajian' | 'pelajaran' | 'note' | 'project' | 'goal' | 'keuangan') => void;
  onOpenWhatsApp: () => void;
  onOpenSettings: (tab?: any) => void;
  tasks: Task[];
  kajianList: KajianMudir[];
  pelajaranList: JadwalPelajaran[];
  notes: Note[];
  projects: Project[];
  goals: Goal[];
  debts: FinancialDebt[];
  onSaveTask: (task: Task) => void;
  onToggleTask: (taskId: string) => void;
  onSaveNote: (note: Note) => void;
  onSaveTransaction: (tx: FinancialTransaction) => void;
  onSaveDebt: (debt: FinancialDebt) => void;
  onUpdateGoalProgress: (goalId: string, increment: number) => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  onSetTheme?: (theme: ThemeMode) => void;
}

interface CommandItem {
  id: string;
  title: string;
  subtitle?: string;
  category:
    | 'Quick Capture'
    | 'Aksi Cepat'
    | 'Navigasi'
    | 'Task & Agenda'
    | 'Goals & Target'
    | 'Kajian Mudir'
    | 'Dokumen'
    | 'Projects'
    | 'Utang & Piutang';
  icon: React.ElementType;
  badge?: string;
  badgeColor?: string;
  shortcut?: string;
  isInstantCapture?: boolean;
  action: () => void;
}

/**
 * Helper: Parse Indonesian nominal strings like "150rb", "150k", "2.5jt", "2,5juta", "500.000", "50000"
 */
function parseIndonesianAmount(rawStr: string): number | null {
  const cleaned = rawStr.trim().toLowerCase().replace(/^rp\.?\s*/, '');
  const match = cleaned.match(/^([\d.,]+)\s*(rb|ribu|k|jt|juta|m)?$/i);
  if (!match) return null;

  let numStr = match[1];
  const unit = (match[2] || '').toLowerCase();

  if (unit) {
    // Handle decimals like "2,5jt" or "2.5jt"
    numStr = numStr.replace(',', '.');
    const val = parseFloat(numStr);
    if (isNaN(val) || val <= 0) return null;
    if (unit === 'rb' || unit === 'ribu' || unit === 'k') return Math.round(val * 1_000);
    if (unit === 'jt' || unit === 'juta' || unit === 'm') return Math.round(val * 1_000_000);
    return Math.round(val);
  } else {
    // Pure digits or thousand separators like "150.000" or "150,000"
    const digitsOnly = numStr.replace(/[.,]/g, '');
    const val = parseInt(digitsOnly, 10);
    if (isNaN(val) || val <= 0) return null;
    return val;
  }
}

/**
 * Helper: Parse natural language date/time/priority/project from a task string
 */
function parseSmartTaskInput(
  rawText: string,
  projects: Project[]
): {
  cleanTitle: string;
  dueDate: string;
  dueTime?: string;
  priority: Priority;
  category: TaskCategory;
  project?: Project;
  dateLabel: string;
} {
  let text = rawText.trim();
  const today = new Date();
  let targetDate = new Date(today);
  let dateLabel = 'Hari Ini';
  let dueTime: string | undefined = undefined;
  let priority: Priority = 'medium';
  let category: TaskCategory = 'umum';
  let matchedProject: Project | undefined = undefined;

  // 1. Extract Priority tags (!urgent, !high, !penting, !low, !rendah)
  if (/\b(!urgent|!mendesak|#urgent|urgent|mendesak)\b/i.test(text)) {
    priority = 'urgent';
    text = text.replace(/\b(!urgent|!mendesak|#urgent)\b/gi, '').trim();
  } else if (/\b(!high|!tinggi|!penting|#penting)\b/i.test(text)) {
    priority = 'high';
    text = text.replace(/\b(!high|!tinggi|!penting|#penting)\b/gi, '').trim();
  } else if (/\b(!low|!rendah|#low)\b/i.test(text)) {
    priority = 'low';
    text = text.replace(/\b(!low|!rendah|#low)\b/gi, '').trim();
  }

  // 2. Extract Category tags (#ibadah, #kajian, #pelajaran, #rutin)
  if (/#ibadah\b/i.test(text)) {
    category = 'ibadah';
    text = text.replace(/#ibadah\b/gi, '').trim();
  } else if (/#kajian\b/i.test(text)) {
    category = 'kajian';
    text = text.replace(/#kajian\b/gi, '').trim();
  } else if (/#pelajaran\b/i.test(text)) {
    category = 'pelajaran';
    text = text.replace(/#pelajaran\b/gi, '').trim();
  } else if (/#rutin\b/i.test(text)) {
    category = 'rutin';
    text = text.replace(/#rutin\b/gi, '').trim();
  }

  // 3. Match #project slug against existing projects
  const hashMatches = text.match(/#([a-zA-Z0-9_-]+)/g);
  if (hashMatches && projects.length > 0) {
    for (const token of hashMatches) {
      const keyword = token.slice(1).toLowerCase();
      const found = projects.find(
        (p) =>
          p.title.toLowerCase().includes(keyword) ||
          p.category.toLowerCase().includes(keyword)
      );
      if (found) {
        matchedProject = found;
        category = 'project';
        text = text.replace(token, '').trim();
        break;
      }
    }
  }

  // 4. Extract Time (e.g. "jam 14:00", "pukul 08.30", "19:30", "jam 9 pagi", "jam 8 malam")
  const timeColonMatch = text.match(/\b(?:jam|pukul|pkl)?\s*([01]?\d|2[0-3])[:.]([0-5]\d)\s*(?:wib)?\b/i);
  if (timeColonMatch) {
    const hh = String(timeColonMatch[1]).padStart(2, '0');
    const mm = timeColonMatch[2];
    dueTime = `${hh}:${mm}`;
    text = text.replace(timeColonMatch[0], '').trim();
  } else {
    const timeSimpleMatch = text.match(/\b(?:jam|pukul|pkl)\s*(\d{1,2})(?:\s*(pagi|siang|sore|malam))?\b/i);
    if (timeSimpleMatch) {
      let hour = parseInt(timeSimpleMatch[1], 10);
      const meridiem = (timeSimpleMatch[2] || '').toLowerCase();
      if ((meridiem === 'siang' || meridiem === 'sore' || meridiem === 'malam') && hour < 12) {
        hour += 12;
      } else if (meridiem === 'pagi' && hour === 12) {
        hour = 0;
      }
      if (hour >= 0 && hour <= 23) {
        dueTime = `${String(hour).padStart(2, '0')}:00`;
        text = text.replace(timeSimpleMatch[0], '').trim();
      }
    }
  }

  // 5. Extract Relative Date ("hari ini", "besok", "lusa", or day name "senin".."sabtu"/"ahad")
  if (/\b(lusa)\b/i.test(text)) {
    targetDate.setDate(today.getDate() + 2);
    dateLabel = 'Lusa';
    text = text.replace(/\b(lusa)\b/gi, '').trim();
  } else if (/\b(besok|esok)\b/i.test(text)) {
    targetDate.setDate(today.getDate() + 1);
    dateLabel = 'Besok';
    text = text.replace(/\b(besok|esok)\b/gi, '').trim();
  } else if (/\b(hari ini)\b/i.test(text)) {
    dateLabel = 'Hari Ini';
    text = text.replace(/\b(hari ini)\b/gi, '').trim();
  } else {
    const dayMap: Record<string, number> = {
      ahad: 0,
      minggu: 0,
      senin: 1,
      selasa: 2,
      rabu: 3,
      kamis: 4,
      jumat: 5,
      sabtu: 6,
    };
    const dayRegex = /\b(?:hari\s+)?(ahad|minggu|senin|selasa|rabu|kamis|jumat|sabtu)\b/i;
    const dayMatch = text.match(dayRegex);
    if (dayMatch) {
      const targetDay = dayMap[dayMatch[1].toLowerCase()];
      const currentDay = today.getDay();
      let diff = (targetDay - currentDay + 7) % 7;
      if (diff === 0) diff = 7;
      targetDate.setDate(today.getDate() + diff);
      dateLabel = dayMatch[1].charAt(0).toUpperCase() + dayMatch[1].slice(1).toLowerCase();
      text = text.replace(dayMatch[0], '').trim();
    }
  }

  const yyyy = targetDate.getFullYear();
  const mm = String(targetDate.getMonth() + 1).padStart(2, '0');
  const dd = String(targetDate.getDate()).padStart(2, '0');
  const dueDate = `${yyyy}-${mm}-${dd}`;

  const cleanTitle = text.replace(/\s{2,}/g, ' ').trim() || rawText.trim();

  return {
    cleanTitle,
    dueDate,
    dueTime,
    priority,
    category,
    project: matchedProject,
    dateLabel,
  };
}

/**
 * Helper: Parse natural language financial transaction or debt
 */
function parseSmartFinanceInput(rawInput: string): {
  mode: 'expense' | 'income' | 'utang' | 'piutang';
  amount: number;
  title: string;
  category: string;
  paymentMethod: PaymentMethod;
  personName?: string;
} | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  let mode: 'expense' | 'income' | 'utang' | 'piutang' | null = null;
  let rest = trimmed;

  // Detect explicit prefixes
  if (/^(\+|masuk|pemasukan|terima|in)\s+/i.test(trimmed)) {
    mode = 'income';
    rest = trimmed.replace(/^(\+|masuk|pemasukan|terima|in)\s+/i, '').trim();
  } else if (/^(-|keluar|pengeluaran|beli|bayar|out|tx)\s+/i.test(trimmed)) {
    const prefixMatch = trimmed.match(/^(-|keluar|pengeluaran|beli|bayar|out|tx)\s+/i);
    const prefixWord = prefixMatch ? prefixMatch[1].toLowerCase() : '';
    mode = 'expense';
    // Keep "Beli" or "Bayar" in the title if user typed "beli ..." or "bayar ..."
    if (prefixWord === 'beli' || prefixWord === 'bayar') {
      rest = trimmed;
    } else {
      rest = trimmed.replace(/^(-|keluar|pengeluaran|out|tx)\s+/i, '').trim();
    }
  } else if (/^(utang|hutang)\s+/i.test(trimmed)) {
    mode = 'utang';
    rest = trimmed.replace(/^(utang|hutang)\s+/i, '').trim();
  } else if (/^(piutang|pinjamkan)\s+/i.test(trimmed)) {
    mode = 'piutang';
    rest = trimmed.replace(/^(piutang|pinjamkan)\s+/i, '').trim();
  }

  // Find nominal token inside `rest` (e.g. "150rb", "2.5jt", "75k", "50000")
  const tokens = rest.split(/\s+/);
  let foundAmount: number | null = null;
  let amountTokenIndex = -1;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    // Only parse pure numbers if >= 500 or if they have unit (rb/k/jt) or if mode is already detected
    const hasUnit = /(rb|ribu|k|jt|juta|m)$/i.test(token);
    const parsed = parseIndonesianAmount(token);
    if (parsed !== null && (hasUnit || (mode !== null && parsed >= 100) || parsed >= 1000)) {
      foundAmount = parsed;
      amountTokenIndex = i;
      break;
    }
  }

  if (!foundAmount || amountTokenIndex === -1) return null;

  // If no explicit prefix was used, only trigger smart finance if there is a clear nominal unit (rb/k/jt) and descriptive words
  if (!mode) {
    const hasUnit = /(rb|ribu|k|jt|juta)$/i.test(tokens[amountTokenIndex]);
    if (!hasUnit || tokens.length < 2) return null;
    mode = 'expense';
  }

  const remainingTokens = tokens.filter((_, idx) => idx !== amountTokenIndex);
  let descText = remainingTokens.join(' ').trim();

  // Detect payment method keywords
  let paymentMethod: PaymentMethod = 'Tunai / Kas';
  if (/\b(qris|gopay|ovo|dana|shopeepay|ewallet)\b/i.test(descText)) {
    paymentMethod = 'E-Wallet / QRIS';
  } else if (/\b(transfer|tf|bank|bsi|bca|mandiri|bri)\b/i.test(descText)) {
    paymentMethod = 'Bank Syariah / Transfer';
  }

  if (!descText) {
    descText =
      mode === 'income'
        ? 'Pemasukan Kas'
        : mode === 'utang'
        ? 'Utang Baru'
        : mode === 'piutang'
        ? 'Piutang Baru'
        : 'Pengeluaran Kas';
  }

  // Auto-categorize
  let category = mode === 'income' ? 'Operasional / Syahriyah' : 'Operasional Markaz';
  if (/\b(makan|minum|kopi|konsumsi|snack|nasi|dapur|beras|galon)\b/i.test(descText)) {
    category = 'Konsumsi & Dapur';
  } else if (/\b(listrik|air|wifi|internet|token|pulsa|sewa|kebersihan)\b/i.test(descText)) {
    category = 'Utilitas & Fasilitas';
  } else if (/\b(kitab|buku|atk|spidol|kertas|fotokopi|cetak)\b/i.test(descText)) {
    category = 'Pendidikan & Kitab';
  } else if (/\b(infaq|sedekah|zakat|wakaf|donasi|santunan)\b/i.test(descText)) {
    category = mode === 'income' ? 'Infaq & Donasi Masuk' : 'Sosial & Dakwah';
  } else if (/\b(bensin|tol|transport|parkir|grab|gojek|tiket|safar)\b/i.test(descText)) {
    category = 'Transportasi & Safar';
  } else if (/\b(gaji|honor|mukafaah|insentif|syahriyah)\b/i.test(descText)) {
    category = mode === 'income' ? 'Syahriyah & SPP' : 'Mukafaah Asatidz';
  }

  const capitalizedTitle = descText.charAt(0).toUpperCase() + descText.slice(1);

  return {
    mode,
    amount: foundAmount,
    title: capitalizedTitle,
    category,
    paymentMethod,
    personName: mode === 'utang' || mode === 'piutang' ? capitalizedTitle : undefined,
  };
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  onSelectMenu,
  onQuickAction,
  onOpenWhatsApp,
  onOpenSettings,
  tasks,
  kajianList,
  pelajaranList,
  notes,
  projects,
  goals,
  debts,
  onSaveTask,
  onToggleTask,
  onSaveNote,
  onSaveTransaction,
  onSaveDebt,
  onUpdateGoalProgress,
  theme = 'dark',
  onToggleTheme,
  onSetTheme,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeSyntaxHint, setActiveSyntaxHint] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setActiveSyntaxHint(null);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Apply quick syntax prefix chip into input
  const applyPrefixTemplate = (prefix: string, hint: string) => {
    setQuery(prefix);
    setActiveSyntaxHint(hint);
    setSelectedIndex(0);
    inputRef.current?.focus();
  };

  // Build Smart Quick Capture Items dynamically from `query`
  const smartCaptureItems: CommandItem[] = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return [];

    const results: CommandItem[] = [];
    const todayStr = getTodayDateString();

    // 1. Check Note Quick Capture: "note: ...", "catatan: ...", "n: ...", "ide: ..."
    const notePrefixMatch = trimmed.match(/^(?:note|catatan|ide|n)\s*[:\-]\s*(.+)$/i);
    if (notePrefixMatch) {
      const rawNote = notePrefixMatch[1].trim();
      const parts = rawNote.split('|').map((s) => s.trim());
      let title = parts[0] || 'Catatan Cepat';
      let content = parts.slice(1).join('\n\n') || parts[0];

      // Check #project in note
      let matchedProj: Project | undefined;
      const hashMatches = title.match(/#([a-zA-Z0-9_-]+)/g);
      if (hashMatches && projects.length > 0) {
        for (const token of hashMatches) {
          const kw = token.slice(1).toLowerCase();
          const found = projects.find((p) => p.title.toLowerCase().includes(kw));
          if (found) {
            matchedProj = found;
            title = title.replace(token, '').trim();
            break;
          }
        }
      }

      results.push({
        id: 'smart-capture-note-prefix',
        title: `Simpan Catatan: "${title}"`,
        subtitle: `${matchedProj ? `Project: ${matchedProj.title} • ` : ''}Kategori: Catatan Cepat • Tekan Enter untuk simpan instan`,
        category: 'Quick Capture',
        icon: FileText,
        badge: 'Instan Note',
        badgeColor: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
        shortcut: '↵',
        isInstantCapture: true,
        action: () => {
          const newNote: Note = {
            id: generateId(),
            title: title || 'Catatan Cepat',
            content,
            category: matchedProj ? matchedProj.category : 'Catatan Eksekutif',
            tags: ['QuickCapture'],
            is_pinned: false,
            project_id: matchedProj?.id,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          onSaveNote(newNote);
          onClose();
        },
      });
    }

    // 2. Check Finance / Debt Quick Capture ("keluar 150rb ...", "+ 2jt ...", "beli ...", "utang ...", etc.)
    const parsedFinance = parseSmartFinanceInput(trimmed);
    if (parsedFinance) {
      const formattedRp = `Rp ${parsedFinance.amount.toLocaleString('id-ID')}`;
      if (parsedFinance.mode === 'expense' || parsedFinance.mode === 'income') {
        const isIncome = parsedFinance.mode === 'income';
        results.push({
          id: 'smart-capture-finance',
          title: `Catat ${isIncome ? 'Pemasukan' : 'Pengeluaran'}: ${parsedFinance.title} (${formattedRp})`,
          subtitle: `Kategori: ${parsedFinance.category} • Kas: ${parsedFinance.paymentMethod} • Hari Ini`,
          category: 'Quick Capture',
          icon: isIncome ? TrendingUp : TrendingDown,
          badge: isIncome ? `+ ${formattedRp}` : `- ${formattedRp}`,
          badgeColor: isIncome
            ? 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30'
            : 'text-rose-400 bg-rose-500/15 border-rose-500/30',
          shortcut: '↵',
          isInstantCapture: true,
          action: () => {
            const newTx: FinancialTransaction = {
              id: generateId(),
              title: parsedFinance.title,
              amount: parsedFinance.amount,
              type: parsedFinance.mode as 'income' | 'expense',
              category: parsedFinance.category,
              payment_method: parsedFinance.paymentMethod,
              date: todayStr,
              notes: 'Dicatat instan melalui Quick Capture Bar (⌘K)',
              created_at: new Date().toISOString(),
            };
            onSaveTransaction(newTx);
            onClose();
          },
        });
      } else {
        const isUtang = parsedFinance.mode === 'utang';
        results.push({
          id: 'smart-capture-debt',
          title: `Catat ${isUtang ? 'Utang (Kewajiban Bayar)' : 'Piutang (Hak Tagih)'}: ${parsedFinance.title} (${formattedRp})`,
          subtitle: `Nominal: ${formattedRp} • Status: Belum Lunas • Tersimpan di Daftar Utang & Piutang`,
          category: 'Quick Capture',
          icon: Receipt,
          badge: isUtang ? `Utang ${formattedRp}` : `Piutang ${formattedRp}`,
          badgeColor: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
          shortcut: '↵',
          isInstantCapture: true,
          action: () => {
            const newDebt: FinancialDebt = {
              id: generateId(),
              title: parsedFinance.title,
              person_name: parsedFinance.personName || parsedFinance.title,
              type: parsedFinance.mode as 'utang' | 'piutang',
              amount: parsedFinance.amount,
              remaining_amount: parsedFinance.amount,
              created_date: todayStr,
              status: 'unpaid',
              payment_method: parsedFinance.paymentMethod,
              notes: 'Dicatat instan melalui Quick Capture Bar (⌘K)',
              created_at: new Date().toISOString(),
            };
            onSaveDebt(newDebt);
            onClose();
          },
        });
      }
    }

    // 3. Check Explicit Task Prefix ("task: ...", "t: ...", "todo: ...") OR fallback smart task capture
    const taskPrefixMatch = trimmed.match(/^(?:task|todo|tugas|t)\s*[:\-]\s*(.+)$/i);
    const rawTaskCandidate = taskPrefixMatch ? taskPrefixMatch[1].trim() : trimmed;

    if (rawTaskCandidate.length >= 2 && !notePrefixMatch) {
      const parsedTask = parseSmartTaskInput(rawTaskCandidate, projects);
      const priorityLabel =
        parsedTask.priority === 'urgent'
          ? 'URGENT'
          : parsedTask.priority === 'high'
          ? 'HIGH'
          : parsedTask.priority === 'low'
          ? 'LOW'
          : 'MEDIUM';

      results.push({
        id: 'smart-capture-task',
        title: `Tambah Task: "${parsedTask.cleanTitle}"`,
        subtitle: `Tenggat: ${parsedTask.dateLabel} (${parsedTask.dueDate})${
          parsedTask.dueTime ? ` pukul ${parsedTask.dueTime} WIB` : ''
        } • Prioritas: ${priorityLabel}${
          parsedTask.project ? ` • Project: ${parsedTask.project.title}` : ''
        }`,
        category: 'Quick Capture',
        icon: Zap,
        badge: `${parsedTask.dateLabel}${parsedTask.dueTime ? ' ' + parsedTask.dueTime : ''}`,
        badgeColor:
          parsedTask.priority === 'urgent' || parsedTask.priority === 'high'
            ? 'text-[#FF6363] bg-[#FF6363]/15 border-[#FF6363]/30'
            : 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
        shortcut: '↵',
        isInstantCapture: true,
        action: () => {
          const newTask: Task = {
            id: generateId(),
            title: parsedTask.cleanTitle,
            completed: false,
            due_date: parsedTask.dueDate,
            due_time: parsedTask.dueTime,
            priority: parsedTask.priority,
            category: parsedTask.category,
            project_id: parsedTask.project?.id,
            is_daily_routine: parsedTask.category === 'rutin',
            is_kajian_mudir_auto: false,
            created_at: new Date().toISOString(),
          };
          onSaveTask(newTask);
          onClose();
        },
      });
    }

    // 4. Secondary Instant Note option if user didn't use prefix
    if (!notePrefixMatch && !taskPrefixMatch && !parsedFinance && trimmed.length >= 3) {
      results.push({
        id: 'smart-capture-note-fallback',
        title: `Simpan sebagai Catatan Cepat: "${trimmed}"`,
        subtitle: 'Simpan langsung ke menu Notes & Dokumen tanpa berpindah halaman',
        category: 'Quick Capture',
        icon: FileText,
        badge: 'Quick Note',
        badgeColor: 'text-sky-400 bg-sky-500/15 border-sky-500/30',
        isInstantCapture: true,
        action: () => {
          const newNote: Note = {
            id: generateId(),
            title: trimmed.length > 60 ? trimmed.slice(0, 60) + '...' : trimmed,
            content: trimmed,
            category: 'Catatan Cepat',
            tags: ['QuickCapture'],
            is_pinned: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          onSaveNote(newNote);
          onClose();
        },
      });
    }

    return results;
  }, [query, projects, onSaveNote, onSaveTransaction, onSaveDebt, onSaveTask, onClose]);

  // Base static items
  const baseItems: CommandItem[] = [
    // Aksi Cepat
    {
      id: 'action-task',
      title: 'Buka Menu & Buat Task Baru',
      subtitle: 'Tambahkan tugas harian atau deadline prioritas',
      category: 'Aksi Cepat',
      icon: Plus,
      shortcut: 'N',
      action: () => {
        onQuickAction('task');
        onClose();
      },
    },
    {
      id: 'action-kajian',
      title: 'Jadwalkan Kajian Mudir Baru',
      subtitle: 'Atur sesi tausiyah, kitab rujukan & evaluasi 21:00',
      category: 'Aksi Cepat',
      icon: BookOpenCheck,
      shortcut: 'K',
      action: () => {
        onQuickAction('kajian');
        onClose();
      },
    },
    {
      id: 'action-wa',
      title: 'Buka WhatsApp Executive Gateway',
      subtitle: 'Kirim briefing subuh 04:00, reminder & monitor gateway',
      category: 'Aksi Cepat',
      icon: MessageSquare,
      badge: 'WA Gateway',
      shortcut: 'W',
      action: () => {
        onOpenWhatsApp();
        onClose();
      },
    },
    {
      id: 'action-telegram',
      title: 'Buka Pengaturan Telegram Bot & Webhook',
      subtitle: 'Konfigurasi Bot Token, Chat ID, & webhook perintah /tugas',
      category: 'Aksi Cepat',
      icon: Send,
      badge: 'Telegram',
      shortcut: 'T',
      action: () => {
        onOpenSettings('telegram');
        onClose();
      },
    },
    {
      id: 'action-note',
      title: 'Buat Catatan / Dokumen Baru',
      subtitle: 'Tulis ringkasan meeting, tausiyah, atau riset',
      category: 'Aksi Cepat',
      icon: FileText,
      shortcut: 'D',
      action: () => {
        onQuickAction('note');
        onClose();
      },
    },
    {
      id: 'action-settings',
      title: 'Buka Pengaturan Sistem & Database',
      subtitle: 'Konfigurasi Supabase, diagnostik skema, & integrasi',
      category: 'Aksi Cepat',
      icon: Settings,
      shortcut: ',',
      action: () => {
        onOpenSettings();
        onClose();
      },
    },
    {
      id: 'action-theme-toggle',
      title: theme === 'dark' ? 'Ganti Tema ke Mode Terang (Light Mode)' : 'Ganti Tema ke Mode Gelap (Dark Mode)',
      subtitle: theme === 'dark' ? 'Beralih ke tampilan warna terang, jernih & nyaman di siang hari' : 'Beralih ke tampilan warna gelap (Raycast Dark)',
      category: 'Aksi Cepat',
      icon: theme === 'dark' ? Sun : Moon,
      badge: theme === 'dark' ? 'Light Mode' : 'Dark Mode',
      badgeColor: theme === 'dark' ? 'text-amber-400 bg-amber-500/15 border-amber-500/30' : 'text-indigo-400 bg-indigo-500/15 border-indigo-500/30',
      action: () => {
        if (onToggleTheme) onToggleTheme();
        else if (onSetTheme) onSetTheme(theme === 'dark' ? 'light' : 'dark');
        onClose();
      },
    },

    // Navigasi
    {
      id: 'nav-overview',
      title: 'Buka Overview Markaz',
      subtitle: 'Pusat ringkasan eksekutif & irama harian',
      category: 'Navigasi',
      icon: LayoutDashboard,
      shortcut: '1',
      action: () => {
        onSelectMenu('overview');
        onClose();
      },
    },
    {
      id: 'nav-tasks',
      title: 'Buka Task & Todos',
      subtitle: 'Kelola seluruh daftar aktivitas & tugas mudir',
      category: 'Navigasi',
      icon: CheckSquare,
      shortcut: '2',
      action: () => {
        onSelectMenu('tasks');
        onClose();
      },
    },
    {
      id: 'nav-kajian',
      title: 'Buka Jadwal Kajian Mudir',
      subtitle: 'Kelola silabus, presensi & arsip materi',
      category: 'Navigasi',
      icon: BookOpenCheck,
      shortcut: '3',
      action: () => {
        onSelectMenu('kajian');
        onClose();
      },
    },
    {
      id: 'nav-pelajaran',
      title: 'Buka Jadwal Pelajaran',
      subtitle: 'Jadwal halaqah tahfidz & KBM santri',
      category: 'Navigasi',
      icon: GraduationCap,
      shortcut: '4',
      action: () => {
        onSelectMenu('pelajaran');
        onClose();
      },
    },
    {
      id: 'nav-notes',
      title: 'Buka Notes & Dokumen',
      subtitle: 'Arsip notulensi, riset, dan panduan',
      category: 'Navigasi',
      icon: FileText,
      shortcut: '5',
      action: () => {
        onSelectMenu('notes');
        onClose();
      },
    },
    {
      id: 'nav-projects',
      title: 'Buka Projects & Inisiatif',
      subtitle: 'Pencapaian milestone & roadmap',
      category: 'Navigasi',
      icon: FolderKanban,
      shortcut: '6',
      action: () => {
        onSelectMenu('projects');
        onClose();
      },
    },
    {
      id: 'nav-calendar',
      title: 'Buka Kalender Terpadu',
      subtitle: 'Tampilan kalender lebar seluruh agenda',
      category: 'Navigasi',
      icon: CalendarDays,
      shortcut: '7',
      action: () => {
        onSelectMenu('calendar');
        onClose();
      },
    },
    {
      id: 'nav-goals',
      title: 'Buka Goals & Target',
      subtitle: 'Disiplin ibadah & capaian terukur',
      category: 'Navigasi',
      icon: Target,
      shortcut: '8',
      action: () => {
        onSelectMenu('goals');
        onClose();
      },
    },
    {
      id: 'nav-keuangan',
      title: 'Buka Keuangan & Kas',
      subtitle: 'Catat pemasukan, pengeluaran, pos anggaran & kalkulator zakat 2,5%',
      category: 'Navigasi',
      icon: Wallet,
      shortcut: '9',
      action: () => {
        onSelectMenu('keuangan', 'mutasi');
        onClose();
      },
    },
    {
      id: 'nav-keuangan-utang',
      title: 'Buka Daftar Utang & Piutang',
      subtitle: 'Pantau kewajiban bayar & hak tagih dana tempo',
      category: 'Navigasi',
      icon: Receipt,
      action: () => {
        onSelectMenu('keuangan', 'utang');
        onClose();
      },
    },
    {
      id: 'nav-khutbah',
      title: 'Buka Bank Khutbah & Materi Dakwah',
      subtitle: 'Bank naskah khutbah jumat, kultum subuh & teleprompter mode mimbar',
      category: 'Navigasi',
      icon: ScrollText,
      shortcut: '11',
      action: () => {
        onSelectMenu('khutbah');
        onClose();
      },
    },
    {
      id: 'nav-mobile-network',
      title: 'Buka Mobile Network & SIM Card',
      subtitle: 'Pantau sisa kuota data internet, sisa pulsa, & kartu seluler realtime',
      category: 'Navigasi',
      icon: Signal,
      shortcut: '12',
      action: () => {
        onSelectMenu('mobile_network');
        onClose();
      },
    },
  ];

  // Dynamic Interactive Data Items (Toggle Tasks, Increment Goals, Search Notes/Projects/Debts)
  const dataItems: CommandItem[] = [
    ...tasks.slice(0, 25).map((t) => ({
      id: `task-${t.id}`,
      title: `${t.completed ? 'Batalkan Selesai:' : 'Tandai Selesai:'} ${t.title}`,
      subtitle: `${t.priority.toUpperCase()} • ${t.due_date || 'Fleksibel'}${
        t.due_time ? ' ' + t.due_time : ''
      } • Tekan Enter untuk ${t.completed ? 'buka kembali' : 'ceklis selesai instan'}`,
      category: 'Task & Agenda' as const,
      icon: CheckSquare,
      badge: t.completed ? 'Selesai ✓' : 'Pending',
      badgeColor: t.completed
        ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
        : 'text-amber-400 bg-amber-500/10 border-amber-500/20',
      action: () => {
        onToggleTask(t.id);
        onClose();
      },
    })),
    ...goals.map((g) => ({
      id: `goal-${g.id}`,
      title: `Update Progres Target: ${g.title}`,
      subtitle: `Progres saat ini: ${g.current_value}/${g.target_value} ${
        g.unit || ''
      } • Tekan Enter untuk +1 progres instan`,
      category: 'Goals & Target' as const,
      icon: Flame,
      badge: `${g.current_value}/${g.target_value} ${g.unit || ''}`,
      badgeColor: g.completed
        ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
        : 'text-teal-400 bg-teal-500/10 border-teal-500/20',
      action: () => {
        onUpdateGoalProgress(g.id, 1);
        onClose();
      },
    })),
    ...kajianList.map((k) => ({
      id: `kajian-${k.id}`,
      title: k.title,
      subtitle: `Pemateri: ${k.mudir_name} • ${k.time_start}-${k.time_end} WIB (${k.location})`,
      category: 'Kajian Mudir' as const,
      icon: BookOpenCheck,
      badge: `${k.notes_history?.length || 0} Catatan`,
      action: () => {
        onSelectMenu('kajian');
        onClose();
      },
    })),
    ...projects.map((p) => ({
      id: `project-${p.id}`,
      title: p.title,
      subtitle: `${p.category} • Status: ${p.status.replace('_', ' ').toUpperCase()}`,
      category: 'Projects' as const,
      icon: FolderKanban,
      badge: `${p.milestones?.filter((m) => m.completed).length || 0}/${p.milestones?.length || 0} Milestone`,
      action: () => {
        onSelectMenu('projects');
        onClose();
      },
    })),
    ...notes.slice(0, 15).map((n) => ({
      id: `note-${n.id}`,
      title: n.title,
      subtitle: n.category || 'Dokumen',
      category: 'Dokumen' as const,
      icon: FileText,
      badge: n.tags?.join(', '),
      action: () => {
        onSelectMenu('notes');
        onClose();
      },
    })),
    ...debts
      .filter((d) => d.status !== 'paid')
      .map((d) => ({
        id: `debt-${d.id}`,
        title: `${d.type === 'utang' ? 'Utang' : 'Piutang'}: ${d.person_name} (${d.title})`,
        subtitle: `Sisa: Rp ${(d.remaining_amount ?? d.amount).toLocaleString('id-ID')}${
          d.due_date ? ` • Jatuh Tempo: ${d.due_date}` : ''
        }`,
        category: 'Utang & Piutang' as const,
        icon: Receipt,
        badge: d.type === 'utang' ? 'Wajib Bayar' : 'Hak Tagih',
        action: () => {
          onSelectMenu('keuangan', 'utang');
          onClose();
        },
      })),
  ];

  const allSearchableItems = [...baseItems, ...dataItems];

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return baseItems;

    const matchedExisting = allSearchableItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle?.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );

    return [...smartCaptureItems, ...matchedExisting];
  }, [query, smartCaptureItems, allSearchableItems]);

  // Keyboard navigation inside command palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev < filteredItems.length - 1 ? prev + 1 : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : filteredItems.length - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredItems[selectedIndex]) {
          filteredItems[selectedIndex].action();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredItems, selectedIndex, onClose]);

  // Scroll selected item into view
  useEffect(() => {
    if (listRef.current) {
      const selectedEl = listRef.current.children[selectedIndex] as HTMLElement;
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-150"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="w-full max-w-2xl h-[540px] max-h-[85vh] bg-[#12141A]/95 border border-white/[0.12] rounded-2xl shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.12)] backdrop-blur-2xl overflow-hidden flex flex-col modal-enter">
          {/* Raycast Command Input Header */}
          <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08] bg-[#161822]/60">
            <div className="w-7 h-7 rounded-lg bg-[#FF6363]/15 border border-[#FF6363]/30 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-[#FF6363]" />
            </div>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedIndex(0);
              }}
              placeholder="Ketik perintah, 'Rapat besok 09:00 !urgent', 'keluar 150rb konsumsi', atau 'note: ...'"
              className="w-full bg-transparent text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none font-sans"
            />
            {query && (
              <button
                onClick={() => {
                  setQuery('');
                  setActiveSyntaxHint(null);
                  inputRef.current?.focus();
                }}
                className="p-1 text-zinc-400 hover:text-zinc-200 rounded-md hover:bg-white/[0.06]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <span className="raycast-kbd shrink-0">ESC</span>
          </div>

          {/* Interactive Smart Syntax Bar */}
          <div className="px-4 py-2 border-b border-white/[0.06] bg-[#101218] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mr-1 shrink-0">
              Quick Capture:
            </span>
            <button
              type="button"
              onClick={() =>
                applyPrefixTemplate(
                  'task: ',
                  'Contoh: "task: Evaluasi Kurikulum besok jam 09:00 !urgent #pendidikan"'
                )
              }
              className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] text-[11px] text-zinc-300 flex items-center gap-1 shrink-0 transition-colors"
            >
              <Zap className="w-3 h-3 text-emerald-400" />
              <span>Task Pintar</span>
            </button>
            <button
              type="button"
              onClick={() =>
                applyPrefixTemplate(
                  'keluar 150rb ',
                  'Contoh: "keluar 150rb Beli kitab & spidol qris" atau "beli konsumsi 75rb"'
                )
              }
              className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] text-[11px] text-zinc-300 flex items-center gap-1 shrink-0 transition-colors"
            >
              <TrendingDown className="w-3 h-3 text-rose-400" />
              <span>Pengeluaran</span>
            </button>
            <button
              type="button"
              onClick={() =>
                applyPrefixTemplate(
                  'masuk 1jt ',
                  'Contoh: "masuk 1jt Infaq donatur transfer" atau "+ 500rb Syahriyah"'
                )
              }
              className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] text-[11px] text-zinc-300 flex items-center gap-1 shrink-0 transition-colors"
            >
              <TrendingUp className="w-3 h-3 text-emerald-400" />
              <span>Pemasukan</span>
            </button>
            <button
              type="button"
              onClick={() =>
                applyPrefixTemplate(
                  'utang 500rb ',
                  'Contoh: "utang 500rb Toko Kitab Al-Falah" atau "piutang 300rb Ust. Ahmad"'
                )
              }
              className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] text-[11px] text-zinc-300 flex items-center gap-1 shrink-0 transition-colors"
            >
              <Receipt className="w-3 h-3 text-amber-400" />
              <span>Utang/Piutang</span>
            </button>
            <button
              type="button"
              onClick={() =>
                applyPrefixTemplate(
                  'note: ',
                  'Contoh: "note: Notulensi Rapat Mudir | Pembahasan target tahfidz semester genap"'
                )
              }
              className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] text-[11px] text-zinc-300 flex items-center gap-1 shrink-0 transition-colors"
            >
              <FileText className="w-3 h-3 text-sky-400" />
              <span>Catatan Instan</span>
            </button>
          </div>

          {activeSyntaxHint && (
            <div className="px-4 py-1.5 bg-[#FF6363]/10 border-b border-[#FF6363]/20 text-[11px] text-zinc-300 flex items-center justify-between">
              <span>💡 {activeSyntaxHint}</span>
              <button
                type="button"
                onClick={() => setActiveSyntaxHint(null)}
                className="text-zinc-400 hover:text-white ml-2"
              >
                &times;
              </button>
            </div>
          )}

          {/* Command Items List */}
          <div ref={listRef} className="p-2 overflow-y-auto space-y-1 flex-1">
            {filteredItems.length > 0 ? (
              filteredItems.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.action}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 transition-all ${
                      item.isInstantCapture
                        ? isSelected
                          ? 'bg-gradient-to-r from-[#FF6363]/20 via-[#FF6363]/10 to-white/[0.06] text-white border border-[#FF6363]/40 shadow-[0_4px_20px_rgba(255,99,99,0.15)]'
                          : 'bg-white/[0.03] text-zinc-200 border border-white/[0.08] hover:bg-white/[0.06]'
                        : isSelected
                        ? 'bg-white/[0.08] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]'
                        : 'text-zinc-300 hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          item.isInstantCapture
                            ? 'bg-[#FF6363]/20 text-[#FF6363] border border-[#FF6363]/40'
                            : isSelected
                            ? 'bg-[#FF6363]/20 text-[#FF6363] border border-[#FF6363]/30'
                            : 'bg-white/[0.05] text-zinc-400 border border-white/[0.08]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-100 truncate flex items-center gap-2">
                          <span className="truncate">{item.title}</span>
                          {item.badge && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded-md border font-medium shrink-0 ${
                                item.badgeColor ||
                                'text-zinc-300 bg-white/[0.05] border-white/[0.1]'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </div>
                        {item.subtitle && (
                          <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                            {item.subtitle}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[10px] font-medium ${
                          item.isInstantCapture ? 'text-[#FF6363]' : 'text-zinc-500'
                        }`}
                      >
                        {item.category}
                      </span>
                      {item.shortcut && <span className="raycast-kbd">{item.shortcut}</span>}
                      {isSelected &&
                        (item.isInstantCapture ? (
                          <CornerDownLeft className="w-3.5 h-3.5 text-[#FF6363]" />
                        ) : (
                          <ArrowRight className="w-3.5 h-3.5 text-[#FF6363]" />
                        ))}
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="py-12 text-center text-zinc-500 text-xs">
                Tidak ada perintah atau agenda yang cocok dengan &quot;{query}&quot;
              </div>
            )}
          </div>

          {/* Raycast Footer Bar */}
          <div className="px-4 py-2.5 border-t border-white/[0.08] bg-[#0E1015]/90 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <span className="raycast-kbd">↑</span>
                <span className="raycast-kbd">↓</span>
                <span>Pilih</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="raycast-kbd">↵</span>
                <span>Eksekusi Instan</span>
              </span>
              <span className="hidden sm:inline-block text-zinc-600">|</span>
              <span className="hidden sm:inline-block text-[10px] text-zinc-400">
                Mendukung deteksi otomatis: <strong className="text-zinc-300">besok</strong>,{' '}
                <strong className="text-zinc-300">jam 09:00</strong>,{' '}
                <strong className="text-zinc-300">!urgent</strong>,{' '}
                <strong className="text-zinc-300">150rb</strong>,{' '}
                <strong className="text-zinc-300">#project</strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="text-[10px] text-zinc-400 font-mono">Smart Capture Engine</span>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
