import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  FileDown,
  FileText,
  Landmark,
  LayoutDashboard,
  Pencil,
  PiggyBank,
  Plus,
  Printer,
  Receipt,
  Search,
  ShieldCheck,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  PersonalAccountTarget,
  PersonalBankAccount,
  PersonalBankAccountType,
  PersonalMoneyTransaction,
} from '../types/payroll';
import {
  PERSONAL_BANK_ACCOUNT_TYPES,
  PERSONAL_BANK_PROVIDERS,
  PERSONAL_EXPENSE_CATEGORIES,
  PERSONAL_INCOME_CATEGORIES,
  computePersonalMoneySummary,
  computePersonalPeriodReports,
  formatPesoSimple,
  formatTransactionDescription,
  getBankThemeClasses,
  getTodayDateKey,
  roundPeso,
} from '../utils/personalMoneyEngine';
import { sanitizeLast4Digits } from '../utils/personalStorageSync';
import {
  exportPersonalMoneyCsv,
  exportPersonalMoneyReportPdf,
} from '../utils/personalPdfExport';

export type PersonalSubTab =
  | 'overview'
  | 'income'
  | 'expenses'
  | 'wallet'
  | 'banks'
  | 'reports';

interface PersonalMoneyManagerProps {
  subTab: PersonalSubTab;
  onChangeSubTab: (tab: PersonalSubTab) => void;
  userName: string;
  transactions: PersonalMoneyTransaction[];
  bankAccounts: PersonalBankAccount[];
  onSaveTransaction: (tx: PersonalMoneyTransaction) => void;
  onDeleteTransaction: (txId: string) => void;
  onSaveBankAccount: (account: PersonalBankAccount) => void;
  onDeleteBankAccount: (accountId: string) => void;
  onRecordTransfer: (params: {
    fromTarget: PersonalAccountTarget;
    fromBankId: string;
    toTarget: PersonalAccountTarget;
    toBankId: string;
    amount: number;
    date: string;
    notes: string;
  }) => void;
}

type ConfirmDeleteState =
  | { type: 'tx'; item: PersonalMoneyTransaction }
  | { type: 'bank'; item: PersonalBankAccount }
  | null;

const SUB_NAV_ITEMS: {
  key: PersonalSubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'income', label: 'Money-In', icon: TrendingUp },
  { key: 'expenses', label: 'Expenses', icon: Receipt },
  { key: 'wallet', label: 'Wallet & Funds', icon: Wallet },
  { key: 'banks', label: 'Banks & Cards', icon: CreditCard },
  { key: 'reports', label: 'Reports', icon: FileText },
];

export const PersonalMoneyManager: React.FC<PersonalMoneyManagerProps> = ({
  subTab,
  onChangeSubTab,
  userName,
  transactions,
  bankAccounts,
  onSaveTransaction,
  onDeleteTransaction,
  onSaveBankAccount,
  onDeleteBankAccount,
  onRecordTransfer,
}) => {
  const today = getTodayDateKey();
  const [confirmDelete, setConfirmDelete] = useState<ConfirmDeleteState>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  // Dashboard / Reports anchor date
  const [reportAnchorDate, setReportAnchorDate] = useState(today);

  // Money-In form state
  const [editingIncomeId, setEditingIncomeId] = useState<string | null>(null);
  const [incomeType, setIncomeType] = useState<string>(
    PERSONAL_INCOME_CATEGORIES[0]
  );
  const [incomeAmount, setIncomeAmount] = useState('');
  const [incomeDate, setIncomeDate] = useState(today);
  const [incomeNotes, setIncomeNotes] = useState('');
  const [incomeSearch, setIncomeSearch] = useState('');
  const [incomeTypeFilter, setIncomeTypeFilter] = useState('ALL');

  // Expense form state
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [expenseType, setExpenseType] = useState<string>(
    PERSONAL_EXPENSE_CATEGORIES[0]
  );
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(today);
  const [expenseNotes, setExpenseNotes] = useState('');
  const [expenseAnchorDate, setExpenseAnchorDate] = useState(today);
  const [expensePeriodFilter, setExpensePeriodFilter] = useState<
    'all' | 'day' | 'week' | 'month'
  >('month');
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState('ALL');

  // Wallet & Funds action states
  const [walletActionMode, setWalletActionMode] = useState<'add' | 'withdraw'>(
    'add'
  );
  const [walletActionAmount, setWalletActionAmount] = useState('');
  const [walletActionDate, setWalletActionDate] = useState(today);
  const [walletActionNotes, setWalletActionNotes] = useState('');

  // Savings Fund action state
  const [savingsActionMode, setSavingsActionMode] = useState<'add' | 'withdraw'>(
    'add'
  );
  const [savingsLinkWallet, setSavingsLinkWallet] = useState(true);
  const [savingsAmount, setSavingsAmount] = useState('');
  const [savingsDate, setSavingsDate] = useState(today);
  const [savingsNotes, setSavingsNotes] = useState('');

  // Emergency Fund action state
  const [emergencyActionMode, setEmergencyActionMode] = useState<
    'add' | 'withdraw'
  >('add');
  const [emergencyLinkWallet, setEmergencyLinkWallet] = useState(true);
  const [emergencyAmount, setEmergencyAmount] = useState('');
  const [emergencyDate, setEmergencyDate] = useState(today);
  const [emergencyNotes, setEmergencyNotes] = useState('');

  // Bank Account form state
  const [editingBankId, setEditingBankId] = useState<string | null>(null);
  const [bankProvider, setBankProvider] = useState<string>(
    PERSONAL_BANK_PROVIDERS[0]
  );
  const [customBankName, setCustomBankName] = useState('');
  const [bankNickname, setBankNickname] = useState('');
  const [bankAccountType, setBankAccountType] =
    useState<PersonalBankAccountType>('Savings');
  const [bankLast4, setBankLast4] = useState('');
  const [bankBalance, setBankBalance] = useState('');

  // Transfer form state
  const [transferFromChoice, setTransferFromChoice] =
    useState<string>('wallet');
  const [transferToChoice, setTransferToChoice] = useState<string>('savings');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferDate, setTransferDate] = useState(today);
  const [transferNotes, setTransferNotes] = useState('');

  // Dedicated Reports Tab filter state
  const [reportsPeriodScope, setReportsPeriodScope] = useState<
    'day' | 'week' | 'month' | 'all'
  >('month');
  const [reportsAnchorDate, setReportsAnchorDate] = useState(today);

  const showNotice = (msg: string) => {
    setFormNotice(msg);
    window.setTimeout(() => {
      setFormNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const sortedTransactions = useMemo(() => {
    return [...transactions].sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return b.createdAtIso.localeCompare(a.createdAtIso);
    });
  }, [transactions]);

  const summary = useMemo(
    () => computePersonalMoneySummary(sortedTransactions, bankAccounts),
    [sortedTransactions, bankAccounts]
  );

  const report = useMemo(
    () => computePersonalPeriodReports(sortedTransactions, reportAnchorDate),
    [sortedTransactions, reportAnchorDate]
  );

  const expensePeriodSummary = useMemo(
    () => computePersonalPeriodReports(sortedTransactions, expenseAnchorDate),
    [sortedTransactions, expenseAnchorDate]
  );

  const reportsPeriodSummary = useMemo(
    () => computePersonalPeriodReports(sortedTransactions, reportsAnchorDate),
    [sortedTransactions, reportsAnchorDate]
  );

  const reportsScopeData = useMemo(() => {
    const anchor = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(reportsAnchorDate)
      ? reportsAnchorDate
      : today;
    let filtered = sortedTransactions;
    let periodTitle = 'All Time (Complete Ledger)';
    let periodKey = 'all-time';
    let periodMetrics = {
      income: summary.totalMoneyIn,
      expenses: summary.totalExpenses,
      savingsNet: roundPeso(
        summary.transfersToSavings - summary.withdrawalsFromSavings
      ),
      emergencyNet: roundPeso(
        summary.transfersToEmergency - summary.withdrawalsFromEmergency
      ),
      netCashFlow: roundPeso(summary.totalMoneyIn - summary.totalExpenses),
    };

    if (reportsPeriodScope === 'day') {
      filtered = sortedTransactions.filter((t) => t.date === anchor);
      periodTitle = `Daily (${anchor})`;
      periodKey = anchor;
      periodMetrics = reportsPeriodSummary.daily;
    } else if (reportsPeriodScope === 'week') {
      filtered = sortedTransactions.filter(
        (t) =>
          t.date >= reportsPeriodSummary.weekStart &&
          t.date <= reportsPeriodSummary.weekEnd
      );
      periodTitle = `Weekly (${reportsPeriodSummary.weekStart} to ${reportsPeriodSummary.weekEnd})`;
      periodKey = `${reportsPeriodSummary.weekStart}_to_${reportsPeriodSummary.weekEnd}`;
      periodMetrics = reportsPeriodSummary.weekly;
    } else if (reportsPeriodScope === 'month') {
      filtered = sortedTransactions.filter(
        (t) => t.date.slice(0, 7) === reportsPeriodSummary.monthKey
      );
      periodTitle = `Monthly (${reportsPeriodSummary.monthKey})`;
      periodKey = reportsPeriodSummary.monthKey;
      periodMetrics = reportsPeriodSummary.monthly;
    }

    const incMap: Record<string, number> = {};
    const expMap: Record<string, number> = {};
    filtered.forEach((tx) => {
      if (tx.kind === 'income') {
        incMap[tx.category] = (incMap[tx.category] || 0) + tx.amount;
      } else if (tx.kind === 'expense') {
        expMap[tx.category] = (expMap[tx.category] || 0) + tx.amount;
      }
    });

    const incomeByCategory = Object.entries(incMap)
      .map(([category, amount]) => ({ category, amount: roundPeso(amount) }))
      .sort((a, b) => b.amount - a.amount);
    const expensesByCategory = Object.entries(expMap)
      .map(([category, amount]) => ({ category, amount: roundPeso(amount) }))
      .sort((a, b) => b.amount - a.amount);

    return {
      filteredTransactions: filtered,
      periodTitle,
      periodKey,
      periodMetrics,
      incomeByCategory,
      expensesByCategory,
    };
  }, [
    reportsPeriodScope,
    reportsAnchorDate,
    today,
    sortedTransactions,
    summary,
    reportsPeriodSummary,
  ]);

  // Filtered Money-In rows
  const incomeTransactions = useMemo(() => {
    const q = incomeSearch.trim().toLowerCase();
    return sortedTransactions.filter((t) => {
      if (t.kind !== 'income') return false;
      if (incomeTypeFilter !== 'ALL' && t.category !== incomeTypeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.category.toLowerCase().includes(q) ||
        t.notes.toLowerCase().includes(q) ||
        t.date.includes(q)
      );
    });
  }, [sortedTransactions, incomeSearch, incomeTypeFilter]);

  // Filtered Expense rows
  const expenseTransactions = useMemo(() => {
    return sortedTransactions.filter((t) => {
      if (t.kind !== 'expense') return false;
      if (expenseCategoryFilter !== 'ALL' && t.category !== expenseCategoryFilter) {
        return false;
      }
      if (expensePeriodFilter === 'day') {
        return t.date === expenseAnchorDate;
      }
      if (expensePeriodFilter === 'week') {
        return (
          t.date >= expensePeriodSummary.weekStart &&
          t.date <= expensePeriodSummary.weekEnd
        );
      }
      if (expensePeriodFilter === 'month') {
        return t.date.slice(0, 7) === expensePeriodSummary.monthKey;
      }
      return true;
    });
  }, [
    sortedTransactions,
    expenseCategoryFilter,
    expensePeriodFilter,
    expenseAnchorDate,
    expensePeriodSummary.weekStart,
    expensePeriodSummary.weekEnd,
    expensePeriodSummary.monthKey,
  ]);

  // Separate histories for Wallet, Savings Fund, Emergency Fund, and Transfers
  const walletHistory = useMemo(
    () =>
      sortedTransactions.filter(
        (t) =>
          t.kind === 'income' ||
          t.kind === 'expense' ||
          t.kind === 'wallet_add' ||
          t.kind === 'wallet_withdraw' ||
          t.fromAccount === 'wallet' ||
          t.toAccount === 'wallet'
      ),
    [sortedTransactions]
  );

  const savingsHistory = useMemo(
    () =>
      sortedTransactions.filter(
        (t) => t.fromAccount === 'savings' || t.toAccount === 'savings'
      ),
    [sortedTransactions]
  );

  const emergencyHistory = useMemo(
    () =>
      sortedTransactions.filter(
        (t) => t.fromAccount === 'emergency' || t.toAccount === 'emergency'
      ),
    [sortedTransactions]
  );

  const transferHistory = useMemo(
    () => sortedTransactions.filter((t) => t.kind === 'transfer'),
    [sortedTransactions]
  );

  // --- Handlers ---
  const handleIncomeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmt = roundPeso(Number(incomeAmount));
    if (!Number.isFinite(numericAmt) || numericAmt <= 0) {
      showNotice('Enter a valid Money-In amount greater than ₱0.');
      return;
    }
    const existing = editingIncomeId
      ? transactions.find((t) => t.id === editingIncomeId)
      : null;
    onSaveTransaction({
      id: existing?.id || `pin_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind: 'income',
      category: incomeType,
      fromAccount: 'external',
      toAccount: 'wallet',
      bankAccountId: '',
      bankAccountLabel: '',
      amount: numericAmt,
      date: incomeDate || today,
      notes: incomeNotes.trim(),
      createdAtIso: existing?.createdAtIso || new Date().toISOString(),
    });
    setEditingIncomeId(null);
    setIncomeAmount('');
    setIncomeNotes('');
    showNotice(existing ? 'Money-In record updated.' : 'Money-In saved to Personal Wallet.');
  };

  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmt = roundPeso(Number(expenseAmount));
    if (!Number.isFinite(numericAmt) || numericAmt <= 0) {
      showNotice('Enter a valid Expense amount greater than ₱0.');
      return;
    }
    const existing = editingExpenseId
      ? transactions.find((t) => t.id === editingExpenseId)
      : null;
    onSaveTransaction({
      id: existing?.id || `pex_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind: 'expense',
      category: expenseType,
      fromAccount: 'wallet',
      toAccount: 'external',
      bankAccountId: '',
      bankAccountLabel: '',
      amount: numericAmt,
      date: expenseDate || today,
      notes: expenseNotes.trim(),
      createdAtIso: existing?.createdAtIso || new Date().toISOString(),
    });
    setEditingExpenseId(null);
    setExpenseAmount('');
    setExpenseNotes('');
    showNotice(existing ? 'Expense record updated.' : 'Expense saved and deducted from Personal Wallet.');
  };

  const handleWalletQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmt = roundPeso(Number(walletActionAmount));
    if (!Number.isFinite(numericAmt) || numericAmt <= 0) {
      showNotice('Enter a valid Wallet amount greater than ₱0.');
      return;
    }
    const isAdd = walletActionMode === 'add';
    onSaveTransaction({
      id: `pwl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind: isAdd ? 'wallet_add' : 'wallet_withdraw',
      category: isAdd ? 'Wallet Deposit' : 'Wallet Withdrawal',
      fromAccount: isAdd ? 'external' : 'wallet',
      toAccount: isAdd ? 'wallet' : 'external',
      bankAccountId: '',
      bankAccountLabel: '',
      amount: numericAmt,
      date: walletActionDate || today,
      notes:
        walletActionNotes.trim() ||
        (isAdd ? 'Manual cash added to Personal Wallet' : 'Manual withdrawal from Personal Wallet'),
      createdAtIso: new Date().toISOString(),
    });
    setWalletActionAmount('');
    setWalletActionNotes('');
    showNotice(
      isAdd
        ? `Added ${formatPesoSimple(numericAmt)} to Personal Wallet.`
        : `Withdrew ${formatPesoSimple(numericAmt)} from Personal Wallet.`
    );
  };

  const handleFundQuickSubmit = (
    fund: 'savings' | 'emergency',
    e: React.FormEvent
  ) => {
    e.preventDefault();
    const isSavings = fund === 'savings';
    const mode = isSavings ? savingsActionMode : emergencyActionMode;
    const linkWallet = isSavings ? savingsLinkWallet : emergencyLinkWallet;
    const rawAmt = isSavings ? savingsAmount : emergencyAmount;
    const dateVal = isSavings ? savingsDate : emergencyDate;
    const notesVal = isSavings ? savingsNotes : emergencyNotes;

    const numericAmt = roundPeso(Number(rawAmt));
    if (!Number.isFinite(numericAmt) || numericAmt <= 0) {
      showNotice('Enter a valid amount greater than ₱0.');
      return;
    }
    const currentFundBal = isSavings
      ? summary.savingsFundBalance
      : summary.emergencyFundBalance;
    if (mode === 'withdraw' && numericAmt > currentFundBal) {
      showNotice(
        `Amount exceeds current ${isSavings ? 'Savings Fund' : 'Emergency Fund'} balance (${formatPesoSimple(
          currentFundBal
        )}).`
      );
      return;
    }

    const fromAccount: PersonalAccountTarget =
      mode === 'add' ? (linkWallet ? 'wallet' : 'external') : fund;
    const toAccount: PersonalAccountTarget =
      mode === 'add' ? fund : linkWallet ? 'wallet' : 'external';

    onSaveTransaction({
      id: `pfnd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind: 'transfer',
      category: isSavings ? 'Savings Fund' : 'Emergency Fund',
      fromAccount,
      toAccount,
      bankAccountId: '',
      bankAccountLabel: '',
      amount: numericAmt,
      date: dateVal || today,
      notes:
        notesVal.trim() ||
        (mode === 'add'
          ? linkWallet
            ? `Moved from Personal Wallet to ${isSavings ? 'Savings Fund' : 'Emergency Fund'}`
            : `Direct deposit to ${isSavings ? 'Savings Fund' : 'Emergency Fund'}`
          : linkWallet
          ? `Moved from ${isSavings ? 'Savings Fund' : 'Emergency Fund'} to Personal Wallet`
          : `Withdrawal from ${isSavings ? 'Savings Fund' : 'Emergency Fund'}`),
      createdAtIso: new Date().toISOString(),
    });

    if (isSavings) {
      setSavingsAmount('');
      setSavingsNotes('');
    } else {
      setEmergencyAmount('');
      setEmergencyNotes('');
    }
    showNotice(
      `${isSavings ? 'Savings Fund' : 'Emergency Fund'} ${
        mode === 'add' ? 'deposit' : 'withdrawal'
      } recorded.`
    );
  };

  const handleBankFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedBankName =
      bankProvider === 'Other' ? customBankName.trim() : bankProvider;
    if (!resolvedBankName) {
      showNotice('Please enter a bank or digital wallet name.');
      return;
    }
    const cleanNickname = bankNickname.trim() || `${resolvedBankName} Account`;
    const cleanLast4 = sanitizeLast4Digits(bankLast4);
    if (bankLast4.trim() && !cleanLast4) {
      showNotice('Optional last 4 digits must contain exactly 4 numbers (or leave blank).');
      return;
    }
    const cleanBalance = roundPeso(Math.max(0, Number(bankBalance) || 0));
    const existing = editingBankId
      ? bankAccounts.find((b) => b.id === editingBankId)
      : null;
    const nowIso = new Date().toISOString();

    onSaveBankAccount({
      id: existing?.id || `pbank_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      bankName: resolvedBankName.slice(0, 60),
      nickname: cleanNickname.slice(0, 60),
      accountType: bankAccountType,
      last4: cleanLast4,
      balance: cleanBalance,
      createdAtIso: existing?.createdAtIso || nowIso,
      updatedAtIso: nowIso,
    });

    setEditingBankId(null);
    setBankProvider(PERSONAL_BANK_PROVIDERS[0]);
    setCustomBankName('');
    setBankNickname('');
    setBankAccountType('Savings');
    setBankLast4('');
    setBankBalance('');
    showNotice(existing ? 'Bank/wallet account updated.' : 'Bank/wallet account registered.');
  };

  const parseTransferChoice = (
    choice: string
  ): { target: PersonalAccountTarget; bankId: string } => {
    if (choice.startsWith('bank:')) {
      return { target: 'bank', bankId: choice.slice(5) };
    }
    return {
      target: choice as PersonalAccountTarget,
      bankId: '',
    };
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (transferFromChoice === transferToChoice) {
      showNotice('Please pick different source and destination accounts.');
      return;
    }
    const numericAmt = roundPeso(Number(transferAmount));
    if (!Number.isFinite(numericAmt) || numericAmt <= 0) {
      showNotice('Enter a valid transfer amount greater than ₱0.');
      return;
    }
    const fromParsed = parseTransferChoice(transferFromChoice);
    const toParsed = parseTransferChoice(transferToChoice);
    onRecordTransfer({
      fromTarget: fromParsed.target,
      fromBankId: fromParsed.bankId,
      toTarget: toParsed.target,
      toBankId: toParsed.bankId,
      amount: numericAmt,
      date: transferDate || today,
      notes: transferNotes.trim(),
    });
    setTransferAmount('');
    setTransferNotes('');
    showNotice('Transfer recorded across accounts (not counted as income or expense).');
  };

  // Chart calculations for Overview
  const chartMaxMonthly = useMemo(() => {
    const maxVal = Math.max(
      1,
      ...report.recentMonthlySeries.flatMap((m) => [
        m.income,
        m.expenses,
        m.savingsNet,
        m.emergencyNet,
      ])
    );
    return maxVal;
  }, [report.recentMonthlySeries]);

  return (
    <div className="space-y-8">
      {/* Top Banner + Sub-Navigation */}
      <div className="no-print glass-panel rounded-2xl p-6 sm:p-7 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-emerald-700">
              <Wallet className="w-4 h-4 shrink-0" />
              <span className="text-xs font-semibold uppercase tracking-wide">
                Personal Money Manager · Non-Employee / Stamby Mode
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Personal Finances, Wallet &amp; Funds
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 max-w-3xl leading-relaxed">
              Independent personal budget tracker for <strong className="text-slate-900">{userName || 'your account'}</strong>—no salary rates, employer info, or payroll deductions required. Your records remain strictly private to you.
            </p>
          </div>

          <div className="flex items-center gap-2.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 self-start lg:self-auto shrink-0">
            <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-700" />
            <span className="font-semibold">Owner-Only Private Access</span>
          </div>
        </div>

        {/* Sub-Navigation Pills Row */}
        <div className="flex flex-wrap gap-2.5 pt-2 border-t border-sky-100">
          {SUB_NAV_ITEMS.map(({ key, label, icon: Icon }) => {
            const active = subTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChangeSubTab(key)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl border transition-colors ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </button>
            );
          })}
        </div>

        {formNotice && (
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-sky-50 border border-sky-200 text-xs font-semibold text-sky-900">
            <CheckCircle2 className="w-4 h-4 text-sky-700 shrink-0" />
            <span>{formNotice}</span>
          </div>
        )}
      </div>

      {/* ===================================================================
          TAB 1: DASHBOARD & REPORTS
      =================================================================== */}
      {subTab === 'overview' && (
        <div className="space-y-8">
          {/* 6 Core Balance KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="glass-panel rounded-2xl p-6 shadow-sm space-y-2 border-l-4 border-l-emerald-600">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wide">
                  Personal Wallet Balance
                </span>
                <Wallet className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl sm:text-3xl font-mono tabular-nums font-extrabold text-slate-900">
                {formatPesoSimple(summary.currentWalletBalance)}
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Money-In − Expenses − Fund Transfers + Withdrawals
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-6 shadow-sm space-y-2 border-l-4 border-l-sky-600">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wide">
                  Total Money-In
                </span>
                <TrendingUp className="w-4 h-4 text-sky-600" />
              </div>
              <div className="text-2xl sm:text-3xl font-mono tabular-nums font-extrabold text-sky-800">
                {formatPesoSimple(summary.totalMoneyIn)}
              </div>
              <p className="text-[11px] text-slate-500">
                Allowance, gifts, side hustles &amp; manual income
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-6 shadow-sm space-y-2 border-l-4 border-l-rose-600">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wide">
                  Total Expenses
                </span>
                <TrendingDown className="w-4 h-4 text-rose-600" />
              </div>
              <div className="text-2xl sm:text-3xl font-mono tabular-nums font-extrabold text-rose-700">
                {formatPesoSimple(summary.totalExpenses)}
              </div>
              <p className="text-[11px] text-slate-500">
                Food, transport, bills, shopping &amp; personal spending
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-6 shadow-sm space-y-2 border-l-4 border-l-indigo-600">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wide">
                  Savings Fund Balance
                </span>
                <PiggyBank className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="text-2xl sm:text-3xl font-mono tabular-nums font-extrabold text-indigo-800">
                {formatPesoSimple(summary.savingsFundBalance)}
              </div>
              <p className="text-[11px] text-slate-500">
                Dedicated vault for personal goals &amp; future plans
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-6 shadow-sm space-y-2 border-l-4 border-l-teal-600">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wide">
                  Emergency Fund Balance
                </span>
                <ShieldCheck className="w-4 h-4 text-teal-600" />
              </div>
              <div className="text-2xl sm:text-3xl font-mono tabular-nums font-extrabold text-teal-800">
                {formatPesoSimple(summary.emergencyFundBalance)}
              </div>
              <p className="text-[11px] text-slate-500">
                Separate safety reserve for unexpected needs
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-6 shadow-sm space-y-2 border-l-4 border-l-slate-700">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase tracking-wide">
                  Total Bank / E-Wallet Balances
                </span>
                <Landmark className="w-4 h-4 text-slate-700" />
              </div>
              <div className="text-2xl sm:text-3xl font-mono tabular-nums font-extrabold text-slate-900">
                {formatPesoSimple(summary.totalBankBalances)}
              </div>
              <p className="text-[11px] text-slate-500">
                Across {bankAccounts.length} registered personal bank / e-wallet{' '}
                {bankAccounts.length === 1 ? 'account' : 'accounts'}
              </p>
            </div>
          </div>

          {/* Daily / Weekly / Monthly Summary Strip */}
          <div className="glass-panel rounded-2xl p-6 sm:p-7 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-sky-100 pb-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-sky-700" />
                  Daily, Weekly &amp; Monthly Financial Summary
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Transfers between Wallet, Savings, Emergency, and Banks are excluded from Income &amp; Expenses.
                </p>
              </div>
              <div className="flex items-center gap-2.5 text-xs">
                <label className="font-semibold text-slate-700 whitespace-nowrap">
                  Report Date:
                </label>
                <input
                  type="date"
                  value={reportAnchorDate}
                  onChange={(e) => setReportAnchorDate(e.target.value || today)}
                  className="px-3 py-2 font-mono bg-white border border-sky-200 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  title: 'Selected Day',
                  sub: reportAnchorDate,
                  data: report.daily,
                  accent: 'border-sky-200 bg-sky-50/40',
                },
                {
                  title: 'Selected Week',
                  sub: `${report.weekStart} to ${report.weekEnd}`,
                  data: report.weekly,
                  accent: 'border-indigo-200 bg-indigo-50/40',
                },
                {
                  title: 'Selected Month',
                  sub: report.monthKey,
                  data: report.monthly,
                  accent: 'border-emerald-200 bg-emerald-50/40',
                },
              ].map((period) => (
                <div
                  key={period.title}
                  className={`p-5 rounded-2xl border ${period.accent} space-y-3.5`}
                >
                  <div className="border-b border-slate-200/70 pb-2.5">
                    <h3 className="text-sm font-bold text-slate-900">
                      {period.title}
                    </h3>
                    <span className="text-[11px] font-mono text-slate-500">
                      {period.sub} · {period.data.transactionCount} entries
                    </span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-600">Money-In</span>
                      <span className="font-mono tabular-nums font-bold text-emerald-700">
                        {formatPesoSimple(period.data.income)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-600">Expenses</span>
                      <span className="font-mono tabular-nums font-bold text-rose-700">
                        {formatPesoSimple(period.data.expenses)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-600">Savings Net</span>
                      <span className="font-mono tabular-nums font-semibold text-indigo-700">
                        {formatPesoSimple(period.data.savingsNet)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-600">Emergency Net</span>
                      <span className="font-mono tabular-nums font-semibold text-teal-700">
                        {formatPesoSimple(period.data.emergencyNet)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 pt-2 border-t border-slate-200/80 font-bold">
                      <span className="text-slate-800">Net Cash Flow</span>
                      <span
                        className={`font-mono tabular-nums ${
                          period.data.netCashFlow >= 0
                            ? 'text-slate-900'
                            : 'text-rose-700'
                        }`}
                      >
                        {formatPesoSimple(period.data.netCashFlow)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Simple Visual Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 6-Month Bar Chart */}
            <div className="lg:col-span-7 glass-panel rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-indigo-600" />
                    6-Month Overview: Income, Expenses &amp; Funds
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Monthly cash flow comparison anchored on {report.monthKey}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-xs bg-sky-500" />
                    Income
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
                    Expenses
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-xs bg-indigo-500" />
                    Savings
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-xs bg-teal-500" />
                    Emergency
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-6 gap-3 sm:gap-4 items-end h-52 pt-4">
                {report.recentMonthlySeries.map((col) => {
                  const pct = (val: number) =>
                    val <= 0 ? 4 : Math.max(8, Math.round((val / chartMaxMonthly) * 100));
                  return (
                    <div
                      key={col.monthKey}
                      className="flex flex-col items-center h-full justify-end gap-2"
                    >
                      <div className="w-full flex-1 flex items-end justify-center gap-1 sm:gap-1.5">
                        <div
                          title={`Income: ${formatPesoSimple(col.income)}`}
                          style={{ height: `${pct(col.income)}%` }}
                          className="w-2 sm:w-3 rounded-t-md bg-sky-500 transition-all"
                        />
                        <div
                          title={`Expenses: ${formatPesoSimple(col.expenses)}`}
                          style={{ height: `${pct(col.expenses)}%` }}
                          className="w-2 sm:w-3 rounded-t-md bg-rose-500 transition-all"
                        />
                        <div
                          title={`Savings Added: ${formatPesoSimple(col.savingsNet)}`}
                          style={{ height: `${pct(col.savingsNet)}%` }}
                          className="w-2 sm:w-3 rounded-t-md bg-indigo-500 transition-all"
                        />
                        <div
                          title={`Emergency Added: ${formatPesoSimple(col.emergencyNet)}`}
                          style={{ height: `${pct(col.emergencyNet)}%` }}
                          className="w-2 sm:w-3 rounded-t-md bg-teal-500 transition-all"
                        />
                      </div>
                      <span className="text-[11px] font-mono font-semibold text-slate-600 text-center">
                        {col.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Category Breakdown Card */}
            <div className="lg:col-span-5 glass-panel rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
              <div className="border-b border-sky-100 pb-4">
                <h2 className="text-base font-bold text-slate-900">
                  Income &amp; Expense Category Breakdown
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Where your personal money comes from and goes
                </p>
              </div>

              <div className="space-y-5">
                <div className="space-y-2.5">
                  <span className="text-xs font-bold text-rose-700 uppercase tracking-wide block">
                    Expenses by Type
                  </span>
                  {summary.expensesByCategory.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No expense entries recorded yet.
                    </p>
                  ) : (
                    summary.expensesByCategory.slice(0, 5).map((item) => {
                      const pct =
                        summary.totalExpenses > 0
                          ? Math.round((item.amount / summary.totalExpenses) * 100)
                          : 0;
                      return (
                        <div key={item.category} className="space-y-1 text-xs">
                          <div className="flex justify-between gap-2">
                            <span className="font-semibold text-slate-700">
                              {item.category}
                            </span>
                            <span className="font-mono tabular-nums font-bold text-slate-900">
                              {formatPesoSimple(item.amount)} · {pct}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-rose-100 overflow-hidden">
                            <div
                              style={{ width: `${pct}%` }}
                              className="h-full bg-rose-500 rounded-full"
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="space-y-2.5 pt-3 border-t border-sky-100">
                  <span className="text-xs font-bold text-sky-700 uppercase tracking-wide block">
                    Money-In by Type
                  </span>
                  {summary.incomeByCategory.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No Money-In entries recorded yet.
                    </p>
                  ) : (
                    summary.incomeByCategory.slice(0, 5).map((item) => {
                      const pct =
                        summary.totalMoneyIn > 0
                          ? Math.round((item.amount / summary.totalMoneyIn) * 100)
                          : 0;
                      return (
                        <div key={item.category} className="space-y-1 text-xs">
                          <div className="flex justify-between gap-2">
                            <span className="font-semibold text-slate-700">
                              {item.category}
                            </span>
                            <span className="font-mono tabular-nums font-bold text-slate-900">
                              {formatPesoSimple(item.amount)} · {pct}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-sky-100 overflow-hidden">
                            <div
                              style={{ width: `${pct}%` }}
                              className="h-full bg-sky-500 rounded-full"
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Recent Transactions Feed */}
          <div className="glass-panel rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Recent Personal Transactions
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Showing your latest {Math.min(10, sortedTransactions.length)} entries across Money-In, Expenses, Wallet, Funds, and Transfers
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onChangeSubTab('income')}
                  className="px-3.5 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl"
                >
                  + Add Money-In
                </button>
                <button
                  type="button"
                  onClick={() => onChangeSubTab('expenses')}
                  className="px-3.5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl"
                >
                  + Add Expense
                </button>
              </div>
            </div>

            {sortedTransactions.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 space-y-2">
                <p>No personal transactions recorded yet.</p>
                <p>
                  Start by recording Money-In, an Expense, or registering your bank/e-wallet accounts.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 px-3">Type</th>
                      <th className="py-3 px-3">Details / Notes</th>
                      <th className="py-3 px-3 text-right">Amount</th>
                      <th className="py-3 pl-3 text-right">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-50">
                    {sortedTransactions.slice(0, 10).map((tx) => (
                      <tr key={tx.id} className="hover:bg-sky-50/40">
                        <td className="py-3.5 pr-4 font-mono text-slate-600 whitespace-nowrap">
                          {tx.date}
                        </td>
                        <td className="py-3.5 px-3">
                          <span
                            className={`inline-block font-bold ${
                              tx.kind === 'income' || tx.kind === 'wallet_add'
                                ? 'text-emerald-700'
                                : tx.kind === 'expense' ||
                                  tx.kind === 'wallet_withdraw'
                                ? 'text-rose-700'
                                : 'text-indigo-700'
                            }`}
                          >
                            {formatTransactionDescription(tx)}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-slate-600">
                          {tx.notes || '—'}
                        </td>
                        <td
                          className={`py-3.5 px-3 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                            tx.kind === 'income' || tx.kind === 'wallet_add'
                              ? 'text-emerald-700'
                              : tx.kind === 'expense' ||
                                tx.kind === 'wallet_withdraw'
                              ? 'text-rose-700'
                              : 'text-indigo-700'
                          }`}
                        >
                          {tx.kind === 'income' || tx.kind === 'wallet_add'
                            ? `+${formatPesoSimple(tx.amount)}`
                            : tx.kind === 'expense' ||
                              tx.kind === 'wallet_withdraw'
                            ? `-${formatPesoSimple(tx.amount)}`
                            : formatPesoSimple(tx.amount)}
                        </td>
                        <td className="py-3.5 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({ type: 'tx', item: tx })
                            }
                            aria-label="Delete transaction"
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================
          TAB 2: MANUAL MONEY-IN / INCOME RECORDING
      =================================================================== */}
      {subTab === 'income' && (
        <div className="space-y-8">
          <form
            onSubmit={handleIncomeSubmit}
            className="glass-panel rounded-2xl p-6 sm:p-7 shadow-sm space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 pb-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  {editingIncomeId
                    ? 'Edit Money-In Record'
                    : 'Manual Money-In / Income Recording'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Record allowance, gifts, business income, side hustles, remittances, or any cash received into your Personal Wallet.
                </p>
              </div>
              <div className="text-right">
                <span className="text-[11px] font-semibold text-slate-500 block">
                  Total Recorded Money-In
                </span>
                <span className="text-lg font-mono tabular-nums font-extrabold text-emerald-700">
                  {formatPesoSimple(summary.totalMoneyIn)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-xs">
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Money Type
                </label>
                <select
                  value={incomeType}
                  onChange={(e) => setIncomeType(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-sky-200 rounded-xl text-sm"
                >
                  {PERSONAL_INCOME_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Amount (₱)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  inputMode="decimal"
                  placeholder="0.00"
                  value={incomeAmount}
                  onChange={(e) => setIncomeAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 font-mono bg-white border border-sky-200 rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Date Received
                </label>
                <input
                  type="date"
                  required
                  value={incomeDate}
                  onChange={(e) => setIncomeDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 font-mono bg-white border border-sky-200 rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Notes / Description (Optional)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  placeholder="e.g., Weekly allowance, online order"
                  value={incomeNotes}
                  onChange={(e) => setIncomeNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-sky-200 rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs"
              >
                <Plus className="w-4 h-4" />
                {editingIncomeId ? 'Save Changes' : 'Save Money-In'}
              </button>
              {editingIncomeId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingIncomeId(null);
                    setIncomeAmount('');
                    setIncomeNotes('');
                  }}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          {/* Money-In Transaction History */}
          <div className="glass-panel rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-sky-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Money-In Transaction History ({incomeTransactions.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Edit or remove saved personal income records anytime
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search notes or date..."
                    value={incomeSearch}
                    onChange={(e) => setIncomeSearch(e.target.value)}
                    className="pl-8 pr-3 py-2 text-xs bg-white border border-sky-200 rounded-xl"
                  />
                </div>
                <select
                  value={incomeTypeFilter}
                  onChange={(e) => setIncomeTypeFilter(e.target.value)}
                  className="px-3 py-2 text-xs bg-white border border-sky-200 rounded-xl"
                >
                  <option value="ALL">All Money Types</option>
                  {PERSONAL_INCOME_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {incomeTransactions.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No Money-In records match your current filter.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 px-3">Money Type</th>
                      <th className="py-3 px-3">Notes / Description</th>
                      <th className="py-3 px-3 text-right">Amount</th>
                      <th className="py-3 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-50">
                    {incomeTransactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-sky-50/40">
                        <td className="py-3.5 pr-4 font-mono text-slate-600 whitespace-nowrap">
                          {tx.date}
                        </td>
                        <td className="py-3.5 px-3 font-bold text-slate-900">
                          {tx.category}
                        </td>
                        <td className="py-3.5 px-3 text-slate-600">
                          {tx.notes || '—'}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-700 whitespace-nowrap">
                          +{formatPesoSimple(tx.amount)}
                        </td>
                        <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingIncomeId(tx.id);
                                setIncomeType(tx.category);
                                setIncomeAmount(String(tx.amount));
                                setIncomeDate(tx.date);
                                setIncomeNotes(tx.notes);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg"
                            >
                              <Pencil className="w-3 h-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({ type: 'tx', item: tx })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================
          TAB 3: MANUAL EXPENSES PAGE (SEPARATE WITH DAY/WEEK/MONTH TOTALS)
      =================================================================== */}
      {subTab === 'expenses' && (
        <div className="space-y-8">
          {/* Period Totals Summary Strip */}
          <div className="glass-panel rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-sky-100 pb-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-rose-600" />
                  Personal Expense Summary by Day, Week &amp; Month
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Choose a reference date to inspect spending totals across that day, calendar week, and month.
                </p>
              </div>
              <div className="flex items-center gap-2.5 text-xs">
                <label className="font-semibold text-slate-700 whitespace-nowrap">
                  Selected Date:
                </label>
                <input
                  type="date"
                  value={expenseAnchorDate}
                  onChange={(e) => setExpenseAnchorDate(e.target.value || today)}
                  className="px-3 py-2 font-mono bg-white border border-sky-200 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-5 rounded-2xl bg-rose-50/60 border border-rose-200 space-y-1.5">
                <span className="text-xs font-semibold text-rose-700 block">
                  Selected Day Expenses ({expenseAnchorDate})
                </span>
                <div className="text-2xl font-mono tabular-nums font-extrabold text-rose-800">
                  {formatPesoSimple(expensePeriodSummary.daily.expenses)}
                </div>
              </div>
              <div className="p-5 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-1.5">
                <span className="text-xs font-semibold text-amber-800 block">
                  Selected Week ({expensePeriodSummary.weekStart} –{' '}
                  {expensePeriodSummary.weekEnd})
                </span>
                <div className="text-2xl font-mono tabular-nums font-extrabold text-amber-900">
                  {formatPesoSimple(expensePeriodSummary.weekly.expenses)}
                </div>
              </div>
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 block">
                  Selected Month ({expensePeriodSummary.monthKey})
                </span>
                <div className="text-2xl font-mono tabular-nums font-extrabold text-slate-900">
                  {formatPesoSimple(expensePeriodSummary.monthly.expenses)}
                </div>
              </div>
            </div>
          </div>

          {/* Add / Edit Expense Form */}
          <form
            onSubmit={handleExpenseSubmit}
            className="glass-panel rounded-2xl p-6 sm:p-7 shadow-sm space-y-6"
          >
            <div className="border-b border-sky-100 pb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingExpenseId ? 'Edit Personal Expense' : 'Record Personal Expense'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Manual expense recording automatically updates your Personal Wallet balance.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-xs">
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Expense Type
                </label>
                <select
                  value={expenseType}
                  onChange={(e) => setExpenseType(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-sky-200 rounded-xl text-sm"
                >
                  {PERSONAL_EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Amount (₱)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  inputMode="decimal"
                  placeholder="0.00"
                  value={expenseAmount}
                  onChange={(e) => setExpenseAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 font-mono bg-white border border-sky-200 rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Date Spent
                </label>
                <input
                  type="date"
                  required
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 font-mono bg-white border border-sky-200 rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Notes / Description (Optional)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  placeholder="e.g., Groceries, jeepney fare, electricity"
                  value={expenseNotes}
                  onChange={(e) => setExpenseNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-sky-200 rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs"
              >
                <Plus className="w-4 h-4" />
                {editingExpenseId ? 'Save Expense Changes' : 'Save Expense'}
              </button>
              {editingExpenseId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingExpenseId(null);
                    setExpenseAmount('');
                    setExpenseNotes('');
                  }}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          {/* Expense History List */}
          <div className="glass-panel rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-sky-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Expense History ({expenseTransactions.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Total in view:{' '}
                  <strong className="font-mono text-rose-700">
                    {formatPesoSimple(
                      expenseTransactions.reduce((s, t) => s + t.amount, 0)
                    )}
                  </strong>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['day', 'Selected Day'],
                    ['week', 'Selected Week'],
                    ['month', 'Selected Month'],
                    ['all', 'All Time'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setExpensePeriodFilter(k)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                      expensePeriodFilter === k
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
                <select
                  value={expenseCategoryFilter}
                  onChange={(e) => setExpenseCategoryFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-white border border-sky-200 rounded-lg"
                >
                  <option value="ALL">All Categories</option>
                  {PERSONAL_EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {expenseTransactions.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No expenses recorded for this selected period or category.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 px-3">Expense Type</th>
                      <th className="py-3 px-3">Notes / Description</th>
                      <th className="py-3 px-3 text-right">Amount</th>
                      <th className="py-3 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-50">
                    {expenseTransactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-sky-50/40">
                        <td className="py-3.5 pr-4 font-mono text-slate-600 whitespace-nowrap">
                          {tx.date}
                        </td>
                        <td className="py-3.5 px-3 font-bold text-slate-900">
                          {tx.category}
                        </td>
                        <td className="py-3.5 px-3 text-slate-600">
                          {tx.notes || '—'}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-rose-700 whitespace-nowrap">
                          -{formatPesoSimple(tx.amount)}
                        </td>
                        <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingExpenseId(tx.id);
                                setExpenseType(tx.category);
                                setExpenseAmount(String(tx.amount));
                                setExpenseDate(tx.date);
                                setExpenseNotes(tx.notes);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg"
                            >
                              <Pencil className="w-3 h-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({ type: 'tx', item: tx })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================
          TAB 4: PERSONAL WALLET + SAVINGS FUND & EMERGENCY FUND CARDS
      =================================================================== */}
      {subTab === 'wallet' && (
        <div className="space-y-8">
          {/* Personal Digital Wallet Card + Quick Add/Withdraw */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 rounded-2xl p-6 sm:p-7 bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white shadow-md border border-slate-800 flex flex-col justify-between gap-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-emerald-300 block">
                    Digital Personal Wallet
                  </span>
                  <h2 className="text-lg font-bold mt-1">
                    {userName || 'Personal Money Wallet'}
                  </h2>
                </div>
                <Wallet className="w-7 h-7 text-emerald-300 shrink-0" />
              </div>

              <div>
                <span className="text-xs text-slate-300 block">
                  Current Wallet Balance
                </span>
                <div className="text-3xl sm:text-4xl font-mono tabular-nums font-extrabold text-white mt-1">
                  {formatPesoSimple(summary.currentWalletBalance)}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/15 text-xs">
                <div>
                  <span className="text-[11px] text-slate-300 block">
                    + Money-In
                  </span>
                  <span className="font-mono font-bold text-emerald-300">
                    {formatPesoSimple(summary.totalMoneyIn)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-300 block">
                    − Expenses
                  </span>
                  <span className="font-mono font-bold text-rose-300">
                    {formatPesoSimple(summary.totalExpenses)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-300 block">
                    − To Funds
                  </span>
                  <span className="font-mono font-bold text-amber-200">
                    {formatPesoSimple(
                      summary.transfersToSavings + summary.transfersToEmergency
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-300 block">
                    + From Funds
                  </span>
                  <span className="font-mono font-bold text-sky-200">
                    {formatPesoSimple(
                      summary.withdrawalsFromSavings +
                        summary.withdrawalsFromEmergency
                    )}
                  </span>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleWalletQuickSubmit}
              className="lg:col-span-6 glass-panel rounded-2xl p-6 sm:p-7 shadow-sm space-y-5"
            >
              <div className="flex items-center justify-between gap-3 border-b border-sky-100 pb-3.5">
                <h3 className="text-base font-bold text-slate-900">
                  Quick Personal Wallet Action
                </h3>
                <div className="flex gap-1.5 p-1 bg-sky-100/80 rounded-xl text-xs">
                  <button
                    type="button"
                    onClick={() => setWalletActionMode('add')}
                    className={`px-3 py-1.5 font-bold rounded-lg ${
                      walletActionMode === 'add'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-700'
                    }`}
                  >
                    Add Money
                  </button>
                  <button
                    type="button"
                    onClick={() => setWalletActionMode('withdraw')}
                    className={`px-3 py-1.5 font-bold rounded-lg ${
                      walletActionMode === 'withdraw'
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-700'
                    }`}
                  >
                    Withdraw
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700 block">
                    Amount (₱)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    inputMode="decimal"
                    placeholder="0.00"
                    value={walletActionAmount}
                    onChange={(e) => setWalletActionAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 font-mono bg-white border border-sky-200 rounded-xl text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700 block">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={walletActionDate}
                    onChange={(e) => setWalletActionDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 font-mono bg-white border border-sky-200 rounded-xl text-sm"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="font-semibold text-slate-700 block">
                    Description / Reason
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    placeholder={
                      walletActionMode === 'add'
                        ? 'e.g., Cash on hand added to wallet'
                        : 'e.g., ATM cash out or pocket cash'
                    }
                    value={walletActionNotes}
                    onChange={(e) => setWalletActionNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-sky-200 rounded-xl text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                className={`inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white rounded-xl ${
                  walletActionMode === 'add'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {walletActionMode === 'add' ? (
                  <ArrowDownLeft className="w-4 h-4" />
                ) : (
                  <ArrowUpRight className="w-4 h-4" />
                )}
                {walletActionMode === 'add'
                  ? 'Add to Personal Wallet'
                  : 'Withdraw from Personal Wallet'}
              </button>
            </form>
          </div>

          {/* Two Separate Fund Cards: A. Savings Fund & B. Emergency Fund */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* CARD A: SAVINGS FUND */}
            <div className="glass-panel rounded-2xl overflow-hidden shadow-sm flex flex-col">
              <div className="p-6 bg-gradient-to-br from-indigo-700 via-blue-700 to-indigo-900 text-white space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-indigo-200">
                    Card A · Savings Fund
                  </span>
                  <PiggyBank className="w-6 h-6 text-indigo-200" />
                </div>
                <div>
                  <span className="text-xs text-indigo-100 block">
                    Current Savings Balance
                  </span>
                  <div className="text-3xl font-mono tabular-nums font-extrabold mt-0.5">
                    {formatPesoSimple(summary.savingsFundBalance)}
                  </div>
                </div>
                <p className="text-[11px] text-indigo-100">
                  For personal savings and future goals. Transfers from Wallet do not count as new expenses.
                </p>
              </div>

              <form
                onSubmit={(e) => handleFundQuickSubmit('savings', e)}
                className="p-6 space-y-4 border-b border-sky-100"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-1.5 p-1 bg-indigo-50 border border-indigo-200 rounded-xl text-xs">
                    <button
                      type="button"
                      onClick={() => setSavingsActionMode('add')}
                      className={`px-3 py-1.5 font-bold rounded-lg ${
                        savingsActionMode === 'add'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-700'
                      }`}
                    >
                      Add Money
                    </button>
                    <button
                      type="button"
                      onClick={() => setSavingsActionMode('withdraw')}
                      className={`px-3 py-1.5 font-bold rounded-lg ${
                        savingsActionMode === 'withdraw'
                          ? 'bg-rose-600 text-white'
                          : 'text-slate-700'
                      }`}
                    >
                      Withdraw Money
                    </button>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={savingsLinkWallet}
                      onChange={(e) => setSavingsLinkWallet(e.target.checked)}
                    />
                    {savingsActionMode === 'add'
                      ? 'Deduct from Personal Wallet'
                      : 'Return to Personal Wallet'}
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 block">
                      Amount (₱)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      inputMode="decimal"
                      placeholder="0.00"
                      value={savingsAmount}
                      onChange={(e) => setSavingsAmount(e.target.value)}
                      className="w-full px-3 py-2 font-mono bg-white border border-sky-200 rounded-xl"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 block">
                      Date
                    </label>
                    <input
                      type="date"
                      required
                      value={savingsDate}
                      onChange={(e) => setSavingsDate(e.target.value)}
                      className="w-full px-3 py-2 font-mono bg-white border border-sky-200 rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <label className="font-semibold text-slate-700 block">
                      Description
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      placeholder="e.g., Goal deposit, gadget fund"
                      value={savingsNotes}
                      onChange={(e) => setSavingsNotes(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-sky-200 rounded-xl"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl"
                >
                  {savingsActionMode === 'add'
                    ? 'Save Savings Deposit'
                    : 'Record Savings Withdrawal'}
                </button>
              </form>

              {/* Savings Fund Transaction History */}
              <div className="p-6 space-y-3 flex-1">
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Savings Fund History ({savingsHistory.length})
                </h4>
                {savingsHistory.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No Savings Fund transactions yet.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {savingsHistory.map((tx) => {
                      const isIn = tx.toAccount === 'savings';
                      return (
                        <div
                          key={tx.id}
                          className="p-3 rounded-xl bg-indigo-50/50 border border-indigo-100 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-[11px] text-slate-500 block">
                              {tx.date} · {formatTransactionDescription(tx)}
                            </span>
                            <span className="font-semibold text-slate-800 block truncate">
                              {tx.notes || 'Savings update'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`font-mono tabular-nums font-bold ${
                                isIn ? 'text-indigo-700' : 'text-rose-700'
                              }`}
                            >
                              {isIn ? '+' : '-'}
                              {formatPesoSimple(tx.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({ type: 'tx', item: tx })
                              }
                              className="p-1 text-rose-600 hover:bg-rose-100 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* CARD B: EMERGENCY FUND */}
            <div className="glass-panel rounded-2xl overflow-hidden shadow-sm flex flex-col">
              <div className="p-6 bg-gradient-to-br from-teal-700 via-emerald-700 to-teal-900 text-white space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-teal-200">
                    Card B · Emergency Fund
                  </span>
                  <ShieldCheck className="w-6 h-6 text-teal-200" />
                </div>
                <div>
                  <span className="text-xs text-teal-100 block">
                    Current Emergency Fund Balance
                  </span>
                  <div className="text-3xl font-mono tabular-nums font-extrabold mt-0.5">
                    {formatPesoSimple(summary.emergencyFundBalance)}
                  </div>
                </div>
                <p className="text-[11px] text-teal-100">
                  Reserved exclusively for urgent needs &amp; emergencies. Moving money to/from Wallet stays neutral on income/expenses.
                </p>
              </div>

              <form
                onSubmit={(e) => handleFundQuickSubmit('emergency', e)}
                className="p-6 space-y-4 border-b border-sky-100"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-1.5 p-1 bg-teal-50 border border-teal-200 rounded-xl text-xs">
                    <button
                      type="button"
                      onClick={() => setEmergencyActionMode('add')}
                      className={`px-3 py-1.5 font-bold rounded-lg ${
                        emergencyActionMode === 'add'
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-700'
                      }`}
                    >
                      Add Money
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmergencyActionMode('withdraw')}
                      className={`px-3 py-1.5 font-bold rounded-lg ${
                        emergencyActionMode === 'withdraw'
                          ? 'bg-rose-600 text-white'
                          : 'text-slate-700'
                      }`}
                    >
                      Withdraw Money
                    </button>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={emergencyLinkWallet}
                      onChange={(e) => setEmergencyLinkWallet(e.target.checked)}
                    />
                    {emergencyActionMode === 'add'
                      ? 'Deduct from Personal Wallet'
                      : 'Return to Personal Wallet'}
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 block">
                      Amount (₱)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      inputMode="decimal"
                      placeholder="0.00"
                      value={emergencyAmount}
                      onChange={(e) => setEmergencyAmount(e.target.value)}
                      className="w-full px-3 py-2 font-mono bg-white border border-sky-200 rounded-xl"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 block">
                      Date
                    </label>
                    <input
                      type="date"
                      required
                      value={emergencyDate}
                      onChange={(e) => setEmergencyDate(e.target.value)}
                      className="w-full px-3 py-2 font-mono bg-white border border-sky-200 rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <label className="font-semibold text-slate-700 block">
                      Description
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      placeholder="e.g., Medical backup, urgent home repair"
                      value={emergencyNotes}
                      onChange={(e) => setEmergencyNotes(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-sky-200 rounded-xl"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
                >
                  {emergencyActionMode === 'add'
                    ? 'Save Emergency Deposit'
                    : 'Record Emergency Withdrawal'}
                </button>
              </form>

              {/* Emergency Fund Transaction History */}
              <div className="p-6 space-y-3 flex-1">
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Emergency Fund History ({emergencyHistory.length})
                </h4>
                {emergencyHistory.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No Emergency Fund transactions yet.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {emergencyHistory.map((tx) => {
                      const isIn = tx.toAccount === 'emergency';
                      return (
                        <div
                          key={tx.id}
                          className="p-3 rounded-xl bg-teal-50/60 border border-teal-100 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-[11px] text-slate-500 block">
                              {tx.date} · {formatTransactionDescription(tx)}
                            </span>
                            <span className="font-semibold text-slate-800 block truncate">
                              {tx.notes || 'Emergency update'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`font-mono tabular-nums font-bold ${
                                isIn ? 'text-teal-700' : 'text-rose-700'
                              }`}
                            >
                              {isIn ? '+' : '-'}
                              {formatPesoSimple(tx.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({ type: 'tx', item: tx })
                              }
                              className="p-1 text-rose-600 hover:bg-rose-100 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Complete Personal Wallet Ledger */}
          <div className="glass-panel rounded-2xl p-6 sm:p-7 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Personal Wallet Complete Transaction History ({walletHistory.length})
            </h3>
            {walletHistory.length === 0 ? (
              <p className="text-xs text-slate-500">
                No Personal Wallet movements recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 px-3">Activity</th>
                      <th className="py-3 px-3">Notes</th>
                      <th className="py-3 px-3 text-right">Wallet Effect</th>
                      <th className="py-3 pl-3 text-right">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-50">
                    {walletHistory.map((tx) => {
                      const addsToWallet =
                        tx.kind === 'income' ||
                        tx.kind === 'wallet_add' ||
                        tx.toAccount === 'wallet';
                      return (
                        <tr key={tx.id} className="hover:bg-sky-50/40">
                          <td className="py-3 pr-4 font-mono text-slate-600 whitespace-nowrap">
                            {tx.date}
                          </td>
                          <td className="py-3 px-3 font-semibold text-slate-900">
                            {formatTransactionDescription(tx)}
                          </td>
                          <td className="py-3 px-3 text-slate-600">
                            {tx.notes || '—'}
                          </td>
                          <td
                            className={`py-3 px-3 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                              addsToWallet ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {addsToWallet ? '+' : '-'}
                            {formatPesoSimple(tx.amount)}
                          </td>
                          <td className="py-3 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({ type: 'tx', item: tx })
                              }
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================
          TAB 5: BANK ACCOUNT / CARD MANAGEMENT & TRANSFERS
      =================================================================== */}
      {subTab === 'banks' && (
        <div className="space-y-8">
          {/* Security Reminder Banner */}
          <div className="p-4 sm:p-5 rounded-2xl bg-sky-50 border border-sky-200 flex items-start gap-3 text-xs text-sky-900">
            <ShieldCheck className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <strong className="block text-slate-900">
                RA 10173 Account Safety Notice
              </strong>
              <p className="text-slate-600 leading-relaxed">
                Register any bank or e-wallet using only a nickname, provider name, optional <strong>last 4 digits</strong>, and manual balance. SweldoFlow never asks for or stores complete bank account numbers, ATM PINs, passwords, or OTPs.
              </p>
            </div>
          </div>

          {/* Add / Edit Bank Account Form */}
          <form
            onSubmit={handleBankFormSubmit}
            className="glass-panel rounded-2xl p-6 sm:p-7 shadow-sm space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 pb-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-indigo-600" />
                  {editingBankId
                    ? 'Edit Bank / E-Wallet Account'
                    : 'Register Bank Account or Digital Wallet'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Supports BDO, BPI, Land Bank, Metrobank, UnionBank, PNB, GCash, Maya, or any other provider.
                </p>
              </div>
              <div className="text-right">
                <span className="text-[11px] font-semibold text-slate-500 block">
                  Combined Bank &amp; E-Wallet Total
                </span>
                <span className="text-lg font-mono tabular-nums font-extrabold text-slate-900">
                  {formatPesoSimple(summary.totalBankBalances)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Bank / Wallet Name
                </label>
                <select
                  value={bankProvider}
                  onChange={(e) => setBankProvider(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-sky-200 rounded-xl text-sm"
                >
                  {PERSONAL_BANK_PROVIDERS.map((prov) => (
                    <option key={prov} value={prov}>
                      {prov === 'Other' ? 'Other Bank / E-Wallet' : prov}
                    </option>
                  ))}
                </select>
              </div>

              {bankProvider === 'Other' && (
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700 block">
                    Specify Provider Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    placeholder="e.g., GoTyme, SeaBank, RCBC, Chinabank"
                    value={customBankName}
                    onChange={(e) => setCustomBankName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-sky-200 rounded-xl text-sm"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Account Nickname
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  placeholder="e.g., Main BPI Savings, GCash Daily"
                  value={bankNickname}
                  onChange={(e) => setBankNickname(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-sky-200 rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Account Type
                </label>
                <select
                  value={bankAccountType}
                  onChange={(e) =>
                    setBankAccountType(e.target.value as PersonalBankAccountType)
                  }
                  className="w-full px-3.5 py-2.5 bg-white border border-sky-200 rounded-xl text-sm"
                >
                  {PERSONAL_BANK_ACCOUNT_TYPES.map((tp) => (
                    <option key={tp} value={tp}>
                      {tp}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Last 4 Digits Only (Optional)
                </label>
                <input
                  type="text"
                  maxLength={4}
                  inputMode="numeric"
                  placeholder="e.g., 4821"
                  value={bankLast4}
                  onChange={(e) =>
                    setBankLast4(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  className="w-full px-3.5 py-2.5 font-mono bg-white border border-sky-200 rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Current Balance (Manual Entry ₱)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  inputMode="decimal"
                  placeholder="0.00"
                  value={bankBalance}
                  onChange={(e) => setBankBalance(e.target.value)}
                  className="w-full px-3.5 py-2.5 font-mono bg-white border border-sky-200 rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl"
              >
                <Plus className="w-4 h-4" />
                {editingBankId ? 'Save Account Updates' : 'Register Bank / Wallet'}
              </button>
              {editingBankId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingBankId(null);
                    setBankNickname('');
                    setBankLast4('');
                    setBankBalance('');
                  }}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          {/* Registered Bank / E-Wallet Cards Grid */}
          {bankAccounts.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {bankAccounts.map((acc) => {
                const theme = getBankThemeClasses(acc.bankName);
                return (
                  <div
                    key={acc.id}
                    className={`rounded-2xl p-6 border shadow-md flex flex-col justify-between gap-5 ${theme.cardBg}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span
                          className={`text-[11px] font-bold uppercase tracking-wider block ${theme.accentText}`}
                        >
                          {acc.bankName} · {acc.accountType}
                        </span>
                        <h3 className="text-base font-bold truncate mt-1">
                          {acc.nickname}
                        </h3>
                      </div>
                      <CreditCard className={`w-6 h-6 shrink-0 ${theme.accentText}`} />
                    </div>

                    <div>
                      <span className={`text-[11px] block ${theme.subtitleText}`}>
                        Current Balance
                      </span>
                      <div className="text-2xl font-mono tabular-nums font-extrabold mt-0.5">
                        {formatPesoSimple(acc.balance)}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/20 text-xs">
                      <span className={`font-mono ${theme.subtitleText}`}>
                        {acc.last4 ? `•••• ${acc.last4}` : 'No digits saved'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBankId(acc.id);
                            const isKnown = (
                              PERSONAL_BANK_PROVIDERS as readonly string[]
                            ).includes(acc.bankName);
                            setBankProvider(isKnown ? acc.bankName : 'Other');
                            setCustomBankName(isKnown ? '' : acc.bankName);
                            setBankNickname(acc.nickname);
                            setBankAccountType(acc.accountType);
                            setBankLast4(acc.last4);
                            setBankBalance(String(acc.balance));
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-semibold"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({ type: 'bank', item: acc })
                          }
                          className="px-2.5 py-1 rounded-lg bg-rose-500/80 hover:bg-rose-600 text-white font-semibold"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Manual Transfer Between Wallet, Savings, Emergency, and Banks */}
          <form
            onSubmit={handleTransferSubmit}
            className="glass-panel rounded-2xl p-6 sm:p-7 shadow-sm space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 pb-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                  <ArrowLeftRight className="w-4 h-4 text-indigo-600" />
                  Record Account Transfer
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Move balances across your Personal Wallet, Savings Fund, Emergency Fund, and registered Bank / E-Wallet accounts.
                </p>
              </div>
              <span className="text-[11px] font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-1.5 self-start sm:self-auto">
                Transfer · Not counted as Income or Expense
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5 text-xs">
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  From Account
                </label>
                <select
                  value={transferFromChoice}
                  onChange={(e) => setTransferFromChoice(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-sky-200 rounded-xl text-sm"
                >
                  <option value="wallet">Personal Wallet</option>
                  <option value="savings">Savings Fund</option>
                  <option value="emergency">Emergency Fund</option>
                  {bankAccounts.map((acc) => (
                    <option key={acc.id} value={`bank:${acc.id}`}>
                      {acc.bankName} — {acc.nickname}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  To Account
                </label>
                <select
                  value={transferToChoice}
                  onChange={(e) => setTransferToChoice(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-sky-200 rounded-xl text-sm"
                >
                  <option value="wallet">Personal Wallet</option>
                  <option value="savings">Savings Fund</option>
                  <option value="emergency">Emergency Fund</option>
                  {bankAccounts.map((acc) => (
                    <option key={acc.id} value={`bank:${acc.id}`}>
                      {acc.bankName} — {acc.nickname}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Amount (₱)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  inputMode="decimal"
                  placeholder="0.00"
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 font-mono bg-white border border-sky-200 rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Transfer Date
                </label>
                <input
                  type="date"
                  required
                  value={transferDate}
                  onChange={(e) => setTransferDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 font-mono bg-white border border-sky-200 rounded-xl text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  placeholder="e.g., Bank cash-in"
                  value={transferNotes}
                  onChange={(e) => setTransferNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-sky-200 rounded-xl text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl"
            >
              <ArrowLeftRight className="w-4 h-4" />
              Record Transfer
            </button>
          </form>

          {/* Transfer History Table */}
          <div className="glass-panel rounded-2xl p-6 sm:p-7 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Account Transfer History ({transferHistory.length})
            </h3>
            {transferHistory.length === 0 ? (
              <p className="text-xs text-slate-500">
                No account transfers recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 px-3">Transfer Route</th>
                      <th className="py-3 px-3">Description</th>
                      <th className="py-3 px-3 text-right">Amount</th>
                      <th className="py-3 pl-3 text-right">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-50">
                    {transferHistory.map((tx) => (
                      <tr key={tx.id} className="hover:bg-sky-50/40">
                        <td className="py-3 pr-4 font-mono text-slate-600 whitespace-nowrap">
                          {tx.date}
                        </td>
                        <td className="py-3 px-3 font-bold text-indigo-700">
                          {formatTransactionDescription(tx)}
                        </td>
                        <td className="py-3 px-3 text-slate-600">
                          {tx.notes || '—'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                          {formatPesoSimple(tx.amount)}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({ type: 'tx', item: tx })
                            }
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================
          TAB 6: PERSONAL MONEY REPORTS (PDF, CSV & PRINTABLE STATEMENT)
      =================================================================== */}
      {subTab === 'reports' && (
        <div className="space-y-8">
          {/* Controls & Export Actions Bar */}
          <div className="no-print glass-panel rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-sky-100 pb-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-teal-700" />
                  Personal Money Reports &amp; Financial Statements
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Generate daily, weekly, monthly, or all-time reports across your Money-In, Expenses, Wallet, Savings, Emergency Fund, and Bank cards.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    exportPersonalMoneyReportPdf({
                      userName: userName || 'Personal Account',
                      periodTitle: reportsScopeData.periodTitle,
                      periodKey: reportsScopeData.periodKey,
                      summary,
                      periodIncome: reportsScopeData.periodMetrics.income,
                      periodExpenses: reportsScopeData.periodMetrics.expenses,
                      periodSavingsNet:
                        reportsScopeData.periodMetrics.savingsNet,
                      periodEmergencyNet:
                        reportsScopeData.periodMetrics.emergencyNet,
                      periodNetCashFlow:
                        reportsScopeData.periodMetrics.netCashFlow,
                      incomeByCategory: reportsScopeData.incomeByCategory,
                      expensesByCategory: reportsScopeData.expensesByCategory,
                      bankAccounts,
                      transactions: reportsScopeData.filteredTransactions,
                    });
                    showNotice('Downloaded Personal Money PDF report.');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-xl shadow-xs"
                >
                  <FileDown className="w-4 h-4" />
                  Export PDF Report
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportPersonalMoneyCsv(
                      reportsScopeData.filteredTransactions,
                      reportsScopeData.periodKey
                    );
                    showNotice('Downloaded CSV transaction ledger.');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl"
                >
                  <FileDown className="w-4 h-4 text-sky-700" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl"
                >
                  <Printer className="w-4 h-4" />
                  Print Statement
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['day', 'Selected Day'],
                    ['week', 'Selected Week'],
                    ['month', 'Selected Month'],
                    ['all', 'All Time'],
                  ] as const
                ).map(([scopeKey, label]) => (
                  <button
                    key={scopeKey}
                    type="button"
                    onClick={() => setReportsPeriodScope(scopeKey)}
                    className={`px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors ${
                      reportsPeriodScope === scopeKey
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {reportsPeriodScope !== 'all' && (
                <div className="flex items-center gap-2.5 text-xs">
                  <label className="font-semibold text-slate-700 whitespace-nowrap">
                    Anchor Date:
                  </label>
                  <input
                    type="date"
                    value={reportsAnchorDate}
                    onChange={(e) =>
                      setReportsAnchorDate(e.target.value || today)
                    }
                    className="px-3.5 py-2 font-mono bg-white border border-sky-200 rounded-xl"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Printable Bondpaper Financial Statement Sheet */}
          <div className="print-only-sheet bg-white rounded-2xl border border-sky-200 shadow-sm p-6 sm:p-8 space-y-7">
            {/* Statement Header */}
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b-2 border-slate-900 pb-5">
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-widest text-teal-700 block">
                  SweldoFlow · Personal Money Manager
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  Personal Financial Statement
                </h2>
                <p className="text-xs text-slate-600">
                  Account Holder:{' '}
                  <strong className="text-slate-900">
                    {userName || 'Personal Account'}
                  </strong>{' '}
                  · Report Scope:{' '}
                  <strong className="text-slate-900">
                    {reportsScopeData.periodTitle}
                  </strong>
                </p>
              </div>

              <div className="text-left sm:text-right text-xs text-slate-500 space-y-0.5">
                <span className="block font-semibold text-slate-700">
                  Generated: {new Date().toLocaleDateString('en-PH')}
                </span>
                <span className="block">
                  Entries Included: {reportsScopeData.filteredTransactions.length}
                </span>
                <span className="block text-[11px] text-emerald-700 font-semibold">
                  Owner-Only Private Statement (RA 10173)
                </span>
              </div>
            </div>

            {/* Current Account Balances Strip */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Current Balances Snapshot
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1">
                  <span className="text-slate-600 block">Personal Wallet</span>
                  <span className="text-base font-mono tabular-nums font-extrabold text-emerald-800">
                    {formatPesoSimple(summary.currentWalletBalance)}
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-1">
                  <span className="text-slate-600 block">Savings Fund</span>
                  <span className="text-base font-mono tabular-nums font-extrabold text-indigo-800">
                    {formatPesoSimple(summary.savingsFundBalance)}
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-teal-50/60 border border-teal-200 space-y-1">
                  <span className="text-slate-600 block">Emergency Fund</span>
                  <span className="text-base font-mono tabular-nums font-extrabold text-teal-800">
                    {formatPesoSimple(summary.emergencyFundBalance)}
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-sky-50/60 border border-sky-200 space-y-1">
                  <span className="text-slate-600 block">Banks &amp; E-Wallets</span>
                  <span className="text-base font-mono tabular-nums font-extrabold text-sky-900">
                    {formatPesoSimple(summary.totalBankBalances)}
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-1 p-4 rounded-xl bg-slate-900 text-white space-y-1">
                  <span className="text-slate-300 block">Combined Total</span>
                  <span className="text-base font-mono tabular-nums font-extrabold">
                    {formatPesoSimple(summary.totalCombinedFunds)}
                  </span>
                </div>
              </div>
            </div>

            {/* Period Cash Flow Summary */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Period Cash Flow ({reportsScopeData.periodTitle})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
                <div className="p-4 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-500 block">Money-In</span>
                  <span className="text-base font-mono tabular-nums font-bold text-emerald-700">
                    +{formatPesoSimple(reportsScopeData.periodMetrics.income)}
                  </span>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-500 block">Expenses</span>
                  <span className="text-base font-mono tabular-nums font-bold text-rose-700">
                    -{formatPesoSimple(reportsScopeData.periodMetrics.expenses)}
                  </span>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-500 block">Net Cash Flow</span>
                  <span
                    className={`text-base font-mono tabular-nums font-bold ${
                      reportsScopeData.periodMetrics.netCashFlow >= 0
                        ? 'text-slate-900'
                        : 'text-rose-700'
                    }`}
                  >
                    {formatPesoSimple(reportsScopeData.periodMetrics.netCashFlow)}
                  </span>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-500 block">Savings Net (Transfer)</span>
                  <span className="text-base font-mono tabular-nums font-bold text-indigo-700">
                    {formatPesoSimple(reportsScopeData.periodMetrics.savingsNet)}
                  </span>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-500 block">
                    Emergency Net (Transfer)
                  </span>
                  <span className="text-base font-mono tabular-nums font-bold text-teal-700">
                    {formatPesoSimple(reportsScopeData.periodMetrics.emergencyNet)}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Note: Internal transfers across Wallet, Savings Fund, Emergency Fund, and registered Bank/E-Wallet cards are tracked separately and do not inflate Money-In or Expenses.
              </p>
            </div>

            {/* Category Breakdowns Side-by-Side */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-5 rounded-xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wide text-sky-800 border-b border-slate-100 pb-2">
                  Money-In by Category
                </h4>
                {reportsScopeData.incomeByCategory.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No Money-In entries in this period.
                  </p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {reportsScopeData.incomeByCategory.map((row) => (
                      <div
                        key={row.category}
                        className="flex justify-between gap-2"
                      >
                        <span className="text-slate-700 font-medium">
                          {row.category}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-emerald-700">
                          {formatPesoSimple(row.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-5 rounded-xl border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wide text-rose-800 border-b border-slate-100 pb-2">
                  Expenses by Category
                </h4>
                {reportsScopeData.expensesByCategory.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No Expense entries in this period.
                  </p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {reportsScopeData.expensesByCategory.map((row) => (
                      <div
                        key={row.category}
                        className="flex justify-between gap-2"
                      >
                        <span className="text-slate-700 font-medium">
                          {row.category}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-rose-700">
                          {formatPesoSimple(row.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Registered Bank / E-Wallet Accounts Summary */}
            {bankAccounts.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Registered Bank &amp; E-Wallet Accounts
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                        <th className="py-2.5 pr-4">Provider</th>
                        <th className="py-2.5 px-3">Account Nickname</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Last 4 Digits</th>
                        <th className="py-2.5 pl-3 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bankAccounts.map((acc) => (
                        <tr key={acc.id}>
                          <td className="py-2.5 pr-4 font-bold text-slate-900">
                            {acc.bankName}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {acc.nickname}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {acc.accountType}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">
                            {acc.last4 ? `•••• ${acc.last4}` : '—'}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-bold text-slate-900">
                            {formatPesoSimple(acc.balance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Complete Period Transaction Ledger */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Transaction Ledger ({reportsScopeData.filteredTransactions.length})
              </h3>
              {reportsScopeData.filteredTransactions.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No transactions recorded for {reportsScopeData.periodTitle}.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                        <th className="py-2.5 pr-4">Date</th>
                        <th className="py-2.5 px-3">Activity</th>
                        <th className="py-2.5 px-3">Description / Notes</th>
                        <th className="py-2.5 px-3">Classification</th>
                        <th className="py-2.5 pl-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {reportsScopeData.filteredTransactions.map((tx) => {
                        const kindLabel =
                          tx.kind === 'income'
                            ? 'Money-In'
                            : tx.kind === 'expense'
                            ? 'Expense'
                            : tx.kind === 'transfer'
                            ? 'Transfer'
                            : 'Wallet';
                        const isPositive =
                          tx.kind === 'income' || tx.kind === 'wallet_add';
                        const isNegative =
                          tx.kind === 'expense' ||
                          tx.kind === 'wallet_withdraw';
                        return (
                          <tr key={tx.id}>
                            <td className="py-2.5 pr-4 font-mono text-slate-600 whitespace-nowrap">
                              {tx.date}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-slate-900">
                              {formatTransactionDescription(tx)}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              {tx.notes || '—'}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-slate-700">
                              {kindLabel}
                            </td>
                            <td
                              className={`py-2.5 pl-3 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                                isPositive
                                  ? 'text-emerald-700'
                                  : isNegative
                                  ? 'text-rose-700'
                                  : 'text-indigo-700'
                              }`}
                            >
                              {isPositive
                                ? `+${formatPesoSimple(tx.amount)}`
                                : isNegative
                                ? `-${formatPesoSimple(tx.amount)}`
                                : formatPesoSimple(tx.amount)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          IN-APP CONFIRMATION MODAL (NEVER window.confirm)
      =================================================================== */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={() => setConfirmDelete(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-rose-200 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-rose-50 border-b border-rose-100 flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-800 font-bold text-sm">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                {confirmDelete.type === 'tx'
                  ? 'Confirm Delete Transaction'
                  : 'Confirm Remove Bank / Wallet'}
              </div>
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="p-1 text-slate-500 hover:text-slate-800 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 sm:p-6 space-y-4 text-xs text-slate-600 leading-relaxed">
              {confirmDelete.type === 'tx' ? (
                <p>
                  Are you sure you want to delete{' '}
                  <strong className="text-slate-900">
                    {formatTransactionDescription(confirmDelete.item)}
                  </strong>{' '}
                  for{' '}
                  <strong className="font-mono text-rose-700">
                    {formatPesoSimple(confirmDelete.item.amount)}
                  </strong>{' '}
                  on {confirmDelete.item.date}? Your wallet and fund balances will recalculate immediately.
                </p>
              ) : (
                <p>
                  Are you sure you want to remove{' '}
                  <strong className="text-slate-900">
                    {confirmDelete.item.bankName} — {confirmDelete.item.nickname}
                  </strong>{' '}
                  (balance{' '}
                  <strong className="font-mono text-slate-900">
                    {formatPesoSimple(confirmDelete.item.balance)}
                  </strong>
                  )?
                </p>
              )}
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(null)}
                  className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirmDelete.type === 'tx') {
                      onDeleteTransaction(confirmDelete.item.id);
                      showNotice('Transaction deleted.');
                    } else {
                      onDeleteBankAccount(confirmDelete.item.id);
                      showNotice('Bank / e-wallet account removed.');
                    }
                    setConfirmDelete(null);
                  }}
                  className="px-4 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl"
                >
                  Yes, Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
