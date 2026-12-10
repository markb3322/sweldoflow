import React, { useMemo } from 'react';
import {
  ArrowRight,
  Building2,
  Calendar,
  CalendarCheck,
  Clock,
  Gift,
  HeartHandshake,
  PiggyBank,
  Receipt,
  ShieldAlert,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  PrivateBenefitsProfile,
  PrivateExpenseItem,
  PrivatePayrollHistoryRecord,
  PrivatePayrollMonthState,
  PrivateSalaryCalculation,
  PrivateThirteenthMonthRecord,
  SystemPrivatePayrollConfig,
  UserSavingsProfile,
} from '../types/payroll';
import {
  calculatePrivateBudgetByScope,
  calculateThirteenthMonthSummary,
  PRIVATE_EMPLOYMENT_LABELS,
} from '../utils/privatePayrollEngine';
import { formatPeso, MONTH_NAMES } from '../utils/payrollEngine';

export type PrivateNavTarget =
  | 'private_dashboard'
  | 'private_payroll'
  | 'private_holidays'
  | 'private_13th'
  | 'private_benefits'
  | 'private_budget'
  | 'private_wallet'
  | 'private_reports';

interface PrivateEmployeeDashboardProps {
  monthState: PrivatePayrollMonthState;
  calc: PrivateSalaryCalculation;
  expenses: PrivateExpenseItem[];
  thirteenthRecord: PrivateThirteenthMonthRecord;
  benefitsProfile: PrivateBenefitsProfile;
  history: PrivatePayrollHistoryRecord[];
  savings: UserSavingsProfile;
  systemConfig: SystemPrivatePayrollConfig;
  onNavigate: (tab: PrivateNavTarget) => void;
}

const FREQ_LABELS: Record<PrivatePayrollMonthState['payrollFrequency'], string> = {
  weekly: 'Weekly',
  every_15_days: 'Every 15 Days',
  quincenas_katapusan: 'Quincenas & Katapusan',
  monthly: 'Monthly',
};

const DONUT_COLORS = ['#0284c7', '#0ea5e9', '#10b981', '#f59e0b', '#e11d48'];

export const PrivateEmployeeDashboard: React.FC<PrivateEmployeeDashboardProps> = ({
  monthState,
  calc,
  expenses,
  thirteenthRecord,
  benefitsProfile,
  history,
  savings,
  systemConfig,
  onNavigate,
}) => {
  const monthLabel = `${MONTH_NAMES[monthState.month - 1]} ${monthState.year}`;
  const empTypeLabel = PRIVATE_EMPLOYMENT_LABELS[monthState.employmentType];

  const thirteenthSummary = useMemo(
    () => calculateThirteenthMonthSummary(thirteenthRecord),
    [thirteenthRecord]
  );

  const budgetCalc = useMemo(
    () =>
      calculatePrivateBudgetByScope(
        'monthly_budget',
        calc,
        monthState,
        expenses,
        thirteenthSummary.estimatedThirteenthMonthPay,
        savings.monthlySavingsAllocation,
        savings.monthlyEmergencyAllocation
      ),
    [
      calc,
      monthState,
      expenses,
      thirteenthSummary.estimatedThirteenthMonthPay,
      savings.monthlySavingsAllocation,
      savings.monthlyEmergencyAllocation,
    ]
  );

  // Chart 1: Income vs Expenses bars
  const incomeVsExpenseMax = Math.max(
    1,
    calc.grossSalary,
    calc.estimatedNetSalary,
    budgetCalc.totalExpenses + budgetCalc.reservedSavings + budgetCalc.reservedEmergency,
    Math.abs(budgetCalc.remainingBalance)
  );

  // Chart 2: Salary Deductions Donut
  const deductionSlices = useMemo(() => {
    const items = [
      { label: 'SSS (EE)', value: calc.sssEmployee },
      { label: 'PhilHealth (EE)', value: calc.philhealthEmployee },
      { label: 'Pag-IBIG (EE)', value: calc.pagibigEmployee },
      { label: 'Withholding Tax', value: calc.withholdingTax },
      {
        label: 'CA / Loans / Other',
        value: calc.cashAdvance + calc.companyLoan + calc.otherDeductions,
      },
    ];
    const total = items.reduce((s, i) => s + i.value, 0);
    let cumulative = 0;
    return {
      total,
      items: items.map((item, idx) => {
        const pct = total > 0 ? (item.value / total) * 100 : 0;
        const start = cumulative;
        cumulative += pct;
        return {
          ...item,
          pct,
          start,
          color: DONUT_COLORS[idx % DONUT_COLORS.length],
        };
      }),
    };
  }, [calc]);

  // Chart 4: Savings Growth (Historical + Current Vault)
  const savingsSeries = useMemo(() => {
    const recent = [...history]
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .slice(-6)
      .map((h) => ({
        label: h.monthKey.slice(2),
        value: h.savingsAllocated,
      }));
    if (recent.length === 0) {
      return [
        { label: 'Vault', value: savings.accumulatedSavings },
        { label: 'Emg', value: savings.emergencyFund },
        { label: 'Monthly Plan', value: savings.monthlySavingsAllocation },
      ];
    }
    return recent;
  }, [history, savings]);
  const maxSavingsVal = Math.max(
    1,
    ...savingsSeries.map((s) => s.value),
    savings.savingsTarget
  );

  // Chart 5: Budget Allocation by Expense Category
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    budgetCalc.scopedExpenses.forEach((e) => {
      map.set(e.category, (map.get(e.category) || 0) + e.periodAmount);
    });
    if (budgetCalc.reservedSavings > 0) {
      map.set(
        'Reserved Savings',
        (map.get('Reserved Savings') || 0) + budgetCalc.reservedSavings
      );
    }
    if (budgetCalc.reservedEmergency > 0) {
      map.set(
        'Reserved Emergency',
        (map.get('Reserved Emergency') || 0) + budgetCalc.reservedEmergency
      );
    }
    return Array.from(map.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 7);
  }, [budgetCalc]);
  const maxCategoryAmt = Math.max(1, ...categoryBreakdown.map((c) => c.amount));

  const max13thRow = Math.max(
    1,
    ...thirteenthRecord.rows.map(
      (r) =>
        r.actualBasicSalaryEarned +
        r.qualifyingBasicAdjustment -
        r.unpaidAbsenceAdjustment
    )
  );

  const leaveCreditsRemaining =
    Math.max(0, benefitsProfile.vacationLeaveTotal - benefitsProfile.vacationLeaveUsed) +
    Math.max(0, benefitsProfile.sickLeaveTotal - benefitsProfile.sickLeaveUsed);

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Hero Banner */}
      <div className="rounded-2xl overflow-hidden border border-[#b9d4ff] bg-white shadow-sm">
        <div className="royal-hero-panel text-white p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 relative overflow-hidden">
          <div
            className="pointer-events-none absolute -right-16 -top-16 w-64 h-64 rounded-full bg-white/10"
            aria-hidden="true"
          />
          <div className="relative space-y-2 max-w-2xl">
            <p className="text-xs font-semibold text-blue-100">
              {monthLabel} · {empTypeLabel} · {FREQ_LABELS[monthState.payrollFrequency]} ·{' '}
              {monthState.companyName || 'Private Sector Employer'}
            </p>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Private Employee Payroll & Budget Planner
              </h1>
              <span className="text-xs sm:text-sm font-bold text-[#fde047] tracking-wide">
                DOLE · SSS · BIR · 13th Month
              </span>
            </div>
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
              Welcome, <strong className="text-white">{monthState.employeeName || 'Private Employee'}</strong>. Active statutory rates effective{' '}
              <span className="font-mono font-semibold text-white">
                {systemConfig.effectiveDate}
              </span>
              . Estimates are separated from your actual received pay.
            </p>
          </div>

          <div className="relative flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('private_payroll')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-extrabold text-blue-900 bg-white hover:bg-blue-50 rounded-xl shadow-xs transition-colors"
            >
              <CalendarCheck className="w-4 h-4" />
              Payroll & Attendance
            </button>
            <button
              type="button"
              onClick={() => onNavigate('private_budget')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-xl transition-colors"
            >
              <Receipt className="w-4 h-4" />
              Generate Budget Plan
            </button>
            <button
              type="button"
              onClick={() => onNavigate('private_reports')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-xl transition-colors"
            >
              <TrendingUp className="w-4 h-4" />
              Generate Reports
            </button>
          </div>
        </div>

        {/* Quick Navigation Tiles */}
        <div className="p-4 sm:p-5 bg-gradient-to-b from-[#edf5ff] to-white grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('private_payroll')}
            className="rounded-xl bg-white border border-blue-100 hover:border-blue-300 p-3 text-left space-y-1 shadow-2xs transition-colors"
          >
            <Calendar className="w-4 h-4 text-blue-600" />
            <span className="block text-xs font-bold text-slate-800">
              Salary & Calendar
            </span>
            <span className="block text-[11px] text-slate-500 font-mono">
              {calc.actualDaysWorked}d worked
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('private_holidays')}
            className="rounded-xl bg-white border border-blue-100 hover:border-blue-300 p-3 text-left space-y-1 shadow-2xs transition-colors"
          >
            <Building2 className="w-4 h-4 text-indigo-600" />
            <span className="block text-xs font-bold text-slate-800">
              Holiday Pay
            </span>
            <span className="block text-[11px] text-slate-500 font-mono">
              {formatPeso(calc.holidaySummary.totalHolidayPay)}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('private_13th')}
            className="rounded-xl bg-white border border-blue-100 hover:border-blue-300 p-3 text-left space-y-1 shadow-2xs transition-colors"
          >
            <Gift className="w-4 h-4 text-amber-600" />
            <span className="block text-xs font-bold text-slate-800">
              13th Month Pay
            </span>
            <span className="block text-[11px] text-slate-500 font-mono">
              {formatPeso(thirteenthSummary.estimatedThirteenthMonthPay)}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('private_benefits')}
            className="rounded-xl bg-white border border-blue-100 hover:border-blue-300 p-3 text-left space-y-1 shadow-2xs transition-colors"
          >
            <HeartHandshake className="w-4 h-4 text-emerald-600" />
            <span className="block text-xs font-bold text-slate-800">
              Benefits & Leave
            </span>
            <span className="block text-[11px] text-slate-500 font-mono">
              {leaveCreditsRemaining}d VL/SL left
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('private_budget')}
            className="rounded-xl bg-white border border-blue-100 hover:border-blue-300 p-3 text-left space-y-1 shadow-2xs transition-colors"
          >
            <Receipt className="w-4 h-4 text-sky-600" />
            <span className="block text-xs font-bold text-slate-800">
              Expenses (Budget)
            </span>
            <span className="block text-[11px] text-slate-500 font-mono">
              {expenses.length} items
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('private_wallet')}
            className="rounded-xl bg-white border border-blue-100 hover:border-blue-300 p-3 text-left space-y-1 shadow-2xs transition-colors"
          >
            <Wallet className="w-4 h-4 text-teal-600" />
            <span className="block text-xs font-bold text-slate-800">
              Bank Wallet
            </span>
            <span className="block text-[11px] text-slate-500 font-mono">
              {formatPeso(savings.accumulatedSavings + savings.emergencyFund, false)}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('private_reports')}
            className="rounded-xl bg-white border border-blue-100 hover:border-blue-300 p-3 text-left space-y-1 shadow-2xs transition-colors"
          >
            <TrendingUp className="w-4 h-4 text-indigo-600" />
            <span className="block text-xs font-bold text-slate-800">
              Generate Reports
            </span>
            <span className="block text-[11px] text-slate-500 font-mono">
              {history.length} snapshots
            </span>
          </button>
        </div>
      </div>

      {/* 10 Required Dashboard KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm space-y-1 min-w-0">
          <span className="text-xs font-medium text-slate-500 block">
            Monthly Basic Salary
          </span>
          <div className="text-lg sm:text-xl font-mono font-extrabold text-slate-900 tabular-nums">
            {formatPeso(monthState.monthlyBasicSalary)}
          </div>
          <p className="text-[11px] text-slate-500 font-mono">
            Daily {formatPeso(calc.effectiveDailyRate)} · Hr {formatPeso(calc.effectiveHourlyRate)}
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm space-y-1 min-w-0">
          <span className="text-xs font-medium text-slate-500 block">
            Estimated Gross Salary
          </span>
          <div className="text-lg sm:text-xl font-mono font-extrabold text-slate-900 tabular-nums">
            {formatPeso(calc.grossSalary)}
          </div>
          <p className="text-[11px] text-slate-500">
            Basic {formatPeso(calc.basicSalary)} + Add&apos;l {formatPeso(calc.totalAdditionalEarnings)}
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm space-y-1 min-w-0">
          <span className="text-xs font-medium text-slate-500 block">
            Estimated Net Salary
          </span>
          <div className="text-lg sm:text-xl font-mono font-extrabold text-sky-700 tabular-nums">
            {formatPeso(calc.estimatedNetSalary)}
          </div>
          <p className="text-[11px] text-slate-500">
            Actual recorded:{' '}
            <strong className="font-mono text-slate-800">
              {calc.actualTakeHomePay > 0
                ? formatPeso(calc.actualTakeHomePay)
                : 'Not recorded'}
            </strong>
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm space-y-1 min-w-0">
          <span className="text-xs font-medium text-slate-500 block">
            Quincenas Salary (1st Payday)
          </span>
          <div className="text-lg sm:text-xl font-mono font-extrabold text-slate-900 tabular-nums">
            {formatPeso(calc.firstPaydayNet)}
          </div>
          <p className="text-[11px] text-slate-500">
            Gross {formatPeso(calc.firstPaydayGross)} · Actual:{' '}
            <span className="font-mono">
              {monthState.actualFirstPaydaySalary > 0
                ? formatPeso(monthState.actualFirstPaydaySalary)
                : '—'}
            </span>
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm space-y-1 min-w-0">
          <span className="text-xs font-medium text-slate-500 block">
            Katapusan Salary (2nd Payday)
          </span>
          <div className="text-lg sm:text-xl font-mono font-extrabold text-slate-900 tabular-nums">
            {formatPeso(calc.secondPaydayNet)}
          </div>
          <p className="text-[11px] text-slate-500">
            Gross {formatPeso(calc.secondPaydayGross)} · Actual:{' '}
            <span className="font-mono">
              {monthState.actualSecondPaydaySalary > 0
                ? formatPeso(monthState.actualSecondPaydaySalary)
                : '—'}
            </span>
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm space-y-1 min-w-0">
          <span className="text-xs font-medium text-slate-500 block">
            Total Deductions (Employee)
          </span>
          <div className="text-lg sm:text-xl font-mono font-extrabold text-rose-600 tabular-nums">
            -{formatPeso(calc.totalEmployeeDeductions)}
          </div>
          <p className="text-[11px] text-slate-500">
            Employer share {formatPeso(calc.totalEmployerContributions)} kept separate
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm space-y-1 min-w-0">
          <span className="text-xs font-medium text-slate-500 block">
            Overtime Earnings
          </span>
          <div className="text-lg sm:text-xl font-mono font-extrabold text-orange-600 tabular-nums">
            {formatPeso(calc.overtimePay)}
          </div>
          <p className="text-[11px] text-slate-500">
            NSD {formatPeso(calc.nightShiftDiffPay)} · Holiday{' '}
            {formatPeso(calc.regularHolidayPay + calc.specialHolidayPay)}
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm space-y-1 min-w-0">
          <span className="text-xs font-medium text-slate-500 block">
            Estimated 13th Month Pay
          </span>
          <div className="text-lg sm:text-xl font-mono font-extrabold text-amber-700 tabular-nums">
            {formatPeso(thirteenthSummary.estimatedThirteenthMonthPay)}
          </div>
          <p className="text-[11px] text-slate-500">
            Remaining {formatPeso(thirteenthSummary.remainingExpectedAmount)} ({thirteenthSummary.activeMonthsCount}/12 mos)
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm space-y-1 min-w-0">
          <span className="text-xs font-medium text-slate-500 block">
            Current Savings
          </span>
          <div className="text-lg sm:text-xl font-mono font-extrabold text-emerald-700 tabular-nums">
            {formatPeso(savings.accumulatedSavings)}
          </div>
          <p className="text-[11px] text-slate-500">
            Emergency Fund: <strong className="font-mono">{formatPeso(savings.emergencyFund)}</strong>
          </p>
        </div>

        <div className="navy-glass-panel rounded-2xl p-4 sm:p-5 shadow-sm space-y-1 text-white min-w-0">
          <span className="text-xs font-medium text-sky-300 block">
            Remaining Budget
          </span>
          <div className="text-lg sm:text-xl font-mono font-extrabold text-white tabular-nums">
            {formatPeso(budgetCalc.remainingBalance)}
          </div>
          <p className="text-[11px] text-sky-200">
            Bills {formatPeso(budgetCalc.totalExpenses)} · Reserved{' '}
            {formatPeso(budgetCalc.reservedSavings + budgetCalc.reservedEmergency)}
          </p>
        </div>
      </div>

      {/* 5 Required Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Chart 1: Monthly Income vs Expenses */}
        <div className="lg:col-span-6 glass-panel rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-sky-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                1. Monthly Income vs Expenses
              </h2>
              <p className="text-[11px] text-slate-500">
                Gross pay, net take-home, total expenses, reserves & remaining balance
              </p>
            </div>
            <TrendingUp className="w-4 h-4 text-sky-600 shrink-0" />
          </div>

          <div className="space-y-3 text-xs">
            {[
              {
                label: 'Estimated Gross Salary',
                value: calc.grossSalary,
                color: 'bg-sky-600',
              },
              {
                label: 'Estimated Net Take-Home',
                value: calc.estimatedNetSalary,
                color: 'bg-blue-700',
              },
              {
                label: 'Monthly Budget Expenses',
                value: budgetCalc.totalExpenses,
                color: 'bg-orange-500',
              },
              {
                label: 'Savings + Emergency Reserve',
                value: budgetCalc.reservedSavings + budgetCalc.reservedEmergency,
                color: 'bg-emerald-600',
              },
              {
                label: 'Remaining Free Budget',
                value: Math.max(0, budgetCalc.remainingBalance),
                color: 'bg-indigo-600',
              },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-700">{row.label}</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {formatPeso(row.value)}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${row.color} transition-all duration-300`}
                    style={{
                      width: `${Math.min(100, (row.value / incomeVsExpenseMax) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Chart 2: Salary Deductions Breakdown */}
        <div className="lg:col-span-6 glass-panel rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-sky-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                2. Salary Deductions Breakdown (Employee Share)
              </h2>
              <p className="text-[11px] text-slate-500">
                Employer statutory contributions ({formatPeso(calc.totalEmployerContributions)}) are tracked separately
              </p>
            </div>
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div className="relative w-36 h-36 shrink-0">
              <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                <circle
                  cx="18"
                  cy="18"
                  r="15.915"
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="4.2"
                />
                {deductionSlices.total > 0 &&
                  deductionSlices.items.map((slice) =>
                    slice.pct > 0 ? (
                      <circle
                        key={slice.label}
                        cx="18"
                        cy="18"
                        r="15.915"
                        fill="none"
                        stroke={slice.color}
                        strokeWidth="4.2"
                        strokeDasharray={`${slice.pct} ${100 - slice.pct}`}
                        strokeDashoffset={-slice.start}
                      />
                    ) : null
                  )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                <span className="text-[10px] text-slate-500 font-medium">
                  Employee Share
                </span>
                <span className="text-xs font-mono font-extrabold text-slate-900 tabular-nums">
                  {formatPeso(deductionSlices.total)}
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2 text-xs">
              {deductionSlices.items.map((slice) => (
                <div
                  key={slice.label}
                  className="flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="text-slate-700 truncate">{slice.label}</span>
                  </div>
                  <div className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                    {formatPeso(slice.value)}{' '}
                    <span className="text-[10px] text-slate-400">
                      ({Math.round(slice.pct)}%)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chart 3: Annual 13th Month Pay Progress */}
        <div className="lg:col-span-6 glass-panel rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-sky-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                3. Annual 13th Month Pay Progress ({thirteenthRecord.year})
              </h2>
              <p className="text-[11px] text-slate-500">
                Jan–Dec qualifying basic earnings ÷ 12 ={' '}
                <strong className="font-mono text-slate-800">
                  {formatPeso(thirteenthSummary.estimatedThirteenthMonthPay)}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('private_13th')}
              className="text-xs font-semibold text-sky-700 hover:underline inline-flex items-center gap-1 shrink-0"
            >
              Open <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-12 gap-1.5 items-end h-32 pt-3">
            {thirteenthRecord.rows.map((row) => {
              const netRow = row.active
                ? Math.max(
                    0,
                    row.actualBasicSalaryEarned +
                      row.qualifyingBasicAdjustment -
                      row.unpaidAbsenceAdjustment
                  )
                : 0;
              const pct = Math.max(6, (netRow / max13thRow) * 100);
              return (
                <div
                  key={row.month}
                  className="flex flex-col items-center gap-1 h-full justify-end"
                  title={`${row.monthName}: ${formatPeso(netRow)}`}
                >
                  <div
                    className={`w-full rounded-t-md transition-all ${
                      row.active ? 'bg-amber-500' : 'bg-slate-200'
                    }`}
                    style={{ height: `${row.active ? pct : 8}%` }}
                  />
                  <span className="text-[9px] font-mono text-slate-500">
                    {row.monthName.slice(0, 3)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-sky-100 text-xs">
            <div>
              <span className="text-[10px] text-slate-500 block">
                Total Basic Earned
              </span>
              <span className="font-mono font-bold text-slate-900">
                {formatPeso(thirteenthSummary.netQualifyingBasicEarnings)}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">
                Already Received
              </span>
              <span className="font-mono font-bold text-emerald-700">
                {formatPeso(thirteenthSummary.previouslyReceivedAmount)}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">
                Remaining Expected
              </span>
              <span className="font-mono font-bold text-amber-700">
                {formatPeso(thirteenthSummary.remainingExpectedAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Chart 4: Savings Growth */}
        <div className="lg:col-span-6 glass-panel rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-sky-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                4. Savings Growth & Goal Progress
              </h2>
              <p className="text-[11px] text-slate-500">
                Vault {formatPeso(savings.accumulatedSavings)} vs Target Goal{' '}
                {formatPeso(savings.savingsTarget)}
              </p>
            </div>
            <PiggyBank className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>

          <div className="space-y-3">
            <div className="space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-700">
                  Savings Vault Progress
                </span>
                <span className="font-mono font-bold text-emerald-700 tabular-nums">
                  {savings.savingsTarget > 0
                    ? `${Math.min(
                        100,
                        Math.round(
                          (savings.accumulatedSavings / savings.savingsTarget) * 100
                        )
                      )}%`
                    : '0%'}
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-emerald-100 overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-all"
                  style={{
                    width: `${
                      savings.savingsTarget > 0
                        ? Math.min(
                            100,
                            (savings.accumulatedSavings / savings.savingsTarget) * 100
                          )
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-6 gap-2 items-end h-28 pt-2">
              {savingsSeries.map((pt) => (
                <div
                  key={pt.label}
                  className="flex flex-col items-center gap-1 h-full justify-end"
                >
                  <span className="text-[9px] font-mono text-slate-600 truncate max-w-full">
                    ₱{Math.round(pt.value / 1000)}k
                  </span>
                  <div
                    className="w-full max-w-[32px] rounded-t-md bg-gradient-to-t from-emerald-600 to-teal-400"
                    style={{
                      height: `${Math.max(10, (pt.value / maxSavingsVal) * 100)}%`,
                    }}
                  />
                  <span className="text-[10px] font-mono text-slate-500 truncate max-w-full">
                    {pt.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chart 5: Budget Allocation */}
        <div className="lg:col-span-12 glass-panel rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                5. Budget Allocation ({monthLabel})
              </h2>
              <p className="text-[11px] text-slate-500">
                Top monthly expenses & reserved savings relative to your private net take-home pay
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('private_budget')}
              className="text-xs font-semibold text-sky-700 hover:underline inline-flex items-center gap-1"
            >
              Open Budget Planner <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 p-6 text-center text-xs text-slate-500">
              No private sector expenses added yet for {monthLabel}. Open the Private Budget Planner to add bills, food, commute, loans, and savings allocations.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3 text-xs">
              {categoryBreakdown.map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-700 truncate">
                      {item.category}
                    </span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0">
                      {formatPeso(item.amount)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-sky-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#1262d6] to-[#2889f8]"
                      style={{
                        width: `${Math.min(100, (item.amount / maxCategoryAmt) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Employer Contribution Notice Strip */}
      <div className="rounded-2xl bg-sky-50/80 border border-sky-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
        <div className="flex items-start gap-2.5">
          <Clock className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-slate-900 block">
              Separate Employer Statutory Share (Not Deducted from Take-Home Pay)
            </span>
            <span className="text-slate-600">
              SSS ER: <strong className="font-mono">{formatPeso(calc.sssEmployer)}</strong> · SSS EC:{' '}
              <strong className="font-mono">{formatPeso(calc.sssEcEmployer)}</strong> · PhilHealth ER:{' '}
              <strong className="font-mono">{formatPeso(calc.philhealthEmployer)}</strong> · Pag-IBIG ER:{' '}
              <strong className="font-mono">{formatPeso(calc.pagibigEmployer)}</strong>
            </span>
          </div>
        </div>
        <span className="font-mono font-bold text-sky-800 shrink-0">
          Employer Total: {formatPeso(calc.totalEmployerContributions)}
        </span>
      </div>
    </div>
  );
};
