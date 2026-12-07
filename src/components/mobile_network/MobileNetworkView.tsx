import React, { useState, useMemo } from 'react';
import {
  Signal,
  Plus,
  Search,
  Wifi,
  Smartphone,
  CreditCard,
  Clock,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  PhoneCall,
  MessageSquare,
  Sparkles,
  Edit2,
  Trash2,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  Layers,
  ArrowUpRight,
  ShieldAlert,
  Zap,
  Flame,
  X,
  SlidersHorizontal,
  Bot,
  Send,
  Terminal,
  Radio,
  Play,
  HelpCircle,
} from 'lucide-react';
import {
  MobileNetworkCard,
  SimSlotType,
  CellularProvider,
  NetworkStatus,
  FinancialTransaction,
} from '../../types';
import { generateId, getTodayDateString, formatIndonesianDate } from '../../lib/utils';
import { ModalPortal } from '../common/ModalPortal';

interface MobileNetworkViewProps {
  cards: MobileNetworkCard[];
  onSaveCard: (card: MobileNetworkCard) => void;
  onDeleteCard: (cardId: string) => void;
  onQuickUpdateQuota: (cardId: string, remainingGb: number) => void;
  onQuickUpdatePulsa: (cardId: string, newAmount: number) => void;
  onTopUpTransaction?: (tx: FinancialTransaction) => void;
  supabaseConnected: boolean;
}

// Preset Operator Seluler Indonesia
const PROVIDER_PRESETS: Record<
  CellularProvider,
  {
    brandColor: string;
    badgeBg: string;
    border: string;
    ussd: string;
    appName: string;
    dialPrefix: string[];
  }
> = {
  Telkomsel: {
    brandColor: '#EF4444',
    badgeBg: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    border: 'border-rose-500/30',
    ussd: '*888#',
    appName: 'MyTelkomsel',
    dialPrefix: ['0811', '0812', '0813', '0821', '0822', '0823', '0852', '0853'],
  },
  'By.U': {
    brandColor: '#06B6D4',
    badgeBg: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    border: 'border-cyan-500/30',
    ussd: '*808#',
    appName: 'by.U App',
    dialPrefix: ['0851'],
  },
  'Indosat Ooredoo': {
    brandColor: '#EAB308',
    badgeBg: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    border: 'border-amber-500/30',
    ussd: '*123#',
    appName: 'myIM3',
    dialPrefix: ['0814', '0815', '0816', '0855', '0856', '0857', '0858'],
  },
  'XL Axiata': {
    brandColor: '#3B82F6',
    badgeBg: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    border: 'border-blue-500/30',
    ussd: '*123#',
    appName: 'myXL',
    dialPrefix: ['0817', '0818', '0819', '0859', '0877', '0878'],
  },
  Axis: {
    brandColor: '#D946EF',
    badgeBg: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
    border: 'border-fuchsia-500/30',
    ussd: '*123#',
    appName: 'AXISnet',
    dialPrefix: ['0831', '0832', '0833', '0838'],
  },
  Tri: {
    brandColor: '#8B5CF6',
    badgeBg: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    border: 'border-purple-500/30',
    ussd: '*111#',
    appName: 'bima+',
    dialPrefix: ['0895', '0896', '0897', '0898', '0899'],
  },
  Smartfren: {
    brandColor: '#EC4899',
    badgeBg: 'bg-pink-500/15 text-pink-300 border-pink-500/30',
    border: 'border-pink-500/30',
    ussd: '*999#',
    appName: 'MySF',
    dialPrefix: ['0881', '0882', '0883', '0884', '0885', '0886', '0887', '0888', '0889'],
  },
  'Live.On': {
    brandColor: '#10B981',
    badgeBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    border: 'border-emerald-500/30',
    ussd: '*123#',
    appName: 'Live.On App',
    dialPrefix: ['0859'],
  },
  Lainnya: {
    brandColor: '#71717A',
    badgeBg: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
    border: 'border-zinc-500/30',
    ussd: '*123#',
    appName: 'Provider App',
    dialPrefix: [],
  },
};

const SLOT_LABELS: Record<SimSlotType, { label: string; icon: any }> = {
  slot_1: { label: 'Slot SIM 1', icon: Smartphone },
  slot_2: { label: 'Slot SIM 2', icon: Layers },
  esim: { label: 'eSIM Digital', icon: Zap },
  modem_mifi: { label: 'Modem MiFi / Orbit', icon: Wifi },
  router: { label: 'Router Markaz', icon: Wifi },
  cadangan: { label: 'SIM Cadangan', icon: CreditCard },
  lainnya: { label: 'Perangkat Lain', icon: Smartphone },
};

export const MobileNetworkView: React.FC<MobileNetworkViewProps> = ({
  cards,
  onSaveCard,
  onDeleteCard,
  onQuickUpdateQuota,
  onQuickUpdatePulsa,
  onTopUpTransaction,
  supabaseConnected,
}) => {
  const todayStr = getTodayDateString();

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState<string>('all');
  const [slotFilter, setSlotFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'warning' | 'primary'>('all');

  // Copy Feedback
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const handleCopyNumber = (id: string, phone: string) => {
    navigator.clipboard.writeText(phone);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<MobileNetworkCard | null>(null);

  // Quick Top-up Modal State
  const [topUpModalOpen, setTopUpModalOpen] = useState(false);
  const [targetTopUpCard, setTargetTopUpCard] = useState<MobileNetworkCard | null>(null);
  const [topUpType, setTopUpType] = useState<'pulsa' | 'kuota'>('pulsa');
  const [topUpAmount, setTopUpAmount] = useState<number>(25000);
  const [topUpQuotaGb, setTopUpQuotaGb] = useState<number>(10);
  const [topUpPackageName, setTopUpPackageName] = useState<string>('');
  const [topUpNewExpiry, setTopUpNewExpiry] = useState<string>('');
  const [syncToFinance, setSyncToFinance] = useState<boolean>(true);

  // Quick Quota Usage Modal State
  const [usageModalOpen, setUsageModalOpen] = useState(false);
  const [targetUsageCard, setTargetUsageCard] = useState<MobileNetworkCard | null>(null);
  const [customUsageGb, setCustomUsageGb] = useState<number>(1);
  const [directSetQuota, setDirectSetQuota] = useState<string>('');

  // Form Fields for Add/Edit SIM Card
  const [formLabel, setFormLabel] = useState('');
  const [formSlot, setFormSlot] = useState<SimSlotType>('slot_1');
  const [formProvider, setFormProvider] = useState<CellularProvider>('Telkomsel');
  const [formPhone, setFormPhone] = useState('');
  const [formDevice, setFormDevice] = useState('');
  const [formIsPrimary, setFormIsPrimary] = useState(false);
  const [formPulsa, setFormPulsa] = useState<number>(25000);
  const [formPulsaActiveUntil, setFormPulsaActiveUntil] = useState(todayStr);
  const [formPackageName, setFormPackageName] = useState('');
  const [formQuotaRemaining, setFormQuotaRemaining] = useState<number>(10);
  const [formQuotaTotal, setFormQuotaTotal] = useState<number>(15);
  const [formQuotaBonus, setFormQuotaBonus] = useState<number>(0);
  const [formPackageExpiredAt, setFormPackageExpiredAt] = useState(todayStr);
  const [formAutoRenewal, setFormAutoRenewal] = useState(false);
  const [formRenewalPrice, setFormRenewalPrice] = useState<number>(0);
  const [formCallMinutes, setFormCallMinutes] = useState<number>(0);
  const [formSmsRemaining, setFormSmsRemaining] = useState<number>(0);
  const [formUssd, setFormUssd] = useState('*888#');
  const [formAppName, setFormAppName] = useState('');
  const [formNotes, setFormNotes] = useState('');

  // Android SMS Webhook Sync Modal State
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [syncTab, setSyncTab] = useState<'guide' | 'test' | 'logs' | 'telegram'>('guide');
  const [testSmsText, setTestSmsText] = useState(
    'Sisa kuota Internet Anda adalah 18.25 GB berlaku s.d 15/11/2026. Pulsa Rp 35.000 berlaku s.d 28/11/2026'
  );
  const [testSender, setTestSender] = useState('363');
  const [testSimSlot, setTestSimSlot] = useState<'slot_1' | 'slot_2'>('slot_1');
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [smsLogs, setSmsLogs] = useState<any[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/mobile-network/sms-webhook`
      : 'https://ais-dev-h63tkkrwsqbjmurtvrxhzc-292144199624.asia-southeast1.run.app/api/mobile-network/sms-webhook';

  const copyWebhookUrl = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2000);
  };

  const fetchSmsLogs = async () => {
    setLogsLoading(true);
    try {
      const res = await fetch('/api/mobile-network/sms-logs');
      const data = await res.json();
      if (data.success && Array.isArray(data.logs)) {
        setSmsLogs(data.logs);
      }
    } catch (e) {
      console.warn('Failed fetching SMS logs:', e);
    } finally {
      setLogsLoading(false);
    }
  };

  const handleClearSmsLogs = async () => {
    try {
      await fetch('/api/mobile-network/clear-logs', { method: 'POST' });
      setSmsLogs([]);
    } catch {}
  };

  const handleRunTestParse = async () => {
    if (!testSmsText.trim()) return;
    setTestLoading(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/mobile-network/sms-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender: testSender,
          message: testSmsText,
          sim_slot: testSimSlot,
        }),
      });
      const data = await res.json();
      setTestResult(data);
      if (data.success && data.updatedCard) {
        onSaveCard(data.updatedCard);
      }
    } catch (err: any) {
      setTestResult({ success: false, message: 'Gagal menghubungi server: ' + err?.message });
    } finally {
      setTestLoading(false);
    }
  };

  // Open Create Modal
  const openCreateModal = () => {
    setEditingCard(null);
    setFormLabel('');
    setFormSlot('slot_1');
    setFormProvider('Telkomsel');
    setFormPhone('');
    setFormDevice('Ponsel Utama');
    setFormIsPrimary(cards.length === 0);
    setFormPulsa(25000);
    // default 30 days ahead
    const d30 = new Date();
    d30.setDate(d30.getDate() + 30);
    const d30Str = d30.toISOString().slice(0, 10);
    setFormPulsaActiveUntil(d30Str);
    setFormPackageName('Internet 25 GB');
    setFormQuotaRemaining(20);
    setFormQuotaTotal(25);
    setFormQuotaBonus(0);
    setFormPackageExpiredAt(d30Str);
    setFormAutoRenewal(false);
    setFormRenewalPrice(75000);
    setFormCallMinutes(0);
    setFormSmsRemaining(0);
    setFormUssd('*888#');
    setFormAppName('MyTelkomsel');
    setFormNotes('');
    setModalOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (card: MobileNetworkCard) => {
    setEditingCard(card);
    setFormLabel(card.label);
    setFormSlot(card.slot_type);
    setFormProvider(card.provider);
    setFormPhone(card.phone_number);
    setFormDevice(card.device_name || '');
    setFormIsPrimary(Boolean(card.is_primary_data));
    setFormPulsa(card.pulsa_amount);
    setFormPulsaActiveUntil(card.pulsa_active_until);
    setFormPackageName(card.package_name);
    setFormQuotaRemaining(card.quota_main_remaining_gb);
    setFormQuotaTotal(card.quota_main_total_gb);
    setFormQuotaBonus(card.quota_bonus_remaining_gb || 0);
    setFormPackageExpiredAt(card.package_expired_at);
    setFormAutoRenewal(Boolean(card.auto_renewal));
    setFormRenewalPrice(card.renewal_price || 0);
    setFormCallMinutes(card.call_minutes_remaining || 0);
    setFormSmsRemaining(card.sms_remaining || 0);
    setFormUssd(card.ussd_code || PROVIDER_PRESETS[card.provider]?.ussd || '*888#');
    setFormAppName(card.app_name || PROVIDER_PRESETS[card.provider]?.appName || '');
    setFormNotes(card.notes || '');
    setModalOpen(true);
  };

  // Provider change auto-preset in Form
  const handleProviderChange = (provider: CellularProvider) => {
    setFormProvider(provider);
    const preset = PROVIDER_PRESETS[provider];
    if (preset) {
      setFormUssd(preset.ussd);
      setFormAppName(preset.appName);
    }
  };

  // Handle Save Card
  const handleSubmitCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formPhone.trim() && !formLabel.trim()) return;

    // Determine status
    let status: NetworkStatus = 'active';
    if (formQuotaRemaining === 0) {
      status = 'expired';
    } else if (
      formQuotaRemaining <= 2 ||
      formPulsa < 5000 ||
      (formPackageExpiredAt && formPackageExpiredAt <= todayStr)
    ) {
      status = 'warning';
    }

    const newCard: MobileNetworkCard = {
      id: editingCard ? editingCard.id : generateId(),
      label: formLabel.trim() || `${formProvider} (${formSlot.toUpperCase()})`,
      slot_type: formSlot,
      provider: formProvider,
      phone_number: formPhone.trim(),
      device_name: formDevice.trim() || undefined,
      is_primary_data: formIsPrimary,
      status,
      pulsa_amount: Number(formPulsa) || 0,
      pulsa_active_until: formPulsaActiveUntil || todayStr,
      package_name: formPackageName.trim() || 'Paket Data Utama',
      quota_main_remaining_gb: Number(formQuotaRemaining) || 0,
      quota_main_total_gb: Math.max(Number(formQuotaRemaining) || 0, Number(formQuotaTotal) || 0),
      quota_bonus_remaining_gb: Number(formQuotaBonus) || 0,
      quota_bonus_total_gb: Number(formQuotaBonus) || 0,
      package_expired_at: formPackageExpiredAt || todayStr,
      auto_renewal: formAutoRenewal,
      renewal_price: formAutoRenewal ? Number(formRenewalPrice) || 0 : undefined,
      call_minutes_remaining: Number(formCallMinutes) || 0,
      sms_remaining: Number(formSmsRemaining) || 0,
      ussd_code: formUssd.trim() || PROVIDER_PRESETS[formProvider]?.ussd || '*888#',
      app_name: formAppName.trim() || PROVIDER_PRESETS[formProvider]?.appName || '',
      notes: formNotes.trim() || undefined,
      color: PROVIDER_PRESETS[formProvider]?.brandColor,
      last_checked_at: new Date().toISOString(),
      created_at: editingCard ? editingCard.created_at : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    onSaveCard(newCard);
    setModalOpen(false);
  };

  // Quick Usage Handler
  const handleApplyUsage = (card: MobileNetworkCard, deltaGb: number) => {
    const nextQuota = Math.max(0, Math.round((card.quota_main_remaining_gb - deltaGb) * 10) / 10);
    onQuickUpdateQuota(card.id, nextQuota);
  };

  // Open Top-up Modal
  const openTopUpModal = (card: MobileNetworkCard, type: 'pulsa' | 'kuota' = 'pulsa') => {
    setTargetTopUpCard(card);
    setTopUpType(type);
    setTopUpAmount(type === 'pulsa' ? 50000 : 75000);
    setTopUpQuotaGb(15);
    setTopUpPackageName(card.package_name || 'Paket Data');
    const d30 = new Date();
    d30.setDate(d30.getDate() + 30);
    setTopUpNewExpiry(d30.toISOString().slice(0, 10));
    setSyncToFinance(true);
    setTopUpModalOpen(true);
  };

  // Submit Top-up
  const handleSubmitTopUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetTopUpCard) return;

    if (topUpType === 'pulsa') {
      const nextPulsa = targetTopUpCard.pulsa_amount + topUpAmount;
      const updatedCard: MobileNetworkCard = {
        ...targetTopUpCard,
        pulsa_amount: nextPulsa,
        pulsa_active_until: topUpNewExpiry || targetTopUpCard.pulsa_active_until,
        status: nextPulsa >= 5000 && targetTopUpCard.quota_main_remaining_gb > 0 ? 'active' : targetTopUpCard.status,
        last_checked_at: new Date().toISOString(),
      };
      onSaveCard(updatedCard);

      // Sinkronkan ke modul keuangan jika dicentang
      if (syncToFinance && onTopUpTransaction && topUpAmount > 0) {
        onTopUpTransaction({
          id: generateId(),
          title: `Isi Pulsa ${targetTopUpCard.provider} (${targetTopUpCard.phone_number})`,
          amount: topUpAmount,
          type: 'expense',
          category: 'Tagihan & Utilitas',
          payment_method: 'Bank Syariah / Transfer',
          date: todayStr,
          notes: `Top-up pulsa kartu ${targetTopUpCard.label}. Sisa pulsa kini Rp ${nextPulsa.toLocaleString('id-ID')}`,
          created_at: new Date().toISOString(),
        });
      }
    } else {
      // Kuota Paket
      const nextQuota = (targetTopUpCard.quota_main_remaining_gb || 0) + topUpQuotaGb;
      const nextTotal = Math.max(nextQuota, (targetTopUpCard.quota_main_total_gb || 0) + topUpQuotaGb);
      const updatedCard: MobileNetworkCard = {
        ...targetTopUpCard,
        package_name: topUpPackageName || targetTopUpCard.package_name,
        quota_main_remaining_gb: nextQuota,
        quota_main_total_gb: nextTotal,
        package_expired_at: topUpNewExpiry || targetTopUpCard.package_expired_at,
        status: 'active',
        last_checked_at: new Date().toISOString(),
      };
      onSaveCard(updatedCard);

      // Sinkronkan ke modul keuangan jika dicentang
      if (syncToFinance && onTopUpTransaction && topUpAmount > 0) {
        onTopUpTransaction({
          id: generateId(),
          title: `Beli Paket Data ${targetTopUpCard.provider}: ${topUpPackageName || targetTopUpCard.package_name} (+${topUpQuotaGb}GB)`,
          amount: topUpAmount,
          type: 'expense',
          category: 'Tagihan & Utilitas',
          payment_method: 'Bank Syariah / Transfer',
          date: todayStr,
          notes: `Pembelian paket data kuota ${targetTopUpCard.label} (${targetTopUpCard.phone_number}). Total kuota baru: ${nextQuota} GB`,
          created_at: new Date().toISOString(),
        });
      }
    }

    setTopUpModalOpen(false);
  };

  // Open Direct Usage Modal
  const openDirectUsageModal = (card: MobileNetworkCard) => {
    setTargetUsageCard(card);
    setCustomUsageGb(1);
    setDirectSetQuota(String(card.quota_main_remaining_gb));
    setUsageModalOpen(true);
  };

  // Submit Usage Modal
  const handleSubmitUsage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUsageCard) return;

    if (directSetQuota.trim() !== '') {
      const parsedVal = parseFloat(directSetQuota);
      if (!isNaN(parsedVal) && parsedVal >= 0) {
        onQuickUpdateQuota(targetUsageCard.id, parsedVal);
      }
    } else {
      handleApplyUsage(targetUsageCard, customUsageGb);
    }
    setUsageModalOpen(false);
  };

  // Metrics Calculation
  const totalPulsa = useMemo(() => {
    return cards.reduce((acc, c) => acc + (c.pulsa_amount || 0), 0);
  }, [cards]);

  const totalQuotaRemainingGb = useMemo(() => {
    return Math.round(cards.reduce((acc, c) => acc + (c.quota_main_remaining_gb || 0), 0) * 10) / 10;
  }, [cards]);

  const totalQuotaCapacityGb = useMemo(() => {
    return Math.round(cards.reduce((acc, c) => acc + (c.quota_main_total_gb || 0), 0) * 10) / 10;
  }, [cards]);

  const criticalWarningCards = useMemo(() => {
    return cards.filter(
      (c) =>
        c.status === 'warning' ||
        c.status === 'expired' ||
        c.quota_main_remaining_gb <= 2 ||
        c.pulsa_amount < 5000 ||
        (c.package_expired_at && c.package_expired_at <= todayStr)
    );
  }, [cards, todayStr]);

  // Filtered Cards
  const filteredCards = useMemo(() => {
    return cards
      .filter((card) => {
        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchLabel = card.label.toLowerCase().includes(q);
          const matchPhone = card.phone_number.toLowerCase().includes(q);
          const matchProvider = card.provider.toLowerCase().includes(q);
          const matchPackage = card.package_name.toLowerCase().includes(q);
          const matchDevice = card.device_name?.toLowerCase().includes(q);
          if (!matchLabel && !matchPhone && !matchProvider && !matchPackage && !matchDevice) {
            return false;
          }
        }

        // Provider Filter
        if (providerFilter !== 'all' && card.provider !== providerFilter) {
          return false;
        }

        // Slot Filter
        if (slotFilter !== 'all' && card.slot_type !== slotFilter) {
          return false;
        }

        // Status Filter
        if (statusFilter === 'warning' && !criticalWarningCards.some((c) => c.id === card.id)) {
          return false;
        }
        if (statusFilter === 'primary' && !card.is_primary_data) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        // Primary data card first
        if (a.is_primary_data !== b.is_primary_data) return a.is_primary_data ? -1 : 1;
        // Cards with warning next
        const aWarn = a.status === 'warning' || a.quota_main_remaining_gb <= 2;
        const bWarn = b.status === 'warning' || b.quota_main_remaining_gb <= 2;
        if (aWarn !== bWarn) return aWarn ? -1 : 1;
        return a.label.localeCompare(b.label);
      });
  }, [cards, searchQuery, providerFilter, slotFilter, statusFilter, criticalWarningCards]);

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-200">
      {/* Raycast Hero Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#12141A]/70 border border-white/[0.08] backdrop-blur-2xl p-6 sm:p-7 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.6),inset_0_1px_0_0_rgba(255,255,255,0.08)]">
        <div className="absolute top-0 right-0 w-96 h-48 bg-cyan-500/[0.06] rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-64 h-32 bg-[#FF6363]/[0.05] rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-400">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              <span className="text-cyan-300 font-semibold">Mobile Network Live Monitor</span>
              <span className="text-zinc-600">&bull;</span>
              <span>{cards.length} SIM Card Terpasang</span>
              {supabaseConnected && (
                <>
                  <span className="text-zinc-600">&bull;</span>
                  <span className="text-emerald-400 font-medium flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    Realtime Cloud
                  </span>
                </>
              )}
            </div>

            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <Signal className="w-6 h-6 text-cyan-400" />
              Mobile Network &amp; SIM Card
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl leading-relaxed">
              Pantau seluruh kartu seluler (Slot 1, Slot 2, eSIM, Modem Orbit), sisa kuota data internet, sisa pulsa, masa aktif paket, dan catat pemakaian harian secara realtime.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => {
                setIsSyncModalOpen(true);
                fetchSmsLogs();
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 hover:text-emerald-200 text-xs sm:text-sm font-semibold shadow-[0_4px_16px_rgba(16,185,129,0.15)] transition-all duration-150 active:scale-95 group"
              title="Integrasi Otomatis HP Android via Forward SMS / Webhook"
            >
              <Smartphone className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
              <span>Otomatisasi Android</span>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
            </button>

            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs sm:text-sm font-semibold shadow-[0_4px_16px_rgba(6,182,212,0.3)] transition-all duration-150 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              Tambah SIM Card
            </button>
          </div>
        </div>
      </div>

      {/* Top Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Metric 1: Total Pulsa */}
        <div className="p-4 rounded-xl bg-[#12141A]/60 border border-white/[0.06] backdrop-blur-xl space-y-1.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-mono uppercase tracking-wider text-[11px]">Total Saldo Pulsa</span>
            <CreditCard className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-white tracking-tight font-mono">
            Rp {totalPulsa.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-zinc-400">
            Akumulasi dari <span className="text-zinc-200 font-semibold">{cards.length} kartu</span>
          </div>
        </div>

        {/* Metric 2: Total Kuota Internet */}
        <div className="p-4 rounded-xl bg-[#12141A]/60 border border-white/[0.06] backdrop-blur-xl space-y-1.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-mono uppercase tracking-wider text-[11px]">Sisa Kuota Gabungan</span>
            <Wifi className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-cyan-300 tracking-tight font-mono">
            {totalQuotaRemainingGb} <span className="text-sm text-zinc-400 font-normal">GB</span>
          </div>
          <div className="text-[11px] text-zinc-400">
            Kapasitas total:{' '}
            <span className="text-zinc-200 font-semibold">{totalQuotaCapacityGb} GB</span>
          </div>
        </div>

        {/* Metric 3: Kartu Data Utama */}
        <div className="p-4 rounded-xl bg-[#12141A]/60 border border-white/[0.06] backdrop-blur-xl space-y-1.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-mono uppercase tracking-wider text-[11px]">Koneksi Data Utama</span>
            <Zap className="w-4 h-4 text-amber-400" />
          </div>
          {cards.find((c) => c.is_primary_data) ? (
            <>
              <div className="text-base sm:text-lg font-bold text-white truncate">
                {cards.find((c) => c.is_primary_data)?.provider}
              </div>
              <div className="text-[11px] text-zinc-400 truncate font-mono">
                {cards.find((c) => c.is_primary_data)?.phone_number} &middot;{' '}
                <span className="text-emerald-400">
                  {cards.find((c) => c.is_primary_data)?.quota_main_remaining_gb} GB sisa
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="text-sm font-semibold text-zinc-400">Belum disetel</div>
              <div className="text-[11px] text-zinc-500">Pilih kartu sebagai jalur data</div>
            </>
          )}
        </div>

        {/* Metric 4: Peringatan Kritis */}
        <div
          className={`p-4 rounded-xl border backdrop-blur-xl space-y-1.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] ${
            criticalWarningCards.length > 0
              ? 'bg-rose-950/20 border-rose-500/30'
              : 'bg-[#12141A]/60 border-white/[0.06]'
          }`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono uppercase tracking-wider text-[11px] text-zinc-400">
              Peringatan Segera
            </span>
            <AlertTriangle
              className={`w-4 h-4 ${criticalWarningCards.length > 0 ? 'text-rose-400 animate-pulse' : 'text-zinc-500'}`}
            />
          </div>
          <div
            className={`text-xl sm:text-2xl font-bold font-mono ${
              criticalWarningCards.length > 0 ? 'text-rose-300' : 'text-zinc-300'
            }`}
          >
            {criticalWarningCards.length}{' '}
            <span className="text-sm font-normal text-zinc-400">Kartu</span>
          </div>
          <div className="text-[11px] text-zinc-400 truncate">
            {criticalWarningCards.length > 0
              ? 'Kuota < 2GB atau masa aktif hampir habis'
              : 'Semua kartu dalam batas aman'}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 rounded-xl bg-[#12141A]/50 border border-white/[0.06] backdrop-blur-xl">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nomor HP, nama kartu, operator, atau nama paket..."
            className="w-full pl-9 pr-3 py-1.5 bg-black/40 border border-white/[0.06] focus:border-cyan-500/50 rounded-lg text-xs text-white placeholder-zinc-500 focus:outline-none transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter Dropdowns */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Provider Filter */}
          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            className="bg-black/40 border border-white/[0.08] text-xs text-zinc-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-cyan-500/50"
          >
            <option value="all">Semua Operator</option>
            <option value="Telkomsel">Telkomsel</option>
            <option value="By.U">by.U</option>
            <option value="Indosat Ooredoo">Indosat Ooredoo</option>
            <option value="XL Axiata">XL Axiata</option>
            <option value="Axis">Axis</option>
            <option value="Tri">Tri</option>
            <option value="Smartfren">Smartfren</option>
            <option value="Live.On">Live.On</option>
          </select>

          {/* Slot Filter */}
          <select
            value={slotFilter}
            onChange={(e) => setSlotFilter(e.target.value)}
            className="bg-black/40 border border-white/[0.08] text-xs text-zinc-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-cyan-500/50"
          >
            <option value="all">Semua Slot</option>
            <option value="slot_1">Slot 1</option>
            <option value="slot_2">Slot 2</option>
            <option value="esim">eSIM</option>
            <option value="modem_mifi">Modem / MiFi</option>
            <option value="router">Router</option>
            <option value="cadangan">Cadangan</option>
          </select>

          {/* Status Quick Toggle */}
          <button
            onClick={() => setStatusFilter(statusFilter === 'warning' ? 'all' : 'warning')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1.5 ${
              statusFilter === 'warning'
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                : 'bg-white/[0.03] text-zinc-400 hover:text-white border-white/[0.06]'
            }`}
          >
            <AlertTriangle className="w-3 h-3 text-rose-400" />
            <span>Kritis Saja</span>
          </button>
        </div>
      </div>

      {/* Cards List / Grid */}
      {filteredCards.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-[#12141A]/40 border border-white/[0.06] backdrop-blur-xl space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center mx-auto">
            <Signal className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-white">Tidak ada SIM Card yang cocok</h3>
            <p className="text-xs text-zinc-500 max-w-sm mx-auto">
              {searchQuery || providerFilter !== 'all' || slotFilter !== 'all'
                ? 'Coba bersihkan filter pencarian atau ubah kata kunci Anda.'
                : 'Belum ada SIM Card yang didaftarkan. Klik tombol di bawah untuk menambahkan kartu pertama.'}
            </p>
          </div>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-xs font-semibold border border-cyan-500/30 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Tambah SIM Card Sekarang
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredCards.map((card) => {
            const preset = PROVIDER_PRESETS[card.provider] || PROVIDER_PRESETS['Lainnya'];
            const slotInfo = SLOT_LABELS[card.slot_type] || SLOT_LABELS['slot_1'];
            const SlotIcon = slotInfo.icon;
            const quotaPercent =
              card.quota_main_total_gb > 0
                ? Math.min(
                    100,
                    Math.round((card.quota_main_remaining_gb / card.quota_main_total_gb) * 100)
                  )
                : 0;

            const isLowQuota = card.quota_main_remaining_gb <= 2 || quotaPercent < 15;
            const isLowPulsa = card.pulsa_amount < 5000;
            const isNearExpiry = card.package_expired_at && card.package_expired_at <= todayStr;

            return (
              <div
                key={card.id}
                className={`group relative overflow-hidden rounded-2xl border transition-all duration-200 backdrop-blur-xl p-5 flex flex-col justify-between gap-5 shadow-[0_8px_30px_rgba(0,0,0,0.4)] ${
                  card.is_primary_data
                    ? 'bg-gradient-to-br from-[#121624]/90 to-[#12141A]/90 border-cyan-500/30 shadow-[inset_0_1px_0_0_rgba(6,182,212,0.15)]'
                    : isLowQuota || isNearExpiry
                    ? 'bg-gradient-to-br from-[#1A1215]/90 to-[#12141A]/90 border-rose-500/30 shadow-[inset_0_1px_0_0_rgba(244,63,94,0.12)]'
                    : 'bg-[#12141A]/70 hover:bg-[#161822]/90 border-white/[0.08] hover:border-white/[0.15]'
                }`}
              >
                {/* Accent Top Strip */}
                <div
                  className="absolute top-0 left-0 right-0 h-1"
                  style={{ backgroundColor: card.color || preset.brandColor }}
                />

                {/* Card Top: Provider, Slot, Phone Number & Actions */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Provider Badge */}
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold border ${preset.badgeBg}`}
                      >
                        <Signal className="w-3 h-3" />
                        {card.provider}
                      </span>

                      {/* Slot Badge */}
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.06] text-zinc-300 text-[10px] font-mono">
                        <SlotIcon className="w-3 h-3 text-zinc-400" />
                        {slotInfo.label}
                      </span>

                      {/* Primary Data Badge */}
                      {card.is_primary_data && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[10px] font-bold font-mono">
                          <Zap className="w-2.5 h-2.5 text-cyan-400" />
                          Data Utama
                        </span>
                      )}

                      {/* Low Warning Badge */}
                      {(isLowQuota || isNearExpiry) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-500/35 text-rose-300 text-[10px] font-bold font-mono animate-pulse">
                          <AlertTriangle className="w-2.5 h-2.5 text-rose-400" />
                          {isNearExpiry ? 'Paket Kedaluwarsa' : 'Kuota Kritis'}
                        </span>
                      )}
                    </div>

                    {/* Action buttons (Edit & Delete) */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEditModal(card)}
                        className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors"
                        title="Edit Data SIM Card"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`Hapus SIM Card "${card.label}"?`)) {
                            onDeleteCard(card.id);
                          }
                        }}
                        className="p-1.5 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                        title="Hapus SIM Card"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Title & Phone Row */}
                  <div>
                    <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                      <span>{card.label}</span>
                      {card.device_name && (
                        <span className="text-xs font-normal text-zinc-400 font-mono">
                          ({card.device_name})
                        </span>
                      )}
                    </h3>

                    <div className="flex items-center gap-2 mt-1">
                      <span className="font-mono text-sm font-semibold text-zinc-200 tracking-wider">
                        {card.phone_number || 'Tidak ada nomor'}
                      </span>
                      {card.phone_number && (
                        <button
                          onClick={() => handleCopyNumber(card.id, card.phone_number)}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] text-zinc-400 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] transition-colors"
                          title="Salin Nomor HP"
                        >
                          {copiedId === card.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-300">Disalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3 text-zinc-400" />
                              <span>Salin</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* SISA PULSA & SISA KUOTA DUAL STAT PANEL */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    {/* Panel Sisa Pulsa */}
                    <div className="p-3 rounded-xl bg-black/40 border border-white/[0.06] space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-zinc-400">
                        <span className="font-mono uppercase">Sisa Pulsa</span>
                        <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
                      </div>
                      <div className="text-base sm:text-lg font-bold text-emerald-400 font-mono">
                        Rp {card.pulsa_amount.toLocaleString('id-ID')}
                      </div>
                      <div className="text-[10px] text-zinc-400 truncate">
                        Masa Aktif:{' '}
                        <span className={isLowPulsa ? 'text-amber-400 font-semibold' : 'text-zinc-300'}>
                          {card.pulsa_active_until || '-'}
                        </span>
                      </div>
                    </div>

                    {/* Panel Sisa Kuota */}
                    <div className="p-3 rounded-xl bg-black/40 border border-white/[0.06] space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-zinc-400">
                        <span className="font-mono uppercase">Sisa Kuota</span>
                        <Wifi className="w-3.5 h-3.5 text-cyan-400" />
                      </div>
                      <div className="text-base sm:text-lg font-bold text-cyan-300 font-mono flex items-baseline gap-1">
                        <span>{card.quota_main_remaining_gb}</span>
                        <span className="text-xs text-zinc-400 font-normal">
                          / {card.quota_main_total_gb} GB
                        </span>
                      </div>
                      <div className="text-[10px] text-zinc-400 truncate">
                        Paket:{' '}
                        <span className="text-zinc-300 font-medium">{card.package_name}</span>
                      </div>
                    </div>
                  </div>

                  {/* Quota Progress Bar */}
                  <div className="space-y-1.5 pt-0.5">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono">
                      <span>Progres Kuota Utama</span>
                      <span
                        className={
                          quotaPercent < 20
                            ? 'text-rose-400 font-bold'
                            : quotaPercent < 40
                            ? 'text-amber-400 font-bold'
                            : 'text-emerald-400 font-bold'
                        }
                      >
                        {quotaPercent}% Sisa ({card.quota_main_remaining_gb} GB)
                      </span>
                    </div>

                    <div className="w-full h-2 rounded-full bg-zinc-800/80 overflow-hidden p-0.5 border border-white/[0.05]">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          quotaPercent < 20
                            ? 'bg-gradient-to-r from-rose-500 to-red-600'
                            : quotaPercent < 40
                            ? 'bg-gradient-to-r from-amber-500 to-yellow-500'
                            : 'bg-gradient-to-r from-cyan-500 to-emerald-500'
                        }`}
                        style={{ width: `${Math.max(3, quotaPercent)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-0.5">
                      <span>Kedaluwarsa: {card.package_expired_at || '-'}</span>
                      {card.auto_renewal && (
                        <span className="text-amber-400/90 flex items-center gap-1 font-mono">
                          Auto-renew Rp {(card.renewal_price || 0).toLocaleString('id-ID')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Extra Quota: Bonus Apps / Nelpon / SMS */}
                  {((card.quota_bonus_remaining_gb || 0) > 0 ||
                    (card.call_minutes_remaining || 0) > 0 ||
                    (card.sms_remaining || 0) > 0) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-zinc-400 font-mono">
                      {(card.quota_bonus_remaining_gb || 0) > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/20 text-purple-300">
                          <Flame className="w-3 h-3 text-purple-400" />
                          Bonus: {card.quota_bonus_remaining_gb} GB
                        </span>
                      )}
                      {(card.call_minutes_remaining || 0) > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">
                          <PhoneCall className="w-3 h-3 text-emerald-400" />
                          {card.call_minutes_remaining} Menit Nelpon
                        </span>
                      )}
                      {(card.sms_remaining || 0) > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-500/10 border border-blue-500/20 text-blue-300">
                          <MessageSquare className="w-3 h-3 text-blue-400" />
                          {card.sms_remaining} SMS
                        </span>
                      )}
                    </div>
                  )}

                  {/* Notes / Physical Location */}
                  {card.notes && (
                    <p className="text-xs text-zinc-400 bg-white/[0.02] p-2 rounded-lg border border-white/[0.04] leading-relaxed">
                      {card.notes}
                    </p>
                  )}
                </div>

                {/* Bottom Quick Action Bar */}
                <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                  {/* Quick Usage Shortcut Buttons */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-zinc-500 font-mono">Pakai:</span>
                    <button
                      onClick={() => handleApplyUsage(card, 0.5)}
                      className="px-2 py-1 rounded-md text-[10px] font-mono font-semibold bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 border border-white/[0.06] transition-colors"
                      title="Kurangi sisa kuota -500 MB (0.5 GB)"
                    >
                      -500MB
                    </button>
                    <button
                      onClick={() => handleApplyUsage(card, 1.0)}
                      className="px-2 py-1 rounded-md text-[10px] font-mono font-semibold bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 border border-white/[0.06] transition-colors"
                      title="Kurangi sisa kuota -1 GB"
                    >
                      -1GB
                    </button>
                    <button
                      onClick={() => openDirectUsageModal(card)}
                      className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06]"
                      title="Input Pemakaian Kuota Manual"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Top-up & USSD Actions */}
                  <div className="flex items-center gap-1.5 ml-auto">
                    {/* Dial USSD Link */}
                    {card.ussd_code && (
                      <a
                        href={`tel:${card.ussd_code.replace(/#/g, '%23')}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] text-zinc-300 text-[11px] font-mono border border-white/[0.06] transition-colors"
                        title={`Dial USSD ${card.ussd_code}`}
                      >
                        <PhoneCall className="w-3 h-3 text-cyan-400" />
                        <span>{card.ussd_code}</span>
                      </a>
                    )}

                    {/* Top-up Button */}
                    <button
                      onClick={() => openTopUpModal(card, 'pulsa')}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11px] font-semibold border border-emerald-500/30 transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Isi Ulang</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 1: TAMBAH / EDIT SIM CARD                          */}
      {/* ======================================================== */}
      {modalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
            <div className="relative w-full max-w-xl my-8 bg-[#12141A] border border-white/[0.1] rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-[#161822]">
                <div className="flex items-center gap-2">
                  <Signal className="w-5 h-5 text-cyan-400" />
                  <h3 className="text-base font-bold text-white tracking-tight">
                    {editingCard ? 'Edit Kartu SIM / Mobile Network' : 'Daftarkan SIM Card Baru'}
                  </h3>
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  className="p-1 text-zinc-400 hover:text-white rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmitCard} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
                {/* 1. Label & Slot */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1">
                      Label / Nama SIM <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formLabel}
                      onChange={(e) => setFormLabel(e.target.value)}
                      placeholder="e.g. SIM 1 Utama (Personal), Modem Orbit"
                      className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] focus:border-cyan-500/50 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1">
                      Slot / Tipe Kartu
                    </label>
                    <select
                      value={formSlot}
                      onChange={(e) => setFormSlot(e.target.value as SimSlotType)}
                      className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] focus:border-cyan-500/50 rounded-xl text-xs text-white focus:outline-none"
                    >
                      <option value="slot_1">Slot SIM 1</option>
                      <option value="slot_2">Slot SIM 2</option>
                      <option value="esim">eSIM Digital</option>
                      <option value="modem_mifi">Modem MiFi / Orbit</option>
                      <option value="router">Router Markaz</option>
                      <option value="cadangan">SIM Cadangan</option>
                      <option value="lainnya">Lainnya</option>
                    </select>
                  </div>
                </div>

                {/* 2. Provider & Phone Number */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1">
                      Operator / Kartu Seluler <span className="text-rose-400">*</span>
                    </label>
                    <select
                      value={formProvider}
                      onChange={(e) => handleProviderChange(e.target.value as CellularProvider)}
                      className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] focus:border-cyan-500/50 rounded-xl text-xs text-white focus:outline-none"
                    >
                      <option value="Telkomsel">Telkomsel</option>
                      <option value="By.U">by.U</option>
                      <option value="Indosat Ooredoo">Indosat Ooredoo</option>
                      <option value="XL Axiata">XL Axiata</option>
                      <option value="Axis">Axis</option>
                      <option value="Tri">Tri</option>
                      <option value="Smartfren">Smartfren</option>
                      <option value="Live.On">Live.On</option>
                      <option value="Lainnya">Lainnya</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1">
                      Nomor Telepon <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formPhone}
                      onChange={(e) => setFormPhone(e.target.value)}
                      placeholder="e.g. 0822-4713-4797"
                      className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] focus:border-cyan-500/50 rounded-xl text-xs text-white placeholder-zinc-500 font-mono focus:outline-none"
                    />
                  </div>
                </div>

                {/* 3. Device & Primary Data Flag */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1">
                      Perangkat Terpasang (Device)
                    </label>
                    <input
                      type="text"
                      value={formDevice}
                      onChange={(e) => setFormDevice(e.target.value)}
                      placeholder="e.g. iPhone 15, Orbit Star 2"
                      className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] focus:border-cyan-500/50 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none"
                    />
                  </div>

                  <div className="pt-5">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formIsPrimary}
                        onChange={(e) => setFormIsPrimary(e.target.checked)}
                        className="rounded border-zinc-700 text-cyan-500 focus:ring-cyan-500 bg-black/40 w-4 h-4"
                      />
                      <span className="text-xs text-zinc-300 font-medium">
                        Jadikan Jalur Data Utama (Primary SIM)
                      </span>
                    </label>
                  </div>
                </div>

                {/* Section Separator: SISA PULSA */}
                <div className="pt-2 border-t border-white/[0.08]">
                  <h4 className="text-xs font-mono uppercase text-emerald-400 font-bold mb-2 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5" />
                    Informasi Sisa Pulsa
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1">
                        Sisa Saldo Pulsa (Rp)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={formPulsa}
                        onChange={(e) => setFormPulsa(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] focus:border-emerald-500/50 rounded-xl text-xs text-emerald-300 font-mono font-bold focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1">
                        Masa Aktif Pulsa Berakhir
                      </label>
                      <input
                        type="date"
                        value={formPulsaActiveUntil}
                        onChange={(e) => setFormPulsaActiveUntil(e.target.value)}
                        className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] focus:border-emerald-500/50 rounded-xl text-xs text-white focus:outline-none font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Section Separator: SISA PAKET DATA */}
                <div className="pt-2 border-t border-white/[0.08]">
                  <h4 className="text-xs font-mono uppercase text-cyan-400 font-bold mb-2 flex items-center gap-1.5">
                    <Wifi className="w-3.5 h-3.5" />
                    Informasi Sisa Paket Kuota
                  </h4>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1">
                        Nama Paket Data
                      </label>
                      <input
                        type="text"
                        value={formPackageName}
                        onChange={(e) => setFormPackageName(e.target.value)}
                        placeholder="e.g. Internet MAX 35GB, Freedom Combo"
                        className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] focus:border-cyan-500/50 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-zinc-400 mb-1">
                          Sisa Kuota Utama (GB) <span className="text-rose-400">*</span>
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          required
                          value={formQuotaRemaining}
                          onChange={(e) => setFormQuotaRemaining(Number(e.target.value))}
                          className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] focus:border-cyan-500/50 rounded-xl text-xs text-cyan-300 font-mono font-bold focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-zinc-400 mb-1">
                          Total Kuota Utama (GB)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={formQuotaTotal}
                          onChange={(e) => setFormQuotaTotal(Number(e.target.value))}
                          className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] focus:border-cyan-500/50 rounded-xl text-xs text-zinc-300 font-mono focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-zinc-400 mb-1">
                          Masa Aktif Kuota Selesai
                        </label>
                        <input
                          type="date"
                          value={formPackageExpiredAt}
                          onChange={(e) => setFormPackageExpiredAt(e.target.value)}
                          className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] focus:border-cyan-500/50 rounded-xl text-xs text-white font-mono focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Section Separator: Auto-renewal & USSD shortcut */}
                <div className="pt-2 border-t border-white/[0.08] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formAutoRenewal}
                          onChange={(e) => setFormAutoRenewal(e.target.checked)}
                          className="rounded border-zinc-700 text-amber-500 focus:ring-amber-500 bg-black/40 w-4 h-4"
                        />
                        <span className="text-xs text-zinc-300">
                          Perpanjangan Otomatis Aktif
                        </span>
                      </label>
                    </div>

                    {formAutoRenewal && (
                      <div>
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          placeholder="Tarif perpanjangan (Rp)"
                          value={formRenewalPrice || ''}
                          onChange={(e) => setFormRenewalPrice(Number(e.target.value))}
                          className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] rounded-xl text-xs text-amber-300 font-mono focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1">
                        Kode USSD Cek Kuota / Pulsa
                      </label>
                      <input
                        type="text"
                        value={formUssd}
                        onChange={(e) => setFormUssd(e.target.value)}
                        placeholder="e.g. *888#, *123#"
                        className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] rounded-xl text-xs text-zinc-300 font-mono focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1">
                        Aplikasi Resmi Provider
                      </label>
                      <input
                        type="text"
                        value={formAppName}
                        onChange={(e) => setFormAppName(e.target.value)}
                        placeholder="e.g. MyTelkomsel, myIM3, bima+"
                        className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] rounded-xl text-xs text-zinc-300 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1">
                      Catatan Tambahan / Lokasi Fisik Kartu
                    </label>
                    <textarea
                      rows={2}
                      value={formNotes}
                      onChange={(e) => setFormNotes(e.target.value)}
                      placeholder="e.g. Kartu dipasang di slot 1 iPhone, nomor didaftarkan atas NIK keluarga."
                      className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] rounded-xl text-xs text-zinc-300 placeholder-zinc-500 focus:outline-none resize-none"
                    />
                  </div>
                </div>

                {/* Footer Buttons */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-semibold shadow-lg shadow-cyan-500/25 transition-all active:scale-95"
                  >
                    {editingCard ? 'Simpan Perubahan' : 'Daftarkan SIM Card'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: QUICK ISI ULANG PULSA / KUOTA                   */}
      {/* ======================================================== */}
      {topUpModalOpen && targetTopUpCard && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <div className="relative w-full max-w-md bg-[#12141A] border border-white/[0.1] rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-[#161822]">
                <div className="flex items-center gap-2">
                  <Plus className="w-5 h-5 text-emerald-400" />
                  <h3 className="text-sm font-bold text-white tracking-tight">
                    Isi Ulang {targetTopUpCard.label}
                  </h3>
                </div>
                <button
                  onClick={() => setTopUpModalOpen(false)}
                  className="p-1 text-zinc-400 hover:text-white rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitTopUp} className="p-6 space-y-4">
                {/* Switch Pulsa vs Kuota */}
                <div className="flex rounded-xl bg-black/40 p-1 border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setTopUpType('pulsa')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      topUpType === 'pulsa'
                        ? 'bg-emerald-500 text-white shadow-md'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Isi Saldo Pulsa
                  </button>
                  <button
                    type="button"
                    onClick={() => setTopUpType('kuota')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      topUpType === 'kuota'
                        ? 'bg-cyan-500 text-white shadow-md'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Beli Paket Data
                  </button>
                </div>

                {topUpType === 'pulsa' ? (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1">
                        Nominal Isi Pulsa (Rp)
                      </label>
                      <input
                        type="number"
                        min="5000"
                        step="5000"
                        required
                        value={topUpAmount}
                        onChange={(e) => setTopUpAmount(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] rounded-xl text-sm text-emerald-300 font-mono font-bold focus:outline-none focus:border-emerald-500/50"
                      />
                    </div>

                    {/* Quick nominal buttons */}
                    <div className="grid grid-cols-4 gap-1.5">
                      {[15000, 25000, 50000, 100000].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setTopUpAmount(val)}
                          className={`py-1 rounded text-[11px] font-mono border transition-colors ${
                            topUpAmount === val
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                              : 'bg-white/[0.03] text-zinc-400 border-white/[0.06] hover:text-white'
                          }`}
                        >
                          {(val / 1000).toFixed(0)}k
                        </button>
                      ))}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1">
                        Perpanjang Masa Aktif Pulsa s/d
                      </label>
                      <input
                        type="date"
                        value={topUpNewExpiry}
                        onChange={(e) => setTopUpNewExpiry(e.target.value)}
                        className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] rounded-xl text-xs text-white font-mono focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1">
                        Nama Paket Data Baru
                      </label>
                      <input
                        type="text"
                        required
                        value={topUpPackageName}
                        onChange={(e) => setTopUpPackageName(e.target.value)}
                        placeholder="e.g. Internet 20GB 30 Hari"
                        className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] rounded-xl text-xs text-white focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-zinc-400 mb-1">
                          Tambahan Kuota (GB)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="1"
                          required
                          value={topUpQuotaGb}
                          onChange={(e) => setTopUpQuotaGb(Number(e.target.value))}
                          className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] rounded-xl text-xs text-cyan-300 font-mono font-bold focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-zinc-400 mb-1">
                          Harga Paket (Rp)
                        </label>
                        <input
                          type="number"
                          step="1000"
                          min="0"
                          value={topUpAmount}
                          onChange={(e) => setTopUpAmount(Number(e.target.value))}
                          className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] rounded-xl text-xs text-zinc-300 font-mono focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1">
                        Masa Aktif Paket Berakhir
                      </label>
                      <input
                        type="date"
                        value={topUpNewExpiry}
                        onChange={(e) => setTopUpNewExpiry(e.target.value)}
                        className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] rounded-xl text-xs text-white font-mono focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* Option to sync to Keuangan */}
                {onTopUpTransaction && (
                  <div className="pt-2 border-t border-white/[0.08]">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={syncToFinance}
                        onChange={(e) => setSyncToFinance(e.target.checked)}
                        className="rounded border-zinc-700 text-emerald-500 focus:ring-emerald-500 bg-black/40 w-4 h-4"
                      />
                      <span className="text-xs text-zinc-300">
                        Catat otomatis ke Pengeluaran Keuangan (Buku Kas)
                      </span>
                    </label>
                  </div>
                )}

                {/* Footer Buttons */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setTopUpModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-white"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs font-semibold shadow-lg shadow-emerald-500/25 transition-all"
                  >
                    Konfirmasi Isi Ulang
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: QUICK INPUT PEMAKAIAN KUOTA                     */}
      {/* ======================================================== */}
      {usageModalOpen && targetUsageCard && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <div className="relative w-full max-w-sm bg-[#12141A] border border-white/[0.1] rounded-2xl shadow-2xl p-5 space-y-4 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-cyan-400" />
                  <h3 className="text-sm font-bold text-white">Catat Pemakaian Kuota</h3>
                </div>
                <button
                  onClick={() => setUsageModalOpen(false)}
                  className="p-1 text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitUsage} className="space-y-4">
                <div className="text-xs text-zinc-400">
                  Kartu: <span className="text-white font-semibold">{targetUsageCard.label}</span>
                  <br />
                  Sisa saat ini:{' '}
                  <span className="text-cyan-300 font-mono font-bold">
                    {targetUsageCard.quota_main_remaining_gb} GB
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Atur Langsung Angka Riil Sisa Kuota (GB):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={directSetQuota}
                    onChange={(e) => setDirectSetQuota(e.target.value)}
                    placeholder="Contoh: 18.25"
                    className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] focus:border-cyan-500/50 rounded-xl text-base text-cyan-300 font-mono font-bold focus:outline-none"
                  />
                  <p className="text-[10px] text-zinc-500 mt-1">
                    Isi angka sisa kuota yang tertera di SMS / aplikasi MyTelkomsel / myIM3 Anda.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setUsageModalOpen(false)}
                    className="px-3 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-white"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-white text-xs font-semibold shadow-md shadow-cyan-500/20"
                  >
                    Perbarui Kuota
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ======================================================== */}
      {/* MODAL 4: OTOMATISASI ANDROID (SMS WEBHOOK & FORWARDER)   */}
      {/* ======================================================== */}
      {isSyncModalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md">
            <div className="relative w-full max-w-2xl max-h-[90vh] bg-[#12141A] border border-white/[0.1] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
              {/* Modal Header */}
              <div className="p-4 sm:p-5 border-b border-white/[0.08] flex items-center justify-between shrink-0 bg-white/[0.02]">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <span>Integrasi Otomatis HP Android</span>
                      <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        Realtime SMS Webhook
                      </span>
                    </h3>
                    <p className="text-xs text-zinc-400">
                      Sinkronisasi sisa kuota data &amp; saldo pulsa langsung dari SMS operator di HP Android Anda
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsSyncModalOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Tab Navigation */}
              <div className="flex items-center gap-1 px-4 sm:px-5 pt-3 border-b border-white/[0.08] bg-[#0E1015] shrink-0 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setSyncTab('guide')}
                  className={`flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-t-lg transition-all border-b-2 whitespace-nowrap ${
                    syncTab === 'guide'
                      ? 'border-emerald-400 text-emerald-300 bg-emerald-500/10'
                      : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Panduan MacroDroid (3 Langkah)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSyncTab('test')}
                  className={`flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-t-lg transition-all border-b-2 whitespace-nowrap ${
                    syncTab === 'test'
                      ? 'border-cyan-400 text-cyan-300 bg-cyan-500/10'
                      : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Uji Parser SMS (Live Test)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSyncTab('logs');
                    fetchSmsLogs();
                  }}
                  className={`flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-t-lg transition-all border-b-2 whitespace-nowrap ${
                    syncTab === 'logs'
                      ? 'border-amber-400 text-amber-300 bg-amber-500/10'
                      : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Terminal className="w-3.5 h-3.5" />
                  <span>Riwayat SMS Masuk</span>
                  {smsLogs.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-500/20 text-amber-300 font-mono">
                      {smsLogs.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setSyncTab('telegram')}
                  className={`flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-t-lg transition-all border-b-2 whitespace-nowrap ${
                    syncTab === 'telegram'
                      ? 'border-blue-400 text-blue-300 bg-blue-500/10'
                      : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>Bot Telegram</span>
                </button>
              </div>

              {/* Modal Body / Tab Content */}
              <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
                {/* TAB 1: PANDUAN MACRODROID */}
                {syncTab === 'guide' && (
                  <div className="space-y-4 animate-in fade-in duration-150">
                    {/* Webhook Endpoint Box */}
                    <div className="p-4 rounded-xl bg-black/40 border border-white/[0.08] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-semibold flex items-center gap-1.5">
                          <Radio className="w-3.5 h-3.5" />
                          Webhook URL Dedicated Server
                        </span>
                        <span className="text-[10px] text-zinc-400">Metode: HTTP POST (JSON)</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          readOnly
                          value={webhookUrl}
                          className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/[0.1] rounded-xl text-xs font-mono text-zinc-200 select-all focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={copyWebhookUrl}
                          className="shrink-0 px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-xs font-medium flex items-center gap-1.5 transition-colors"
                        >
                          {copiedWebhook ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                          <span>{copiedWebhook ? 'Tersalin' : 'Salin URL'}</span>
                        </button>
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        URL ini siap menerima data SMS dari aplikasi otomatisasi Android seperti{' '}
                        <strong className="text-zinc-200">MacroDroid</strong>,{' '}
                        <strong className="text-zinc-200">SMS Forwarder</strong>, atau{' '}
                        <strong className="text-zinc-200">Tasker</strong>.
                      </p>
                    </div>

                    {/* Step-by-Step Guide */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-zinc-200 uppercase tracking-wider font-mono">
                        Cara Pengaturan di HP Android (Hanya 3 Menit):
                      </h4>

                      {/* Step 1 */}
                      <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-start gap-3">
                        <div className="w-6 h-6 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold text-xs font-mono shrink-0">
                          1
                        </div>
                        <div className="space-y-1 text-xs">
                          <div className="font-semibold text-white">
                            Install Aplikasi Otomatisasi (MacroDroid)
                          </div>
                          <p className="text-zinc-400">
                            Download dan pasang aplikasi gratis <strong>MacroDroid - Device Automation</strong> dari{' '}
                            <span className="text-cyan-300">Google Play Store</span>.
                          </p>
                        </div>
                      </div>

                      {/* Step 2 */}
                      <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-start gap-3">
                        <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs font-mono shrink-0">
                          2
                        </div>
                        <div className="space-y-1 text-xs">
                          <div className="font-semibold text-white">
                            Buat Trigger: SMS Masuk dari Operator
                          </div>
                          <p className="text-zinc-400">
                            Di MacroDroid, klik <strong>Tambah Makro</strong>:
                          </p>
                          <ul className="list-disc list-inside space-y-0.5 text-zinc-300 text-[11px] ml-1">
                            <li>
                              Klik tanda <strong className="text-red-400">[+] Trigger</strong> &rarr; pilih{' '}
                              <strong>Pesan Teks (SMS) Masuk</strong>.
                            </li>
                            <li>
                              Pilih <em>Dari Nomor / Kontak Tertentu</em> &rarr; masukkan nomor operator:{' '}
                              <code className="text-emerald-300 font-mono bg-black/40 px-1 py-0.5 rounded">
                                363, 888, 999, by.U, INDOSAT, XL-Axiata, 123
                              </code>
                              .
                            </li>
                          </ul>
                        </div>
                      </div>

                      {/* Step 3 */}
                      <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-start gap-3">
                        <div className="w-6 h-6 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold text-xs font-mono shrink-0">
                          3
                        </div>
                        <div className="space-y-1 text-xs">
                          <div className="font-semibold text-white">
                            Buat Tindakan (Action): Kirim HTTP POST ke Webhook
                          </div>
                          <p className="text-zinc-400">
                            Klik tanda <strong className="text-blue-400">[+] Tindakan (Action)</strong> &rarr; pilih{' '}
                            <strong>Konektivitas &gt; Buka Situs Web / HTTP Request</strong>:
                          </p>
                          <ul className="list-disc list-inside space-y-1 text-zinc-300 text-[11px] ml-1">
                            <li>
                              Pilih Metode: <strong className="text-cyan-300 font-mono">POST (JSON)</strong>
                            </li>
                            <li>Masukkan URL Webhook yang Anda salin di atas.</li>
                            <li>
                              Pada kolom Body/Konten teks, masukkan format JSON berikut:
                              <pre className="mt-1 p-2 bg-black/60 rounded-lg text-[10px] font-mono text-cyan-200 overflow-x-auto border border-white/[0.06]">
{`{
  "sender": "[sms_number]",
  "message": "[sms_body]",
  "sim_slot": "[sms_sim_id]"
}`}
                              </pre>
                            </li>
                          </ul>
                        </div>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                      <span>
                        <strong>Selesai!</strong> Setiap kali ada SMS masuk dari Telkomsel/by.U/Indosat/XL mengenai kuota atau pulsa, Command Center akan terupdate secara otomatis dan realtime!
                      </span>
                    </div>
                  </div>
                )}

                {/* TAB 2: UJI PARSER SMS (LIVE TEST) */}
                {syncTab === 'test' && (
                  <div className="space-y-4 animate-in fade-in duration-150">
                    <div className="text-xs text-zinc-400">
                      Anda bisa langsung mencoba menempelkan (paste) teks SMS asli dari operator di HP Anda di bawah ini untuk menguji bagaimana sistem mengekstrak kuota, pulsa, dan tanggal kedaluwarsa secara otomatis:
                    </div>

                    {/* Quick Preset SMS Buttons */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-mono text-zinc-400">Coba Contoh Format Operator:</span>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setTestSender('363');
                            setTestSimSlot('slot_1');
                            setTestSmsText(
                              'Sisa kuota Internet Anda adalah 18.25 GB berlaku s.d 15/11/2026. Pulsa Rp 35.000 berlaku s.d 28/11/2026'
                            );
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-mono transition-colors"
                        >
                          Contoh Telkomsel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTestSender('by.U');
                            setTestSimSlot('slot_2');
                            setTestSmsText(
                              'Sisa kuota kamu: 34.2 GB Yang Bikin Kumat berlaku s/d 20 Nov 2026. Pulsa kamu Rp 15.000'
                            );
                          }}
                          className="px-2.5 py-1 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-mono transition-colors"
                        >
                          Contoh by.U
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTestSender('363');
                            setTestSimSlot('slot_1');
                            setTestSmsText(
                              'Sisa Pulsa Rp 25.000 s/d 25/11/2026. Kuota Utama 14.5 GB berlaku s/d 20/11/2026. Freedom Internet'
                            );
                          }}
                          className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-mono transition-colors"
                        >
                          Contoh Indosat
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTestSender('123');
                            setTestSimSlot('slot_1');
                            setTestSmsText(
                              'Pulsa Anda saat ini Rp 45.000 berlaku s/d 28-11-2026. Sisa Kuota Utama Anda: 18.5GB s/d 15-11-2026'
                            );
                          }}
                          className="px-2.5 py-1 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 border border-blue-500/30 text-xs font-mono transition-colors"
                        >
                          Contoh XL Axiata
                        </button>
                      </div>
                    </div>

                    {/* Sender & Slot Inputs */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-zinc-400 mb-1">
                          Nomor Pengirim SMS (Sender)
                        </label>
                        <input
                          type="text"
                          value={testSender}
                          onChange={(e) => setTestSender(e.target.value)}
                          placeholder="e.g. 363, 888, by.U, INDOSAT"
                          className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] rounded-xl text-xs text-white font-mono focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-zinc-400 mb-1">
                          Slot SIM Target
                        </label>
                        <select
                          value={testSimSlot}
                          onChange={(e) => setTestSimSlot(e.target.value as any)}
                          className="w-full px-3 py-2 bg-black/40 border border-white/[0.1] rounded-xl text-xs text-white font-mono focus:outline-none"
                        >
                          <option value="slot_1">Slot 1 (SIM Utama)</option>
                          <option value="slot_2">Slot 2 (SIM Cadangan)</option>
                        </select>
                      </div>
                    </div>

                    {/* SMS Textarea */}
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1">
                        Teks SMS Operator Asli (Paste di Sini):
                      </label>
                      <textarea
                        rows={4}
                        value={testSmsText}
                        onChange={(e) => setTestSmsText(e.target.value)}
                        placeholder="Tempelkan pesan SMS dari operator di sini..."
                        className="w-full px-3.5 py-2.5 bg-black/50 border border-white/[0.12] focus:border-cyan-500/50 rounded-xl text-xs text-zinc-200 font-mono leading-relaxed focus:outline-none"
                      />
                    </div>

                    {/* Run Button */}
                    <button
                      type="button"
                      disabled={testLoading || !testSmsText.trim()}
                      onClick={handleRunTestParse}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-semibold shadow-lg shadow-cyan-500/20 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                    >
                      {testLoading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Memproses &amp; Menyinkronkan...</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 fill-white" />
                          <span>Jalankan Parser &amp; Update Kartu Realtime</span>
                        </>
                      )}
                    </button>

                    {/* Result Card */}
                    {testResult && (
                      <div className="p-4 rounded-xl bg-[#0B0C0E] border border-white/[0.1] space-y-3 animate-in fade-in duration-200">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white flex items-center gap-1.5">
                            {testResult.success && testResult.didUpdate ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            ) : (
                              <AlertTriangle className="w-4 h-4 text-amber-400" />
                            )}
                            Hasil Parsing
                          </span>
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                              testResult.success && testResult.didUpdate
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            }`}
                          >
                            {testResult.message}
                          </span>
                        </div>

                        {testResult.parsed && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                            <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.05]">
                              <span className="text-[10px] text-zinc-500 block uppercase">Sisa Kuota</span>
                              <span className="text-sm font-bold text-cyan-300">
                                {testResult.parsed.quotaGb !== undefined ? `${testResult.parsed.quotaGb} GB` : '-'}
                              </span>
                            </div>

                            <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.05]">
                              <span className="text-[10px] text-zinc-500 block uppercase">Sisa Pulsa</span>
                              <span className="text-sm font-bold text-emerald-300">
                                {testResult.parsed.pulsaAmount !== undefined
                                  ? `Rp ${Number(testResult.parsed.pulsaAmount).toLocaleString('id-ID')}`
                                  : '-'}
                              </span>
                            </div>

                            <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.05]">
                              <span className="text-[10px] text-zinc-500 block uppercase">Masa Aktif Paket</span>
                              <span className="text-xs font-semibold text-zinc-200">
                                {testResult.parsed.packageExpiredAt || '-'}
                              </span>
                            </div>

                            <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.05]">
                              <span className="text-[10px] text-zinc-500 block uppercase">Provider Terdeteksi</span>
                              <span className="text-xs font-semibold text-zinc-200">
                                {testResult.parsed.detectedProvider || 'Otomatis'}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: RIWAYAT SMS MASUK (LOGS) */}
                {syncTab === 'logs' && (
                  <div className="space-y-3 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between">
                      <div className="text-xs text-zinc-400">
                        Menampilkan SMS yang masuk dari HP Android ke endpoint webhook server:
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={fetchSmsLogs}
                          disabled={logsLoading}
                          className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-zinc-300 text-xs flex items-center gap-1 transition-colors"
                        >
                          <RefreshCw className={`w-3 h-3 ${logsLoading ? 'animate-spin' : ''}`} />
                          <span>Segarkan</span>
                        </button>
                        {smsLogs.length > 0 && (
                          <button
                            type="button"
                            onClick={handleClearSmsLogs}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs transition-colors"
                          >
                            Hapus Log
                          </button>
                        )}
                      </div>
                    </div>

                    {smsLogs.length === 0 ? (
                      <div className="p-8 text-center rounded-xl bg-black/30 border border-white/[0.06] space-y-2">
                        <MessageSquare className="w-8 h-8 text-zinc-600 mx-auto" />
                        <div className="text-xs font-semibold text-zinc-400">Belum Ada SMS yang Masuk</div>
                        <p className="text-[11px] text-zinc-500 max-w-sm mx-auto">
                          Setelah Anda mengonfigurasi MacroDroid atau melakukan uji coba di tab "Uji Parser SMS", riwayat SMS operator akan muncul di sini.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                        {smsLogs.map((log: any) => (
                          <div
                            key={log.id}
                            className="p-3 rounded-xl bg-black/40 border border-white/[0.06] space-y-1.5 text-xs font-mono"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-cyan-300 flex items-center gap-1.5">
                                <Radio className="w-3 h-3 text-emerald-400" />
                                Dari: {log.sender} &rarr; {log.targetCardLabel || log.targetSlot}
                              </span>
                              <span className="text-[10px] text-zinc-500">
                                {new Date(log.timestamp).toLocaleTimeString('id-ID')} WIB
                              </span>
                            </div>

                            <p className="text-[11px] text-zinc-300 font-sans line-clamp-2 italic">
                              "{log.rawText}"
                            </p>

                            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/[0.04] text-[10px]">
                              {log.parsedQuota !== undefined && (
                                <span className="text-cyan-400">Kuota: {log.parsedQuota} GB</span>
                              )}
                              {log.parsedPulsa !== undefined && (
                                <span className="text-emerald-400">
                                  Pulsa: Rp {Number(log.parsedPulsa).toLocaleString('id-ID')}
                                </span>
                              )}
                              <span
                                className={`px-1.5 py-0.2 rounded ${
                                  log.status === 'success'
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-zinc-700 text-zinc-300'
                                }`}
                              >
                                {log.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 4: BOT TELEGRAM */}
                {syncTab === 'telegram' && (
                  <div className="space-y-3 animate-in fade-in duration-150">
                    <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/25 space-y-2">
                      <div className="flex items-center gap-2 text-blue-300 font-bold text-xs">
                        <Bot className="w-4 h-4 text-blue-400" />
                        <span>Update Kuota &amp; Pulsa via Telegram Bot (@erson_commandcenter_bot)</span>
                      </div>
                      <p className="text-xs text-zinc-300 leading-relaxed">
                        Selain webhook otomatis dari Android, Anda juga bisa langsung memperbarui kuota atau pulsa kartu dengan meneruskan (forward) pesan SMS dari operator ke Bot Telegram Command Center!
                      </p>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="font-semibold text-zinc-200">Perintah Praktis di Bot Telegram:</div>
                      <div className="p-3 rounded-xl bg-black/40 border border-white/[0.08] space-y-2 font-mono text-[11px]">
                        <div>
                          <code className="text-cyan-300 font-bold">/kuota 18.5</code>
                          <span className="text-zinc-400 block text-[10px] font-sans">
                            &rarr; Mengatur sisa kuota SIM utama menjadi 18.5 GB
                          </span>
                        </div>
                        <div>
                          <code className="text-emerald-300 font-bold">/pulsa 35000</code>
                          <span className="text-zinc-400 block text-[10px] font-sans">
                            &rarr; Mengatur sisa saldo pulsa SIM utama menjadi Rp 35.000
                          </span>
                        </div>
                        <div>
                          <code className="text-purple-300 font-bold">/sim2 kuota 24 pulsa 15000</code>
                          <span className="text-zinc-400 block text-[10px] font-sans">
                            &rarr; Mengatur kuota &amp; pulsa pada Slot SIM 2
                          </span>
                        </div>
                        <div>
                          <code className="text-amber-300 font-bold">Forward SMS Operator</code>
                          <span className="text-zinc-400 block text-[10px] font-sans">
                            &rarr; Cukup forward pesan SMS dari 363/by.U/Indosat ke bot, bot akan mengekstrak otomatis!
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="p-4 border-t border-white/[0.08] bg-[#0E1015] flex items-center justify-between shrink-0">
                <span className="text-[11px] text-zinc-500 font-mono">
                  Autonomous Cellular Webhook Engine
                </span>
                <button
                  type="button"
                  onClick={() => setIsSyncModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.12] text-xs font-semibold text-white transition-colors"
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
