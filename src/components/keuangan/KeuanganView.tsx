import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Wallet,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  Search,
  Edit2,
  Trash2,
  X,
  Download,
  HeartHandshake,
  PiggyBank,
  CreditCard,
  Banknote,
  QrCode,
  TrendingUp,
  Layers,
  ArrowLeftRight,
  ChevronDown,
  Receipt,
  Coins,
  CheckCircle2,
  AlertTriangle,
  Phone,
  Calendar,
  ExternalLink,
  Clock,
  Check,
} from 'lucide-react';
import {
  FinancialTransaction,
  FinancialPocket,
  FinancialDebt,
  DebtType,
  DebtStatus,
  TransactionType,
  PaymentMethod,
} from '../../types';
import {
  generateId,
  getTodayDateString,
  formatIndonesianDate,
  formatHijriDate,
} from '../../lib/utils';
import { ModalPortal } from '../common/ModalPortal';
import { StorageManager } from '../../lib/storage';

interface KeuanganViewProps {
  transactions: FinancialTransaction[];
  pockets: FinancialPocket[];
  debts?: FinancialDebt[];
  activeTab?: 'mutasi' | 'anggaran' | 'utang' | 'zakat';
  onTabChange?: (tab: 'mutasi' | 'anggaran' | 'utang' | 'zakat') => void;
  onSaveTransaction: (tx: FinancialTransaction) => void;
  onDeleteTransaction: (txId: string) => void;
  onSavePocket: (pocket: FinancialPocket) => void;
  onDeletePocket: (pocketId: string) => void;
  onSaveDebt?: (debt: FinancialDebt) => void;
  onDeleteDebt?: (debtId: string) => void;
  onRecordDebtPayment?: (
    debtId: string,
    paidAmount: number,
    paymentDate?: string,
    paymentMethod?: PaymentMethod,
    createCashTransaction?: boolean
  ) => void;
}

const INCOME_CATEGORIES = [
  'Kafalah / Gaji',
  'Bisyarah Dakwah / Kajian',
  'Usaha / Bisnis',
  'Investasi / Bagi Hasil',
  'Hibah / Hadiah',
  'Lainnya',
];

const EXPENSE_CATEGORIES = [
  'Kebutuhan Keluarga / Dapur',
  'Zakat, Infaq & Sedekah',
  'Pendidikan & Kitab',
  'Operasional & Transportasi',
  'Tabungan & Investasi',
  'Tagihan & Utilitas',
  'Kesehatan',
  'Lainnya',
];

const PAYMENT_METHODS: PaymentMethod[] = [
  'Bank Syariah / Transfer',
  'Tunai / Kas',
  'E-Wallet / QRIS',
];

const POCKET_COLORS = [
  '#10b981', // Emerald
  '#FF6363', // Raycast Coral
  '#3b82f6', // Blue
  '#f59e0b', // Amber
  '#8b5cf6', // Violet
  '#14b8a6', // Teal
];

export function formatRupiah(amount: number): string {
  const isNegative = amount < 0;
  const absVal = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('id-ID').format(absVal);
  return `${isNegative ? '- ' : ''}Rp ${formatted}`;
}

export const KeuanganView: React.FC<KeuanganViewProps> = ({
  transactions,
  pockets,
  debts,
  activeTab = 'mutasi',
  onTabChange,
  onSaveTransaction,
  onDeleteTransaction,
  onSavePocket,
  onDeletePocket,
  onSaveDebt,
  onDeleteDebt,
  onRecordDebtPayment,
}) => {
  // Navigation & Filter States
  const [activeViewTab, setActiveViewTab] = useState<'mutasi' | 'anggaran' | 'utang' | 'zakat'>(activeTab);
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [periodFilter, setPeriodFilter] = useState<'this_month' | 'today' | 'all'>('this_month');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getTodayDateString().slice(0, 7));
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<'all' | PaymentMethod>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Synchronize activeViewTab when activeTab prop changes
  useEffect(() => {
    if (activeTab) {
      setActiveViewTab(activeTab);
    }
  }, [activeTab]);

  const handleTabChange = (tab: 'mutasi' | 'anggaran' | 'utang' | 'zakat') => {
    setActiveViewTab(tab);
    onTabChange?.(tab);
  };

  // Debts State & Filter
  const currentDebts = useMemo(() => debts ?? [], [debts]);
  const [debtTabFilter, setDebtTabFilter] = useState<'all' | 'utang' | 'piutang' | 'unpaid' | 'paid'>('all');
  const [debtTabSearch, setDebtTabSearch] = useState('');

  // Modal 5: Catat / Edit Utang State
  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<FinancialDebt | null>(null);
  const [debtType, setDebtType] = useState<DebtType>('utang');
  const [debtPersonName, setDebtPersonName] = useState('');
  const [debtTitle, setDebtTitle] = useState('');
  const [debtPhone, setDebtPhone] = useState('');
  const [debtAmount, setDebtAmount] = useState<string>('');
  const [debtRemainingAmount, setDebtRemainingAmount] = useState<string>('');
  const [debtDueDate, setDebtDueDate] = useState<string>('');
  const [debtCreatedDate, setDebtCreatedDate] = useState<string>(() => getTodayDateString());
  const [debtPaymentMethod, setDebtPaymentMethod] = useState<PaymentMethod>('Bank Syariah / Transfer');
  const [debtNotes, setDebtNotes] = useState('');
  const [debtRecordInitialCashTx, setDebtRecordInitialCashTx] = useState(false);

  // Modal 6: Bayar / Cicil Utang State
  const [payDebtModalOpen, setPayDebtModalOpen] = useState(false);
  const [selectedDebtToPay, setSelectedDebtToPay] = useState<FinancialDebt | null>(null);
  const [payAmount, setPayAmount] = useState<string>('');
  const [payDate, setPayDate] = useState<string>(() => getTodayDateString());
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Bank Syariah / Transfer');
  const [payAutoCashTx, setPayAutoCashTx] = useState<boolean>(true);

  // Transfer Between Payment Methods Modal State
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferFrom, setTransferFrom] = useState<PaymentMethod>('Bank Syariah / Transfer');
  const [transferTo, setTransferTo] = useState<PaymentMethod>('Tunai / Kas');
  const [transferAmount, setTransferAmount] = useState<string>('');
  const [transferDate, setTransferDate] = useState<string>(() => getTodayDateString());
  const [transferNotes, setTransferNotes] = useState<string>('');

  // Adjust / Set Wallet Balance Modal State
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [adjustMethod, setAdjustMethod] = useState<PaymentMethod>('Bank Syariah / Transfer');
  const [adjustTargetBalance, setAdjustTargetBalance] = useState<string>('');
  const [adjustNotes, setAdjustNotes] = useState<string>('');

  // Transaction Modal State
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<FinancialTransaction | null>(null);
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState<string>('');
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txCategory, setTxCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [txPaymentMethod, setTxPaymentMethod] = useState<PaymentMethod>('Bank Syariah / Transfer');
  const [txDate, setTxDate] = useState<string>(() => getTodayDateString());
  const [txNotes, setTxNotes] = useState('');

  // Pocket Modal State
  const [pocketModalOpen, setPocketModalOpen] = useState(false);
  const [editingPocket, setEditingPocket] = useState<FinancialPocket | null>(null);
  const [pocketName, setPocketName] = useState('');
  const [pocketType, setPocketType] = useState<'budget_limit' | 'saving_goal'>('budget_limit');
  const [pocketCategory, setPocketCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [pocketTarget, setPocketTarget] = useState<string>('');
  const [pocketCurrent, setPocketCurrent] = useState<string>('0');
  const [pocketColor, setPocketColor] = useState<string>(POCKET_COLORS[0]);

  const todayStr = getTodayDateString();

  // Filter Transactions by Period
  const periodFilteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (periodFilter === 'today') {
        return tx.date === todayStr;
      }
      if (periodFilter === 'this_month') {
        return tx.date.startsWith(selectedMonth);
      }
      return true;
    });
  }, [transactions, periodFilter, selectedMonth, todayStr]);

  // Financial Metrics Summary
  const metrics = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    let totalZakatInfaq = 0;
    let totalAllTimeIncome = 0;
    let totalAllTimeExpense = 0;

    for (const tx of transactions) {
      if (tx.type === 'income') totalAllTimeIncome += Number(tx.amount) || 0;
      else totalAllTimeExpense += Number(tx.amount) || 0;
    }

    for (const tx of periodFilteredTransactions) {
      const val = Number(tx.amount) || 0;
      if (tx.type === 'income') {
        totalIncome += val;
      } else {
        totalExpense += val;
        if (
          tx.category.toLowerCase().includes('zakat') ||
          tx.category.toLowerCase().includes('infaq') ||
          tx.category.toLowerCase().includes('sedekah')
        ) {
          totalZakatInfaq += val;
        }
      }
    }

    const netPeriod = totalIncome - totalExpense;
    const netAllTime = totalAllTimeIncome - totalAllTimeExpense;
    const recommendedZakat = Math.round(totalIncome * 0.025);
    const remainingZakat = Math.max(0, recommendedZakat - totalZakatInfaq);

    return {
      totalIncome,
      totalExpense,
      netPeriod,
      netAllTime,
      totalZakatInfaq,
      recommendedZakat,
      remainingZakat,
    };
  }, [transactions, periodFilteredTransactions]);

  // Category Breakdown for current period
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { category: string; type: TransactionType; amount: number; count: number }>();
    for (const tx of periodFilteredTransactions) {
      const key = `${tx.type}::${tx.category}`;
      const existing = map.get(key) || {
        category: tx.category,
        type: tx.type,
        amount: 0,
        count: 0,
      };
      existing.amount += Number(tx.amount) || 0;
      existing.count += 1;
      map.set(key, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
  }, [periodFilteredTransactions]);

  // Payment Method / Wallet Balance Breakdown (All-Time & Current Period)
  const paymentMethodBreakdown = useMemo(() => {
    const stats = PAYMENT_METHODS.map((method) => {
      let allIncome = 0;
      let allExpense = 0;
      let periodIncome = 0;
      let periodExpense = 0;
      let count = 0;

      for (const tx of transactions) {
        if (tx.payment_method === method) {
          const val = Number(tx.amount) || 0;
          if (tx.type === 'income') allIncome += val;
          else allExpense += val;
          count += 1;
        }
      }

      for (const tx of periodFilteredTransactions) {
        if (tx.payment_method === method) {
          const val = Number(tx.amount) || 0;
          if (tx.type === 'income') periodIncome += val;
          else periodExpense += val;
        }
      }

      const balance = allIncome - allExpense;
      const periodNet = periodIncome - periodExpense;

      return {
        method,
        balance,
        allIncome,
        allExpense,
        periodIncome,
        periodExpense,
        periodNet,
        count,
      };
    });

    const totalPositiveBalance = stats.reduce(
      (sum, item) => sum + (item.balance > 0 ? item.balance : 0),
      0
    );

    return stats.map((item) => ({
      ...item,
      sharePct:
        totalPositiveBalance > 0 && item.balance > 0
          ? Math.round((item.balance / totalPositiveBalance) * 100)
          : 0,
    }));
  }, [transactions, periodFilteredTransactions]);

  // Filtered & Sorted Transaction Rows for Table/List
  const visibleTransactions = useMemo(() => {
    return periodFilteredTransactions
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
        if (paymentMethodFilter !== 'all' && tx.payment_method !== paymentMethodFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchTitle = tx.title.toLowerCase().includes(q);
          const matchCat = tx.category.toLowerCase().includes(q);
          const matchNotes = (tx.notes || '').toLowerCase().includes(q);
          const matchMethod = tx.payment_method.toLowerCase().includes(q);
          if (!matchTitle && !matchCat && !matchNotes && !matchMethod) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.created_at || '').localeCompare(a.created_at || '');
      });
  }, [periodFilteredTransactions, typeFilter, categoryFilter, paymentMethodFilter, searchQuery]);

  // Available categories for filter dropdown
  const allUsedCategories = useMemo(() => {
    const set = new Set<string>();
    transactions.forEach((t) => set.add(t.category));
    return Array.from(set);
  }, [transactions]);

  // Open Create Transaction Modal
  const openCreateTxModal = (
    defaultType: TransactionType = 'expense',
    presetCategory?: string,
    presetAmount?: number,
    presetTitle?: string,
    presetPaymentMethod?: PaymentMethod
  ) => {
    setEditingTx(null);
    setTxType(defaultType);
    setTxTitle(presetTitle || '');
    setTxAmount(presetAmount ? String(presetAmount) : '');
    setTxCategory(
      presetCategory || (defaultType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0])
    );
    setTxPaymentMethod(
      presetPaymentMethod ||
        (paymentMethodFilter !== 'all' ? paymentMethodFilter : 'Bank Syariah / Transfer')
    );
    setTxDate(getTodayDateString());
    setTxNotes('');
    setTxModalOpen(true);
  };

  // Handle Transfer Between Payment Methods
  const handleOpenTransferModal = (defaultFrom?: PaymentMethod) => {
    const fromMethod = defaultFrom || 'Bank Syariah / Transfer';
    const toMethod =
      fromMethod === 'Bank Syariah / Transfer' ? 'Tunai / Kas' : 'Bank Syariah / Transfer';
    setTransferFrom(fromMethod);
    setTransferTo(toMethod);
    setTransferAmount('');
    setTransferDate(getTodayDateString());
    setTransferNotes('');
    setTransferModalOpen(true);
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericVal = Number(String(transferAmount).replace(/[^0-9.-]+/g, ''));
    if (!numericVal || numericVal <= 0 || transferFrom === transferTo) return;

    const nowIso = new Date().toISOString();
    const outTx: FinancialTransaction = {
      id: generateId(),
      title: `Transfer / Pindah Kas ke ${transferTo}`,
      amount: numericVal,
      type: 'expense',
      category: 'Mutasi Antar Kas',
      payment_method: transferFrom,
      date: transferDate || getTodayDateString(),
      notes: transferNotes.trim() || `Mutasi keluar dari ${transferFrom} ke ${transferTo}`,
      created_at: nowIso,
    };

    const inTx: FinancialTransaction = {
      id: generateId(),
      title: `Terima Transfer Kas dari ${transferFrom}`,
      amount: numericVal,
      type: 'income',
      category: 'Mutasi Antar Kas',
      payment_method: transferTo,
      date: transferDate || getTodayDateString(),
      notes: transferNotes.trim() || `Mutasi masuk ke ${transferTo} dari ${transferFrom}`,
      created_at: nowIso,
    };

    onSaveTransaction(outTx);
    onSaveTransaction(inTx);
    setTransferModalOpen(false);
  };

  // Handle Direct Balance Adjustment / Set Initial Balance per Payment Method
  const handleOpenAdjustModal = (method: PaymentMethod, currentBalance: number) => {
    setAdjustMethod(method);
    setAdjustTargetBalance(currentBalance > 0 ? String(currentBalance) : '');
    setAdjustNotes('');
    setAdjustModalOpen(true);
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetVal = Number(String(adjustTargetBalance).replace(/[^0-9.-]+/g, ''));
    if (isNaN(targetVal) || targetVal < 0) return;

    const currentItem = paymentMethodBreakdown.find((i) => i.method === adjustMethod);
    const currentBal = currentItem ? currentItem.balance : 0;
    const diff = targetVal - currentBal;

    if (diff === 0) {
      setAdjustModalOpen(false);
      return;
    }

    const adjustTx: FinancialTransaction = {
      id: generateId(),
      title:
        currentBal === 0
          ? `Saldo Awal Kas: ${adjustMethod}`
          : `Penyesuaian Saldo Kas: ${adjustMethod}`,
      amount: Math.abs(diff),
      type: diff > 0 ? 'income' : 'expense',
      category: 'Penyesuaian Saldo Kas',
      payment_method: adjustMethod,
      date: getTodayDateString(),
      notes:
        adjustNotes.trim() ||
        `Penyesuaian posisi saldo ${adjustMethod} dari ${formatRupiah(currentBal)} menjadi ${formatRupiah(targetVal)}`,
      created_at: new Date().toISOString(),
    };

    onSaveTransaction(adjustTx);
    setAdjustModalOpen(false);
  };

  // Open Edit Transaction Modal
  const openEditTxModal = (tx: FinancialTransaction) => {
    setEditingTx(tx);
    setTxType(tx.type);
    setTxTitle(tx.title);
    setTxAmount(String(tx.amount));
    setTxCategory(tx.category);
    setTxPaymentMethod(tx.payment_method);
    setTxDate(tx.date);
    setTxNotes(tx.notes || '');
    setTxModalOpen(true);
  };

  const handleTxTypeChange = (newType: TransactionType) => {
    setTxType(newType);
    const list = newType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!list.includes(txCategory)) {
      setTxCategory(list[0]);
    }
  };

  const handleSaveTxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(String(txAmount).replace(/[^0-9.-]+/g, ''));
    if (!txTitle.trim() || !numericAmount || numericAmount <= 0) return;

    const record: FinancialTransaction = {
      id: editingTx ? editingTx.id : generateId(),
      title: txTitle.trim(),
      amount: numericAmount,
      type: txType,
      category: txCategory,
      payment_method: txPaymentMethod,
      date: txDate || getTodayDateString(),
      notes: txNotes.trim() || undefined,
      created_at: editingTx ? editingTx.created_at : new Date().toISOString(),
    };

    onSaveTransaction(record);
    setTxModalOpen(false);
  };

  // Pocket Modal Handlers
  const openCreatePocketModal = () => {
    setEditingPocket(null);
    setPocketName('');
    setPocketType('budget_limit');
    setPocketCategory(EXPENSE_CATEGORIES[0]);
    setPocketTarget('');
    setPocketCurrent('0');
    setPocketColor(POCKET_COLORS[0]);
    setPocketModalOpen(true);
  };

  const openEditPocketModal = (pocket: FinancialPocket) => {
    setEditingPocket(pocket);
    setPocketName(pocket.name);
    setPocketType(pocket.type);
    setPocketCategory(pocket.category || EXPENSE_CATEGORIES[0]);
    setPocketTarget(String(pocket.target_amount));
    setPocketCurrent(String(pocket.current_amount));
    setPocketColor(pocket.color || POCKET_COLORS[0]);
    setPocketModalOpen(true);
  };

  const handleSavePocketSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Number(String(pocketTarget).replace(/[^0-9.-]+/g, ''));
    const currentNum = Number(String(pocketCurrent).replace(/[^0-9.-]+/g, '')) || 0;
    if (!pocketName.trim() || !targetNum || targetNum <= 0) return;

    const record: FinancialPocket = {
      id: editingPocket ? editingPocket.id : generateId(),
      name: pocketName.trim(),
      type: pocketType,
      category: pocketType === 'budget_limit' ? pocketCategory : undefined,
      target_amount: targetNum,
      current_amount: currentNum,
      color: pocketColor,
      created_at: editingPocket ? editingPocket.created_at : new Date().toISOString(),
    };

    onSavePocket(record);
    setPocketModalOpen(false);
  };

  // Export CSV Handler
  const handleExportCSV = () => {
    if (visibleTransactions.length === 0) return;
    const headers = ['Tanggal', 'Judul / Keterangan', 'Tipe', 'Kategori', 'Metode Pembayaran', 'Nominal (Rp)', 'Catatan'];
    const rows = visibleTransactions.map((tx) => [
      tx.date,
      `"${tx.title.replace(/"/g, '""')}"`,
      tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
      `"${tx.category}"`,
      `"${tx.payment_method}"`,
      tx.type === 'income' ? tx.amount : -tx.amount,
      `"${(tx.notes || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `rekap_keuangan_${selectedMonth || todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Debt Calculations & Summaries
  const debtStats = useMemo(() => {
    let totalUtang = 0;
    let totalPiutang = 0;
    let totalPaidUtang = 0;
    let totalPaidPiutang = 0;
    let unpaidCount = 0;
    let overdueCount = 0;

    currentDebts.forEach((d) => {
      const remaining = d.remaining_amount ?? d.amount;
      const isUnpaid = d.status !== 'paid' && remaining > 0;
      const isOverdue = isUnpaid && d.due_date && d.due_date < todayStr;

      if (d.type === 'utang') {
        if (isUnpaid) {
          totalUtang += remaining;
          unpaidCount++;
        }
        totalPaidUtang += Math.max(0, d.amount - remaining);
      } else {
        if (isUnpaid) {
          totalPiutang += remaining;
          unpaidCount++;
        }
        totalPaidPiutang += Math.max(0, d.amount - remaining);
      }

      if (isOverdue) {
        overdueCount++;
      }
    });

    const netDebtBalance = totalPiutang - totalUtang;

    return {
      totalUtang,
      totalPiutang,
      totalPaidUtang,
      totalPaidPiutang,
      netDebtBalance,
      unpaidCount,
      overdueCount,
    };
  }, [currentDebts, todayStr]);

  // Filtered Debts for Main Tab
  const tabFilteredDebts = useMemo(() => {
    return currentDebts
      .filter((d) => {
        if (debtTabFilter === 'utang' && d.type !== 'utang') return false;
        if (debtTabFilter === 'piutang' && d.type !== 'piutang') return false;
        if (debtTabFilter === 'unpaid' && d.status === 'paid') return false;
        if (debtTabFilter === 'paid' && d.status !== 'paid') return false;

        if (debtTabSearch.trim()) {
          const q = debtTabSearch.toLowerCase();
          const matchName = d.person_name.toLowerCase().includes(q);
          const matchTitle = (d.title || '').toLowerCase().includes(q);
          const matchNotes = (d.notes || '').toLowerCase().includes(q);
          if (!matchName && !matchTitle && !matchNotes) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status !== b.status) {
          if (a.status !== 'paid' && b.status === 'paid') return -1;
          if (a.status === 'paid' && b.status !== 'paid') return 1;
        }
        if (a.due_date && b.due_date) return a.due_date.localeCompare(b.due_date);
        return (b.created_date || '').localeCompare(a.created_date || '');
      });
  }, [currentDebts, debtTabFilter, debtTabSearch]);

  // Helper Badge for Debt Due Date
  const getDebtDueBadge = (debt: FinancialDebt) => {
    const remaining = debt.remaining_amount ?? debt.amount;
    if (debt.status === 'paid' || remaining <= 0) {
      return {
        label: 'Lunas',
        classes: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
        isOverdue: false,
      };
    }
    if (!debt.due_date) {
      return {
        label: 'Tanpa Tempo',
        classes: 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30',
        isOverdue: false,
      };
    }
    if (debt.due_date < todayStr) {
      const diffMs = new Date(todayStr).getTime() - new Date(debt.due_date).getTime();
      const diffDays = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
      return {
        label: `Lewat ${diffDays} Hari`,
        classes: 'bg-rose-500/25 text-rose-300 border-rose-500/40 animate-pulse font-semibold',
        isOverdue: true,
      };
    }
    if (debt.due_date === todayStr) {
      return {
        label: 'Jatuh Tempo Hari Ini',
        classes: 'bg-amber-500/25 text-amber-300 border-amber-500/40 font-bold',
        isOverdue: false,
      };
    }
    const diffMs = new Date(debt.due_date).getTime() - new Date(todayStr).getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return {
      label: `${diffDays} hari lagi`,
      classes: 'bg-white/[0.06] text-zinc-300 border-white/[0.1]',
      isOverdue: false,
    };
  };

  // Debt Handlers
  const openCreateDebtModal = (defaultType: DebtType = 'utang') => {
    setEditingDebt(null);
    setDebtType(defaultType);
    setDebtPersonName('');
    setDebtTitle('');
    setDebtPhone('');
    setDebtAmount('');
    setDebtRemainingAmount('');
    setDebtDueDate('');
    setDebtCreatedDate(getTodayDateString());
    setDebtPaymentMethod('Bank Syariah / Transfer');
    setDebtNotes('');
    setDebtRecordInitialCashTx(false);
    setDebtModalOpen(true);
  };

  const openEditDebtModal = (debt: FinancialDebt) => {
    setEditingDebt(debt);
    setDebtType(debt.type);
    setDebtPersonName(debt.person_name);
    setDebtTitle(debt.title || '');
    setDebtPhone(debt.phone || '');
    setDebtAmount(String(debt.amount));
    setDebtRemainingAmount(String(debt.remaining_amount ?? debt.amount));
    setDebtDueDate(debt.due_date || '');
    setDebtCreatedDate(debt.created_date || getTodayDateString());
    setDebtPaymentMethod(debt.payment_method || 'Bank Syariah / Transfer');
    setDebtNotes(debt.notes || '');
    setDebtRecordInitialCashTx(false);
    setDebtModalOpen(true);
  };

  const handleDebtFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = Number(String(debtAmount).replace(/[^0-9.-]+/g, ''));
    if (!debtPersonName.trim() || !amountNum || amountNum <= 0) return;

    const remainingNum = debtRemainingAmount
      ? Number(String(debtRemainingAmount).replace(/[^0-9.-]+/g, ''))
      : amountNum;

    const debtId = editingDebt?.id || generateId();
    const isNew = !editingDebt;
    const status: DebtStatus =
      remainingNum === 0 ? 'paid' : remainingNum < amountNum ? 'partial' : 'unpaid';

    const debtObj: FinancialDebt = {
      id: debtId,
      title: debtTitle.trim() || (debtType === 'utang' ? 'Utang' : 'Piutang'),
      person_name: debtPersonName.trim(),
      phone: debtPhone.trim() || undefined,
      type: debtType,
      amount: amountNum,
      remaining_amount: remainingNum,
      due_date: debtDueDate || undefined,
      created_date: debtCreatedDate || getTodayDateString(),
      status,
      notes: debtNotes.trim() || undefined,
      payment_method: debtPaymentMethod,
      created_at: editingDebt?.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (onSaveDebt) {
      onSaveDebt(debtObj);
    } else {
      StorageManager.saveDebt(debtObj);
    }

    // Catat mutasi kas awal jika dicentang
    if (isNew && debtRecordInitialCashTx && amountNum > 0) {
      const isUtang = debtType === 'utang';
      const initialTx: FinancialTransaction = {
        id: generateId(),
        title: isUtang
          ? `Penerimaan Pinjaman Utang: ${debtPersonName.trim()} (${debtObj.title})`
          : `Pemberian Pinjaman Piutang: ${debtPersonName.trim()} (${debtObj.title})`,
        amount: amountNum,
        type: isUtang ? 'income' : 'expense',
        category: isUtang ? 'Lainnya' : 'Tagihan & Utilitas',
        payment_method: debtPaymentMethod,
        date: debtCreatedDate || getTodayDateString(),
        notes: `Akad awal ${debtType} dengan ${debtPersonName.trim()}`,
        created_at: new Date().toISOString(),
      };
      onSaveTransaction(initialTx);
    }

    setDebtModalOpen(false);
  };

  const openPayDebtModal = (debt: FinancialDebt) => {
    setSelectedDebtToPay(debt);
    const rem = debt.remaining_amount ?? debt.amount;
    setPayAmount(rem > 0 ? String(rem) : '');
    setPayDate(getTodayDateString());
    setPayMethod(debt.payment_method || 'Bank Syariah / Transfer');
    setPayAutoCashTx(true);
    setPayDebtModalOpen(true);
  };

  const handlePayDebtSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDebtToPay) return;
    const paidVal = Number(String(payAmount).replace(/[^0-9.-]+/g, ''));
    if (!paidVal || paidVal <= 0) return;

    if (onRecordDebtPayment) {
      onRecordDebtPayment(
        selectedDebtToPay.id,
        paidVal,
        payDate,
        payMethod,
        payAutoCashTx
      );
    } else {
      StorageManager.recordDebtPayment(
        selectedDebtToPay.id,
        paidVal,
        payDate,
        payMethod,
        payAutoCashTx
      );
    }

    setPayDebtModalOpen(false);
    setSelectedDebtToPay(null);
  };

  const handleDeleteDebtConfirm = (debt: FinancialDebt) => {
    if (
      window.confirm(
        `Hapus catatan ${debt.type === 'utang' ? 'utang' : 'piutang'} dengan ${debt.person_name}?`
      )
    ) {
      if (onDeleteDebt) {
        onDeleteDebt(debt.id);
      } else {
        StorageManager.deleteDebt(debt.id);
      }
    }
  };

  const getPaymentIcon = (method: PaymentMethod) => {
    if (method.includes('Tunai')) return Banknote;
    if (method.includes('QRIS')) return QrCode;
    return CreditCard;
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200">
      {/* Raycast Acrylic Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#12141A]/90 border border-white/[0.09] backdrop-blur-2xl p-6 sm:p-7 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.1)]">
        <div className="pointer-events-none absolute -top-24 left-1/4 w-96 h-48 rounded-full bg-[#FF6363]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-10 w-80 h-48 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span className="font-medium text-[#FF6363]">Manajemen Kas & Arus Dana</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{formatHijriDate(new Date())}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Keuangan & Kas Eksekutif
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl leading-relaxed">
              Pencatatan mutasi pemasukan, pengeluaran operasional, pos anggaran keluarga/lembaga, serta kalkulasi otomatis zakat & infaq (2,5%).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openCreateTxModal('income')}
              className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap active:scale-[0.98]"
            >
              <ArrowUpRight className="w-4 h-4 text-emerald-400" />
              <span>Catat Pemasukan</span>
            </button>

            <button
              type="button"
              onClick={() => openCreateTxModal('expense')}
              className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_8px_20px_-4px_rgba(255,99,99,0.45),inset_0_1px_0_0_rgba(255,255,255,0.25)] transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Catat Pengeluaran</span>
            </button>
          </div>
        </div>

        {/* Single-Elevation Executive Metric Strip with Hairline Dividers */}
        <div className="relative z-10 mt-6 pt-6 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-1">
            <div className="text-xs text-zinc-400 flex items-center justify-between">
              <span>Saldo Kas Bersih (Total)</span>
              <Wallet className="w-3.5 h-3.5 text-zinc-500" />
            </div>
            <div
              className={`text-xl sm:text-2xl font-bold font-mono tabular-nums tracking-tight ${
                metrics.netAllTime >= 0 ? 'text-white' : 'text-rose-400'
              }`}
            >
              {formatRupiah(metrics.netAllTime)}
            </div>
            <div className="text-[11px] text-zinc-500 font-mono tabular-nums">
              Periode ini: {metrics.netPeriod >= 0 ? '+' : ''}
              {formatRupiah(metrics.netPeriod)}
            </div>
          </div>

          <div className="space-y-1 sm:border-l sm:border-white/[0.07] sm:pl-5">
            <div className="text-xs text-zinc-400 flex items-center justify-between">
              <span>Pemasukan Periode</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-400 tracking-tight">
              {formatRupiah(metrics.totalIncome)}
            </div>
            <div className="text-[11px] text-zinc-500">
              {periodFilteredTransactions.filter((t) => t.type === 'income').length} transaksi masuk
            </div>
          </div>

          <div className="space-y-1 lg:border-l lg:border-white/[0.07] lg:pl-5">
            <div className="text-xs text-zinc-400 flex items-center justify-between">
              <span>Pengeluaran Periode</span>
              <ArrowDownRight className="w-3.5 h-3.5 text-[#FF6363]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#FF6363] tracking-tight">
              {formatRupiah(metrics.totalExpense)}
            </div>
            <div className="text-[11px] text-zinc-500">
              {periodFilteredTransactions.filter((t) => t.type === 'expense').length} transaksi keluar
            </div>
          </div>

          <div className="space-y-1 sm:border-l sm:border-white/[0.07] sm:pl-5">
            <div className="text-xs text-zinc-400 flex items-center justify-between">
              <span>Zakat & Infaq (Target 2,5%)</span>
              <HeartHandshake className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-amber-300 tracking-tight">
              {formatRupiah(metrics.totalZakatInfaq)}
            </div>
            <div className="text-[11px] text-zinc-500 font-mono tabular-nums">
              Rekomendasi 2,5%: {formatRupiah(metrics.recommendedZakat)}
            </div>
          </div>
        </div>
      </div>

      {/* POSISI SALDO PER METODE KAS & PEMBAYARAN (WALLET BREAKDOWN) */}
      <div className="rounded-2xl bg-[#12141A]/90 border border-white/[0.08] p-5 sm:p-6 space-y-4 shadow-[0_20px_40px_-15px_rgba(0,0,0,0.5)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#FF6363]" />
              <span>Rincian Saldo per Metode Kas & Pembayaran</span>
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Menampilkan posisi uang Anda saat ini di setiap dompet/rekening. Klik salah satu metode kas untuk menyaring daftar mutasi.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {paymentMethodFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setPaymentMethodFilter('all')}
                className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-xs text-zinc-200 transition-colors"
              >
                Reset Filter ({paymentMethodFilter})
              </button>
            )}
            <button
              type="button"
              onClick={() => handleOpenTransferModal()}
              className="px-3.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition-colors whitespace-nowrap"
              title="Pindahkan saldo antar metode pembayaran (Tarik Tunai / Top-Up)"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#FF6363]" />
              <span>Pindah / Transfer Antar Kas</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {paymentMethodBreakdown.map((item) => {
            const MethodIcon = getPaymentIcon(item.method);
            const isSelected = paymentMethodFilter === item.method;

            return (
              <div
                key={item.method}
                onClick={() => {
                  setPaymentMethodFilter(isSelected ? 'all' : item.method);
                  setActiveViewTab('mutasi');
                }}
                className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-3.5 ${
                  isSelected
                    ? 'bg-[#161822] border-[#FF6363] shadow-[0_0_24px_rgba(255,99,99,0.16)]'
                    : 'bg-[#161822]/60 border-white/[0.08] hover:border-white/[0.16] hover:bg-[#161822]/90'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                        isSelected
                          ? 'bg-[#FF6363]/20 border-[#FF6363]/40 text-[#FF6363]'
                          : 'bg-white/[0.04] border-white/[0.08] text-zinc-300'
                      }`}
                    >
                      <MethodIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{item.method}</div>
                      <div className="text-[11px] text-zinc-500">
                        {item.count} transaksi tercatat
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => handleOpenAdjustModal(item.method, item.balance)}
                      className="px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.1] text-[10px] font-semibold text-zinc-200 transition-colors"
                      title={`Atur / Sesuaikan Saldo Aktual di ${item.method}`}
                    >
                      Atur Saldo
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openCreateTxModal('income', undefined, undefined, undefined, item.method)
                      }
                      className="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-[10px] font-semibold text-emerald-300 transition-colors"
                      title={`Catat Pemasukan ke ${item.method}`}
                    >
                      + Masuk
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openCreateTxModal('expense', undefined, undefined, undefined, item.method)
                      }
                      className="px-2 py-1 rounded-lg bg-[#FF6363]/10 hover:bg-[#FF6363]/20 border border-[#FF6363]/25 text-[10px] font-semibold text-[#FF6363] transition-colors"
                      title={`Catat Pengeluaran dari ${item.method}`}
                    >
                      - Keluar
                    </button>
                  </div>
                </div>

                {/* Current Balance in this Payment Method */}
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] text-zinc-400">Saldo Tersedia</span>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                      {item.sharePct}% dari total kas
                    </span>
                  </div>
                  <div
                    className={`text-lg sm:text-xl font-bold font-mono tabular-nums tracking-tight ${
                      item.balance >= 0 ? 'text-white' : 'text-rose-400'
                    }`}
                  >
                    {formatRupiah(item.balance)}
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                      style={{ width: `${item.sharePct}%` }}
                    />
                  </div>
                </div>

                {/* Inflow / Outflow Breakdown */}
                <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-400">
                  <span className="text-emerald-400/90">
                    Masuk: +{formatRupiah(item.allIncome)}
                  </span>
                  <span>·</span>
                  <span className="text-rose-400/90">
                    Keluar: -{formatRupiah(item.allExpense)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Raycast Top Control Bar: View Switcher & Period Selector */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Segmented View Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#12141A]/90 border border-white/[0.08] overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => handleTabChange('mutasi')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 whitespace-nowrap shrink-0 ${
              activeViewTab === 'mutasi'
                ? 'raycast-nav-active text-white'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-[#FF6363]" />
            <span>Buku Kas & Mutasi ({periodFilteredTransactions.length})</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('anggaran')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 whitespace-nowrap shrink-0 ${
              activeViewTab === 'anggaran'
                ? 'raycast-nav-active text-white'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
            }`}
          >
            <PiggyBank className="w-3.5 h-3.5 text-emerald-400" />
            <span>Pos Anggaran & Dana ({pockets.length})</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('utang')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 whitespace-nowrap shrink-0 ${
              activeViewTab === 'utang'
                ? 'raycast-nav-active text-white'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
            }`}
          >
            <Receipt className="w-3.5 h-3.5 text-amber-400" />
            <span>Daftar Utang & Piutang {debtStats.unpaidCount > 0 ? `(${debtStats.unpaidCount})` : ''}</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('zakat')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 whitespace-nowrap shrink-0 ${
              activeViewTab === 'zakat'
                ? 'raycast-nav-active text-white'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
            }`}
          >
            <HeartHandshake className="w-3.5 h-3.5 text-amber-400" />
            <span>Kalkulator Zakat & Proporsi</span>
          </button>
        </div>

        {/* Period Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#12141A]/90 border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setPeriodFilter('today')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                periodFilter === 'today'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => setPeriodFilter('this_month')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                periodFilter === 'this_month'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Per Bulan
            </button>
            <button
              type="button"
              onClick={() => setPeriodFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                periodFilter === 'all'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Semua Waktu
            </button>
          </div>

          {periodFilter === 'this_month' && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-[#12141A]/90 border border-white/[0.08] text-xs font-mono text-zinc-200 focus:outline-none focus:border-[#FF6363]"
            />
          )}

          {visibleTransactions.length > 0 && (
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs text-zinc-300 flex items-center gap-1.5 transition-colors whitespace-nowrap"
              title="Unduh Laporan CSV"
            >
              <Download className="w-3.5 h-3.5 text-zinc-400" />
              <span>Export CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: BUKU KAS & MUTASI TRANSAKSI */}
      {activeViewTab === 'mutasi' && (
        <div className="rounded-2xl bg-[#12141A]/90 border border-white/[0.08] overflow-hidden shadow-[0_20px_40px_-15px_rgba(0,0,0,0.6)] tab-transition">
          {/* Raycast Filter & Search Bar */}
          <div className="p-4 border-b border-white/[0.08] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-[#161822]/60">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari keterangan mutasi, kategori, atau metode pembayaran..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#0E1015] border border-white/[0.08] text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[#FF6363]"
              />
            </div>

            {/* Type & Category Filter */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0E1015] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setTypeFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    typeFilter === 'all'
                      ? 'bg-white/[0.1] text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Semua
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('income')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    typeFilter === 'income'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Pemasukan
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('expense')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    typeFilter === 'expense'
                      ? 'bg-[#FF6363]/20 text-[#FF6363]'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Pengeluaran
                </button>
              </div>

              <select
                value={paymentMethodFilter}
                onChange={(e) => setPaymentMethodFilter(e.target.value as 'all' | PaymentMethod)}
                className="px-3 py-2 rounded-xl bg-[#0E1015] border border-white/[0.08] text-xs text-zinc-300 focus:outline-none focus:border-[#FF6363]"
              >
                <option value="all">Semua Metode Kas</option>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#0E1015] border border-white/[0.08] text-xs text-zinc-300 focus:outline-none focus:border-[#FF6363]"
              >
                <option value="all">Semua Kategori</option>
                {allUsedCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Transaction Ledger Rows */}
          {visibleTransactions.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto text-zinc-400">
                <Wallet className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-zinc-200">
                  Belum Ada Catatan Transaksi Keuangan
                </h3>
                <p className="text-xs text-zinc-500 max-w-md mx-auto">
                  Catat pemasukan kafalah/bisyarah atau pengeluaran harian untuk memantau arus kas dan porsi zakat/infaq secara akurat.
                </p>
              </div>
              <div className="pt-2 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => openCreateTxModal('income')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold transition-all"
                >
                  + Catat Pemasukan Pertama
                </button>
                <button
                  type="button"
                  onClick={() => openCreateTxModal('expense')}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-[#FF6363] to-[#FF5252] text-white text-xs font-semibold transition-all"
                >
                  + Catat Pengeluaran
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {visibleTransactions.map((tx) => {
                const MethodIcon = getPaymentIcon(tx.payment_method);
                const txDateObj = new Date(`${tx.date}T00:00:00`);
                const hijriStr = !isNaN(txDateObj.getTime()) ? formatHijriDate(txDateObj) : '';

                return (
                  <div
                    key={tx.id}
                    className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                          tx.type === 'income'
                            ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                            : 'bg-[#FF6363]/10 border-[#FF6363]/25 text-[#FF6363]'
                        }`}
                      >
                        {tx.type === 'income' ? (
                          <ArrowUpRight className="w-4 h-4" />
                        ) : (
                          <ArrowDownRight className="w-4 h-4" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-medium text-zinc-100 truncate">
                          {tx.title}
                        </div>
                        {/* Zero-pill clean metadata with typographic separators */}
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500 mt-0.5">
                          <span className="text-zinc-400 font-medium">{tx.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <MethodIcon className="w-3 h-3 text-zinc-500" />
                            {tx.payment_method}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{formatIndonesianDate(tx.date)}</span>
                          {hijriStr && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-400/80 font-mono">{hijriStr}</span>
                            </>
                          )}
                          {tx.notes && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-zinc-400 italic truncate max-w-xs">
                                "{tx.notes}"
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Tabular Amount & Action Controls */}
                    <div className="flex items-center gap-3 shrink-0">
                      <div
                        className={`text-xs sm:text-sm font-bold font-mono tabular-nums text-right ${
                          tx.type === 'income' ? 'text-emerald-400' : 'text-zinc-100'
                        }`}
                      >
                        {tx.type === 'income' ? '+ ' : '- '}
                        {formatRupiah(tx.amount)}
                      </div>

                      <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => openEditTxModal(tx)}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                          title="Edit Transaksi"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx.id)}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          title="Hapus Transaksi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: POS ANGGARAN & TABUNGAN DANA */}
      {activeViewTab === 'anggaran' && (
        <div className="space-y-4 tab-transition">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#12141A]/90 border border-white/[0.08] p-5">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Pos Anggaran Bulanan & Target Dana
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Batas anggaran otomatis dihitung dari transaksi pengeluaran pada kategori yang sama di periode aktif, atau kelola saldo tabungan khusus (Kurban, Haji, Kitab, Darurat).
              </p>
            </div>
            <button
              type="button"
              onClick={openCreatePocketModal}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-[#FF6363] to-[#FF5252] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Pos Dana</span>
            </button>
          </div>

          {pockets.length === 0 ? (
            <div className="rounded-2xl bg-[#12141A]/90 border border-white/[0.08] p-12 text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto text-emerald-400">
                <PiggyBank className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-zinc-200">
                  Belum Ada Pos Anggaran atau Target Tabungan
                </h3>
                <p className="text-xs text-zinc-500 max-w-md mx-auto">
                  Buat batas anggaran per kategori (mis. Kebutuhan Dapur, Pembelian Kitab) atau target dana tabungan agar pengeluaran lebih terkendali.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreatePocketModal}
                className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-semibold text-white transition-colors"
              >
                + Buat Pos Anggaran Pertama
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pockets.map((pocket) => {
                // If budget_limit, calculate spent amount from current period transactions matching category
                const autoSpent =
                  pocket.type === 'budget_limit' && pocket.category
                    ? periodFilteredTransactions
                        .filter((t) => t.type === 'expense' && t.category === pocket.category)
                        .reduce((acc, item) => acc + (Number(item.amount) || 0), 0)
                    : pocket.current_amount;

                const usedVal = pocket.type === 'budget_limit' ? autoSpent : pocket.current_amount;
                const pct = Math.min(100, Math.round((usedVal / (pocket.target_amount || 1)) * 100));
                const isOverBudget = pocket.type === 'budget_limit' && usedVal > pocket.target_amount;

                return (
                  <div
                    key={pocket.id}
                    className="rounded-2xl bg-[#12141A]/90 border border-white/[0.08] p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                          <span>
                            {pocket.type === 'budget_limit' ? 'Batas Anggaran' : 'Target Tabungan'}
                          </span>
                          {pocket.category && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-zinc-300">{pocket.category}</span>
                            </>
                          )}
                        </div>
                        <h4 className="text-sm font-bold text-white truncate">{pocket.name}</h4>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditPocketModal(pocket)}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                          title="Edit Pos Dana"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePocket(pocket.id)}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10"
                          title="Hapus Pos Dana"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between text-xs font-mono tabular-nums">
                        <span className={isOverBudget ? 'text-rose-400 font-bold' : 'text-zinc-200 font-semibold'}>
                          {formatRupiah(usedVal)}
                        </span>
                        <span className="text-zinc-500">
                          dari {formatRupiah(pocket.target_amount)} ({pct}%)
                        </span>
                      </div>

                      <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: isOverBudget ? '#f43f5e' : pocket.color || '#10b981',
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-zinc-500 font-mono tabular-nums">
                        <span>
                          {pocket.type === 'budget_limit'
                            ? isOverBudget
                              ? `Melebihi batas ${formatRupiah(usedVal - pocket.target_amount)}`
                              : `Sisa ruang anggaran: ${formatRupiah(pocket.target_amount - usedVal)}`
                            : `Kekurangan target: ${formatRupiah(Math.max(0, pocket.target_amount - usedVal))}`}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: KALKULATOR ZAKAT & PROPORSI KATEGORI */}
      {activeViewTab === 'zakat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 tab-transition">
          {/* Zakat & Infaq Calculator Panel */}
          <div className="lg:col-span-5 rounded-2xl bg-[#12141A]/90 border border-white/[0.08] p-6 space-y-5">
            <div className="space-y-1">
              <div className="text-xs text-amber-400 font-medium">
                Tunaikan Hak Harta (2,5%)
              </div>
              <h3 className="text-base font-bold text-white">
                Kalkulator Zakat Profesi & Infaq
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Dihitung otomatis sebesar 2,5% dari total pemasukan pada periode yang dipilih ({formatRupiah(metrics.totalIncome)}).
              </p>
            </div>

            <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.08] text-xs">
              <div className="py-3 flex items-center justify-between">
                <span className="text-zinc-400">Total Pemasukan Periode</span>
                <span className="font-mono tabular-nums text-zinc-200 font-semibold">
                  {formatRupiah(metrics.totalIncome)}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span className="text-zinc-400">Kewajiban / Rekomendasi Zakat (2,5%)</span>
                <span className="font-mono tabular-nums text-amber-300 font-bold">
                  {formatRupiah(metrics.recommendedZakat)}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span className="text-zinc-400">Zakat & Infaq Tersalurkan</span>
                <span className="font-mono tabular-nums text-emerald-400 font-semibold">
                  {formatRupiah(metrics.totalZakatInfaq)}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span className="text-zinc-300 font-medium">Sisa Rekomendasi Penyaluran</span>
                <span className="font-mono tabular-nums text-white font-bold">
                  {formatRupiah(metrics.remainingZakat)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                openCreateTxModal(
                  'expense',
                  'Zakat, Infaq & Sedekah',
                  metrics.remainingZakat > 0 ? metrics.remainingZakat : metrics.recommendedZakat,
                  'Penyaluran Zakat & Infaq (2,5%)'
                )
              }
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-b from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-[0_8px_20px_-4px_rgba(255,99,99,0.4)] transition-all"
            >
              <HeartHandshake className="w-4 h-4" />
              <span>Catat Penyaluran Zakat / Infaq Sekarang</span>
            </button>
          </div>

          {/* Category Distribution Panel */}
          <div className="lg:col-span-7 rounded-2xl bg-[#12141A]/90 border border-white/[0.08] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">
                  Proporsi Arus Kas per Kategori
                </h3>
                <p className="text-xs text-zinc-400">
                  Distribusi pemasukan dan pengeluaran terbesar pada periode terpilih.
                </p>
              </div>
              <TrendingUp className="w-4 h-4 text-zinc-500" />
            </div>

            {categoryBreakdown.length === 0 ? (
              <div className="py-12 text-center text-xs text-zinc-500">
                Belum ada data transaksi pada periode ini untuk dianalisis.
              </div>
            ) : (
              <div className="space-y-3 pt-2">
                {categoryBreakdown.map((item) => {
                  const baseTotal =
                    item.type === 'income' ? metrics.totalIncome || 1 : metrics.totalExpense || 1;
                  const pct = Math.min(100, Math.round((item.amount / baseTotal) * 100));

                  return (
                    <div key={`${item.type}_${item.category}`} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-medium text-zinc-200 truncate">
                            {item.category}
                          </span>
                          <span className="text-zinc-500">·</span>
                          <span className="text-[11px] text-zinc-500">
                            {item.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} ({item.count}x)
                          </span>
                        </div>
                        <div className="font-mono tabular-nums text-zinc-200 font-semibold shrink-0">
                          {formatRupiah(item.amount)}{' '}
                          <span className="text-zinc-500 font-normal">({pct}%)</span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            item.type === 'income' ? 'bg-emerald-400' : 'bg-[#FF6363]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: DAFTAR UTANG & PIUTANG (RAYCAST ACRYLIC VIEW) */}
      {activeViewTab === 'utang' && (
        <div className="space-y-6 tab-transition">
          {/* Top navigation back button */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => handleTabChange('mutasi')}
              className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 hover:text-white text-xs font-medium transition-colors flex items-center gap-1.5 border border-white/[0.08]"
            >
              <span>&larr; Kembali ke Buku Kas & Mutasi</span>
            </button>
            <span className="text-xs text-amber-300/80 font-medium flex items-center gap-1.5">
              <Receipt className="w-3.5 h-3.5 text-amber-400" />
              <span>Daftar Utang & Piutang</span>
            </span>
          </div>

          {/* Executive Metric Cards for Debts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Total Utang (Wajib Bayar) */}
            <div className="p-5 rounded-2xl bg-[#12141A]/90 border border-white/[0.08] backdrop-blur-2xl shadow-sm space-y-2 relative overflow-hidden">
              <div className="pointer-events-none absolute -right-6 -bottom-6 w-24 h-24 rounded-full bg-rose-500/10 blur-xl" />
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span className="font-medium text-rose-300">Total Utang Saya</span>
                <span className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20">
                  <ArrowDownRight className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono text-rose-300 tabular-nums tracking-tight">
                {formatRupiah(debtStats.totalUtang)}
              </div>
              <div className="text-[11px] text-zinc-500">
                Kewajiban bayar yang belum lunas
              </div>
            </div>

            {/* Card 2: Total Piutang (Hak Tagih) */}
            <div className="p-5 rounded-2xl bg-[#12141A]/90 border border-white/[0.08] backdrop-blur-2xl shadow-sm space-y-2 relative overflow-hidden">
              <div className="pointer-events-none absolute -right-6 -bottom-6 w-24 h-24 rounded-full bg-emerald-500/10 blur-xl" />
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span className="font-medium text-emerald-300">Total Piutang Saya</span>
                <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono text-emerald-300 tabular-nums tracking-tight">
                {formatRupiah(debtStats.totalPiutang)}
              </div>
              <div className="text-[11px] text-zinc-500">
                Uang yang ada di pihak lain (hak tagih)
              </div>
            </div>

            {/* Card 3: Saldo Bersih Utang Piutang */}
            <div className="p-5 rounded-2xl bg-[#12141A]/90 border border-white/[0.08] backdrop-blur-2xl shadow-sm space-y-2 relative overflow-hidden">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Posisi Bersih</span>
                <Coins className="w-3.5 h-3.5 text-zinc-500" />
              </div>
              <div
                className={`text-xl sm:text-2xl font-bold font-mono tabular-nums tracking-tight ${
                  debtStats.netDebtBalance >= 0 ? 'text-white' : 'text-rose-400'
                }`}
              >
                {debtStats.netDebtBalance >= 0 ? '+' : ''}
                {formatRupiah(debtStats.netDebtBalance)}
              </div>
              <div className="text-[11px] text-zinc-500">
                {debtStats.netDebtBalance >= 0 ? 'Surplus piutang atas utang' : 'Defisit kewajiban utang'}
              </div>
            </div>

            {/* Card 4: Status Jatuh Tempo */}
            <div className="p-5 rounded-2xl bg-[#12141A]/90 border border-white/[0.08] backdrop-blur-2xl shadow-sm space-y-2 relative overflow-hidden">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Lewat Jatuh Tempo</span>
                <AlertTriangle
                  className={`w-3.5 h-3.5 ${
                    debtStats.overdueCount > 0 ? 'text-rose-400 animate-pulse' : 'text-zinc-500'
                  }`}
                />
              </div>
              <div
                className={`text-xl sm:text-2xl font-bold font-mono tabular-nums tracking-tight ${
                  debtStats.overdueCount > 0 ? 'text-rose-300' : 'text-zinc-200'
                }`}
              >
                {debtStats.overdueCount} catatan
              </div>
              <div className="text-[11px] text-zinc-500">
                {debtStats.overdueCount > 0
                  ? 'Perlu segera diselesaikan / ditagih'
                  : 'Semua aman sesuai jadwal tempo'}
              </div>
            </div>
          </div>

          {/* Table / List Container */}
          <div className="rounded-2xl bg-[#12141A]/90 border border-white/[0.08] overflow-hidden shadow-[0_20px_40px_-15px_rgba(0,0,0,0.6)]">
            {/* Filter & Action Toolbar */}
            <div className="p-4 border-b border-white/[0.08] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-[#161822]/60">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={debtTabSearch}
                  onChange={(e) => setDebtTabSearch(e.target.value)}
                  placeholder="Cari nama pihak, keperluan pinjaman, akad, atau catatan..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#0E1015] border border-white/[0.08] text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0E1015] border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setDebtTabFilter('all')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      debtTabFilter === 'all'
                        ? 'bg-white/[0.1] text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Semua ({currentDebts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDebtTabFilter('utang')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      debtTabFilter === 'utang'
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Utang Saya
                  </button>
                  <button
                    type="button"
                    onClick={() => setDebtTabFilter('piutang')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      debtTabFilter === 'piutang'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Piutang Saya
                  </button>
                  <button
                    type="button"
                    onClick={() => setDebtTabFilter('unpaid')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      debtTabFilter === 'unpaid'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Belum Lunas ({debtStats.unpaidCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDebtTabFilter('paid')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      debtTabFilter === 'paid'
                        ? 'bg-white/[0.1] text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Lunas
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => openCreateDebtModal('utang')}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-amber-500 to-amber-600 hover:brightness-110 text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_8px_20px_-4px_rgba(245,158,11,0.4)] transition-all whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>+ Catat Utang / Piutang</span>
                </button>
              </div>
            </div>

            {/* List Body */}
            {tabFilteredDebts.length === 0 ? (
              <div className="py-16 text-center space-y-3">
                <Receipt className="w-12 h-12 text-zinc-600 mx-auto" />
                <div className="text-sm font-semibold text-zinc-300">
                  {debtTabSearch
                    ? 'Tidak ada utang/piutang yang sesuai dengan kata kunci pencarian.'
                    : 'Belum ada catatan daftar utang atau piutang.'}
                </div>
                <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                  Catat utang atau pinjaman dana untuk memantau jatuh tempo pelunasan serta menjaga amanah keuangan.
                </p>
                <button
                  type="button"
                  onClick={() => openCreateDebtModal('utang')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/30 text-xs font-semibold transition-all mt-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Catat Utang / Piutang Baru</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {tabFilteredDebts.map((item) => {
                  const dueBadge = getDebtDueBadge(item);
                  const isUtang = item.type === 'utang';
                  const remaining = item.remaining_amount ?? item.amount;
                  const isFullyPaid = item.status === 'paid' || remaining <= 0;
                  const pctPaid =
                    item.amount > 0
                      ? Math.min(100, Math.round(((item.amount - remaining) / item.amount) * 100))
                      : 100;

                  return (
                    <div
                      key={item.id}
                      className="p-4 sm:p-5 hover:bg-white/[0.02] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      {/* Left: Info */}
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider border ${
                              isUtang
                                ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            }`}
                          >
                            {isUtang ? 'Utang Saya (Wajib Bayar)' : 'Piutang (Hak Tagih)'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-medium border ${dueBadge.classes}`}
                          >
                            {dueBadge.label}
                          </span>
                          {item.payment_method && (
                            <span className="text-[11px] text-zinc-500">
                              via {item.payment_method}
                            </span>
                          )}
                        </div>

                        <div className="flex items-baseline gap-2">
                          <h4 className="text-sm sm:text-base font-bold text-white tracking-tight">
                            {item.person_name}
                          </h4>
                          {item.title && (
                            <span className="text-xs text-zinc-400">
                              &bull; {item.title}
                            </span>
                          )}
                        </div>

                        {item.notes && (
                          <p className="text-xs text-zinc-400 line-clamp-2 max-w-xl">
                            {item.notes}
                          </p>
                        )}

                        <div className="flex items-center gap-4 text-[11px] text-zinc-500 pt-0.5 flex-wrap">
                          <span>Akad: {formatIndonesianDate(item.created_date)}</span>
                          {item.due_date && (
                            <span>
                              Jatuh Tempo:{' '}
                              <strong className={dueBadge.isOverdue ? 'text-rose-400' : 'text-zinc-300'}>
                                {formatIndonesianDate(item.due_date)}
                              </strong>
                            </span>
                          )}
                          {item.phone && (
                            <a
                              href={`https://wa.me/${item.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                                isUtang
                                  ? `Assalamu'alaikum ${item.person_name}, terkait amanah utang (${item.title || 'keuangan'}).`
                                  : `Assalamu'alaikum ${item.person_name}, mengonfirmasi catatan piutang (${item.title || 'keuangan'}).`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1 hover:underline"
                            >
                              <Phone className="w-3 h-3" />
                              <span>WA: {item.phone}</span>
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Right: Amounts & Actions */}
                      <div className="flex items-center justify-between md:justify-end gap-5 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-white/[0.06]">
                        <div className="text-left md:text-right space-y-1">
                          <div className="text-[11px] text-zinc-400">
                            {isFullyPaid ? 'Status' : 'Sisa Belum Lunas'}
                          </div>
                          <div
                            className={`text-lg sm:text-xl font-bold font-mono tabular-nums tracking-tight ${
                              isFullyPaid
                                ? 'text-zinc-500 line-through'
                                : isUtang
                                ? 'text-rose-300'
                                : 'text-emerald-300'
                            }`}
                          >
                            {formatRupiah(remaining)}
                          </div>
                          <div className="text-[11px] text-zinc-500 font-mono">
                            Total Asal: {formatRupiah(item.amount)}{' '}
                            {pctPaid > 0 && pctPaid < 100 && (
                              <span className="text-emerald-400">({pctPaid}% terbayar)</span>
                            )}
                          </div>

                          {/* Progress bar */}
                          {item.amount > remaining && remaining > 0 && (
                            <div className="w-36 h-1.5 rounded-full bg-white/[0.08] overflow-hidden ml-auto">
                              <div
                                className="h-full bg-emerald-400 rounded-full"
                                style={{ width: `${pctPaid}%` }}
                              />
                            </div>
                          )}
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center gap-2">
                          {!isFullyPaid && (
                            <button
                              type="button"
                              onClick={() => openPayDebtModal(item)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold transition-all whitespace-nowrap"
                            >
                              {isUtang ? 'Bayar / Cicil' : 'Terima Pembayaran'}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openEditDebtModal(item)}
                            className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.08] border border-transparent hover:border-white/[0.1] transition-all"
                            title="Edit Catatan"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteDebtConfirm(item)}
                            className="p-2 rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all"
                            title="Hapus Catatan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 1: TAMBAH / EDIT TRANSAKSI (RAYCAST STYLE) */}
      {txModalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-150">
            <div className="w-full max-w-lg rounded-2xl bg-[#12141A]/95 border border-white/[0.12] shadow-[0_32px_64px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.12)] overflow-hidden">
              <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between bg-[#161822]/70">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#FF6363]/15 border border-[#FF6363]/30 flex items-center justify-center text-[#FF6363]">
                    <Wallet className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-white">
                    {editingTx ? 'Edit Transaksi Keuangan' : 'Catat Transaksi Keuangan Baru'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setTxModalOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveTxSubmit} className="p-5 space-y-4 text-xs">
                {/* Segmented Type Selector */}
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0E1015] border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => handleTxTypeChange('income')}
                    className={`py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                      txType === 'income'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    <span>Pemasukan (+)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTxTypeChange('expense')}
                    className={`py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                      txType === 'expense'
                        ? 'bg-[#FF6363]/20 text-[#FF6363] border border-[#FF6363]/30'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <ArrowDownRight className="w-4 h-4" />
                    <span>Pengeluaran (-)</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-zinc-300 font-medium">
                    Keterangan / Judul Transaksi *
                  </label>
                  <input
                    type="text"
                    required
                    value={txTitle}
                    onChange={(e) => setTxTitle(e.target.value)}
                    placeholder={
                      txType === 'income'
                        ? 'Contoh: Kafalah Bulanan Markaz / Bisyarah Kajian'
                        : 'Contoh: Belanja Kebutuhan Dapur / Pembelian Kitab Syarah'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[#FF6363]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">
                      Nominal (Rp) *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      step="any"
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      placeholder="Contoh: 250000"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 font-mono tabular-nums placeholder-zinc-500 focus:outline-none focus:border-[#FF6363]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">
                      Tanggal Transaksi *
                    </label>
                    <input
                      type="date"
                      required
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 font-mono focus:outline-none focus:border-[#FF6363]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">Kategori</label>
                    <select
                      value={txCategory}
                      onChange={(e) => setTxCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 focus:outline-none focus:border-[#FF6363]"
                    >
                      {(txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">Metode Kas / Pembayaran</label>
                    <select
                      value={txPaymentMethod}
                      onChange={(e) => setTxPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 focus:outline-none focus:border-[#FF6363]"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-zinc-300 font-medium">
                    Catatan Tambahan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={txNotes}
                    onChange={(e) => setTxNotes(e.target.value)}
                    placeholder="Nomor referensi, penerima, atau keterangan detail..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[#FF6363]"
                  />
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setTxModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 font-medium transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-gradient-to-b from-[#FF6363] to-[#FF5252] hover:brightness-110 text-white font-semibold shadow-[0_8px_20px_-4px_rgba(255,99,99,0.45)] transition-all"
                  >
                    {editingTx ? 'Simpan Perubahan' : 'Simpan Transaksi'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* MODAL 2: TAMBAH / EDIT POS ANGGARAN & DANA */}
      {pocketModalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-150">
            <div className="w-full max-w-md rounded-2xl bg-[#12141A]/95 border border-white/[0.12] shadow-[0_32px_64px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.12)] overflow-hidden">
              <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between bg-[#161822]/70">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                    <PiggyBank className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-white">
                    {editingPocket ? 'Edit Pos Anggaran / Dana' : 'Buat Pos Anggaran / Dana'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPocketModalOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSavePocketSubmit} className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0E1015] border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setPocketType('budget_limit')}
                    className={`py-2 rounded-lg font-semibold transition-all ${
                      pocketType === 'budget_limit'
                        ? 'bg-white/[0.1] text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Batas Anggaran
                  </button>
                  <button
                    type="button"
                    onClick={() => setPocketType('saving_goal')}
                    className={`py-2 rounded-lg font-semibold transition-all ${
                      pocketType === 'saving_goal'
                        ? 'bg-white/[0.1] text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Target Tabungan
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-zinc-300 font-medium">Nama Pos Dana *</label>
                  <input
                    type="text"
                    required
                    value={pocketName}
                    onChange={(e) => setPocketName(e.target.value)}
                    placeholder={
                      pocketType === 'budget_limit'
                        ? 'Contoh: Anggaran Dapur & Keluarga'
                        : 'Contoh: Dana Tabungan Kurban / Pembelian Kitab'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[#FF6363]"
                  />
                </div>

                {pocketType === 'budget_limit' && (
                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">
                      Hubungkan dengan Kategori Pengeluaran
                    </label>
                    <select
                      value={pocketCategory}
                      onChange={(e) => setPocketCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 focus:outline-none focus:border-[#FF6363]"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-zinc-300 font-medium">
                    {pocketType === 'budget_limit'
                      ? 'Batas Maksimal Anggaran (Rp) *'
                      : 'Target Dana Tabungan (Rp) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={pocketTarget}
                    onChange={(e) => setPocketTarget(e.target.value)}
                    placeholder="Contoh: 3000000"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 font-mono tabular-nums focus:outline-none focus:border-[#FF6363]"
                  />
                </div>

                {pocketType === 'saving_goal' && (
                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">
                      Dana Terkumpul Saat Ini (Rp)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={pocketCurrent}
                      onChange={(e) => setPocketCurrent(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 font-mono tabular-nums focus:outline-none focus:border-[#FF6363]"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-zinc-300 font-medium">Warna Indikator</label>
                  <div className="flex items-center gap-2">
                    {POCKET_COLORS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setPocketColor(col)}
                        className={`w-6 h-6 rounded-full border-2 transition-transform ${
                          pocketColor === col ? 'border-white scale-110' : 'border-transparent opacity-70'
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPocketModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 font-medium transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-gradient-to-b from-[#FF6363] to-[#FF5252] text-white font-semibold transition-all"
                  >
                    Simpan Pos Dana
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* MODAL 3: PINDAH / TRANSFER SALDO ANTAR METODE KAS */}
      {transferModalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-150">
            <div className="w-full max-w-md rounded-2xl bg-[#12141A]/95 border border-white/[0.12] shadow-[0_32px_64px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.12)] overflow-hidden">
              <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between bg-[#161822]/70">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#FF6363]/15 border border-[#FF6363]/30 flex items-center justify-center text-[#FF6363]">
                    <ArrowLeftRight className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-white">
                    Pindah / Transfer Saldo Antar Kas
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setTransferModalOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleTransferSubmit} className="p-5 space-y-4 text-xs">
                <p className="text-zinc-400 leading-relaxed">
                  Gunakan fitur ini saat Anda menarik uang tunai dari Bank Syariah ke Kas Tunai, atau mengisi saldo E-Wallet / QRIS agar posisi saldo tiap metode pembayaran tetap akurat.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">Dari Metode Kas (Asal)</label>
                    <select
                      value={transferFrom}
                      onChange={(e) => {
                        const nextFrom = e.target.value as PaymentMethod;
                        setTransferFrom(nextFrom);
                        if (nextFrom === transferTo) {
                          const fallback = PAYMENT_METHODS.find((m) => m !== nextFrom);
                          if (fallback) setTransferTo(fallback);
                        }
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 focus:outline-none focus:border-[#FF6363]"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">Ke Metode Kas (Tujuan)</label>
                    <select
                      value={transferTo}
                      onChange={(e) => setTransferTo(e.target.value as PaymentMethod)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 focus:outline-none focus:border-[#FF6363]"
                    >
                      {PAYMENT_METHODS.filter((m) => m !== transferFrom).map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">Nominal Pindah Kas (Rp) *</label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={transferAmount}
                      onChange={(e) => setTransferAmount(e.target.value)}
                      placeholder="Contoh: 500000"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 font-mono tabular-nums focus:outline-none focus:border-[#FF6363]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">Tanggal *</label>
                    <input
                      type="date"
                      required
                      value={transferDate}
                      onChange={(e) => setTransferDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 font-mono focus:outline-none focus:border-[#FF6363]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-zinc-300 font-medium">Catatan (Opsional)</label>
                  <input
                    type="text"
                    value={transferNotes}
                    onChange={(e) => setTransferNotes(e.target.value)}
                    placeholder="Contoh: Tarik tunai ATM BSI / Top-up QRIS"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[#FF6363]"
                  />
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setTransferModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 font-medium transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-gradient-to-b from-[#FF6363] to-[#FF5252] text-white font-semibold transition-all"
                  >
                    Pindahkan Saldo
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* MODAL 4: ATUR / SESUAIKAN SALDO AKTUAL METODE PEMBAYARAN */}
      {adjustModalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-150">
            <div className="w-full max-w-md rounded-2xl bg-[#12141A]/95 border border-white/[0.12] shadow-[0_32px_64px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.12)] overflow-hidden">
              <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between bg-[#161822]/70">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                    <Wallet className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-white">
                    Atur Posisi Saldo Kas: {adjustMethod}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setAdjustModalOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAdjustSubmit} className="p-5 space-y-4 text-xs">
                <p className="text-zinc-400 leading-relaxed">
                  Masukkan jumlah uang aktual yang Anda miliki saat ini di{' '}
                  <strong className="text-white">{adjustMethod}</strong>. Sistem akan otomatis mencatat selisihnya sebagai saldo awal atau penyesuaian kas.
                </p>

                <div className="space-y-1.5">
                  <label className="block text-zinc-300 font-medium">Metode Kas / Dompet</label>
                  <select
                    value={adjustMethod}
                    onChange={(e) => {
                      const nextMethod = e.target.value as PaymentMethod;
                      setAdjustMethod(nextMethod);
                      const found = paymentMethodBreakdown.find((i) => i.method === nextMethod);
                      setAdjustTargetBalance(found && found.balance > 0 ? String(found.balance) : '');
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 focus:outline-none focus:border-[#FF6363]"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-zinc-300 font-medium">
                    Jumlah Uang Aktual Saat Ini (Rp) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={adjustTargetBalance}
                    onChange={(e) => setAdjustTargetBalance(e.target.value)}
                    placeholder="Contoh: 2500000"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 font-mono tabular-nums focus:outline-none focus:border-[#FF6363]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-zinc-300 font-medium">Keterangan (Opsional)</label>
                  <input
                    type="text"
                    value={adjustNotes}
                    onChange={(e) => setAdjustNotes(e.target.value)}
                    placeholder="Contoh: Saldo awal rekening BSI / Uang tunai di dompet"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[#FF6363]"
                  />
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAdjustModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 font-medium transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-gradient-to-b from-[#FF6363] to-[#FF5252] text-white font-semibold transition-all"
                  >
                    Simpan Saldo Kas
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* MODAL 5: TAMBAH / EDIT CATATAN UTANG & PIUTANG */}
      {debtModalOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-150">
            <div className="w-full max-w-lg rounded-2xl bg-[#12141A]/95 border border-white/[0.12] shadow-[0_32px_64px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.12)] overflow-hidden max-h-[90vh] flex flex-col">
              <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between bg-[#161822]/70 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                    <Receipt className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-white">
                    {editingDebt ? 'Edit Catatan Utang / Piutang' : 'Catat Utang / Piutang Baru'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDebtModalOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleDebtFormSubmit} className="p-5 space-y-4 text-xs overflow-y-auto custom-scrollbar flex-1">
                {/* Tipe Selector: Utang vs Piutang */}
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0E1015] border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setDebtType('utang')}
                    className={`py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                      debtType === 'utang'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30 shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <ArrowDownRight className="w-4 h-4" />
                    <span>Utang Saya (Wajib Bayar)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDebtType('piutang')}
                    className={`py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all ${
                      debtType === 'piutang'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    <span>Piutang (Hak Tagih)</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">
                      {debtType === 'utang' ? 'Nama Pemberi Utang (Kreditur) *' : 'Nama Peminjam (Debitur) *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={debtPersonName}
                      onChange={(e) => setDebtPersonName(e.target.value)}
                      placeholder="Contoh: Pak Ahmad / Toko Kitab Barakah"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">
                      Keperluan / Judul Utang *
                    </label>
                    <input
                      type="text"
                      required
                      value={debtTitle}
                      onChange={(e) => setDebtTitle(e.target.value)}
                      placeholder="Contoh: Pembelian Kitab / Kas Usaha / Talangan"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">
                      Nominal Total Pinjaman (Rp) *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={debtAmount}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDebtAmount(val);
                        if (!editingDebt) {
                          setDebtRemainingAmount(val);
                        }
                      }}
                      placeholder="Contoh: 1500000"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 font-mono tabular-nums focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">
                      Sisa yang Belum Dilunasi (Rp) *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={debtRemainingAmount}
                      onChange={(e) => setDebtRemainingAmount(e.target.value)}
                      placeholder="Contoh: 1500000"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 font-mono tabular-nums focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">Tanggal Akad / Pinjam</label>
                    <input
                      type="date"
                      required
                      value={debtCreatedDate}
                      onChange={(e) => setDebtCreatedDate(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 font-mono focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">
                      Tanggal Jatuh Tempo (Opsional)
                    </label>
                    <input
                      type="date"
                      value={debtDueDate}
                      onChange={(e) => setDebtDueDate(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 font-mono focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">
                      Nomor HP / WhatsApp (Opsional)
                    </label>
                    <input
                      type="tel"
                      value={debtPhone}
                      onChange={(e) => setDebtPhone(e.target.value)}
                      placeholder="Contoh: 08123456789"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">Metode Kas</label>
                    <select
                      value={debtPaymentMethod}
                      onChange={(e) => setDebtPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 focus:outline-none focus:border-amber-400"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-zinc-300 font-medium">
                    Catatan Perjanjian / Akad
                  </label>
                  <textarea
                    rows={2}
                    value={debtNotes}
                    onChange={(e) => setDebtNotes(e.target.value)}
                    placeholder="Perjanjian cicilan, jaminan, atau kesepakatan lainnya..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-400 resize-none"
                  />
                </div>

                {!editingDebt && (
                  <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.07] flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      id="debtRecordInitialCashTx"
                      checked={debtRecordInitialCashTx}
                      onChange={(e) => setDebtRecordInitialCashTx(e.target.checked)}
                      className="mt-0.5 rounded accent-amber-400 text-amber-500 focus:ring-0"
                    />
                    <label
                      htmlFor="debtRecordInitialCashTx"
                      className="text-[11px] text-zinc-300 cursor-pointer select-none"
                    >
                      <strong>Catat mutasi kas awal sekarang</strong>
                      <span className="block text-zinc-400 text-[10px]">
                        {debtType === 'utang'
                          ? 'Otomatis catat dana masuk (Pemasukan) ke saldo kas Anda saat ini.'
                          : 'Otomatis catat pengeluaran kas karena dana dipinjamkan ke pihak lain.'}
                      </span>
                    </label>
                  </div>
                )}

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDebtModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 font-medium transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-gradient-to-b from-amber-500 to-amber-600 hover:brightness-110 text-white font-semibold shadow-sm transition-all"
                  >
                    {editingDebt ? 'Simpan Perubahan' : 'Simpan Catatan Utang'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* MODAL 6: BAYAR / CICIL UTANG ATAU TERIMA PEMBAYARAN PIUTANG */}
      {payDebtModalOpen && selectedDebtToPay && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-150">
            <div className="w-full max-w-md rounded-2xl bg-[#12141A]/95 border border-white/[0.12] shadow-[0_32px_64px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_0_rgba(255,255,255,0.12)] overflow-hidden">
              <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between bg-[#161822]/70">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {selectedDebtToPay.type === 'utang' ? 'Bayar / Lunasi Utang' : 'Terima Pembayaran Piutang'}
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      Pihak: <strong className="text-zinc-200">{selectedDebtToPay.person_name}</strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPayDebtModalOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handlePayDebtSubmit} className="p-5 space-y-4 text-xs">
                {/* Info Card */}
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] space-y-1">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11px] text-zinc-400">Sisa Kewajiban Saat Ini:</span>
                    <span className="font-mono font-bold text-sm text-white">
                      {formatRupiah(selectedDebtToPay.remaining_amount ?? selectedDebtToPay.amount)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between text-[10px] text-zinc-500 font-mono">
                    <span>Total Pinjaman Asal:</span>
                    <span>{formatRupiah(selectedDebtToPay.amount)}</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between">
                    <label className="text-zinc-300 font-medium">Nominal Pembayaran (Rp) *</label>
                    <button
                      type="button"
                      onClick={() => {
                        const rem = selectedDebtToPay.remaining_amount ?? selectedDebtToPay.amount;
                        setPayAmount(String(rem));
                      }}
                      className="text-[11px] text-emerald-400 hover:underline"
                    >
                      Lunasi Penuh
                    </button>
                  </div>
                  <input
                    type="number"
                    required
                    min="1"
                    max={selectedDebtToPay.remaining_amount ?? selectedDebtToPay.amount}
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="Contoh: 500000"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 font-mono tabular-nums text-sm focus:outline-none focus:border-emerald-400"
                  />
                  {/* Preset quick buttons */}
                  <div className="flex items-center gap-1.5 pt-1">
                    {[
                      { label: '25%', factor: 0.25 },
                      { label: '50%', factor: 0.5 },
                      { label: '100% (Lunas)', factor: 1.0 },
                    ].map((preset) => {
                      const rem = selectedDebtToPay.remaining_amount ?? selectedDebtToPay.amount;
                      const val = Math.round(rem * preset.factor);
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setPayAmount(String(val))}
                          className="px-2 py-0.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-[10px] font-mono text-zinc-300 transition-colors"
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">Tanggal Bayar</label>
                    <input
                      type="date"
                      required
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 font-mono focus:outline-none focus:border-emerald-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-zinc-300 font-medium">Metode Kas</label>
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#0E1015] border border-white/[0.1] text-zinc-100 focus:outline-none focus:border-emerald-400"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.07] flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    id="payAutoCashTx"
                    checked={payAutoCashTx}
                    onChange={(e) => setPayAutoCashTx(e.target.checked)}
                    className="mt-0.5 rounded accent-emerald-400 text-emerald-500 focus:ring-0"
                  />
                  <label
                    htmlFor="payAutoCashTx"
                    className="text-[11px] text-zinc-300 cursor-pointer select-none"
                  >
                    <strong>Otomatis catat mutasi di Buku Kas</strong>
                    <span className="block text-zinc-400 text-[10px]">
                      {selectedDebtToPay.type === 'utang'
                        ? 'Pengeluaran kas akan otomatis dicatat di buku kas mutasi.'
                        : 'Pemasukan kas akan otomatis dicatat di buku kas mutasi.'}
                    </span>
                  </label>
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPayDebtModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 font-medium transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 hover:brightness-110 text-white font-semibold transition-all shadow-[0_8px_20px_-4px_rgba(16,185,129,0.4)]"
                  >
                    Konfirmasi Pembayaran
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
