import React, { useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileDown,
  Image as ImageIcon,
  Layers,
  Pencil,
  Printer,
  Receipt,
  Trash2,
} from 'lucide-react';
import {
  ExpenseItem,
  GeneratedBudgetRecord,
  GlobalBenefitsConfig,
  ImportantEvent,
  MonthlyBudgetCalculation,
  PayrollHistoryRecord,
  PayrollMonthState,
  PayrollScope,
  UserSavingsProfile,
} from '../types/payroll';
import {
  EMPLOYMENT_TYPE_LABELS,
  formatGeneratedDateTime,
  formatPeso,
  getDaysInMonth,
  MONTH_NAMES,
  resolveScopedReportData,
} from '../utils/payrollEngine';
import { exportMonthlyBudgetPdf } from '../utils/pdfExport';
import { QuarterReceiptCard } from './QuarterReceiptCard';
import { ReceiptModal } from './ReceiptModal';

interface BondpaperReportProps {
  monthState: PayrollMonthState;
  calc: MonthlyBudgetCalculation;
  expenses: ExpenseItem[];
  savings: UserSavingsProfile;
  benefitsConfig: GlobalBenefitsConfig;
  importantEvents: ImportantEvent[];
  generatedBudgets: GeneratedBudgetRecord[];
  history: PayrollHistoryRecord[];
  payrollScope: PayrollScope;
  onChangeScope: (scope: PayrollScope) => void;
  onSelectMonthScope: (year: number, month: number, scope: PayrollScope) => void;
  employeeName: string;
  employeeEmail: string;
  onSaveSnapshot: () => void;
  onDeleteHistory: (id: string) => void;
  onLoadHistoryMonth: (monthKey: string) => void;
}

export const BondpaperReport: React.FC<BondpaperReportProps> = ({
  monthState,
  calc: _baseCalc,
  expenses,
  savings,
  benefitsConfig,
  importantEvents,
  generatedBudgets,
  history,
  payrollScope,
  onChangeScope,
  onSelectMonthScope,
  employeeName,
  employeeEmail,
  onSaveSnapshot,
  onDeleteHistory,
  onLoadHistoryMonth,
}) => {
  const daysInMonth = getDaysInMonth(monthState.year, monthState.month);
  const monthLabel = `${MONTH_NAMES[monthState.month - 1]} ${monthState.year}`;

  const scopedResolution = useMemo(
    () =>
      resolveScopedReportData(
        monthState,
        expenses,
        generatedBudgets,
        savings,
        benefitsConfig,
        importantEvents,
        payrollScope
      ),
    [
      monthState,
      expenses,
      generatedBudgets,
      savings,
      benefitsConfig,
      importantEvents,
      payrollScope,
    ]
  );

  const calc = scopedResolution.calc;
  const generatedAtIso = scopedResolution.generatedAtIso;
  const dateGenStr = formatGeneratedDateTime(generatedAtIso);
  const displayEmployeeName =
    (employeeName || '').trim() || 'Personal Payroll Account';

  const scopeLabel =
    payrollScope === 'quincenas'
      ? 'Quincenas (Days 1–15)'
      : payrollScope === 'katapusan'
      ? `Katapusan (Days 16–${daysInMonth})`
      : `Whole Month Combined (Days 1–${daysInMonth})`;
  const empLabel = EMPLOYMENT_TYPE_LABELS[calc.employmentType];
  const isJobOrder = calc.employmentType === 'job_order';

  const [reportView, setReportView] = useState<'receipt' | 'bondpaper'>(
    'receipt'
  );
  const [isReceiptPopupOpen, setIsReceiptPopupOpen] = useState(false);
  const [receiptMonthFilter, setReceiptMonthFilter] = useState<string>('all');
  const [receiptYearFilter, setReceiptYearFilter] = useState<string>('all');
  const [receiptScopeFilter, setReceiptScopeFilter] = useState<
    'all' | PayrollScope
  >('all');
  const historyScrollRef = useRef<HTMLDivElement | null>(null);
  const reportTableScrollRef = useRef<HTMLDivElement | null>(null);

  const currentYear = new Date().getFullYear();
  const selectableYears = useMemo(() => {
    const yrs = new Set<number>([
      currentYear - 1,
      currentYear,
      currentYear + 1,
      currentYear + 2,
      monthState.year,
    ]);
    generatedBudgets.forEach((rec) => {
      const y = Number(rec.monthKey.split('-')[0]);
      if (y) yrs.add(y);
    });
    return Array.from(yrs).sort((a, b) => a - b);
  }, [currentYear, monthState.year, generatedBudgets]);

  const filterYearOptions = useMemo(() => {
    const yrs = new Set<string>();
    generatedBudgets.forEach((rec) => {
      const y = rec.monthKey.split('-')[0];
      if (y) yrs.add(y);
    });
    return Array.from(yrs).sort((a, b) => b.localeCompare(a));
  }, [generatedBudgets]);

  const filteredGeneratedBudgets = useMemo(() => {
    return generatedBudgets.filter((rec) => {
      const [yStr, mStr] = rec.monthKey.split('-');
      if (receiptYearFilter !== 'all' && yStr !== receiptYearFilter) {
        return false;
      }
      if (receiptMonthFilter !== 'all' && mStr !== receiptMonthFilter) {
        return false;
      }
      if (receiptScopeFilter !== 'all' && rec.scope !== receiptScopeFilter) {
        return false;
      }
      return true;
    });
  }, [
    generatedBudgets,
    receiptYearFilter,
    receiptMonthFilter,
    receiptScopeFilter,
  ]);

  const stepReportMonth = (delta: -1 | 1) => {
    let nextMonth = monthState.month + delta;
    let nextYear = monthState.year;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    onSelectMonthScope(nextYear, nextMonth, payrollScope);
  };

  const slideContainer = (
    ref: React.RefObject<HTMLDivElement | null>,
    dir: 'left' | 'right'
  ) => {
    if (!ref.current) return;
    ref.current.scrollBy({
      left: dir === 'left' ? -260 : 260,
      behavior: 'smooth',
    });
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportPdf = () => {
    exportMonthlyBudgetPdf(
      monthState,
      calc,
      savings,
      displayEmployeeName,
      employeeEmail,
      payrollScope,
      generatedAtIso
    );
  };

  const handleScopeSelect = (scope: PayrollScope) => {
    onChangeScope(scope);
  };

  const handleViewGeneratedReceipt = (rec: GeneratedBudgetRecord) => {
    const [yStr, mStr] = rec.monthKey.split('-');
    const y = Number(yStr) || monthState.year;
    const m = Number(mStr) || monthState.month;
    onSelectMonthScope(y, m, rec.scope);
    setReportView('receipt');
    setIsReceiptPopupOpen(true);
  };

  // Active scope summary metrics for inline Receipt Ticket preview
  const activeWorkingDays =
    payrollScope === 'quincenas'
      ? calc.quincenas.workingDays
      : payrollScope === 'katapusan'
      ? calc.katapusan.workingDays
      : calc.totalWorkingDays;
  const activeRegularSalary =
    payrollScope === 'quincenas'
      ? calc.quincenas.regularSalary
      : payrollScope === 'katapusan'
      ? calc.katapusan.regularSalary
      : calc.totalRegularSalary;
  const activeOtPay = isJobOrder
    ? payrollScope === 'quincenas'
      ? calc.quincenas.otSalary
      : payrollScope === 'katapusan'
      ? calc.katapusan.otSalary
      : calc.totalOtEarnings
    : payrollScope === 'quincenas'
    ? calc.quincenas.ctoOffsetPay
    : payrollScope === 'katapusan'
    ? calc.katapusan.ctoOffsetPay
    : calc.totalCtoOffsetPay;
  const activeObPay =
    payrollScope === 'quincenas'
      ? calc.quincenas.obSalary
      : payrollScope === 'katapusan'
      ? calc.katapusan.obSalary
      : calc.totalObEarnings;
  const activeHolidayPay =
    payrollScope === 'quincenas'
      ? calc.quincenas.holidaySalary
      : payrollScope === 'katapusan'
      ? calc.katapusan.holidaySalary
      : calc.totalHolidayPay;
  const activeGratuityPay =
    payrollScope === 'quincenas'
      ? calc.quincenas.gratuityPay
      : payrollScope === 'katapusan'
      ? calc.katapusan.gratuityPay
      : calc.totalGratuityPay;
  const activeDeductions =
    payrollScope === 'quincenas'
      ? calc.quincenas.deductionsShare
      : payrollScope === 'katapusan'
      ? calc.katapusan.deductionsShare
      : calc.totalDeductions;
  const activeNetPay =
    payrollScope === 'quincenas'
      ? calc.quincenas.expectedNetSalary
      : payrollScope === 'katapusan'
      ? calc.katapusan.expectedNetSalary
      : calc.totalExpectedTakeHome;
  const activeTotalExpenses =
    payrollScope === 'quincenas'
      ? calc.quincenas.totalExpenses
      : payrollScope === 'katapusan'
      ? calc.katapusan.totalExpenses
      : calc.totalMonthlyExpenses;
  const activeAfterBills =
    payrollScope === 'quincenas'
      ? calc.quincenas.remainingBalance
      : payrollScope === 'katapusan'
      ? calc.katapusan.remainingBalance
      : calc.totalRemainingBalance;
  const activeSavingsSet =
    payrollScope === 'quincenas'
      ? calc.quincenas.suggestedSavings
      : payrollScope === 'katapusan'
      ? calc.katapusan.suggestedSavings
      : calc.totalSuggestedSavings;
  const activeEmergencySet =
    payrollScope === 'quincenas'
      ? calc.quincenas.suggestedEmergencyFund
      : payrollScope === 'katapusan'
      ? calc.katapusan.suggestedEmergencyFund
      : calc.totalSuggestedEmergency;
  const activeFinalRemaining =
    payrollScope === 'quincenas'
      ? calc.quincenas.availableSpendingMoney
      : payrollScope === 'katapusan'
      ? calc.katapusan.availableSpendingMoney
      : calc.totalAvailableSpending;

  const combinedItemized = useMemo(() => {
    const map = new Map<string, { name: string; amount: number; payday: string }>();
    const periods =
      payrollScope === 'quincenas'
        ? [calc.quincenas]
        : payrollScope === 'katapusan'
        ? [calc.katapusan]
        : [calc.quincenas, calc.katapusan];

    periods.forEach((p) => {
      p.assignedExpenses.forEach((e) => {
        const key = `${e.id}__${e.assignedPayday}`;
        const existing = map.get(key);
        map.set(key, {
          name: e.name,
          amount: (existing?.amount ?? 0) + e.periodAmount,
          payday:
            e.assignedPayday === 'split'
              ? 'Split'
              : e.assignedPayday === 'quincenas'
              ? '15th'
              : '30th',
        });
      });
    });

    return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
  }, [calc, payrollScope]);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Top Royal Blue Reports Header + Scope Switcher (Hidden during print) */}
      <div className="no-print glass-panel rounded-2xl overflow-hidden shadow-sm">
        <div className="royal-header-bar px-4 sm:px-6 py-4 text-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                Reports &amp; Official Receipts — {monthLabel}
              </h2>
              <p className="text-xs text-blue-100 mt-0.5">
                Click Quincenas, Katapusan, or Whole Month (combines Quincenas + Katapusan) to view, print, or download your signed receipt.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto min-w-0">
            {/* Active Report Month & Year Selector */}
            <div className="inline-flex items-center gap-1.5 bg-white/15 border border-white/25 rounded-xl px-1.5 py-1">
              <button
                type="button"
                onClick={() => stepReportMonth(-1)}
                aria-label="Previous Report Month"
                className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <select
                aria-label="Select Report Month"
                value={monthState.month}
                onChange={(e) =>
                  onSelectMonthScope(
                    monthState.year,
                    Number(e.target.value),
                    payrollScope
                  )
                }
                className="px-2 py-1 text-xs sm:text-sm font-bold bg-white text-[#0b4aa3] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-300"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Select Report Year"
                value={monthState.year}
                onChange={(e) =>
                  onSelectMonthScope(
                    Number(e.target.value),
                    monthState.month,
                    payrollScope
                  )
                }
                className="px-2 py-1 text-xs sm:text-sm font-bold bg-white text-[#0b4aa3] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-300"
              >
                {selectableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => stepReportMonth(1)}
                aria-label="Next Report Month"
                className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-white/15 border border-white/25 rounded-xl w-full sm:w-auto">
              {(
                [
                  ['whole_month', 'Whole Month', `1–${daysInMonth}`],
                  ['quincenas', 'Quincenas', '1–15'],
                  ['katapusan', 'Katapusan', `16–${daysInMonth}`],
                ] as const
              ).map(([key, title, range]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleScopeSelect(key)}
                  className={`px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors text-center leading-tight min-w-0 ${
                    payrollScope === key
                      ? 'bg-white text-[#0b4aa3] shadow-sm font-bold'
                      : 'text-blue-50 hover:bg-white/15'
                  }`}
                >
                  <span className="block sm:inline truncate">{title}</span>
                  <span className="block sm:inline sm:ml-1 text-[10px] sm:text-xs font-mono opacity-80 truncate">
                    ({range})
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Active Scope Status & Action Bar */}
        <div className="px-4 sm:px-6 py-3.5 bg-gradient-to-r from-[#f0f7ff] to-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-100 text-[#0b4aa3] font-bold">
              <Layers className="w-3.5 h-3.5" />
              {payrollScope === 'whole_month'
                ? 'Combined Receipt: Quincenas + Katapusan'
                : `Active Receipt: ${scopeLabel}`}
            </span>
            <span className="text-slate-600">
              Signatory:{' '}
              <strong className="text-slate-900">{displayEmployeeName}</strong>
            </span>
            <span className="text-slate-500 font-mono text-[11px]">
              · Date Generated: {dateGenStr}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-sky-100/80 border border-sky-200 rounded-xl w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setReportView('receipt')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-w-0 ${
                  reportView === 'receipt'
                    ? 'bg-gradient-to-r from-[#0b4aa3] to-[#1d82f5] text-white shadow-sm'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Receipt &amp; 1/4 PNG</span>
              </button>
              <button
                type="button"
                onClick={() => setReportView('bondpaper')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-w-0 ${
                  reportView === 'bondpaper'
                    ? 'bg-gradient-to-r from-[#0b4aa3] to-[#1d82f5] text-white shadow-sm'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>Bondpaper (PDF)</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsReceiptPopupOpen(true)}
              className="royal-cta-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-white rounded-xl transition-all whitespace-nowrap shrink-0"
            >
              <Receipt className="w-4 h-4" />
              View Receipt Pop-Up
            </button>

            {reportView === 'bondpaper' && (
              <>
                <button
                  type="button"
                  onClick={() => slideContainer(reportTableScrollRef, 'left')}
                  aria-label="Slide report table left"
                  className="p-2 text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => slideContainer(reportTableScrollRef, 'right')}
                  aria-label="Slide report table right"
                  className="p-2 text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Printer className="w-4 h-4" />
                  Print Bondpaper
                </button>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <FileDown className="w-4 h-4" />
                  Export Summary to PDF
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Receipt Pop-Up Modal */}
      <ReceiptModal
        isOpen={isReceiptPopupOpen}
        onClose={() => setIsReceiptPopupOpen(false)}
        monthState={monthState}
        calc={calc}
        savings={savings}
        payrollScope={payrollScope}
        employeeName={displayEmployeeName}
        generatedAtIso={generatedAtIso}
        generatedBudgets={generatedBudgets}
        expenses={expenses}
        benefitsConfig={benefitsConfig}
        importantEvents={importantEvents}
        onChangeScope={onChangeScope}
      />

      {/* Primary Output: Receipt View (Ticket + 1/4 PNG Picture) OR Bondpaper PDF */}
      {reportView === 'receipt' ? (
        <div className="space-y-6">
          {/* Official Ticket Receipt Preview (Always visible immediately when clicking Quincenas, Katapusan, or Whole Month) */}
          <div className="print-clean-wrapper glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
            <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Official Receipt Ticket — {scopeLabel}
                </h3>
                <p className="text-xs text-slate-500">
                  Signed by <strong>{displayEmployeeName}</strong> · Date
                  Generated: {dateGenStr}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  DL PDF
                </button>
              </div>
            </div>

            <div className="print-only-ticket mx-auto max-w-lg bg-white border border-slate-300 shadow-md rounded-xl overflow-hidden">
              <div className="royal-header-bar text-white px-5 py-4 border-b-4 border-sky-300">
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono tracking-wider text-blue-100 uppercase">
                  <span>SweldoFlow Official Receipt</span>
                  <span>{dateGenStr}</span>
                </div>
                <h4 className="text-lg font-bold tracking-tight mt-1">
                  {monthLabel}
                </h4>
                <p className="text-xs text-blue-50 mt-0.5">
                  {scopeLabel} · {displayEmployeeName}
                </p>
                <p className="text-[11px] text-blue-100 font-mono mt-1">
                  {empLabel} · Rate {formatPeso(monthState.dailyRate)}/day
                </p>
              </div>

              <div className="p-5 space-y-4 text-xs">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-dashed border-slate-300 pb-1">
                    Earnings &amp; Deductions
                  </p>
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      Regular Workdays ({activeWorkingDays}d)
                    </span>
                    <span className="font-mono font-semibold text-slate-900">
                      {formatPeso(activeRegularSalary, true)}
                    </span>
                  </div>
                  {activeOtPay > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        {isJobOrder ? 'Overtime Pay (OT)' : 'CTO Offset Pay'}
                      </span>
                      <span className="font-mono font-semibold text-orange-700">
                        +{formatPeso(activeOtPay, true)}
                      </span>
                    </div>
                  )}
                  {activeObPay > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        Official Business (OB)
                      </span>
                      <span className="font-mono font-semibold text-indigo-700">
                        +{formatPeso(activeObPay, true)}
                      </span>
                    </div>
                  )}
                  {activeHolidayPay > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">Paid Holidays</span>
                      <span className="font-mono font-semibold text-purple-700">
                        +{formatPeso(activeHolidayPay, true)}
                      </span>
                    </div>
                  )}
                  {activeGratuityPay > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        Gratuity Pay (JO/COS)
                      </span>
                      <span className="font-mono font-semibold text-amber-700">
                        +{formatPeso(activeGratuityPay, true)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-600">Benefit Deductions</span>
                    <span className="font-mono font-semibold text-rose-700">
                      -{formatPeso(activeDeductions, true)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-dashed border-slate-300 font-bold text-sm text-[#0b4aa3]">
                    <span>NET TAKE-HOME PAY</span>
                    <span className="font-mono">
                      {formatPeso(activeNetPay, true)}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-dashed border-slate-300 pb-1">
                    Itemized Expenses ({combinedItemized.length})
                  </p>
                  {combinedItemized.length === 0 ? (
                    <p className="text-slate-400 italic py-1">
                      No itemized expenses recorded for {scopeLabel}.
                    </p>
                  ) : (
                    combinedItemized.map((item) => (
                      <div
                        key={`${item.name}-${item.payday}`}
                        className="flex justify-between gap-2"
                      >
                        <span className="text-slate-700 truncate">
                          {item.name}{' '}
                          <span className="text-[10px] text-slate-400">
                            ({item.payday})
                          </span>
                        </span>
                        <span className="font-mono text-slate-900 shrink-0">
                          -{formatPeso(item.amount, true)}
                        </span>
                      </div>
                    ))
                  )}
                  <div className="flex justify-between pt-2 border-t border-dashed border-slate-300 font-bold text-orange-700">
                    <span>TOTAL EXPENSES</span>
                    <span className="font-mono">
                      -{formatPeso(activeTotalExpenses, true)}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
                  <div className="flex justify-between text-slate-700">
                    <span>After Bills Balance</span>
                    <span className="font-mono font-semibold">
                      {formatPeso(activeAfterBills, true)}
                    </span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>Savings Fund</span>
                    <span className="font-mono">
                      -{formatPeso(activeSavingsSet, true)}
                    </span>
                  </div>
                  <div className="flex justify-between text-amber-800">
                    <span>Emergency Fund</span>
                    <span className="font-mono">
                      -{formatPeso(activeEmergencySet, true)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-300 text-sm font-extrabold">
                    <span className="text-slate-900">FINAL REMAINING</span>
                    <span
                      className={`font-mono ${
                        activeFinalRemaining >= 0
                          ? 'text-[#0b4aa3]'
                          : 'text-rose-700'
                      }`}
                    >
                      {formatPeso(activeFinalRemaining, true)}
                    </span>
                  </div>
                </div>

                {/* Connected Employee Signature & Date Generated */}
                <div className="pt-3 border-t border-dashed border-slate-300 flex items-end justify-between gap-4">
                  <div className="text-[10px] text-slate-500">
                    <span className="block font-semibold text-slate-700">
                      Date Generated
                    </span>
                    <span className="font-mono">{dateGenStr}</span>
                  </div>
                  <div className="text-center min-w-[170px]">
                    <svg
                      className="w-24 h-5 mx-auto text-blue-900"
                      viewBox="0 0 120 26"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M12 18 C 30 4, 48 22, 65 11 C 78 3, 92 20, 108 13"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="border-t border-slate-800 pt-1">
                      <span className="block text-[11px] font-extrabold text-slate-900 uppercase tracking-wide">
                        {displayEmployeeName}
                      </span>
                      <span className="block text-[9px] text-slate-500">
                        Employee Signature over Printed Name
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Downloadable 1/4 Picture Receipt Canvas (with Signature + Date Generated) */}
          <QuarterReceiptCard
            monthState={monthState}
            calc={calc}
            savings={savings}
            payrollScope={payrollScope}
            employeeName={displayEmployeeName}
            generatedAtIso={generatedAtIso}
          />
        </div>
      ) : (
        /* Authentic Bondpaper Sheet (8.5 x 11 aspect) */
        <div className="print-only-sheet mx-auto max-w-[816px] bg-white border border-slate-300 shadow-md rounded-sm p-4 sm:p-10 text-slate-900 space-y-6">
          {/* Letterhead */}
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between border-b-2 border-slate-900 pb-4 gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-sky-700 uppercase">
                Personal Payroll &amp; Budget Statement · {scopeLabel}
              </p>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                SweldoFlow Financial Summary
              </h1>
              <p className="text-xs text-slate-600 mt-1">
                Employee: {displayEmployeeName}
                {employeeEmail ? ` · ${employeeEmail}` : ''} · {empLabel}
              </p>
            </div>
            <div className="text-left sm:text-right text-xs">
              <p className="font-bold text-slate-900 text-sm">{monthLabel}</p>
              <p className="text-slate-600 font-mono">
                Daily Rate: {formatPeso(monthState.dailyRate)}
              </p>
              <p className="text-slate-500">Date Generated: {dateGenStr}</p>
            </div>
          </div>

          {/* Period Comparison Table */}
          <div
            ref={reportTableScrollRef}
            className="overflow-x-auto pb-1 scroll-smooth print:overflow-visible"
          >
            <table className="w-full min-w-[460px] print:min-w-0 text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100 text-slate-800 font-bold">
                  <th className="border border-slate-300 px-3 py-2 text-left">
                    Payroll &amp; Budget Line Item
                  </th>
                  {payrollScope !== 'katapusan' && (
                    <th className="border border-slate-300 px-3 py-2 text-right">
                      Quincenas (1–15)
                    </th>
                  )}
                  {payrollScope !== 'quincenas' && (
                    <th className="border border-slate-300 px-3 py-2 text-right">
                      Katapusan (16–{daysInMonth})
                    </th>
                  )}
                  {payrollScope === 'whole_month' && (
                    <th className="border border-slate-300 px-3 py-2 text-right">
                      Monthly Total
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="font-mono">
                <tr>
                  <td className="border border-slate-300 px-3 py-1.5 font-sans">
                    Regular Working Days (Mon–Fri)
                  </td>
                  {payrollScope !== 'katapusan' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right">
                      {calc.quincenas.workingDays} days
                    </td>
                  )}
                  {payrollScope !== 'quincenas' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right">
                      {calc.katapusan.workingDays} days
                    </td>
                  )}
                  {payrollScope === 'whole_month' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold">
                      {calc.totalWorkingDays} days
                    </td>
                  )}
                </tr>
                <tr>
                  <td className="border border-slate-300 px-3 py-1.5 font-sans">
                    Regular Salary
                  </td>
                  {payrollScope !== 'katapusan' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right">
                      {formatPeso(calc.quincenas.regularSalary, true)}
                    </td>
                  )}
                  {payrollScope !== 'quincenas' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right">
                      {formatPeso(calc.katapusan.regularSalary, true)}
                    </td>
                  )}
                  {payrollScope === 'whole_month' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold">
                      {formatPeso(calc.totalRegularSalary, true)}
                    </td>
                  )}
                </tr>
                <tr>
                  <td className="border border-slate-300 px-3 py-1.5 font-sans">
                    {isJobOrder
                      ? `Sat/Sun OT (${
                          payrollScope === 'quincenas'
                            ? calc.quincenas.otDays
                            : payrollScope === 'katapusan'
                            ? calc.katapusan.otDays
                            : calc.totalOtDays
                        } days @ ${formatPeso(monthState.dailyRate)}/day)`
                      : `CTO Absence Offset (${calc.totalCtoUsedHours}h used / ${calc.totalCtoEarnedHours}h earned)`}
                  </td>
                  {payrollScope !== 'katapusan' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right">
                      {isJobOrder
                        ? formatPeso(calc.quincenas.otSalary, true)
                        : formatPeso(calc.quincenas.ctoOffsetPay, true)}
                    </td>
                  )}
                  {payrollScope !== 'quincenas' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right">
                      {isJobOrder
                        ? formatPeso(calc.katapusan.otSalary, true)
                        : formatPeso(calc.katapusan.ctoOffsetPay, true)}
                    </td>
                  )}
                  {payrollScope === 'whole_month' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold">
                      {isJobOrder
                        ? formatPeso(calc.totalOtEarnings, true)
                        : formatPeso(calc.totalCtoOffsetPay, true)}
                    </td>
                  )}
                </tr>
                {calc.totalObDays > 0 && (
                  <tr>
                    <td className="border border-slate-300 px-3 py-1.5 font-sans">
                      OB Official Business ({calc.totalObDays} days @{' '}
                      {formatPeso(monthState.dailyRate)}/day)
                    </td>
                    {payrollScope !== 'katapusan' && (
                      <td className="border border-slate-300 px-3 py-1.5 text-right">
                        {formatPeso(calc.quincenas.obSalary, true)}
                      </td>
                    )}
                    {payrollScope !== 'quincenas' && (
                      <td className="border border-slate-300 px-3 py-1.5 text-right">
                        {formatPeso(calc.katapusan.obSalary, true)}
                      </td>
                    )}
                    {payrollScope === 'whole_month' && (
                      <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold">
                        {formatPeso(calc.totalObEarnings, true)}
                      </td>
                    )}
                  </tr>
                )}
                {calc.totalHolidayDays > 0 && (
                  <tr>
                    <td className="border border-slate-300 px-3 py-1.5 font-sans">
                      Philippine / Stamped Holidays ({calc.totalHolidayDays} days)
                    </td>
                    {payrollScope !== 'katapusan' && (
                      <td className="border border-slate-300 px-3 py-1.5 text-right">
                        {formatPeso(calc.quincenas.holidaySalary, true)}
                      </td>
                    )}
                    {payrollScope !== 'quincenas' && (
                      <td className="border border-slate-300 px-3 py-1.5 text-right">
                        {formatPeso(calc.katapusan.holidaySalary, true)}
                      </td>
                    )}
                    {payrollScope === 'whole_month' && (
                      <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold">
                        {formatPeso(calc.totalHolidayPay, true)}
                      </td>
                    )}
                  </tr>
                )}
                {calc.totalGratuityPay > 0 && (
                  <tr>
                    <td className="border border-slate-300 px-3 py-1.5 font-sans">
                      JO / COS Gratuity Pay
                      {monthState.gratuityMonthsWorked
                        ? ` (${monthState.gratuityMonthsWorked} mos)`
                        : ''}
                    </td>
                    {payrollScope !== 'katapusan' && (
                      <td className="border border-slate-300 px-3 py-1.5 text-right text-amber-700">
                        +{formatPeso(calc.quincenas.gratuityPay, true)}
                      </td>
                    )}
                    {payrollScope !== 'quincenas' && (
                      <td className="border border-slate-300 px-3 py-1.5 text-right text-amber-700">
                        +{formatPeso(calc.katapusan.gratuityPay, true)}
                      </td>
                    )}
                    {payrollScope === 'whole_month' && (
                      <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold text-amber-700">
                        +{formatPeso(calc.totalGratuityPay, true)}
                      </td>
                    )}
                  </tr>
                )}
                <tr>
                  <td className="border border-slate-300 px-3 py-1.5 font-sans">
                    Deductions (SSS, PhilHealth, Pag-IBIG, Loans)
                  </td>
                  {payrollScope !== 'katapusan' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right text-rose-700">
                      -{formatPeso(calc.quincenas.deductionsShare, true)}
                    </td>
                  )}
                  {payrollScope !== 'quincenas' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right text-rose-700">
                      -{formatPeso(calc.katapusan.deductionsShare, true)}
                    </td>
                  )}
                  {payrollScope === 'whole_month' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold text-rose-700">
                      -{formatPeso(calc.totalDeductions, true)}
                    </td>
                  )}
                </tr>
                <tr className="bg-sky-50 font-bold">
                  <td className="border border-slate-300 px-3 py-2 font-sans">
                    Expected Net Take-Home Pay
                  </td>
                  {payrollScope !== 'katapusan' && (
                    <td className="border border-slate-300 px-3 py-2 text-right">
                      {formatPeso(calc.quincenas.expectedNetSalary, true)}
                    </td>
                  )}
                  {payrollScope !== 'quincenas' && (
                    <td className="border border-slate-300 px-3 py-2 text-right">
                      {formatPeso(calc.katapusan.expectedNetSalary, true)}
                    </td>
                  )}
                  {payrollScope === 'whole_month' && (
                    <td className="border border-slate-300 px-3 py-2 text-right">
                      {formatPeso(calc.totalExpectedTakeHome, true)}
                    </td>
                  )}
                </tr>
                <tr>
                  <td className="border border-slate-300 px-3 py-1.5 font-sans">
                    Assigned Expenses &amp; Bills
                  </td>
                  {payrollScope !== 'katapusan' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right text-rose-700">
                      -{formatPeso(calc.quincenas.totalExpenses, true)}
                    </td>
                  )}
                  {payrollScope !== 'quincenas' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right text-rose-700">
                      -{formatPeso(calc.katapusan.totalExpenses, true)}
                    </td>
                  )}
                  {payrollScope === 'whole_month' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold text-rose-700">
                      -{formatPeso(calc.totalMonthlyExpenses, true)}
                    </td>
                  )}
                </tr>
                <tr className="bg-emerald-50 font-bold">
                  <td className="border border-slate-300 px-3 py-2 font-sans">
                    Remaining Balance After Bills
                  </td>
                  {payrollScope !== 'katapusan' && (
                    <td className="border border-slate-300 px-3 py-2 text-right">
                      {formatPeso(calc.quincenas.remainingBalance, true)}
                    </td>
                  )}
                  {payrollScope !== 'quincenas' && (
                    <td className="border border-slate-300 px-3 py-2 text-right">
                      {formatPeso(calc.katapusan.remainingBalance, true)}
                    </td>
                  )}
                  {payrollScope === 'whole_month' && (
                    <td className="border border-slate-300 px-3 py-2 text-right">
                      {formatPeso(calc.totalRemainingBalance, true)}
                    </td>
                  )}
                </tr>
                <tr>
                  <td className="border border-slate-300 px-3 py-1.5 font-sans">
                    Savings Fund + Emergency Fund (Settings)
                  </td>
                  {payrollScope !== 'katapusan' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right text-emerald-700">
                      -{formatPeso(
                        calc.quincenas.suggestedSavings +
                          calc.quincenas.suggestedEmergencyFund,
                        true
                      )}
                    </td>
                  )}
                  {payrollScope !== 'quincenas' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right text-emerald-700">
                      -{formatPeso(
                        calc.katapusan.suggestedSavings +
                          calc.katapusan.suggestedEmergencyFund,
                        true
                      )}
                    </td>
                  )}
                  {payrollScope === 'whole_month' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold text-emerald-700">
                      -{formatPeso(
                        calc.totalSuggestedSavings + calc.totalSuggestedEmergency,
                        true
                      )}
                    </td>
                  )}
                </tr>
                <tr>
                  <td className="border border-slate-300 px-3 py-1.5 font-sans font-semibold">
                    Final Remaining Balance
                  </td>
                  {payrollScope !== 'katapusan' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold">
                      {formatPeso(calc.quincenas.availableSpendingMoney, true)}
                    </td>
                  )}
                  {payrollScope !== 'quincenas' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold">
                      {formatPeso(calc.katapusan.availableSpendingMoney, true)}
                    </td>
                  )}
                  {payrollScope === 'whole_month' && (
                    <td className="border border-slate-300 px-3 py-1.5 text-right font-bold">
                      {formatPeso(calc.totalAvailableSpending, true)}
                    </td>
                  )}
                </tr>
              </tbody>
            </table>
          </div>

          {/* Two-column Itemized Payday Expense Schedule */}
          <div
            className={`grid grid-cols-1 ${
              payrollScope === 'whole_month' ? 'sm:grid-cols-2' : ''
            } gap-6`}
          >
            {(payrollScope === 'quincenas'
              ? [calc.quincenas]
              : payrollScope === 'katapusan'
              ? [calc.katapusan]
              : [calc.quincenas, calc.katapusan]
            ).map((p) => (
              <div key={p.period} className="border border-slate-300 p-3.5">
                <h4 className="text-xs font-bold uppercase tracking-wide border-b border-slate-200 pb-1.5 mb-2">
                  {p.label} Itemized Expenses
                </h4>
                <div className="space-y-1 text-xs">
                  {p.assignedExpenses.length === 0 ? (
                    <p className="text-slate-400 italic py-1">
                      No expenses assigned to {p.label}.
                    </p>
                  ) : (
                    p.assignedExpenses.map((e) => (
                      <div key={e.id} className="flex justify-between">
                        <span className="truncate pr-2">{e.name}</span>
                        <span className="font-mono shrink-0">
                          {formatPeso(e.periodAmount, true)}
                        </span>
                      </div>
                    ))
                  )}
                  <div className="flex justify-between font-bold border-t border-slate-200 pt-1.5 mt-1.5">
                    <span>Subtotal</span>
                    <span className="font-mono">
                      {formatPeso(p.totalExpenses, true)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Savings & Connected Employee Signature Block */}
          <div className="border-t border-slate-300 pt-5 flex flex-col sm:flex-row sm:items-end justify-between gap-6 text-xs">
            <div className="space-y-1">
              <p className="font-bold text-slate-900">Savings Tracker Status</p>
              <p className="text-slate-600">
                Accumulated Savings:{' '}
                <span className="font-mono font-semibold text-slate-900">
                  {formatPeso(savings.accumulatedSavings)}
                </span>{' '}
                / Goal:{' '}
                <span className="font-mono font-semibold text-slate-900">
                  {formatPeso(savings.savingsTarget)}
                </span>{' '}
                · Emergency Fund:{' '}
                <span className="font-mono font-semibold text-slate-900">
                  {formatPeso(savings.emergencyFund)}
                </span>
              </p>
              <p className="text-[11px] font-mono text-slate-500">
                Date Generated: {dateGenStr}
              </p>
            </div>
            <div className="w-full sm:w-64 text-center">
              <svg
                className="w-28 h-6 mx-auto text-blue-900"
                viewBox="0 0 120 26"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12 18 C 30 4, 48 22, 65 11 C 78 3, 92 20, 108 13"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              <div className="border-t border-slate-800 pt-1">
                <span className="block text-xs font-extrabold text-slate-900 uppercase tracking-wide">
                  {displayEmployeeName}
                </span>
                <span className="block text-[10px] text-slate-500">
                  Employee Signature over Printed Name
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Generated Monthly Budgets Quick Receipt Table (Hidden during print) */}
      <div className="no-print glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-sky-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#1262d6]" />
              Generated Budget Receipts ({filteredGeneratedBudgets.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Filter by Month, Year, or Scope, then click <strong>View Receipt</strong> on Quincenas, Katapusan, or Whole Month.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter generated receipts by month"
              value={receiptMonthFilter}
              onChange={(e) => setReceiptMonthFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-sky-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="all">All Months</option>
              {MONTH_NAMES.map((mName, idx) => (
                <option key={mName} value={String(idx + 1).padStart(2, '0')}>
                  {mName}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter generated receipts by year"
              value={receiptYearFilter}
              onChange={(e) => setReceiptYearFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-sky-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="all">All Years</option>
              {filterYearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter generated receipts by period scope"
              value={receiptScopeFilter}
              onChange={(e) =>
                setReceiptScopeFilter(e.target.value as 'all' | PayrollScope)
              }
              className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-sky-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="all">All Scopes</option>
              <option value="whole_month">Whole Month</option>
              <option value="quincenas">Quincenas (1–15)</option>
              <option value="katapusan">Katapusan (16–End)</option>
            </select>

            {(receiptMonthFilter !== 'all' ||
              receiptYearFilter !== 'all' ||
              receiptScopeFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setReceiptMonthFilter('all');
                  setReceiptYearFilter('all');
                  setReceiptScopeFilter('all');
                }}
                className="px-2.5 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {filteredGeneratedBudgets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 p-5 text-center text-xs text-slate-500">
            {generatedBudgets.length === 0 ? (
              <>
                No generated budgets yet — click <strong>GENERATE MY BUDGET</strong> on Dashboard or Expenses to save Quincenas, Katapusan, or Whole Month entries here.
              </>
            ) : (
              <>
                No generated receipts match your selected Month / Year / Scope filter.
              </>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto pb-1">
            <table className="w-full min-w-[720px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                  <th className="py-2.5 pr-3">Month &amp; Scope</th>
                  <th className="py-2.5 px-2 text-right">Net Pay</th>
                  <th className="py-2.5 px-2 text-right">Expenses</th>
                  <th className="py-2.5 px-2 text-right">Remaining Balance</th>
                  <th className="py-2.5 px-2 text-right">Date Generated</th>
                  <th className="py-2.5 pl-2 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50">
                {filteredGeneratedBudgets.map((rec) => {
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

                  return (
                    <tr
                      key={rec.id}
                      className={
                        rec.monthKey === monthState.monthKey &&
                        rec.scope === payrollScope
                          ? 'bg-blue-50/70'
                          : 'hover:bg-sky-50/40'
                      }
                    >
                      <td className="py-2.5 pr-3">
                        <span className="font-bold text-slate-900">
                          {rec.monthLabel}
                        </span>
                        <span
                          className={`ml-2 px-2 py-0.5 text-[10px] font-bold rounded-md ${
                            rec.scope === 'quincenas'
                              ? 'bg-blue-100 text-blue-800'
                              : rec.scope === 'katapusan'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {rec.scopeLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold text-slate-900">
                        {formatPeso(net)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-orange-700">
                        -{formatPeso(exp)}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono font-bold ${
                          rem >= 0 ? 'text-[#0b4aa3]' : 'text-rose-700'
                        }`}
                      >
                        {formatPeso(rem)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-[11px] text-slate-500">
                        {formatGeneratedDateTime(rec.generatedAtIso)}
                      </td>
                      <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleViewGeneratedReceipt(rec)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-white bg-gradient-to-r from-[#0b4aa3] to-[#1d82f5] hover:opacity-95 rounded-lg shadow-2xs"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View Receipt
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

      {/* Payroll History Archive (Hidden during print) */}
      <div className="no-print glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Payroll History Snapshots
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Archive monthly snapshots for quick comparison or load a saved month to edit.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {history.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => slideContainer(historyScrollRef, 'left')}
                  aria-label="Slide history table left"
                  className="p-2 text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => slideContainer(historyScrollRef, 'right')}
                  aria-label="Slide history table right"
                  className="p-2 text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onSaveSnapshot}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <BookmarkPlus className="w-4 h-4" />
              Save {monthLabel} Snapshot
            </button>
          </div>
        </div>

        {history.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 p-6 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700">
              No saved payroll history snapshots yet
            </p>
            <p className="text-xs text-slate-500">
              Click "Save {monthLabel} Snapshot" above to archive this month's Quincenas, Katapusan, OT/CTO, expenses, and savings.
            </p>
          </div>
        ) : (
          <div
            ref={historyScrollRef}
            className="overflow-x-auto pb-2 -mx-2 px-2 scroll-smooth"
          >
            <table className="w-full min-w-[780px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                  <th className="py-3 pr-3">Payroll Month</th>
                  <th className="py-3 px-2 text-right">Daily Rate</th>
                  <th className="py-3 px-2 text-right">Quincenas (15th)</th>
                  <th className="py-3 px-2 text-right">Katapusan (30th)</th>
                  <th className="py-3 px-2 text-right">OT Pay</th>
                  <th className="py-3 px-2 text-right">Expenses</th>
                  <th className="py-3 px-2 text-right">Actual Saved</th>
                  <th className="py-3 pl-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50">
                {history.map((rec) => (
                  <tr key={rec.id} className="hover:bg-sky-50/40">
                    <td className="py-3 pr-3 font-semibold text-slate-900">
                      {rec.label}
                      <span className="block text-[11px] font-normal text-slate-400">
                        {rec.quincenasDays + rec.katapusanDays} regular days ·{' '}
                        {rec.otHours}h OT/CTO
                      </span>
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-slate-700">
                      {formatPeso(rec.dailyRate)}
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-slate-900">
                      {formatPeso(
                        rec.quincenasActual > 0
                          ? rec.quincenasActual
                          : rec.quincenasExpected
                      )}
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-slate-900">
                      {formatPeso(
                        rec.katapusanActual > 0
                          ? rec.katapusanActual
                          : rec.katapusanExpected
                      )}
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-orange-700">
                      {formatPeso(rec.otEarnings)}
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-rose-700">
                      {formatPeso(rec.totalExpenses)}
                    </td>
                    <td className="py-3 px-2 text-right font-mono font-semibold text-emerald-700">
                      {formatPeso(rec.actualSavings)}
                    </td>
                    <td className="py-3 pl-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onLoadHistoryMonth(rec.monthKey)}
                          aria-label={`Edit ${rec.label}`}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 rounded"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteHistory(rec.id)}
                          aria-label={`Delete ${rec.label}`}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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
  );
};
