import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Car,
  ChevronLeft,
  ChevronRight,
  Eye,
  FilePlus2,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Save,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Tag,
  Trash2,
  Users,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import {
  ExpenseFrequency,
  ExpenseItem,
  GeneratedBudgetRecord,
  GlobalBenefitsConfig,
  ImportantEvent,
  PaydayAssignment,
  PayrollMonthState,
  PayrollScope,
  UserSavingsProfile,
} from '../types/payroll';
import {
  calculateMonthlyBudget,
  computeExpensePeriodShare,
  createDefaultMonthState,
  DEFAULT_EXPENSES,
  EMPLOYMENT_TYPE_LABELS,
  formatPeso,
  getDaysInMonth,
  getMonthKey,
  MONTH_NAMES,
} from '../utils/payrollEngine';
import { loadLocalMonth, loadLocalMonthExpenses } from '../utils/storageSync';
import { ReceiptModal } from './ReceiptModal';

interface ExpensePlannerProps {
  expenses: ExpenseItem[];
  monthState: PayrollMonthState;
  savings: UserSavingsProfile;
  benefitsConfig: GlobalBenefitsConfig;
  importantEvents: ImportantEvent[];
  generatedBudgets: GeneratedBudgetRecord[];
  payrollScope: PayrollScope;
  onSaveAndGenerateMonth: (
    targetYear: number,
    targetMonth: number,
    targetScope: PayrollScope,
    monthExpenses: ExpenseItem[]
  ) => void;
  onDeleteGeneratedBudget: (id: string) => void;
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
  quincenas: 'Quincenas',
  katapusan: 'Katapusan',
};

const defaultPaydayForScope = (scope: PayrollScope): PaydayAssignment => {
  if (scope === 'katapusan') return 'katapusan';
  if (scope === 'whole_month') return 'split';
  return 'quincenas';
};

const renderCategoryBadge = (category: string) => {
  switch (category) {
    case 'Transportation':
      return (
        <span className="w-7 h-7 rounded-lg bg-blue-50 text-[#1262d6] border border-blue-200 flex items-center justify-center shrink-0">
          <Car className="w-3.5 h-3.5" />
        </span>
      );
    case 'Food':
      return (
        <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center shrink-0">
          <Utensils className="w-3.5 h-3.5" />
        </span>
      );
    case 'Utilities':
      return (
        <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
          <Zap className="w-3.5 h-3.5" />
        </span>
      );
    case 'Household':
      return (
        <span className="w-7 h-7 rounded-lg bg-cyan-50 text-cyan-600 border border-cyan-200 flex items-center justify-center shrink-0">
          <ShoppingCart className="w-3.5 h-3.5" />
        </span>
      );
    case 'Personal':
      return (
        <span className="w-7 h-7 rounded-lg bg-violet-50 text-violet-600 border border-violet-200 flex items-center justify-center shrink-0">
          <Smartphone className="w-3.5 h-3.5" />
        </span>
      );
    case 'Family':
      return (
        <span className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 border border-sky-200 flex items-center justify-center shrink-0">
          <Users className="w-3.5 h-3.5" />
        </span>
      );
    case 'Savings & Reserve':
      return (
        <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-3.5 h-3.5" />
        </span>
      );
    default:
      return (
        <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 border border-slate-200 flex items-center justify-center shrink-0">
          <Tag className="w-3.5 h-3.5" />
        </span>
      );
  }
};

export const ExpensePlanner: React.FC<ExpensePlannerProps> = ({
  expenses,
  monthState,
  savings,
  benefitsConfig,
  importantEvents,
  generatedBudgets,
  payrollScope,
  onSaveAndGenerateMonth,
  onDeleteGeneratedBudget,
}) => {
  // Pop-up modal state (form is hidden by default)
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isEditingEntry, setIsEditingEntry] = useState(false);
  const [modalYear, setModalYear] = useState<number>(monthState.year);
  const [modalMonth, setModalMonth] = useState<number>(monthState.month);
  const [modalScope, setModalScope] = useState<PayrollScope>(payrollScope);
  const [draftExpenses, setDraftExpenses] = useState<ExpenseItem[]>([]);

  // Inline item builder state inside modal
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formFreq, setFormFreq] = useState<ExpenseFrequency>('monthly');
  const [formPayday, setFormPayday] = useState<PaydayAssignment>('quincenas');
  const [formCategory, setFormCategory] = useState('Other');

  // View details modal state
  const [viewingRecord, setViewingRecord] =
    useState<GeneratedBudgetRecord | null>(null);

  // Table filter & scroll ref
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | PayrollScope>('all');
  const tableScrollRef = useRef<HTMLDivElement | null>(null);

  // Close open modals on Escape
  useEffect(() => {
    if (!isFormModalOpen && !viewingRecord) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFormModalOpen(false);
        setViewingRecord(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFormModalOpen, viewingRecord]);

  const resetItemInputs = (targetScope: PayrollScope = modalScope) => {
    setEditingItemId(null);
    setFormName('');
    setFormAmount('');
    setFormFreq('monthly');
    setFormPayday(defaultPaydayForScope(targetScope));
    setFormCategory('Other');
  };

  const resolveExpensesForMonth = (year: number, month: number): ExpenseItem[] => {
    const key = getMonthKey(year, month);
    if (key === monthState.monthKey) {
      return expenses.map((e) => ({ ...e }));
    }
    const stored = loadLocalMonthExpenses(key);
    return stored ? stored.map((e) => ({ ...e })) : [];
  };

  const handleOpenAddModal = () => {
    setIsEditingEntry(false);
    setModalYear(monthState.year);
    setModalMonth(monthState.month);
    setModalScope(payrollScope);
    setDraftExpenses(resolveExpensesForMonth(monthState.year, monthState.month));
    resetItemInputs(payrollScope);
    setIsFormModalOpen(true);
  };

  const handleOpenEditModal = (rec: GeneratedBudgetRecord) => {
    const [yStr, mStr] = rec.monthKey.split('-');
    const recYear = Number(yStr) || monthState.year;
    const recMonth = Number(mStr) || monthState.month;
    const storedMonthExpenses = loadLocalMonthExpenses(rec.monthKey);
    const initialItems =
      rec.expenseItems && rec.expenseItems.length > 0
        ? rec.expenseItems.map((e) => ({ ...e }))
        : storedMonthExpenses
        ? storedMonthExpenses.map((e) => ({ ...e }))
        : rec.monthKey === monthState.monthKey
        ? expenses.map((e) => ({ ...e }))
        : [];

    setIsEditingEntry(true);
    setModalYear(recYear);
    setModalMonth(recMonth);
    setModalScope(rec.scope);
    setDraftExpenses(initialItems);
    resetItemInputs(rec.scope);
    setViewingRecord(null);
    setIsFormModalOpen(true);
  };

  // Switching Month or Year inside the modal loads that month's own expenses (or BLANK [] if none)
  const handleModalMonthYearChange = (nextYear: number, nextMonth: number) => {
    setModalYear(nextYear);
    setModalMonth(nextMonth);
    setDraftExpenses(resolveExpensesForMonth(nextYear, nextMonth));
    resetItemInputs(modalScope);
  };

  const handleModalScopeChange = (nextScope: PayrollScope) => {
    setModalScope(nextScope);
    setFormPayday(defaultPaydayForScope(nextScope));
  };

  const handleEditDraftItem = (item: ExpenseItem) => {
    setEditingItemId(item.id);
    setFormName(item.name);
    setFormAmount(String(item.amount));
    setFormFreq(item.frequency);
    setFormPayday(item.assignedPayday);
    setFormCategory(item.category);
  };

  const handleAddOrUpdateDraftItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    const cleanName = formName.trim().slice(0, 100);
    const cleanAmount = Math.max(0, Number(formAmount) || 0);

    if (editingItemId) {
      setDraftExpenses((prev) =>
        prev.map((item) =>
          item.id === editingItemId
            ? {
                ...item,
                name: cleanName,
                amount: cleanAmount,
                frequency: formFreq,
                assignedPayday: formPayday,
                category: formCategory,
              }
            : item
        )
      );
      resetItemInputs();
      return;
    }

    const newItem: ExpenseItem = {
      id: `exp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      amount: cleanAmount,
      frequency: formFreq,
      assignedPayday: formPayday,
      category: formCategory,
    };
    setDraftExpenses((prev) => [...prev, newItem]);
    resetItemInputs();
  };

  const handleRemoveDraftItem = (id: string) => {
    setDraftExpenses((prev) => prev.filter((item) => item.id !== id));
    if (editingItemId === id) {
      resetItemInputs();
    }
  };

  const handleLoadSampleDraftItems = () => {
    setDraftExpenses(
      DEFAULT_EXPENSES.map((item, idx) => ({
        ...item,
        id: `exp-${Date.now().toString(36)}-${idx}`,
      }))
    );
  };

  // Live preview calculation inside Add/Edit modal
  const modalMonthKey = getMonthKey(modalYear, modalMonth);
  const modalTargetMonthState = useMemo(() => {
    if (modalMonthKey === monthState.monthKey) return monthState;
    const saved = loadLocalMonth(modalMonthKey);
    return (
      saved ||
      createDefaultMonthState(
        modalYear,
        modalMonth,
        monthState.dailyRate,
        monthState.employmentType
      )
    );
  }, [
    modalMonthKey,
    modalYear,
    modalMonth,
    monthState,
  ]);

  const modalCalc = useMemo(
    () =>
      calculateMonthlyBudget(
        modalTargetMonthState,
        draftExpenses,
        savings,
        benefitsConfig,
        importantEvents
      ),
    [modalTargetMonthState, draftExpenses, savings, benefitsConfig, importantEvents]
  );

  const modalDaysInMonth = getDaysInMonth(modalYear, modalMonth);
  const modalQCalDays =
    modalCalc.quincenas.workingDays + modalCalc.quincenas.otDays;
  const modalKCalDays =
    modalCalc.katapusan.workingDays + modalCalc.katapusan.otDays;

  const modalScopedNet =
    modalScope === 'quincenas'
      ? modalCalc.quincenas.expectedNetSalary
      : modalScope === 'katapusan'
      ? modalCalc.katapusan.expectedNetSalary
      : modalCalc.totalExpectedTakeHome;

  const modalScopedExpenses =
    modalScope === 'quincenas'
      ? modalCalc.quincenas.totalExpenses
      : modalScope === 'katapusan'
      ? modalCalc.katapusan.totalExpenses
      : modalCalc.totalMonthlyExpenses;

  const modalScopedSavings =
    modalScope === 'quincenas'
      ? modalCalc.quincenas.suggestedSavings
      : modalScope === 'katapusan'
      ? modalCalc.katapusan.suggestedSavings
      : modalCalc.totalSuggestedSavings;

  const modalScopedEmergency =
    modalScope === 'quincenas'
      ? modalCalc.quincenas.suggestedEmergencyFund
      : modalScope === 'katapusan'
      ? modalCalc.katapusan.suggestedEmergencyFund
      : modalCalc.totalSuggestedEmergency;

  const modalRemainingBalance =
    modalScopedNet -
    modalScopedExpenses -
    modalScopedSavings -
    modalScopedEmergency;

  const handleConfirmGenerateAndClose = () => {
    let finalList = [...draftExpenses];
    // Include pending typed item if the user didn't click "+ Add Expense" yet
    if (formName.trim()) {
      const cleanName = formName.trim().slice(0, 100);
      const cleanAmount = Math.max(0, Number(formAmount) || 0);
      if (editingItemId) {
        finalList = finalList.map((item) =>
          item.id === editingItemId
            ? {
                ...item,
                name: cleanName,
                amount: cleanAmount,
                frequency: formFreq,
                assignedPayday: formPayday,
                category: formCategory,
              }
            : item
        );
      } else {
        finalList.push({
          id: `exp-${Date.now().toString(36)}`,
          name: cleanName,
          amount: cleanAmount,
          frequency: formFreq,
          assignedPayday: formPayday,
          category: formCategory,
        });
      }
    }

    onSaveAndGenerateMonth(modalYear, modalMonth, modalScope, finalList);
    resetItemInputs();
    setIsFormModalOpen(false);
  };

  // Years selector options
  const selectableYears = useMemo(() => {
    const base = new Set<number>([
      monthState.year - 1,
      monthState.year,
      monthState.year + 1,
      monthState.year + 2,
      modalYear,
    ]);
    generatedBudgets.forEach((rec) => {
      const y = Number(rec.monthKey.split('-')[0]);
      if (y) base.add(y);
    });
    return Array.from(base).sort((a, b) => a - b);
  }, [monthState.year, modalYear, generatedBudgets]);

  const filterYears = useMemo(() => {
    const yrs = new Set<string>();
    generatedBudgets.forEach((rec) => {
      const y = rec.monthKey.split('-')[0];
      if (y) yrs.add(y);
    });
    return Array.from(yrs).sort((a, b) => b.localeCompare(a));
  }, [generatedBudgets]);

  const filteredBudgets = useMemo(() => {
    return generatedBudgets.filter((rec) => {
      const yStr = rec.monthKey.split('-')[0];
      if (yearFilter !== 'all' && yStr !== yearFilter) return false;
      if (scopeFilter !== 'all' && rec.scope !== scopeFilter) return false;
      return true;
    });
  }, [generatedBudgets, yearFilter, scopeFilter]);

  const tableTotals = useMemo(() => {
    return filteredBudgets.reduce(
      (acc, rec) => {
        const exp =
          rec.scope === 'quincenas'
            ? rec.quincenasExpenses
            : rec.scope === 'katapusan'
            ? rec.katapusanExpenses
            : rec.wholeExpenses;
        const net =
          rec.scope === 'quincenas'
            ? rec.quincenasNet
            : rec.scope === 'katapusan'
            ? rec.katapusanNet
            : rec.wholeNet;
        const sav = rec.savingsFund ?? rec.suggestedSavings ?? 0;
        const emg = rec.emergencyFund ?? 0;
        const rem = rec.finalRemainingBalance ?? net - exp - sav - emg;
        return {
          net: acc.net + net,
          expenses: acc.expenses + exp,
          funds: acc.funds + sav + emg,
          remaining: acc.remaining + rem,
        };
      },
      { net: 0, expenses: 0, funds: 0, remaining: 0 }
    );
  }, [filteredBudgets]);

  const slideTable = (dir: 'left' | 'right') => {
    const el = tableScrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: dir === 'left' ? -260 : 260,
      behavior: 'smooth',
    });
  };

  // Reconstruct PayrollMonthState + MonthlyBudgetCalculation for Receipt Pop-Up
  const viewingReceiptPayload = useMemo(() => {
    if (!viewingRecord) return null;
    const [yStr, mStr] = viewingRecord.monthKey.split('-');
    const recYear = Number(yStr) || monthState.year;
    const recMonth = Number(mStr) || monthState.month;
    const baseState =
      viewingRecord.monthKey === monthState.monthKey
        ? monthState
        : loadLocalMonth(viewingRecord.monthKey) ||
          createDefaultMonthState(
            recYear,
            recMonth,
            viewingRecord.dailyRate,
            viewingRecord.employmentType
          );

    const resolvedState: PayrollMonthState = {
      ...baseState,
      dailyRate: viewingRecord.dailyRate,
      employmentType: viewingRecord.employmentType,
    };

    const items =
      viewingRecord.expenseItems && viewingRecord.expenseItems.length > 0
        ? viewingRecord.expenseItems
        : loadLocalMonthExpenses(viewingRecord.monthKey) || [];

    const resolvedCalc = calculateMonthlyBudget(
      resolvedState,
      items,
      savings,
      benefitsConfig,
      importantEvents
    );

    return {
      monthState: resolvedState,
      calc: resolvedCalc,
    };
  }, [viewingRecord, monthState, savings, benefitsConfig, importantEvents]);

  return (
    <div className="space-y-6">
      {/* Top Action Strip — Form is hidden by default until user clicks + Add Expenses */}
      <div className="no-print glass-panel rounded-2xl overflow-hidden shadow-sm">
        <div className="royal-header-bar px-4 sm:px-6 py-4 text-white flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Calculator className="w-5 h-5 text-white" />
            </div>
            <div className="space-y-0.5 min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                Budget Generator · Monthly Expenses
              </h2>
              <p className="text-xs text-blue-100">
                Click <strong className="text-white">+ Add Expenses</strong> to enter expenses for any month (ungenerated months start blank).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 text-sm font-extrabold text-[#0b4aa3] bg-white hover:bg-blue-50 rounded-xl shadow-sm transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add Expenses
            </button>
          </div>
        </div>
      </div>

      {/* Generated Expenses Table List */}
      <div className="print-clean-wrapper glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-sky-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Generated Expenses Table ({filteredBudgets.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Lists every generated month & year with total expenses, remaining balance, and View / Edit actions.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            {filterYears.length > 0 && (
              <select
                aria-label="Filter expenses table by year"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-sky-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="all">All Years</option>
                {filterYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Filter expenses table by period scope"
              value={scopeFilter}
              onChange={(e) =>
                setScopeFilter(e.target.value as 'all' | PayrollScope)
              }
              className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-sky-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="all">All Scopes</option>
              <option value="whole_month">Whole Month</option>
              <option value="quincenas">Quincenas (1–15)</option>
              <option value="katapusan">Katapusan (16–End)</option>
            </select>

            {filteredBudgets.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => slideTable('left')}
                  aria-label="Slide table left"
                  className="p-2 text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => slideTable('right')}
                  aria-label="Slide table right"
                  className="p-2 text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
              </>
            )}
          </div>
        </div>

        {filteredBudgets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 p-6 sm:p-10 text-center space-y-3">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-sky-100 text-sky-700 mx-auto">
              <FilePlus2 className="w-5 h-5" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <p className="text-sm font-bold text-slate-800">
                {generatedBudgets.length === 0
                  ? 'No generated expenses yet'
                  : 'No entries match your selected filter'}
              </p>
              <p className="text-xs text-slate-500">
                {generatedBudgets.length === 0
                  ? 'Click + Add Expenses to choose a Month & Year, enter your expenses, and generate your saved table entry.'
                  : 'Reset the Year or Scope filter above, or add a new month entry.'}
              </p>
            </div>
            {generatedBudgets.length === 0 && (
              <button
                type="button"
                onClick={handleOpenAddModal}
                className="royal-cta-btn inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-extrabold text-white rounded-xl transition-all"
              >
                <Plus className="w-4 h-4" />
                Add Expenses
              </button>
            )}
          </div>
        ) : (
          <div
            ref={tableScrollRef}
            className="overflow-x-auto pb-2 -mx-2 px-2 scroll-smooth"
          >
            <table className="w-full min-w-[740px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                  <th className="py-3 pr-3">Month & Year</th>
                  <th className="py-3 px-2 text-right">Net Pay</th>
                  <th className="py-3 px-2 text-right">Expenses</th>
                  <th className="py-3 px-2 text-right">Savings + Emergency</th>
                  <th className="py-3 px-2 text-right">Remaining Balance</th>
                  <th className="no-print py-3 pl-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50">
                {filteredBudgets.map((rec) => {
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
                  const sav = rec.savingsFund ?? rec.suggestedSavings ?? 0;
                  const emg = rec.emergencyFund ?? 0;
                  const rem =
                    rec.finalRemainingBalance ?? net - exp - sav - emg;
                  const itemCount =
                    rec.expenseCount ??
                    rec.expenseItems?.length ??
                    loadLocalMonthExpenses(rec.monthKey)?.length ??
                    0;

                  return (
                    <tr
                      key={rec.id}
                      className={`transition-colors ${
                        rec.monthKey === monthState.monthKey &&
                        rec.scope === payrollScope
                          ? 'bg-sky-50/70'
                          : 'hover:bg-sky-50/40'
                      }`}
                    >
                      <td className="py-3 pr-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {rec.monthLabel}
                          </span>
                          <span className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-sky-100 text-sky-800">
                            {rec.scopeLabel}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 block mt-0.5">
                          {itemCount} {itemCount === 1 ? 'expense' : 'expenses'} ·{' '}
                          {EMPLOYMENT_TYPE_LABELS[rec.employmentType]} · Rate{' '}
                          {formatPeso(rec.dailyRate)}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right font-mono font-semibold text-slate-800">
                        {formatPeso(net)}
                      </td>
                      <td className="py-3 px-2 text-right font-mono font-semibold text-orange-600">
                        -{formatPeso(exp)}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-emerald-700">
                        -{formatPeso(sav + emg)}
                      </td>
                      <td
                        className={`py-3 px-2 text-right font-mono text-sm font-bold ${
                          rem >= 0 ? 'text-sky-700' : 'text-rose-700'
                        }`}
                      >
                        {formatPeso(rem)}
                      </td>
                      <td className="no-print py-3 pl-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingRecord(rec)}
                            aria-label={`View ${rec.monthLabel} ${rec.scopeLabel}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5 text-sky-600" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(rec)}
                            aria-label={`Edit ${rec.monthLabel} ${rec.scopeLabel}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteGeneratedBudget(rec.id)}
                            aria-label={`Delete ${rec.monthLabel} ${rec.scopeLabel}`}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-sky-200 bg-sky-50/70 font-bold text-slate-900">
                  <td className="py-3 pr-3">
                    Total ({filteredBudgets.length}{' '}
                    {filteredBudgets.length === 1 ? 'entry' : 'entries'})
                  </td>
                  <td className="py-3 px-2 text-right font-mono">
                    {formatPeso(tableTotals.net)}
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-orange-600">
                    -{formatPeso(tableTotals.expenses)}
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-emerald-700">
                    -{formatPeso(tableTotals.funds)}
                  </td>
                  <td
                    className={`py-3 px-2 text-right font-mono ${
                      tableTotals.remaining >= 0
                        ? 'text-sky-700'
                        : 'text-rose-700'
                    }`}
                  >
                    {formatPeso(tableTotals.remaining)}
                  </td>
                  <td className="no-print py-3 pl-2" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* ADD / EDIT EXPENSES POP-UP MODAL */}
      {isFormModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-5"
          onClick={() => setIsFormModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="expense-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-sky-100 overflow-hidden"
          >
            {/* Modal Header */}
            <div className="royal-header-bar flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 text-white">
              <div className="min-w-0">
                <h3
                  id="expense-modal-title"
                  className="text-base sm:text-lg font-extrabold text-white truncate"
                >
                  {isEditingEntry
                    ? `Budget Generator — ${MONTH_NAMES[modalMonth - 1]} ${modalYear}`
                    : 'Budget Generator · Enter Your Expenses'}
                </h3>
                <p className="text-xs text-blue-100">
                  Choose a Month &amp; Year (ungenerated months start blank), add items, then click Generate &amp; Save Expenses.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormModalOpen(false)}
                aria-label="Close add expenses modal"
                className="p-2 text-white/80 hover:text-white hover:bg-white/15 rounded-lg transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 sm:space-y-5">
              {/* Target Month, Year & Scope Controls */}
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 p-3 sm:p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs font-semibold text-slate-700 mr-1">
                    Target Month:
                  </label>
                  <select
                    aria-label="Target Month"
                    value={modalMonth}
                    onChange={(e) =>
                      handleModalMonthYearChange(
                        modalYear,
                        Number(e.target.value)
                      )
                    }
                    className="px-3 py-1.5 text-xs font-semibold bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    {MONTH_NAMES.map((name, idx) => (
                      <option key={name} value={idx + 1}>
                        {name}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Target Year"
                    value={modalYear}
                    onChange={(e) =>
                      handleModalMonthYearChange(
                        Number(e.target.value),
                        modalMonth
                      )
                    }
                    className="px-3 py-1.5 text-xs font-semibold bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    {selectableYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-sky-100/80 border border-sky-200 rounded-xl w-full lg:w-auto">
                  {(
                    [
                      ['whole_month', 'Whole Month', `1–${modalDaysInMonth}`],
                      ['quincenas', 'Quincenas', '1–15'],
                      ['katapusan', 'Katapusan', `16–${modalDaysInMonth}`],
                    ] as const
                  ).map(([key, title, range]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleModalScopeChange(key)}
                      className={`px-1.5 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors text-center leading-tight min-w-0 ${
                        modalScope === key
                          ? 'bg-gradient-to-r from-[#0b4aa3] to-[#1d82f5] text-white shadow-sm'
                          : 'text-slate-700 hover:text-slate-900'
                      }`}
                    >
                      <span className="block sm:inline truncate">{title}</span>
                      <span className="block sm:inline sm:ml-1 text-[10px] font-mono opacity-80 truncate">
                        ({range})
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Expense Item Form */}
              <form
                onSubmit={handleAddOrUpdateDraftItem}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 p-4 rounded-xl bg-sky-50/70 border border-sky-100"
              >
                <div className="lg:col-span-4 space-y-1">
                  <label
                    htmlFor="modal-expense-name"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Expense Name
                  </label>
                  <input
                    id="modal-expense-name"
                    type="text"
                    placeholder="e.g., Commute, Food, WiFi, Rent"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div className="lg:col-span-2 space-y-1">
                  <label
                    htmlFor="modal-expense-amount"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Amount (₱)
                  </label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                      ₱
                    </span>
                    <input
                      id="modal-expense-amount"
                      type="number"
                      min={0}
                      step={1}
                      placeholder="0"
                      value={formAmount}
                      onChange={(e) => setFormAmount(e.target.value)}
                      className="w-full pl-6 pr-2.5 py-2 text-sm font-mono bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                </div>

                <div className="lg:col-span-2 space-y-1">
                  <label
                    htmlFor="modal-expense-freq"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Frequency
                  </label>
                  <select
                    id="modal-expense-freq"
                    value={formFreq}
                    onChange={(e) =>
                      setFormFreq(e.target.value as ExpenseFrequency)
                    }
                    className="w-full px-2.5 py-2 text-xs font-medium bg-white border border-sky-200 rounded-lg text-slate-800"
                  >
                    <option value="daily">Daily (per workday)</option>
                    <option value="weekly">Weekly</option>
                    <option value="quincenal">Quincenal</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>

                <div className="lg:col-span-2 space-y-1">
                  <label
                    htmlFor="modal-expense-payday"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Payday Coverage
                  </label>
                  <select
                    id="modal-expense-payday"
                    value={formPayday}
                    onChange={(e) =>
                      setFormPayday(e.target.value as PaydayAssignment)
                    }
                    className="w-full px-2.5 py-2 text-xs font-medium bg-white border border-sky-200 rounded-lg text-slate-800"
                  >
                    <option value="quincenas">Quincenas (15th)</option>
                    <option value="katapusan">Katapusan (30th)</option>
                    <option value="split">Both / Split 50-50</option>
                  </select>
                </div>

                <div className="lg:col-span-2 space-y-1">
                  <label
                    htmlFor="modal-expense-category"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Category
                  </label>
                  <select
                    id="modal-expense-category"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs font-medium bg-white border border-sky-200 rounded-lg text-slate-800"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 lg:col-span-12 flex flex-wrap items-center justify-end gap-2 pt-1">
                  {editingItemId && (
                    <button
                      type="button"
                      onClick={() => resetItemInputs()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={!formName.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#0b4aa3] to-[#1d82f5] hover:opacity-95 disabled:opacity-40 rounded-lg transition-all whitespace-nowrap shrink-0 shadow-xs"
                  >
                    {editingItemId ? (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        Update Expense Item
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        Add Item to {MONTH_NAMES[modalMonth - 1]}
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Draft Expense List for Selected Month */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    {MONTH_NAMES[modalMonth - 1]} {modalYear} Expenses (
                    {draftExpenses.length}{' '}
                    {draftExpenses.length === 1 ? 'item' : 'items'})
                  </h4>
                  {draftExpenses.length === 0 ? (
                    <button
                      type="button"
                      onClick={handleLoadSampleDraftItems}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Load Sample Items
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDraftExpenses([])}
                      className="text-[11px] font-semibold text-rose-600 hover:text-rose-700"
                    >
                      Clear All Items
                    </button>
                  )}
                </div>

                {draftExpenses.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-5 text-center text-xs text-slate-500">
                    <strong>{MONTH_NAMES[modalMonth - 1]} {modalYear}</strong> is blank — no previous month expenses shown. Add one or more items above, then click Generate & Save Expenses.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
                    {draftExpenses.map((item) => {
                      const qShare =
                        modalScope === 'katapusan'
                          ? 0
                          : computeExpensePeriodShare(
                              item,
                              'quincenas',
                              modalQCalDays,
                              modalKCalDays
                            );
                      const kShare =
                        modalScope === 'quincenas'
                          ? 0
                          : computeExpensePeriodShare(
                              item,
                              'katapusan',
                              modalQCalDays,
                              modalKCalDays
                            );
                      const itemTotal = qShare + kShare;

                      return (
                        <div
                          key={item.id}
                          className={`px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
                            editingItemId === item.id
                              ? 'bg-sky-50'
                              : 'hover:bg-slate-50/70'
                          }`}
                        >
                          <div className="min-w-0 flex-1 flex items-center gap-2.5">
                            {renderCategoryBadge(item.category)}
                            <div className="min-w-0">
                              <span className="font-semibold text-slate-900 block truncate">
                                {item.name}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {item.category} · {item.frequency} ·{' '}
                                {item.assignedPayday === 'split'
                                  ? 'Split 50/50'
                                  : item.assignedPayday === 'quincenas'
                                  ? 'Quincenas (15th)'
                                  : 'Katapusan (30th)'}
                                {item.frequency === 'daily' &&
                                  ` · (${modalQCalDays + modalKCalDays}d cal)`}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="text-right">
                              <span className="font-mono font-bold text-slate-900 block">
                                {formatPeso(itemTotal)}
                              </span>
                              {item.frequency === 'daily' && (
                                <span className="text-[10px] font-mono text-slate-400">
                                  {formatPeso(item.amount)}/day
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleEditDraftItem(item)}
                              aria-label={`Edit ${item.name}`}
                              className="p-1.5 text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-md"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveDraftItem(item.id)}
                              aria-label={`Remove ${item.name}`}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md"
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

              {/* Live Preview Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-900 text-white text-xs">
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-400 block truncate">
                    Expected Net Pay
                  </span>
                  <span className="font-mono font-bold text-sm text-white block truncate">
                    {formatPeso(modalScopedNet)}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-400 block truncate">
                    Total Expenses
                  </span>
                  <span className="font-mono font-bold text-sm text-orange-300 block truncate">
                    -{formatPeso(modalScopedExpenses)}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-400 block truncate">
                    Savings + Emergency
                  </span>
                  <span className="font-mono font-bold text-sm text-emerald-300 block truncate">
                    -{formatPeso(modalScopedSavings + modalScopedEmergency)}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-sky-300 block truncate">
                    Remaining Balance
                  </span>
                  <span
                    className={`font-mono font-bold text-sm block truncate ${
                      modalRemainingBalance >= 0
                        ? 'text-sky-300'
                        : 'text-rose-400'
                    }`}
                  >
                    {formatPeso(modalRemainingBalance)}
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 px-4 sm:px-5 py-3.5 sm:py-4 border-t border-sky-100 bg-slate-50">
              <button
                type="button"
                onClick={() => setIsFormModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmGenerateAndClose}
                className="royal-cta-btn inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 text-xs sm:text-sm font-extrabold text-white rounded-xl transition-all whitespace-nowrap shrink-0"
              >
                <Calculator className="w-4 h-4" />
                GENERATE MY BUDGET &amp; SAVE
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW RECEIPT POP-UP MODAL (Receipt Style + 1/4 PNG + Print & DL) */}
      {viewingRecord && viewingReceiptPayload && (
        <ReceiptModal
          isOpen={Boolean(viewingRecord)}
          onClose={() => setViewingRecord(null)}
          monthState={viewingReceiptPayload.monthState}
          calc={viewingReceiptPayload.calc}
          savings={savings}
          payrollScope={viewingRecord.scope}
          employeeName={(savings.fullName || '').trim() || 'Personal Payroll Account'}
          generatedAtIso={viewingRecord.generatedAtIso}
          generatedBudgets={generatedBudgets}
          expenses={expenses}
          benefitsConfig={benefitsConfig}
          importantEvents={importantEvents}
          onEditEntry={() => handleOpenEditModal(viewingRecord)}
        />
      )}
    </div>
  );
};
