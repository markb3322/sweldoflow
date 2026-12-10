import React, { useMemo, useRef, useState } from 'react';
import {
  CalendarRange,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
} from 'lucide-react';
import {
  ExpenseItem,
  GlobalBenefitsConfig,
  ImportantEvent,
  PayrollMonthState,
  PayrollScope,
  UserSavingsProfile,
} from '../types/payroll';
import {
  calculateMonthlyBudget,
  createDefaultMonthState,
  formatPeso,
  getMonthKey,
  MONTH_NAMES,
} from '../utils/payrollEngine';
import { loadLocalMonthExpenses } from '../utils/storageSync';

interface YearlyBalanceSummaryProps {
  monthState: PayrollMonthState;
  savedMonths: PayrollMonthState[];
  expenses: ExpenseItem[];
  savings: UserSavingsProfile;
  benefitsConfig: GlobalBenefitsConfig;
  importantEvents: ImportantEvent[];
  payrollScope: PayrollScope;
  onChangeScope: (scope: PayrollScope) => void;
  onSelectMonth: (year: number, month: number) => void;
}

export const YearlyBalanceSummary: React.FC<YearlyBalanceSummaryProps> = ({
  monthState,
  savedMonths,
  expenses,
  savings,
  benefitsConfig,
  importantEvents,
  payrollScope,
  onChangeScope,
  onSelectMonth,
}) => {
  const [selectedYear, setSelectedYear] = useState<number>(monthState.year);
  const [showMonthlyTable, setShowMonthlyTable] = useState<boolean>(false);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);

  const availableYears = useMemo(() => {
    const base = new Set<number>([
      monthState.year - 1,
      monthState.year,
      monthState.year + 1,
      monthState.year + 2,
    ]);
    savedMonths.forEach((m) => base.add(m.year));
    return Array.from(base).sort((a, b) => a - b);
  }, [monthState.year, savedMonths]);

  const savedMap = useMemo(() => {
    const map = new Map<string, PayrollMonthState>();
    savedMonths.forEach((m) => map.set(m.monthKey, m));
    // Always prioritize live active monthState
    map.set(monthState.monthKey, monthState);
    return map;
  }, [savedMonths, monthState]);

  const yearlyData = useMemo(() => {
    const rows = Array.from({ length: 12 }, (_, idx) => {
      const mNum = idx + 1;
      const mKey = getMonthKey(selectedYear, mNum);
      const saved = savedMap.get(mKey);
      const stateToCalc =
        saved ||
        createDefaultMonthState(
          selectedYear,
          mNum,
          monthState.dailyRate,
          monthState.employmentType
        );

      const monthExpenses =
        mKey === monthState.monthKey
          ? expenses
          : loadLocalMonthExpenses(mKey) ?? [];

      const calc = calculateMonthlyBudget(
        stateToCalc,
        monthExpenses,
        savings,
        benefitsConfig,
        importantEvents
      );

      const qIncome = calc.quincenas.expectedNetSalary;
      const kIncome = calc.katapusan.expectedNetSalary;
      const wIncome = calc.totalExpectedTakeHome;

      const qExp = calc.quincenas.totalExpenses;
      const kExp = calc.katapusan.totalExpenses;
      const wExp = calc.totalMonthlyExpenses;

      const qRem = calc.quincenas.availableSpendingMoney;
      const kRem = calc.katapusan.availableSpendingMoney;
      const wRem = calc.totalAvailableSpending;

      return {
        monthNum: mNum,
        monthKey: mKey,
        monthName: MONTH_NAMES[idx],
        isSaved: Boolean(saved),
        qIncome,
        kIncome,
        wIncome,
        qExp,
        kExp,
        wExp,
        qRem,
        kRem,
        wRem,
      };
    });

    const pick = (r: (typeof rows)[number]) => {
      if (payrollScope === 'quincenas') {
        return { income: r.qIncome, exp: r.qExp, rem: r.qRem };
      }
      if (payrollScope === 'katapusan') {
        return { income: r.kIncome, exp: r.kExp, rem: r.kRem };
      }
      return { income: r.wIncome, exp: r.wExp, rem: r.wRem };
    };

    let fullYearIncome = 0;
    let fullYearExpenses = 0;
    let fullYearRemaining = 0;

    let savedOnlyCount = 0;
    let savedOnlyIncome = 0;
    let savedOnlyExpenses = 0;
    let savedOnlyRemaining = 0;

    rows.forEach((r) => {
      const val = pick(r);
      fullYearIncome += val.income;
      fullYearExpenses += val.exp;
      fullYearRemaining += val.rem;

      if (r.isSaved) {
        savedOnlyCount += 1;
        savedOnlyIncome += val.income;
        savedOnlyExpenses += val.exp;
        savedOnlyRemaining += val.rem;
      }
    });

    return {
      rows,
      fullYearIncome,
      fullYearExpenses,
      fullYearRemaining,
      savedOnlyCount,
      savedOnlyIncome,
      savedOnlyExpenses,
      savedOnlyRemaining,
    };
  }, [
    selectedYear,
    savedMap,
    monthState.dailyRate,
    monthState.employmentType,
    expenses,
    savings,
    benefitsConfig,
    importantEvents,
    payrollScope,
  ]);

  const scopeTitle =
    payrollScope === 'quincenas'
      ? 'Quincenas (1–15)'
      : payrollScope === 'katapusan'
      ? 'Katapusan (16–End)'
      : 'Whole Month (Jan–Dec)';

  const slideTable = (dir: 'left' | 'right') => {
    if (!tableScrollRef.current) return;
    tableScrollRef.current.scrollBy({
      left: dir === 'left' ? -240 : 240,
      behavior: 'smooth',
    });
  };

  return (
    <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
      {/* Header + Year + Scope Choices */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-sky-100 pb-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-sky-700">
            <CalendarRange className="w-4 h-4 shrink-0" />
            <span className="text-xs font-semibold uppercase tracking-wide">
              Yearly Total Remaining Balance ({selectedYear})
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            Annual Remaining Balance — {scopeTitle}
          </h2>
          <p className="text-xs text-slate-500">
            Total remaining balance across {selectedYear} after expenses, deductions, savings fund, and emergency fund per Quincenas, Katapusan, or Whole Month.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto min-w-0">
          <select
            aria-label="Select Year for Yearly Balance"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="px-3 py-1.5 text-xs font-semibold bg-white border border-sky-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-sky-100/80 border border-sky-200 rounded-xl w-full sm:w-auto max-w-full">
            {(
              [
                ['whole_month', 'Whole Month', '12 mo'],
                ['quincenas', 'Quincenas', '1–15'],
                ['katapusan', 'Katapusan', '16–End'],
              ] as const
            ).map(([key, title, sub]) => (
              <button
                key={key}
                type="button"
                onClick={() => onChangeScope(key)}
                className={`px-1.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors text-center leading-tight min-w-0 ${
                  payrollScope === key
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <span className="block sm:inline truncate">{title}</span>
                <span className="block sm:inline sm:ml-1 text-[10px] sm:text-xs font-mono opacity-80">
                  ({sub})
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4 Yearly Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="navy-glass-panel rounded-xl p-4 text-white space-y-1">
          <span className="text-[11px] font-medium text-sky-300 block">
            Full Year Remaining Balance ({selectedYear})
          </span>
          <div className="text-xl font-mono font-bold text-white">
            {formatPeso(yearlyData.fullYearRemaining)}
          </div>
          <span className="text-[11px] text-sky-200 block">
            12-month total · {scopeTitle}
          </span>
        </div>

        <div className="rounded-xl p-4 bg-emerald-50/70 border border-emerald-200 space-y-1">
          <span className="text-[11px] font-medium text-emerald-800 block">
            Saved Months Only ({yearlyData.savedOnlyCount} mo)
          </span>
          <div className="text-xl font-mono font-bold text-emerald-700">
            {formatPeso(yearlyData.savedOnlyRemaining)}
          </div>
          <span className="text-[11px] text-emerald-700/80 block">
            From your edited months in {selectedYear}
          </span>
        </div>

        <div className="rounded-xl p-4 bg-sky-50/70 border border-sky-100 space-y-1">
          <span className="text-[11px] font-medium text-slate-600 block">
            Yearly Net Take-Home ({selectedYear})
          </span>
          <div className="text-xl font-mono font-bold text-sky-700">
            {formatPeso(yearlyData.fullYearIncome)}
          </div>
          <span className="text-[11px] text-slate-500 block">
            Saved months: {formatPeso(yearlyData.savedOnlyIncome)}
          </span>
        </div>

        <div className="rounded-xl p-4 bg-orange-50/60 border border-orange-200 space-y-1">
          <span className="text-[11px] font-medium text-slate-600 block">
            Yearly Total Expenses ({selectedYear})
          </span>
          <div className="text-xl font-mono font-bold text-orange-600">
            {formatPeso(yearlyData.fullYearExpenses)}
          </div>
          <span className="text-[11px] text-slate-500 block">
            Saved months: {formatPeso(yearlyData.savedOnlyExpenses)}
          </span>
        </div>
      </div>

      {/* Expandable 12-Month Breakdown Table */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={() => setShowMonthlyTable((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors"
        >
          {showMonthlyTable ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              Hide Jan–Dec {selectedYear} Breakdown
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              View Jan–Dec {selectedYear} Breakdown Table
            </>
          )}
        </button>

        {showMonthlyTable && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => slideTable('left')}
              aria-label="Slide yearly table left"
              className="p-1.5 text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => slideTable('right')}
              aria-label="Slide yearly table right"
              className="p-1.5 text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {showMonthlyTable && (
        <div
          ref={tableScrollRef}
          className="overflow-x-auto pb-2 -mx-2 px-2 scroll-smooth"
        >
          <table className="w-full min-w-[680px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                <th className="py-2.5 pr-3">Month ({selectedYear})</th>
                <th className="py-2.5 px-2">Source</th>
                <th className="py-2.5 px-2 text-right">Quincenas (1–15)</th>
                <th className="py-2.5 px-2 text-right">Katapusan (16–End)</th>
                <th className="py-2.5 pl-2 text-right">Whole Month</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-50">
              {yearlyData.rows.map((r) => {
                const isActive = r.monthKey === monthState.monthKey;
                return (
                  <tr
                    key={r.monthKey}
                    className={`transition-colors ${
                      isActive ? 'bg-sky-50/80' : 'hover:bg-sky-50/40'
                    }`}
                  >
                    <td className="py-2 pr-3 font-semibold text-slate-900">
                      <button
                        type="button"
                        onClick={() => onSelectMonth(selectedYear, r.monthNum)}
                        className="hover:text-sky-700 hover:underline text-left"
                      >
                        {r.monthName}
                      </button>
                    </td>
                    <td className="py-2 px-2 text-[11px]">
                      <span
                        className={
                          r.isSaved
                            ? 'font-semibold text-emerald-700'
                            : 'text-slate-400'
                        }
                      >
                        {r.isSaved ? 'Saved' : 'Projected'}
                      </span>
                    </td>
                    <td
                      className={`py-2 px-2 text-right font-mono ${
                        payrollScope === 'quincenas'
                          ? 'font-bold text-sky-700'
                          : 'text-slate-700'
                      }`}
                    >
                      {formatPeso(r.qRem)}
                    </td>
                    <td
                      className={`py-2 px-2 text-right font-mono ${
                        payrollScope === 'katapusan'
                          ? 'font-bold text-sky-700'
                          : 'text-slate-700'
                      }`}
                    >
                      {formatPeso(r.kRem)}
                    </td>
                    <td
                      className={`py-2 pl-2 text-right font-mono ${
                        payrollScope === 'whole_month'
                          ? 'font-bold text-slate-900'
                          : 'text-slate-700'
                      }`}
                    >
                      {formatPeso(r.wRem)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-sky-200 bg-sky-50/60 font-bold text-slate-900">
                <td className="py-2.5 pr-3">Total ({selectedYear})</td>
                <td className="py-2.5 px-2 text-[11px] text-slate-500">
                  12 Months
                </td>
                <td className="py-2.5 px-2 text-right font-mono">
                  {formatPeso(
                    yearlyData.rows.reduce((sum, r) => sum + r.qRem, 0)
                  )}
                </td>
                <td className="py-2.5 px-2 text-right font-mono">
                  {formatPeso(
                    yearlyData.rows.reduce((sum, r) => sum + r.kRem, 0)
                  )}
                </td>
                <td className="py-2.5 pl-2 text-right font-mono text-sky-700">
                  {formatPeso(
                    yearlyData.rows.reduce((sum, r) => sum + r.wRem, 0)
                  )}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
};
