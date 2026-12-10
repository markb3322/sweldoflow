import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  FileText,
  Plus,
  Receipt,
  Save,
  Trash2,
} from 'lucide-react';
import {
  ExpenseFrequency,
  PrivateExpenseItem,
  PrivatePaydayScope,
  PrivatePayrollMonthState,
  PrivateSalaryCalculation,
  UserSavingsProfile,
} from '../types/payroll';
import {
  calculatePrivateBudgetByScope,
  PRIVATE_EXPENSE_CATEGORIES,
} from '../utils/privatePayrollEngine';
import { formatPeso, MONTH_NAMES } from '../utils/payrollEngine';

interface PrivateBudgetPlannerProps {
  monthState: PrivatePayrollMonthState;
  calc: PrivateSalaryCalculation;
  expenses: PrivateExpenseItem[];
  thirteenthEstNet: number;
  savings: UserSavingsProfile;
  onUpdateExpenses: (items: PrivateExpenseItem[]) => void;
  onGenerateBudgetReport: (
    scope: PrivatePaydayScope,
    scopeLabel: string
  ) => void;
  onOpenReports: () => void;
}

const SCOPE_OPTIONS: { value: PrivatePaydayScope; label: string }[] = [
  { value: 'first_payday', label: 'First Payday (Quincenas / 15th)' },
  { value: 'second_payday', label: 'Second Payday (Katapusan / 30th)' },
  { value: 'monthly_budget', label: 'Monthly Budget' },
  { value: 'thirteenth_month', label: '13th Month Pay Budget' },
];

export const PrivateBudgetPlanner: React.FC<PrivateBudgetPlannerProps> = ({
  monthState,
  calc,
  expenses,
  thirteenthEstNet,
  savings,
  onUpdateExpenses,
  onGenerateBudgetReport,
  onOpenReports,
}) => {
  const [scope, setScope] = useState<PrivatePaydayScope>('monthly_budget');
  const [expName, setExpName] = useState('');
  const [expCategory, setExpCategory] = useState(PRIVATE_EXPENSE_CATEGORIES[0]);
  const [expAmount, setExpAmount] = useState<number>(500);
  const [expFrequency, setExpFrequency] =
    useState<ExpenseFrequency>('monthly');
  const [expPayday, setExpPayday] =
    useState<PrivatePaydayScope>('first_payday');

  const monthLabel = `${MONTH_NAMES[monthState.month - 1]} ${monthState.year}`;
  const activeScopeLabel =
    SCOPE_OPTIONS.find((s) => s.value === scope)?.label || 'Monthly Budget';

  const budget = useMemo(
    () =>
      calculatePrivateBudgetByScope(
        scope,
        calc,
        monthState,
        expenses,
        thirteenthEstNet,
        savings.monthlySavingsAllocation,
        savings.monthlyEmergencyAllocation
      ),
    [
      scope,
      calc,
      monthState,
      expenses,
      thirteenthEstNet,
      savings.monthlySavingsAllocation,
      savings.monthlyEmergencyAllocation,
    ]
  );

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    budget.scopedExpenses.forEach((item) => {
      map.set(item.category, (map.get(item.category) || 0) + item.periodAmount);
    });
    return Array.from(map.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [budget.scopedExpenses]);

  const maxCategoryAmount = Math.max(
    1,
    ...categoryTotals.map((item) => item.amount)
  );

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expName.trim()) return;
    const item: PrivateExpenseItem = {
      id: `pexp-${Date.now().toString(36)}`,
      monthKey: monthState.monthKey,
      name: expName.trim().slice(0, 100),
      category: expCategory,
      amount: Math.max(0, Number(expAmount) || 0),
      frequency: expFrequency,
      assignedPayday: expPayday,
    };
    onUpdateExpenses([...expenses, item]);
    setExpName('');
  };

  return (
    <div className="space-y-6">
      {/* Header + Scope Switcher */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sky-700">
              <Receipt className="w-4 h-4 shrink-0" />
              <span className="text-xs font-semibold">
                Private Employee Expenses &amp; Budget Plan
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              Budget Plan &amp; Expenses ({monthLabel})
            </h1>
            <p className="text-xs text-slate-600">
              Plan and organize your expenses across paydays using your actual take-home pay (when entered) or estimated net salary.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onGenerateBudgetReport(scope, activeScopeLabel)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              Save Budget Plan
            </button>
            <button
              type="button"
              onClick={onOpenReports}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 text-sky-700" />
              Go to Reports
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {SCOPE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setScope(opt.value)}
              className={`px-3 py-2 text-xs font-semibold rounded-xl border text-left transition-colors ${
                scope === opt.value
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Budget KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="glass-panel rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[11px] text-slate-500 block">
            Estimated Net Pay
          </span>
          <div className="text-base sm:text-lg font-mono font-extrabold text-slate-900 tabular-nums">
            {formatPeso(budget.estimatedNetPay)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[11px] text-slate-500 block">
            Actual Take-Home Used
          </span>
          <div className="text-base sm:text-lg font-mono font-extrabold text-sky-700 tabular-nums">
            {budget.actualTakeHomePay > 0
              ? formatPeso(budget.actualTakeHomePay)
              : 'Using Est.'}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[11px] text-slate-500 block">
            Scoped Expenses
          </span>
          <div className="text-base sm:text-lg font-mono font-extrabold text-orange-600 tabular-nums">
            -{formatPeso(budget.totalExpenses)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[11px] text-slate-500 block">
            Savings + Emergency
          </span>
          <div className="text-base sm:text-lg font-mono font-extrabold text-emerald-700 tabular-nums">
            -{formatPeso(budget.reservedSavings + budget.reservedEmergency)}
          </div>
        </div>
        <div className="navy-glass-panel rounded-2xl p-4 shadow-sm space-y-1 text-white col-span-2 lg:col-span-1">
          <span className="text-[11px] text-sky-300 block">
            Remaining Balance
          </span>
          <div className="text-base sm:text-lg font-mono font-extrabold tabular-nums">
            {formatPeso(budget.remainingBalance)}
          </div>
        </div>
      </div>

      {/* Add Private Expense Item */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            Add Expense Allocation
          </h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            Showing {budget.scopedExpenses.length} item(s) for {activeScopeLabel}
          </span>
        </div>

        <form
          onSubmit={handleAddExpense}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 p-3.5 rounded-xl bg-sky-50/70 border border-sky-100 items-end text-xs"
        >
          <div className="lg:col-span-3 space-y-1">
            <label className="font-semibold text-slate-700 block">
              Expense Item
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Jeepney / LRT, Meralco, PLDT"
              value={expName}
              onChange={(e) => setExpName(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-sky-200 rounded-lg"
            />
          </div>
          <div className="lg:col-span-3 space-y-1">
            <label className="font-semibold text-slate-700 block">
              Category
            </label>
            <select
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value)}
              className="w-full px-2.5 py-2 bg-white border border-sky-200 rounded-lg"
            >
              {PRIVATE_EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2 space-y-1">
            <label className="font-semibold text-slate-700 block">
              Amount (₱)
            </label>
            <input
              type="number"
              min={0}
              step={10}
              value={expAmount}
              onChange={(e) => setExpAmount(Number(e.target.value) || 0)}
              className="w-full px-2.5 py-2 font-mono font-bold bg-white border border-sky-200 rounded-lg"
            />
          </div>
          <div className="lg:col-span-1 space-y-1">
            <label className="font-semibold text-slate-700 block">
              Freq
            </label>
            <select
              value={expFrequency}
              onChange={(e) =>
                setExpFrequency(e.target.value as ExpenseFrequency)
              }
              className="w-full px-2 py-2 bg-white border border-sky-200 rounded-lg"
            >
              <option value="monthly">Monthly</option>
              <option value="quincenal">Quincenal</option>
              <option value="weekly">Weekly</option>
              <option value="daily">Daily</option>
            </select>
          </div>
          <div className="lg:col-span-2 space-y-1">
            <label className="font-semibold text-slate-700 block">
              Assign Payday
            </label>
            <select
              value={expPayday}
              onChange={(e) =>
                setExpPayday(e.target.value as PrivatePaydayScope)
              }
              className="w-full px-2 py-2 bg-white border border-sky-200 rounded-lg"
            >
              {SCOPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label.split(' (')[0]}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-1">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </form>

        {/* Scoped Expenses List */}
        {budget.scopedExpenses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 p-5 text-center text-xs text-slate-500">
            No expenses assigned to {activeScopeLabel} yet. Add items above to build your payday budget plan.
          </div>
        ) : (
          <div className="overflow-x-auto -mx-2 px-2">
            <table className="w-full min-w-[640px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 px-2">Category</th>
                  <th className="py-2 px-2">Frequency</th>
                  <th className="py-2 px-2">Payday</th>
                  <th className="py-2 px-2 text-right">Scoped Total</th>
                  <th className="py-2 pl-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50">
                {budget.scopedExpenses.map((e) => (
                  <tr key={e.id} className="hover:bg-sky-50/40">
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">
                      {e.name}
                    </td>
                    <td className="py-2.5 px-2 text-slate-600">{e.category}</td>
                    <td className="py-2.5 px-2 capitalize text-slate-600">
                      {e.frequency}
                    </td>
                    <td className="py-2.5 px-2 text-slate-600">
                      {e.assignedPayday.replace(/_/g, ' ')}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {formatPeso(e.periodAmount)}
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateExpenses(
                            expenses.filter((item) => item.id !== e.id)
                          )
                        }
                        aria-label={`Delete expense ${e.name}`}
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

      {/* Category Breakdown for Active Budget Scope */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Expense Allocation by Category ({activeScopeLabel})
            </h2>
            <p className="text-xs text-slate-500">
              Visual breakdown of your active payday expenses before generating a saved report.
            </p>
          </div>
          <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
            Total: {formatPeso(budget.totalExpenses)}
          </span>
        </div>

        {categoryTotals.length === 0 ? (
          <p className="text-xs text-slate-500">
            Add expense items above to preview your category breakdown.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3 text-xs">
            {categoryTotals.map((cat) => (
              <div key={cat.category} className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-700 truncate">
                    {cat.category}
                  </span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0">
                    {formatPeso(cat.amount)}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-sky-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#1262d6] to-[#2889f8]"
                    style={{
                      width: `${Math.min(100, (cat.amount / maxCategoryAmount) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
