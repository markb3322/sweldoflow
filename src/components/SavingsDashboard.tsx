import React, { Suspense, lazy, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Box,
  ChevronLeft,
  ChevronRight,
  Filter,
  FolderOpen,
  Settings,
  Target,
  Trash2,
} from 'lucide-react';
import {
  GeneratedBudgetRecord,
  PayrollScope,
  UserSavingsProfile,
} from '../types/payroll';
import {
  EMPLOYMENT_TYPE_LABELS,
  formatPeso,
  MONTH_NAMES,
} from '../utils/payrollEngine';

const Savings3DScene = lazy(() =>
  import('./Savings3DScene').then((m) => ({ default: m.Savings3DScene }))
);

interface SavingsDashboardProps {
  savings: UserSavingsProfile;
  generatedBudgets: GeneratedBudgetRecord[];
  onLoadGeneratedBudget: (monthKey: string, scope: PayrollScope) => void;
  onDeleteGeneratedBudget: (id: string) => void;
  onOpenSettings: () => void;
}

export const SavingsDashboard: React.FC<SavingsDashboardProps> = ({
  savings,
  generatedBudgets,
  onLoadGeneratedBudget,
  onDeleteGeneratedBudget,
  onOpenSettings,
}) => {
  const [visualMode, setVisualMode] = useState<'3d' | 'classic'>('classic');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | PayrollScope>('all');

  const tableScrollRef = useRef<HTMLDivElement | null>(null);

  const progressPct =
    savings.savingsTarget > 0
      ? Math.min(
          100,
          Math.round((savings.accumulatedSavings / savings.savingsTarget) * 100)
        )
      : 0;

  const ringRadius = 70;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (progressPct / 100) * ringCirc;

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    generatedBudgets.forEach((rec) => {
      const y = rec.monthKey.split('-')[0];
      if (y) years.add(y);
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [generatedBudgets]);

  const filteredRows = useMemo(() => {
    return generatedBudgets.filter((rec) => {
      const [yStr, mStr] = rec.monthKey.split('-');
      if (yearFilter !== 'all' && yStr !== yearFilter) return false;
      if (monthFilter !== 'all' && Number(mStr) !== Number(monthFilter)) {
        return false;
      }
      if (scopeFilter !== 'all' && rec.scope !== scopeFilter) return false;
      return true;
    });
  }, [generatedBudgets, yearFilter, monthFilter, scopeFilter]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, rec) => {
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
        const ded = rec.deductions ?? 0;
        const gross = rec.grossPay ?? net + ded;
        const sav = rec.savingsFund ?? rec.suggestedSavings ?? 0;
        const emg = rec.emergencyFund ?? 0;
        const rem = rec.finalRemainingBalance ?? net - exp - sav - emg;

        return {
          gross: acc.gross + gross,
          deductions: acc.deductions + ded,
          expenses: acc.expenses + exp,
          savingsFund: acc.savingsFund + sav,
          emergencyFund: acc.emergencyFund + emg,
          remainingBalance: acc.remainingBalance + rem,
        };
      },
      {
        gross: 0,
        deductions: 0,
        expenses: 0,
        savingsFund: 0,
        emergencyFund: 0,
        remainingBalance: 0,
      }
    );
  }, [filteredRows]);

  const hasActiveFilter =
    yearFilter !== 'all' || monthFilter !== 'all' || scopeFilter !== 'all';

  const slideTable = (dir: 'left' | 'right') => {
    if (!tableScrollRef.current) return;
    tableScrollRef.current.scrollBy({
      left: dir === 'left' ? -240 : 240,
      behavior: 'smooth',
    });
  };

  return (
    <div className="space-y-8">
      {/* Mode Switch Header */}
      <div className="glass-panel rounded-2xl overflow-hidden shadow-sm">
        <div className="royal-header-bar px-4 sm:px-6 py-4 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
              Savings Tracker &amp; Emergency Reserve
            </h2>
            <p className="text-xs text-blue-100 mt-0.5">
              Generated monthly budgets automatically record Savings Fund, Emergency Fund, Deductions, and Remaining Balance below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-[#0b4aa3] bg-white hover:bg-blue-50 rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs"
            >
              <Settings className="w-3.5 h-3.5 text-[#1262d6]" />
              Edit Funds in Settings
            </button>

            <div className="inline-flex items-center gap-1 p-1 bg-white/15 border border-white/25 rounded-xl">
              <button
                type="button"
                onClick={() => setVisualMode('3d')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  visualMode === '3d'
                    ? 'bg-white text-[#0b4aa3] shadow-sm'
                    : 'text-blue-50 hover:bg-white/15'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                3D Chart
              </button>
              <button
                type="button"
                onClick={() => setVisualMode('classic')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  visualMode === 'classic'
                    ? 'bg-white text-[#0b4aa3] shadow-sm'
                    : 'text-blue-50 hover:bg-white/15'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Classic
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Top Split: 3D Vault or Classic Gauge + Summary Tiles */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5">
          {visualMode === '3d' ? (
            <Suspense
              fallback={
                <div className="h-[290px] glass-panel rounded-2xl p-6 flex items-center justify-center text-xs text-slate-500">
                  Loading 3D Vault...
                </div>
              }
            >
              <Savings3DScene
                accumulatedSavings={savings.accumulatedSavings}
                savingsTarget={savings.savingsTarget}
                emergencyFund={savings.emergencyFund}
              />
            </Suspense>
          ) : (
            <div className="h-full min-h-[290px] glass-panel rounded-2xl p-6 shadow-sm flex flex-col items-center justify-center space-y-4">
              <div className="relative w-44 h-44 flex items-center justify-center">
                <svg className="w-44 h-44 -rotate-90" viewBox="0 0 180 180">
                  <circle
                    cx="90"
                    cy="90"
                    r={ringRadius}
                    fill="none"
                    stroke="#e2e8f0"
                    strokeWidth="14"
                  />
                  <circle
                    cx="90"
                    cy="90"
                    r={ringRadius}
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth="14"
                    strokeLinecap="round"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-2xl font-mono font-bold text-slate-900">
                    {progressPct}%
                  </span>
                  <span className="text-[11px] text-slate-500">
                    of Goal Reached
                  </span>
                </div>
              </div>
              <div className="w-full flex items-center justify-between text-xs border-t border-sky-100 pt-3">
                <span className="text-slate-600">
                  Saved:{' '}
                  <strong className="font-mono text-slate-900">
                    {formatPeso(savings.accumulatedSavings)}
                  </strong>
                </span>
                <span className="text-slate-600">
                  Emergency:{' '}
                  <strong className="font-mono text-amber-700">
                    {formatPeso(savings.emergencyFund)}
                  </strong>
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 glass-panel rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col justify-between space-y-6">
          {/* 4 Summary Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-100 space-y-1 min-w-0">
              <span className="block text-[11px] text-slate-500 truncate">
                Accumulated Savings Fund
              </span>
              <span className="text-sm sm:text-base font-mono font-bold text-slate-900 block truncate">
                {formatPeso(savings.accumulatedSavings)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-100 space-y-1 min-w-0">
              <span className="block text-[11px] text-slate-500 truncate">
                Emergency Fund Balance
              </span>
              <span className="text-sm sm:text-base font-mono font-bold text-amber-800 block truncate">
                {formatPeso(savings.emergencyFund)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 space-y-1 min-w-0">
              <span className="block text-[11px] text-slate-500 truncate">
                Monthly Savings Plan
              </span>
              <span className="text-sm sm:text-base font-mono font-bold text-emerald-700 block truncate">
                {formatPeso(savings.monthlySavingsAllocation)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-100 space-y-1 min-w-0">
              <span className="block text-[11px] text-slate-500 truncate">
                Monthly Emergency Plan
              </span>
              <span className="text-sm sm:text-base font-mono font-bold text-sky-700 block truncate">
                {formatPeso(savings.monthlyEmergencyAllocation)}
              </span>
            </div>
          </div>

          {/* Progress Bar (Panel 6 style) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800 inline-flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#1262d6]" />
                Savings Progress ({progressPct}%)
              </span>
              <span className="font-mono font-semibold text-slate-600">
                {formatPeso(savings.accumulatedSavings)} /{' '}
                {formatPeso(savings.savingsTarget)}
              </span>
            </div>
            <div className="h-4 w-full bg-slate-100 border border-[#cce0ff] rounded-full overflow-hidden p-0.5">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 rounded-full transition-all duration-300 shadow-2xs"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-[11px] font-semibold text-emerald-700 text-center">
              {progressPct >= 100
                ? 'Target reached — great financial discipline!'
                : "You're on the right track! Keep building your reserve."}
            </p>
          </div>

          {/* Active Settings Summary Strip */}
          <div className="royal-hero-panel rounded-xl text-white p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
            <div className="space-y-1">
              <p className="font-bold text-blue-100">
                Auto-Deducted Per Generated Month (Configured in Settings)
              </p>
              <p className="text-white/90">
                Savings Fund{' '}
                <span className="font-mono font-bold text-emerald-200">
                  {formatPeso(savings.monthlySavingsAllocation)}
                </span>{' '}
                / mo · Emergency Fund{' '}
                <span className="font-mono font-bold text-amber-200">
                  {formatPeso(savings.monthlyEmergencyAllocation)}
                </span>{' '}
                / mo
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#0b4aa3] bg-white hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto shadow-xs"
            >
              <Settings className="w-3.5 h-3.5" />
              Edit Settings
            </button>
          </div>
        </div>
      </div>

      {/* Filterable Monthly Savings & Remaining Balance Table */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-sky-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Saved Months Savings & Remaining Balance Table
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Automatically populated whenever you click GENERATE MY BUDGET. Shows Gross Pay, Deductions, Expenses, Savings Fund, Emergency Fund, and Final Remaining Balance.
            </p>
          </div>

          {filteredRows.length > 0 && (
            <div className="flex items-center gap-1.5 self-start lg:self-auto">
              <button
                type="button"
                onClick={() => slideTable('left')}
                aria-label="Slide savings table left"
                className="p-2 text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => slideTable('right')}
                aria-label="Slide savings table right"
                className="p-2 text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 mr-1">
              <Filter className="w-3.5 h-3.5 text-sky-600" />
              Filters:
            </span>

            <select
              aria-label="Filter savings table by year"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold bg-white border border-sky-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="all">All Years</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter savings table by month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold bg-white border border-sky-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="all">All Months</option>
              {MONTH_NAMES.map((mName, idx) => (
                <option key={mName} value={String(idx + 1)}>
                  {mName}
                </option>
              ))}
            </select>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setYearFilter('all');
                  setMonthFilter('all');
                  setScopeFilter('all');
                }}
                className="px-2.5 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg transition-colors whitespace-nowrap"
              >
                Reset Filters
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-sky-100/80 border border-sky-200 rounded-xl w-full md:w-auto max-w-full">
            {(
              [
                ['all', 'All'],
                ['whole_month', 'Whole Month'],
                ['quincenas', 'Quincenas'],
                ['katapusan', 'Katapusan'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setScopeFilter(key)}
                className={`px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors text-center whitespace-nowrap min-w-0 ${
                  scopeFilter === key
                    ? 'bg-gradient-to-r from-[#0b4aa3] to-[#1d82f5] text-white shadow-sm'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Filtered Table Content */}
        {filteredRows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 p-8 text-center space-y-1.5">
            <p className="text-sm font-semibold text-slate-700">
              {generatedBudgets.length === 0
                ? 'No generated month records yet'
                : 'No records match your selected filters'}
            </p>
            <p className="text-xs text-slate-500">
              {generatedBudgets.length === 0
                ? 'Go to Dashboard or Expenses and click GENERATE MY BUDGET to automatically list your monthly expenses, deductions, savings fund, emergency fund, and remaining balance here.'
                : 'Try choosing All Years, All Months, or All scopes to view your saved entries.'}
            </p>
          </div>
        ) : (
          <div
            ref={tableScrollRef}
            className="overflow-x-auto pb-2 -mx-2 px-2 scroll-smooth"
          >
            <table className="w-full min-w-[860px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                  <th className="py-3 pr-3">Month & Period</th>
                  <th className="py-3 px-2 text-right">Gross Pay</th>
                  <th className="py-3 px-2 text-right">Deductions</th>
                  <th className="py-3 px-2 text-right">Expenses</th>
                  <th className="py-3 px-2 text-right">Savings Fund</th>
                  <th className="py-3 px-2 text-right">Emergency Fund</th>
                  <th className="py-3 px-2 text-right">Remaining Balance</th>
                  <th className="py-3 pl-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50">
                {filteredRows.map((rec) => {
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
                  const ded = rec.deductions ?? 0;
                  const gross = rec.grossPay ?? net + ded;
                  const sav = rec.savingsFund ?? rec.suggestedSavings ?? 0;
                  const emg = rec.emergencyFund ?? 0;
                  const rem =
                    rec.finalRemainingBalance ?? net - exp - sav - emg;

                  return (
                    <tr key={rec.id} className="hover:bg-sky-50/40">
                      <td className="py-3 pr-3">
                        <span className="font-semibold text-slate-900 block">
                          {rec.monthLabel} · {rec.scopeLabel}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {EMPLOYMENT_TYPE_LABELS[rec.employmentType]} · Rate{' '}
                          {formatPeso(rec.dailyRate)} ·{' '}
                          {new Date(rec.generatedAtIso).toLocaleDateString(
                            'en-PH'
                          )}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-slate-900">
                        {formatPeso(gross)}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-rose-600">
                        -{formatPeso(ded)}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-orange-600">
                        -{formatPeso(exp)}
                      </td>
                      <td className="py-3 px-2 text-right font-mono font-semibold text-emerald-700">
                        +{formatPeso(sav)}
                      </td>
                      <td className="py-3 px-2 text-right font-mono font-semibold text-amber-700">
                        +{formatPeso(emg)}
                      </td>
                      <td
                        className={`py-3 px-2 text-right font-mono font-bold ${
                          rem >= 0 ? 'text-sky-700' : 'text-rose-700'
                        }`}
                      >
                        {formatPeso(rem)}
                      </td>
                      <td className="py-3 pl-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onLoadGeneratedBudget(rec.monthKey, rec.scope)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-md"
                          >
                            <FolderOpen className="w-3 h-3" />
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteGeneratedBudget(rec.id)}
                            aria-label={`Delete savings record ${rec.monthLabel} ${rec.scopeLabel}`}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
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
                    Filtered Total ({filteredRows.length}{' '}
                    {filteredRows.length === 1 ? 'entry' : 'entries'})
                  </td>
                  <td className="py-3 px-2 text-right font-mono">
                    {formatPeso(totals.gross)}
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-rose-600">
                    -{formatPeso(totals.deductions)}
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-orange-600">
                    -{formatPeso(totals.expenses)}
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-emerald-700">
                    +{formatPeso(totals.savingsFund)}
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-amber-700">
                    +{formatPeso(totals.emergencyFund)}
                  </td>
                  <td
                    className={`py-3 px-2 text-right font-mono ${
                      totals.remainingBalance >= 0
                        ? 'text-sky-700'
                        : 'text-rose-700'
                    }`}
                  >
                    {formatPeso(totals.remainingBalance)}
                  </td>
                  <td className="py-3 pl-2" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
