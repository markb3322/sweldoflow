import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  FileDown,
  Image as ImageIcon,
  Pencil,
  Printer,
  Receipt,
  RectangleHorizontal,
  RectangleVertical,
  X,
} from 'lucide-react';
import {
  ExpenseItem,
  GeneratedBudgetRecord,
  GlobalBenefitsConfig,
  ImportantEvent,
  MonthlyBudgetCalculation,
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
import {
  downloadQuarterReceiptPng,
  ReceiptOrientation,
  renderQuarterReceiptCanvas,
} from '../utils/receiptRenderer';
import { exportMonthlyBudgetPdf } from '../utils/pdfExport';

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  monthState: PayrollMonthState;
  calc: MonthlyBudgetCalculation;
  savings: UserSavingsProfile;
  payrollScope: PayrollScope;
  employeeName: string;
  generatedAtIso?: string;
  generatedBudgets?: GeneratedBudgetRecord[];
  expenses?: ExpenseItem[];
  benefitsConfig?: GlobalBenefitsConfig;
  importantEvents?: ImportantEvent[];
  onChangeScope?: (scope: PayrollScope) => void;
  onEditEntry?: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  isOpen,
  onClose,
  monthState,
  calc,
  savings,
  payrollScope,
  employeeName,
  generatedAtIso,
  generatedBudgets,
  expenses = [],
  benefitsConfig,
  importantEvents = [],
  onChangeScope,
  onEditEntry,
}) => {
  const [viewMode, setViewMode] = useState<'ticket' | 'picture'>('ticket');
  const [orientation, setOrientation] =
    useState<ReceiptOrientation>('landscape');
  const [activeScope, setActiveScope] = useState<PayrollScope>(payrollScope);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveScope(payrollScope);
    }
  }, [isOpen, payrollScope]);

  const scopedResolution = useMemo(() => {
    if (!generatedBudgets) return null;
    return resolveScopedReportData(
      monthState,
      expenses,
      generatedBudgets,
      savings,
      benefitsConfig,
      importantEvents,
      activeScope
    );
  }, [
    generatedBudgets,
    monthState,
    expenses,
    savings,
    benefitsConfig,
    importantEvents,
    activeScope,
  ]);

  const activeCalc = scopedResolution?.calc ?? calc;
  const activeGeneratedAtIso = scopedResolution?.generatedAtIso || generatedAtIso;

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || viewMode !== 'picture') return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    renderQuarterReceiptCanvas(
      canvas,
      monthState,
      activeCalc,
      savings,
      activeScope,
      orientation,
      employeeName,
      activeGeneratedAtIso
    );
  }, [
    isOpen,
    viewMode,
    monthState,
    activeCalc,
    savings,
    activeScope,
    orientation,
    employeeName,
    activeGeneratedAtIso,
  ]);

  if (!isOpen) return null;

  const daysInMonth = getDaysInMonth(monthState.year, monthState.month);
  const monthLabel = `${MONTH_NAMES[monthState.month - 1]} ${monthState.year}`;
  const scopeLabel =
    activeScope === 'quincenas'
      ? 'Quincenas (Days 1–15)'
      : activeScope === 'katapusan'
      ? `Katapusan (Days 16–${daysInMonth})`
      : `Whole Month Combined (Days 1–${daysInMonth})`;

  const dateGenStr = formatGeneratedDateTime(activeGeneratedAtIso);
  const displayEmployeeName =
    (employeeName || '').trim() || 'Personal Payroll Account';

  const isJobOrder = activeCalc.employmentType === 'job_order';
  const workingDays =
    activeScope === 'quincenas'
      ? activeCalc.quincenas.workingDays
      : activeScope === 'katapusan'
      ? activeCalc.katapusan.workingDays
      : activeCalc.totalWorkingDays;
  const regularSalary =
    activeScope === 'quincenas'
      ? activeCalc.quincenas.regularSalary
      : activeScope === 'katapusan'
      ? activeCalc.katapusan.regularSalary
      : activeCalc.totalRegularSalary;
  const otPay = isJobOrder
    ? activeScope === 'quincenas'
      ? activeCalc.quincenas.otSalary
      : activeScope === 'katapusan'
      ? activeCalc.katapusan.otSalary
      : activeCalc.totalOtEarnings
    : activeScope === 'quincenas'
    ? activeCalc.quincenas.ctoOffsetPay
    : activeScope === 'katapusan'
    ? activeCalc.katapusan.ctoOffsetPay
    : activeCalc.totalCtoOffsetPay;
  const obPay =
    activeScope === 'quincenas'
      ? activeCalc.quincenas.obSalary
      : activeScope === 'katapusan'
      ? activeCalc.katapusan.obSalary
      : activeCalc.totalObEarnings;
  const holidayPay =
    activeScope === 'quincenas'
      ? activeCalc.quincenas.holidaySalary
      : activeScope === 'katapusan'
      ? activeCalc.katapusan.holidaySalary
      : activeCalc.totalHolidayPay;
  const gratuityPay =
    activeScope === 'quincenas'
      ? activeCalc.quincenas.gratuityPay
      : activeScope === 'katapusan'
      ? activeCalc.katapusan.gratuityPay
      : activeCalc.totalGratuityPay;
  const deductions =
    activeScope === 'quincenas'
      ? activeCalc.quincenas.deductionsShare
      : activeScope === 'katapusan'
      ? activeCalc.katapusan.deductionsShare
      : activeCalc.totalDeductions;
  const netPay =
    activeScope === 'quincenas'
      ? activeCalc.quincenas.expectedNetSalary
      : activeScope === 'katapusan'
      ? activeCalc.katapusan.expectedNetSalary
      : activeCalc.totalExpectedTakeHome;
  const totalExpenses =
    activeScope === 'quincenas'
      ? activeCalc.quincenas.totalExpenses
      : activeScope === 'katapusan'
      ? activeCalc.katapusan.totalExpenses
      : activeCalc.totalMonthlyExpenses;
  const afterBills =
    activeScope === 'quincenas'
      ? activeCalc.quincenas.remainingBalance
      : activeScope === 'katapusan'
      ? activeCalc.katapusan.remainingBalance
      : activeCalc.totalRemainingBalance;
  const savingsSet =
    activeScope === 'quincenas'
      ? activeCalc.quincenas.suggestedSavings
      : activeScope === 'katapusan'
      ? activeCalc.katapusan.suggestedSavings
      : activeCalc.totalSuggestedSavings;
  const emergencySet =
    activeScope === 'quincenas'
      ? activeCalc.quincenas.suggestedEmergencyFund
      : activeScope === 'katapusan'
      ? activeCalc.katapusan.suggestedEmergencyFund
      : activeCalc.totalSuggestedEmergency;
  const finalRemaining =
    activeScope === 'quincenas'
      ? activeCalc.quincenas.availableSpendingMoney
      : activeScope === 'katapusan'
      ? activeCalc.katapusan.availableSpendingMoney
      : activeCalc.totalAvailableSpending;

  // Combine itemized expenses
  const combinedMap = new Map<string, { name: string; amount: number; payday: string }>();
  const sourcePeriods =
    activeScope === 'quincenas'
      ? [activeCalc.quincenas]
      : activeScope === 'katapusan'
      ? [activeCalc.katapusan]
      : [activeCalc.quincenas, activeCalc.katapusan];
  sourcePeriods.forEach((p) => {
    p.assignedExpenses.forEach((e) => {
      const key = `${e.id}__${e.assignedPayday}`;
      const existing = combinedMap.get(key);
      combinedMap.set(key, {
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
  const itemized = Array.from(combinedMap.values()).sort(
    (a, b) => b.amount - a.amount
  );

  const handleSelectScope = (nextScope: PayrollScope) => {
    setActiveScope(nextScope);
    if (onChangeScope) {
      onChangeScope(nextScope);
    }
  };

  const handlePrint = () => {
    document.body.classList.add('printing-receipt-modal');
    const cleanup = () => {
      document.body.classList.remove('printing-receipt-modal');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
  };

  const handleDownloadPng = () => {
    downloadQuarterReceiptPng(
      monthState,
      activeCalc,
      savings,
      activeScope,
      orientation,
      displayEmployeeName,
      activeGeneratedAtIso
    );
  };

  const handleDownloadPdf = () => {
    exportMonthlyBudgetPdf(
      monthState,
      activeCalc,
      savings,
      displayEmployeeName,
      '',
      activeScope,
      activeGeneratedAtIso
    );
  };

  return createPortal(
    <div
      className="receipt-portal-root fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-popup-title"
        onClick={(e) => e.stopPropagation()}
        className="receipt-dialog-shell w-full max-w-2xl max-h-[92vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
      >
        {/* Top Modal Bar + Period Switcher (hidden during print) */}
        <div className="no-print border-b border-sky-100 bg-sky-50/70">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3">
            <div className="flex items-center gap-2 min-w-0">
              <Receipt className="w-4 h-4 text-sky-700 shrink-0" />
              <h3
                id="receipt-popup-title"
                className="text-sm sm:text-base font-bold text-slate-900 truncate"
              >
                Payroll Receipt — {monthLabel}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex items-center gap-1 p-1 bg-white border border-sky-200 rounded-lg">
                <button
                  type="button"
                  onClick={() => setViewMode('ticket')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                    viewMode === 'ticket'
                      ? 'bg-[#0b4aa3] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Receipt Style
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('picture')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                    viewMode === 'picture'
                      ? 'bg-[#0b4aa3] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ImageIcon className="w-3 h-3" />
                  1/4 Picture
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close receipt pop-up"
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-white rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="px-4 sm:px-5 pb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-white border border-sky-200 rounded-xl w-full sm:w-auto">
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
                  onClick={() => handleSelectScope(key)}
                  className={`px-2 sm:px-3 py-1 text-[11px] font-semibold rounded-lg transition-colors text-center leading-tight min-w-0 ${
                    activeScope === key
                      ? 'bg-gradient-to-r from-[#0b4aa3] to-[#1d82f5] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-sky-50'
                  }`}
                >
                  <span className="block sm:inline truncate">{title}</span>
                  <span className="block sm:inline sm:ml-1 text-[10px] font-mono opacity-80">
                    ({range})
                  </span>
                </button>
              ))}
            </div>

            <span className="text-[11px] font-medium text-slate-500">
              {activeScope === 'whole_month'
                ? 'Combines Quincenas + Katapusan'
                : scopeLabel}
            </span>
          </div>
        </div>

        {/* Scrollable Receipt Body */}
        <div className="receipt-scroll-body flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100/70">
          {viewMode === 'ticket' ? (
            <div className="print-only-ticket mx-auto max-w-md bg-white border border-slate-300 shadow-md rounded-xl overflow-hidden">
              {/* Receipt Ticket Header */}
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
                  {EMPLOYMENT_TYPE_LABELS[activeCalc.employmentType]} · Rate{' '}
                  {formatPeso(monthState.dailyRate)}/day
                </p>
              </div>

              {/* Ticket Body */}
              <div className="p-5 space-y-4 text-xs">
                {/* Earnings */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-dashed border-slate-300 pb-1">
                    Earnings & Deductions
                  </p>
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      Regular Workdays ({workingDays}d)
                    </span>
                    <span className="font-mono font-semibold text-slate-900">
                      {formatPeso(regularSalary, true)}
                    </span>
                  </div>
                  {otPay > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        {isJobOrder ? 'Overtime Pay (OT)' : 'CTO Offset Pay'}
                      </span>
                      <span className="font-mono font-semibold text-orange-700">
                        +{formatPeso(otPay, true)}
                      </span>
                    </div>
                  )}
                  {obPay > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        Official Business (OB)
                      </span>
                      <span className="font-mono font-semibold text-indigo-700">
                        +{formatPeso(obPay, true)}
                      </span>
                    </div>
                  )}
                  {holidayPay > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">Paid Holidays</span>
                      <span className="font-mono font-semibold text-purple-700">
                        +{formatPeso(holidayPay, true)}
                      </span>
                    </div>
                  )}
                  {gratuityPay > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        Gratuity Pay (JO/COS)
                      </span>
                      <span className="font-mono font-semibold text-amber-700">
                        +{formatPeso(gratuityPay, true)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-600">Benefit Deductions</span>
                    <span className="font-mono font-semibold text-rose-700">
                      -{formatPeso(deductions, true)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-dashed border-slate-300 font-bold text-sm text-sky-800">
                    <span>NET TAKE-HOME PAY</span>
                    <span className="font-mono">{formatPeso(netPay, true)}</span>
                  </div>
                </div>

                {/* Itemized Expenses */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-dashed border-slate-300 pb-1">
                    Itemized Expenses ({itemized.length})
                  </p>
                  {itemized.length === 0 ? (
                    <p className="text-slate-400 italic py-1">
                      No itemized expenses recorded.
                    </p>
                  ) : (
                    itemized.map((item) => (
                      <div
                        key={item.name}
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
                      -{formatPeso(totalExpenses, true)}
                    </span>
                  </div>
                </div>

                {/* Remaining Balance Box */}
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
                  <div className="flex justify-between text-slate-700">
                    <span>After Bills Balance</span>
                    <span className="font-mono font-semibold">
                      {formatPeso(afterBills, true)}
                    </span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>Savings Fund</span>
                    <span className="font-mono">
                      -{formatPeso(savingsSet, true)}
                    </span>
                  </div>
                  <div className="flex justify-between text-amber-800">
                    <span>Emergency Fund</span>
                    <span className="font-mono">
                      -{formatPeso(emergencySet, true)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-300 text-sm font-extrabold">
                    <span className="text-slate-900">FINAL REMAINING</span>
                    <span
                      className={`font-mono ${
                        finalRemaining >= 0 ? 'text-sky-700' : 'text-rose-700'
                      }`}
                    >
                      {formatPeso(finalRemaining, true)}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-dashed border-slate-300 flex items-end justify-between gap-4">
                  <div className="text-[10px] text-slate-500">
                    <span className="block font-semibold text-slate-700">
                      Date Generated
                    </span>
                    <span className="font-mono">{dateGenStr}</span>
                  </div>
                  <div className="text-center min-w-[165px]">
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

                <div className="pt-2 border-t border-dashed border-slate-300 text-center text-[10px] font-mono text-slate-400">
                  *** THANK YOU · SWELDOFLOW LEDGER ***
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="no-print flex flex-wrap items-center justify-center gap-2">
                <div className="inline-flex items-center gap-1 p-1 bg-white border border-sky-200 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setOrientation('landscape')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                      orientation === 'landscape'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    <RectangleHorizontal className="w-3.5 h-3.5" />
                    Landscape 1/4
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrientation('portrait')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                      orientation === 'portrait'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    <RectangleVertical className="w-3.5 h-3.5" />
                    Portrait 1/4
                  </button>
                </div>
              </div>

              <div className="flex justify-center">
                <canvas
                  ref={previewCanvasRef}
                  className={`receipt-canvas-print w-full h-auto shadow-lg rounded-sm bg-white ${
                    orientation === 'landscape'
                      ? 'max-w-[620px]'
                      : 'max-w-[420px]'
                  }`}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions: Print & Download (hidden during print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-t border-sky-100 bg-white">
          <div className="flex items-center gap-2">
            {onEditEntry && (
              <button
                type="button"
                onClick={onEditEntry}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Entry
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl shadow-xs transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              DL Picture (PNG)
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl shadow-xs transition-colors whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              DL PDF
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
