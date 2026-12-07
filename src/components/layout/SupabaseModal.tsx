import React, { useState, useEffect } from 'react';
import {
  Database,
  Check,
  CheckSquare,
  Copy,
  RefreshCw,
  X,
  ShieldCheck,
  Download,
  Upload,
  AlertCircle,
  CheckCircle2,
  FileCode,
  Layers,
  Sparkles,
  Activity,
  AlertTriangle,
  ShieldAlert,
  Wrench,
  ExternalLink,
  MessageSquare,
  Settings,
  Bell,
  Smartphone,
  Radio,
  Key,
  Volume2,
  VolumeX,
  Command,
  Wallet,
  Send,
  Bot,
  Eye,
  EyeOff,
  Globe,
  Trash2,
  Terminal,
  ScrollText,
  BookOpenCheck,
  Sun,
  Moon,
} from 'lucide-react';
import {
  getSavedSupabaseConfig,
  saveSupabaseConfig,
  resetSupabaseClient,
  testSupabaseConnection,
  runSchemaDiagnostics,
  SchemaDiagnosticReport,
  SUPABASE_SQL_SCHEMA,
  KEUANGAN_SQL_SCHEMA,
  KHUTBAH_SQL_SCHEMA,
  KAJIAN_MIGRATION_SQL,
  SupabaseConfigState,
} from '../../lib/supabase';
import { StorageManager, getTaskSettingsConfig, saveTaskSettingsConfig } from '../../lib/storage';
import { ModalPortal } from '../common/ModalPortal';
import {
  getSavedWAGatewayConfig,
  sendWhatsAppViaGateway,
  syncStateToServerBackground,
} from '../../lib/whatsapp';
import {
  broadcastWAGatewayConfig,
  onWAGatewayConfigChange,
  broadcastTelegramConfig,
  onTelegramConfigChange,
} from '../../lib/settingsSync';
import { NotificationService } from '../../lib/notifications';
import { TelegramBotService, ServerTelegramStatusResponse } from '../../lib/telegram';
import { WAGatewayConfig, WAGatewayProvider, TelegramBotConfig, TelegramMessageLog, TaskSettingsConfig } from '../../types';
import { ThemeMode, getSavedTheme, applyTheme, getSavedHighContrast, applyHighContrast } from '../../lib/theme';

export type SettingsModalTab = 'appearance' | 'whatsapp' | 'telegram' | 'tasks' | 'diagnostic' | 'config' | 'notifications' | 'schema' | 'backup';
export type SupabaseModalTab = SettingsModalTab;

interface SupabaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfigChanged: () => void;
  initialTab?: SettingsModalTab;
  onOpenWhatsAppHub?: () => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  highContrast?: boolean;
  onToggleHighContrast?: () => void;
}

export const SupabaseModal: React.FC<SupabaseModalProps> = ({
  isOpen,
  onClose,
  onConfigChanged,
  initialTab = 'whatsapp',
  onOpenWhatsAppHub,
  theme: themeProp,
  onToggleTheme: onToggleThemeProp,
  highContrast: highContrastProp,
  onToggleHighContrast: onToggleHighContrastProp,
}) => {
  const [config, setConfig] = useState<SupabaseConfigState>(() => getSavedSupabaseConfig());
  const [activeTab, setActiveTab] = useState<SettingsModalTab>(initialTab);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedKeuanganSql, setCopiedKeuanganSql] = useState(false);
  const [copiedKhutbahSql, setCopiedKhutbahSql] = useState(false);

  // High Contrast & Appearance Settings State
  const [internalHighContrast, setInternalHighContrast] = useState<boolean>(() => {
    return typeof highContrastProp === 'boolean' ? highContrastProp : getSavedHighContrast();
  });
  const [currentThemeMode, setCurrentThemeMode] = useState<ThemeMode>(() => {
    return themeProp || getSavedTheme();
  });

  useEffect(() => {
    if (typeof highContrastProp === 'boolean') {
      setInternalHighContrast(highContrastProp);
    }
  }, [highContrastProp]);

  useEffect(() => {
    if (themeProp) {
      setCurrentThemeMode(themeProp);
    }
  }, [themeProp]);

  const handleToggleHighContrast = () => {
    const next = !internalHighContrast;
    setInternalHighContrast(next);
    applyHighContrast(next);
    if (onToggleHighContrastProp) {
      onToggleHighContrastProp();
    }
  };

  const handleSwitchTheme = (newMode: ThemeMode) => {
    setCurrentThemeMode(newMode);
    applyTheme(newMode);
    if (onToggleThemeProp && newMode !== themeProp) {
      onToggleThemeProp();
    }
  };
  const [copiedKajianSql, setCopiedKajianSql] = useState(false);
  const [copiedRemediation, setCopiedRemediation] = useState(false);
  const [schemaSubTab, setSchemaSubTab] = useState<'kajian' | 'khutbah' | 'keuangan' | 'full'>('kajian');
  const [importJson, setImportJson] = useState('');
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [wipingDummy, setWipingDummy] = useState(false);
  const [wipeDummyMessage, setWipeDummyMessage] = useState<string | null>(null);

  // WhatsApp Gateway Settings state (Multi-device synced)
  const [waConfig, setWaConfig] = useState<WAGatewayConfig>(() => getSavedWAGatewayConfig());
  const [waSaving, setWaSaving] = useState(false);
  const [waMessage, setWaMessage] = useState<string | null>(null);
  const [waTesting, setWaTesting] = useState(false);
  const [waTestResult, setWaTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);

  // Telegram Bot Settings state (Multi-device & Server daemon synced)
  const [tgConfig, setTgConfig] = useState<TelegramBotConfig>(() => TelegramBotService.getSavedConfig());
  const [tgSaving, setTgSaving] = useState(false);
  const [tgMessage, setTgMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [tgTesting, setTgTesting] = useState(false);
  const [tgTestResult, setTgTestResult] = useState<{ success: boolean; message: string; botInfo?: any } | null>(null);
  const [showTgToken, setShowTgToken] = useState(false);
  const [tgWebhookUrl, setTgWebhookUrl] = useState(() => {
    const saved = TelegramBotService.getSavedConfig();
    if (saved.webhookUrl) return saved.webhookUrl;
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/api/telegram/webhook`;
    }
    return '';
  });
  const [tgWebhookInfo, setTgWebhookInfo] = useState<any | null>(null);
  const [tgLoadingWebhook, setTgLoadingWebhook] = useState(false);
  const [tgSimulateCommand, setTgSimulateCommand] = useState('/tugas');
  const [tgSimulateOutput, setTgSimulateOutput] = useState<string | null>(null);
  const [tgLogs, setTgLogs] = useState<TelegramMessageLog[]>(() => TelegramBotService.getLogs());
  const [tgServerStatus, setTgServerStatus] = useState<ServerTelegramStatusResponse | null>(null);
  const [tgRefreshingServer, setTgRefreshingServer] = useState(false);

  // Browser Notification state
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>(() =>
    NotificationService.getPermissionStatus()
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => NotificationService.isSoundEnabled());
  const [notifTestSuccess, setNotifTestSuccess] = useState<boolean | null>(null);

  // Schema Diagnostic State
  const [diagnosticReport, setDiagnosticReport] = useState<SchemaDiagnosticReport | null>(null);
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [selectedDiagnosticTable, setSelectedDiagnosticTable] = useState<string | null>(null);

  // Task Evaluation Settings state
  const [taskSettings, setTaskSettings] = useState<TaskSettingsConfig>(() => getTaskSettingsConfig());
  const [taskSettingsMessage, setTaskSettingsMessage] = useState<string | null>(null);

  const handleSaveTaskSettings = (nextCfg: TaskSettingsConfig) => {
    saveTaskSettingsConfig(nextCfg);
    setTaskSettings(nextCfg);
    setTaskSettingsMessage(
      nextCfg.treatUncompletedAsFailed
        ? 'Pengaturan disimpan: Task yang tidak dikerjakan setelah deadline dianggap False / Gagal.'
        : 'Pengaturan disimpan: Task yang tidak dikerjakan TIDAK dianggap gagal (hanya pending biasa).'
    );
    onConfigChanged();
    setTimeout(() => setTaskSettingsMessage(null), 4000);
  };

  // Sync initial tab when reopened
  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Realtime multi-device sync listener for WhatsApp configuration
  useEffect(() => {
    const unsubscribe = onWAGatewayConfigChange((newConfig) => {
      setWaConfig(newConfig);
      setWaMessage('Pengaturan WhatsApp telah disinkronkan secara otomatis dari device lain!');
      setTimeout(() => setWaMessage(null), 4000);
    });
    return unsubscribe;
  }, []);

  // Realtime multi-device sync listener for Telegram Bot configuration
  useEffect(() => {
    const unsubscribe = onTelegramConfigChange((newConfig) => {
      setTgConfig(newConfig);
      setTgMessage({ text: 'Pengaturan Telegram Bot disinkronkan otomatis dari device lain!', type: 'info' });
      setTimeout(() => setTgMessage(null), 4000);
    });
    return unsubscribe;
  }, []);

  const loadServerTelegramStatus = async () => {
    setTgRefreshingServer(true);
    try {
      const statusRes = await TelegramBotService.fetchServerStatus();
      setTgServerStatus(statusRes);
      const local = TelegramBotService.getLogs();
      const serverLogs = Array.isArray(statusRes.logs) ? statusRes.logs : [];
      const mergedMap = new Map<string, TelegramMessageLog>();
      for (const item of [...serverLogs, ...local]) {
        if (item && item.id && !mergedMap.has(item.id)) {
          mergedMap.set(item.id, item);
        }
      }
      const mergedList = Array.from(mergedMap.values())
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 60);
      setTgLogs(mergedList);
    } catch {
      setTgLogs(TelegramBotService.getLogs());
    } finally {
      setTgRefreshingServer(false);
    }
  };

  // Refresh Telegram logs & server watchdog telemetry when tab is opened
  useEffect(() => {
    if (isOpen && activeTab === 'telegram') {
      loadServerTelegramStatus();
    }
  }, [isOpen, activeTab]);

  // Counts of local data
  const localTasks = StorageManager.getTasks();
  const localKajian = StorageManager.getKajian();
  const localPelajaran = StorageManager.getPelajaran();
  const localNotes = StorageManager.getNotes();
  const localProjects = StorageManager.getProjects();
  const localGoals = StorageManager.getGoals();
  const localTransactions = StorageManager.getTransactions();
  const localPockets = StorageManager.getPockets();
  const localDebts = StorageManager.getDebts();
  const localKhutbah = StorageManager.getKhutbah();
  const localMobileNetworks = StorageManager.getMobileNetworks();

  const handleRunDiagnostic = async () => {
    setIsDiagnosing(true);
    try {
      const report = await runSchemaDiagnostics({
        tasks: localTasks.length,
        kajian_mudir: localKajian.length,
        jadwal_pelajaran: localPelajaran.length,
        notes: localNotes.length,
        projects: localProjects.length,
        goals: localGoals.length,
        keuangan_transactions: localTransactions.length,
        keuangan_pockets: localPockets.length,
      });
      setDiagnosticReport(report);
    } catch (err: any) {
      console.error('Error running diagnostics:', err);
    } finally {
      setIsDiagnosing(false);
    }
  };

  // Auto-run diagnostics on open if diagnostic tab is active
  useEffect(() => {
    if (isOpen && activeTab === 'diagnostic' && !diagnosticReport && !isDiagnosing && config.connected) {
      handleRunDiagnostic();
    }
  }, [isOpen, activeTab, config.connected]);

  // Raycast Keyboard Shortcuts (ESC to close)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyRemediation = () => {
    if (!diagnosticReport?.remediationSql) return;
    navigator.clipboard.writeText(diagnosticReport.remediationSql);
    setCopiedRemediation(true);
    setTimeout(() => setCopiedRemediation(false), 2500);
  };

  const handleSaveSupabase = () => {
    saveSupabaseConfig(config);
    resetSupabaseClient();
    onConfigChanged();
    setTestResult({ success: true, message: 'Kredensial Supabase berhasil disimpan! Realtime sinkronisasi aktif.' });
  };

  const handleTestSupabase = async () => {
    if (!config.url || !config.anonKey) {
      setTestResult({ success: false, message: 'Harap isi Supabase Project URL dan Anon Key terlebih dahulu.' });
      return;
    }
    setTesting(true);
    setTestResult(null);
    const res = await testSupabaseConnection(config.url, config.anonKey);
    setTesting(false);
    setTestResult(res);
    if (res.success) {
      const updated = { ...config, connected: true };
      setConfig(updated);
      saveSupabaseConfig(updated);
      resetSupabaseClient();
      onConfigChanged();
    }
  };

  const handleCopySchema = () => {
    navigator.clipboard.writeText(SUPABASE_SQL_SCHEMA);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleCopyKeuanganSchema = () => {
    navigator.clipboard.writeText(KEUANGAN_SQL_SCHEMA);
    setCopiedKeuanganSql(true);
    setTimeout(() => setCopiedKeuanganSql(false), 2500);
  };

  const handleCopyKhutbahSchema = () => {
    navigator.clipboard.writeText(KHUTBAH_SQL_SCHEMA);
    setCopiedKhutbahSql(true);
    setTimeout(() => setCopiedKhutbahSql(false), 2500);
  };

  const handleCopyKajianSchema = () => {
    navigator.clipboard.writeText(KAJIAN_MIGRATION_SQL);
    setCopiedKajianSql(true);
    setTimeout(() => setCopiedKajianSql(false), 2500);
  };

  const handleExportBackup = () => {
    const json = StorageManager.exportFullBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-command-center-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (rawContent?: string) => {
    const jsonPayload = rawContent ?? importJson;
    if (!jsonPayload.trim()) return;
    const ok = StorageManager.importFullBackup(jsonPayload);
    if (ok) {
      // Sinkronkan juga konfigurasi & snapshot data ke server daemon setelah restore
      try {
        const restoredProfile = StorageManager.getProfile();
        const restoredTasks = StorageManager.getTasks();
        const restoredKajian = StorageManager.getKajian();
        const restoredPelajaran = StorageManager.getPelajaran();
        const restoredGoals = StorageManager.getGoals();
        const restoredWa = getSavedWAGatewayConfig();
        const restoredTg = TelegramBotService.getSavedConfig();

        setWaConfig(restoredWa);
        setTgConfig(restoredTg);
        await syncStateToServerBackground({
          profile: restoredProfile,
          tasks: restoredTasks,
          kajian: restoredKajian,
          pelajaran: restoredPelajaran,
          goals: restoredGoals,
          gatewayConfig: restoredWa,
        });
        await TelegramBotService.syncConfigToServer(restoredTg);
      } catch {
        // non-blocking server sync
      }

      setImportMessage('Seluruh data & pengaturan berhasil dipulihkan! Halaman akan menyegarkan data.');
      setTimeout(() => {
        onConfigChanged();
        onClose();
      }, 1000);
    } else {
      setImportMessage('Format JSON tidak valid. Pastikan file berasal dari Backup Command Center.');
    }
  };

  const handleImportBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setImportJson(text);
      setImportMessage(`File "${file.name}" dimuat. Klik "Pulihkan Data dari JSON" untuk menerapkan.`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleWipeDummy = async () => {
    setWipingDummy(true);
    setWipeDummyMessage(null);
    try {
      const res = await StorageManager.wipeAllDummyData();
      setWipeDummyMessage(res.message);
      onConfigChanged();
    } catch (err: any) {
      setWipeDummyMessage('Gagal membersihkan data dummy: ' + (err?.message || 'Error'));
    } finally {
      setWipingDummy(false);
      setTimeout(() => setWipeDummyMessage(null), 4000);
    }
  };

  // WhatsApp Gateway Handlers (Multi-Device Broadcast)
  const handleSaveWAGateway = async () => {
    setWaSaving(true);
    setWaMessage(null);
    try {
      await broadcastWAGatewayConfig(waConfig);
      setWaMessage('Pengaturan WhatsApp Gateway disimpan & langsung disinkronkan ke seluruh device!');
    } catch (err: any) {
      setWaMessage('Gagal menyinkronkan: ' + err.message);
    } finally {
      setWaSaving(false);
      setTimeout(() => setWaMessage(null), 4000);
    }
  };

  const handleTestWAConnection = async () => {
    setWaTesting(true);
    setWaTestResult(null);
    try {
      const testMsg = `🔔 *TES KONEKSI WHATSAPP GATEWAY*\n\nAlhamdulillah, koneksi dari Command Center Pribadi ke ${waConfig.provider.toUpperCase()} terhubung dengan lancar.\n\n📅 Waktu: ${new Date().toLocaleString('id-ID')}`;
      const res = await sendWhatsAppViaGateway({
        phone: waConfig.recipientPhone || '6282247134797',
        message: testMsg,
        config: waConfig,
        category: 'Test Koneksi Settings',
      });
      setWaTestResult({
        success: res.success,
        message: res.message,
      });
    } catch (err: any) {
      setWaTestResult({
        success: false,
        message: err.message || 'Gagal menghubungi API WhatsApp',
      });
    } finally {
      setWaTesting(false);
    }
  };

  // Notification Handlers
  const handleRequestNotifPermission = async () => {
    const granted = await NotificationService.requestPermission();
    setNotifPermission(NotificationService.getPermissionStatus());
    if (granted) {
      await NotificationService.testNotification();
    }
  };

  const handleTestNotification = async () => {
    const ok = await NotificationService.testNotification();
    setNotifTestSuccess(ok);
    setTimeout(() => setNotifTestSuccess(null), 3000);
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    NotificationService.setSoundEnabled(next);
    if (next) {
      NotificationService.playReminderSound();
    }
  };

  // Telegram Bot Handlers
  const handleSaveTgConfig = async () => {
    setTgSaving(true);
    setTgMessage(null);
    try {
      TelegramBotService.saveConfig(tgConfig);
      await broadcastTelegramConfig(tgConfig);
      const res = await TelegramBotService.syncConfigToServer(tgConfig);
      setTgMessage({
        text: res.success
          ? 'Pengaturan Telegram Bot berhasil disimpan & disinkronkan ke server daemon!'
          : 'Tersimpan lokal: ' + res.message,
        type: 'success',
      });
      onConfigChanged?.();
    } catch (err: any) {
      setTgMessage({
        text: 'Gagal menyimpan: ' + err.message,
        type: 'error',
      });
    } finally {
      setTgSaving(false);
      setTimeout(() => setTgMessage(null), 4500);
    }
  };

  const handleTestTgBot = async () => {
    setTgTesting(true);
    setTgTestResult(null);
    try {
      const res = await TelegramBotService.getBotMe(tgConfig.botToken);
      if (res.success && res.data) {
        if (res.data.username) {
          setTgConfig((prev) => ({ ...prev, botUsername: `@${res.data.username}` }));
        }
        setTgTestResult({
          success: true,
          message: `Sukses! Bot terverifikasi: "${res.data.first_name}" (@${res.data.username || '-'})`,
          botInfo: res.data,
        });
      } else {
        setTgTestResult({
          success: false,
          message: res.message || 'Gagal memverifikasi token bot',
        });
      }
    } catch (err: any) {
      setTgTestResult({
        success: false,
        message: err.message || 'Gagal menghubungi Telegram API',
      });
    } finally {
      setTgTesting(false);
    }
  };

  const handleTestSendTgMessage = async () => {
    if (!tgConfig.botToken || !tgConfig.chatId) {
      setTgTestResult({
        success: false,
        message: 'Mohon isi Bot Token dan Chat ID terlebih dahulu',
      });
      return;
    }
    setTgTesting(true);
    setTgTestResult(null);
    try {
      const testMsg = `🔔 <b>TES KONEKSI TELEGRAM BOT COMMAND CENTER</b>\n\nAlhamdulillah, bot Telegram berhasil terhubung dengan akun Anda!\n\n📅 Waktu: ${new Date().toLocaleString('id-ID')}\n💡 Anda sekarang bisa mengirim perintah seperti <code>/tugas</code> untuk menampilkan daftar pekerjaan hari ini.`;
      const res = await TelegramBotService.sendMessage({
        botToken: tgConfig.botToken,
        chatId: tgConfig.chatId,
        text: testMsg,
      });
      setTgLogs(TelegramBotService.getLogs());
      setTgTestResult({
        success: res.success,
        message: res.success ? 'Pesan uji coba berhasil dikirim ke Chat ID Anda! Silakan cek Telegram.' : res.message,
      });
    } catch (err: any) {
      setTgTestResult({
        success: false,
        message: err.message || 'Gagal mengirim pesan uji coba',
      });
    } finally {
      setTgTesting(false);
    }
  };

  const handleSetupTgWebhook = async () => {
    if (!tgConfig.botToken) {
      setTgMessage({ text: 'Bot Token belum diisi', type: 'error' });
      return;
    }
    if (!tgWebhookUrl) {
      setTgMessage({ text: 'Webhook URL belum diisi', type: 'error' });
      return;
    }
    setTgLoadingWebhook(true);
    try {
      const res = await TelegramBotService.setWebhook(tgConfig.botToken, tgWebhookUrl);
      if (res.success) {
        const updated = { ...tgConfig, webhookUrl: tgWebhookUrl, webhookActive: true };
        setTgConfig(updated);
        TelegramBotService.saveConfig(updated);
        await TelegramBotService.syncConfigToServer(updated);
        setTgMessage({
          text: 'Webhook Telegram aktif! Perintah /tugas kini akan langsung direspon oleh server.',
          type: 'success',
        });
      } else {
        setTgMessage({ text: res.message, type: 'error' });
      }
    } catch (err: any) {
      setTgMessage({ text: 'Gagal mengatur webhook: ' + err.message, type: 'error' });
    } finally {
      setTgLoadingWebhook(false);
      setTimeout(() => setTgMessage(null), 5000);
    }
  };

  const handleCheckTgWebhookInfo = async () => {
    if (!tgConfig.botToken) {
      setTgMessage({ text: 'Bot Token belum diisi', type: 'error' });
      return;
    }
    setTgLoadingWebhook(true);
    try {
      const res = await TelegramBotService.getWebhookInfo(tgConfig.botToken);
      if (res.success) {
        setTgWebhookInfo(res.data);
        setTgMessage({ text: 'Informasi status webhook berhasil dimuat dari Telegram.', type: 'info' });
      } else {
        setTgMessage({ text: res.message, type: 'error' });
      }
    } catch (err: any) {
      setTgMessage({ text: 'Gagal membaca webhook info: ' + err.message, type: 'error' });
    } finally {
      setTgLoadingWebhook(false);
      setTimeout(() => setTgMessage(null), 5000);
    }
  };

  const handleDeleteTgWebhook = async () => {
    if (!tgConfig.botToken) return;
    setTgLoadingWebhook(true);
    try {
      const res = await TelegramBotService.deleteWebhook(tgConfig.botToken);
      if (res.success) {
        const updated = { ...tgConfig, webhookActive: false };
        setTgConfig(updated);
        TelegramBotService.saveConfig(updated);
        await TelegramBotService.syncConfigToServer(updated);
        setTgWebhookInfo(null);
        setTgMessage({ text: 'Webhook berhasil dihapus.', type: 'info' });
      } else {
        setTgMessage({ text: res.message, type: 'error' });
      }
    } catch (err: any) {
      setTgMessage({ text: 'Gagal menghapus webhook: ' + err.message, type: 'error' });
    } finally {
      setTgLoadingWebhook(false);
      setTimeout(() => setTgMessage(null), 4000);
    }
  };

  const handleStartTgPolling = async () => {
    setTgLoadingWebhook(true);
    try {
      const res = await fetch('/api/telegram/start-polling', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        const updated = { ...tgConfig, webhookActive: false };
        setTgConfig(updated);
        TelegramBotService.saveConfig(updated);
        setTgWebhookInfo(null);
        await loadServerTelegramStatus();
        setTgMessage({
          text: '✅ Mode Long Polling Aktif! Bot sekarang langsung mendengarkan pesan Telegram secara instan tanpa perlu URL Webhook.',
          type: 'success',
        });
      } else {
        setTgMessage({ text: data.error || 'Gagal memulai polling', type: 'error' });
      }
    } catch (err: any) {
      setTgMessage({ text: 'Gagal mengaktifkan polling: ' + err.message, type: 'error' });
    } finally {
      setTgLoadingWebhook(false);
      setTimeout(() => setTgMessage(null), 5000);
    }
  };

  const handleRestartTgPolling = async () => {
    setTgLoadingWebhook(true);
    try {
      const res = await TelegramBotService.restartPolling();
      await loadServerTelegramStatus();
      if (res.success) {
        setTgMessage({
          text: res.message || 'Loop Long Polling Telegram berhasil di-restart!',
          type: 'success',
        });
      } else {
        setTgMessage({
          text: res.error || 'Gagal me-restart loop polling Telegram',
          type: 'error',
        });
      }
    } catch (err: any) {
      setTgMessage({ text: 'Gagal restart polling: ' + err.message, type: 'error' });
    } finally {
      setTgLoadingWebhook(false);
      setTimeout(() => setTgMessage(null), 5000);
    }
  };

  const handleRunSimulator = async (commandToRun?: string) => {
    const cmd = commandToRun || tgSimulateCommand;
    setTgSimulateCommand(cmd);
    setTgSimulateOutput('<div class="flex items-center gap-2 text-zinc-400"><span>⏳ Asisten AI sedang menyusun balasan...</span></div>');
    try {
      const res = await fetch('/api/telegram/simulate-command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: cmd }),
      });
      const data = await res.json();
      if (data.success && data.reply) {
        setTgSimulateOutput(data.reply);
        return;
      }
    } catch {
      // Fallback to local parser
    }

    try {
      const profile = StorageManager.getProfile();
      const localResult = TelegramBotService.simulateIncomingCommand(cmd, {
        tasks: localTasks,
        kajianList: localKajian,
        pelajaranList: localPelajaran,
        goals: localGoals,
        profile,
      });
      setTgSimulateOutput(localResult.reply);
    } catch (err: any) {
      setTgSimulateOutput('Error simulasi: ' + err.message);
    }
  };

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4 animate-in fade-in duration-150"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="relative w-full max-w-4xl h-[86vh] max-h-[780px] bg-[#12141A]/95 border border-white/[0.12] rounded-2xl shadow-[0_32px_64px_-12px_rgba(0,0,0,0.88),0_0_0_1px_rgba(255,255,255,0.08),inset_0_1px_0_0_rgba(255,255,255,0.12)] backdrop-blur-2xl overflow-hidden flex flex-col modal-enter">
          {/* Raycast Top Ambient Glow */}
          <div className="pointer-events-none absolute -top-24 left-1/3 w-96 h-36 rounded-full bg-[#FF6363]/12 blur-3xl" />

          {/* Raycast Top Command Bar Header */}
          <div className="relative z-10 flex items-center justify-between px-5 py-3.5 border-b border-white/[0.08] bg-[#161822]/75">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#FF6363]/20 to-[#FF5252]/10 border border-[#FF6363]/30 flex items-center justify-center text-[#FF6363] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.15)] shrink-0">
                <Settings className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-white tracking-tight truncate">
                    Pengaturan Sistem & Integrasi
                  </h2>
                  <span className="text-zinc-600">·</span>
                  <span
                    className={`text-xs font-medium ${
                      config.connected ? 'text-emerald-400' : 'text-zinc-400'
                    }`}
                  >
                    {config.connected ? 'Cloud Realtime Aktif' : 'Mode Lokal'}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 truncate">
                  Konfigurasi WhatsApp Gateway, diagnostik 8 tabel database, SQL schema & cadangan JSON
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-400 hover:text-white text-xs flex items-center gap-1.5 transition-colors"
                title="Tutup (ESC)"
              >
                <span className="raycast-kbd">ESC</span>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Raycast Segmented Navigation Bar */}
          <div className="relative z-10 px-5 py-2.5 border-b border-white/[0.08] bg-[#0E1015]/80 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            <button
              type="button"
              onClick={() => setActiveTab('appearance')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 shrink-0 whitespace-nowrap ${
                activeTab === 'appearance'
                  ? 'raycast-nav-active text-white'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
              }`}
            >
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span>Tampilan &amp; Kontras</span>
              {internalHighContrast && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('whatsapp')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 shrink-0 whitespace-nowrap ${
                activeTab === 'whatsapp'
                  ? 'raycast-nav-active text-white'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
              <span>WhatsApp Gateway</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('telegram')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 shrink-0 whitespace-nowrap ${
                activeTab === 'telegram'
                  ? 'raycast-nav-active text-white'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
              }`}
            >
              <Send className="w-3.5 h-3.5 text-sky-400" />
              <span>Telegram Bot</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('tasks')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 shrink-0 whitespace-nowrap ${
                activeTab === 'tasks'
                  ? 'raycast-nav-active text-white'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5 text-rose-400" />
              <span>Evaluasi Task &amp; False</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('diagnostic')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 shrink-0 whitespace-nowrap ${
                activeTab === 'diagnostic'
                  ? 'raycast-nav-active text-white'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
              }`}
            >
              <Activity className="w-3.5 h-3.5 text-blue-400" />
              <span>Diagnostik Skema (8 Tabel)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('schema')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 shrink-0 whitespace-nowrap ${
                activeTab === 'schema'
                  ? 'raycast-nav-active text-white'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
              }`}
            >
              <FileCode className="w-3.5 h-3.5 text-[#FF6363]" />
              <span>SQL Schema & Keuangan</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('config')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 shrink-0 whitespace-nowrap ${
                activeTab === 'config'
                  ? 'raycast-nav-active text-white'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
              <span>Koneksi Supabase</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 shrink-0 whitespace-nowrap ${
                activeTab === 'notifications'
                  ? 'raycast-nav-active text-white'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
              }`}
            >
              <Bell className="w-3.5 h-3.5 text-amber-400" />
              <span>Notifikasi</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('backup')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 shrink-0 whitespace-nowrap ${
                activeTab === 'backup'
                  ? 'raycast-nav-active text-white'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
              }`}
            >
              <Download className="w-3.5 h-3.5 text-teal-400" />
              <span>Backup & Restore</span>
            </button>
          </div>

          {/* Content Body */}
          <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
            {/* ======================================================== */}
            {/* TAB 0: TAMPILAN, AKSESIBILITAS & HIGH CONTRAST MODE     */}
            {/* ======================================================== */}
            {activeTab === 'appearance' && (
              <div className="space-y-6">
                {/* Banner Info */}
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-zinc-300 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                    <Sun className="w-4 h-4" />
                  </div>
                  <div className="flex-1 space-y-0.5">
                    <div className="font-semibold text-white flex items-center gap-2">
                      <span>Optimalisasi Keterbacaan Luar Ruangan &amp; Sinar Matahari</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono">
                        Outdoor Ready
                      </span>
                    </div>
                    <p className="text-zinc-400 leading-relaxed">
                      Fitur ini dirancang khusus bagi Asatidz dan Mudir saat memegang perangkat di halaman masjid, mimbar terbuka, atau di bawah terik sinar matahari langsung agar teks tidak silau dan terbaca tajam.
                    </p>
                  </div>
                </div>

                {/* Section 1: High Contrast Mode Main Toggle */}
                <div className="p-5 rounded-xl bg-[#161822]/85 border border-white/[0.08] space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                          <Eye className="w-4 h-4 text-amber-400" />
                          <span>High Contrast Mode (Mode Kontras Tinggi)</span>
                        </h3>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold border ${
                            internalHighContrast
                              ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                              : 'bg-zinc-700/40 text-zinc-400 border-zinc-600/40'
                          }`}
                        >
                          {internalHighContrast ? 'AKTIF (HIGH CONTRAST)' : 'NONAKTIF (STANDAR)'}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 max-w-xl leading-relaxed">
                        Secara agresif memaksa seluruh teks menjadi <strong className="text-zinc-200">hitam pekat murni (#000000)</strong>, menambah ketebalan font (<strong className="text-zinc-200">bold &amp; semi-bold</strong>), mempertegas garis batas kartu (<strong className="text-zinc-200">2px solid</strong>), serta meningkatkan saturasi warna badge ke rasio kontras maksimal (WCAG AAA).
                      </p>
                    </div>

                    {/* Big Switch Toggle */}
                    <button
                      type="button"
                      onClick={handleToggleHighContrast}
                      className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        internalHighContrast ? 'bg-amber-500' : 'bg-zinc-700'
                      }`}
                      role="switch"
                      aria-checked={internalHighContrast}
                      title={internalHighContrast ? 'Nonaktifkan High Contrast' : 'Aktifkan High Contrast'}
                    >
                      <span
                        className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out flex items-center justify-center ${
                          internalHighContrast ? 'translate-x-6' : 'translate-x-0'
                        }`}
                      >
                        {internalHighContrast ? (
                          <Sun className="w-3.5 h-3.5 text-amber-600" />
                        ) : (
                          <Eye className="w-3.5 h-3.5 text-zinc-500" />
                        )}
                      </span>
                    </button>
                  </div>

                  {/* Quick Action Button & Notes */}
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleToggleHighContrast}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                        internalHighContrast
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                          : 'bg-white/[0.08] hover:bg-white/[0.12] text-zinc-200 border border-white/[0.12]'
                      }`}
                    >
                      <Sun className="w-4 h-4" />
                      <span>{internalHighContrast ? 'Matikan Mode Kontras Tinggi' : 'Nyalakan High Contrast Mode'}</span>
                    </button>

                    {currentThemeMode === 'dark' && (
                      <span className="text-[11px] text-amber-400/90 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>High Contrast paling optimal di Light Mode (silakan alihkan ke Mode Terang di bawah).</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Section 2: Mode Tema Dasar (Dark vs Light) */}
                <div className="p-5 rounded-xl bg-[#161822]/85 border border-white/[0.08] space-y-4">
                  <h3 className="text-xs font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-purple-400" />
                    <span>Pilihan Mode Tema Dasar</span>
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (currentThemeMode !== 'light') {
                          handleSwitchTheme('light');
                        }
                      }}
                      className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                        currentThemeMode === 'light'
                          ? 'bg-amber-500/10 border-amber-500/60 ring-2 ring-amber-500/20'
                          : 'bg-white/[0.03] border-white/[0.08] hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Sun className="w-4 h-4 text-amber-400" />
                          <span className="text-xs font-bold text-white">Mode Terang (Light Mode)</span>
                        </div>
                        {currentThemeMode === 'light' && (
                          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        Ideal untuk siang hari dan aktivitas luar ruangan. Sangat efektif dipadukan dengan High Contrast Mode.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (currentThemeMode !== 'dark') {
                          handleSwitchTheme('dark');
                        }
                      }}
                      className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                        currentThemeMode === 'dark'
                          ? 'bg-[#FF6363]/10 border-[#FF6363]/60 ring-2 ring-[#FF6363]/20'
                          : 'bg-white/[0.03] border-white/[0.08] hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Moon className="w-4 h-4 text-[#FF6363]" />
                          <span className="text-xs font-bold text-white">Mode Gelap (Dark Mode)</span>
                        </div>
                        {currentThemeMode === 'dark' && (
                          <span className="w-2 h-2 rounded-full bg-[#FF6363] animate-pulse" />
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        Estetika Raycast Command Center malam hari, nyaman untuk ruangan redup dan hemat baterai OLED.
                      </p>
                    </button>
                  </div>
                </div>

                {/* Section 3: Live Interactive Preview Card */}
                <div className="p-5 rounded-xl bg-[#161822]/85 border border-white/[0.08] space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-white flex items-center gap-2">
                      <Terminal className="w-4 h-4 text-blue-400" />
                      <span>Pratinjau Keterbacaan Lapangan (Live Simulation)</span>
                    </h4>
                    <span className="text-[10px] font-mono text-zinc-400">
                      Status: {internalHighContrast ? 'Bold & Pitch Black (#000000)' : 'Standar (#0F172A)'}
                    </span>
                  </div>

                  <div className={`p-4 rounded-xl bg-white text-slate-900 border ${internalHighContrast ? 'border-2 border-black' : 'border-slate-300'} shadow-sm space-y-3`}>
                    <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${internalHighContrast ? 'bg-emerald-200 text-emerald-950 border-2 border-emerald-700' : 'bg-emerald-100 text-emerald-800 border border-emerald-300'}`}>
                          Khutbah Jum'at
                        </span>
                        <span className={`text-xs ${internalHighContrast ? 'font-extrabold text-black' : 'font-bold text-slate-900'}`}>
                          Menjaga Amanah Kepemimpinan Santri
                        </span>
                      </div>
                      <span className="text-[10px] font-mono font-bold text-slate-700">
                        12.15 WIB • Durasi 20 Menit
                      </span>
                    </div>

                    <p className={`text-xs leading-relaxed ${internalHighContrast ? 'text-black font-bold' : 'text-slate-800 font-medium'}`}>
                      "Wahai orang-orang yang beriman! Bertakwalah kepada Allah dengan sebenar-benar takwa dan janganlah kamu mati kecuali dalam keadaan memeluk agama Islam."
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                      <span className={`px-2.5 py-1 rounded-md font-bold ${internalHighContrast ? 'bg-amber-200 text-amber-950 border-2 border-amber-700' : 'bg-amber-100 text-amber-900 border border-amber-300'}`}>
                        Prioritas Tinggi
                      </span>
                      <span className={`px-2.5 py-1 rounded-md font-bold ${internalHighContrast ? 'bg-blue-200 text-blue-950 border-2 border-blue-700' : 'bg-blue-100 text-blue-900 border border-blue-300'}`}>
                        Mode Mimbar Siap
                      </span>
                      <span className="text-[11px] text-slate-700 font-bold ml-auto">
                        {internalHighContrast ? 'Garis tepi tebal & Rasio Kontras WCAG AAA' : 'Tampilan Standar'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 1: WHATSAPP GATEWAY & MULTI-DEVICE SYNC             */}
            {/* ======================================================== */}
            {activeTab === 'whatsapp' && (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08] text-xs text-zinc-300 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                    <Radio className="w-4 h-4" />
                  </div>
                  <div className="flex-1 space-y-0.5">
                    <div className="font-semibold text-white">
                      Sinkronisasi Multi-Device Realtime Aktif
                    </div>
                    <p className="text-zinc-400 leading-relaxed">
                      Setiap perubahan API Key, nomor tujuan, atau jadwal otomatis yang Anda ubah di sini langsung disinkronkan ke seluruh perangkat Anda melalui Supabase Cloud.
                    </p>
                  </div>
                </div>

                {waMessage && (
                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{waMessage}</span>
                  </div>
                )}

                <div className="p-5 rounded-xl bg-[#161822]/75 border border-white/[0.08] space-y-4">
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                    <h3 className="text-xs font-bold text-white flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-[#FF6363]" />
                      <span>Konfigurasi Layanan WhatsApp Gateway</span>
                    </h3>
                    <span className="text-[11px] font-mono text-zinc-400">
                      Provider: {waConfig.provider.toUpperCase()}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Pilihan Provider Gateway
                      </label>
                      <select
                        value={waConfig.provider}
                        onChange={(e) =>
                          setWaConfig({
                            ...waConfig,
                            provider: e.target.value as WAGatewayProvider,
                            apiUrl:
                              e.target.value === 'fonnte'
                                ? 'https://api.fonnte.com/send'
                                : e.target.value === 'wablas'
                                ? 'https://pati.wablas.com/api/send-message'
                                : e.target.value === 'starsender'
                                ? 'https://api.starsender.online/api/send'
                                : waConfig.apiUrl,
                          })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-zinc-100 focus:outline-none focus:border-[#FF6363]"
                      >
                        <option value="fonnte">Fonnte (Rekomendasi Indonesia)</option>
                        <option value="wablas">Wablas API Gateway</option>
                        <option value="starsender">Starsender Gateway</option>
                        <option value="waha">WAHA (Self-Hosted WhatsApp HTTP API)</option>
                        <option value="custom_webhook">Custom Webhook Gateway</option>
                        <option value="direct_wa">Direct WhatsApp Web/App Link</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Nomor WhatsApp Tujuan Default
                      </label>
                      <input
                        type="text"
                        placeholder="081234567890 atau 6281234567890"
                        value={waConfig.recipientPhone}
                        onChange={(e) =>
                          setWaConfig({ ...waConfig, recipientPhone: e.target.value.trim() })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-zinc-100 font-mono tabular-nums focus:outline-none focus:border-[#FF6363]"
                      />
                    </div>
                  </div>

                  {waConfig.provider !== 'direct_wa' && (
                    <div className="space-y-3 pt-1">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                            <Key className="w-3.5 h-3.5 text-[#FF6363]" />
                            <span>API Token / Key ({waConfig.provider.toUpperCase()})</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => setShowApiKey(!showApiKey)}
                            className="text-[11px] text-zinc-400 hover:text-white underline"
                          >
                            {showApiKey ? 'Sembunyikan' : 'Tampilkan'}
                          </button>
                        </div>
                        <input
                          type={showApiKey ? 'text' : 'password'}
                          placeholder={`Masukkan API Key / Token ${waConfig.provider}...`}
                          value={waConfig.apiKey}
                          onChange={(e) => setWaConfig({ ...waConfig, apiKey: e.target.value.trim() })}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-zinc-100 font-mono focus:outline-none focus:border-[#FF6363]"
                        />
                      </div>

                      {(waConfig.provider === 'waha' || waConfig.provider === 'custom_webhook') && (
                        <div>
                          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                            Custom Endpoint URL
                          </label>
                          <input
                            type="text"
                            placeholder="https://waha.domainanda.com/api/sendText"
                            value={waConfig.apiUrl || ''}
                            onChange={(e) => setWaConfig({ ...waConfig, apiUrl: e.target.value.trim() })}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-zinc-100 font-mono focus:outline-none focus:border-[#FF6363]"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Raycast Command Rows for Automation Toggles */}
                  <div className="pt-3 border-t border-white/[0.06] space-y-2">
                    <div className="text-xs font-semibold text-zinc-300">
                      Jadwal Pengiriman Otomatis Server Cloud 24/7
                    </div>

                    <label className="flex items-center justify-between p-3 rounded-xl bg-[#0E1015] border border-white/[0.07] hover:border-white/[0.14] cursor-pointer transition-colors">
                      <div className="space-y-0.5 pr-4">
                        <div className="text-xs font-semibold text-zinc-100">
                          Briefing Subuh Otomatis (04:00 WIB)
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          Mengirimkan ringkasan jadwal kajian mudir, tugas harian, dan evaluasi kajian pekan lalu tepat pukul 04:00 pagi (hanya 1x sehari).
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={waConfig.autoSend0530}
                        onChange={(e) => setWaConfig({ ...waConfig, autoSend0530: e.target.checked })}
                        className="w-4 h-4 rounded accent-[#FF6363]"
                      />
                    </label>

                    <label className="flex items-center justify-between p-3 rounded-xl bg-[#0E1015] border border-white/[0.07] hover:border-white/[0.14] cursor-pointer transition-colors">
                      <div className="space-y-0.5 pr-4">
                        <div className="text-xs font-semibold text-zinc-100">
                          Pengingat Evaluasi Catatan Kajian (21:00 WIB)
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          Mengirim pengingat wajib mengisi rangkuman materi & evaluasi kajian pada pukul 21:00 malam.
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={waConfig.autoSend2100}
                        onChange={(e) => setWaConfig({ ...waConfig, autoSend2100: e.target.checked })}
                        className="w-4 h-4 rounded accent-[#FF6363]"
                      />
                    </label>
                  </div>

                  {waTestResult && (
                    <div
                      className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
                        waTestResult.success
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                          : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                      }`}
                    >
                      {waTestResult.success ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                      <span>{waTestResult.message}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleTestWAConnection}
                        disabled={waTesting}
                        className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center gap-2 transition-colors disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${waTesting ? 'animate-spin' : ''}`} />
                        <span>{waTesting ? 'Menguji Gateway...' : 'Uji Koneksi WA'}</span>
                      </button>

                      {onOpenWhatsAppHub && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenWhatsAppHub();
                          }}
                          className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-emerald-300 text-xs font-medium flex items-center gap-1.5 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Buka WhatsApp Hub</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveWAGateway}
                      disabled={waSaving}
                      className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-2 shadow-[0_8px_20px_-4px_rgba(255,99,99,0.45)] transition-all disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{waSaving ? 'Menyimpan...' : 'Simpan & Sinkronkan'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB: TELEGRAM BOT INTEGRATION & INTERACTIVE WEBHOOK      */}
            {/* ======================================================== */}
            {activeTab === 'telegram' && (
              <div className="space-y-5">
                {/* Status Hero Card */}
                <div className="p-4 rounded-xl bg-gradient-to-r from-sky-500/10 via-sky-500/5 to-transparent border border-sky-500/20 text-xs text-zinc-300 flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0 shadow-[0_0_15px_rgba(14,165,233,0.2)]">
                    <Send className="w-4 h-4" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-white">
                        Telegram Bot Assistant & Interactive Gateway
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-medium border ${
                          tgConfig.enabled && tgConfig.botToken && tgConfig.chatId
                            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                            : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                        }`}
                      >
                        {tgConfig.enabled && tgConfig.botToken && tgConfig.chatId ? 'Aktif' : 'Belum Lengkap'}
                      </span>
                      {tgServerStatus?.pollingStatus?.active && !tgConfig.webhookActive ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-sky-500/10 text-sky-300 border border-sky-500/30">
                          Long Polling Aktif (Gen #{tgServerStatus.pollingStatus.generation})
                        </span>
                      ) : tgConfig.webhookActive ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-sky-500/10 text-sky-300 border border-sky-500/30">
                          Webhook Terhubung
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/30">
                          Polling Terhenti
                        </span>
                      )}
                    </div>
                    <p className="text-zinc-400 leading-relaxed text-[11px]">
                      Hubungkan bot Telegram pribadi Anda ke Markaz Command Center. Anda bisa menanyakan tugas harian dengan mengetik perintah seperti <code className="text-sky-300 font-mono">/tugas</code>, <code className="text-sky-300 font-mono">/kajian</code>, kirim foto struk, atau pertanyaan santai: <i>"ada tugas apa aja hari ini?"</i>
                    </p>
                  </div>
                </div>

                {/* Server Polling Watchdog & Diagnostics Card */}
                <div className="p-4 rounded-xl bg-[#161822]/90 border border-white/[0.08] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-white">
                        <Radio className={`w-3.5 h-3.5 ${tgServerStatus?.pollingStatus?.active ? 'text-emerald-400' : 'text-amber-400'}`} />
                        <span>Watchdog &amp; Telemetry Koneksi Bot Server</span>
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-zinc-400">
                        Mode: <span className="text-zinc-200">{tgServerStatus?.pollingStatus?.mode || (tgConfig.webhookActive ? 'webhook' : 'polling')}</span>
                        {' '}&middot; Update Terproses: <span className="text-emerald-400 font-semibold">{tgServerStatus?.pollingStatus?.updatesProcessed ?? 0}</span>
                        {tgServerStatus?.pollingStatus?.lastPollSuccessAt && (
                          <>
                            {' '}&middot; Poll Sukses: <span className="text-zinc-200">{new Date(tgServerStatus.pollingStatus.lastPollSuccessAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={loadServerTelegramStatus}
                        disabled={tgRefreshingServer}
                        className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs text-zinc-300 font-medium flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3 h-3 ${tgRefreshingServer ? 'animate-spin' : ''}`} />
                        <span>Refresh</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRestartTgPolling}
                        disabled={tgLoadingWebhook}
                        className="px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3 h-3 ${tgLoadingWebhook ? 'animate-spin' : ''}`} />
                        <span>Restart Polling Bot</span>
                      </button>
                    </div>
                  </div>

                  {tgServerStatus?.pollingStatus?.lastError && (
                    <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-[11px] text-rose-200 flex items-start gap-2">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold">Error Polling Terakhir: </span>
                        <span>{tgServerStatus.pollingStatus.lastError}</span>
                        {tgServerStatus.pollingStatus.lastHttpStatus === 409 && (
                          <span className="block text-rose-300/80 mt-0.5">
                            Tips: Error 409 berarti ada 2 server/preview berbeda yang sama-sama menjalankan bot token ini. Gunakan 1 instance aktif saja agar polling stabil.
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {tgServerStatus?.supabaseStatus?.status === 'quota_exceeded' && (
                    <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-200 flex items-start gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      <span>
                        Kuota Egress Supabase terbatas (HTTP 402). Bot Telegram tetap merespons menggunakan cache data lokal server secara normal.
                      </span>
                    </div>
                  )}
                </div>

                {/* Feedback Alerts */}
                {tgMessage && (
                  <div
                    className={`p-3.5 rounded-xl text-xs flex items-center gap-2.5 border ${
                      tgMessage.type === 'success'
                        ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                        : tgMessage.type === 'error'
                        ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                        : 'bg-sky-500/10 text-sky-300 border-sky-500/30'
                    }`}
                  >
                    {tgMessage.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : tgMessage.type === 'error' ? (
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    ) : (
                      <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
                    )}
                    <span>{tgMessage.text}</span>
                  </div>
                )}

                {/* Form Konfigurasi Utama */}
                <div className="p-5 rounded-xl bg-[#161822]/75 border border-white/[0.08] space-y-4">
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                    <h3 className="text-xs font-bold text-white flex items-center gap-2">
                      <Bot className="w-4 h-4 text-sky-400" />
                      <span>Kredensial & Identitas Bot Telegram</span>
                    </h3>
                    {tgConfig.botUsername && (
                      <span className="text-[11px] font-mono text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded border border-sky-500/20">
                        {tgConfig.botUsername}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Bot Token Field */}
                    <div className="space-y-1.5 md:col-span-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                          <Key className="w-3.5 h-3.5 text-zinc-400" />
                          <span>Telegram Bot Token</span>
                          <span className="text-rose-400">*</span>
                        </label>
                        <a
                          href="https://t.me/BotFather"
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-sky-400 hover:underline flex items-center gap-1"
                        >
                          <span>Dapatkan dari @BotFather</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div className="relative">
                        <input
                          type={showTgToken ? 'text' : 'password'}
                          placeholder="Contoh: 123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ"
                          value={tgConfig.botToken}
                          onChange={(e) => setTgConfig({ ...tgConfig, botToken: e.target.value.trim() })}
                          className="w-full px-3.5 py-2.5 pr-24 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-zinc-100 font-mono focus:outline-none focus:border-sky-500"
                        />
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setShowTgToken(!showTgToken)}
                            className="p-1.5 text-zinc-400 hover:text-white"
                            title={showTgToken ? 'Sembunyikan Token' : 'Lihat Token'}
                          >
                            {showTgToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={handleTestTgBot}
                            disabled={tgTesting || !tgConfig.botToken}
                            className="px-2 py-1 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-[10px] font-medium disabled:opacity-50 transition-colors"
                          >
                            {tgTesting ? 'Cek...' : 'Verifikasi'}
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-zinc-500">
                        Token rahasia yang diberikan oleh BotFather saat membuat bot baru dengan perintah /newbot di Telegram.
                      </p>
                    </div>

                    {/* Chat ID Field */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                          <span>Chat ID Telegram Penerima</span>
                          <span className="text-rose-400">*</span>
                        </label>
                        <a
                          href="https://t.me/userinfobot"
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-sky-400 hover:underline flex items-center gap-1"
                        >
                          <span>Cek via @userinfobot</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <input
                        type="text"
                        placeholder="Contoh: 123456789 atau -100123456789 (Grup)"
                        value={tgConfig.chatId}
                        onChange={(e) => setTgConfig({ ...tgConfig, chatId: e.target.value.trim() })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-zinc-100 font-mono tabular-nums focus:outline-none focus:border-sky-500"
                      />
                      <p className="text-[11px] text-zinc-500">
                        ID akun Telegram Anda. Untuk mengetahuinya, chat ke <span className="text-zinc-300">@userinfobot</span> atau kirim pesan apa saja ke bot Anda lalu cek respon server.
                      </p>
                    </div>

                    {/* Bot Username Field */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-zinc-300">
                        Username Bot (Opsional)
                      </label>
                      <input
                        type="text"
                        placeholder="@MyCommandCenterBot"
                        value={tgConfig.botUsername || ''}
                        onChange={(e) => setTgConfig({ ...tgConfig, botUsername: e.target.value.trim() })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-zinc-100 font-mono focus:outline-none focus:border-sky-500"
                      />
                      <p className="text-[11px] text-zinc-500">
                        Nama pengguna publik bot Anda yang diawali tanda @ untuk tautan cepat.
                      </p>
                    </div>
                  </div>

                  {/* Preferensi & Fitur Otomatis */}
                  <div className="pt-2 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex items-center justify-between p-3 rounded-xl bg-[#0E1015] border border-white/[0.06] cursor-pointer hover:border-white/[0.12] transition-colors">
                      <div className="space-y-0.5 pr-2">
                        <div className="text-xs font-medium text-white">Aktifkan Layanan Bot</div>
                        <div className="text-[10px] text-zinc-400">
                          Izinkan sistem merespons interaksi Telegram
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={tgConfig.enabled}
                        onChange={(e) => setTgConfig({ ...tgConfig, enabled: e.target.checked })}
                        className="w-4 h-4 rounded accent-sky-500"
                      />
                    </label>

                    <label className="flex items-center justify-between p-3 rounded-xl bg-[#0E1015] border border-white/[0.06] cursor-pointer hover:border-white/[0.12] transition-colors">
                      <div className="space-y-0.5 pr-2">
                        <div className="text-xs font-medium text-white">Mode Privat Aman</div>
                        <div className="text-[10px] text-zinc-400">
                          Hanya layani Chat ID yang telah didaftarkan
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={!tgConfig.allowAllUsers}
                        onChange={(e) => setTgConfig({ ...tgConfig, allowAllUsers: !e.target.checked })}
                        className="w-4 h-4 rounded accent-sky-500"
                      />
                    </label>

                    <label className="flex items-center justify-between p-3 rounded-xl bg-[#0E1015] border border-white/[0.06] cursor-pointer hover:border-white/[0.12] transition-colors">
                      <div className="space-y-0.5 pr-2">
                        <div className="text-xs font-medium text-white">Kirim Briefing Subuh (04:00 WIB)</div>
                        <div className="text-[10px] text-zinc-400">
                          Kirim ringkasan eksekutif harian ke Telegram
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={tgConfig.autoSendBriefing !== false}
                        onChange={(e) => setTgConfig({ ...tgConfig, autoSendBriefing: e.target.checked })}
                        className="w-4 h-4 rounded accent-sky-500"
                      />
                    </label>

                    <label className="flex items-center justify-between p-3 rounded-xl bg-[#0E1015] border border-white/[0.06] cursor-pointer hover:border-white/[0.12] transition-colors">
                      <div className="space-y-0.5 pr-2">
                        <div className="text-xs font-medium text-white">Kirim Pengingat Kajian (03:30 WIB)</div>
                        <div className="text-[10px] text-zinc-400">
                          Kirim agenda kajian mudir hari ini ke Telegram
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={tgConfig.autoSendKajian !== false}
                        onChange={(e) => setTgConfig({ ...tgConfig, autoSendKajian: e.target.checked })}
                        className="w-4 h-4 rounded accent-sky-500"
                      />
                    </label>
                  </div>

                  {/* Hasil Uji Coba */}
                  {tgTestResult && (
                    <div
                      className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
                        tgTestResult.success
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                          : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                      }`}
                    >
                      {tgTestResult.success ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                      <span>{tgTestResult.message}</span>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleTestSendTgMessage}
                        disabled={tgTesting || !tgConfig.botToken || !tgConfig.chatId}
                        className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center gap-2 transition-colors disabled:opacity-50"
                      >
                        <Send className={`w-3.5 h-3.5 ${tgTesting ? 'animate-pulse text-sky-400' : ''}`} />
                        <span>{tgTesting ? 'Mengirim...' : 'Tes Kirim Pesan'}</span>
                      </button>

                      {tgConfig.botUsername && (
                        <a
                          href={`https://t.me/${tgConfig.botUsername.replace('@', '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3.5 py-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/20 text-sky-300 text-xs font-medium flex items-center gap-1.5 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Buka Bot di Telegram</span>
                        </a>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveTgConfig}
                      disabled={tgSaving}
                      className="px-4 py-2 rounded-xl bg-gradient-to-b from-sky-500 to-sky-600 hover:brightness-110 text-white text-xs font-semibold flex items-center gap-2 shadow-[0_8px_20px_-4px_rgba(14,165,233,0.45)] transition-all disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{tgSaving ? 'Menyimpan...' : 'Simpan & Sinkronkan'}</span>
                    </button>
                  </div>
                </div>

                {/* Webhook Configuration Section */}
                <div className="p-5 rounded-xl bg-[#161822]/75 border border-white/[0.08] space-y-4">
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                    <h3 className="text-xs font-bold text-white flex items-center gap-2">
                      <Globe className="w-4 h-4 text-emerald-400" />
                      <span>Pendaftaran Webhook Telegram (Penerima Perintah /tugas)</span>
                    </h3>
                    <span className="text-[11px] text-zinc-400">Endpoint: /api/telegram/webhook</span>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-medium text-zinc-300 flex items-center justify-between">
                      <span>Webhook URL Public (HTTPS)</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof window !== 'undefined') {
                            setTgWebhookUrl(`${window.location.origin}/api/telegram/webhook`);
                          }
                        }}
                        className="text-[10px] text-sky-400 hover:underline"
                      >
                        Reset ke Domain Aplikasi Ini
                      </button>
                    </label>
                    <input
                      type="text"
                      placeholder="https://your-domain.com/api/telegram/webhook"
                      value={tgWebhookUrl}
                      onChange={(e) => setTgWebhookUrl(e.target.value.trim())}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-zinc-100 font-mono focus:outline-none focus:border-sky-500"
                    />
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleSetupTgWebhook}
                        disabled={tgLoadingWebhook || !tgConfig.botToken || !tgWebhookUrl}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{tgLoadingWebhook ? 'Memproses...' : 'Aktifkan Webhook'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleCheckTgWebhookInfo}
                        disabled={tgLoadingWebhook || !tgConfig.botToken}
                        className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-300 text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <Activity className="w-3.5 h-3.5 text-blue-400" />
                        <span>Cek Status Webhook</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDeleteTgWebhook}
                        disabled={tgLoadingWebhook || !tgConfig.botToken}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus Webhook</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleStartTgPolling}
                        disabled={tgLoadingWebhook || !tgConfig.botToken}
                        className="px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
                        title="Dengarkan chat langsung via Long Polling tanpa butuh domain/webhook publik"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-sky-400" />
                        <span>Mode Polling Langsung (Direkomendasikan)</span>
                      </button>
                    </div>

                    {tgWebhookInfo && (
                      <div className="p-3 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-[11px] font-mono text-zinc-300 space-y-1">
                        <div className="text-zinc-500 font-sans font-semibold">Status Webhook di Telegram API:</div>
                        <div>URL: {tgWebhookInfo.url || '(Belum terdaftar)'}</div>
                        <div>Pending Updates: {tgWebhookInfo.pending_update_count ?? 0}</div>
                        {tgWebhookInfo.last_error_message && (
                          <div className="text-rose-400">
                            Last Error: {tgWebhookInfo.last_error_message} ({tgWebhookInfo.last_error_date})
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Interactive Simulator & Live Response Preview */}
                <div className="p-5 rounded-xl bg-[#161822]/75 border border-white/[0.08] space-y-4">
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                    <h3 className="text-xs font-bold text-white flex items-center gap-2">
                      <Terminal className="w-4 h-4 text-amber-400" />
                      <span>Simulator Interaktif Perintah Bot Telegram</span>
                    </h3>
                    <span className="text-[11px] text-zinc-400">Uji Coba Langsung di Browser</span>
                  </div>

                  <p className="text-[11px] text-zinc-400">
                    Klik salah satu perintah di bawah ini untuk melihat contoh balasan persis yang akan dikirimkan oleh bot ke pengguna Telegram:
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { cmd: 'simulasi_foto', label: '📸 Simulasi Pindai Foto Struk / Nota' },
                      { cmd: 'Menurutmu apa fokus terpenting saya hari ini?', label: '🤖 "Apa fokus prioritas hari ini?"' },
                      { cmd: 'Tolong buatkan draf kultum 5 menit tentang ikhlas', label: '📜 "Draf kultum 5 menit"' },
                      { cmd: 'Saya agak lelah mengajar santri hari ini, minta nasehat', label: '🌿 "Nasehat saat lelah"' },
                      { cmd: 'Tolong catatkan tugas besok beli spidol whiteboard', label: '📌 "Tolong catatkan tugas besok..."' },
                      { cmd: '/keuangan', label: '💰 /keuangan (Rekap Kas & Saldo)' },
                      { cmd: '/keluar 45000 Makan siang santri', label: '🔴 /keluar (Catat Pengeluaran)' },
                      { cmd: '/masuk 500000 Infaq operasional', label: '🟢 /masuk (Catat Pemasukan)' },
                      { cmd: '/tugas', label: '📋 /tugas (Tugas Hari Ini)' },
                      { cmd: '/kajian', label: '🕌 /kajian (Kajian Mudir)' },
                      { cmd: '/pelajaran', label: '🎓 /pelajaran (Jadwal Santri)' },
                      { cmd: '/target', label: '🎯 /target (Target Harian)' },
                      { cmd: '/briefing', label: '🌅 /briefing (Eksekutif)' },
                      { cmd: '/bantuan', label: '❓ /bantuan (Panduan)' },
                    ].map((item) => (
                      <button
                        key={item.cmd}
                        type="button"
                        onClick={() => handleRunSimulator(item.cmd)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-mono transition-colors border ${
                          tgSimulateCommand === item.cmd
                            ? 'bg-sky-500/20 text-sky-200 border-sky-500/40'
                            : 'bg-white/[0.03] text-zinc-300 border-white/[0.06] hover:bg-white/[0.08]'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  {tgSimulateOutput && (
                    <div className="space-y-1.5 pt-2">
                      <div className="text-[11px] font-semibold text-zinc-400 flex items-center justify-between">
                        <span>Balasan Format Telegram (HTML Preview):</span>
                        <span className="text-[10px] font-mono text-zinc-500">Perintah: {tgSimulateCommand}</span>
                      </div>
                      <div
                        className="p-4 rounded-xl bg-[#090A0E] border border-white/[0.08] text-xs text-zinc-200 font-sans leading-relaxed whitespace-pre-wrap selection:bg-sky-500/30"
                        dangerouslySetInnerHTML={{ __html: tgSimulateOutput }}
                      />
                    </div>
                  )}
                </div>

                {/* Highlight Fitur AI Vision Foto Keuangan */}
                <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-500/10 via-emerald-500/5 to-transparent border border-emerald-500/20 space-y-2">
                  <div className="font-semibold text-emerald-300 flex items-center gap-1.5 text-xs">
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                    <span>Fitur Baru: Catat Keuangan Keluar / Masuk Cukup Kirim Foto (AI Vision)</span>
                  </div>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    Kirimkan foto <b>struk kasir belanja, nota kontan, kwitansi, bukti transfer m-Banking (BSI, BCA, Mandiri, BRI), atau QRIS</b> langsung ke bot Telegram. AI Gemini akan otomatis memindai total nominal, kategori, rincian barang, dan mencatatkannya secara realtime ke Kas Keuangan Command Center Anda!
                  </p>
                </div>

                {/* Panduan Perintah & Natural Language */}
                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-2 text-xs text-zinc-400">
                  <div className="font-semibold text-zinc-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>Panduan Penggunaan Bot Telegram</span>
                  </div>
                  <ul className="space-y-1 text-[11px] list-disc list-inside text-zinc-400">
                    <li><code className="text-zinc-200 font-mono">📸 Kirim Foto Struk/Nota/Bukti Transfer</code> — Otomatis dicatat sebagai pengeluaran/pemasukan kas via AI Gemini Vision.</li>
                    <li><code className="text-zinc-200 font-mono">/keuangan</code> — Menampilkan rekap mutasi kas, saldo, serta rincian pemasukan & pengeluaran bulan ini.</li>
                    <li><code className="text-zinc-200 font-mono">/keluar &lt;nominal&gt; &lt;keterangan&gt;</code> — Catat pengeluaran cepat tanpa foto (cth: <code>/keluar 45000 Makan siang</code>).</li>
                    <li><code className="text-zinc-200 font-mono">/masuk &lt;nominal&gt; &lt;keterangan&gt;</code> — Catat pemasukan cepat tanpa foto (cth: <code>/masuk 500000 Donasi</code>).</li>
                    <li><code className="text-zinc-200 font-mono">/tugas</code> — Menampilkan tugas pending hari ini dengan indikator prioritas (🔴 Urgent, 🔴 High, 🟡 Med, 🟢 Low).</li>
                    <li><code className="text-zinc-200 font-mono">/kajian</code> — Menampilkan agenda kajian mudir hari ini beserta lokasi, pemateri, dan catatan sesi sebelumnya.</li>
                    <li><code className="text-zinc-200 font-mono">/pelajaran</code> — Menampilkan jadwal ta'lim & halaqah santri hari ini.</li>
                    <li><code className="text-zinc-200 font-mono">/target</code> — Menampilkan mutaba'ah dan capaian target rutin harian.</li>
                    <li><code className="text-zinc-200 font-mono">/briefing</code> — Menampilkan rangkuman eksekutif pagi.</li>
                    <li><code className="text-zinc-200 font-mono">/tambah &lt;judul tugas&gt;</code> — Menambahkan tugas baru ke Command Center secara langsung dari chat Telegram.</li>
                    <li>Dukungan Bahasa Santai: Bot juga mengerti pertanyaan seperti <i>"ada tugas apa aja hari ini?"</i> atau <i>"jadwal kajian mudir"</i>.</li>
                  </ul>
                </div>

                {/* Riwayat Log Telegram */}
                {tgLogs.length > 0 && (
                  <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-white flex items-center gap-2">
                        <Activity className="w-3.5 h-3.5 text-sky-400" />
                        <span>Riwayat Interaksi Bot Telegram ({tgLogs.length})</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          TelegramBotService.clearLogs();
                          setTgLogs([]);
                        }}
                        className="text-[10px] text-zinc-500 hover:text-rose-400 transition-colors"
                      >
                        Bersihkan Log
                      </button>
                    </div>

                    <div className="space-y-1.5 max-h-48 overflow-y-auto font-mono text-[11px]">
                      {tgLogs.map((log) => (
                        <div
                          key={log.id}
                          className="p-2 rounded-lg bg-[#0A0C10] border border-white/[0.04] flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] uppercase font-bold ${
                                log.direction === 'incoming'
                                  ? 'bg-blue-500/20 text-blue-300'
                                  : 'bg-emerald-500/20 text-emerald-300'
                              }`}
                            >
                              {log.direction === 'incoming' ? 'MASUK' : 'KELUAR'}
                            </span>
                            <span className="text-zinc-300 truncate">
                              {log.senderName ? `${log.senderName}: ` : ''}
                              {log.commandOrText}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 text-zinc-500 text-[10px]">
                            <span>{new Date(log.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                            <span className={log.status === 'success' ? 'text-emerald-400' : 'text-rose-400'}>
                              {log.status === 'success' ? '●' : '✖'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB: EVALUASI TASK & PERHITUNGAN FALSE/GAGAL             */}
            {/* ======================================================== */}
            {activeTab === 'tasks' && (
              <div className="space-y-5 animate-in fade-in duration-200">
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.08] text-xs text-zinc-300 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
                    <CheckSquare className="w-4 h-4" />
                  </div>
                  <div className="flex-1 space-y-0.5">
                    <div className="font-semibold text-white">
                      Pengaturan Evaluasi Task: Task Tidak Dikerjakan Dianggap Gagal (False)
                    </div>
                    <p className="text-zinc-400 leading-relaxed">
                      Atur apakah tugas yang melewati tenggat waktu (jatuh tempo) tanpa diselesaikan akan otomatis dianggap gagal dan mengurangi statistik performa harian, mingguan, serta bulanan.
                    </p>
                  </div>
                </div>

                {taskSettingsMessage && (
                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{taskSettingsMessage}</span>
                  </div>
                )}

                <div className="p-5 rounded-xl bg-[#161822]/75 border border-white/[0.08] space-y-4">
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-400" />
                        <span>Kriteria Evaluasi Status Gagal (False)</span>
                      </h3>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Konfigurasi aturan keterlambatan pengerjaan tugas
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border ${
                        taskSettings.treatUncompletedAsFailed
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                      }`}
                    >
                      {taskSettings.treatUncompletedAsFailed ? 'EVALUASI KETAT (AKTIF)' : 'EVALUASI LONGGAR (NONAKTIF)'}
                    </span>
                  </div>

                  {/* Switch Option */}
                  <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-white cursor-pointer select-none">
                        Anggap Task yang Tidak Dikerjakan sebagai Gagal (False)
                      </label>
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        Jika diaktifkan, setiap task yang tidak selesai setelah melewati tanggal jatuh tempo (<code className="font-mono text-zinc-300">due_date &lt; hari ini</code>) akan otomatis dihitung sebagai <b>Task False / Gagal</b>.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        handleSaveTaskSettings({
                          treatUncompletedAsFailed: !taskSettings.treatUncompletedAsFailed,
                        })
                      }
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        taskSettings.treatUncompletedAsFailed ? 'bg-rose-500' : 'bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                          taskSettings.treatUncompletedAsFailed ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Penjelasan Pengaruh ke Metrik Performa */}
                  <div className="space-y-2 pt-2">
                    <div className="text-xs font-semibold text-zinc-300">
                      Pengaruh ke Metrik &amp; Statistik Performa:
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-1">
                        <div className="text-[11px] font-mono text-zinc-400">1. Performa Harian</div>
                        <p className="text-[11px] text-zinc-300">
                          {taskSettings.treatUncompletedAsFailed
                            ? 'Task yang lewat deadline dihitung gagal dan langsung menurunkan persentase keberhasilan hari ini.'
                            : 'Task pending tidak mengurangi nilai rasio keberhasilan.'}
                        </p>
                      </div>

                      <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-1">
                        <div className="text-[11px] font-mono text-zinc-400">2. Tren 7 Hari</div>
                        <p className="text-[11px] text-zinc-300">
                          {taskSettings.treatUncompletedAsFailed
                            ? 'Grafik 7 hari menghitung hari-hari yang memiliki task gagal sebagai penalti performa.'
                            : 'Grafik hanya menghitung task yang diselesaikan secara positif.'}
                        </p>
                      </div>

                      <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-1">
                        <div className="text-[11px] font-mono text-rose-300">3. Statistik Bulanan</div>
                        <p className="text-[11px] text-zinc-300">
                          {taskSettings.treatUncompletedAsFailed
                            ? 'Widget Statistik Performa Bulanan menghitung Jumlah Task False dan rasio persentase kegagalan.'
                            : 'Jumlah task false dihitung 0 karena tidak ada task yang dianggap gagal.'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 2: DIAGNOSTIK SKEMA DATABASE (8 TABEL)               */}
            {/* ======================================================== */}
            {activeTab === 'diagnostic' && (
              <div className="space-y-5">
                <div className="p-5 rounded-xl bg-[#161822]/75 border border-white/[0.08] space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Diagnostik Integritas 8 Tabel PostgreSQL Supabase
                      </h3>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Memeriksa keberadaan tabel (termasuk Keuangan & Kas), hak akses baca/tulis RLS, dan latensi jaringan.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleRunDiagnostic}
                      disabled={isDiagnosing}
                      className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all shrink-0 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isDiagnosing ? 'animate-spin' : ''}`} />
                      <span>{isDiagnosing ? 'Memeriksa Skema...' : 'Jalankan Diagnostik'}</span>
                    </button>
                  </div>

                  {diagnosticReport ? (
                    diagnosticReport.quotaExceeded ? (
                      <div className="p-4 rounded-xl text-xs border bg-amber-500/10 border-amber-500/30 text-amber-200 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-semibold text-amber-100">
                            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                            <span>Batas Kuota Egress Supabase Tercapai (HTTP 402 — exceed_egress_quota)</span>
                          </div>
                          <span className="text-[11px] font-mono tabular-nums text-amber-300">{diagnosticReport.testedAt}</span>
                        </div>
                        <p className="text-[11px] text-amber-200/90 leading-relaxed">
                          {diagnosticReport.errorSummary ||
                            'Project Supabase saat ini membatasi koneksi REST karena kuota egress paket gratis/pro tercapai. Tabel Anda aman, dan aplikasi serta bot tetap berjalan normal memakai penyimpanan lokal & cache server.'}
                        </p>
                      </div>
                    ) : (
                      <div
                        className={`p-3.5 rounded-xl text-xs border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                          diagnosticReport.overallStatus === 'all_healthy'
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                            : diagnosticReport.overallStatus === 'partial_healthy'
                            ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                            : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 font-semibold">
                          {diagnosticReport.overallStatus === 'all_healthy' ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              <span>
                                Seluruh Skema Sehat ({diagnosticReport.healthyCount}/{diagnosticReport.tables.length} Tabel Siap)
                              </span>
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                              <span>
                                {diagnosticReport.healthyCount} dari {diagnosticReport.tables.length} Tabel Siap — {diagnosticReport.missingCount + diagnosticReport.errorCount} Tabel Perlu Dibuat
                              </span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-zinc-300">
                          <span>
                            Latensi: {Math.round(diagnosticReport.totalLatencyMs / (diagnosticReport.tables.length || 1))}ms
                          </span>
                          <span>·</span>
                          <span>{diagnosticReport.testedAt}</span>
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="p-3.5 rounded-xl bg-[#0E1015] border border-white/[0.06] text-xs text-zinc-400 flex items-center justify-between">
                      <span>Klik &ldquo;Jalankan Diagnostik&rdquo; untuk memeriksa seluruh 8 tabel Supabase.</span>
                    </div>
                  )}
                </div>

                {diagnosticReport && diagnosticReport.tables.length > 0 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {diagnosticReport.tables.map((t) => {
                        const isSelected = selectedDiagnosticTable === t.tableName;
                        return (
                          <div
                            key={t.tableName}
                            onClick={() => setSelectedDiagnosticTable(isSelected ? null : t.tableName)}
                            className={`p-4 rounded-xl border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-[#161822] border-[#FF6363] shadow-[0_0_20px_rgba(255,99,99,0.15)]'
                                : 'bg-[#161822]/60 border-white/[0.08] hover:border-white/[0.16]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <div>
                                <div className="font-semibold text-white text-xs">{t.label}</div>
                                <div className="text-[11px] font-mono text-zinc-500">public.{t.tableName}</div>
                              </div>

                              <span
                                className={`text-[11px] font-medium ${
                                  t.status === 'healthy'
                                    ? 'text-emerald-400'
                                    : t.status === 'missing'
                                    ? 'text-rose-400'
                                    : 'text-amber-400'
                                }`}
                              >
                                {t.status === 'healthy'
                                  ? 'Sehat (OK)'
                                  : t.status === 'missing'
                                  ? 'Belum Dibuat'
                                  : t.status === 'error'
                                  ? (diagnosticReport.quotaExceeded ? 'Kuota 402' : 'Error Koneksi')
                                  : 'RLS Dibatasi'}
                              </span>
                            </div>

                            <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-2 border-t border-white/[0.06] font-mono tabular-nums">
                              <span>
                                Baca: <strong className={t.canRead ? 'text-emerald-400' : 'text-rose-400'}>{t.canRead ? 'OK' : 'X'}</strong> · Tulis:{' '}
                                <strong className={t.canWrite ? 'text-emerald-400' : 'text-rose-400'}>{t.canWrite ? 'OK' : 'X'}</strong>
                              </span>
                              <span>Cloud: {t.rowCount} baris</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {selectedDiagnosticTable && (
                      <div className="p-4 rounded-xl bg-[#0E1015] border border-white/[0.1] space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-zinc-200 font-mono">
                            SQL Tabel: public.{selectedDiagnosticTable}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const target = diagnosticReport.tables.find(
                                (t) => t.tableName === selectedDiagnosticTable
                              );
                              if (target?.suggestedSql) {
                                navigator.clipboard.writeText(target.suggestedSql);
                                setCopied(true);
                                setTimeout(() => setCopied(false), 2000);
                              }
                            }}
                            className="px-3 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs text-zinc-200 font-medium flex items-center gap-1.5"
                          >
                            <Copy className="w-3 h-3" />
                            <span>{copied ? 'Tersalin!' : 'Salin SQL Tabel Ini'}</span>
                          </button>
                        </div>
                        <pre className="text-[11px] font-mono text-emerald-300 overflow-x-auto p-3 rounded-xl bg-[#12141A] border border-white/[0.06] max-h-48 leading-relaxed">
                          {
                            diagnosticReport.tables.find((t) => t.tableName === selectedDiagnosticTable)
                              ?.suggestedSql
                          }
                        </pre>
                      </div>
                    )}

                    {/* Tailored Remediation SQL */}
                    <div className="p-5 rounded-xl bg-[#161822]/75 border border-white/[0.08] space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-bold text-white flex items-center gap-2">
                            <Wrench className="w-3.5 h-3.5 text-amber-400" />
                            <span>Script Perbaikan Otomatis (Remediation SQL)</span>
                          </h4>
                          <p className="text-[11px] text-zinc-400 mt-0.5">
                            Salin dan jalankan di Supabase SQL Editor untuk membuat tabel yang belum ada sekaligus mengaktifkan RLS.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleCopyRemediation}
                          className="px-3.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-white text-xs font-medium flex items-center gap-1.5 shrink-0"
                        >
                          {copiedRemediation ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Tersalin!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Salin Script Perbaikan</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="p-3.5 rounded-xl bg-[#0E1015] border border-white/[0.08] text-[11px] font-mono text-zinc-300 overflow-x-auto max-h-52 leading-relaxed">
                        {diagnosticReport.remediationSql}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 3: SQL SCHEMA (KHUTBAH, KEUANGAN & 9 TABEL LENGKAP)  */}
            {/* ======================================================== */}
            {activeTab === 'schema' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#161822]/75 border border-white/[0.08]">
                  <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#0E1015] border border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setSchemaSubTab('kajian')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                        schemaSubTab === 'kajian'
                          ? 'raycast-nav-active text-white bg-purple-500/20 text-purple-300'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <BookOpenCheck className="w-3.5 h-3.5 text-purple-400" />
                      <span>SQL Kajian (Ba&apos;da Subuh)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSchemaSubTab('khutbah')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                        schemaSubTab === 'khutbah'
                          ? 'raycast-nav-active text-white bg-emerald-500/20 text-emerald-300'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <ScrollText className="w-3.5 h-3.5 text-emerald-400" />
                      <span>SQL Bank Khutbah</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSchemaSubTab('keuangan')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                        schemaSubTab === 'keuangan'
                          ? 'raycast-nav-active text-white bg-[#FF6363]/20 text-[#FF6363]'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <Wallet className="w-3.5 h-3.5 text-[#FF6363]" />
                      <span>SQL Keuangan (2 Tabel)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSchemaSubTab('full')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                        schemaSubTab === 'full'
                          ? 'raycast-nav-active text-white bg-sky-500/20 text-sky-300'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5 text-sky-400" />
                      <span>SQL Lengkap (9 Tabel)</span>
                    </button>
                  </div>

                  {schemaSubTab === 'kajian' ? (
                    <button
                      type="button"
                      onClick={handleCopyKajianSchema}
                      className="px-4 py-2 rounded-xl bg-gradient-to-b from-purple-600 to-purple-500 hover:brightness-110 text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_8px_20px_-4px_rgba(168,85,247,0.4)] cursor-pointer"
                    >
                      {copiedKajianSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKajianSql ? 'SQL Kajian Tersalin!' : 'Salin SQL Sesi Kajian'}</span>
                    </button>
                  ) : schemaSubTab === 'khutbah' ? (
                    <button
                      type="button"
                      onClick={handleCopyKhutbahSchema}
                      className="px-4 py-2 rounded-xl bg-gradient-to-b from-emerald-600 to-emerald-500 hover:brightness-110 text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_8px_20px_-4px_rgba(16,185,129,0.4)] cursor-pointer"
                    >
                      {copiedKhutbahSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKhutbahSql ? 'SQL Khutbah Tersalin!' : 'Salin SQL Bank Khutbah'}</span>
                    </button>
                  ) : schemaSubTab === 'keuangan' ? (
                    <button
                      type="button"
                      onClick={handleCopyKeuanganSchema}
                      className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_8px_20px_-4px_rgba(255,99,99,0.4)] cursor-pointer"
                    >
                      {copiedKeuanganSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKeuanganSql ? 'SQL Keuangan Tersalin!' : 'Salin SQL Keuangan'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleCopySchema}
                      className="px-4 py-2 rounded-xl bg-gradient-to-b from-sky-600 to-sky-500 hover:brightness-110 text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_8px_20px_-4px_rgba(14,165,233,0.4)] cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'SQL Lengkap Tersalin!' : 'Salin Semua 9 Tabel SQL'}</span>
                    </button>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-[#0E1015] border border-white/[0.08] space-y-2">
                  <div className="text-xs text-zinc-400">
                    {schemaSubTab === 'kajian'
                      ? 'Salin kode ALTER TABLE di bawah ini ke Supabase SQL Editor agar kolom sesi waktu (Ba\'da Subuh, Ba\'da Maghrib, dsb.) dan waktu fleksibel aktif langsung di tabel public.kajian_mudir:'
                      : schemaSubTab === 'khutbah'
                      ? 'Salin kode SQL di bawah ini ke Supabase SQL Editor untuk membuat tabel public.khutbah beserta RLS & Realtime sync:'
                      : schemaSubTab === 'keuangan'
                      ? 'Salin kode SQL di bawah ini ke Supabase SQL Editor untuk membuat tabel public.keuangan_transactions dan public.keuangan_pockets beserta RLS & Realtime:'
                      : 'Script SQL lengkap untuk seluruh 9 tabel aplikasi Command Center (Tasks, Kajian Mudir, Jadwal Pelajaran, Notes, Projects, Goals, Keuangan Transactions, Keuangan Pockets, Khutbah):'}
                  </div>
                  <pre className="p-4 rounded-xl bg-[#12141A] border border-white/[0.06] text-[11px] font-mono text-emerald-300/95 overflow-x-auto max-h-96 leading-relaxed">
                    {schemaSubTab === 'kajian'
                      ? KAJIAN_MIGRATION_SQL
                      : schemaSubTab === 'khutbah'
                      ? KHUTBAH_SQL_SCHEMA
                      : schemaSubTab === 'keuangan'
                      ? KEUANGAN_SQL_SCHEMA
                      : SUPABASE_SQL_SCHEMA}
                  </pre>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 4: KONEKSI DATABASE SUPABASE & REALTIME SYNC        */}
            {/* ======================================================== */}
            {activeTab === 'config' && (
              <div className="space-y-5">
                <div className="p-5 rounded-xl bg-[#161822]/75 border border-white/[0.08] space-y-4">
                  <div className="border-b border-white/[0.06] pb-3">
                    <h3 className="text-xs font-bold text-white flex items-center gap-2">
                      <Database className="w-4 h-4 text-[#FF6363]" />
                      <span>Kredensial API Project Supabase</span>
                    </h3>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Seluruh perubahan data (termasuk Keuangan & Kas) disinkronkan secara otomatis ke Supabase Cloud.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Supabase Project URL
                      </label>
                      <input
                        type="text"
                        placeholder="https://xyzcompany.supabase.co"
                        value={config.url}
                        onChange={(e) => setConfig({ ...config, url: e.target.value.trim() })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-zinc-100 font-mono focus:outline-none focus:border-[#FF6363]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Supabase Anon Public API Key
                      </label>
                      <input
                        type="password"
                        placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                        value={config.anonKey}
                        onChange={(e) => setConfig({ ...config, anonKey: e.target.value.trim() })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-zinc-100 font-mono focus:outline-none focus:border-[#FF6363]"
                      />
                    </div>
                  </div>

                  {testResult && (
                    <div
                      className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
                        testResult.success
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                          : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                      }`}
                    >
                      {testResult.success ? (
                        <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                      <span>{testResult.message}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={handleTestSupabase}
                      disabled={testing}
                      className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center gap-2 transition-colors disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
                      <span>{testing ? 'Menguji...' : 'Uji Koneksi'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSaveSupabase}
                      className="px-5 py-2 rounded-xl bg-gradient-to-b from-[#FF6363] to-[#FF5252] text-white text-xs font-semibold flex items-center gap-2 shadow-[0_8px_20px_-4px_rgba(255,99,99,0.4)] transition-all"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Simpan Kredensial Database</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 5: NOTIFIKASI & PENGINGAT CERDAS                    */}
            {/* ======================================================== */}
            {activeTab === 'notifications' && (
              <div className="space-y-5">
                <div className="p-5 rounded-xl bg-[#161822]/75 border border-white/[0.08] space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
                    <div>
                      <h3 className="text-xs font-bold text-white flex items-center gap-2">
                        <Bell className="w-4 h-4 text-amber-400" />
                        <span>Izin Notifikasi Sistem & Browser PWA</span>
                      </h3>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Pengingat otomatis untuk jadwal kajian (H-1 jam), deadline tugas, dan evaluasi malam 21:00 WIB.
                      </p>
                    </div>

                    {notifPermission === 'granted' ? (
                      <span className="text-xs font-semibold text-emerald-400">
                        Izin Notifikasi Aktif
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleRequestNotifPermission}
                        className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#FF6363] to-[#FF5252] text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span>Aktifkan Notifikasi</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl bg-[#0E1015] border border-white/[0.06] space-y-1">
                      <div className="text-xs font-semibold text-white">
                        1 Jam Sebelum Kajian Mudir
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        Notifikasi otomatis 60 menit sebelum kajian dimulai (terkunci 1x kirim per kajian).
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#0E1015] border border-white/[0.06] space-y-1">
                      <div className="text-xs font-semibold text-white">
                        Tugas Penting & Prioritas
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        Pengingat otomatis untuk tugas prioritas tinggi yang mendekati waktu tenggat.
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#0E1015] border border-white/[0.06] space-y-1">
                      <div className="text-xs font-semibold text-white">
                        Evaluasi Catatan Kajian (21:00 WIB)
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        Pengingat malam untuk melengkapi rangkuman materi kajian hari berjalan.
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#0E1015] border border-white/[0.06] space-y-1">
                      <div className="text-xs font-semibold text-white">
                        Briefing Subuh (04:00 WIB)
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        Ringkasan agenda harian dan pengiriman otomatis WhatsApp Briefing pagi.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={handleToggleSound}
                      className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-zinc-200 flex items-center gap-2 transition-colors"
                    >
                      {soundEnabled ? (
                        <>
                          <Volume2 className="w-4 h-4 text-emerald-400" />
                          <span>Suara Chime: Aktif</span>
                        </>
                      ) : (
                        <>
                          <VolumeX className="w-4 h-4 text-zinc-500" />
                          <span>Suara Chime: Senyap</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleTestNotification}
                      className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#FF6363] to-[#FF5252] text-white text-xs font-semibold flex items-center gap-2"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      <span>Uji Notifikasi Sekarang</span>
                    </button>
                  </div>

                  {notifTestSuccess && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Notifikasi uji coba berhasil dikirim!</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 6: BACKUP & RESTORE                                  */}
            {/* ======================================================== */}
            {activeTab === 'backup' && (
              <div className="space-y-4">
                <div className="p-5 rounded-xl bg-[#161822]/75 border border-white/[0.08] space-y-3.5">
                  <h4 className="text-xs font-bold text-white flex items-center gap-2">
                    <Download className="w-4 h-4 text-emerald-400" />
                    <span>Ekspor Backup Keseluruhan Data (JSON Lengkap v2)</span>
                  </h4>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Mengunduh <strong className="text-zinc-200">seluruh data &amp; pengaturan aplikasi</strong> dalam satu file JSON: Profil, Tasks, Kajian Mudir, Jadwal Pelajaran, Notes, Projects, Goals, Transaksi Kas, Pos Anggaran, Hutang/Piutang, Bank Khutbah, Kartu SIM/Kuota, Riwayat Chat AI, serta Konfigurasi Bot WA &amp; Telegram.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
                    <div className="px-2.5 py-1.5 rounded-lg bg-[#0E1015] border border-white/[0.06] text-zinc-300">
                      Tasks: <strong className="text-white">{localTasks.length}</strong>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-[#0E1015] border border-white/[0.06] text-zinc-300">
                      Kajian: <strong className="text-white">{localKajian.length}</strong>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-[#0E1015] border border-white/[0.06] text-zinc-300">
                      Pelajaran: <strong className="text-white">{localPelajaran.length}</strong>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-[#0E1015] border border-white/[0.06] text-zinc-300">
                      Notes: <strong className="text-white">{localNotes.length}</strong>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-[#0E1015] border border-white/[0.06] text-zinc-300">
                      Kas &amp; Pos: <strong className="text-white">{localTransactions.length + localPockets.length}</strong>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-[#0E1015] border border-white/[0.06] text-zinc-300">
                      Hutang/Piutang: <strong className="text-white">{localDebts.length}</strong>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-[#0E1015] border border-white/[0.06] text-zinc-300">
                      Bank Khutbah: <strong className="text-white">{localKhutbah.length}</strong>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-[#0E1015] border border-white/[0.06] text-zinc-300">
                      Kartu SIM: <strong className="text-white">{localMobileNetworks.length}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-white text-xs font-medium flex items-center gap-2 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh File JSON Backup Lengkap</span>
                  </button>
                </div>

                <div className="p-5 rounded-xl bg-[#161822]/75 border border-white/[0.08] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-white flex items-center gap-2">
                      <Upload className="w-4 h-4 text-[#FF6363]" />
                      <span>Impor &amp; Pulihkan Data dari JSON</span>
                    </h4>
                    <label className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer self-start sm:self-auto transition-colors">
                      <Upload className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Pilih File .json</span>
                      <input
                        type="file"
                        accept=".json,application/json"
                        onChange={handleImportBackupFile}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <textarea
                    rows={4}
                    placeholder="Pilih file .json di atas atau tempelkan isi JSON backup di sini..."
                    value={importJson}
                    onChange={(e) => setImportJson(e.target.value)}
                    className="w-full p-3 rounded-xl bg-[#0E1015] border border-white/[0.1] text-xs text-zinc-200 font-mono placeholder-zinc-500 focus:outline-none focus:border-[#FF6363]"
                  />
                  {importMessage && (
                    <p className={`text-xs font-medium ${importMessage.includes('tidak valid') ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {importMessage}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => handleImportBackup()}
                    disabled={!importJson.trim()}
                    className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#FF6363] to-[#FF5252] text-white text-xs font-semibold flex items-center gap-2 transition-all disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Pulihkan Data dari JSON</span>
                  </button>
                </div>

                <div className="p-5 rounded-xl bg-[#161822]/75 border border-rose-500/20 space-y-3">
                  <h4 className="text-xs font-bold text-rose-300 flex items-center gap-2">
                    <Trash2 className="w-4 h-4 text-rose-400" />
                    <span>Pembersihan Data Dummy & Contoh Bawaan</span>
                  </h4>
                  <p className="text-xs text-zinc-400">
                    Menghapus seluruh naskah khutbah contoh, probe pengujian database, dan data dummy lainnya secara permanen dari browser dan tabel Supabase.
                  </p>
                  {wipeDummyMessage && (
                    <p className="text-xs text-emerald-400 font-medium">{wipeDummyMessage}</p>
                  )}
                  <button
                    type="button"
                    onClick={handleWipeDummy}
                    disabled={wipingDummy}
                    className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-200 text-xs font-semibold flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className={`w-3.5 h-3.5 ${wipingDummy ? 'animate-spin' : ''}`} />
                    <span>{wipingDummy ? 'Membersihkan...' : 'Hapus Seluruh Data Dummy Sekarang'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Raycast Bottom Action Bar Footer */}
          <div className="relative z-10 px-5 py-3 border-t border-white/[0.08] bg-[#0E1015]/95 flex items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2 text-zinc-400">
              <Command className="w-3.5 h-3.5 text-[#FF6363]" />
              <span className="font-medium text-zinc-300">System Preferences</span>
              <span className="text-zinc-600">·</span>
              <span className="font-mono text-[11px] text-zinc-500">
                8 Tabel Cloud ({localTransactions.length} mutasi kas)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('schema')}
                className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-300 text-xs flex items-center gap-1.5 transition-colors"
              >
                <FileCode className="w-3.5 h-3.5 text-[#FF6363]" />
                <span>Lihat SQL Keuangan</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-zinc-200 font-medium transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
