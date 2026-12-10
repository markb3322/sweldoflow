import React from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Lightbulb,
  PiggyBank,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { MonthlyBudgetCalculation, PayrollScope } from '../types/payroll';
import { formatPeso } from '../utils/payrollEngine';

interface BudgetResultStripProps {
  calc: MonthlyBudgetCalculation;
  payrollScope: PayrollScope;
  onOpenWallet: () => void;
  onOpenExpenses: () => void;
}

export const BudgetResultStrip: React.FC<BudgetResultStripProps> = ({
  calc,
  payrollScope,
  onOpenWallet,
  onOpenExpenses,
}) => {
  const katapusanEndDay =
    calc.katapusan.dateRangeLabel.split('–')[1]?.trim() || '30';

  const qShow = payrollScope !== 'katapusan';
  const kShow = payrollScope !== 'quincenas';

  const totalSavingsShown =
    payrollScope === 'quincenas'
      ? calc.quincenas.suggestedSavings
      : payrollScope === 'katapusan'
      ? calc.katapusan.suggestedSavings
      : calc.totalSuggestedSavings;

  const totalEmergencyShown =
    payrollScope === 'quincenas'
      ? calc.quincenas.suggestedEmergencyFund
      : payrollScope === 'katapusan'
      ? calc.katapusan.suggestedEmergencyFund
      : calc.totalSuggestedEmergency;

  const totalExtraShown =
    payrollScope === 'quincenas'
      ? calc.quincenas.availableSpendingMoney
      : payrollScope === 'katapusan'
      ? calc.katapusan.availableSpendingMoney
      : calc.totalAvailableSpending;

  return (
    <div className="glass-panel rounded-2xl overflow-hidden shadow-sm">
      {/* Top Royal Blue Header + Ready Banner */}
      <div className="royal-header-bar px-4 sm:px-6 py-3 flex items-center justify-between gap-2 text-white">
        <span className="text-sm sm:text-base font-bold tracking-tight">
          Budget Result
        </span>
        <button
          type="button"
          onClick={onOpenExpenses}
          className="text-xs font-semibold text-blue-100 hover:text-white underline whitespace-nowrap"
        >
          Manage Expenses
        </button>
      </div>

      <div className="p-4 sm:p-6 space-y-5 bg-gradient-to-b from-[#f0f7ff] to-white">
        {/* Ready Confirmation Pill Strip */}
        <div className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-bold">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Your Budget Plan is Ready!</span>
        </div>

        {/* Quincenas (Blue) vs Katapusan (Purple) Comparison Cards */}
        <div
          className={`grid grid-cols-1 ${
            qShow && kShow ? 'md:grid-cols-2' : ''
          } gap-4`}
        >
          {qShow && (
            <div className="rounded-2xl overflow-hidden border border-blue-200 bg-white shadow-xs">
              <div className="bg-gradient-to-r from-[#0e5dd6] to-[#2584f7] text-white px-4 py-2.5 text-center">
                <span className="text-xs sm:text-sm font-bold block">
                  Quincenas (15th)
                </span>
                <span className="text-[11px] text-blue-100">
                  Days 1–15 · {calc.quincenas.workingDays} regular days
                </span>
              </div>
              <div className="p-4 text-center space-y-2.5">
                <div className="text-2xl font-mono font-extrabold text-slate-900">
                  {formatPeso(calc.quincenas.expectedNetSalary)}
                </div>
                <div className="border-t border-blue-100 pt-2.5 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 block">Expenses</span>
                    <span className="font-mono font-bold text-slate-900">
                      {formatPeso(calc.quincenas.totalExpenses)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Remaining</span>
                    <span
                      className={`font-mono font-bold ${
                        calc.quincenas.remainingBalance >= 0
                          ? 'text-emerald-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {formatPeso(calc.quincenas.remainingBalance)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {kShow && (
            <div className="rounded-2xl overflow-hidden border border-purple-200 bg-white shadow-xs">
              <div className="bg-gradient-to-r from-[#7e22ce] to-[#9333ea] text-white px-4 py-2.5 text-center">
                <span className="text-xs sm:text-sm font-bold block">
                  Katapusan ({katapusanEndDay}th)
                </span>
                <span className="text-[11px] text-purple-100">
                  {calc.katapusan.dateRangeLabel} · {calc.katapusan.workingDays} regular days
                </span>
              </div>
              <div className="p-4 text-center space-y-2.5">
                <div className="text-2xl font-mono font-extrabold text-slate-900">
                  {formatPeso(calc.katapusan.expectedNetSalary)}
                </div>
                <div className="border-t border-purple-100 pt-2.5 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 block">Expenses</span>
                    <span className="font-mono font-bold text-slate-900">
                      {formatPeso(calc.katapusan.totalExpenses)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Remaining</span>
                    <span
                      className={`font-mono font-bold ${
                        calc.katapusan.remainingBalance >= 0
                          ? 'text-emerald-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {formatPeso(calc.katapusan.remainingBalance)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Budget Per Payday Checklist Breakdown */}
        <div className="rounded-2xl border border-blue-200 bg-white p-4 space-y-3">
          <div className="flex items-center gap-2 text-slate-900 border-b border-blue-100 pb-2.5">
            <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
            <h3 className="text-sm font-bold">Budget Per Payday</h3>
          </div>

          <div
            className={`grid grid-cols-1 ${
              qShow && kShow ? 'md:grid-cols-2' : ''
            } gap-4 text-xs`}
          >
            {qShow && (
              <div className="space-y-1.5">
                <span className="font-bold text-blue-700 block text-[11px] uppercase tracking-wide">
                  Quincenas (15th)
                </span>
                {calc.quincenas.assignedExpenses.length === 0 ? (
                  <p className="text-slate-400 italic py-1">
                    No bills assigned to 15th yet.
                  </p>
                ) : (
                  calc.quincenas.assignedExpenses.slice(0, 6).map((item) => (
                    <div
                      key={`q-${item.id}`}
                      className="flex items-center justify-between gap-2 text-slate-700"
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                        <CheckSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="font-mono font-semibold text-slate-900 shrink-0">
                        {formatPeso(item.periodAmount)}
                      </span>
                    </div>
                  ))
                )}
                <div className="flex justify-between pt-2 border-t border-blue-100 font-bold text-slate-900">
                  <span>Total:</span>
                  <span className="font-mono">
                    {formatPeso(calc.quincenas.totalExpenses)}
                  </span>
                </div>
              </div>
            )}

            {kShow && (
              <div className="space-y-1.5">
                <span className="font-bold text-purple-700 block text-[11px] uppercase tracking-wide">
                  Katapusan ({katapusanEndDay}th)
                </span>
                {calc.katapusan.assignedExpenses.length === 0 ? (
                  <p className="text-slate-400 italic py-1">
                    No bills assigned to {katapusanEndDay}th yet.
                  </p>
                ) : (
                  calc.katapusan.assignedExpenses.slice(0, 6).map((item) => (
                    <div
                      key={`k-${item.id}`}
                      className="flex items-center justify-between gap-2 text-slate-700"
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                        <CheckSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="font-mono font-semibold text-slate-900 shrink-0">
                        {formatPeso(item.periodAmount)}
                      </span>
                    </div>
                  ))
                )}
                <div className="flex justify-between pt-2 border-t border-purple-100 font-bold text-slate-900">
                  <span>Total:</span>
                  <span className="font-mono">
                    {formatPeso(calc.katapusan.totalExpenses)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom 3 Fund Summary Cards: Savings, Emergency, Extra Money */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-center space-y-1">
            <PiggyBank className="w-6 h-6 text-emerald-600 mx-auto" />
            <span className="block text-xs font-semibold text-slate-600">
              Savings
            </span>
            <span className="block text-lg font-mono font-extrabold text-slate-900">
              {formatPeso(totalSavingsShown)}
            </span>
          </div>

          <div className="rounded-xl border border-purple-200 bg-purple-50/60 p-3.5 text-center space-y-1">
            <ShieldCheck className="w-6 h-6 text-purple-600 mx-auto" />
            <span className="block text-xs font-semibold text-slate-600">
              Emergency
            </span>
            <span className="block text-lg font-mono font-extrabold text-slate-900">
              {formatPeso(totalEmergencyShown)}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenWallet}
            className="rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100/70 p-3.5 text-center space-y-1 transition-colors"
          >
            <Wallet className="w-6 h-6 text-amber-600 mx-auto" />
            <span className="block text-xs font-semibold text-slate-600">
              Extra Money / Wallet
            </span>
            <span
              className={`block text-lg font-mono font-extrabold ${
                totalExtraShown >= 0 ? 'text-slate-900' : 'text-rose-700'
              }`}
            >
              {formatPeso(totalExtraShown)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
