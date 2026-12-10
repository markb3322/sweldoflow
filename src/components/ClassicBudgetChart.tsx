import React from 'react';
import { formatPeso } from '../utils/payrollEngine';

interface ClassicBudgetChartProps {
  quincenasIncome: number;
  katapusanIncome: number;
  totalExpenses: number;
  totalSavings: number;
  remainingSpending: number;
}

export const ClassicBudgetChart: React.FC<ClassicBudgetChartProps> = ({
  quincenasIncome,
  katapusanIncome,
  totalExpenses,
  totalSavings,
  remainingSpending,
}) => {
  const items = [
    {
      label: 'Quincenas (15th) Net Pay',
      value: quincenasIncome,
      barColor: 'bg-sky-500',
      textColor: 'text-sky-700',
    },
    {
      label: 'Katapusan (30th) Net Pay',
      value: katapusanIncome,
      barColor: 'bg-blue-600',
      textColor: 'text-blue-700',
    },
    {
      label: 'Total Monthly Expenses',
      value: totalExpenses,
      barColor: 'bg-orange-500',
      textColor: 'text-orange-700',
    },
    {
      label: 'Target Savings & Emergency',
      value: totalSavings,
      barColor: 'bg-emerald-500',
      textColor: 'text-emerald-700',
    },
    {
      label: 'Available Spending Balance',
      value: Math.max(0, remainingSpending),
      barColor: 'bg-sky-400',
      textColor: 'text-slate-800',
    },
  ];

  const maxVal = Math.max(...items.map((i) => i.value), 1000);
  const totalOutflowAndSave = Math.max(
    1,
    totalExpenses + totalSavings + Math.max(0, remainingSpending)
  );

  return (
    <div className="glass-panel rounded-2xl p-4 sm:p-7 shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-sky-100 pb-4">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-slate-900">
            Classic Budget Allocation Chart
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Clean horizontal bar comparison across paydays, expenses, savings, and spending balance
          </p>
        </div>
        <div className="text-xs font-mono text-slate-600 shrink-0">
          Peak Scale: <strong className="text-slate-900">{formatPeso(maxVal)}</strong>
        </div>
      </div>

      {/* Horizontal Comparative Bars */}
      <div className="space-y-4">
        {items.map((item) => {
          const pct = Math.min(100, Math.round((item.value / maxVal) * 100));
          return (
            <div key={item.label} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-xs sm:text-sm">
                <span className="font-medium text-slate-700 min-w-0 truncate">
                  {item.label}
                </span>
                <span className={`font-mono font-bold shrink-0 ${item.textColor}`}>
                  {formatPeso(item.value)}
                </span>
              </div>
              <div className="h-4 w-full bg-slate-100 rounded-lg overflow-hidden">
                <div
                  className={`h-full rounded-lg transition-all duration-300 ${item.barColor}`}
                  style={{ width: `${item.value > 0 ? Math.max(2, pct) : 0}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Stacked Allocation Ratio Strip */}
      <div className="pt-4 border-t border-sky-100 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-800">
            Monthly Cash Allocation Split
          </span>
          <span className="font-mono shrink-0">100% of Net Budget</span>
        </div>
        <div className="h-4 w-full rounded-lg overflow-hidden flex bg-slate-100">
          <div
            className="bg-orange-500 h-full transition-all"
            style={{
              width: `${Math.round((totalExpenses / totalOutflowAndSave) * 100)}%`,
            }}
            title={`Expenses: ${formatPeso(totalExpenses)}`}
          />
          <div
            className="bg-emerald-500 h-full transition-all"
            style={{
              width: `${Math.round((totalSavings / totalOutflowAndSave) * 100)}%`,
            }}
            title={`Savings: ${formatPeso(totalSavings)}`}
          />
          <div
            className="bg-sky-500 h-full transition-all"
            style={{
              width: `${Math.round(
                (Math.max(0, remainingSpending) / totalOutflowAndSave) * 100
              )}%`,
            }}
            title={`Spending: ${formatPeso(remainingSpending)}`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-orange-500 shrink-0" />
            Expenses ({Math.round((totalExpenses / totalOutflowAndSave) * 100)}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 shrink-0" />
            Savings & Reserve ({Math.round((totalSavings / totalOutflowAndSave) * 100)}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-sky-500 shrink-0" />
            Spending Money ({Math.round((Math.max(0, remainingSpending) / totalOutflowAndSave) * 100)}%)
          </span>
        </div>
      </div>
    </div>
  );
};
