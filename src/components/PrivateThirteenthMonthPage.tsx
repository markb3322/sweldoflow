import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileDown,
  Gift,
  PiggyBank,
  Sparkles,
} from 'lucide-react';
import {
  PrivateThirteenthMonthRecord,
  SystemPrivatePayrollConfig,
  ThirteenthMonthPaymentStatus,
} from '../types/payroll';
import { calculateThirteenthMonthSummary } from '../utils/privatePayrollEngine';
import { formatPeso } from '../utils/payrollEngine';
import { exportThirteenthMonthPdf } from '../utils/privatePdfExport';

interface PrivateThirteenthMonthPageProps {
  record: PrivateThirteenthMonthRecord;
  employeeName: string;
  defaultMonthlyBasic: number;
  systemConfig: SystemPrivatePayrollConfig;
  onChangeYear: (year: number) => void;
  onUpdateRecord: React.Dispatch<
    React.SetStateAction<PrivateThirteenthMonthRecord>
  >;
}

const ALLOCATION_FIELDS: {
  key: keyof PrivateThirteenthMonthRecord['budgetAllocations'];
  label: string;
  isReserve?: boolean;
}[] = [
  { key: 'savings', label: 'Savings', isReserve: true },
  { key: 'emergencyFund', label: 'Emergency Fund', isReserve: true },
  { key: 'futureInvestments', label: 'Future Investments', isReserve: true },
  { key: 'christmasExpenses', label: 'Christmas Expenses' },
  { key: 'familyNeeds', label: 'Family Needs' },
  { key: 'debtPayments', label: 'Debt Payments' },
  { key: 'personalNeeds', label: 'Personal Needs' },
  { key: 'otherExpenses', label: 'Other Expenses' },
];

export const PrivateThirteenthMonthPage: React.FC<
  PrivateThirteenthMonthPageProps
> = ({
  record,
  employeeName,
  defaultMonthlyBasic,
  systemConfig,
  onChangeYear,
  onUpdateRecord,
}) => {
  const summary = useMemo(
    () => calculateThirteenthMonthSummary(record),
    [record]
  );

  const yearOptions = useMemo(() => {
    const cur = new Date().getFullYear();
    return [cur - 1, cur, cur + 1];
  }, []);

  const applyEmploymentWindowDates = (hireDate: string, sepDate: string) => {
    onUpdateRecord((prev) => {
      const hireMonth =
        hireDate && Number(hireDate.slice(0, 4)) === prev.year
          ? Number(hireDate.slice(5, 7))
          : hireDate && Number(hireDate.slice(0, 4)) > prev.year
          ? 13
          : 1;
      const sepMonth =
        sepDate && Number(sepDate.slice(0, 4)) === prev.year
          ? Number(sepDate.slice(5, 7))
          : sepDate && Number(sepDate.slice(0, 4)) < prev.year
          ? 0
          : 12;

      return {
        ...prev,
        hireDate,
        separationDate: sepDate,
        rows: prev.rows.map((r) => ({
          ...r,
          active: r.month >= hireMonth && r.month <= sepMonth,
        })),
      };
    });
  };

  const applyCurrentBasicToActive = () => {
    onUpdateRecord((prev) => ({
      ...prev,
      rows: prev.rows.map((r) =>
        r.active
          ? {
              ...r,
              monthlyBasicSalary: defaultMonthlyBasic,
              actualBasicSalaryEarned: defaultMonthlyBasic,
            }
          : r
      ),
    }));
  };

  const applyRecommendedReserveSplit = () => {
    const est = summary.estimatedThirteenthMonthPay;
    const recSav = Math.round(
      est * (systemConfig.thirteenthMonthRules.recommendedMinSavingsPercent / 100)
    );
    const recEmg = Math.round(
      est * (systemConfig.thirteenthMonthRules.recommendedMinEmergencyPercent / 100)
    );
    onUpdateRecord((prev) => ({
      ...prev,
      budgetAllocations: {
        ...prev.budgetAllocations,
        savings: recSav,
        emergencyFund: recEmg,
      },
    }));
  };

  const minReserveThreshold =
    systemConfig.thirteenthMonthRules.recommendedMinSavingsPercent +
    systemConfig.thirteenthMonthRules.recommendedMinEmergencyPercent;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-amber-700">
            <Gift className="w-4 h-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">
              Presidential Decree No. 851 · Philippine 13th Month Pay
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">
            13TH MONTH PAY MANAGEMENT & BUDGET PLANNER ({record.year})
          </h1>
          <p className="text-xs text-slate-600">
            Formula: <strong>Total Basic Salary Earned During the Calendar Year ÷ 12</strong>. Overtime, holiday premiums, and non-basic allowances are excluded unless integrated into basic pay.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Select 13th month year"
            value={record.year}
            onChange={(e) => onChangeYear(Number(e.target.value))}
            className="px-3 py-2 text-xs font-mono font-bold bg-white border border-sky-200 rounded-xl"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={applyCurrentBasicToActive}
            className="px-3 py-2 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl"
          >
            Fill Active Months ({formatPeso(defaultMonthlyBasic)})
          </button>
          <button
            type="button"
            onClick={() => exportThirteenthMonthPdf(record, employeeName)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white royal-header-bar rounded-xl"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm space-y-1">
          <span className="text-xs font-medium text-slate-500 block">
            Estimated 13th Month Pay
          </span>
          <div className="text-xl font-mono font-extrabold text-amber-700 tabular-nums">
            {formatPeso(summary.estimatedThirteenthMonthPay)}
          </div>
          <p className="text-[11px] text-slate-500">
            Net Basic {formatPeso(summary.netQualifyingBasicEarnings)} ÷ 12 (
            {summary.activeMonthsCount}/12 active mos)
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm space-y-1">
          <span className="text-xs font-medium text-slate-500 block">
            Previously Received Amount
          </span>
          <div className="text-xl font-mono font-extrabold text-emerald-700 tabular-nums">
            {formatPeso(summary.previouslyReceivedAmount)}
          </div>
          <p className="text-[11px] text-slate-500">
            Mid-year / staggered 13th month releases
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm space-y-1">
          <span className="text-xs font-medium text-slate-500 block">
            Remaining Expected Amount
          </span>
          <div className="text-xl font-mono font-extrabold text-sky-700 tabular-nums">
            {formatPeso(summary.remainingExpectedAmount)}
          </div>
          <p className="text-[11px] text-slate-500">
            Due on or before December 24
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm space-y-2">
          <label
            htmlFor="thirteenth-status"
            className="text-xs font-medium text-slate-500 block"
          >
            Payment Status
          </label>
          <select
            id="thirteenth-status"
            value={record.paymentStatus}
            onChange={(e) =>
              onUpdateRecord((p) => ({
                ...p,
                paymentStatus: e.target.value as ThirteenthMonthPaymentStatus,
              }))
            }
            className="w-full px-3 py-2 text-xs font-bold bg-white border border-sky-200 rounded-xl text-slate-900"
          >
            <option value="not_yet_received">Not Yet Received</option>
            <option value="partially_received">Partially Received</option>
            <option value="fully_received">Fully Received</option>
          </select>
        </div>
      </div>

      {/* Hire / Separation Dates & Previously Received Controls */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div className="space-y-1">
          <label className="font-semibold text-slate-700 block">
            Date Hired (Mid-Year Pro-Rating)
          </label>
          <input
            type="date"
            value={record.hireDate}
            onChange={(e) =>
              applyEmploymentWindowDates(e.target.value, record.separationDate)
            }
            className="w-full px-3 py-2 font-mono bg-white border border-sky-200 rounded-xl"
          />
        </div>
        <div className="space-y-1">
          <label className="font-semibold text-slate-700 block">
            Separation / Resignation Date (Optional)
          </label>
          <input
            type="date"
            value={record.separationDate}
            onChange={(e) =>
              applyEmploymentWindowDates(record.hireDate, e.target.value)
            }
            className="w-full px-3 py-2 font-mono bg-white border border-sky-200 rounded-xl"
          />
        </div>
        <div className="space-y-1">
          <label className="font-semibold text-slate-700 block">
            Previously Received 13th Month (₱)
          </label>
          <input
            type="number"
            min={0}
            step={100}
            value={record.previouslyReceivedAmount}
            onChange={(e) =>
              onUpdateRecord((p) => ({
                ...p,
                previouslyReceivedAmount: Math.max(0, Number(e.target.value) || 0),
              }))
            }
            className="w-full px-3 py-2 font-mono font-bold bg-white border border-sky-200 rounded-xl"
          />
        </div>
      </div>

      {/* Jan - Dec Salary Records Table */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          January – December Basic Salary Ledger
        </h2>
        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full min-w-[820px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                <th className="py-2.5 pr-2 text-center">Active</th>
                <th className="py-2.5 px-2">Month</th>
                <th className="py-2.5 px-2">Monthly Basic (₱)</th>
                <th className="py-2.5 px-2">Actual Basic Earned (₱)</th>
                <th className="py-2.5 px-2">Unpaid Absence Adj. (-₱)</th>
                <th className="py-2.5 px-2">Qualifying Basic Adj. (+₱)</th>
                <th className="py-2.5 px-2">Notes</th>
                <th className="py-2.5 pl-2 text-right">Net Qualifying</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-50">
              {record.rows.map((row) => {
                const netRow = row.active
                  ? Math.max(
                      0,
                      row.actualBasicSalaryEarned +
                        row.qualifyingBasicAdjustment -
                        row.unpaidAbsenceAdjustment
                    )
                  : 0;
                return (
                  <tr
                    key={row.month}
                    className={!row.active ? 'opacity-50 bg-slate-50/70' : ''}
                  >
                    <td className="py-2 pr-2 text-center">
                      <input
                        type="checkbox"
                        checked={row.active}
                        aria-label={`Include ${row.monthName}`}
                        onChange={(e) =>
                          onUpdateRecord((p) => ({
                            ...p,
                            rows: p.rows.map((r) =>
                              r.month === row.month
                                ? { ...r, active: e.target.checked }
                                : r
                            ),
                          }))
                        }
                      />
                    </td>
                    <td className="py-2 px-2 font-semibold text-slate-900">
                      {row.monthName}
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min={0}
                        disabled={!row.active}
                        value={row.monthlyBasicSalary}
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          onUpdateRecord((p) => ({
                            ...p,
                            rows: p.rows.map((r) =>
                              r.month === row.month
                                ? { ...r, monthlyBasicSalary: v }
                                : r
                            ),
                          }));
                        }}
                        className="w-28 px-2 py-1 font-mono bg-white border border-sky-200 rounded-lg"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min={0}
                        disabled={!row.active}
                        value={row.actualBasicSalaryEarned}
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          onUpdateRecord((p) => ({
                            ...p,
                            rows: p.rows.map((r) =>
                              r.month === row.month
                                ? { ...r, actualBasicSalaryEarned: v }
                                : r
                            ),
                          }));
                        }}
                        className="w-28 px-2 py-1 font-mono font-bold bg-white border border-sky-200 rounded-lg"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min={0}
                        disabled={!row.active}
                        value={row.unpaidAbsenceAdjustment}
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          onUpdateRecord((p) => ({
                            ...p,
                            rows: p.rows.map((r) =>
                              r.month === row.month
                                ? { ...r, unpaidAbsenceAdjustment: v }
                                : r
                            ),
                          }));
                        }}
                        className="w-24 px-2 py-1 font-mono bg-white border border-rose-200 rounded-lg"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min={0}
                        disabled={!row.active}
                        value={row.qualifyingBasicAdjustment}
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          onUpdateRecord((p) => ({
                            ...p,
                            rows: p.rows.map((r) =>
                              r.month === row.month
                                ? { ...r, qualifyingBasicAdjustment: v }
                                : r
                            ),
                          }));
                        }}
                        className="w-24 px-2 py-1 font-mono bg-white border border-emerald-200 rounded-lg"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="text"
                        placeholder="e.g., LWOP / step adj"
                        disabled={!row.active}
                        value={row.notes}
                        onChange={(e) =>
                          onUpdateRecord((p) => ({
                            ...p,
                            rows: p.rows.map((r) =>
                              r.month === row.month
                                ? { ...r, notes: e.target.value }
                                : r
                            ),
                          }))
                        }
                        className="w-36 px-2 py-1 bg-white border border-sky-200 rounded-lg"
                      />
                    </td>
                    <td className="py-2 pl-2 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {formatPeso(netRow)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 13th Month Pay Budget Planner */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <PiggyBank className="w-4 h-4 text-emerald-600" />
              13th Month Pay Budget Planner
            </h2>
            <p className="text-xs text-slate-500">
              Protect your bonus by reserving at least {minReserveThreshold}% for Savings, Emergency Fund, and Future Investments before spending.
            </p>
          </div>
          <button
            type="button"
            onClick={applyRecommendedReserveSplit}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Reserve {minReserveThreshold}% Savings & Emergency
          </button>
        </div>

        {/* Reserve Guidance Banner */}
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs ${
            summary.savingsReservePercent >= minReserveThreshold
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {summary.savingsReservePercent >= minReserveThreshold ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            )}
            <span>
              {summary.savingsReservePercent >= minReserveThreshold
                ? `Healthy reserve: ${summary.savingsReservePercent}% of your 13th Month Pay is protected in Savings, Emergency, and Investments.`
                : `Currently reserving ${summary.savingsReservePercent}%. Consider keeping at least ${minReserveThreshold}% in Savings & Emergency instead of spending the entire bonus.`}
            </span>
          </div>
          <span className="font-mono font-bold shrink-0">
            {summary.savingsReservePercent}% Reserved
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
          {ALLOCATION_FIELDS.map(({ key, label, isReserve }) => (
            <div
              key={key}
              className={`p-3.5 rounded-xl border space-y-1.5 ${
                isReserve
                  ? 'bg-emerald-50/50 border-emerald-200'
                  : 'bg-white border-sky-200'
              }`}
            >
              <label className="font-bold text-slate-800 block">{label}</label>
              <input
                type="number"
                min={0}
                step={100}
                value={record.budgetAllocations[key]}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value) || 0);
                  onUpdateRecord((p) => ({
                    ...p,
                    budgetAllocations: {
                      ...p.budgetAllocations,
                      [key]: val,
                    },
                  }));
                }}
                className="w-full px-3 py-2 font-mono font-bold bg-white border border-sky-200 rounded-lg"
              />
            </div>
          ))}
        </div>

        <div className="navy-glass-panel rounded-xl p-4 text-white grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <span className="text-sky-300 block">13th Month Available</span>
            <span className="text-base font-mono font-extrabold">
              {formatPeso(summary.estimatedThirteenthMonthPay)}
            </span>
          </div>
          <div>
            <span className="text-sky-300 block">Total Allocated</span>
            <span className="text-base font-mono font-extrabold">
              {formatPeso(summary.budgetAllocatedTotal)}
            </span>
          </div>
          <div>
            <span className="text-sky-300 block">Remaining Unallocated Balance</span>
            <span
              className={`text-base font-mono font-extrabold ${
                summary.budgetRemainingBalance < 0
                  ? 'text-rose-300'
                  : 'text-emerald-300'
              }`}
            >
              {formatPeso(summary.budgetRemainingBalance)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
