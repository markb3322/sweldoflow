import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  FileDown,
  FileText,
  History,
  Receipt,
  Save,
  Trash2,
} from 'lucide-react';
import {
  PrivateExpenseItem,
  PrivateGeneratedBudgetRecord,
  PrivatePaydayScope,
  PrivatePayrollHistoryRecord,
  PrivatePayrollMonthState,
  PrivateSalaryCalculation,
  PrivateThirteenthMonthRecord,
  UserSavingsProfile,
} from '../types/payroll';
import { calculatePrivateBudgetByScope } from '../utils/privatePayrollEngine';
import { formatPeso, MONTH_NAMES } from '../utils/payrollEngine';
import {
  exportPrivateGeneratedBudgetPdf,
  exportPrivatePayrollPdf,
  exportThirteenthMonthPdf,
} from '../utils/privatePdfExport';

interface PrivateReportsPageProps {
  monthState: PrivatePayrollMonthState;
  calc: PrivateSalaryCalculation;
  expenses: PrivateExpenseItem[];
  generatedBudgets: PrivateGeneratedBudgetRecord[];
  history: PrivatePayrollHistoryRecord[];
  thirteenthRecord: PrivateThirteenthMonthRecord;
  thirteenthEstNet: number;
  savings: UserSavingsProfile;
  employeeEmail: string;
  onGenerateBudgetReport: (
    scope: PrivatePaydayScope,
    scopeLabel: string
  ) => void;
  onSaveSnapshot: () => void;
  onDeleteGeneratedBudget: (id: string) => void;
  onDeleteHistory: (id: string) => void;
  onOpenExpenses: () => void;
}

const SCOPE_OPTIONS: { value: PrivatePaydayScope; label: string }[] = [
  { value: 'first_payday', label: 'First Payday (Quincenas / 15th)' },
  { value: 'second_payday', label: 'Second Payday (Katapusan / 30th)' },
  { value: 'monthly_budget', label: 'Monthly Budget' },
  { value: 'thirteenth_month', label: '13th Month Pay Budget' },
];

type ReportFilter = 'all' | PrivatePaydayScope;

export const PrivateReportsPage: React.FC<PrivateReportsPageProps> = ({
  monthState,
  calc,
  expenses,
  generatedBudgets,
  history,
  thirteenthRecord,
  thirteenthEstNet,
  savings,
  employeeEmail,
  onGenerateBudgetReport,
  onSaveSnapshot,
  onDeleteGeneratedBudget,
  onDeleteHistory,
  onOpenExpenses,
}) => {
  const [selectedScope, setSelectedScope] =
    useState<PrivatePaydayScope>('monthly_budget');
  const [reportFilter, setReportFilter] = useState<ReportFilter>('all');

  const monthLabel = `${MONTH_NAMES[monthState.month - 1]} ${monthState.year}`;
  const selectedScopeLabel =
    SCOPE_OPTIONS.find((s) => s.value === selectedScope)?.label ||
    'Monthly Budget';

  const previewSummary = useMemo(
    () =>
      calculatePrivateBudgetByScope(
        selectedScope,
        calc,
        monthState,
        expenses,
        thirteenthEstNet,
        savings.monthlySavingsAllocation,
        savings.monthlyEmergencyAllocation
      ),
    [
      selectedScope,
      calc,
      monthState,
      expenses,
      thirteenthEstNet,
      savings.monthlySavingsAllocation,
      savings.monthlyEmergencyAllocation,
    ]
  );

  const filteredReports = useMemo(() => {
    if (reportFilter === 'all') return generatedBudgets;
    return generatedBudgets.filter((rep) => rep.scope === reportFilter);
  }, [generatedBudgets, reportFilter]);

  return (
    <div className="space-y-6">
      {/* Header + Generate & Export Actions */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-indigo-700">
              <FileText className="w-4 h-4 shrink-0" />
              <span className="text-xs font-semibold">
                Private Employee Report Generator &amp; Archive
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              Generate Reports &amp; PDF Exports ({monthLabel})
            </h1>
            <p className="text-xs text-slate-600">
              Generate separate payday reports from your Expenses Budget Plan, save monthly payroll snapshots, and download Bondpaper PDFs.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenExpenses}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors whitespace-nowrap"
            >
              <Receipt className="w-3.5 h-3.5 text-sky-700" />
              Edit Expenses Plan
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                exportPrivatePayrollPdf(
                  monthState,
                  calc,
                  expenses,
                  employeeEmail
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white royal-header-bar rounded-xl whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              Export Payroll &amp; Expenses PDF
            </button>
            <button
              type="button"
              onClick={() =>
                exportThirteenthMonthPdf(
                  thirteenthRecord,
                  monthState.employeeName || 'Private Employee'
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              Export 13th Month PDF
            </button>
          </div>
        </div>

        {/* Report Scope Selector + Generate CTA */}
        <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-100 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Generate Payday Budget Report
              </h2>
              <p className="text-xs text-slate-600">
                Choose a payday scope below to preview and archive a separate report for that period.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  onGenerateBudgetReport(selectedScope, selectedScopeLabel)
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                Generate {selectedScopeLabel.split(' (')[0]} Report
              </button>
              <button
                type="button"
                onClick={onSaveSnapshot}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition-colors whitespace-nowrap"
              >
                <History className="w-3.5 h-3.5" />
                Save Payroll Snapshot
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {SCOPE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSelectedScope(opt.value)}
                className={`px-3 py-2 text-xs font-semibold rounded-xl border text-left transition-colors ${
                  selectedScope === opt.value
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 pt-1 text-xs">
            <div className="p-3 rounded-xl bg-white border border-sky-200">
              <span className="text-[11px] text-slate-500 block">
                Estimated Net Pay
              </span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {formatPeso(previewSummary.estimatedNetPay)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-white border border-sky-200">
              <span className="text-[11px] text-slate-500 block">
                Actual Take-Home
              </span>
              <span className="font-mono font-bold text-sky-700 tabular-nums">
                {previewSummary.actualTakeHomePay > 0
                  ? formatPeso(previewSummary.actualTakeHomePay)
                  : 'Using Est.'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-white border border-sky-200">
              <span className="text-[11px] text-slate-500 block">
                Scoped Expenses ({previewSummary.scopedExpenses.length})
              </span>
              <span className="font-mono font-bold text-orange-600 tabular-nums">
                -{formatPeso(previewSummary.totalExpenses)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-white border border-sky-200">
              <span className="text-[11px] text-slate-500 block">
                Savings + Emergency
              </span>
              <span className="font-mono font-bold text-emerald-700 tabular-nums">
                -{formatPeso(previewSummary.reservedSavings + previewSummary.reservedEmergency)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-900 text-white col-span-2 lg:col-span-1">
              <span className="text-[11px] text-sky-300 block">
                Report Balance
              </span>
              <span className="font-mono font-bold tabular-nums">
                {formatPeso(previewSummary.remainingBalance)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Saved Payday Budget Reports & Payroll History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-sky-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Saved Payday Budget Reports ({filteredReports.length})
              </h2>
              <p className="text-xs text-slate-500">
                Individual archived reports per payday with one-click PDF downloads.
              </p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All Reports'],
                ['first_payday', 'First Payday'],
                ['second_payday', 'Second Payday'],
                ['monthly_budget', 'Monthly'],
                ['thirteenth_month', '13th Month'],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setReportFilter(val)}
                className={`px-3 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
                  reportFilter === val
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {filteredReports.length === 0 ? (
            <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 p-6 text-center text-xs text-slate-500">
              No saved reports for this filter yet. Click &quot;Generate Report&quot; above after adding expenses in your Budget Plan.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredReports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-3.5 rounded-xl bg-white border border-sky-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <span className="font-bold text-slate-900 block truncate">
                      {rep.monthLabel} · {rep.scopeLabel}
                    </span>
                    <span className="text-[11px] font-mono text-slate-600 block tabular-nums">
                      Est Net {formatPeso(rep.estimatedNetSalary)} · Actual{' '}
                      {rep.actualTakeHomePay > 0
                        ? formatPeso(rep.actualTakeHomePay)
                        : 'Pending'}{' '}
                      · Exp {formatPeso(rep.totalExpenses)} · Left{' '}
                      <strong className="text-sky-700">
                        {formatPeso(rep.remainingBalance)}
                      </strong>
                    </span>
                    <span className="text-[11px] text-slate-500 block">
                      {rep.expenseItems.length} item(s) · Saved{' '}
                      {new Date(rep.generatedAtIso).toLocaleDateString('en-PH')}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        exportPrivateGeneratedBudgetPdf(
                          rep,
                          monthState.employeeName || 'Private Employee',
                          monthState.companyName || 'Private Employer',
                          employeeEmail
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteGeneratedBudget(rep.id)}
                      aria-label={`Delete report ${rep.monthLabel}`}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
          <div className="border-b border-sky-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">
              Private Payroll History ({history.length})
            </h2>
            <p className="text-xs text-slate-500">
              Archived monthly salary snapshots comparing gross, deductions, net pay, and savings.
            </p>
          </div>

          {history.length === 0 ? (
            <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 p-6 text-center text-xs text-slate-500">
              No monthly payroll snapshots saved yet. Click &quot;Save Payroll Snapshot&quot; above or from Payroll &amp; Calendar.
            </div>
          ) : (
            <div className="space-y-2.5">
              {history.map((h) => (
                <div
                  key={h.id}
                  className="p-3.5 rounded-xl bg-white border border-sky-200 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <span className="font-bold text-slate-900 block truncate">
                      {h.label}
                    </span>
                    <span className="text-[11px] font-mono text-slate-600 block tabular-nums">
                      Gross {formatPeso(h.grossSalary)} · Ded{' '}
                      {formatPeso(h.totalEmployeeDeductions)} · Est Net{' '}
                      <strong className="text-emerald-700">
                        {formatPeso(h.estimatedNetSalary)}
                      </strong>
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 block tabular-nums">
                      Actual {h.actualTakeHomePay > 0 ? formatPeso(h.actualTakeHomePay) : 'Pending'} · Exp {formatPeso(h.totalExpenses)} · Savings {formatPeso(h.savingsAllocated)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteHistory(h.id)}
                    aria-label={`Delete snapshot ${h.label}`}
                    className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
