import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  Send,
  Copy,
  Check,
  X,
  Phone,
  Sparkles,
  BookOpenCheck,
  CheckSquare,
  GraduationCap,
  Target,
  Share2,
  Calendar,
  Smartphone,
  Settings,
  Clock,
  Zap,
  Activity,
  CheckCircle2,
  AlertCircle,
  Radio,
  Server,
  RefreshCw,
  Trash2,
  Key,
  ShieldCheck,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Task, KajianMudir, JadwalPelajaran, Goal, AppProfile, WAGatewayConfig, WAGatewayProvider, WADispatchLog } from '../../types';
import { getTodayDateString } from '../../lib/utils';
import { ModalPortal } from '../common/ModalPortal';
import {
  generateWhatsAppMessage,
  openWhatsAppDirect,
  formatWhatsAppPhoneNumber,
  getSavedWAGatewayConfig,
  getWADispatchLogs,
  clearWADispatchLogs,
  sendWhatsAppViaGateway,
  checkAndTrigger0530AutoDispatch,
  isBriefingLockedForDate,
  buildTodayKajianLastWeekNotes,
  syncStateToServerBackground,
  fetchServerSchedulerStatus,
  fetchFonnteDeviceStatus,
  FonnteDeviceStatus,
  ServerSchedulerStatusResponse,
  simulateServerCron0530,
  simulateServerCron0330,
  verifyDailyBriefingLockIntegrity,
  LockIntegrityReport,
} from '../../lib/whatsapp';
import { broadcastWAGatewayConfig, onWAGatewayConfigChange } from '../../lib/settingsSync';

interface WhatsAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: AppProfile;
  todayTasks: Task[];
  todayKajian: KajianMudir[];
  todayPelajaran: JadwalPelajaran[];
  goals: Goal[];
  allKajianList?: KajianMudir[];
  onNotify?: (message: string, type: 'success' | 'info' | 'alert') => void;
}

type TabType = 'briefing' | 'automation' | 'gateway' | 'logs';

export const WhatsAppModal: React.FC<WhatsAppModalProps> = ({
  isOpen,
  onClose,
  profile,
  todayTasks,
  todayKajian,
  todayPelajaran,
  goals,
  allKajianList = [],
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('briefing');
  const [gatewayConfig, setGatewayConfig] = useState<WAGatewayConfig>(() => getSavedWAGatewayConfig());
  const [logs, setLogs] = useState<WADispatchLog[]>(() => getWADispatchLogs());

  // Form State for Sending
  const [phoneNumber, setPhoneNumber] = useState(gatewayConfig.recipientPhone || profile.phone || '6282247134797');
  const [templateCategory, setTemplateCategory] = useState<'full' | 'kajian_0330' | 'kajian' | 'tasks' | 'pelajaran' | 'goals'>('full');
  const [messageText, setMessageText] = useState('');
  const [copied, setCopied] = useState(false);
  const [customNote, setCustomNote] = useState('');
  const hasTodayKajian = todayKajian && todayKajian.length > 0;
  const [lastWeekNotes, setLastWeekNotes] = useState<string>(() =>
    hasTodayKajian ? (buildTodayKajianLastWeekNotes(todayKajian) || '') : ''
  );
  const [showNotesEditor, setShowNotesEditor] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [serverStatus, setServerStatus] = useState<ServerSchedulerStatusResponse | null>(null);
  const [deviceStatus, setDeviceStatus] = useState<FonnteDeviceStatus | null>(null);
  const [isRefreshingDevice, setIsRefreshingDevice] = useState(false);

  const [integrityReport, setIntegrityReport] = useState<LockIntegrityReport | null>(null);
  const [isVerifyingIntegrity, setIsVerifyingIntegrity] = useState(false);

  const runIntegrityVerification = async (autoHeal: boolean = true) => {
    setIsVerifyingIntegrity(true);
    try {
      const rep = await verifyDailyBriefingLockIntegrity(undefined, autoHeal);
      setIntegrityReport(rep);
      setGatewayConfig(getSavedWAGatewayConfig());
    } catch (e) {
      console.warn('Error running integrity verification:', e);
    } finally {
      setIsVerifyingIntegrity(false);
    }
  };

  const loadServerStatus = async () => {
    setIsRefreshingDevice(true);
    try {
      const [res, devRes] = await Promise.all([
        fetchServerSchedulerStatus(),
        fetchFonnteDeviceStatus(),
      ]);
      setServerStatus(res);
      setDeviceStatus(devRes);
      const serverLogs = res.dispatchLogs;
      if (serverLogs && Array.isArray(serverLogs)) {
        const localLogs = getWADispatchLogs();
        const combined = [...serverLogs, ...localLogs];
        const uniqueMap = new Map<string, WADispatchLog>();
        for (const item of combined) {
          if (item && item.id && !uniqueMap.has(item.id)) {
            uniqueMap.set(item.id, item);
          }
        }
        setLogs(Array.from(uniqueMap.values()).slice(0, 50));
      }
    } catch {
      // ignore fetch error
    } finally {
      setIsRefreshingDevice(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadServerStatus();
      runIntegrityVerification(true);
      // Sync fresh snapshot to server daemon cache
      syncStateToServerBackground({
        profile,
        tasks: todayTasks,
        kajian: allKajianList.length > 0 ? allKajianList : todayKajian,
        pelajaran: todayPelajaran,
        goals,
        gatewayConfig,
      });
    }
  }, [isOpen, activeTab]);

  // Sync phone number if gatewayConfig changes
  useEffect(() => {
    if (gatewayConfig.recipientPhone) {
      setPhoneNumber(gatewayConfig.recipientPhone);
    }
  }, [gatewayConfig.recipientPhone]);

  // Listen to remote changes on other devices
  useEffect(() => {
    const unsub = onWAGatewayConfigChange((newConfig) => {
      setGatewayConfig(newConfig);
      if (newConfig.recipientPhone) {
        setPhoneNumber(newConfig.recipientPhone);
      }
    });
    return unsub;
  }, []);

  // Update lastWeekNotes only for today's scheduled kajian
  useEffect(() => {
    if (todayKajian && todayKajian.length > 0) {
      const derived = buildTodayKajianLastWeekNotes(todayKajian) || '';
      setLastWeekNotes(derived);
    } else {
      setLastWeekNotes('');
    }
  }, [todayKajian]);

  // Regenerate message when template category or data changes
  useEffect(() => {
    const rawMessage = generateWhatsAppMessage({
      profile,
      tasks: todayTasks,
      kajian: todayKajian,
      pelajaran: todayPelajaran,
      goals,
      category: templateCategory,
      recipientPhone: phoneNumber,
      allKajianList,
      lastWeekKajianNotes: hasTodayKajian ? lastWeekNotes : undefined,
    });

    if (customNote.trim()) {
      setMessageText(`${rawMessage}\n\n📝 *Catatan Tambahan:*\n${customNote.trim()}`);
    } else {
      setMessageText(rawMessage);
    }
  }, [
    profile,
    todayTasks,
    todayKajian,
    todayPelajaran,
    goals,
    allKajianList,
    templateCategory,
    phoneNumber,
    customNote,
    lastWeekNotes,
    hasTodayKajian,
  ]);

  const refreshLogs = () => {
    setLogs(getWADispatchLogs());
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(messageText);
    setCopied(true);
    onNotify?.('Format pesan WhatsApp berhasil disalin!', 'success');
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSendGateway = async () => {
    setIsSending(true);
    try {
      const res = await sendWhatsAppViaGateway({
        phone: phoneNumber,
        message: messageText,
        config: gatewayConfig,
        category: templateCategory,
      });

      refreshLogs();
      if (res.success) {
        onNotify?.(res.message, 'success');
      } else {
        onNotify?.('Gagal kirim via gateway: ' + res.message, 'alert');
      }
    } catch (e: any) {
      onNotify?.('Gagal: ' + e.message, 'alert');
    } finally {
      setIsSending(false);
    }
  };

  const handleSendDirect = () => {
    openWhatsAppDirect(phoneNumber, messageText);
    onNotify?.('Membuka WhatsApp Web / App...', 'info');
  };

  const handleSaveGatewaySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await broadcastWAGatewayConfig(gatewayConfig);
    await syncStateToServerBackground({
      profile,
      tasks: todayTasks,
      kajian: allKajianList.length > 0 ? allKajianList : todayKajian,
      pelajaran: todayPelajaran,
      goals,
      gatewayConfig,
    });
    loadServerStatus();
    onNotify?.('Pengaturan WhatsApp Gateway disimpan & disinkronkan ke seluruh device serta background server daemon!', 'success');
  };

  const handleTestGatewayConnection = async () => {
    setIsSending(true);
    setTestResult(null);
    try {
      const testMsg = `🔔 *TES KONEKSI WHATSAPP GATEWAY*\n\nAlhamdulillah, koneksi dari Command Center Pribadi ke ${gatewayConfig.provider.toUpperCase()} berhasil terhubung dengan lancar.\n\n📅 Waktu: ${new Date().toLocaleString('id-ID')}`;
      const res = await sendWhatsAppViaGateway({
        phone: gatewayConfig.recipientPhone || phoneNumber,
        message: testMsg,
        config: gatewayConfig,
        category: 'Test Koneksi',
      });

      refreshLogs();
      setTestResult({
        success: res.success,
        message: res.message,
      });

      if (res.success) {
        onNotify?.('Tes koneksi WA Gateway sukses!', 'success');
      } else {
        onNotify?.('Tes koneksi gagal: ' + res.message, 'alert');
      }
    } catch (e: any) {
      setTestResult({
        success: false,
        message: e?.message || 'Gagal terhubung',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleSimulateServerDaemon = async () => {
    setIsSending(true);
    try {
      const res = await simulateServerCron0530();
      refreshLogs();
      loadServerStatus();
      if (res.success) {
        onNotify?.('Eksekusi Daemon Server Sukses: ' + res.message, 'success');
      } else {
        onNotify?.('Eksekusi Daemon Server Gagal: ' + res.message, 'alert');
      }
    } catch (err: any) {
      onNotify?.('Error simulasi server: ' + err.message, 'alert');
    } finally {
      setIsSending(false);
    }
  };

  const handleSimulate0330ServerDaemon = async () => {
    setIsSending(true);
    try {
      const res = await simulateServerCron0330();
      refreshLogs();
      loadServerStatus();
      if (res.success) {
        onNotify?.('Uji Pengingat Kajian 03:30 Sukses: ' + res.message, 'success');
      } else {
        onNotify?.('Uji Pengingat Kajian 03:30 Gagal: ' + res.message, 'alert');
      }
    } catch (err: any) {
      onNotify?.('Error simulasi 03:30 server: ' + err.message, 'alert');
    } finally {
      setIsSending(false);
    }
  };

  const handleSimulate0530Dispatch = async () => {
    setIsSending(true);
    try {
      const res = await checkAndTrigger0530AutoDispatch(
        {
          profile,
          tasks: todayTasks,
          kajian: todayKajian,
          pelajaran: todayPelajaran,
          goals,
          recipientPhone: phoneNumber,
          allKajianList: allKajianList.length > 0 ? allKajianList : todayKajian,
          lastWeekKajianNotes: lastWeekNotes,
        },
        true // force simulate now
      );
      refreshLogs();
      if (res.triggered) {
        onNotify?.(res.message, 'success');
      } else {
        onNotify?.(res.message, 'info');
      }
    } catch (err: any) {
      onNotify?.('Error simulasi 04:00: ' + err.message, 'alert');
    } finally {
      setIsSending(false);
    }
  };

  const todayDateStr = getTodayDateString();
  const is0330ReminderDoneToday =
    gatewayConfig.lastSent0330Date === todayDateStr ||
    serverStatus?.lastSent0330Date === todayDateStr ||
    serverStatus?.kajian0330Status === 'selesai';
  const is0330SkippedToday =
    !is0330ReminderDoneToday &&
    (serverStatus?.kajian0330Status === 'terlewat' || serverStatus?.skipped0330Date === todayDateStr);
  const isBriefingCompletedToday =
    isBriefingLockedForDate(todayDateStr) ||
    gatewayConfig.lastSent0530Date === todayDateStr ||
    serverStatus?.lastSent0530Date === todayDateStr ||
    serverStatus?.dailyBriefingStatus === 'selesai';
  const isBriefingSkippedToday =
    !isBriefingCompletedToday &&
    (serverStatus?.dailyBriefingStatus === 'terlewat' || serverStatus?.skipped0400Date === todayDateStr);
  const alertedTodayIds = Array.from(
    new Set([
      ...(gatewayConfig.alertedKajian1hIds?.[todayDateStr] || []),
      ...(serverStatus?.alertedKajian1hIdsToday || []),
    ])
  );
  const alertedTodayCount = todayKajian.filter((k) => alertedTodayIds.includes(k.id)).length;
  const isNightReminderDoneToday =
    gatewayConfig.lastSent2100Date === todayDateStr ||
    serverStatus?.lastSent2100Date === todayDateStr;

  // Raycast Keyboard Shortcuts (ESC to close, Cmd/Ctrl+Enter to execute primary action)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        if (activeTab === 'briefing' && !isSending && phoneNumber) {
          handleSendGateway();
        } else if (activeTab === 'automation' && !isSending) {
          handleSimulateServerDaemon();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, activeTab, isSending, phoneNumber, messageText, gatewayConfig]);

  if (!isOpen) return null;

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4 animate-in fade-in duration-150">
        <div className="relative w-full max-w-4xl h-[86vh] max-h-[760px] bg-[#12141A]/95 border border-white/[0.12] rounded-2xl shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.12)] backdrop-blur-2xl overflow-hidden flex flex-col modal-enter">
          {/* Raycast Subtle Ambient Top Glow */}
          <div className="absolute -top-24 left-1/4 w-96 h-36 bg-[#FF6363]/[0.07] rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -top-24 right-1/4 w-80 h-32 bg-emerald-500/[0.05] rounded-full blur-3xl pointer-events-none" />

          {/* Raycast Top Command Bar Header */}
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 border-b border-white/[0.08] bg-[#161822]/75 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FF6363]/20 to-[#FF5252]/10 border border-[#FF6363]/30 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.15)] flex items-center justify-center text-[#FF6363] shrink-0">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-semibold text-white tracking-tight truncate">
                    WhatsApp Executive Gateway
                  </h2>
                  <span className="text-zinc-600" aria-hidden="true">/</span>
                  <span className="text-xs font-mono text-zinc-400 uppercase">
                    {gatewayConfig.provider}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-400 font-mono tabular-nums mt-0.5">
                  {deviceStatus && (
                    <>
                      <span className={deviceStatus.connected ? 'text-emerald-400' : 'text-rose-400'}>
                        Device: {deviceStatus.connected ? `Terhubung (${deviceStatus.device || 'Fonnte'})` : 'Terputus'}
                      </span>
                      {deviceStatus.quota !== undefined && (
                        <>
                          <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                          <span className="text-zinc-300">Kuota: {deviceStatus.quota}</span>
                        </>
                      )}
                      <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                    </>
                  )}
                  <span
                    className={
                      isBriefingCompletedToday
                        ? 'text-emerald-400'
                        : isBriefingSkippedToday
                        ? 'text-amber-400'
                        : 'text-zinc-400'
                    }
                  >
                    Briefing 04:00: {isBriefingCompletedToday ? 'Selesai' : isBriefingSkippedToday ? 'Terlewat' : gatewayConfig.autoSend0530 ? 'Aktif' : 'Non-aktif'}
                  </span>
                  {hasTodayKajian && (
                    <>
                      <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                      <span className={alertedTodayCount > 0 ? 'text-emerald-400' : 'text-zinc-400'}>
                        H-1 Jam Kajian: {alertedTodayCount}/{todayKajian.length} Selesai
                      </span>
                    </>
                  )}
                  {serverStatus?.serverTimeWib && (
                    <>
                      <span className="text-zinc-600 hidden md:inline" aria-hidden="true">&middot;</span>
                      <span className="text-zinc-500 hidden md:inline">
                        {serverStatus.serverTimeWib}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Raycast Segmented Navigation Bar + ESC */}
            <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B0C0E]/90 border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setActiveTab('briefing')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
                    activeTab === 'briefing'
                      ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  <Zap className={`w-3.5 h-3.5 ${activeTab === 'briefing' ? 'text-[#FF6363]' : 'text-zinc-500'}`} />
                  <span>Composer</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('automation')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
                    activeTab === 'automation'
                      ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  <Clock className={`w-3.5 h-3.5 ${activeTab === 'automation' ? 'text-[#FF6363]' : 'text-zinc-500'}`} />
                  <span>Otomatisasi</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('gateway')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
                    activeTab === 'gateway'
                      ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  <Settings className={`w-3.5 h-3.5 ${activeTab === 'gateway' ? 'text-[#FF6363]' : 'text-zinc-500'}`} />
                  <span>Gateway</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('logs');
                    refreshLogs();
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
                    activeTab === 'logs'
                      ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  <Activity className={`w-3.5 h-3.5 ${activeTab === 'logs' ? 'text-[#FF6363]' : 'text-zinc-500'}`} />
                  <span className="tabular-nums">Log ({logs.length})</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup WhatsApp Executive Gateway"
                className="p-1.5 text-zinc-400 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors flex items-center gap-1.5"
              >
                <span className="raycast-kbd hidden sm:inline-flex">ESC</span>
                <X className="w-4 h-4 sm:hidden" />
              </button>
            </div>
          </div>

          {/* Raycast Modal Body */}
          <div className="relative z-10 p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
            {/* Supabase HTTP 402 Egress Quota Alert Banner */}
            {serverStatus?.supabaseStatus?.status === 'quota_exceeded' && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-semibold text-amber-100">
                    Kuota Egress Supabase Terbatas (HTTP 402) — Mode Cache Lokal Aktif
                  </div>
                  <p className="text-[11px] text-amber-200/80 leading-relaxed">
                    Sinkronisasi cloud Supabase dijeda sementara karena batas egress tercapai. WhatsApp Gateway &amp; Daemon Scheduler 24/7 tetap beroperasi normal menggunakan snapshot cache server lokal.
                  </p>
                </div>
              </div>
            )}
            {/* TAB 1: COMPOSER & BRIEFING EDITOR */}
            {activeTab === 'briefing' && (
              <div className="space-y-4">
                {/* Top Command Controls: Recipient & Segmented Template Selector */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-end">
                  <div className="lg:col-span-5">
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                      Nomor WhatsApp Tujuan
                    </label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="6281234567890"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-[#0B0C0E]/90 border border-white/[0.08] text-xs text-zinc-100 font-mono tabular-nums focus:outline-none focus:border-white/[0.22] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-7">
                    <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                      Template Format Pesan
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1 p-1 bg-[#0B0C0E]/90 border border-white/[0.08] rounded-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.03)]">
                      <button
                        type="button"
                        onClick={() => setTemplateCategory('kajian_0330')}
                        className={`px-2 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap truncate transition-all ${
                          templateCategory === 'kajian_0330'
                            ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40 shadow-sm'
                            : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                        }`}
                        title="Pengingat Kajian 03:30 (Format: Bismillah, Kegiatan hari ini)"
                      >
                        Kajian 03:30
                      </button>
                      <button
                        type="button"
                        onClick={() => setTemplateCategory('full')}
                        className={`px-2 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap truncate transition-all ${
                          templateCategory === 'full'
                            ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
                            : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                        }`}
                      >
                        Briefing 04:00
                      </button>
                      <button
                        type="button"
                        onClick={() => setTemplateCategory('kajian')}
                        className={`px-2 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap truncate transition-all ${
                          templateCategory === 'kajian'
                            ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
                            : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                        }`}
                      >
                        Kajian &amp; Catatan
                      </button>
                      <button
                        type="button"
                        onClick={() => setTemplateCategory('tasks')}
                        className={`px-2 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap truncate transition-all ${
                          templateCategory === 'tasks'
                            ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
                            : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                        }`}
                      >
                        Tugas
                      </button>
                      <button
                        type="button"
                        onClick={() => setTemplateCategory('pelajaran')}
                        className={`px-2 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap truncate transition-all ${
                          templateCategory === 'pelajaran'
                            ? 'bg-white/[0.1] text-white border border-white/[0.12] shadow-sm'
                            : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                        }`}
                      >
                        Pelajaran
                      </button>
                    </div>
                  </div>
                </div>

                {/* Raycast Inspector Row: Last Session Kajian Notes */}
                {hasTodayKajian ? (
                  <div className="rounded-xl bg-[#161822]/75 border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] px-4 py-3 space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setShowNotesEditor(!showNotesEditor)}
                      className="w-full flex items-center justify-between gap-3 text-left"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-zinc-300 shrink-0">
                          <BookOpenCheck className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className="font-semibold text-zinc-100 truncate">
                            Catatan Sesi Lalu: {todayKajian.map((k) => k.title).join(', ')}
                          </span>
                          <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                          <span className={lastWeekNotes ? 'text-emerald-400 font-mono text-[11px]' : 'text-zinc-500 font-mono text-[11px]'}>
                            {lastWeekNotes ? 'Disertakan otomatis' : 'Belum ada catatan lalu'}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-zinc-400 shrink-0">
                        <span>{showNotesEditor ? 'Tutup' : 'Sesuaikan'}</span>
                        {showNotesEditor ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </div>
                    </button>

                    {showNotesEditor && (
                      <div className="pt-2.5 border-t border-white/[0.06]">
                        <textarea
                          rows={3}
                          value={lastWeekNotes}
                          onChange={(e) => setLastWeekNotes(e.target.value)}
                          placeholder="Ketik ringkasan materi kajian sesi sebelumnya untuk dilampirkan di briefing hari ini..."
                          className="w-full p-3 rounded-lg bg-[#0B0C0E]/90 border border-white/[0.08] text-xs text-zinc-200 leading-relaxed focus:outline-none focus:border-white/[0.22]"
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="px-4 py-2.5 rounded-xl bg-[#161822]/50 border border-white/[0.07] text-xs text-zinc-400 flex items-center gap-2.5">
                    <BookOpenCheck className="w-4 h-4 text-zinc-500 shrink-0" />
                    <span>
                      Hari ini tidak ada jadwal kajian mudir &middot; Bagian catatan pertemuan sebelumnya ditiadakan otomatis.
                    </span>
                  </div>
                )}

                {/* Raycast Code/Markdown Editor Surface */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label className="text-[11px] font-medium text-zinc-400">
                      Isi &amp; Pratinjau Pesan WhatsApp
                    </label>
                    <span className="text-[11px] text-zinc-500 font-mono tabular-nums">
                      {messageText.length} karakter
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#0B0C0E]/95 border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] overflow-hidden focus-within:border-white/[0.22] transition-colors">
                    <textarea
                      rows={12}
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      className="w-full p-4 bg-transparent text-xs font-mono text-zinc-200 placeholder-zinc-600 focus:outline-none leading-relaxed"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: RAYCAST AUTOMATION & DAEMON INSPECTOR */}
            {activeTab === 'automation' && (
              <div className="space-y-4">
                {/* Raycast Command List Container */}
                <div className="rounded-xl bg-[#161822]/70 border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] divide-y divide-white/[0.06] overflow-hidden">
                  <div className="px-4 py-3 bg-[#0B0C0E]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className={`w-2 h-2 rounded-full ${serverStatus?.active === false ? 'bg-rose-400' : 'bg-emerald-400'}`} />
                      <span className="font-semibold text-zinc-100">
                        Background Daemon 24/7
                      </span>
                      <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                      <span className="text-zinc-400 font-mono tabular-nums">
                        {todayDateStr}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-zinc-400">
                      <span>
                        Waktu Server: <span className="text-zinc-200 font-semibold">{serverStatus?.serverTimeWib || 'Memuat...'}</span>
                      </span>
                      <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                      <span className={deviceStatus?.connected ? 'text-emerald-400' : 'text-rose-400'}>
                        Fonnte: {deviceStatus?.connected ? `Terhubung (${deviceStatus.quota ?? '-'} kuota)` : deviceStatus?.deviceStatus || 'Memeriksa...'}
                      </span>
                    </div>
                  </div>

                  {/* Command Row 0: 03:30 Subuh Pengingat Kajian Hari Ini */}
                  <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-300 shrink-0 mt-0.5">
                        <Sparkles className="w-4 h-4 text-amber-400" />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-zinc-100">Pengingat Kajian Mudir Hari Ini</span>
                          <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                          <span className="font-mono tabular-nums text-amber-400">03:30 WIB</span>
                        </div>
                        <p className="text-[11px] text-zinc-400">
                          Format: Bismillah, Kegiatan hari ini (Hari Ke - N) dengan ringkasan tausiyah sesi lalu.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono tabular-nums shrink-0 pl-11 sm:pl-0">
                      {is0330ReminderDoneToday ? (
                        <span className="text-emerald-400 font-semibold flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>Selesai</span>
                        </span>
                      ) : is0330SkippedToday ? (
                        <span className="text-amber-400 font-semibold flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>Terlewat (Lewat Jam)</span>
                        </span>
                      ) : (
                        <span className="text-zinc-300">
                          {gatewayConfig.autoSend0330 !== false ? 'Terjadwal 03:30' : 'Non-aktif'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Command Row 1: 04:00 Subuh Daily Briefing */}
                  <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-zinc-300 shrink-0 mt-0.5">
                        <Zap className="w-4 h-4 text-[#FF6363]" />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-zinc-100">Briefing Eksekutif Subuh</span>
                          <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                          <span className="font-mono tabular-nums text-zinc-400">04:00 WIB</span>
                        </div>
                        <p className="text-[11px] text-zinc-400">
                          Rangkuman jadwal kajian hari ini, catatan pertemuan lalu, tugas prioritas, dan jadwal mengajar.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono tabular-nums shrink-0 pl-11 sm:pl-0">
                      {isBriefingCompletedToday ? (
                        <span className="text-emerald-400 font-semibold flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>Selesai</span>
                        </span>
                      ) : isBriefingSkippedToday ? (
                        <span className="text-amber-400 font-semibold flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>Terlewat (Lewat Jam)</span>
                        </span>
                      ) : (
                        <span className="text-zinc-300">
                          {gatewayConfig.autoSend0530 ? 'Terjadwal 04:00' : 'Non-aktif'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Command Row 2: 1-Hour Before Kajian Reminder */}
                  <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-zinc-300 shrink-0 mt-0.5">
                        <Clock className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-zinc-100">Pengingat 1 Jam Sebelum Kajian</span>
                          <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                          <span className="font-mono tabular-nums text-zinc-400">Otomatis H-1 Jam</span>
                        </div>
                        {hasTodayKajian ? (
                          <div className="space-y-1 pt-0.5">
                            {todayKajian.map((k) => {
                              const isKajianAlerted = alertedTodayIds.includes(k.id);
                              return (
                                <div key={k.id} className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
                                  <span className="text-zinc-300">{k.time_start} WIB</span>
                                  <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                                  <span className="font-sans text-zinc-200 font-medium">{k.title}</span>
                                  <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                                  <span className={isKajianAlerted ? 'text-emerald-400 font-semibold' : 'text-zinc-400'}>
                                    {isKajianAlerted ? 'Selesai Terkirim' : 'Menunggu H-1 Jam'}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-[11px] text-zinc-400">
                            Tidak ada jadwal kajian mudir pada hari ini.
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono tabular-nums shrink-0 pl-11 sm:pl-0">
                      {hasTodayKajian ? (
                        alertedTodayCount === todayKajian.length ? (
                          <span className="text-emerald-400 font-semibold flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span>Selesai ({alertedTodayCount}/{todayKajian.length})</span>
                          </span>
                        ) : (
                          <span className="text-zinc-300">
                            {alertedTodayCount}/{todayKajian.length} Selesai
                          </span>
                        )
                      ) : (
                        <span className="text-zinc-500">Tidak Ada Jadwal</span>
                      )}
                    </div>
                  </div>

                  {/* Command Row 3: 21:00 Night Reminder */}
                  <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-zinc-300 shrink-0 mt-0.5">
                        <BookOpenCheck className="w-4 h-4 text-purple-400" />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-zinc-100">Pengingat Evaluasi Catatan Kajian</span>
                          <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                          <span className="font-mono tabular-nums text-zinc-400">21:00 WIB</span>
                        </div>
                        <p className="text-[11px] text-zinc-400">
                          Mengingatkan pengisian ringkasan materi kajian mudir sebelum beristirahat malam.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono tabular-nums shrink-0 pl-11 sm:pl-0">
                      {isNightReminderDoneToday ? (
                        <span className="text-emerald-400 font-semibold flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>Selesai</span>
                        </span>
                      ) : (
                        <span className="text-zinc-300">
                          {gatewayConfig.autoSend2100 ? 'Terjadwal 21:00' : 'Non-aktif'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Raycast Action Card: Real-Time Lock Integrity & Anti-Duplicate Cloud Sync */}
                <div className="rounded-xl bg-[#161822]/90 border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] p-4 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                        <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-semibold text-zinc-100">
                            Integritas Kunci Briefing &amp; Real-Time Cloud Sync
                          </h4>
                          {integrityReport?.isConsistent ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                              Konsisten &amp; Aman
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-300">
                              Perlu Sinkronisasi
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-400">
                          Memvalidasi flag localStorage terhadap database Supabase Cloud &amp; Daemon Autonomous
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => runIntegrityVerification(true)}
                      disabled={isVerifyingIntegrity}
                      className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-zinc-200 hover:text-white flex items-center gap-2 transition-all disabled:opacity-50 shrink-0 cursor-pointer self-start sm:self-auto"
                      title="Verifikasi status kunci harian terhadap database Supabase"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 text-zinc-300 ${isVerifyingIntegrity ? 'animate-spin' : ''}`} />
                      <span>{isVerifyingIntegrity ? 'Memverifikasi...' : 'Verifikasi Integritas'}</span>
                    </button>
                  </div>

                  {/* 3 Pillars of Integrity: Local Storage, Supabase Cloud, Background Daemon */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    {/* Pillar 1: LocalStorage */}
                    <div className="p-3 rounded-lg bg-[#0B0C0E]/70 border border-white/[0.06] space-y-1">
                      <span className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider block">
                        Kunci Lokal (localStorage)
                      </span>
                      <div className="flex items-center gap-1.5 text-xs font-mono">
                        {integrityReport?.localStatus === 'completed' ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span className="text-emerald-400 font-semibold">Terkunci (Selesai)</span>
                          </>
                        ) : integrityReport?.localStatus === 'in_progress' ? (
                          <>
                            <Activity className="w-3.5 h-3.5 text-amber-400 animate-pulse shrink-0" />
                            <span className="text-amber-400 font-semibold">Sedang Diproses</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                            <span className="text-zinc-300">Standby (04:00)</span>
                          </>
                        )}
                      </div>
                      <span className="text-[10px] text-zinc-500 block truncate">
                        Key: wa_briefing_lock_{getTodayDateString()}
                      </span>
                    </div>

                    {/* Pillar 2: Supabase Cloud Database */}
                    <div className="p-3 rounded-lg bg-[#0B0C0E]/70 border border-white/[0.06] space-y-1">
                      <span className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider block">
                        Supabase Cloud (Tabel Notes)
                      </span>
                      <div className="flex items-center gap-1.5 text-xs font-mono">
                        {integrityReport?.remoteDbStatus === 'completed' ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span className="text-emerald-400 font-semibold">Tersimpan (Selesai)</span>
                          </>
                        ) : integrityReport?.remoteDbStatus === 'offline_or_error' ? (
                          <>
                            <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span className="text-amber-400 font-semibold">Offline / Standby</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                            <span className="text-zinc-300">Menunggu Jadwal</span>
                          </>
                        )}
                      </div>
                      <span className="text-[10px] text-zinc-500 block truncate">
                        Sinkron multi-perangkat real-time
                      </span>
                    </div>

                    {/* Pillar 3: Server Daemon 04:00 */}
                    <div className="p-3 rounded-lg bg-[#0B0C0E]/70 border border-white/[0.06] space-y-1">
                      <span className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider block">
                        Daemon Server 04:00 WIB
                      </span>
                      <div className="flex items-center gap-1.5 text-xs font-mono">
                        {integrityReport?.serverDaemonStatus === 'completed' ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span className="text-emerald-400 font-semibold">Terkirim Selesai</span>
                          </>
                        ) : integrityReport?.serverDaemonStatus === 'pending' ? (
                          <>
                            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse shrink-0" />
                            <span className="text-zinc-200">Autonomous Aktif</span>
                          </>
                        ) : (
                          <>
                            <Server className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                            <span className="text-zinc-400">Offline</span>
                          </>
                        )}
                      </div>
                      <span className="text-[10px] text-zinc-500 block truncate">
                        Waktu Server: {serverStatus?.serverTimeWib || 'WIB Aktif'}
                      </span>
                    </div>
                  </div>

                  {/* Diagnostic Message & Healing Notification */}
                  {integrityReport?.message && (
                    <div className="p-2.5 rounded-lg bg-black/40 border border-white/[0.04] text-[11px] text-zinc-300 flex items-start gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <span>{integrityReport.message}</span>
                        {integrityReport.autoHealed && (
                          <span className="ml-1 text-emerald-400 font-semibold">
                            (Auto-Heal aktif: state lokal dan cloud kini telah diselaraskan)
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Raycast Action Card: Manual Server Trigger */}
                <div className="rounded-xl bg-[#161822]/70 border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-zinc-300 shrink-0">
                      <Server className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-semibold text-zinc-100">
                        Eksekusi Langsung dari Server Cloud
                      </h4>
                      <p className="text-[11px] text-zinc-400 truncate">
                        Uji pengiriman briefing saat ini melalui daemon server ke {gatewayConfig.recipientPhone || phoneNumber}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleSimulate0330ServerDaemon}
                      disabled={isSending}
                      className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-semibold flex items-center gap-1.5 transition-all disabled:opacity-50 whitespace-nowrap"
                      title="Uji Pengingat Kajian 03:30 WIB Langsung dari Server Daemon"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>Uji Kajian 03:30</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSimulateServerDaemon}
                      disabled={isSending}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-2 shadow-[0_0_20px_rgba(255,99,99,0.25),inset_0_1px_0_rgba(255,255,255,0.25)] transition-all disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Server className={`w-3.5 h-3.5 ${isSending ? 'animate-spin' : ''}`} />
                      <span>Uji Briefing 04:00</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: RAYCAST EXTENSION PREFERENCES (GATEWAY CONFIG) */}
            {activeTab === 'gateway' && (
              <form id="wa-gateway-form" onSubmit={handleSaveGatewaySettings} className="space-y-4">
                {/* Live Fonnte Device Status Card */}
                <div className="rounded-xl bg-[#161822]/90 border border-white/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                        deviceStatus?.connected
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                          : 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                      }`}
                    >
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-white">Status Perangkat Pengirim Gateway</span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border ${
                            deviceStatus?.connected
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          }`}
                        >
                          {deviceStatus?.connected ? 'TERHUBUNG' : deviceStatus?.deviceStatus?.toUpperCase() || 'MEMERIKSA'}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-zinc-400">
                        Device: <span className="text-zinc-200">{deviceStatus?.device || '-'}</span>
                        {deviceStatus?.name ? ` (${deviceStatus.name})` : ''} &middot; Sisa Kuota:{' '}
                        <span className="text-emerald-400 font-semibold">{deviceStatus?.quota ?? '-'}</span>
                        {deviceStatus?.expired ? ` &middot; Expired: ${deviceStatus.expired}` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={loadServerStatus}
                    disabled={isRefreshingDevice}
                    className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-zinc-200 flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingDevice ? 'animate-spin' : ''}`} />
                    <span>Cek Device</span>
                  </button>
                </div>

                <div className="rounded-xl bg-[#161822]/70 border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] p-5 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                        Provider WhatsApp Gateway
                      </label>
                      <select
                        value={gatewayConfig.provider}
                        onChange={(e) =>
                          setGatewayConfig({
                            ...gatewayConfig,
                            provider: e.target.value as WAGatewayProvider,
                            apiUrl:
                              e.target.value === 'fonnte'
                                ? 'https://api.fonnte.com/send'
                                : e.target.value === 'wablas'
                                ? 'https://pati.wablas.com/api/send-message'
                                : e.target.value === 'starsender'
                                ? 'https://api.starsender.online/api/send'
                                : gatewayConfig.apiUrl,
                          })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0C0E]/90 border border-white/[0.08] text-xs text-zinc-100 focus:outline-none focus:border-white/[0.22]"
                      >
                        <option value="fonnte">Fonnte (Rekomendasi Utama)</option>
                        <option value="wablas">Wablas API Gateway</option>
                        <option value="starsender">Starsender API</option>
                        <option value="waha">WAHA (Self-Hosted HTTP API)</option>
                        <option value="custom_webhook">Custom Webhook</option>
                        <option value="direct_wa">Direct WhatsApp Web/App</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                        Nomor WhatsApp Tujuan Default
                      </label>
                      <input
                        type="text"
                        placeholder="6281234567890"
                        value={gatewayConfig.recipientPhone}
                        onChange={(e) =>
                          setGatewayConfig({ ...gatewayConfig, recipientPhone: e.target.value.trim() })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0C0E]/90 border border-white/[0.08] text-xs text-zinc-100 font-mono tabular-nums focus:outline-none focus:border-white/[0.22]"
                      />
                    </div>
                  </div>

                  {gatewayConfig.provider !== 'direct_wa' && (
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
                        API Token ({gatewayConfig.provider.toUpperCase()})
                      </label>
                      <input
                        type="password"
                        placeholder="Masukkan token API dari dashboard provider..."
                        value={gatewayConfig.apiKey}
                        onChange={(e) =>
                          setGatewayConfig({ ...gatewayConfig, apiKey: e.target.value.trim() })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0C0E]/90 border border-white/[0.08] text-xs text-zinc-100 font-mono focus:outline-none focus:border-white/[0.22]"
                      />
                    </div>
                  )}

                  {/* Raycast Preference Toggles */}
                  <div className="pt-2 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="flex items-center justify-between p-3 rounded-xl bg-[#0B0C0E]/70 border border-white/[0.07] hover:border-white/[0.14] cursor-pointer transition-colors">
                      <div className="space-y-0.5 pr-2">
                        <span className="text-xs font-medium text-amber-200 block">
                          Pengingat Kajian 03:30 WIB
                        </span>
                        <span className="text-[11px] text-zinc-500 block">
                          Format kajian hari ini &amp; ringkasan lalu
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={gatewayConfig.autoSend0330 !== false}
                        onChange={(e) =>
                          setGatewayConfig({ ...gatewayConfig, autoSend0330: e.target.checked })
                        }
                        className="w-4 h-4 accent-amber-500 rounded cursor-pointer shrink-0"
                      />
                    </label>

                    <label className="flex items-center justify-between p-3 rounded-xl bg-[#0B0C0E]/70 border border-white/[0.07] hover:border-white/[0.14] cursor-pointer transition-colors">
                      <div className="space-y-0.5 pr-2">
                        <span className="text-xs font-medium text-zinc-100 block">
                          Briefing Subuh 04:00 WIB
                        </span>
                        <span className="text-[11px] text-zinc-500 block">
                          Kirim briefing harian lengkap
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={gatewayConfig.autoSend0530}
                        onChange={(e) =>
                          setGatewayConfig({ ...gatewayConfig, autoSend0530: e.target.checked })
                        }
                        className="w-4 h-4 accent-[#FF6363] rounded cursor-pointer shrink-0"
                      />
                    </label>

                    <label className="flex items-center justify-between p-3 rounded-xl bg-[#0B0C0E]/70 border border-white/[0.07] hover:border-white/[0.14] cursor-pointer transition-colors">
                      <div className="space-y-0.5 pr-2">
                        <span className="text-xs font-medium text-zinc-100 block">
                          Pengingat Catatan 21:00 WIB
                        </span>
                        <span className="text-[11px] text-zinc-500 block">
                          Evaluasi catatan kajian malam
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={gatewayConfig.autoSend2100}
                        onChange={(e) =>
                          setGatewayConfig({ ...gatewayConfig, autoSend2100: e.target.checked })
                        }
                        className="w-4 h-4 accent-[#FF6363] rounded cursor-pointer shrink-0"
                      />
                    </label>
                  </div>

                  {testResult && (
                    <div
                      className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                        testResult.success
                          ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'
                          : 'bg-rose-500/10 text-rose-300 border border-rose-500/30'
                      }`}
                    >
                      {testResult.success ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                      <span>{testResult.message}</span>
                    </div>
                  )}
                </div>
              </form>
            )}

            {/* TAB 4: RAYCAST TRANSMISSION LOGS */}
            {activeTab === 'logs' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-zinc-400">
                    Menampilkan <strong className="text-zinc-200 font-mono tabular-nums">{logs.length}</strong> transmisi terakhir
                  </span>
                  {logs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        clearWADispatchLogs();
                        refreshLogs();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-rose-500/15 text-xs text-zinc-300 hover:text-rose-300 border border-white/[0.08] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Bersihkan Log</span>
                    </button>
                  )}
                </div>

                {logs.length === 0 ? (
                  <div className="p-12 text-center text-zinc-500 text-xs border border-dashed border-white/[0.08] rounded-xl bg-[#161822]/40">
                    Belum ada riwayat transmisi pesan WhatsApp.
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#161822]/70 border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] divide-y divide-white/[0.05] overflow-hidden">
                    {logs.map((log) => (
                      <div
                        key={log.id}
                        className="px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-white/[0.03] transition-colors"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border ${
                              log.status === 'success'
                                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                                : 'bg-rose-500/10 border-rose-500/25 text-rose-400'
                            }`}
                          >
                            {log.status === 'success' ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <AlertCircle className="w-3.5 h-3.5" />
                            )}
                          </div>
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-zinc-100 truncate">
                                {log.category}
                              </span>
                              <span className="text-zinc-600" aria-hidden="true">&middot;</span>
                              <span className="font-mono tabular-nums text-zinc-400">
                                {log.recipient}
                              </span>
                            </div>
                            <p className="text-[11px] text-zinc-500 truncate">
                              {log.messagePreview}
                            </p>
                          </div>
                        </div>

                        <div className="text-[11px] text-zinc-500 font-mono tabular-nums shrink-0 pl-10 sm:pl-0">
                          {new Date(log.timestamp).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}{' '}
                          &middot; {log.provider.toUpperCase()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Raycast Signature Bottom Action Bar Footer */}
          <div className="relative z-10 px-5 py-3 border-t border-white/[0.08] bg-[#0E1015]/95 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 text-[11px] text-zinc-400 font-mono tabular-nums">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-zinc-300 font-medium">Raycast WA Hub</span>
              <span className="text-zinc-600" aria-hidden="true">&middot;</span>
              <span>{gatewayConfig.recipientPhone || phoneNumber}</span>
            </div>

            {/* Contextual Raycast Actions per Tab */}
            {activeTab === 'briefing' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-zinc-400" />}
                  <span>{copied ? 'Tersalin' : 'Salin'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSendDirect}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5 text-zinc-400" />
                  <span>WA Web</span>
                </button>

                <button
                  type="button"
                  onClick={handleSendGateway}
                  disabled={isSending || !phoneNumber}
                  className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-2 shadow-[0_0_20px_rgba(255,99,99,0.3),inset_0_1px_0_rgba(255,255,255,0.3)] transition-all disabled:opacity-50 whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSending ? 'Mengirim...' : 'Kirim via Gateway'}</span>
                  <span className="raycast-kbd !bg-black/25 !border-white/20 !text-white/90 hidden sm:inline-flex">⌘↵</span>
                </button>
              </div>
            )}

            {activeTab === 'automation' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadServerStatus}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Segarkan Status</span>
                </button>
                <button
                  type="button"
                  onClick={handleSimulateServerDaemon}
                  disabled={isSending}
                  className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-2 shadow-[0_0_20px_rgba(255,99,99,0.3),inset_0_1px_0_rgba(255,255,255,0.3)] transition-all disabled:opacity-50 whitespace-nowrap"
                >
                  <Server className={`w-3.5 h-3.5 ${isSending ? 'animate-spin' : ''}`} />
                  <span>Uji Kirim Server</span>
                  <span className="raycast-kbd !bg-black/25 !border-white/20 !text-white/90 hidden sm:inline-flex">⌘↵</span>
                </button>
              </div>
            )}

            {activeTab === 'gateway' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestGatewayConnection}
                  disabled={isSending}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSending ? 'animate-spin' : ''}`} />
                  <span>Uji Koneksi</span>
                </button>
                <button
                  type="submit"
                  form="wa-gateway-form"
                  className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-2 shadow-[0_0_20px_rgba(255,99,99,0.3),inset_0_1px_0_rgba(255,255,255,0.3)] transition-all whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Simpan Pengaturan</span>
                </button>
              </div>
            )}

            {activeTab === 'logs' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadServerStatus}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Segarkan Log</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
