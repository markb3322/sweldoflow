import React from 'react';
import { MonthlyBudgetCalculation, UserSavingsProfile } from '../types/payroll';
import { formatPeso } from '../utils/payrollEngine';

interface DashboardChartsProps {
  calc: MonthlyBudgetCalculation;
  savings: UserSavingsProfile;
}

const CATEGORY_COLORS = [
  '#0284c7',
  '#2563eb',
  '#0d9488',
  '#f97316',
  '#6366f1',
  '#0ea5e9',
  '#64748b',
];

export const DashboardCharts: React.FC<DashboardChartsProps> = ({
  calc,
  savings,
}) => {
  const maxIncomeExpense = Math.max(
    calc.totalExpectedTakeHome,
    calc.totalMonthlyExpenses,
    calc.totalRemainingBalance,
    100
  );

  const maxPeriodVal = Math.max(
    calc.quincenas.expectedNetSalary,
    calc.katapusan.expectedNetSalary,
    calc.quincenas.totalExpenses,
    calc.katapusan.totalExpenses,
    100
  );

  const savingsPct =
    savings.savingsTarget > 0
      ? Math.min(
          100,
          Math.round((savings.accumulatedSavings / savings.savingsTarget) * 100)
        )
      : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* 1. Income vs Expenses */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Income vs. Expenses
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Monthly net take-home pay compared against planned outflows
          </p>
        </div>

        <div className="space-y-4 pt-1">
          {[
            {
              label: 'Expected Net Income',
              val: calc.totalExpectedTakeHome,
              color: 'bg-sky-600',
            },
            {
              label: 'Total Monthly Expenses',
              val: calc.totalMonthlyExpenses,
              color: 'bg-orange-500',
            },
            {
              label: 'Remaining Balance',
              val: Math.max(0, calc.totalRemainingBalance),
              color: 'bg-emerald-600',
            },
          ].map((row) => {
            const widthPct = Math.min(
              100,
              Math.round((row.val / maxIncomeExpense) * 100)
            );
            return (
              <div key={row.label} className="space-y-1.5">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="font-medium text-slate-700 min-w-0 truncate">
                    {row.label}
                  </span>
                  <span className="font-mono font-semibold text-slate-900 shrink-0">
                    {formatPeso(row.val)}
                  </span>
                </div>
                <div className="h-3.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${row.color}`}
                    style={{ width: `${row.val > 0 ? Math.max(2, widthPct) : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Quincenas vs Katapusan Comparison */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Quincenas vs. Katapusan Comparison
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Side-by-side net pay, assigned bills, and surplus per payday
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          {[calc.quincenas, calc.katapusan].map((p) => {
            const maxBarPx = 96;
            const incH = Math.round((p.expectedNetSalary / maxPeriodVal) * maxBarPx);
            const expH = Math.round((p.totalExpenses / maxPeriodVal) * maxBarPx);
            const remH = Math.round(
              (Math.max(0, p.remainingBalance) / maxPeriodVal) * maxBarPx
            );
            return (
              <div
                key={p.period}
                className="p-3.5 sm:p-4 rounded-xl bg-sky-50/60 border border-sky-100 space-y-3 min-w-0"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-800">
                  <span className="truncate">
                    {p.period === 'quincenas' ? '15th Payday' : '30th Payday'}
                  </span>
                  <span className="font-mono text-sky-700 shrink-0">
                    {p.workingDays}d worked
                  </span>
                </div>

                {/* Bar Plot Area + Separate Baseline Labels (prevents bar/text overlap) */}
                <div>
                  <div className="h-28 px-2 flex items-end justify-around gap-3 border-b border-sky-200">
                    <div className="w-1/3 flex justify-center">
                      <div
                        className="w-full max-w-[30px] bg-sky-600 rounded-t-md transition-all"
                        style={{
                          height: `${p.expectedNetSalary > 0 ? Math.max(6, incH) : 2}px`,
                        }}
                        title={`Pay: ${formatPeso(p.expectedNetSalary)}`}
                      />
                    </div>
                    <div className="w-1/3 flex justify-center">
                      <div
                        className="w-full max-w-[30px] bg-orange-500 rounded-t-md transition-all"
                        style={{
                          height: `${p.totalExpenses > 0 ? Math.max(6, expH) : 2}px`,
                        }}
                        title={`Bills: ${formatPeso(p.totalExpenses)}`}
                      />
                    </div>
                    <div className="w-1/3 flex justify-center">
                      <div
                        className="w-full max-w-[30px] bg-emerald-600 rounded-t-md transition-all"
                        style={{
                          height: `${p.remainingBalance > 0 ? Math.max(6, remH) : 2}px`,
                        }}
                        title={`Left: ${formatPeso(p.remainingBalance)}`}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3 px-2 pt-1.5 text-center text-[11px] font-medium text-slate-600">
                    <span>Pay</span>
                    <span>Bills</span>
                    <span>Left</span>
                  </div>
                </div>

                <div className="text-[11px] font-mono space-y-1 text-slate-700 pt-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span>Net:</span>
                    <span className="font-semibold text-slate-900">
                      {formatPeso(p.expectedNetSalary)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Bills:</span>
                    <span className="text-orange-700">
                      {formatPeso(p.totalExpenses)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Left:</span>
                    <span
                      className={`font-semibold ${
                        p.remainingBalance >= 0
                          ? 'text-emerald-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {formatPeso(p.remainingBalance)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Expense Breakdown */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Expense Breakdown by Category
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Proportion of monthly expenses across your active categories
          </p>
        </div>

        {calc.expenseBreakdownByCategory.length === 0 ||
        calc.totalMonthlyExpenses === 0 ? (
          <p className="text-xs text-slate-400 py-6">
            Add expense amounts to visualize your spending distribution.
          </p>
        ) : (
          <div className="space-y-3">
            {calc.expenseBreakdownByCategory.map((cat, idx) => {
              const pct = Math.round(
                (cat.amount / calc.totalMonthlyExpenses) * 100
              );
              const color = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
              return (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium text-slate-700 min-w-0 truncate">
                      {cat.category}
                    </span>
                    <span className="font-mono text-slate-800 shrink-0">
                      {formatPeso(cat.amount)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${cat.amount > 0 ? Math.max(2, pct) : 0}%`,
                        backgroundColor: color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Savings Goal Progress */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4 flex flex-col justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Savings Target Progress
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Accumulated personal savings plus monthly reserve balance
          </p>
        </div>

        <div className="space-y-3.5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <span className="text-xs text-slate-500 block">
                Current Accumulated Savings
              </span>
              <span className="text-xl sm:text-2xl font-mono font-bold text-slate-900">
                {formatPeso(savings.accumulatedSavings)}
              </span>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-xs text-slate-500 block">Target Goal</span>
              <span className="text-base font-mono font-semibold text-sky-700">
                {formatPeso(savings.savingsTarget)}
              </span>
            </div>
          </div>

          <div className="h-4 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${savingsPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span className="font-mono font-semibold text-sky-700">
              {savingsPct}% of goal reached
            </span>
            <span>
              Emergency Fund:{' '}
              <strong className="font-mono text-slate-900">
                {formatPeso(savings.emergencyFund)}
              </strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
