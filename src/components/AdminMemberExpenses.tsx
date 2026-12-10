import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  Calendar,
  Car,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Tag,
  Trash2,
  UserCheck,
  Users,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import {
  ExpenseFrequency,
  ExpenseItem,
  GeneratedBudgetRecord,
  MemberAccount,
  PaydayAssignment,
  PayrollMonthState,
  PayrollScope,
} from '../types/payroll';
import {
  calculateMonthlyBudget,
  computeExpensePeriodShare,
  createDefaultMonthState,
  dedupeExpenseItems,
  EMPLOYMENT_TYPE_LABELS,
  formatPeso,
  getDaysInMonth,
  getMonthKey,
  MONTH_NAMES,
} from '../utils/payrollEngine';
import {
  deleteCloudGeneratedBudget,
  fetchMemberWorkspaceForAdmin,
  MemberWorkspaceSnapshot,
  saveMemberExpensesForAdmin,
} from '../utils/storageSync';
import { ReceiptModal } from './ReceiptModal';

interface AdminMemberExpensesProps {
  membersList: MemberAccount[];
  currentUserUid: string;
  initialMemberUid?: string | null;
  onRefreshMembers: () => Promise<void>;
  onNotify: (msg: string) => void;
  onEditedOwnMonthExpenses?: (
    monthState: PayrollMonthState,
    expenses: ExpenseItem[],
    generatedBudget: GeneratedBudgetRecord
  ) => void;
}

const CATEGORIES = [
  'Transportation',
  'Food',
  'Utilities',
  'Household',
  'Personal',
  'Family',
  'Savings & Reserve',
  'Other',
];

const SCOPE_LABELS: Record<PayrollScope, string> = {
  whole_month: 'Whole Month',
  quincenas: 'Quincenas (1–15)',
  katapusan: 'Katapusan (16–End)',
};

const FREQUENCY_LABELS: Record<ExpenseFrequency, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  quincenal: 'Per Payday',
  monthly: 'Monthly',
};

const defaultPaydayForScope = (scope: PayrollScope): PaydayAssignment => {
  if (scope === 'katapusan') return 'katapusan';
  if (scope === 'whole_month') return 'split';
  return 'quincenas';
};

const getInitials = (fullName: string): string => {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const renderCategoryIcon = (category: string) => {
  switch (category) {
    case 'Transportation':
      return (
        <span className="w-8 h-8 rounded-lg bg-blue-50 text-[#1262d6] border border-blue-200/80 flex items-center justify-center shrink-0">
          <Car className="w-4 h-4" />
        </span>
      );
    case 'Food':
      return (
        <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-200/80 flex items-center justify-center shrink-0">
          <Utensils className="w-4 h-4" />
        </span>
      );
    case 'Utilities':
      return (
        <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 border border-amber-200/80 flex items-center justify-center shrink-0">
          <Zap className="w-4 h-4" />
        </span>
      );
    case 'Household':
      return (
        <span className="w-8 h-8 rounded-lg bg-cyan-50 text-cyan-600 border border-cyan-200/80 flex items-center justify-center shrink-0">
          <ShoppingCart className="w-4 h-4" />
        </span>
      );
    case 'Personal':
      return (
        <span className="w-8 h-8 rounded-lg bg-violet-50 text-violet-600 border border-violet-200/80 flex items-center justify-center shrink-0">
          <Smartphone className="w-4 h-4" />
        </span>
      );
    case 'Family':
      return (
        <span className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 border border-sky-200/80 flex items-center justify-center shrink-0">
          <Users className="w-4 h-4" />
        </span>
      );
    case 'Savings & Reserve':
      return (
        <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-200/80 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-4 h-4" />
        </span>
      );
    default:
      return (
        <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 border border-slate-200 flex items-center justify-center shrink-0">
          <Tag className="w-4 h-4" />
        </span>
      );
  }
};

export const AdminMemberExpenses: React.FC<AdminMemberExpensesProps> = ({
  membersList,
  currentUserUid,
  initialMemberUid,
  onRefreshMembers,
  onNotify,
  onEditedOwnMonthExpenses,
}) => {
  const now = new Date();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'approved' | 'pending'>('all');
  const [selectedUid, setSelectedUid] = useState<string>('');

  const [workspace, setWorkspace] = useState<MemberWorkspaceSnapshot | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedScope, setSelectedScope] = useState<PayrollScope>('whole_month');

  // Editable draft expenses for the selected member + monthKey
  const [draftExpenses, setDraftExpenses] = useState<ExpenseItem[]>([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [savingChanges, setSavingChanges] = useState(false);

  // Add / Edit expense item modal
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formFreq, setFormFreq] = useState<ExpenseFrequency>('monthly');
  const [formPayday, setFormPayday] = useState<PaydayAssignment>('split');
  const [formCategory, setFormCategory] = useState('Other');

  // Receipt viewer modal for selected member
  const [viewingRecord, setViewingRecord] =
    useState<GeneratedBudgetRecord | null>(null);

  const lastAppliedInitialUidRef = useRef<string | null>(null);
  const selectedYearMonthRef = useRef({ year: selectedYear, month: selectedMonth });
  selectedYearMonthRef.current = { year: selectedYear, month: selectedMonth };

  useEffect(() => {
    if (!isItemModalOpen && !viewingRecord) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsItemModalOpen(false);
        setViewingRecord(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isItemModalOpen, viewingRecord]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return membersList.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
      );
    });
  }, [membersList, searchQuery, statusFilter]);

  // Select initial member automatically without locking out manual member switching
  useEffect(() => {
    if (
      initialMemberUid &&
      lastAppliedInitialUidRef.current !== initialMemberUid &&
      membersList.some((m) => m.uid === initialMemberUid)
    ) {
      lastAppliedInitialUidRef.current = initialMemberUid;
      setSelectedUid(initialMemberUid);
      return;
    }
    if (selectedUid && membersList.some((m) => m.uid === selectedUid)) {
      return;
    }
    const preferred =
      membersList.find((m) => m.uid !== currentUserUid && m.status === 'approved') ||
      membersList.find((m) => m.status === 'approved') ||
      membersList[0];
    if (preferred) {
      setSelectedUid(preferred.uid);
    }
  }, [initialMemberUid, membersList, selectedUid, currentUserUid]);

  const selectedMember = useMemo(
    () => membersList.find((m) => m.uid === selectedUid) || null,
    [membersList, selectedUid]
  );

  const loadSelectedMemberWorkspace = useCallback(
    async (member: MemberAccount) => {
      setLoadingWorkspace(true);
      setWorkspaceError(null);
      try {
        const snap = await fetchMemberWorkspaceForAdmin(member);
        setWorkspace(snap);
        const latestMonth = snap.months[0];
        if (latestMonth) {
          setSelectedYear(latestMonth.year);
          setSelectedMonth(latestMonth.month);
          const monthExps = snap.expensesMap[latestMonth.monthKey] || [];
          setDraftExpenses(monthExps.map((e) => ({ ...e })));
        } else {
          const { year, month } = selectedYearMonthRef.current;
          const curKey = getMonthKey(year, month);
          const monthExps = snap.expensesMap[curKey] || [];
          setDraftExpenses(monthExps.map((e) => ({ ...e })));
        }
        setHasUnsavedChanges(false);
      } catch (err) {
        console.error('Failed to load member expenses:', err);
        setWorkspaceError(
          err instanceof Error
            ? err.message
            : 'Unable to load this member’s cloud expenses.'
        );
      } finally {
        setLoadingWorkspace(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!selectedMember) {
      setWorkspace(null);
      setDraftExpenses([]);
      setHasUnsavedChanges(false);
      return;
    }
    void loadSelectedMemberWorkspace(selectedMember);
  }, [selectedMember?.uid, loadSelectedMemberWorkspace]);

  const activeMonthKey = getMonthKey(selectedYear, selectedMonth);

  const activeMonthState: PayrollMonthState = useMemo(() => {
    const existing = workspace?.months.find((m) => m.monthKey === activeMonthKey);
    if (existing) return existing;
    const base = workspace?.months[0];
    return createDefaultMonthState(
      selectedYear,
      selectedMonth,
      base?.dailyRate ?? 470,
      base?.employmentType ?? 'job_order'
    );
  }, [workspace, activeMonthKey, selectedYear, selectedMonth]);

  const handleSelectMonthYear = (nextYear: number, nextMonth: number) => {
    setSelectedYear(nextYear);
    setSelectedMonth(nextMonth);
    const nextKey = getMonthKey(nextYear, nextMonth);
    const nextExps = workspace?.expensesMap[nextKey] || [];
    setDraftExpenses(nextExps.map((e) => ({ ...e })));
    setHasUnsavedChanges(false);
  };

  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      handleSelectMonthYear(selectedYear - 1, 12);
    } else {
      handleSelectMonthYear(selectedYear, selectedMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      handleSelectMonthYear(selectedYear + 1, 1);
    } else {
      handleSelectMonthYear(selectedYear, selectedMonth + 1);
    }
  };

  const visibleDraftExpenses = useMemo(() => {
    if (selectedScope === 'quincenas') {
      return draftExpenses.filter((e) => e.assignedPayday !== 'katapusan');
    }
    if (selectedScope === 'katapusan') {
      return draftExpenses.filter((e) => e.assignedPayday !== 'quincenas');
    }
    return draftExpenses;
  }, [draftExpenses, selectedScope]);

  const calc = useMemo(() => {
    if (!workspace) {
      return calculateMonthlyBudget(
        activeMonthState,
        draftExpenses,
        {
          monthlySavingsAllocation: 2000,
          monthlyEmergencyAllocation: 1000,
        },
        {
          sss: { amount: 0, schedule: 'both' },
          philhealth: { amount: 0, schedule: 'both' },
          pagibig: { amount: 0, schedule: 'both' },
          loans: { amount: 0, schedule: 'both' },
          other: { amount: 0, schedule: 'both' },
        },
        []
      );
    }
    return calculateMonthlyBudget(
      activeMonthState,
      draftExpenses,
      workspace.savings,
      workspace.benefitsConfig,
      workspace.events
    );
  }, [activeMonthState, draftExpenses, workspace]);

  const scopedNet =
    selectedScope === 'quincenas'
      ? calc.quincenas.expectedNetSalary
      : selectedScope === 'katapusan'
      ? calc.katapusan.expectedNetSalary
      : calc.totalExpectedTakeHome;

  const scopedExpensesTotal =
    selectedScope === 'quincenas'
      ? calc.quincenas.totalExpenses
      : selectedScope === 'katapusan'
      ? calc.katapusan.totalExpenses
      : calc.totalMonthlyExpenses;

  const scopedSavingsTotal =
    selectedScope === 'quincenas'
      ? calc.quincenas.suggestedSavings + calc.quincenas.suggestedEmergencyFund
      : selectedScope === 'katapusan'
      ? calc.katapusan.suggestedSavings + calc.katapusan.suggestedEmergencyFund
      : calc.totalSuggestedSavings + calc.totalSuggestedEmergency;

  const scopedRemaining = scopedNet - scopedExpensesTotal - scopedSavingsTotal;

  const openAddExpenseModal = () => {
    setEditingItemId(null);
    setFormName('');
    setFormAmount('');
    setFormFreq('monthly');
    setFormPayday(defaultPaydayForScope(selectedScope));
    setFormCategory('Other');
    setIsItemModalOpen(true);
  };

  const openEditExpenseModal = (item: ExpenseItem) => {
    setEditingItemId(item.id);
    setFormName(item.name);
    setFormAmount(String(item.amount));
    setFormFreq(item.frequency);
    setFormPayday(item.assignedPayday);
    setFormCategory(item.category);
    setIsItemModalOpen(true);
  };

  const handleSaveExpenseItem = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formName.trim();
    const numericAmount = Number(formAmount);
    if (!cleanName || !Number.isFinite(numericAmount) || numericAmount < 0) {
      return;
    }

    if (editingItemId) {
      setDraftExpenses((prev) =>
        prev.map((item) =>
          item.id === editingItemId
            ? {
                ...item,
                name: cleanName,
                amount: numericAmount,
                frequency: formFreq,
                assignedPayday: formPayday,
                category: formCategory,
              }
            : item
        )
      );
    } else {
      const newItem: ExpenseItem = {
        id: `exp-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        name: cleanName,
        amount: numericAmount,
        frequency: formFreq,
        assignedPayday: formPayday,
        category: formCategory,
      };
      setDraftExpenses((prev) => [newItem, ...prev]);
    }
    setHasUnsavedChanges(true);
    setIsItemModalOpen(false);
  };

  const handleDeleteExpenseItem = (id: string) => {
    setDraftExpenses((prev) => prev.filter((item) => item.id !== id));
    setHasUnsavedChanges(true);
  };

  const handleSaveMemberExpensesToCloud = async () => {
    if (!selectedMember || !workspace) return;
    setSavingChanges(true);
    setWorkspaceError(null);
    try {
      const cleanedExpenses = dedupeExpenseItems(draftExpenses);
      const nextMonthState: PayrollMonthState = {
        ...activeMonthState,
        budgetGenerated: true,
      };

      const recomputed = calculateMonthlyBudget(
        nextMonthState,
        cleanedExpenses,
        workspace.savings,
        workspace.benefitsConfig,
        workspace.events
      );

      const daysInMonth = getDaysInMonth(selectedYear, selectedMonth);
      const mLabel = `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`;
      const sLabel =
        selectedScope === 'quincenas'
          ? 'Quincenas (1–15)'
          : selectedScope === 'katapusan'
          ? `Katapusan (16–${daysInMonth})`
          : `Whole Date (1–${daysInMonth})`;

      const scopedGross =
        selectedScope === 'quincenas'
          ? recomputed.quincenas.grossSalary
          : selectedScope === 'katapusan'
          ? recomputed.katapusan.grossSalary
          : recomputed.totalGrossSalary;
      const scopedDed =
        selectedScope === 'quincenas'
          ? recomputed.quincenas.deductionsShare
          : selectedScope === 'katapusan'
          ? recomputed.katapusan.deductionsShare
          : recomputed.totalDeductions;
      const scopedNetVal =
        selectedScope === 'quincenas'
          ? recomputed.quincenas.expectedNetSalary
          : selectedScope === 'katapusan'
          ? recomputed.katapusan.expectedNetSalary
          : recomputed.totalExpectedTakeHome;
      const scopedExpVal =
        selectedScope === 'quincenas'
          ? recomputed.quincenas.totalExpenses
          : selectedScope === 'katapusan'
          ? recomputed.katapusan.totalExpenses
          : recomputed.totalMonthlyExpenses;
      const scopedSavVal =
        selectedScope === 'quincenas'
          ? recomputed.quincenas.suggestedSavings
          : selectedScope === 'katapusan'
          ? recomputed.katapusan.suggestedSavings
          : recomputed.totalSuggestedSavings;
      const scopedEmgVal =
        selectedScope === 'quincenas'
          ? recomputed.quincenas.suggestedEmergencyFund
          : selectedScope === 'katapusan'
          ? recomputed.katapusan.suggestedEmergencyFund
          : recomputed.totalSuggestedEmergency;

      const scopedItems =
        selectedScope === 'quincenas'
          ? cleanedExpenses.filter((e) => e.assignedPayday !== 'katapusan')
          : selectedScope === 'katapusan'
          ? cleanedExpenses.filter((e) => e.assignedPayday !== 'quincenas')
          : cleanedExpenses;

      const budgetRecord: GeneratedBudgetRecord = {
        id: `${activeMonthKey}__${selectedScope}`,
        monthKey: activeMonthKey,
        monthLabel: mLabel,
        scope: selectedScope,
        scopeLabel: sLabel,
        employmentType: recomputed.employmentType,
        dailyRate: nextMonthState.dailyRate,
        quincenasDays: recomputed.quincenas.workingDays,
        quincenasNet: recomputed.quincenas.expectedNetSalary,
        quincenasExpenses: recomputed.quincenas.totalExpenses,
        katapusanDays: recomputed.katapusan.workingDays,
        katapusanNet: recomputed.katapusan.expectedNetSalary,
        katapusanExpenses: recomputed.katapusan.totalExpenses,
        wholeDays: recomputed.totalWorkingDays,
        wholeNet: recomputed.totalExpectedTakeHome,
        wholeExpenses: recomputed.totalMonthlyExpenses,
        grossPay: scopedGross,
        deductions: scopedDed,
        otPay:
          selectedScope === 'quincenas'
            ? recomputed.quincenas.otSalary
            : selectedScope === 'katapusan'
            ? recomputed.katapusan.otSalary
            : recomputed.totalOtEarnings,
        obPay:
          selectedScope === 'quincenas'
            ? recomputed.quincenas.obSalary
            : selectedScope === 'katapusan'
            ? recomputed.katapusan.obSalary
            : recomputed.totalObEarnings,
        gratuityPay:
          selectedScope === 'quincenas'
            ? recomputed.quincenas.gratuityPay
            : selectedScope === 'katapusan'
            ? recomputed.katapusan.gratuityPay
            : recomputed.totalGratuityPay,
        savingsFund: scopedSavVal,
        emergencyFund: scopedEmgVal,
        finalRemainingBalance:
          scopedNetVal - scopedExpVal - scopedSavVal - scopedEmgVal,
        expenseCount: scopedItems.length,
        expenseItems: scopedItems,
        suggestedSavings: scopedSavVal,
        generatedAtIso: new Date().toISOString(),
      };

      await saveMemberExpensesForAdmin({
        member: selectedMember,
        profileExisted: workspace.profileExisted,
        savings: workspace.savings,
        benefitsConfig: workspace.benefitsConfig,
        monthState: nextMonthState,
        monthExpenses: cleanedExpenses,
        budgetRecord,
      });

      setWorkspace((prev) => {
        if (!prev) return prev;
        const otherMonths = prev.months.filter(
          (m) => m.monthKey !== nextMonthState.monthKey
        );
        const updatedMonths = [nextMonthState, ...otherMonths].sort((a, b) =>
          b.monthKey.localeCompare(a.monthKey)
        );
        const updatedBudgets = [
          budgetRecord,
          ...prev.generatedBudgets.filter((b) => b.id !== budgetRecord.id),
        ];
        return {
          ...prev,
          profileExisted: true,
          months: updatedMonths,
          expensesMap: {
            ...prev.expensesMap,
            [activeMonthKey]: cleanedExpenses,
          },
          generatedBudgets: updatedBudgets,
        };
      });

      setDraftExpenses(cleanedExpenses);
      setHasUnsavedChanges(false);

      if (selectedMember.uid === currentUserUid && onEditedOwnMonthExpenses) {
        onEditedOwnMonthExpenses(nextMonthState, cleanedExpenses, budgetRecord);
      }

      onNotify(
        `Saved ${selectedMember.fullName}'s expenses for ${mLabel} (${SCOPE_LABELS[selectedScope]})`
      );
    } catch (err) {
      console.error('Failed saving member expenses:', err);
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to save member expenses.'
      );
    } finally {
      setSavingChanges(false);
    }
  };

  const handleDeleteMemberBudgetRecord = async (budgetId: string) => {
    if (!selectedMember) return;
    try {
      await deleteCloudGeneratedBudget(selectedMember.uid, budgetId);
      setWorkspace((prev) =>
        prev
          ? {
              ...prev,
              generatedBudgets: prev.generatedBudgets.filter(
                (b) => b.id !== budgetId
              ),
            }
          : prev
      );
      onNotify('Deleted member budget snapshot');
    } catch (err) {
      console.error('Failed deleting member budget:', err);
      onNotify('Could not delete member budget snapshot');
    }
  };

  const yearOptions = useMemo(() => {
    const base = new Set<number>([now.getFullYear(), selectedYear]);
    workspace?.months.forEach((m) => base.add(m.year));
    return Array.from(base).sort((a, b) => b - a);
  }, [workspace?.months, selectedYear]);

  const monthLabel = `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl overflow-hidden border border-[#b9d4ff] bg-white shadow-sm">
        <div className="royal-hero-panel text-white p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-100">
              <ShieldCheck className="w-4 h-4 text-[#fde047] shrink-0" />
              <span>Admin Private Oversight · Individual Member Isolation</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white [text-wrap:balance]">
              Member Expenses View & Editor
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
              Every member’s data stays isolated to their own account. Select a member below to inspect or update their monthly expenses.
            </p>
          </div>

          <button
            type="button"
            onClick={async () => {
              await onRefreshMembers();
              if (selectedMember) {
                await loadSelectedMemberWorkspace(selectedMember);
              }
            }}
            disabled={loadingWorkspace}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-[#0b4aa3] bg-white hover:bg-blue-50 rounded-xl transition-colors whitespace-nowrap shrink-0 self-start sm:self-center disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loadingWorkspace ? 'animate-spin' : ''}`}
            />
            Refresh Data
          </button>
        </div>
      </div>

      {/* Main Responsive Split: Sticky Sidebar on Wide Desktop (xl+), Clean Top Selector on Tablet/Laptop */}
      <div className="flex flex-col xl:flex-row gap-6 items-start">
        {/* Left Directory Panel */}
        <aside className="w-full xl:w-[300px] xl:shrink-0 xl:sticky xl:top-20 glass-panel rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Users className="w-4 h-4 text-[#1262d6] shrink-0" />
              <h2 className="text-sm font-bold text-slate-900 truncate">
                Members ({membersList.length})
              </h2>
            </div>
            <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
              {filteredMembers.length} shown
            </span>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or email..."
              className="w-full h-10 pl-9 pr-3 text-xs rounded-xl border border-blue-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Status Filter Buttons */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 border border-slate-200/70 rounded-xl">
            {(
              [
                ['all', 'All'],
                ['approved', 'Approved'],
                ['pending', 'Pending'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`py-1.5 px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  statusFilter === key
                    ? 'bg-white text-[#0b4aa3] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Member List (Grid on medium widths, vertical list on xl sidebar) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2 max-h-[260px] xl:max-h-[460px] overflow-y-auto pr-0.5">
            {filteredMembers.length === 0 ? (
              <div className="sm:col-span-2 xl:col-span-1 py-8 text-center text-xs text-slate-500">
                No matching members found.
              </div>
            ) : (
              filteredMembers.map((member) => {
                const isSelected = member.uid === selectedUid;
                return (
                  <button
                    key={member.uid}
                    type="button"
                    onClick={() => setSelectedUid(member.uid)}
                    className={`w-full text-left px-3.5 py-3 rounded-xl border transition-colors flex items-center gap-3 ${
                      isSelected
                        ? 'bg-blue-50/90 border-[#1262d6] ring-1 ring-[#1262d6]/20'
                        : 'bg-white border-slate-200/90 hover:border-blue-300 hover:bg-blue-50/40'
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-lg text-xs font-extrabold flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#1262d6] text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {getInitials(member.fullName)}
                    </span>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {member.fullName || 'Unnamed Member'}
                        </span>
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            member.status === 'approved'
                              ? 'text-emerald-700'
                              : member.status === 'rejected'
                              ? 'text-rose-600'
                              : 'text-amber-700'
                          }`}
                        >
                          {member.status === 'approved'
                            ? 'Approved'
                            : member.status === 'rejected'
                            ? 'Declined'
                            : 'Pending'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {member.email}
                        {member.role === 'admin' ? ' · Admin' : ''}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Member Expenses Workspace */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          {!selectedMember ? (
            <div className="glass-panel rounded-2xl p-10 text-center space-y-2.5 shadow-sm">
              <UserCheck className="w-8 h-8 text-blue-600 mx-auto" />
              <h3 className="text-base font-bold text-slate-900">
                Select a Member
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Choose any member from the directory to view and edit their monthly payroll expenses.
              </p>
            </div>
          ) : (
            <>
              {/* Member Header + Period Controls + KPI Strip */}
              <section className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
                {/* Identity & Primary Actions */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0b4aa3] to-[#1e81f4] text-white font-display font-extrabold text-sm flex items-center justify-center shrink-0">
                      {getInitials(selectedMember.fullName)}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">
                        {selectedMember.fullName}
                      </h2>
                      <p className="text-xs text-slate-500 truncate">
                        {selectedMember.email}
                        {selectedMember.birthday
                          ? ` · Birthday ${selectedMember.birthday}`
                          : ''}
                        {' · '}
                        {EMPLOYMENT_TYPE_LABELS[activeMonthState.employmentType] || 'Job Order'}
                        {' · '}
                        <span className="font-mono tabular-nums font-semibold text-slate-700">
                          {formatPeso(activeMonthState.dailyRate)}/day
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={openAddExpenseModal}
                      disabled={loadingWorkspace}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-[#1262d6] hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <Plus className="w-4 h-4" />
                      Add Expense
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveMemberExpensesToCloud}
                      disabled={savingChanges || loadingWorkspace}
                      className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                        hasUnsavedChanges
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                          : 'bg-white border border-blue-200 text-[#0b4aa3] hover:bg-blue-50'
                      } disabled:opacity-50`}
                    >
                      <Save className="w-4 h-4" />
                      {savingChanges
                        ? 'Saving...'
                        : hasUnsavedChanges
                        ? 'Save Changes'
                        : 'Save & Update Budget'}
                    </button>
                  </div>
                </div>

                {/* Divider */}
                <div className="border-t border-blue-100" />

                {/* Month/Year Stepper + Payday Scope Filter Bar */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePrevMonth}
                      aria-label="Previous month"
                      className="w-9 h-9 inline-flex items-center justify-center rounded-xl border border-blue-200 bg-white hover:bg-blue-50 text-slate-700 transition-colors shrink-0"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <select
                      aria-label="Select month"
                      value={selectedMonth}
                      onChange={(e) =>
                        handleSelectMonthYear(selectedYear, Number(e.target.value))
                      }
                      className="h-9 px-3 text-xs font-semibold rounded-xl border border-blue-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {MONTH_NAMES.map((name, idx) => (
                        <option key={name} value={idx + 1}>
                          {name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Select year"
                      value={selectedYear}
                      onChange={(e) =>
                        handleSelectMonthYear(Number(e.target.value), selectedMonth)
                      }
                      className="h-9 px-3 text-xs font-semibold rounded-xl border border-blue-200 bg-white text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {yearOptions.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleNextMonth}
                      aria-label="Next month"
                      className="w-9 h-9 inline-flex items-center justify-center rounded-xl border border-blue-200 bg-white hover:bg-blue-50 text-slate-700 transition-colors shrink-0"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Scope Tabs */}
                  <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200/70 rounded-xl w-full md:w-auto">
                    {(
                      [
                        ['whole_month', 'Whole', 'Whole Month'],
                        ['quincenas', 'Quincenas', 'Quincenas (1–15)'],
                        ['katapusan', 'Katapusan', 'Katapusan (16–End)'],
                      ] as const
                    ).map(([key, shortLabel, fullLabel]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedScope(key)}
                        className={`px-2 sm:px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap text-center truncate ${
                          selectedScope === key
                            ? 'bg-white text-[#0b4aa3] shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <span className="sm:hidden">{shortLabel}</span>
                        <span className="hidden sm:inline">{fullLabel}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {workspaceError && (
                  <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{workspaceError}</span>
                  </div>
                )}

                {hasUnsavedChanges && (
                  <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-3">
                    <span>
                      Unsaved edits for <strong>{selectedMember.fullName}</strong> ({monthLabel}).
                    </span>
                    <button
                      type="button"
                      onClick={handleSaveMemberExpensesToCloud}
                      disabled={savingChanges}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs whitespace-nowrap transition-colors"
                    >
                      {savingChanges ? 'Saving...' : 'Save Now'}
                    </button>
                  </div>
                )}

                {/* Unified 4-Metric Hairline Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 border border-blue-100 rounded-xl overflow-hidden bg-slate-50/70 divide-y lg:divide-y-0 lg:divide-x divide-blue-100">
                  <div className="px-4 py-3.5 space-y-1 border-r border-blue-100 lg:border-r-0">
                    <span className="text-xs text-slate-500 block">
                      Expected Net Pay
                    </span>
                    <span className="font-mono tabular-nums font-bold text-base sm:text-lg text-slate-900 block">
                      {formatPeso(scopedNet)}
                    </span>
                  </div>
                  <div className="px-4 py-3.5 space-y-1">
                    <span className="text-xs text-slate-500 block">
                      Scoped Expenses
                    </span>
                    <span className="font-mono tabular-nums font-bold text-base sm:text-lg text-orange-700 block">
                      {formatPeso(scopedExpensesTotal)}
                    </span>
                  </div>
                  <div className="px-4 py-3.5 space-y-1 border-r border-blue-100 lg:border-r-0">
                    <span className="text-xs text-slate-500 block">
                      Savings & Emergency
                    </span>
                    <span className="font-mono tabular-nums font-bold text-base sm:text-lg text-emerald-700 block">
                      {formatPeso(scopedSavingsTotal)}
                    </span>
                  </div>
                  <div className="px-4 py-3.5 space-y-1 bg-[#0b4aa3] text-white">
                    <span className="text-xs text-blue-100 block">
                      Remaining Balance
                    </span>
                    <span className="font-mono tabular-nums font-bold text-base sm:text-lg text-white block">
                      {formatPeso(scopedRemaining)}
                    </span>
                  </div>
                </div>
              </section>

              {/* Member Expenses Ledger */}
              <section className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-1">
                  <div className="space-y-0.5">
                    <h3 className="text-base font-bold text-slate-900">
                      {monthLabel} Expenses
                    </h3>
                    <p className="text-xs text-slate-500">
                      {SCOPE_LABELS[selectedScope]} · {visibleDraftExpenses.length}{' '}
                      {visibleDraftExpenses.length === 1 ? 'item' : 'items'}
                    </p>
                  </div>
                  {visibleDraftExpenses.length > 0 && (
                    <button
                      type="button"
                      onClick={openAddExpenseModal}
                      disabled={loadingWorkspace}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1262d6] bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors whitespace-nowrap self-start sm:self-center"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Item
                    </button>
                  )}
                </div>

                {loadingWorkspace ? (
                  <div className="space-y-2.5 py-2">
                    {[1, 2, 3, 4].map((row) => (
                      <div
                        key={row}
                        className="h-12 rounded-xl bg-slate-100 animate-pulse"
                      />
                    ))}
                  </div>
                ) : visibleDraftExpenses.length === 0 ? (
                  <div className="py-12 px-4 text-center space-y-3 border border-dashed border-blue-200 rounded-xl bg-blue-50/30">
                    <Calculator className="w-8 h-8 text-blue-500 mx-auto" />
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-slate-800">
                        No expenses for {monthLabel} ({SCOPE_LABELS[selectedScope]})
                      </p>
                      <p className="text-xs text-slate-500 max-w-md mx-auto">
                        Add an expense item to build or update {selectedMember.fullName}’s monthly budget.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openAddExpenseModal}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-[#1262d6] hover:bg-blue-700 rounded-xl transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      Add First Expense
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Desktop / Tablet Clean 5-Column Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="py-3 pr-4 font-semibold">Expense & Category</th>
                            <th className="py-3 px-3 font-semibold whitespace-nowrap">
                              Frequency
                            </th>
                            <th className="py-3 px-3 font-semibold whitespace-nowrap">
                              Payday Coverage
                            </th>
                            <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">
                              Base Rate
                            </th>
                            <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">
                              Period Total
                            </th>
                            <th className="py-3 pl-3 font-semibold text-right whitespace-nowrap">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {visibleDraftExpenses.map((item) => {
                            const qShare = computeExpensePeriodShare(
                              item,
                              'quincenas',
                              calc.quincenas.workingDays,
                              calc.katapusan.workingDays
                            );
                            const kShare = computeExpensePeriodShare(
                              item,
                              'katapusan',
                              calc.quincenas.workingDays,
                              calc.katapusan.workingDays
                            );
                            const periodCost =
                              selectedScope === 'quincenas'
                                ? qShare
                                : selectedScope === 'katapusan'
                                ? kShare
                                : qShare + kShare;

                            return (
                              <tr
                                key={item.id}
                                className="hover:bg-blue-50/40 transition-colors"
                              >
                                <td className="py-3.5 pr-4">
                                  <div className="flex items-center gap-3 min-w-0">
                                    {renderCategoryIcon(item.category)}
                                    <div className="min-w-0">
                                      <div className="font-semibold text-slate-900 truncate">
                                        {item.name}
                                      </div>
                                      <div className="text-[11px] text-slate-500 truncate">
                                        {item.category}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">
                                  {FREQUENCY_LABELS[item.frequency] || item.frequency}
                                </td>
                                <td className="py-3.5 px-3 text-slate-700 whitespace-nowrap">
                                  {item.assignedPayday === 'split'
                                    ? 'Split 50/50'
                                    : item.assignedPayday === 'quincenas'
                                    ? 'Quincenas (15th)'
                                    : 'Katapusan (30th)'}
                                </td>
                                <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                  {formatPeso(item.amount)}
                                </td>
                                <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                                  {formatPeso(periodCost)}
                                </td>
                                <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => openEditExpenseModal(item)}
                                      title="Edit expense"
                                      aria-label={`Edit ${item.name}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-blue-700 hover:bg-blue-100 transition-colors"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteExpenseItem(item.id)}
                                      title="Delete expense"
                                      aria-label={`Delete ${item.name}`}
                                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100 transition-colors"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr className="border-t-2 border-slate-200 bg-slate-50/70">
                            <td
                              colSpan={4}
                              className="py-3 px-3 text-right text-xs font-bold text-slate-700"
                            >
                              Total {SCOPE_LABELS[selectedScope]} Expenses
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-sm font-extrabold text-orange-700 whitespace-nowrap">
                              {formatPeso(scopedExpensesTotal)}
                            </td>
                            <td />
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    {/* Mobile Clean Hairline List */}
                    <div className="md:hidden divide-y divide-slate-100 border-t border-slate-100">
                      {visibleDraftExpenses.map((item) => {
                        const qShare = computeExpensePeriodShare(
                          item,
                          'quincenas',
                          calc.quincenas.workingDays,
                          calc.katapusan.workingDays
                        );
                        const kShare = computeExpensePeriodShare(
                          item,
                          'katapusan',
                          calc.quincenas.workingDays,
                          calc.katapusan.workingDays
                        );
                        const periodCost =
                          selectedScope === 'quincenas'
                            ? qShare
                            : selectedScope === 'katapusan'
                            ? kShare
                            : qShare + kShare;

                        return (
                          <div
                            key={item.id}
                            className="py-3.5 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {renderCategoryIcon(item.category)}
                              <div className="min-w-0 space-y-0.5">
                                <div className="text-xs font-bold text-slate-900 truncate">
                                  {item.name}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {item.category} · {FREQUENCY_LABELS[item.frequency] || item.frequency} ·{' '}
                                  {item.assignedPayday === 'split'
                                    ? 'Split 50/50'
                                    : item.assignedPayday === 'quincenas'
                                    ? '15th'
                                    : '30th'}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <div className="text-right">
                                <div className="font-mono tabular-nums text-xs font-bold text-slate-900">
                                  {formatPeso(periodCost)}
                                </div>
                                <div className="font-mono tabular-nums text-[10px] text-slate-500">
                                  base {formatPeso(item.amount)}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => openEditExpenseModal(item)}
                                aria-label={`Edit ${item.name}`}
                                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-blue-700 hover:bg-blue-100 transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteExpenseItem(item.id)}
                                aria-label={`Delete ${item.name}`}
                                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-100 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      <div className="pt-3.5 flex items-center justify-between text-xs font-bold">
                        <span className="text-slate-700">
                          Total {SCOPE_LABELS[selectedScope]}
                        </span>
                        <span className="font-mono tabular-nums text-sm font-extrabold text-orange-700">
                          {formatPeso(scopedExpensesTotal)}
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </section>

              {/* Saved Budget Receipts History */}
              <section className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#1262d6] shrink-0" />
                    <h3 className="text-base font-bold text-slate-900">
                      Saved Budget Receipts ({workspace?.generatedBudgets.length ?? 0})
                    </h3>
                  </div>
                </div>

                {!workspace || workspace.generatedBudgets.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    No generated budget snapshots saved yet for {selectedMember.fullName}. Click “Save & Update Budget” above to save one.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[600px] text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-3 pr-4 font-semibold">Month</th>
                          <th className="py-3 px-3 font-semibold">Scope</th>
                          <th className="py-3 px-3 font-semibold text-right">
                            Net Pay
                          </th>
                          <th className="py-3 px-3 font-semibold text-right">
                            Expenses
                          </th>
                          <th className="py-3 px-3 font-semibold text-right">
                            Remaining
                          </th>
                          <th className="py-3 pl-3 font-semibold text-right">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {workspace.generatedBudgets.map((rec) => {
                          const net =
                            rec.scope === 'quincenas'
                              ? rec.quincenasNet
                              : rec.scope === 'katapusan'
                              ? rec.katapusanNet
                              : rec.wholeNet;
                          const exp =
                            rec.scope === 'quincenas'
                              ? rec.quincenasExpenses
                              : rec.scope === 'katapusan'
                              ? rec.katapusanExpenses
                              : rec.wholeExpenses;
                          const rem =
                            rec.finalRemainingBalance ??
                            net -
                              exp -
                              (rec.savingsFund ?? rec.suggestedSavings ?? 0) -
                              (rec.emergencyFund ?? 0);

                          return (
                            <tr
                              key={rec.id}
                              className="hover:bg-blue-50/40 transition-colors"
                            >
                              <td className="py-3.5 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                                {rec.monthLabel}
                              </td>
                              <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">
                                {rec.scopeLabel}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                                {formatPeso(net)}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono tabular-nums text-orange-700 font-semibold whitespace-nowrap">
                                {formatPeso(exp)}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-bold whitespace-nowrap">
                                {formatPeso(rem)}
                              </td>
                              <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const [yStr, mStr] = rec.monthKey.split('-');
                                      setSelectedYear(Number(yStr));
                                      setSelectedMonth(Number(mStr));
                                      setSelectedScope(rec.scope);
                                      setDraftExpenses(
                                        (
                                          workspace.expensesMap[rec.monthKey] ||
                                          rec.expenseItems ||
                                          []
                                        ).map((e) => ({ ...e }))
                                      );
                                      setHasUnsavedChanges(false);
                                    }}
                                    className="px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
                                  >
                                    Load Month
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setViewingRecord(rec)}
                                    title="View receipt"
                                    aria-label={`View receipt for ${rec.monthLabel}`}
                                    className="w-8 h-8 inline-flex items-center justify-center text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteMemberBudgetRecord(rec.id)
                                    }
                                    title="Delete receipt"
                                    aria-label={`Delete receipt for ${rec.monthLabel}`}
                                    className="w-8 h-8 inline-flex items-center justify-center text-rose-600 hover:bg-rose-100 rounded-lg transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>

      {/* Add / Edit Expense Item Modal */}
      {isItemModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-expense-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-blue-200 shadow-2xl overflow-hidden">
            <div className="royal-header-bar text-white px-5 py-4 flex items-center justify-between gap-3">
              <h3
                id="admin-expense-modal-title"
                className="text-sm font-bold text-white truncate"
              >
                {editingItemId
                  ? `Edit Expense · ${selectedMember?.fullName}`
                  : `Add Expense · ${selectedMember?.fullName}`}
              </h3>
              <button
                type="button"
                onClick={() => setIsItemModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 inline-flex items-center justify-center text-white/80 hover:text-white hover:bg-white/15 rounded-lg transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveExpenseItem} className="p-5 sm:p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 block">
                  Expense Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g., Groceries, Rent, Transportation"
                  className="w-full h-10 px-3 text-xs rounded-xl border border-blue-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">
                    Amount (₱)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-10 px-3 text-xs font-mono rounded-xl border border-blue-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">
                    Frequency
                  </label>
                  <select
                    value={formFreq}
                    onChange={(e) =>
                      setFormFreq(e.target.value as ExpenseFrequency)
                    }
                    className="w-full h-10 px-3 text-xs rounded-xl border border-blue-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="quincenal">Per Payday (Quincenal)</option>
                    <option value="weekly">Weekly</option>
                    <option value="daily">Daily (Working Days)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">
                    Payday Coverage
                  </label>
                  <select
                    value={formPayday}
                    onChange={(e) =>
                      setFormPayday(e.target.value as PaydayAssignment)
                    }
                    className="w-full h-10 px-3 text-xs rounded-xl border border-blue-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="quincenas">Quincenas (15th)</option>
                    <option value="katapusan">Katapusan (30th)</option>
                    <option value="split">Split 50/50 (Both)</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">
                    Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full h-10 px-3 text-xs rounded-xl border border-blue-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsItemModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-[#1262d6] hover:bg-blue-700 rounded-xl transition-colors"
                >
                  {editingItemId ? 'Update Item' : 'Add Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Preview Modal for Selected Member */}
      {viewingRecord && workspace && selectedMember && (() => {
        const [vY, vM] = viewingRecord.monthKey.split('-');
        const vMonthState =
          workspace.months.find(
            (m) => m.monthKey === viewingRecord.monthKey
          ) ||
          createDefaultMonthState(
            Number(vY) || selectedYear,
            Number(vM) || selectedMonth,
            viewingRecord.dailyRate || activeMonthState.dailyRate,
            viewingRecord.employmentType || activeMonthState.employmentType
          );
        const vExpenses =
          workspace.expensesMap[viewingRecord.monthKey] ||
          viewingRecord.expenseItems ||
          [];
        const vCalc = calculateMonthlyBudget(
          vMonthState,
          vExpenses,
          workspace.savings,
          workspace.benefitsConfig,
          workspace.events
        );
        return (
          <ReceiptModal
            isOpen={Boolean(viewingRecord)}
            onClose={() => setViewingRecord(null)}
            monthState={vMonthState}
            calc={vCalc}
            savings={workspace.savings}
            payrollScope={viewingRecord.scope}
            employeeName={selectedMember.fullName}
            generatedAtIso={viewingRecord.generatedAtIso}
            generatedBudgets={workspace.generatedBudgets}
            expenses={vExpenses}
            benefitsConfig={workspace.benefitsConfig}
            importantEvents={workspace.events}
          />
        );
      })()}
    </div>
  );
};
