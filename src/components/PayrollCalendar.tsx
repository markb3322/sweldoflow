import React, { useState } from 'react';
import {
  Briefcase,
  CalendarCheck2,
  CalendarOff,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Flag,
  Gift,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  EmploymentType,
  ImportantEvent,
  MonthlyBudgetCalculation,
  PaydayAssignment,
  PayrollMonthState,
  PayrollScope,
} from '../types/payroll';
import {
  computeGratuityTier,
  formatPeso,
  getDayOfWeek,
  getDaysInMonth,
  getDefaultWorkdaysForMonth,
  MONTH_NAMES,
} from '../utils/payrollEngine';
import {
  getPhilippineHolidaysForMonth,
  PhilippineHoliday,
} from '../utils/philippineHolidays';

interface PayrollCalendarProps {
  monthState: PayrollMonthState;
  calc: MonthlyBudgetCalculation;
  importantEvents: ImportantEvent[];
  payrollScope: PayrollScope;
  onChangeScope: (scope: PayrollScope) => void;
  onChangeMonthYear: (year: number, month: number) => void;
  onUpdateState: (updater: (prev: PayrollMonthState) => PayrollMonthState) => void;
  onOpenSettings: () => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const RATE_PRESETS = [470, 540, 800, 1000];
const COS_RATE_PRESETS = [670, 750, 870, 1000];
const COS_MONTHLY_PRESETS = [12000, 14740, 15000, 17000, 19140];

const EMPLOYMENT_OPTIONS: {
  value: EmploymentType;
  label: string;
  desc: string;
}[] = [
  {
    value: 'job_order',
    label: 'Job Order (₱470 · Paid OT)',
    desc: 'Paid overtime earnings',
  },
  {
    value: 'cos',
    label: 'COS (12k–17k ÷ Days · CTO)',
    desc: 'Monthly rate divided to daily + CTO',
  },
  {
    value: 'regular',
    label: 'Regular (Manual Rate · CTO)',
    desc: 'OT converts to CTO for absences',
  },
];

export const PayrollCalendar: React.FC<PayrollCalendarProps> = ({
  monthState,
  calc,
  importantEvents,
  payrollScope,
  onChangeScope,
  onChangeMonthYear,
  onUpdateState,
  onOpenSettings,
}) => {
  const daysInMonth = getDaysInMonth(monthState.year, monthState.month);
  const monthWorkdaysCount = getDefaultWorkdaysForMonth(
    monthState.year,
    monthState.month
  ).length;
  const startDay = payrollScope === 'katapusan' ? 16 : 1;
  const endDay = payrollScope === 'quincenas' ? 15 : daysInMonth;
  const firstDow = getDayOfWeek(monthState.year, monthState.month, startDay);
  const visibleDays = Array.from(
    { length: endDay - startDay + 1 },
    (_, i) => startDay + i
  );

  const [holidayStampMode, setHolidayStampMode] = useState(false);

  const regularSet = new Set(monthState.checkedRegularDays);
  const otSet = new Set(monthState.checkedOtDays);
  const manualHolidaySet = new Set(monthState.checkedHolidayDays || []);
  const monthPrefix = `${monthState.year}-${String(monthState.month).padStart(2, '0')}-`;
  const eventByDay = new Map<number, ImportantEvent>();
  importantEvents.forEach((ev) => {
    if (ev.date.startsWith(monthPrefix)) {
      const d = Number(ev.date.split('-')[2]);
      if (d >= 1 && d <= daysInMonth) {
        eventByDay.set(d, ev);
      }
    }
  });

  const phHolidays = getPhilippineHolidaysForMonth(
    monthState.year,
    monthState.month
  );
  const phHolidayByDay = new Map<number, PhilippineHoliday>();
  phHolidays.forEach((h) => phHolidayByDay.set(h.day, h));

  const isJobOrder = monthState.employmentType === 'job_order';
  const isCos = monthState.employmentType === 'cos';
  const isGratuityEligible = isJobOrder || isCos;
  const gratuityMonthsWorked = Number(monthState.gratuityMonthsWorked ?? 0);
  const gratuityAmount = Number(monthState.gratuityAmount ?? 0);
  const gratuityPayday: PaydayAssignment =
    monthState.gratuityPayday || 'katapusan';
  const gratuityActive =
    isGratuityEligible &&
    (monthState.gratuityEnabled ?? gratuityAmount > 0) &&
    gratuityAmount > 0;
  const gratuityTier = computeGratuityTier(gratuityMonthsWorked);

  const handleGratuityMonthsChange = (rawValue: string) => {
    const months = Math.max(0, Math.min(24, Number(rawValue) || 0));
    const tier = computeGratuityTier(months);
    onUpdateState((prev) => ({
      ...prev,
      gratuityMonthsWorked: months,
      gratuityAmount: tier.suggestedAmount,
      gratuityEnabled: months > 0 && tier.suggestedAmount > 0,
      gratuityPayday: prev.gratuityPayday || 'katapusan',
    }));
  };

  const handleGratuityAmountChange = (rawValue: string) => {
    const amt = Math.max(0, Number(rawValue) || 0);
    onUpdateState((prev) => ({
      ...prev,
      gratuityAmount: amt,
      gratuityEnabled: amt > 0,
      gratuityPayday: prev.gratuityPayday || 'katapusan',
    }));
  };

  const applyGratuityPreset = (months: number, amount: number) => {
    onUpdateState((prev) => ({
      ...prev,
      gratuityMonthsWorked: months,
      gratuityAmount: amount,
      gratuityEnabled: true,
      gratuityPayday: prev.gratuityPayday || 'katapusan',
    }));
  };

  const clearGratuityPay = () => {
    onUpdateState((prev) => ({
      ...prev,
      gratuityEnabled: false,
      gratuityMonthsWorked: 0,
      gratuityAmount: 0,
    }));
  };

  const paidHolidays =
    monthState.paidHolidays ?? monthState.employmentType === 'regular';
  const cosMonthlyRate = monthState.cosMonthlyRate ?? 14740;
  const cosDivisorDays = Math.max(1, monthState.cosDivisorDays ?? 22);

  const applyCosDivision = (monthly: number, divisor: number) => {
    const safeMonthly = Math.max(0, monthly);
    const safeDivisor = Math.max(1, divisor);
    const computedDaily = Math.round((safeMonthly / safeDivisor) * 100) / 100;
    onUpdateState((prev) => ({
      ...prev,
      cosMonthlyRate: safeMonthly,
      cosDivisorDays: safeDivisor,
      dailyRate: computedDaily,
      otHourlyRate: Math.round((computedDaily / 8) * 1.25 * 100) / 100,
    }));
  };

  const handleEmploymentChange = (nextType: EmploymentType) => {
    onUpdateState((prev) => {
      let nextRate = prev.dailyRate;
      const nextMonthly = prev.cosMonthlyRate ?? 14740;
      const nextDivisor = Math.max(1, prev.cosDivisorDays ?? 22);

      if (nextType === 'job_order' && prev.dailyRate !== 470) {
        nextRate = 470;
      } else if (nextType === 'cos' && prev.dailyRate === 470) {
        nextRate = Math.round((nextMonthly / nextDivisor) * 100) / 100;
      }

      return {
        ...prev,
        employmentType: nextType,
        cosMonthlyRate: nextMonthly,
        cosDivisorDays: nextDivisor,
        dailyRate: nextRate,
        otHourlyRate: Math.round((nextRate / 8) * 1.25 * 100) / 100,
        paidHolidays: nextType === 'regular',
      };
    });
  };

  const toggleHolidayDay = (day: number) => {
    onUpdateState((prev) => {
      const prevHolidays = Array.isArray(prev.checkedHolidayDays)
        ? prev.checkedHolidayDays
        : [];
      const exists = prevHolidays.includes(day);
      const nextHolidays = exists
        ? prevHolidays.filter((d) => d !== day)
        : [...prevHolidays, day].sort((a, b) => a - b);

      const nextRegular = exists
        ? prev.checkedRegularDays
        : prev.checkedRegularDays.filter((d) => d !== day);
      const nextOt = exists
        ? prev.checkedOtDays
        : prev.checkedOtDays.filter((d) => d !== day);

      const qOtDays = nextOt.filter((d) => d <= 15).length;
      const kOtDays = nextOt.filter((d) => d >= 16).length;

      return {
        ...prev,
        checkedHolidayDays: nextHolidays,
        checkedRegularDays: nextRegular,
        checkedOtDays: nextOt,
        quincenasOtHours: qOtDays * 8,
        katapusanOtHours: kOtDays * 8,
      };
    });
  };

  const stampAllPhHolidaysInScope = () => {
    const scopePhDays = phHolidays
      .map((h) => h.day)
      .filter((d) => d >= startDay && d <= endDay);
    if (scopePhDays.length === 0) return;

    onUpdateState((prev) => {
      const prevHolidays = Array.isArray(prev.checkedHolidayDays)
        ? prev.checkedHolidayDays
        : [];
      const scopeSet = new Set(scopePhDays);
      const nextHolidays = Array.from(
        new Set([...prevHolidays, ...scopePhDays])
      ).sort((a, b) => a - b);
      const nextRegular = prev.checkedRegularDays.filter((d) => !scopeSet.has(d));
      const nextOt = prev.checkedOtDays.filter((d) => !scopeSet.has(d));
      return {
        ...prev,
        checkedHolidayDays: nextHolidays,
        checkedRegularDays: nextRegular,
        checkedOtDays: nextOt,
      };
    });
  };

  const toggleDate = (day: number) => {
    if (holidayStampMode) {
      toggleHolidayDay(day);
      return;
    }

    const dow = getDayOfWeek(monthState.year, monthState.month, day);
    const isWeekend = dow === 0 || dow === 6;

    if (dow === 0 && !isJobOrder) {
      return; // Sunday is Rest Day for COS/Regular
    }

    if (isWeekend) {
      onUpdateState((prev) => {
        const exists = prev.checkedOtDays.includes(day);
        const nextOtDays = exists
          ? prev.checkedOtDays.filter((d) => d !== day)
          : [...prev.checkedOtDays, day].sort((a, b) => a - b);
        const nextHolidays = (prev.checkedHolidayDays || []).filter(
          (d) => d !== day
        );

        const qOtDays = nextOtDays.filter((d) => d <= 15).length;
        const kOtDays = nextOtDays.filter((d) => d >= 16).length;
        return {
          ...prev,
          checkedOtDays: nextOtDays,
          checkedHolidayDays: nextHolidays,
          quincenasOtHours: qOtDays * 8,
          katapusanOtHours: kOtDays * 8,
        };
      });
      return;
    }

    onUpdateState((prev) => {
      const exists = prev.checkedRegularDays.includes(day);
      const nextRegular = exists
        ? prev.checkedRegularDays.filter((d) => d !== day)
        : [...prev.checkedRegularDays, day].sort((a, b) => a - b);
      const nextHolidays = exists
        ? prev.checkedHolidayDays || []
        : (prev.checkedHolidayDays || []).filter((d) => d !== day);
      return {
        ...prev,
        checkedRegularDays: nextRegular,
        checkedHolidayDays: nextHolidays,
      };
    });
  };

  const selectAllWeekdays = () => {
    const scopeWorkdays = getDefaultWorkdaysForMonth(
      monthState.year,
      monthState.month
    ).filter((d) => d >= startDay && d <= endDay && !manualHolidaySet.has(d));

    onUpdateState((prev) => {
      const outsideScope = prev.checkedRegularDays.filter(
        (d) => d < startDay || d > endDay
      );
      return {
        ...prev,
        checkedRegularDays: Array.from(
          new Set([...outsideScope, ...scopeWorkdays])
        ).sort((a, b) => a - b),
      };
    });
  };

  const clearAttendance = () => {
    onUpdateState((prev) => {
      const nextRegular = prev.checkedRegularDays.filter(
        (d) => d < startDay || d > endDay
      );
      const nextOt = prev.checkedOtDays.filter(
        (d) => d < startDay || d > endDay
      );
      const nextHolidays = (prev.checkedHolidayDays || []).filter(
        (d) => d < startDay || d > endDay
      );
      return {
        ...prev,
        checkedRegularDays: nextRegular,
        checkedOtDays: nextOt,
        checkedHolidayDays: nextHolidays,
        quincenasOtHours:
          payrollScope === 'katapusan' ? prev.quincenasOtHours : 0,
        katapusanOtHours:
          payrollScope === 'quincenas' ? prev.katapusanOtHours : 0,
        ctoUsedHours: payrollScope === 'whole_month' ? 0 : prev.ctoUsedHours,
      };
    });
  };

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 6 }, (_, i) => currentYear - 1 + i);

  const stepMonth = (delta: -1 | 1) => {
    let nextMonth = monthState.month + delta;
    let nextYear = monthState.year;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    onChangeMonthYear(nextYear, nextMonth);
  };

  return (
    <div className="space-y-8">
      {/* Payroll Settings Bar */}
      <div className="glass-panel rounded-2xl overflow-hidden shadow-sm">
        <div className="royal-header-bar px-4 sm:px-6 py-4 text-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <CalendarCheck2 className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                Payroll Calendar &amp; Profile
              </h2>
              <p className="text-xs text-blue-100 mt-0.5">
                Job Order (₱470 default · paid OT) vs. COS / Regular (manual rate · CTO credits)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto min-w-0">
            {/* Payroll Period Scope */}
            <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-white/15 border border-white/25 rounded-xl w-full sm:w-auto max-w-full">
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
                  onClick={() => onChangeScope(key)}
                  className={`px-1.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors text-center leading-tight min-w-0 ${
                    payrollScope === key
                      ? 'bg-white text-[#0b4aa3] shadow-sm font-bold'
                      : 'text-blue-50 hover:bg-white/15'
                  }`}
                >
                  <span className="block sm:inline truncate">{title}</span>
                  <span className="block sm:inline sm:ml-1 text-[10px] sm:text-xs font-mono opacity-80">
                    ({range})
                  </span>
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1.5 bg-white/15 border border-white/25 rounded-xl px-1.5 py-1">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                aria-label="Previous Month"
                className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <select
                aria-label="Select Month"
                value={monthState.month}
                onChange={(e) =>
                  onChangeMonthYear(monthState.year, Number(e.target.value))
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
                aria-label="Select Year"
                value={monthState.year}
                onChange={(e) =>
                  onChangeMonthYear(Number(e.target.value), monthState.month)
                }
                className="px-2 py-1 text-xs sm:text-sm font-bold bg-white text-[#0b4aa3] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-300"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => stepMonth(1)}
                aria-label="Next Month"
                className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
          {/* Employment Classification Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Office Employment Classification
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {EMPLOYMENT_OPTIONS.map((opt) => {
                const active = monthState.employmentType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleEmploymentChange(opt.value)}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      active
                        ? 'bg-gradient-to-r from-[#0b4aa3] to-[#1d82f5] text-white border-[#0b4aa3] shadow-sm'
                        : 'bg-white text-slate-800 border-[#cce0ff] hover:bg-blue-50/70'
                    }`}
                  >
                    <span className="block text-xs font-bold">{opt.label}</span>
                    <span
                      className={`block text-[11px] mt-0.5 ${
                        active ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

        {/* COS Monthly Contract Rate -> Daily Rate Calculator */}
        {isCos && (
          <div className="rounded-xl bg-sky-50/75 border border-sky-200 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
              <div>
                <h3 className="text-xs font-bold text-slate-900">
                  COS Monthly Rate Divider (Monthly Salary ÷ Working Days = Daily Rate)
                </h3>
                <p className="text-[11px] text-slate-600">
                  Enter your COS monthly contract rate (e.g. ₱12,000–₱17,000+) and divide by working days to get ₱670, ₱870, or exact daily rate.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-sky-800 whitespace-nowrap shrink-0">
                {formatPeso(cosMonthlyRate)} ÷ {cosDivisorDays}d ={' '}
                {formatPeso(monthState.dailyRate, true)}/day
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label
                  htmlFor="cos-monthly-rate"
                  className="block text-[11px] font-semibold text-slate-700"
                >
                  COS Monthly Contract Rate (₱)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono font-semibold text-slate-500">
                    ₱
                  </span>
                  <input
                    id="cos-monthly-rate"
                    type="number"
                    min={0}
                    step={100}
                    value={cosMonthlyRate}
                    onChange={(e) =>
                      applyCosDivision(
                        Number(e.target.value) || 0,
                        cosDivisorDays
                      )
                    }
                    className="w-full pl-7 pr-3 py-2 text-sm font-mono font-semibold bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {COS_MONTHLY_PRESETS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => applyCosDivision(amt, cosDivisorDays)}
                      className={`px-2 py-1 text-[11px] font-mono rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        cosMonthlyRate === amt
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-100'
                      }`}
                    >
                      ₱{(amt / 1000).toFixed(amt % 1000 === 0 ? 0 : 2)}k
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="cos-divisor-days"
                  className="block text-[11px] font-semibold text-slate-700"
                >
                  Divide By (Working Days)
                </label>
                <input
                  id="cos-divisor-days"
                  type="number"
                  min={1}
                  max={31}
                  step={1}
                  value={cosDivisorDays}
                  onChange={(e) =>
                    applyCosDivision(
                      cosMonthlyRate,
                      Math.max(1, Number(e.target.value) || 1)
                    )
                  }
                  className="w-full px-3 py-2 text-sm font-mono font-semibold bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  {[18, 20, 22].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => applyCosDivision(cosMonthlyRate, d)}
                      className={`px-2.5 py-1 text-[11px] font-mono rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        cosDivisorDays === d
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-100'
                      }`}
                    >
                      ÷ {d} days
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      applyCosDivision(cosMonthlyRate, monthWorkdaysCount)
                    }
                    className={`px-2.5 py-1 text-[11px] font-mono rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      cosDivisorDays === monthWorkdaysCount
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-100'
                    }`}
                  >
                    ÷ {monthWorkdaysCount}d (Month)
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Manual Daily Rate Control */}
          <div className="space-y-2.5">
            <label
              htmlFor="daily-rate-input"
              className="block text-xs font-semibold text-slate-700"
            >
              {isJobOrder
                ? 'Job Order Daily Rate (₱470 Standard / Editable)'
                : isCos
                ? 'Computed / Manual Daily Rate (₱)'
                : 'Manual Daily Rate (₱)'}
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono font-semibold text-slate-500">
                ₱
              </span>
              <input
                id="daily-rate-input"
                type="number"
                min={0}
                step="any"
                value={monthState.dailyRate}
                onChange={(e) => {
                  const nextRate = Math.max(0, Number(e.target.value) || 0);
                  onUpdateState((prev) => ({
                    ...prev,
                    dailyRate: nextRate,
                    otHourlyRate:
                      Math.round((nextRate / 8) * 1.25 * 100) / 100,
                  }));
                }}
                className="w-full pl-7 pr-3 py-2 text-sm font-mono font-semibold bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {(isCos ? COS_RATE_PRESETS : RATE_PRESETS).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    onUpdateState((prev) => ({
                      ...prev,
                      dailyRate: preset,
                      otHourlyRate:
                        Math.round((preset / 8) * 1.25 * 100) / 100,
                    }))
                  }
                  className={`px-2.5 py-1 text-xs font-mono rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    monthState.dailyRate === preset
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-sky-50/70 text-slate-700 border-sky-200 hover:bg-sky-100'
                  }`}
                >
                  ₱{preset.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          {/* Overtime (Job Order: Daily Rate per Sat/Sun) OR CTO Credits (COS/Regular) */}
          {isJobOrder ? (
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700">
                Job Order Weekend OT (Saturday & Sunday Rate)
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-lg bg-orange-50/70 border border-orange-200">
                  <span className="block text-[11px] text-slate-600">
                    15th Sat/Sun OT
                  </span>
                  <span className="text-sm font-mono font-bold text-orange-800">
                    {calc.quincenas.otDays}d × {formatPeso(monthState.dailyRate)}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-orange-50/70 border border-orange-200">
                  <span className="block text-[11px] text-slate-600">
                    30th Sat/Sun OT
                  </span>
                  <span className="text-sm font-mono font-bold text-orange-800">
                    {calc.katapusan.otDays}d × {formatPeso(monthState.dailyRate)}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-slate-600">
                Click Sat/Sun on calendar · Total OT Pay:{' '}
                <span className="font-mono font-semibold text-amber-700">
                  {formatPeso(calc.totalOtEarnings)}
                </span>
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700">
                CTO Credits & Absence Offset (No Cash OT)
              </label>
              <div className="grid grid-cols-3 gap-2 items-end">
                <div className="min-w-0">
                  <span className="block text-[10px] sm:text-[11px] text-slate-500 mb-1 truncate">
                    15th CTO Hrs
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={monthState.quincenasOtHours}
                    onChange={(e) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        quincenasOtHours: Math.max(
                          0,
                          Number(e.target.value) || 0
                        ),
                      }))
                    }
                    className="w-full px-2.5 py-2 text-sm font-mono bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] sm:text-[11px] text-slate-500 mb-1 truncate">
                    30th CTO Hrs
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={monthState.katapusanOtHours}
                    onChange={(e) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        katapusanOtHours: Math.max(
                          0,
                          Number(e.target.value) || 0
                        ),
                      }))
                    }
                    className="w-full px-2.5 py-2 text-sm font-mono bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] sm:text-[11px] text-slate-500 mb-1 truncate">
                    CTO Used (Hrs)
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={monthState.ctoUsedHours}
                    onChange={(e) =>
                      onUpdateState((prev) => ({
                        ...prev,
                        ctoUsedHours: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full px-2.5 py-2 text-sm font-mono bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-600">
                Earned: <strong className="font-mono">{calc.totalCtoEarnedHours}h</strong> ·
                Absent: <strong className="font-mono">{calc.totalAbsentDays}d</strong> ·
                Recovered:{' '}
                <strong className="font-mono text-emerald-700">
                  +{formatPeso(calc.totalCtoOffsetPay)}
                </strong>{' '}
                · Bal: <strong className="font-mono">{calc.totalCtoRemainingHours}h</strong>
              </p>
            </div>
          )}

          {/* Benefit Deductions & Important Events Summary (Configured in Settings) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-slate-700">
                Benefit Deductions & Events (Settings)
              </label>
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <Settings className="w-3 h-3" />
                Edit in Settings
              </button>
            </div>
            <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-100 space-y-2 text-xs">
              <div className="flex justify-between text-slate-700">
                <span>15th Benefits Deduction</span>
                <span className="font-mono font-semibold text-rose-700">
                  -{formatPeso(calc.quincenas.deductionsShare)}
                </span>
              </div>
              <div className="flex justify-between text-slate-700">
                <span>30th Benefits Deduction</span>
                <span className="font-mono font-semibold text-rose-700">
                  -{formatPeso(calc.katapusan.deductionsShare)}
                </span>
              </div>
              <div className="flex justify-between border-t border-sky-200 pt-1.5 font-semibold text-slate-900">
                <span>Month OT / OB Events</span>
                <span className="font-mono text-indigo-700">
                  {calc.monthEvents.length} event(s) · +{formatPeso(calc.totalObEarnings)} OB
                </span>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Manage SSS, PhilHealth, Pag-IBIG, Loans &amp; Job Fair (OT/OB) events in Settings.
            </p>
          </div>
        </div>

        {/* JO & COS Gratuity Pay Calculator (Automatically adds to Net Pay, Savings & Remaining Balance) */}
        {isGratuityEligible && (
          <div className="rounded-2xl bg-gradient-to-br from-amber-50/90 via-yellow-50/70 to-white border border-amber-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Gift className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                    JO &amp; COS Gratuity Pay (Service Bonus)
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    Type your <strong>Months Worked</strong> or <strong>Amount</strong> — automatically added to Gross/Net Pay, Savings &amp; Remaining Balance.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border ${
                    gratuityActive
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-white text-slate-500 border-slate-200'
                  }`}
                >
                  {gratuityActive
                    ? `Active: +${formatPeso(calc.totalGratuityPay)}`
                    : 'Not Applied (₱0)'}
                </span>
                {(gratuityActive || gratuityMonthsWorked > 0 || gratuityAmount > 0) && (
                  <button
                    type="button"
                    onClick={clearGratuityPay}
                    className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 rounded-lg transition-colors"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Input 1: Months Worked (Type Number) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="gratuity-months-input"
                  className="block text-[11px] font-bold text-slate-700"
                >
                  Months Worked (Type Number)
                </label>
                <input
                  id="gratuity-months-input"
                  type="number"
                  min={0}
                  max={24}
                  step={0.5}
                  placeholder="e.g. 4"
                  value={gratuityMonthsWorked || ''}
                  onChange={(e) => handleGratuityMonthsChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-amber-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <p className="text-[11px] text-amber-800 font-medium">
                  {gratuityTier.tierLabel}
                </p>
              </div>

              {/* Input 2: Gratuity Amount (Type Amount) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="gratuity-amount-input"
                  className="block text-[11px] font-bold text-slate-700"
                >
                  Gratuity Pay Amount (Type Amount ₱)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono font-bold text-slate-500">
                    ₱
                  </span>
                  <input
                    id="gratuity-amount-input"
                    type="number"
                    min={0}
                    step={100}
                    placeholder="e.g. 7000"
                    value={gratuityAmount || ''}
                    onChange={(e) => handleGratuityAmountChange(e.target.value)}
                    className="w-full pl-7 pr-3 py-2 text-sm font-mono font-bold bg-white border border-amber-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Auto-filled by months worked or type your custom pro-rated amount.
                </p>
              </div>

              {/* Input 3: Payday Coverage */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-bold text-slate-700">
                  Add Gratuity Pay To
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['katapusan', 'Katapusan', `16–${daysInMonth}`],
                      ['quincenas', 'Quincenas', '1–15'],
                      ['split', 'Split', '50/50'],
                    ] as const
                  ).map(([key, label, sub]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        onUpdateState((prev) => ({
                          ...prev,
                          gratuityPayday: key,
                        }))
                      }
                      className={`px-2 py-1.5 rounded-lg border text-center transition-colors ${
                        gratuityPayday === key
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-amber-200 hover:bg-amber-100/60'
                      }`}
                    >
                      <span className="block text-[11px] font-bold leading-tight">
                        {label}
                      </span>
                      <span className="block text-[9px] font-mono opacity-80">
                        {sub}
                      </span>
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500">
                  Automatically reflects in Dashboard, Expenses, Wallet &amp; Receipts.
                </p>
              </div>
            </div>

            {/* 4 Official Gratuity Brackets (Click to Apply) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {(
                [
                  {
                    months: 4,
                    amount: 7000,
                    title: '4 months or more',
                    sub: 'Effective as of Dec 15 · up to ₱7,000',
                    match: gratuityMonthsWorked >= 4,
                  },
                  {
                    months: 3,
                    amount: 6000,
                    title: '3 to less than 4 months',
                    sub: 'Pro-rated · up to ₱6,000',
                    match: gratuityMonthsWorked >= 3 && gratuityMonthsWorked < 4,
                  },
                  {
                    months: 2,
                    amount: 5000,
                    title: '2 to less than 3 months',
                    sub: 'Pro-rated · up to ₱5,000',
                    match: gratuityMonthsWorked >= 2 && gratuityMonthsWorked < 3,
                  },
                  {
                    months: 1,
                    amount: 4000,
                    title: 'Less than 2 months',
                    sub: 'Pro-rated · up to ₱4,000',
                    match: gratuityMonthsWorked > 0 && gratuityMonthsWorked < 2,
                  },
                ] as const
              ).map((tier) => (
                <button
                  key={tier.title}
                  type="button"
                  onClick={() => applyGratuityPreset(tier.months, tier.amount)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    tier.match && gratuityActive
                      ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                      : 'bg-white text-slate-800 border-amber-200 hover:bg-amber-100/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold leading-tight">
                      {tier.title}
                    </span>
                    <span
                      className={`text-xs font-mono font-extrabold ${
                        tier.match && gratuityActive
                          ? 'text-white'
                          : 'text-amber-700'
                      }`}
                    >
                      ₱{tier.amount.toLocaleString()}
                    </span>
                  </div>
                  <span
                    className={`block text-[10px] mt-0.5 ${
                      tier.match && gratuityActive
                        ? 'text-amber-100'
                        : 'text-slate-500'
                    }`}
                  >
                    {tier.sub}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Interactive Attendance Calendar + Period Summary Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 glass-panel rounded-2xl p-3.5 sm:p-6 shadow-sm space-y-4 sm:space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                {MONTH_NAMES[monthState.month - 1]} {monthState.year} Attendance{' '}
                {payrollScope === 'quincenas'
                  ? '· Quincenas (Days 1–15)'
                  : payrollScope === 'katapusan'
                  ? `· Katapusan (Days 16–${daysInMonth})`
                  : `· Whole Month (Days 1–${daysInMonth})`}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isJobOrder
                  ? `Check worked Mon–Fri days. Click Saturday or Sunday to add ${formatPeso(monthState.dailyRate)}/day OT.`
                  : 'Check worked days. Saturday checks earn CTO credits usable for absences.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setHolidayStampMode((prev) => !prev)}
                aria-pressed={holidayStampMode}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  holidayStampMode
                    ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                    : 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100'
                }`}
              >
                <CalendarOff className="w-3.5 h-3.5" />
                {holidayStampMode ? 'Holiday Mode: ON (Click Day)' : 'Stamp Holiday'}
              </button>
              <button
                type="button"
                onClick={selectAllWeekdays}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200 rounded-lg hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Select Mon–Fri ({startDay}–{endDay})
              </button>
              <button
                type="button"
                onClick={clearAttendance}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear ({startDay}–{endDay})
              </button>
            </div>
          </div>

          {holidayStampMode && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-purple-50 border border-purple-200 px-3.5 py-2.5 text-xs text-purple-900">
              <span className="flex items-center gap-2 font-medium">
                <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
                <strong>Holiday Stamp Mode ON:</strong> Click any date below to stamp or remove <strong>HOLIDAY</strong>.
              </span>
              <button
                type="button"
                onClick={() => setHolidayStampMode(false)}
                className="px-2.5 py-1 text-[11px] font-bold text-purple-700 bg-white border border-purple-200 rounded-lg hover:bg-purple-100"
              >
                Done Stamping
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 border-y border-blue-100 py-3">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block shrink-0" />
              Workday (Green)
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-full bg-amber-500 inline-block shrink-0" />
              {isJobOrder
                ? `OT (Sat/Sun · ${formatPeso(monthState.dailyRate)}/d)`
                : 'OT / Saturday CTO'}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-full bg-indigo-600 inline-block shrink-0" />
              {isJobOrder
                ? `OB (${formatPeso(monthState.dailyRate)}/d)`
                : 'OB Event'}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-full bg-purple-600 inline-block shrink-0" />
              Holiday Stamp
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-full bg-slate-300 inline-block shrink-0" />
              Rest Day
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-full bg-rose-500 inline-block shrink-0" />
              Absent
            </span>
          </div>

          {/* Philippine Calendar Holidays Strip */}
          <div className="rounded-xl bg-purple-50/60 border border-purple-100 p-3 sm:p-3.5 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Flag className="w-3.5 h-3.5 text-purple-700 shrink-0" />
                <span className="text-xs font-bold text-slate-900">
                  Philippine Calendar Holidays ({MONTH_NAMES[monthState.month - 1]} {monthState.year})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateState((prev) => ({
                      ...prev,
                      paidHolidays: !(prev.paidHolidays ?? prev.employmentType === 'regular'),
                    }))
                  }
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    paidHolidays
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-purple-200 hover:bg-purple-100'
                  }`}
                >
                  Holiday Pay: {paidHolidays ? `Paid (+${formatPeso(monthState.dailyRate)})` : 'Unpaid (No Work, No Pay)'}
                </button>
                {phHolidays.length > 0 && (
                  <button
                    type="button"
                    onClick={stampAllPhHolidaysInScope}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-purple-600 text-white hover:bg-purple-700 transition-colors whitespace-nowrap"
                  >
                    Stamp PH Holidays
                  </button>
                )}
              </div>
            </div>

            {phHolidays.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                No national Philippine holidays in {MONTH_NAMES[monthState.month - 1]} {monthState.year}. Click <strong>Stamp Holiday</strong> above to stamp local or special holidays on any day.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {phHolidays.map((h) => {
                  const isStamped =
                    manualHolidaySet.has(h.day) ||
                    eventByDay.get(h.day)?.type === 'HOLIDAY';
                  return (
                    <button
                      key={h.date}
                      type="button"
                      onClick={() => toggleHolidayDay(h.day)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                        isStamped
                          ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                          : 'bg-white text-slate-700 border-purple-200 hover:bg-purple-100'
                      }`}
                    >
                      <span className="font-mono font-bold">
                        {MONTH_NAMES[monthState.month - 1].slice(0, 3)} {h.day}
                      </span>
                      <span>· {h.title}</span>
                      <span
                        className={`px-1 py-0.2 rounded text-[9px] font-bold uppercase ${
                          isStamped
                            ? 'bg-purple-800 text-purple-100'
                            : h.category === 'Regular'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {h.category}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center">
            {WEEKDAYS.map((wd, idx) => (
              <div
                key={wd}
                className={`py-1.5 text-[11px] sm:text-xs font-bold ${
                  idx === 0 && !isJobOrder
                    ? 'text-slate-400'
                    : idx === 6 || (idx === 0 && isJobOrder)
                    ? 'text-amber-700'
                    : 'text-[#0b4aa3]'
                }`}
              >
                {wd}
              </div>
            ))}

            {Array.from({ length: firstDow }, (_, i) => (
              <div
                key={`empty-${i}`}
                className="h-16 sm:h-20 rounded-xl bg-blue-50/40"
              />
            ))}

            {visibleDays.map((day) => {
              const dow = getDayOfWeek(monthState.year, monthState.month, day);
              const isSunday = dow === 0;
              const isSaturday = dow === 6;
              const isWeekend = isSunday || isSaturday;
              const calEvent = eventByDay.get(day);
              const phHoliday = phHolidayByDay.get(day);
              const isManualHoliday = manualHolidaySet.has(day);
              const isHolidayStamped =
                (calEvent?.type === 'HOLIDAY' || isManualHoliday) &&
                calEvent?.type !== 'OT' &&
                calEvent?.type !== 'OB';

              const isDisabled =
                !holidayStampMode && !calEvent && !isHolidayStamped && isSunday && !isJobOrder;
              const isRegularChecked = regularSet.has(day);
              const isOtChecked = otSet.has(day);
              const isQuincenas = day <= 15;

              let cardClasses =
                'bg-rose-50/40 border-2 border-rose-400 text-rose-900 hover:bg-rose-50';
              let statusLabel = phHoliday ? phHoliday.title : 'Absent';
              let checked = false;

              if (calEvent?.type === 'OT') {
                cardClasses =
                  'bg-amber-50 border-2 border-amber-400 text-amber-950 hover:bg-amber-100/70';
                statusLabel = calEvent.title;
                checked = true;
              } else if (calEvent?.type === 'OB') {
                cardClasses =
                  'bg-indigo-50 border-2 border-indigo-400 text-indigo-950 hover:bg-indigo-100/70';
                statusLabel = calEvent.title;
                checked = true;
              } else if (isHolidayStamped) {
                cardClasses =
                  'bg-purple-50 border-2 border-purple-400 text-purple-950 hover:bg-purple-100/70';
                statusLabel =
                  calEvent?.title ||
                  monthState.customHolidayNames?.[day] ||
                  phHoliday?.title ||
                  'Holiday';
                checked = true;
              } else if (isDisabled) {
                cardClasses =
                  'bg-slate-100/90 border border-slate-200 text-slate-400 cursor-not-allowed';
                statusLabel = phHoliday ? phHoliday.title : 'Rest';
              } else if (isWeekend) {
                if (isOtChecked) {
                  cardClasses =
                    'bg-amber-50/80 border border-amber-300 text-amber-950 hover:bg-amber-100';
                  statusLabel = isJobOrder
                    ? `OT ${formatPeso(monthState.dailyRate)}`
                    : 'CTO';
                  checked = true;
                } else {
                  cardClasses =
                    'bg-slate-100/75 border border-slate-200 text-slate-500 hover:bg-amber-50/50';
                  statusLabel = phHoliday
                    ? phHoliday.title
                    : isJobOrder
                    ? isSunday
                      ? 'Sun OT'
                      : 'Sat OT'
                    : 'Rest / CTO';
                }
              } else if (isRegularChecked) {
                cardClasses =
                  'bg-white border border-[#cce0ff] shadow-2xs text-slate-900 hover:bg-emerald-50/40';
                statusLabel = phHoliday ? phHoliday.title : 'Worked';
                checked = true;
              }

              return (
                <button
                  key={day}
                  type="button"
                  disabled={isDisabled}
                  title={
                    phHoliday
                      ? `${MONTH_NAMES[monthState.month - 1]} ${day} — ${phHoliday.title} (${phHoliday.category} PH Holiday)`
                      : undefined
                  }
                  onClick={() => {
                    if (calEvent && !holidayStampMode) {
                      onOpenSettings();
                      return;
                    }
                    if (holidayStampMode) {
                      if (calEvent && calEvent.type !== 'HOLIDAY') {
                        onOpenSettings();
                        return;
                      }
                      toggleHolidayDay(day);
                      return;
                    }
                    if (isHolidayStamped && !calEvent) {
                      toggleHolidayDay(day);
                      return;
                    }
                    toggleDate(day);
                  }}
                  aria-pressed={checked}
                  aria-label={`${MONTH_NAMES[monthState.month - 1]} ${day}, ${
                    isHolidayStamped
                      ? `Holiday ${statusLabel}`
                      : calEvent
                      ? `${calEvent.type} ${calEvent.title}`
                      : statusLabel
                  }`}
                  className={`relative h-16 sm:h-20 p-1.5 sm:p-2 rounded-xl text-left flex flex-col justify-between overflow-hidden transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    holidayStampMode ? 'ring-1 ring-purple-300 hover:ring-purple-500' : ''
                  } ${cardClasses}`}
                >
                  <div className="flex items-center justify-between w-full gap-0.5 min-w-0">
                    {calEvent && calEvent.type !== 'HOLIDAY' ? (
                      <span
                        className={`px-1 sm:px-1.5 py-0.5 rounded-md text-[10px] sm:text-xs font-extrabold tracking-wide text-white leading-none ${
                          calEvent.type === 'OT'
                            ? 'bg-amber-500'
                            : 'bg-indigo-600'
                        }`}
                      >
                        {calEvent.type}
                      </span>
                    ) : isHolidayStamped ? (
                      <span className="px-1 sm:px-1.5 py-0.5 rounded-md text-[9px] sm:text-[10px] font-extrabold tracking-wide text-white bg-purple-600 leading-none truncate">
                        <span className="sm:hidden">HOL</span>
                        <span className="hidden sm:inline">HOLIDAY</span>
                      </span>
                    ) : (
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-xs sm:text-sm font-mono font-extrabold leading-none">
                          {day}
                        </span>
                        {phHoliday && (
                          <span className="px-1 py-0.2 rounded text-[8px] font-bold bg-purple-200 text-purple-900 leading-none shrink-0">
                            PH
                          </span>
                        )}
                      </div>
                    )}

                    {calEvent && calEvent.type !== 'HOLIDAY' ? (
                      <span className="hidden sm:inline text-[10px] font-mono font-semibold opacity-80 truncate">
                        {isJobOrder
                          ? `+${formatPeso(monthState.dailyRate)}`
                          : calEvent.type}
                      </span>
                    ) : isHolidayStamped ? (
                      <span className="hidden sm:inline text-[10px] font-mono font-semibold text-purple-800 truncate">
                        {paidHolidays && !isWeekend
                          ? `+${formatPeso(monthState.dailyRate)}`
                          : phHoliday
                          ? 'PH'
                          : 'HOL'}
                      </span>
                    ) : (
                      !isDisabled && (
                        <span
                          className={`flex w-4 h-4 sm:w-5 sm:h-5 rounded-full items-center justify-center shrink-0 transition-transform ${
                            checked
                              ? isWeekend
                                ? 'bg-amber-500 text-white shadow-xs'
                                : 'bg-emerald-500 text-white shadow-xs'
                              : isWeekend
                              ? 'bg-white border border-slate-300'
                              : 'bg-white border-2 border-rose-400'
                          }`}
                        >
                          {checked && <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" />}
                        </span>
                      )
                    )}
                  </div>

                  <div className="flex items-center justify-between w-full gap-1 min-w-0">
                    <span className="text-[9px] sm:text-[11px] font-semibold truncate w-full leading-tight">
                      {statusLabel}
                    </span>
                    <span className="hidden md:inline text-[10px] font-mono opacity-60 shrink-0">
                      {isHolidayStamped || calEvent
                        ? `d${day}`
                        : isQuincenas
                        ? '15th'
                        : '30th'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Quincenas & Katapusan Salary Summary (Panel 3 Style) */}
        <div className="xl:col-span-4 space-y-5">
          {/* Overall Gross & Estimated Take-Home Card */}
          <div className="glass-panel rounded-2xl overflow-hidden shadow-sm">
            <div className="royal-header-bar px-4 sm:px-5 py-3.5 text-white flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-sm font-extrabold text-white truncate">
                  Salary Summary
                </h4>
                <p className="text-[11px] text-blue-100 truncate">
                  {MONTH_NAMES[monthState.month - 1]} {monthState.year} · Daily Rate{' '}
                  {formatPeso(monthState.dailyRate)}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenSettings}
                className="px-2.5 py-1 text-[11px] font-bold bg-white/15 hover:bg-white/25 border border-white/25 rounded-lg text-white whitespace-nowrap shrink-0 transition-colors"
              >
                Edit Rules
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5">
              <div className="royal-hero-panel rounded-xl p-3.5 text-white flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
                    <Coins className="w-5 h-5 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-blue-100">
                      Total Gross Income
                    </span>
                    <span className="block text-lg sm:text-xl font-mono font-extrabold text-white truncate">
                      {formatPeso(
                        payrollScope === 'quincenas'
                          ? calc.quincenas.grossSalary
                          : payrollScope === 'katapusan'
                          ? calc.katapusan.grossSalary
                          : calc.totalGrossSalary
                      )}
                    </span>
                  </div>
                </div>
                <span className="text-[11px] font-semibold bg-white/15 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0">
                  {payrollScope === 'quincenas'
                    ? `${calc.quincenas.workingDays}d`
                    : payrollScope === 'katapusan'
                    ? `${calc.katapusan.workingDays}d`
                    : `${calc.quincenas.workingDays + calc.katapusan.workingDays}d`}
                </span>
              </div>

              <div className="mint-pay-panel rounded-xl p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[11px] font-bold text-emerald-800">
                      Estimated Take-Home Pay
                    </span>
                    <span className="block text-lg sm:text-xl font-mono font-extrabold text-emerald-950 truncate">
                      {formatPeso(
                        payrollScope === 'quincenas'
                          ? calc.quincenas.expectedNetSalary
                          : payrollScope === 'katapusan'
                          ? calc.katapusan.expectedNetSalary
                          : calc.totalExpectedTakeHome
                      )}
                    </span>
                  </div>
                </div>
                <span className="text-[11px] font-mono font-bold text-rose-700 bg-white/80 px-2 py-0.5 rounded-md border border-rose-200 whitespace-nowrap shrink-0">
                  -
                  {formatPeso(
                    payrollScope === 'quincenas'
                      ? calc.quincenas.deductionsShare
                      : payrollScope === 'katapusan'
                      ? calc.katapusan.deductionsShare
                      : calc.totalDeductions
                  )}
                </span>
              </div>
            </div>
          </div>

          {(payrollScope === 'quincenas'
            ? [calc.quincenas]
            : payrollScope === 'katapusan'
            ? [calc.katapusan]
            : [calc.quincenas, calc.katapusan]
          ).map((period) => (
            <div
              key={period.period}
              className="glass-panel rounded-2xl overflow-hidden shadow-sm"
            >
              <div
                className={`px-4 sm:px-5 py-3 text-white flex items-center justify-between ${
                  period.period === 'quincenas'
                    ? 'bg-gradient-to-r from-[#0b4aa3] to-[#1d82f5]'
                    : 'bg-gradient-to-r from-[#6d28d9] to-[#9333ea]'
                }`}
              >
                <div>
                  <h4 className="text-sm font-extrabold text-white">
                    {period.label}
                  </h4>
                  <p className="text-[11px] text-white/80">
                    {period.dateRangeLabel}
                  </p>
                </div>
                <CalendarCheck2 className="w-5 h-5 text-white/90" />
              </div>

              <div className="p-4 sm:p-5 space-y-3">
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Checked Regular Days</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {period.workingDays} days ({period.absentDays} absent)
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Regular Salary</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {formatPeso(period.regularSalary)}
                    </span>
                  </div>
                  {isJobOrder ? (
                    <div className="flex justify-between text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-amber-600" />
                        OT ({period.otDays}d × {formatPeso(monthState.dailyRate)})
                      </span>
                      <span className="font-mono font-semibold text-amber-700">
                        +{formatPeso(period.otSalary)}
                      </span>
                    </div>
                  ) : (
                    <div className="flex justify-between text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-emerald-600" />
                        CTO Offset ({period.ctoUsedHours}h used)
                      </span>
                      <span className="font-mono font-semibold text-emerald-700">
                        +{formatPeso(period.ctoOffsetPay)}
                      </span>
                    </div>
                  )}
                  {period.obDays > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Briefcase className="w-3 h-3 text-indigo-600" />
                        OB Events ({period.obDays}d × {formatPeso(monthState.dailyRate)})
                      </span>
                      <span className="font-mono font-semibold text-indigo-700">
                        +{formatPeso(period.obSalary)}
                      </span>
                    </div>
                  )}
                  {period.holidayDays > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <CalendarOff className="w-3 h-3 text-purple-600" />
                        Holidays ({period.holidayDays}d stamped)
                      </span>
                      <span className="font-mono font-semibold text-purple-700">
                        {period.holidaySalary > 0
                          ? `+${formatPeso(period.holidaySalary)}`
                          : '₱0 (No Work)'}
                      </span>
                    </div>
                  )}
                  {period.gratuityPay > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Gift className="w-3 h-3 text-amber-600" />
                        Gratuity Pay ({gratuityMonthsWorked > 0 ? `${gratuityMonthsWorked}m` : 'JO/COS'})
                      </span>
                      <span className="font-mono font-semibold text-amber-700">
                        +{formatPeso(period.gratuityPay)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>Benefit Deductions</span>
                    <span className="font-mono font-semibold text-rose-700">
                      -{formatPeso(period.deductionsShare)}
                    </span>
                  </div>
                </div>

                <div className="mint-pay-panel rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs font-extrabold text-emerald-950">
                  <span>Expected Take-Home</span>
                  <span className="font-mono text-sm text-emerald-800">
                    {formatPeso(period.expectedNetSalary)}
                  </span>
                </div>

                <div className="pt-2 border-t border-blue-100">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
                    Actual Received Salary (Optional after payday)
                  </label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                      ₱
                    </span>
                    <input
                      type="number"
                      min={0}
                      placeholder="Enter actual amount received"
                      value={
                        period.period === 'quincenas'
                          ? monthState.actualQuincenasSalary || ''
                          : monthState.actualKatapusanSalary || ''
                      }
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        onUpdateState((prev) =>
                          period.period === 'quincenas'
                            ? { ...prev, actualQuincenasSalary: val }
                            : { ...prev, actualKatapusanSalary: val }
                        );
                      }}
                      className="w-full pl-6 pr-3 py-2 text-xs font-mono bg-white border border-[#cce0ff] rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
