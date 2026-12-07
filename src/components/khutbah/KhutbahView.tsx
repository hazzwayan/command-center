import React, { useState, useMemo, useEffect } from 'react';
import {
  ScrollText,
  Plus,
  Search,
  BookOpen,
  Clock,
  MapPin,
  Sparkles,
  Star,
  Copy,
  Check,
  Edit2,
  Trash2,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  RotateCcw,
  Share2,
  CheckCircle2,
  Bookmark,
  Users,
  Tag,
  X,
  ChevronDown,
  ChevronUp,
  FileText,
  Volume2,
  Calendar,
  Layers,
  Award,
} from 'lucide-react';
import { KhutbahItem, KhutbahCategory } from '../../types';
import { generateId, getTodayDateString } from '../../lib/utils';

interface KhutbahViewProps {
  khutbahList: KhutbahItem[];
  onSaveKhutbah: (item: KhutbahItem) => void;
  onDeleteKhutbah: (id: string) => void;
  onNotify?: (message: string, type?: 'success' | 'info' | 'alert') => void;
}

const CATEGORY_CONFIG: Record<
  KhutbahCategory,
  { label: string; badgeClass: string; borderClass: string; icon: any }
> = {
  khutbah_jumat: {
    label: "Khutbah Jum'at",
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    borderClass: 'border-emerald-500/20',
    icon: ScrollText,
  },
  kultum_subuh: {
    label: 'Kultum Subuh',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    borderClass: 'border-amber-500/20',
    icon: Clock,
  },
  kajian_tematik: {
    label: 'Kajian Tematik',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    borderClass: 'border-indigo-500/20',
    icon: BookOpen,
  },
  ceramah_umum: {
    label: 'Ceramah Umum',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    borderClass: 'border-sky-500/20',
    icon: Users,
  },
  tazkiyah: {
    label: 'Tazkiyatun Nufus',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    borderClass: 'border-rose-500/20',
    icon: Award,
  },
};

const DEFAULT_ARABIC_OPENING = `إِنَّ الْحَمْدَ لِلَّهِ نَحْمَدُهُ وَنَسْتَعِيْنُهُ وَنَسْتَغْفِرُهُ، وَنَعُوْذُ بِاللهِ مِنْ شُرُوْرِ أَنْفُسِنَا وَمِنْ سَيِّئَاتِ أَعْمَالِنَا، مَنْ يَهْدِهِ اللهُ فَلَا مُضِلَّ لَهُ وَمَنْ يُضْلِلْ فَلَا هَادِيَ لَهُ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيْكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُوْلُهُ. يَا أَيُّهَا الَّذِينَ آمَنُوا اتَّقُوا اللَّهَ حَقَّ تُقَاتِهِ وَلَا تَمُوتُنَّ إِلَّا وَأَنتُم مُّسْلِمُونَ.`;

const DEFAULT_KHUTBAH_DUA = `اَلْحَمْدُ لِلَّهِ وَكَفَى، وَالصَّلَاةُ وَالسَّلَامُ عَلَى نَبِيِّهِ الْمُصْطَفَى، وَعَلَى آلِهِ وَأَصْحَابِهِ أَهْلِ الصِّدْقِ وَالْوَفَا. أَمَّا بَعْدُ:\n\nإِنَّ اللَّهَ وَمَلَائِكَتَهُ يُصَلُّونَ عَلَى النَّبِيِّ يَا أَيُّهَا الَّذِينَ آمَنُوا صَلُّوا عَلَيْهِ وَسَلِّمُوا تَسْلِيمًا.\n\nاَللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ.\n\nاَللَّهُمَّ اغْفِرْ لِلْمُسْلِمِيْنَ وَالْمُسْلِمَاتِ وَالْمُؤْمِنِيْنَ وَالْمُؤْمِنَاتِ الأَحْيَاءِ مِنْهُمْ وَالأَمْوَاتِ. رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ.`;

export const KhutbahView: React.FC<KhutbahViewProps> = ({
  khutbahList,
  onSaveKhutbah,
  onDeleteKhutbah,
  onNotify,
}) => {
  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<KhutbahCategory | 'all'>('all');
  const [filterFavoritesOnly, setFilterFavoritesOnly] = useState(false);

  // Modal State for Add / Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KhutbahItem | null>(null);

  // Mode Mimbar (Teleprompter / Fullscreen Reader)
  const [mimbarItem, setMimbarItem] = useState<KhutbahItem | null>(null);
  const [mimbarFontSize, setMimbarFontSize] = useState<number>(18);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  // AI Outline & Full Manuscript Generator Modal (Rumaysho & Abu Zakariya Sutrisno Style)
  const [aiGeneratorOpen, setAiGeneratorOpen] = useState(false);
  const [aiThemePrompt, setAiThemePrompt] = useState('');
  const [aiCategory, setAiCategory] = useState<KhutbahCategory>('khutbah_jumat');
  const [aiStyle, setAiStyle] = useState<'gabungan' | 'rumaysho' | 'abu_zakariya'>('gabungan');
  const [aiDepth, setAiDepth] = useState<'panjang' | 'standar' | 'singkat'>('panjang');
  const [aiTargetAudience, setAiTargetAudience] = useState('Santri & Jamaah Umum');
  const [aiDuration, setAiDuration] = useState(20);
  const [aiAdditionalNotes, setAiAdditionalNotes] = useState('');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiStatusStep, setAiStatusStep] = useState('');

  // Copied indicator
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Form State
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<KhutbahCategory>('khutbah_jumat');
  const [formTheme, setFormTheme] = useState('');
  const [formTargetAudience, setFormTargetAudience] = useState('Santri & Jamaah Umum');
  const [formDuration, setFormDuration] = useState(15);
  const [formArabicOpening, setFormArabicOpening] = useState(DEFAULT_ARABIC_OPENING);
  const [formKeyVerses, setFormKeyVerses] = useState('');
  const [formKeyHadiths, setFormKeyHadiths] = useState('');
  const [formOutlineText, setFormOutlineText] = useState('');
  const [formFullContent, setFormFullContent] = useState('');
  const [formKhutbahDua, setFormKhutbahDua] = useState(DEFAULT_KHUTBAH_DUA);
  const [formNotes, setFormNotes] = useState('');
  const [formTags, setFormTags] = useState('');
  const [formDeliveredLocation, setFormDeliveredLocation] = useState('');
  const [formLastDeliveredDate, setFormLastDeliveredDate] = useState('');
  const [formDeliveryCount, setFormDeliveryCount] = useState(0);
  const [formFavorite, setFormFavorite] = useState(false);

  // Filtered Khutbah List
  const filteredList = useMemo(() => {
    return khutbahList.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (filterFavoritesOnly && !item.favorite) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const inTitle = item.title?.toLowerCase().includes(q);
        const inTheme = item.theme?.toLowerCase().includes(q);
        const inVerses = item.key_verses?.toLowerCase().includes(q);
        const inHadiths = item.key_hadiths?.toLowerCase().includes(q);
        const inContent = item.full_content?.toLowerCase().includes(q);
        const inLocation = item.delivered_location?.toLowerCase().includes(q);
        const inTags = (item.tags || []).some((t) => t.toLowerCase().includes(q));
        return inTitle || inTheme || inVerses || inHadiths || inContent || inLocation || inTags;
      }
      return true;
    });
  }, [khutbahList, selectedCategory, filterFavoritesOnly, searchQuery]);

  // Statistics
  const stats = useMemo(() => {
    const total = khutbahList.length;
    const jumat = khutbahList.filter((k) => k.category === 'khutbah_jumat').length;
    const kultum = khutbahList.filter((k) => k.category === 'kultum_subuh').length;
    const tematik = khutbahList.filter((k) => k.category === 'kajian_tematik').length;
    const favs = khutbahList.filter((k) => k.favorite).length;
    return { total, jumat, kultum, tematik, favs };
  }, [khutbahList]);

  // Teleprompter Stopwatch Effect
  useEffect(() => {
    let interval: any = null;
    if (isTimerRunning && mimbarItem) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, mimbarItem]);

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // Open Add Modal
  const handleOpenAddModal = () => {
    setEditingItem(null);
    setFormTitle('');
    setFormCategory('khutbah_jumat');
    setFormTheme('Aqidah & Akhlak');
    setFormTargetAudience('Santri & Jamaah Umum');
    setFormDuration(15);
    setFormArabicOpening(DEFAULT_ARABIC_OPENING);
    setFormKeyVerses('');
    setFormKeyHadiths('');
    setFormOutlineText('1. Muqaddimah & Wasiat Taqwa\n2. Urgensi Tema Pembahasan\n3. Dalil Naqli dari Al-Qur\'an & Sunnah\n4. Kiat Pengamalan Praktis Harian\n5. Penutup Khutbah Pertama');
    setFormFullContent('');
    setFormKhutbahDua(DEFAULT_KHUTBAH_DUA);
    setFormNotes('');
    setFormTags('Khutbah, Taqwa, Tazkiyah');
    setFormDeliveredLocation('');
    setFormLastDeliveredDate('');
    setFormDeliveryCount(0);
    setFormFavorite(false);
    setModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (item: KhutbahItem) => {
    setEditingItem(item);
    setFormTitle(item.title || '');
    setFormCategory(item.category || 'khutbah_jumat');
    setFormTheme(item.theme || '');
    setFormTargetAudience(item.target_audience || 'Santri & Jamaah Umum');
    setFormDuration(item.duration_minutes || 15);
    setFormArabicOpening(item.arabic_opening || DEFAULT_ARABIC_OPENING);
    setFormKeyVerses(item.key_verses || '');
    setFormKeyHadiths(item.key_hadiths || '');
    setFormOutlineText((item.outline || []).join('\n'));
    setFormFullContent(item.full_content || '');
    setFormKhutbahDua(item.khutbah_dua || DEFAULT_KHUTBAH_DUA);
    setFormNotes(item.notes || '');
    setFormTags((item.tags || []).join(', '));
    setFormDeliveredLocation(item.delivered_location || '');
    setFormLastDeliveredDate(item.last_delivered_date || '');
    setFormDeliveryCount(item.delivery_count || 0);
    setFormFavorite(Boolean(item.favorite));
    setModalOpen(true);
  };

  // Save Naskah
  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      alert('Judul materi khutbah tidak boleh kosong.');
      return;
    }

    const outlineArray = formOutlineText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const tagsArray = formTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const itemToSave: KhutbahItem = {
      id: editingItem ? editingItem.id : `khb_${Date.now()}_${generateId().slice(0, 5)}`,
      title: formTitle.trim(),
      category: formCategory,
      theme: formTheme.trim() || 'Umum',
      target_audience: formTargetAudience.trim() || 'Umum',
      duration_minutes: Number(formDuration) || 15,
      arabic_opening: formArabicOpening.trim(),
      key_verses: formKeyVerses.trim(),
      key_hadiths: formKeyHadiths.trim(),
      outline: outlineArray,
      full_content: formFullContent.trim(),
      khutbah_dua: formCategory === 'khutbah_jumat' ? formKhutbahDua.trim() : undefined,
      notes: formNotes.trim(),
      tags: tagsArray,
      delivered_location: formDeliveredLocation.trim() || undefined,
      last_delivered_date: formLastDeliveredDate || undefined,
      delivery_count: Number(formDeliveryCount) || 0,
      favorite: formFavorite,
      created_at: editingItem ? editingItem.created_at : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    onSaveKhutbah(itemToSave);
    setModalOpen(false);
    if (onNotify) {
      onNotify(`Naskah "${itemToSave.title}" berhasil disimpan!`, 'success');
    }
  };

  // Toggle Favorite
  const handleToggleFavorite = (item: KhutbahItem) => {
    const updated: KhutbahItem = {
      ...item,
      favorite: !item.favorite,
      updated_at: new Date().toISOString(),
    };
    onSaveKhutbah(updated);
  };

  // Mark Delivered Today
  const handleMarkDeliveredToday = (item: KhutbahItem) => {
    const today = getTodayDateString();
    const loc = prompt('Nama Masjid / Majelis tempat khutbah dibawakan:', item.delivered_location || 'Masjid Pesantren');
    if (loc === null) return; // cancelled

    const updated: KhutbahItem = {
      ...item,
      last_delivered_date: today,
      delivered_location: loc.trim() || item.delivered_location || 'Masjid Pesantren',
      delivery_count: (item.delivery_count || 0) + 1,
      updated_at: new Date().toISOString(),
    };
    onSaveKhutbah(updated);
    if (onNotify) {
      onNotify(`Riwayat pembawaan khutbah dicatat untuk tanggal ${today}!`, 'success');
    }
  };

  // Copy Full Khutbah Text
  const handleCopyKhutbah = (item: KhutbahItem) => {
    const parts = [
      `📖 *${item.title.toUpperCase()}*`,
      `🏷️ Kategori: ${CATEGORY_CONFIG[item.category]?.label || item.category}`,
      `🎯 Tema: ${item.theme}`,
      `⏱️ Estimasi Durasi: ${item.duration_minutes || 15} Menit`,
      ``,
    ];

    if (item.arabic_opening) {
      parts.push(`*MUQADDIMAH ARAB:*`, item.arabic_opening, ``);
    }
    if (item.key_verses) {
      parts.push(`*AYAT RUJUKAN:*`, item.key_verses, ``);
    }
    if (item.key_hadiths) {
      parts.push(`*HADITS RUJUKAN:*`, item.key_hadiths, ``);
    }
    if (item.outline && item.outline.length > 0) {
      parts.push(`*KERANGKA PEMBAHASAN:*`);
      item.outline.forEach((o, i) => parts.push(`${i + 1}. ${o}`));
      parts.push(``);
    }
    if (item.full_content) {
      parts.push(`*ISI NASKAH:*`, item.full_content, ``);
    }
    if (item.khutbah_dua && item.category === 'khutbah_jumat') {
      parts.push(`*KHUTBAH KEDUA & DOA:*`, item.khutbah_dua, ``);
    }

    navigator.clipboard.writeText(parts.join('\n')).then(() => {
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2500);
      if (onNotify) {
        onNotify('Naskah khutbah berhasil disalin ke clipboard!', 'info');
      }
    });
  };

  // AI Deep Sermon Generator (Modeled on Rumaysho.com & AbuZakariyaSutrisno.com)
  const handleGenerateAiOutline = async () => {
    if (!aiThemePrompt.trim()) {
      alert('Masukkan tema atau masalah yang ingin disusunkan naskah khutbah.');
      return;
    }

    setIsGeneratingAi(true);
    setAiStatusStep('Mengkaji rujukan ilmiah Rumaysho.com & AbuZakariyaSutrisno.com...');

    const stepTimer1 = setTimeout(() => {
      setAiStatusStep('Menyusun Khutbatul Hajah & mengompilasi dalil Al-Qur\'an serta Hadits shahih berharakat...');
    }, 2500);

    const stepTimer2 = setTimeout(() => {
      setAiStatusStep('Menguraikan naskah khutbah pertama secara panjang, utuh, dan berbobot ilmiah...');
    }, 6000);

    const stepTimer3 = setTimeout(() => {
      setAiStatusStep('Menyempurnakan khutbah kedua, shalawat, dan doa penutup kaum mukminin...');
    }, 11000);

    try {
      const res = await fetch('/api/khutbah/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          theme: aiThemePrompt.trim(),
          category: aiCategory,
          style: aiStyle,
          duration: Number(aiDuration) || 20,
          target_audience: aiTargetAudience.trim() || 'Santri & Jamaah Umum',
          depth: aiDepth,
          additional_notes: aiAdditionalNotes.trim(),
        }),
      });

      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      clearTimeout(stepTimer3);

      let resultData: any = null;
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          resultData = json.data;
        }
      }

      if (!resultData || !resultData.title) {
        throw new Error('Gagal menerima struktur materi dari generator server.');
      }

      // Pre-fill Edit / Create Form with the comprehensive, full-length sermon
      setEditingItem(null);
      setFormTitle(resultData.title || `Khutbah: ${aiThemePrompt.trim()}`);
      setFormCategory(aiCategory);
      setFormTheme(resultData.theme || aiThemePrompt.trim());
      setFormTargetAudience(resultData.target_audience || aiTargetAudience);
      setFormDuration(Number(resultData.duration_minutes) || aiDuration);
      setFormArabicOpening(resultData.arabic_opening || DEFAULT_ARABIC_OPENING);
      setFormKeyVerses(resultData.key_verses || '');
      setFormKeyHadiths(resultData.key_hadiths || '');
      setFormOutlineText(
        Array.isArray(resultData.outline)
          ? resultData.outline.join('\n')
          : (resultData.outline || '')
      );
      setFormFullContent(resultData.full_content || '');
      setFormKhutbahDua(resultData.khutbah_dua || DEFAULT_KHUTBAH_DUA);
      setFormNotes(
        resultData.notes ||
        `Disusun dengan acuan Manhaj Ilmiah Rumaysho.com & AbuZakariyaSutrisno.com (${aiStyle === 'rumaysho' ? 'Gaya Rumaysho' : aiStyle === 'abu_zakariya' ? 'Gaya Abu Zakariya Sutrisno' : 'Sinergi Rumaysho & Abu Zakariya'}). Estimasi panjang: ${resultData.estimated_word_count || '~1.800'} kata.`
      );
      setFormTags(
        Array.isArray(resultData.tags)
          ? resultData.tags.join(', ')
          : (resultData.tags || 'Khutbah Jumat, Sunnah, Tazkiyah')
      );
      setFormDeliveredLocation('');
      setFormLastDeliveredDate('');
      setFormDeliveryCount(0);
      setFormFavorite(false);

      setAiGeneratorOpen(false);
      setModalOpen(true);
      if (onNotify) {
        onNotify('Naskah materi khutbah panjang & utuh berhasil digenerate! Silakan tinjau dan simpan.', 'success');
      }
    } catch (err: any) {
      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      clearTimeout(stepTimer3);
      alert('Gagal menyusun naskah khutbah: ' + (err?.message || 'Terjadi kesalahan'));
    } finally {
      setIsGeneratingAi(false);
      setAiStatusStep('');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header & Hero Title */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.15)]">
              <ScrollText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
                <span>Bank Khutbah & Materi Dakwah</span>
                <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {stats.total} Naskah
                </span>
              </h1>
              <p className="text-xs text-zinc-400 mt-0.5">
                Penyimpanan terpadu naskah Khutbah Jum'at, Kultum Subuh, Kajian Tematik & Mode Mimbar Teleprompter.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setAiGeneratorOpen(true)}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 text-xs font-semibold transition-all shadow-sm active:scale-[0.98] cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-purple-400" />
            <span>Generator AI</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:brightness-110 text-white text-xs font-semibold shadow-lg shadow-emerald-950/40 transition-all active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Naskah Baru</span>
          </button>
        </div>
      </div>

      {/* Quick Statistics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-[#161822]/80 border border-white/[0.06] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">Khutbah Jum'at</span>
            <div className="text-lg font-bold font-mono text-emerald-400 mt-0.5">{stats.jumat}</div>
          </div>
          <ScrollText className="w-5 h-5 text-emerald-400/40" />
        </div>

        <div className="p-3.5 rounded-xl bg-[#161822]/80 border border-white/[0.06] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">Kultum Subuh</span>
            <div className="text-lg font-bold font-mono text-amber-400 mt-0.5">{stats.kultum}</div>
          </div>
          <Clock className="w-5 h-5 text-amber-400/40" />
        </div>

        <div className="p-3.5 rounded-xl bg-[#161822]/80 border border-white/[0.06] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">Kajian Tematik</span>
            <div className="text-lg font-bold font-mono text-indigo-400 mt-0.5">{stats.tematik}</div>
          </div>
          <BookOpen className="w-5 h-5 text-indigo-400/40" />
        </div>

        <div className="p-3.5 rounded-xl bg-[#161822]/80 border border-white/[0.06] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">Naskah Favorit</span>
            <div className="text-lg font-bold font-mono text-yellow-400 mt-0.5">{stats.favs}</div>
          </div>
          <Star className="w-5 h-5 text-yellow-400/40 fill-yellow-400/20" />
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-3 rounded-xl bg-[#12141c]/90 border border-white/[0.06]">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari naskah, tema, dalil ayat, hadits, atau lokasi masjid..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 rounded-lg bg-[#0E1015] border border-white/[0.08] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/60"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'text-zinc-400 hover:text-zinc-200 bg-white/[0.02] border border-transparent'
            }`}
          >
            Semua ({khutbahList.length})
          </button>

          {(Object.keys(CATEGORY_CONFIG) as KhutbahCategory[]).map((cat) => {
            const count = khutbahList.filter((k) => k.category === cat).length;
            const cfg = CATEGORY_CONFIG[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-zinc-400 hover:text-zinc-200 bg-white/[0.02] border border-transparent'
                }`}
              >
                {cfg.label} ({count})
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setFilterFavoritesOnly(!filterFavoritesOnly)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
              filterFavoritesOnly
                ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/40'
                : 'text-zinc-400 hover:text-zinc-200 bg-white/[0.02] border border-transparent'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${filterFavoritesOnly ? 'fill-yellow-400' : ''}`} />
            <span>Favorit</span>
          </button>
        </div>
      </div>

      {/* Main List of Khutbah Naskah */}
      {filteredList.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#141620]/60 border border-dashed border-white/[0.1] text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mx-auto">
            <ScrollText className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-white">Tidak ada naskah khutbah yang cocok</h3>
          <p className="text-xs text-zinc-400 max-w-sm mx-auto">
            {searchQuery
              ? `Tidak ditemukan naskah dengan kata kunci "${searchQuery}". Coba ganti filter pencarian.`
              : 'Belum ada materi dakwah di kategori ini. Anda dapat membuat naskah baru atau meminta bantuan AI untuk menyusun kerangka materi.'}
          </p>
          <div className="pt-2 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-all cursor-pointer"
            >
              Tambah Naskah Pertama
            </button>
            <button
              type="button"
              onClick={() => setAiGeneratorOpen(true)}
              className="px-4 py-2 rounded-xl bg-purple-600/30 hover:bg-purple-600/40 border border-purple-500/40 text-purple-200 text-xs font-semibold transition-all cursor-pointer"
            >
              Gunakan Generator AI
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredList.map((item) => {
            const catConfig = CATEGORY_CONFIG[item.category] || CATEGORY_CONFIG.khutbah_jumat;
            const CategoryIcon = catConfig.icon;

            return (
              <div
                key={item.id}
                className="p-5 rounded-2xl bg-[#161822]/85 border border-white/[0.08] hover:border-emerald-500/30 transition-all flex flex-col justify-between group shadow-sm hover:shadow-lg hover:shadow-black/40 relative overflow-hidden"
              >
                {/* Top Row: Category, Theme, Duration, Favorite */}
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold font-mono border ${catConfig.badgeClass} flex items-center gap-1`}>
                        <CategoryIcon className="w-3 h-3" />
                        <span>{catConfig.label}</span>
                      </span>

                      {item.theme && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-white/[0.04] text-zinc-300 border border-white/[0.08]">
                          {item.theme}
                        </span>
                      )}

                      {item.duration_minutes && (
                        <span className="text-[10px] text-zinc-400 font-mono flex items-center gap-1">
                          <Clock className="w-3 h-3 text-zinc-500" />
                          <span>~{item.duration_minutes} Mnt</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(item)}
                      className="text-zinc-500 hover:text-yellow-400 transition-colors p-1 cursor-pointer"
                      title={item.favorite ? 'Hapus dari favorit' : 'Tandai sebagai favorit'}
                    >
                      <Star
                        className={`w-4 h-4 ${
                          item.favorite ? 'text-yellow-400 fill-yellow-400' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {/* Title */}
                  <h3 className="text-base font-bold text-white group-hover:text-emerald-300 transition-colors tracking-tight line-clamp-2 mb-2">
                    {item.title}
                  </h3>

                  {/* Key Verses or Hadiths Preview */}
                  {(item.key_verses || item.key_hadiths) && (
                    <div className="mb-3 p-3 rounded-xl bg-[#0F1117] border border-white/[0.06] space-y-1.5">
                      {item.key_verses && (
                        <div className="text-[11px] text-emerald-300 font-sans line-clamp-2">
                          <span className="text-emerald-500 font-semibold">Ayat: </span>
                          <span className="italic">{item.key_verses}</span>
                        </div>
                      )}
                      {item.key_hadiths && (
                        <div className="text-[11px] text-amber-300 font-sans line-clamp-2">
                          <span className="text-amber-500 font-semibold">Hadits: </span>
                          <span className="italic">{item.key_hadiths}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Outline Snippet */}
                  {item.outline && item.outline.length > 0 && (
                    <div className="mb-3 space-y-1">
                      <span className="text-[10px] font-mono uppercase text-zinc-500">Kerangka Poin:</span>
                      <ul className="text-xs text-zinc-300 space-y-1 pl-1">
                        {item.outline.slice(0, 3).map((point, idx) => (
                          <li key={idx} className="flex items-start gap-1.5 text-[11px] text-zinc-300 line-clamp-1">
                            <span className="text-emerald-400 font-mono font-bold">{idx + 1}.</span>
                            <span>{point}</span>
                          </li>
                        ))}
                        {item.outline.length > 3 && (
                          <li className="text-[10px] text-zinc-500 font-mono pl-3">
                            +{item.outline.length - 3} poin kerangka lainnya...
                          </li>
                        )}
                      </ul>
                    </div>
                  )}

                  {/* Tags */}
                  {item.tags && item.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 mb-3">
                      {item.tags.map((t, i) => (
                        <span key={i} className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/[0.03] text-zinc-400 border border-white/[0.06]">
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Bottom Row: Delivery Tracking & Action Buttons */}
                <div className="pt-3 border-t border-white/[0.06] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  {/* Delivery Info */}
                  <div className="text-[11px] text-zinc-400 space-y-0.5">
                    {item.last_delivered_date ? (
                      <div className="flex items-center gap-1.5 text-zinc-300">
                        <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                        <span className="line-clamp-1">
                          Dibawakan di <b>{item.delivered_location || 'Masjid'}</b> ({item.last_delivered_date})
                        </span>
                      </div>
                    ) : (
                      <div className="text-zinc-500 text-[10px]">Belum tercatat dibawakan</div>
                    )}
                    <div className="text-[10px] text-zinc-500">
                      Total dibawakan: <b className="text-zinc-300">{item.delivery_count || 0}x</b>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
                    <button
                      type="button"
                      onClick={() => setMimbarItem(item)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                      title="Buka Mode Mimbar / Teleprompter"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>Mode Mimbar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMarkDeliveredToday(item)}
                      className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-emerald-400 border border-white/[0.06] transition-colors cursor-pointer"
                      title="Catat telah dibawakan hari ini"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyKhutbah(item)}
                      className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white border border-white/[0.06] transition-colors cursor-pointer"
                      title="Salin Naskah Lengkap"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(item)}
                      className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-sky-400 border border-white/[0.06] transition-colors cursor-pointer"
                      title="Edit Naskah"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Yakin ingin menghapus naskah "${item.title}"?`)) {
                          onDeleteKhutbah(item.id);
                        }
                      }}
                      className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 border border-white/[0.06] transition-colors cursor-pointer"
                      title="Hapus Naskah"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================ */}
      {/* MODE MIMBAR / TELEPROMPTER FULLSCREEN MODAL                  */}
      {/* ============================================================ */}
      {mimbarItem && (
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col justify-between overflow-hidden animate-fadeIn">
          {/* Top Mimbar Control Bar */}
          <header className="p-4 sm:px-6 bg-[#0B0C10] border-b border-white/[0.1] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold border ${CATEGORY_CONFIG[mimbarItem.category]?.badgeClass}`}>
                {CATEGORY_CONFIG[mimbarItem.category]?.label}
              </span>
              <h2 className="text-sm sm:text-base font-bold text-white truncate max-w-xs sm:max-w-md">
                {mimbarItem.title}
              </h2>
            </div>

            {/* Stopwatch Timer & Font Size Controls */}
            <div className="flex items-center gap-3">
              {/* Stopwatch */}
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-emerald-500/30 text-emerald-400 font-mono text-sm font-bold shadow-inner">
                <Clock className="w-4 h-4" />
                <span>{formatTimer(timerSeconds)}</span>
                <button
                  type="button"
                  onClick={() => setIsTimerRunning(!isTimerRunning)}
                  className="p-1 hover:text-white transition-colors cursor-pointer"
                  title={isTimerRunning ? 'Jeda waktu' : 'Mulai waktu khutbah'}
                >
                  {isTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsTimerRunning(false);
                    setTimerSeconds(0);
                  }}
                  className="p-1 hover:text-white transition-colors cursor-pointer"
                  title="Reset stopwatch"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-zinc-500 hover:text-zinc-300" />
                </button>
              </div>

              {/* Font Sizer */}
              <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 border border-white/[0.1] text-xs">
                <button
                  type="button"
                  onClick={() => setMimbarFontSize((s) => Math.max(14, s - 2))}
                  className="px-2 py-0.5 rounded hover:bg-white/[0.1] text-zinc-300 cursor-pointer font-bold"
                  title="Kecilkan teks"
                >
                  A-
                </button>
                <span className="text-[10px] text-zinc-500 font-mono px-1">{mimbarFontSize}px</span>
                <button
                  type="button"
                  onClick={() => setMimbarFontSize((s) => Math.min(32, s + 2))}
                  className="px-2 py-0.5 rounded hover:bg-white/[0.1] text-zinc-300 cursor-pointer font-bold"
                  title="Besarkan teks"
                >
                  A+
                </button>
              </div>

              {/* Close Fullscreen */}
              <button
                type="button"
                onClick={() => {
                  setMimbarItem(null);
                  setIsTimerRunning(false);
                }}
                className="p-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300 transition-colors cursor-pointer"
                title="Tutup Mode Mimbar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </header>

          {/* Reading Body Area */}
          <main className="flex-1 overflow-y-auto px-4 sm:px-12 md:px-24 py-8 max-w-5xl mx-auto w-full space-y-8 select-text">
            {/* Title & Meta in reader */}
            <div className="text-center border-b border-white/[0.1] pb-6 space-y-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                {mimbarItem.title}
              </h1>
              <div className="text-xs sm:text-sm text-emerald-400 font-medium">
                Tema: {mimbarItem.theme} • Target: {mimbarItem.target_audience || 'Umum'}
              </div>
            </div>

            {/* Action Bar in Reader */}
            <div className="flex flex-wrap items-center justify-center gap-2 -mt-2">
              <button
                type="button"
                onClick={() => handleCopyKhutbah(mimbarItem)}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600/30 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Seluruh Naskah (Khutbah 1, 2 & Doa)</span>
              </button>

              {mimbarItem.full_content && (
                <button
                  type="button"
                  onClick={() => {
                    const text1 = `${mimbarItem.arabic_opening ? mimbarItem.arabic_opening + '\n\n' : ''}${mimbarItem.full_content}`;
                    navigator.clipboard.writeText(text1);
                    if (onNotify) onNotify('Khutbah pertama berhasil disalin!', 'info');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-zinc-300 text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Salin Khutbah Pertama</span>
                </button>
              )}

              {mimbarItem.khutbah_dua && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(mimbarItem.khutbah_dua || '');
                    if (onNotify) onNotify('Khutbah kedua & doa berhasil disalin!', 'info');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-amber-400" />
                  <span>Salin Khutbah Kedua & Doa</span>
                </button>
              )}
            </div>

            {/* Arabic Opening */}
            {mimbarItem.arabic_opening && (
              <section className="p-6 rounded-2xl bg-[#12141c] border border-emerald-500/25 shadow-lg space-y-3">
                <span className="text-xs font-mono uppercase tracking-wider text-emerald-400 font-bold block">
                  مقدمة الخطبة (Muqaddimah Khutbah)
                </span>
                <div
                  className="text-right leading-loose font-serif text-white/95"
                  style={{ fontSize: `${mimbarFontSize + 4}px`, lineHeight: 2.2 }}
                  dir="rtl"
                >
                  {mimbarItem.arabic_opening}
                </div>
              </section>
            )}

            {/* Dalil Ayat & Hadits Box */}
            {(mimbarItem.key_verses || mimbarItem.key_hadiths) && (
              <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {mimbarItem.key_verses && (
                  <div className="p-5 rounded-2xl bg-emerald-950/20 border border-emerald-500/30 space-y-2">
                    <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                      Ayat Al-Qur'an Rujukan:
                    </span>
                    <p
                      className="text-zinc-200 leading-relaxed font-sans"
                      style={{ fontSize: `${mimbarFontSize - 2}px` }}
                    >
                      {mimbarItem.key_verses}
                    </p>
                  </div>
                )}

                {mimbarItem.key_hadiths && (
                  <div className="p-5 rounded-2xl bg-amber-950/20 border border-amber-500/30 space-y-2">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                      Hadits Shahih Rujukan:
                    </span>
                    <p
                      className="text-zinc-200 leading-relaxed font-sans"
                      style={{ fontSize: `${mimbarFontSize - 2}px` }}
                    >
                      {mimbarItem.key_hadiths}
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* Outline Points */}
            {mimbarItem.outline && mimbarItem.outline.length > 0 && (
              <section className="p-6 rounded-2xl bg-[#161822] border border-white/[0.08] space-y-3">
                <span className="text-xs font-mono uppercase tracking-wider text-sky-400 font-bold block">
                  Kerangka Poin Inti Khutbah:
                </span>
                <div className="space-y-2">
                  {mimbarItem.outline.map((point, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.04]"
                      style={{ fontSize: `${mimbarFontSize}px` }}
                    >
                      <span className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 font-mono font-bold flex items-center justify-center shrink-0 text-xs">
                        {idx + 1}
                      </span>
                      <span className="text-zinc-100 font-medium leading-relaxed">{point}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Full Content (Khutbah Pertama) */}
            {mimbarItem.full_content && (
              <section className="p-6 rounded-2xl bg-[#0E1015] border border-white/[0.08] space-y-4">
                <span className="text-xs font-mono uppercase tracking-wider text-emerald-400 font-bold block">
                  Uraian Naskah (Khutbah Pertama):
                </span>
                <div
                  className="text-zinc-200 whitespace-pre-wrap leading-relaxed font-sans"
                  style={{ fontSize: `${mimbarFontSize}px`, lineHeight: 1.8 }}
                >
                  {mimbarItem.full_content}
                </div>
              </section>
            )}

            {/* Khutbah Kedua & Doa */}
            {mimbarItem.khutbah_dua && mimbarItem.category === 'khutbah_jumat' && (
              <section className="p-6 rounded-2xl bg-[#12141c] border border-amber-500/25 space-y-4">
                <span className="text-xs font-mono uppercase tracking-wider text-amber-400 font-bold block">
                  الخطبة الثانية والدعاء (Khutbah Kedua & Doa Penutup):
                </span>
                <div
                  className="text-right leading-loose font-serif text-white/95"
                  style={{ fontSize: `${mimbarFontSize + 2}px`, lineHeight: 2.2 }}
                  dir="rtl"
                >
                  {mimbarItem.khutbah_dua}
                </div>
              </section>
            )}
          </main>

          {/* Bottom Bar in Mimbar Mode */}
          <footer className="p-3 bg-[#0B0C10] border-t border-white/[0.1] text-center text-xs text-zinc-500 flex items-center justify-between px-6">
            <span>Mode Mimbar Aktif</span>
            <span className="font-mono text-zinc-400">Tekan ESC atau tombol silang untuk kembali</span>
            <button
              type="button"
              onClick={() => handleMarkDeliveredToday(mimbarItem)}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Selesai & Catat Khutbah</span>
            </button>
          </footer>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL ADD / EDIT KHUTBAH NASKAH                              */}
      {/* ============================================================ */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-fadeIn">
          <div className="w-full max-w-3xl bg-[#12141c] border border-white/[0.12] rounded-2xl shadow-2xl overflow-hidden my-6">
            <header className="p-4 sm:p-5 border-b border-white/[0.08] flex items-center justify-between bg-[#161822]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                  <ScrollText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    {editingItem ? 'Edit Naskah Materi Khutbah' : 'Tambah Naskah Khutbah / Materi Dakwah'}
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Lengkapi dalil, muqaddimah arab, kerangka materi, dan catatan pembawaan.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.05] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <form onSubmit={handleSaveForm} className="p-4 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Row 1: Judul & Kategori */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">
                    Judul Khutbah / Materi <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Urgensi Menuntut Ilmu Syar'i & Menjaga Niat"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Kategori</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as KhutbahCategory)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="khutbah_jumat">Khutbah Jum'at</option>
                    <option value="kultum_subuh">Kultum Subuh</option>
                    <option value="kajian_tematik">Kajian Tematik</option>
                    <option value="ceramah_umum">Ceramah Umum</option>
                    <option value="tazkiyah">Tazkiyatun Nufus</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Tema, Target Audience, Durasi */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Tema Inti</label>
                  <input
                    type="text"
                    placeholder="Contoh: Aqidah, Akhlak, Adab"
                    value={formTheme}
                    onChange={(e) => setFormTheme(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Target Jamaah</label>
                  <input
                    type="text"
                    placeholder="Contoh: Santri, Jamaah Umum, Pemuda"
                    value={formTargetAudience}
                    onChange={(e) => setFormTargetAudience(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Estimasi Durasi (Menit)</label>
                  <input
                    type="number"
                    min={3}
                    max={120}
                    value={formDuration}
                    onChange={(e) => setFormDuration(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Row 3: Muqaddimah Bahasa Arab */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-zinc-300">
                    Muqaddimah / Khutbatul Hajjah (Bahasa Arab)
                  </label>
                  <button
                    type="button"
                    onClick={() => setFormArabicOpening(DEFAULT_ARABIC_OPENING)}
                    className="text-[10px] text-emerald-400 hover:underline"
                  >
                    Gunakan Khutbatul Hajjah Standar
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={formArabicOpening}
                  onChange={(e) => setFormArabicOpening(e.target.value)}
                  dir="rtl"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs sm:text-sm text-white font-serif leading-loose focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Row 4: Dalil Rujukan (Ayat & Hadits) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-emerald-300">Ayat Al-Qur'an Rujukan</label>
                  <textarea
                    rows={2}
                    placeholder="Teks ayat & terjemahan singkat (contoh: QS. Al-Mujadilah: 11)"
                    value={formKeyVerses}
                    onChange={(e) => setFormKeyVerses(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-amber-300">Hadits Shahih Rujukan</label>
                  <textarea
                    rows={2}
                    placeholder="Teks hadits & perawi (contoh: HR. Muslim no. 2699)"
                    value={formKeyHadiths}
                    onChange={(e) => setFormKeyHadiths(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Row 5: Kerangka Poin Pembahasan */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-300">
                  Kerangka Poin Inti (1 baris per poin)
                </label>
                <textarea
                  rows={4}
                  placeholder="1. Muqaddimah & Wasiat Taqwa&#10;2. Urgensi Tema&#10;3. Dalil dan Tafsir&#10;4. Penerapan dalam Kehidupan&#10;5. Kesimpulan & Penutup"
                  value={formOutlineText}
                  onChange={(e) => setFormOutlineText(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Row 6: Isi Naskah Lengkap */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-300">
                  Naskah Lengkap / Uraian Khutbah Pertama
                </label>
                <textarea
                  rows={6}
                  placeholder="Tuliskan naskah khutbah lengkap di sini..."
                  value={formFullContent}
                  onChange={(e) => setFormFullContent(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-white leading-relaxed focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Row 7: Khutbah Kedua (Khusus Khutbah Jum'at) */}
              {formCategory === 'khutbah_jumat' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-amber-300">
                      Khutbah Kedua & Doa Penutup (Bahasa Arab)
                    </label>
                    <button
                      type="button"
                      onClick={() => setFormKhutbahDua(DEFAULT_KHUTBAH_DUA)}
                      className="text-[10px] text-amber-400 hover:underline"
                    >
                      Reset ke Doa Standar
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={formKhutbahDua}
                    onChange={(e) => setFormKhutbahDua(e.target.value)}
                    dir="rtl"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs sm:text-sm text-white font-serif leading-loose focus:outline-none focus:border-emerald-500"
                  />
                </div>
              )}

              {/* Row 8: Tags & Riwayat Pembawaan */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Tags (Dipisah Koma)</label>
                  <input
                    type="text"
                    placeholder="Ilmu, Akhlak, Santri"
                    value={formTags}
                    onChange={(e) => setFormTags(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Lokasi Terakhir Dibawakan</label>
                  <input
                    type="text"
                    placeholder="Contoh: Masjid Jami' Pesantren"
                    value={formDeliveredLocation}
                    onChange={(e) => setFormDeliveredLocation(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Tanggal Terakhir Dibawakan</label>
                  <input
                    type="date"
                    value={formLastDeliveredDate}
                    onChange={(e) => setFormLastDeliveredDate(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Modal Footer */}
              <footer className="pt-4 border-t border-white/[0.08] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-zinc-300 text-xs font-medium transition-colors cursor-pointer"
                >
                  Batal
                </button>

                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:brightness-110 text-white text-xs font-bold shadow-md shadow-emerald-950/40 transition-all cursor-pointer"
                >
                  {editingItem ? 'Perbarui Naskah' : 'Simpan ke Bank Naskah'}
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL GENERATOR NASKAH KHUTBAH AI LENGKAP & MENDALAM         */}
      {/* (Berdasarkan Manhaj Rumaysho.com & AbuZakariyaSutrisno.com)  */}
      {/* ============================================================ */}
      {aiGeneratorOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-fadeIn overflow-y-auto">
          <div className="w-full max-w-2xl bg-[#12141F] border border-emerald-500/30 rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <header className="p-4 sm:p-5 border-b border-white/[0.08] flex items-start justify-between bg-gradient-to-r from-emerald-950/40 via-[#161826] to-purple-950/30 shrink-0">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 shrink-0 mt-0.5">
                  <Sparkles className="w-6 h-6 text-emerald-400" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                      Rujukan Resmi: Rumaysho.com & AbuZakariyaSutrisno.com
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      Teks Arab Berharakat Lengkap
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                    Generator Naskah Khutbah & Dakwah AI
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Menyusun naskah khutbah <strong className="text-emerald-400 font-semibold">panjang, utuh, dan mendalam</strong> siap dibaca dari mimbar (bukan sekadar ringkasan).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isGeneratingAi && setAiGeneratorOpen(false)}
                disabled={isGeneratingAi}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer disabled:opacity-40"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 select-text">
              {/* Quick Inspiration Pills */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-300">
                    💡 Rekomendasi Tema Populer (Gaya Rumaysho & Abu Zakariya):
                  </span>
                  <span className="text-[10px] text-zinc-500">Klik untuk memilih</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "Perjalanan Ruh Setelah Kematian",
                    "Rahasia di Balik Kesabaran & Ridha",
                    "Menjaga Hati dari Penyakit Riya & Hasad",
                    "Kunci Rezeki Halal & Bahaya Riba",
                    "Tanggung Jawab Menjaga Keluarga dari Api Neraka",
                    "Urgensi Menuntut Ilmu Syar'i & Menjaga Niat",
                    "Kiat Meraih Keberkahan di Awal Pagi",
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAiThemePrompt(preset)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all text-left cursor-pointer ${
                        aiThemePrompt === preset
                          ? 'bg-emerald-500 text-white font-semibold shadow-sm'
                          : 'bg-white/[0.04] hover:bg-emerald-500/15 text-zinc-300 hover:text-emerald-300 border border-white/[0.06]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Theme Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-200 flex items-center justify-between">
                  <span>Tema / Judul Materi yang Ingin Disusun <span className="text-rose-400">*</span></span>
                  <span className="text-[10px] text-zinc-500">Materi akan diuraikan mendalam</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Perjalanan Ruh Setelah Kematian / Menjaga Lisan di Era Digital"
                  value={aiThemePrompt}
                  onChange={(e) => setAiThemePrompt(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#0A0C13] border border-white/[0.12] text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/70"
                />
              </div>

              {/* Style / Manhaj Selector */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-zinc-200">
                  Pilihan Mazhab & Gaya Penulisan Khutbah:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div
                    onClick={() => setAiStyle('gabungan')}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                      aiStyle === 'gabungan'
                        ? 'bg-emerald-950/40 border-emerald-500/60 shadow-lg shadow-emerald-950/30 ring-1 ring-emerald-500/40'
                        : 'bg-[#0B0D15] border-white/[0.08] hover:border-white/[0.2]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-emerald-300">Sinergi Standar Emas</span>
                      {aiStyle === 'gabungan' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      Perpaduan kedalaman dalil Rumaysho & Abu Zakariya Sutrisno. Sangat dianjurkan untuk Jum'at.
                    </p>
                  </div>

                  <div
                    onClick={() => setAiStyle('rumaysho')}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                      aiStyle === 'rumaysho'
                        ? 'bg-emerald-950/40 border-emerald-500/60 shadow-lg shadow-emerald-950/30 ring-1 ring-emerald-500/40'
                        : 'bg-[#0B0D15] border-white/[0.08] hover:border-white/[0.2]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-emerald-300">Rumaysho.com</span>
                      {aiStyle === 'rumaysho' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      Ust. Muhammad Abduh Tuasikal: Bahasa komunikatif, takhrij hadits teliti, sentuhan tazkiyatun nufus.
                    </p>
                  </div>

                  <div
                    onClick={() => setAiStyle('abu_zakariya')}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                      aiStyle === 'abu_zakariya'
                        ? 'bg-emerald-950/40 border-emerald-500/60 shadow-lg shadow-emerald-950/30 ring-1 ring-emerald-500/40'
                        : 'bg-[#0B0D15] border-white/[0.08] hover:border-white/[0.2]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-emerald-300">AbuZakariyaSutrisno.com</span>
                      {aiStyle === 'abu_zakariya' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      Dr. Abu Zakariya Sutrisno: Runtut per poin dalil Al-Qur'an & Sunnah berharakat, ilmiah & khusyuk.
                    </p>
                  </div>
                </div>
              </div>

              {/* Depth & Length Configuration */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-zinc-200 flex items-center justify-between">
                  <span>Panjang & Kedalaman Materi Naskah:</span>
                  <span className="text-[10px] text-emerald-400 font-mono">Bukan sekilas, materi komprehensif</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div
                    onClick={() => {
                      setAiDepth('panjang');
                      setAiDuration(25);
                    }}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                      aiDepth === 'panjang'
                        ? 'bg-purple-950/40 border-purple-500/60 shadow-lg shadow-purple-950/30 ring-1 ring-purple-500/40'
                        : 'bg-[#0B0D15] border-white/[0.08] hover:border-white/[0.2]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-purple-300">Panjang & Mendalam</span>
                      {aiDepth === 'panjang' && <CheckCircle2 className="w-3.5 h-3.5 text-purple-400" />}
                    </div>
                    <div className="text-[10px] font-mono text-purple-400 font-bold mb-1">1.800 - 2.600 Kata</div>
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      Naskah komprehensif, multi-poin lengkap dengan tafsir, syarah hadits, dan muhasabah tuntas (~20-25 mnt).
                    </p>
                  </div>

                  <div
                    onClick={() => {
                      setAiDepth('standar');
                      setAiDuration(15);
                    }}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                      aiDepth === 'standar'
                        ? 'bg-purple-950/40 border-purple-500/60 shadow-lg shadow-purple-950/30 ring-1 ring-purple-500/40'
                        : 'bg-[#0B0D15] border-white/[0.08] hover:border-white/[0.2]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-purple-300">Standar Mimbar</span>
                      {aiDepth === 'standar' && <CheckCircle2 className="w-3.5 h-3.5 text-purple-400" />}
                    </div>
                    <div className="text-[10px] font-mono text-purple-400 font-bold mb-1">1.200 - 1.800 Kata</div>
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      Panjang ideal untuk khutbah Jum'at di masjid umum (~15 menit). Padat dalil dan menyentuh.
                    </p>
                  </div>

                  <div
                    onClick={() => {
                      setAiDepth('singkat');
                      setAiDuration(7);
                    }}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                      aiDepth === 'singkat'
                        ? 'bg-purple-950/40 border-purple-500/60 shadow-lg shadow-purple-950/30 ring-1 ring-purple-500/40'
                        : 'bg-[#0B0D15] border-white/[0.08] hover:border-white/[0.2]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-purple-300">Kultum / Ringkas</span>
                      {aiDepth === 'singkat' && <CheckCircle2 className="w-3.5 h-3.5 text-purple-400" />}
                    </div>
                    <div className="text-[10px] font-mono text-purple-400 font-bold mb-1">800 - 1.200 Kata</div>
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      Cocok untuk tausiyah ba'da subuh atau kultum tarawih/ramadhan (~7-10 menit).
                    </p>
                  </div>
                </div>
              </div>

              {/* Category, Duration & Audience */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Kategori Dakwah</label>
                  <select
                    value={aiCategory}
                    onChange={(e) => setAiCategory(e.target.value as KhutbahCategory)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0A0C13] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="khutbah_jumat">Khutbah Jum'at (Lengkap 1 & 2)</option>
                    <option value="kultum_subuh">Kultum Subuh</option>
                    <option value="kajian_tematik">Kajian Tematik</option>
                    <option value="ceramah_umum">Ceramah Umum</option>
                    <option value="tazkiyah">Tazkiyatun Nufus</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Target Durasi (Menit)</label>
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={aiDuration}
                    onChange={(e) => setAiDuration(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#0A0C13] border border-white/[0.1] text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Target Jamaah</label>
                  <input
                    type="text"
                    value={aiTargetAudience}
                    onChange={(e) => setAiTargetAudience(e.target.value)}
                    placeholder="Contoh: Santri & Jamaah Umum"
                    className="w-full px-3 py-2 rounded-xl bg-[#0A0C13] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Additional Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-300 flex items-center justify-between">
                  <span>Catatan Tambahan untuk AI (Opsional)</span>
                  <span className="text-[10px] text-zinc-500">Poin khusus atau penekanan yang diinginkan</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Tekankan pentingnya istiqamah di era gawai pintar, dan sertakan faedah Ibnu Qayyim"
                  value={aiAdditionalNotes}
                  onChange={(e) => setAiAdditionalNotes(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#0A0C13] border border-white/[0.1] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Active Generation Animation Indicator */}
              {isGeneratingAi && (
                <div className="p-4 rounded-2xl bg-emerald-950/30 border border-emerald-500/30 animate-pulse space-y-2">
                  <div className="flex items-center gap-3">
                    <Sparkles className="w-5 h-5 text-emerald-400 animate-spin" />
                    <div className="text-xs font-bold text-white">
                      {aiStatusStep || "Sedang menyusun naskah khutbah lengkap & berbobot ilmiah..."}
                    </div>
                  </div>
                  <p className="text-[11px] text-emerald-300/80 pl-8">
                    Model sedang menyusun Khutbatul Hajah berharakat, menelaah ayat dan hadits shahih, serta menulis seluruh naskah khutbah pertama dan kedua secara utuh. Mohon tunggu beberapa detik...
                  </p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <footer className="p-4 sm:p-5 border-t border-white/[0.08] flex items-center justify-between bg-[#0E1018] shrink-0">
              <div className="text-[11px] text-zinc-400 hidden sm:block">
                ✨ Format otomatis memuat teks Arab berharakat & doa penutup
              </div>

              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={() => setAiGeneratorOpen(false)}
                  disabled={isGeneratingAi}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-zinc-300 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40"
                >
                  Batal
                </button>

                <button
                  type="button"
                  onClick={handleGenerateAiOutline}
                  disabled={isGeneratingAi || !aiThemePrompt.trim()}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:brightness-110 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-emerald-950/50 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isGeneratingAi ? (
                    <>
                      <Sparkles className="w-4 h-4 animate-spin text-emerald-200" />
                      <span>Sedang Menyusun Naskah...</span>
                    </>
                  ) : (
                    <>
                      <ScrollText className="w-4 h-4 text-emerald-200" />
                      <span>Generate Naskah Lengkap</span>
                    </>
                  )}
                </button>
              </div>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
};

export default KhutbahView;
