import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  Calendar,
  CheckSquare,
  Clock,
  FileDown,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  PrivateEmploymentType,
  PrivateExpenseItem,
  PrivateHolidayDayEntry,
  PrivatePayrollFrequency,
  PrivatePayrollMonthState,
  PrivateRestDaysCount,
  PrivateSalaryCalculation,
  PrivateWorkScheduleType,
  SystemPrivatePayrollConfig,
} from '../types/payroll';
import {
  buildScheduleDaysForMonth,
  deriveRatesFromMonthlyBasic,
  PRIVATE_EMPLOYMENT_LABELS,
  PRIVATE_SALARY_PRESETS,
} from '../utils/privatePayrollEngine';
import { formatPeso, getDaysInMonth, MONTH_NAMES } from '../utils/payrollEngine';
import { exportPrivatePayrollPdf } from '../utils/privatePdfExport';

type DayPaintMode =
  | 'worked'
  | 'rest'
  | 'paid_leave'
  | 'unpaid_leave'
  | 'absent';

interface PrivatePayrollWorkspaceProps {
  monthState: PrivatePayrollMonthState;
  calc: PrivateSalaryCalculation;
  holidayEntries: PrivateHolidayDayEntry[];
  expenses: PrivateExpenseItem[];
  systemConfig: SystemPrivatePayrollConfig;
  employeeEmail: string;
  onChangeMonthYear: (year: number, month: number) => void;
  onUpdateState: React.Dispatch<React.SetStateAction<PrivatePayrollMonthState>>;
  onSaveSnapshot: () => void;
  onOpenHolidayPay: () => void;
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_OPTIONS = MONTH_NAMES.map((name, idx) => ({ value: idx + 1, label: name }));

export const PrivatePayrollWorkspace: React.FC<PrivatePayrollWorkspaceProps> = ({
  monthState,
  calc,
  holidayEntries,
  expenses,
  systemConfig,
  employeeEmail,
  onChangeMonthYear,
  onUpdateState,
  onSaveSnapshot,
  onOpenHolidayPay,
}) => {
  const [paintMode, setPaintMode] = useState<DayPaintMode>('worked');
  const [selectedOtDay, setSelectedOtDay] = useState<number>(15);

  const daysInMonth = getDaysInMonth(monthState.year, monthState.month);
  const firstDayOffset = new Date(monthState.year, monthState.month - 1, 1).getDay();
  const holidayByDay = useMemo(() => {
    const map = new Map<number, PrivateHolidayDayEntry>();
    holidayEntries.forEach((h) => map.set(h.day, h));
    return map;
  }, [holidayEntries]);

  const yearOptions = useMemo(() => {
    const cur = new Date().getFullYear();
    return [cur - 1, cur, cur + 1, cur + 2];
  }, []);

  const handleMonthlySalaryChange = (val: number) => {
    const clean = Math.max(0, Number(val) || 0);
    onUpdateState((prev) => {
      const derived = deriveRatesFromMonthlyBasic(
        clean,
        prev.workScheduleType,
        prev.workDaysOfWeek.length,
        systemConfig.holidayPolicy.monthlyWorkDaysDivisor
      );
      return {
        ...prev,
        monthlyBasicSalary: clean,
        dailyRate: derived.dailyRate,
        hourlyRate: derived.hourlyRate,
      };
    });
  };

  const handleScheduleChange = (sched: PrivateWorkScheduleType) => {
    onUpdateState((prev) => {
      let workDows = prev.workDaysOfWeek;
      let restDows = prev.restDaysOfWeek;
      let restCount: PrivateRestDaysCount = prev.restDaysPerWeek;
      if (sched === '5_days') {
        workDows = [1, 2, 3, 4, 5];
        restDows = [0, 6];
        restCount = 2;
      } else if (sched === '6_days') {
        workDows = [1, 2, 3, 4, 5, 6];
        restDows = [0];
        restCount = 1;
      }
      const derived = deriveRatesFromMonthlyBasic(
        prev.monthlyBasicSalary,
        sched,
        workDows.length,
        systemConfig.holidayPolicy.monthlyWorkDaysDivisor
      );
      const generated = buildScheduleDaysForMonth(prev.year, prev.month, restDows);
      return {
        ...prev,
        workScheduleType: sched,
        workDaysOfWeek: workDows,
        restDaysPerWeek: restCount,
        restDaysOfWeek: restDows,
        dailyRate: derived.dailyRate,
        hourlyRate: derived.hourlyRate,
        workedDays: generated.workedDays,
        restDays: generated.restDays,
        holidayDays: generated.holidayDays,
        absentDays: [],
        unpaidLeaveDays: [],
        paidLeaveDays: [],
      };
    });
  };

  const handleRestDayPreset = (count: PrivateRestDaysCount) => {
    onUpdateState((prev) => {
      let restDows = prev.restDaysOfWeek;
      if (count === 1) {
        restDows = [0];
      } else if (count === 2) {
        restDows = [0, 6];
      }
      const workDows = [0, 1, 2, 3, 4, 5, 6].filter((d) => !restDows.includes(d));
      const generated = buildScheduleDaysForMonth(prev.year, prev.month, restDows);
      return {
        ...prev,
        restDaysPerWeek: count,
        restDaysOfWeek: restDows,
        workDaysOfWeek: workDows,
        workScheduleType:
          restDows.length === 2 ? '5_days' : restDows.length === 1 ? '6_days' : 'custom',
        workedDays: generated.workedDays,
        restDays: generated.restDays,
        holidayDays: generated.holidayDays,
        absentDays: [],
        unpaidLeaveDays: [],
      };
    });
  };

  const toggleCustomRestWeekday = (dow: number) => {
    onUpdateState((prev) => {
      const exists = prev.restDaysOfWeek.includes(dow);
      const nextRestDows = exists
        ? prev.restDaysOfWeek.filter((d) => d !== dow)
        : [...prev.restDaysOfWeek, dow].sort((a, b) => a - b);
      const workDows = [0, 1, 2, 3, 4, 5, 6].filter(
        (d) => !nextRestDows.includes(d)
      );
      const generated = buildScheduleDaysForMonth(prev.year, prev.month, nextRestDows);
      return {
        ...prev,
        workScheduleType: 'custom',
        restDaysPerWeek: Math.min(3, Math.max(1, nextRestDows.length)) as PrivateRestDaysCount,
        restDaysOfWeek: nextRestDows,
        workDaysOfWeek: workDows,
        workedDays: generated.workedDays,
        restDays: generated.restDays,
        holidayDays: generated.holidayDays,
        absentDays: [],
      };
    });
  };

  const handleAutoFillAttendance = () => {
    onUpdateState((prev) => {
      const generated = buildScheduleDaysForMonth(
        prev.year,
        prev.month,
        prev.restDaysOfWeek
      );
      return {
        ...prev,
        workedDays: generated.workedDays,
        restDays: generated.restDays,
        holidayDays: generated.holidayDays,
        absentDays: [],
        paidLeaveDays: [],
        unpaidLeaveDays: [],
      };
    });
  };

  const getDayStatus = (day: number): DayPaintMode => {
    if (monthState.absentDays.includes(day)) return 'absent';
    if (monthState.unpaidLeaveDays.includes(day)) return 'unpaid_leave';
    if (monthState.paidLeaveDays.includes(day)) return 'paid_leave';
    if (monthState.restDays.includes(day)) return 'rest';
    if (monthState.workedDays.includes(day)) return 'worked';
    return 'rest';
  };

  const applyDayPaint = (day: number) => {
    setSelectedOtDay(day);
    onUpdateState((prev) => {
      const strip = (arr: number[]) => arr.filter((d) => d !== day);
      const worked = strip(prev.workedDays);
      const rest = strip(prev.restDays);
      const paid = strip(prev.paidLeaveDays);
      const unpaid = strip(prev.unpaidLeaveDays);
      const absent = strip(prev.absentDays);

      if (paintMode === 'worked') worked.push(day);
      else if (paintMode === 'rest') rest.push(day);
      else if (paintMode === 'paid_leave') paid.push(day);
      else if (paintMode === 'unpaid_leave') unpaid.push(day);
      else if (paintMode === 'absent') absent.push(day);

      return {
        ...prev,
        workedDays: worked.sort((a, b) => a - b),
        restDays: rest.sort((a, b) => a - b),
        paidLeaveDays: paid.sort((a, b) => a - b),
        unpaidLeaveDays: unpaid.sort((a, b) => a - b),
        absentDays: absent.sort((a, b) => a - b),
      };
    });
  };

  const dayStatusStyle: Record<DayPaintMode, string> = {
    worked: 'bg-emerald-50 border-emerald-300 text-emerald-900',
    rest: 'bg-slate-100 border-slate-200 text-slate-600',
    paid_leave: 'bg-sky-50 border-sky-300 text-sky-900',
    unpaid_leave: 'bg-amber-50 border-amber-300 text-amber-900',
    absent: 'bg-rose-50 border-rose-300 text-rose-900',
  };

  const dayStatusBadge: Record<DayPaintMode, string> = {
    worked: 'Work',
    rest: 'Off',
    paid_leave: 'P-Leave',
    unpaid_leave: 'U-Leave',
    absent: 'Absent',
  };

  return (
    <div className="space-y-6">
      {/* Header & Month Picker */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sky-700">
            <Building2 className="w-4 h-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">
              Private Sector Payroll & Attendance Calendar
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">
            Payroll Settings, Working Days Calendar & Salary Calculator
          </h1>
          <p className="text-xs text-slate-600">
            Configures private-sector rates, off-duty rules, attendance checkboxes, DOLE holidays, and statutory deductions ({systemConfig.effectiveDate}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select payroll month"
            value={monthState.month}
            onChange={(e) =>
              onChangeMonthYear(monthState.year, Number(e.target.value))
            }
            className="px-3 py-2 text-xs font-semibold bg-white border border-sky-200 rounded-xl text-slate-900"
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Select payroll year"
            value={monthState.year}
            onChange={(e) =>
              onChangeMonthYear(Number(e.target.value), monthState.month)
            }
            className="px-3 py-2 text-xs font-mono font-semibold bg-white border border-sky-200 rounded-xl text-slate-900"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onSaveSnapshot}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl"
          >
            <Save className="w-3.5 h-3.5" />
            Save Snapshot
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white royal-header-bar rounded-xl"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Section 1: Private Employee Payroll Settings */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between gap-2 border-b border-sky-100 pb-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-sky-600" />
            1. Private Employee Payroll Settings
          </h2>
          <span className="text-xs font-mono font-semibold text-sky-700">
            {PRIVATE_EMPLOYMENT_LABELS[monthState.employmentType]}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="priv-employee-name"
              className="block text-xs font-semibold text-slate-700"
            >
              Employee Name
            </label>
            <input
              id="priv-employee-name"
              type="text"
              value={monthState.employeeName}
              onChange={(e) =>
                onUpdateState((p) => ({ ...p, employeeName: e.target.value }))
              }
              placeholder="e.g., Juan Dela Cruz"
              className="w-full px-3 py-2 text-sm bg-white border border-sky-200 rounded-xl text-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="priv-company-name"
              className="block text-xs font-semibold text-slate-700"
            >
              Company Name (Optional)
            </label>
            <input
              id="priv-company-name"
              type="text"
              value={monthState.companyName}
              onChange={(e) =>
                onUpdateState((p) => ({ ...p, companyName: e.target.value }))
              }
              placeholder="e.g., Acme Corp Philippines"
              className="w-full px-3 py-2 text-sm bg-white border border-sky-200 rounded-xl text-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="priv-emp-type"
              className="block text-xs font-semibold text-slate-700"
            >
              Employment Type
            </label>
            <select
              id="priv-emp-type"
              value={monthState.employmentType}
              onChange={(e) =>
                onUpdateState((p) => ({
                  ...p,
                  employmentType: e.target.value as PrivateEmploymentType,
                }))
              }
              className="w-full px-3 py-2 text-sm bg-white border border-sky-200 rounded-xl text-slate-900"
            >
              <option value="monthly_paid">Monthly Paid</option>
              <option value="daily_paid">Daily Paid</option>
              <option value="hourly_paid">Hourly Paid</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="priv-pay-freq"
              className="block text-xs font-semibold text-slate-700"
            >
              Payroll Frequency
            </label>
            <select
              id="priv-pay-freq"
              value={monthState.payrollFrequency}
              onChange={(e) =>
                onUpdateState((p) => ({
                  ...p,
                  payrollFrequency: e.target.value as PrivatePayrollFrequency,
                }))
              }
              className="w-full px-3 py-2 text-sm bg-white border border-sky-200 rounded-xl text-slate-900"
            >
              <option value="quincenas_katapusan">Quincenas and Katapusan</option>
              <option value="every_15_days">Every 15 Days</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
        </div>

        {/* Monthly Basic + Presets + Daily/Hourly Rates */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start pt-2 border-t border-sky-100">
          <div className="lg:col-span-6 space-y-2">
            <label
              htmlFor="priv-monthly-basic"
              className="block text-xs font-semibold text-slate-700"
            >
              Monthly Basic Salary (₱)
            </label>
            <input
              id="priv-monthly-basic"
              type="number"
              min={0}
              step={100}
              value={monthState.monthlyBasicSalary}
              onChange={(e) => handleMonthlySalaryChange(Number(e.target.value))}
              className="w-full px-3.5 py-2 text-base font-mono font-bold bg-white border border-sky-200 rounded-xl text-slate-900"
            />
            <div className="flex flex-wrap gap-1.5">
              {PRIVATE_SALARY_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleMonthlySalaryChange(preset)}
                  className={`px-2.5 py-1 text-xs font-mono rounded-lg border transition-colors ${
                    monthState.monthlyBasicSalary === preset
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-sky-50 text-slate-700 border-sky-200 hover:bg-sky-100'
                  }`}
                >
                  ₱{preset.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-3 space-y-1.5">
            <label
              htmlFor="priv-daily-rate"
              className="block text-xs font-semibold text-slate-700"
            >
              Daily Rate (₱ / day)
            </label>
            <input
              id="priv-daily-rate"
              type="number"
              min={0}
              step={0.01}
              value={monthState.dailyRate}
              onChange={(e) => {
                const d = Math.max(0, Number(e.target.value) || 0);
                onUpdateState((p) => ({
                  ...p,
                  dailyRate: d,
                  hourlyRate: Math.round((d / 8) * 100) / 100,
                }));
              }}
              className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-sky-200 rounded-xl text-slate-900"
            />
            <p className="text-[11px] text-slate-500">
              Auto-computed from DOLE {monthState.workScheduleType === '6_days' ? '313' : systemConfig.holidayPolicy.monthlyWorkDaysDivisor} factor or custom.
            </p>
          </div>

          <div className="lg:col-span-3 space-y-1.5">
            <label
              htmlFor="priv-hourly-rate"
              className="block text-xs font-semibold text-slate-700"
            >
              Hourly Rate (₱ / hr)
            </label>
            <input
              id="priv-hourly-rate"
              type="number"
              min={0}
              step={0.01}
              value={monthState.hourlyRate}
              onChange={(e) =>
                onUpdateState((p) => ({
                  ...p,
                  hourlyRate: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="w-full px-3 py-2 text-sm font-mono font-bold bg-white border border-sky-200 rounded-xl text-slate-900"
            />
            <p className="text-[11px] text-slate-500">
              Used for OT (125%), Holiday OT (130%), & NSD (10%).
            </p>
          </div>
        </div>

        {/* Work Schedule & Configurable Rest Days */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-sky-100">
          <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-100 space-y-3">
            <span className="block text-xs font-bold text-slate-800">
              Work Schedule & Off-Duty Rest Days
            </span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['5_days', '5 Days / Week'],
                  ['6_days', '6 Days / Week'],
                  ['custom', 'Custom Schedule'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleScheduleChange(key)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                    monthState.workScheduleType === key
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-600">
                Rest Days / Week:
              </span>
              {([1, 2] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => handleRestDayPreset(cnt)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border ${
                    monthState.restDaysPerWeek === cnt
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-sky-200'
                  }`}
                >
                  {cnt} Day{cnt > 1 ? 's' : ''} Off
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <span className="text-[11px] text-slate-600 block">
                Click weekdays to mark Company Rest Days / Off-Duty (e.g., Mon/Tue or Sun only — Saturday/Sunday are NOT auto-unpaid):
              </span>
              <div className="grid grid-cols-7 gap-1">
                {WEEKDAY_LABELS.map((lbl, dow) => {
                  const isRest = monthState.restDaysOfWeek.includes(dow);
                  return (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => toggleCustomRestWeekday(dow)}
                      className={`py-1.5 text-[11px] font-bold rounded-lg border transition-colors ${
                        isRest
                          ? 'bg-slate-800 text-white border-slate-800'
                          : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                      }`}
                    >
                      {lbl}
                      <span className="block text-[9px] font-normal opacity-80">
                        {isRest ? 'Off' : 'Work'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-3 text-xs">
            <span className="font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              Philippine Rest-Day & Anti-Double-Deduction Policy
            </span>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={monthState.deductRestDaysForMonthlyPaid}
                onChange={(e) =>
                  onUpdateState((p) => ({
                    ...p,
                    deductRestDaysForMonthlyPaid: e.target.checked,
                  }))
                }
                className="mt-0.5 rounded border-slate-300"
              />
              <span className="text-slate-700 leading-snug">
                Deduct rest days for Monthly-Paid employees (normally <strong>unchecked</strong> — Monthly-Paid basic salary already covers rest days).
              </span>
            </label>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={monthState.paidRestDayForDailyPaid}
                onChange={(e) =>
                  onUpdateState((p) => ({
                    ...p,
                    paidRestDayForDailyPaid: e.target.checked,
                  }))
                }
                className="mt-0.5 rounded border-slate-300"
              />
              <span className="text-slate-700 leading-snug">
                Grant Paid Rest Days for Daily-Paid employees (if specified by company policy).
              </span>
            </label>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Scheduled rest days are automatically excluded from absent counts so employees are never double-deducted.
            </p>
          </div>
        </div>
      </div>

      {/* Section 2: Working Days and Off-Duty Attendance Calendar */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-sky-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-sky-600" />
              2. Working Days & Off-Duty Calendar ({MONTH_NAMES[monthState.month - 1]}{' '}
              {monthState.year})
            </h2>
            <p className="text-xs text-slate-500">
              Select a status brush below, then click any date to toggle worked days, rest days, paid/unpaid leave, or absences.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAutoFillAttendance}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Auto-Fill From Schedule
            </button>
            <button
              type="button"
              onClick={onOpenHolidayPay}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl"
            >
              <Sparkles className="w-3.5 h-3.5" />
              DOLE Holiday Pay ({holidayEntries.length})
            </button>
          </div>
        </div>

        {/* Status Brush Selector + Summary Counters */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['worked', 'Worked Day', 'bg-emerald-600 text-white'],
                ['rest', 'Rest / Off Day', 'bg-slate-700 text-white'],
                ['paid_leave', 'Paid Leave', 'bg-sky-600 text-white'],
                ['unpaid_leave', 'Unpaid Leave', 'bg-amber-600 text-white'],
                ['absent', 'Absent', 'bg-rose-600 text-white'],
              ] as const
            ).map(([mode, label, activeCls]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPaintMode(mode)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                  paintMode === mode
                    ? `${activeCls} border-transparent shadow-xs`
                    : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            <span className="text-emerald-700 font-bold">
              Worked: {calc.actualDaysWorked}d
            </span>
            <span className="text-slate-600">Rest: {calc.restDaysCount}d</span>
            <span className="text-sky-700">Paid L: {calc.paidLeaveCount}d</span>
            <span className="text-amber-700">Unpaid L: {calc.unpaidLeaveCount}d</span>
            <span className="text-rose-600">Absent: {calc.absentCount}d</span>
            <span className="font-bold text-slate-900">
              Payable: {calc.payableDaysCount}d
            </span>
          </div>
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {WEEKDAY_LABELS.map((w) => (
            <div
              key={w}
              className="text-center text-[11px] font-bold text-slate-500 py-1"
            >
              {w}
            </div>
          ))}
          {Array.from({ length: firstDayOffset }).map((_, i) => (
            <div key={`empty-${i}`} className="h-16 sm:h-20 rounded-xl bg-slate-50/60" />
          ))}
          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const day = idx + 1;
            const status = getDayStatus(day);
            const hol = holidayByDay.get(day);
            const otHrs = monthState.overtimeHoursByDay?.[day] || 0;
            return (
              <button
                key={day}
                type="button"
                onClick={() => applyDayPaint(day)}
                className={`h-16 sm:h-20 p-1.5 rounded-xl border text-left flex flex-col justify-between transition-all hover:ring-2 hover:ring-sky-400 ${
                  dayStatusStyle[status]
                } ${selectedOtDay === day ? 'ring-2 ring-blue-600' : ''}`}
              >
                <div className="flex items-center justify-between gap-1 w-full">
                  <span className="font-mono font-bold text-xs">{day}</span>
                  <CheckSquare
                    className={`w-3.5 h-3.5 ${
                      status === 'worked' || status === 'paid_leave'
                        ? 'opacity-90'
                        : 'opacity-25'
                    }`}
                  />
                </div>
                <div className="space-y-0.5 w-full">
                  {hol && (
                    <span
                      className="block px-1 py-0.2 rounded bg-purple-600 text-white text-[9px] font-bold truncate"
                      title={hol.holidayName}
                    >
                      {hol.holidayName}
                    </span>
                  )}
                  <div className="flex items-center justify-between gap-1 text-[10px] font-semibold">
                    <span className="truncate">{dayStatusBadge[status]}</span>
                    {otHrs > 0 && (
                      <span className="font-mono text-orange-700">+{otHrs}h</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Per-day OT Editor */}
        <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
          <div>
            <span className="font-bold text-slate-900">
              Selected Day {MONTH_NAMES[monthState.month - 1]} {selectedOtDay}:
            </span>{' '}
            <span className="text-slate-600">
              Log day-specific overtime hours or adjust aggregate monthly hours below.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <label
              htmlFor="priv-day-ot"
              className="font-semibold text-slate-700 whitespace-nowrap"
            >
              Day {selectedOtDay} OT Hours:
            </label>
            <input
              id="priv-day-ot"
              type="number"
              min={0}
              max={16}
              step={0.5}
              value={monthState.overtimeHoursByDay?.[selectedOtDay] || 0}
              onChange={(e) => {
                const hrs = Math.max(0, Number(e.target.value) || 0);
                onUpdateState((p) => ({
                  ...p,
                  overtimeHoursByDay: {
                    ...(p.overtimeHoursByDay || {}),
                    [selectedOtDay]: hrs,
                  },
                }));
              }}
              className="w-20 px-2.5 py-1.5 font-mono font-bold bg-white border border-sky-200 rounded-lg text-slate-900"
            />
          </div>
        </div>
      </div>

      {/* Section 3: Earnings, Statutory Deductions & Live Salary Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Inputs for Additional Earnings, Deductions, and Actual Received */}
        <div className="lg:col-span-6 space-y-5">
          <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 border-b border-sky-100 pb-3">
              <Clock className="w-4 h-4 text-orange-600" />
              3. Overtime, Allowances & Deductions
            </h2>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700 block">
                  Regular Overtime (Hours)
                </label>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={monthState.regularOvertimeHours}
                  onChange={(e) =>
                    onUpdateState((p) => ({
                      ...p,
                      regularOvertimeHours: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full px-3 py-2 font-mono font-bold bg-white border border-sky-200 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700 block">
                  Rest Day Worked (Hours)
                </label>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={monthState.restDayHoursWorked}
                  onChange={(e) =>
                    onUpdateState((p) => ({
                      ...p,
                      restDayHoursWorked: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full px-3 py-2 font-mono font-bold bg-white border border-sky-200 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700 block">
                  Night Shift Differential (Hrs)
                </label>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={monthState.nsdHours}
                  onChange={(e) =>
                    onUpdateState((p) => ({
                      ...p,
                      nsdHours: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full px-3 py-2 font-mono font-bold bg-white border border-sky-200 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700 block">
                  Other Allowances (₱)
                </label>
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={monthState.otherAllowances}
                  onChange={(e) =>
                    onUpdateState((p) => ({
                      ...p,
                      otherAllowances: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full px-3 py-2 font-mono font-bold bg-white border border-sky-200 rounded-xl"
                />
              </div>
              <div className="col-span-2 space-y-1">
                <label className="font-semibold text-slate-700 block">
                  Incentives & Taxable Bonuses (₱)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={monthState.incentivesBonuses}
                  onChange={(e) =>
                    onUpdateState((p) => ({
                      ...p,
                      incentivesBonuses: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full px-3 py-2 font-mono font-bold bg-white border border-sky-200 rounded-xl"
                />
              </div>
            </div>

            {/* Statutory Auto vs Manual */}
            <div className="pt-3 border-t border-sky-100 space-y-3">
              <label className="flex items-center justify-between gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                <span>Auto-Compute SSS, PhilHealth, Pag-IBIG & Tax</span>
                <input
                  type="checkbox"
                  checked={monthState.autoComputeStatutory}
                  onChange={(e) =>
                    onUpdateState((p) => ({
                      ...p,
                      autoComputeStatutory: e.target.checked,
                    }))
                  }
                  className="rounded border-slate-300"
                />
              </label>

              {!monthState.autoComputeStatutory && (
                <div className="grid grid-cols-2 gap-3 text-xs p-3 rounded-xl bg-amber-50/70 border border-amber-200">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 block">
                      Manual SSS EE (₱)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={monthState.manualSssEmployee}
                      onChange={(e) =>
                        onUpdateState((p) => ({
                          ...p,
                          manualSssEmployee: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-white border border-amber-200 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 block">
                      Manual PhilHealth EE (₱)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={monthState.manualPhilhealthEmployee}
                      onChange={(e) =>
                        onUpdateState((p) => ({
                          ...p,
                          manualPhilhealthEmployee: Math.max(
                            0,
                            Number(e.target.value) || 0
                          ),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-white border border-amber-200 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 block">
                      Manual Pag-IBIG EE (₱)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={monthState.manualPagibigEmployee}
                      onChange={(e) =>
                        onUpdateState((p) => ({
                          ...p,
                          manualPagibigEmployee: Math.max(
                            0,
                            Number(e.target.value) || 0
                          ),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-white border border-amber-200 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700 block">
                      Manual Withholding Tax (₱)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={monthState.manualWithholdingTax}
                      onChange={(e) =>
                        onUpdateState((p) => ({
                          ...p,
                          manualWithholdingTax: Math.max(
                            0,
                            Number(e.target.value) || 0
                          ),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-white border border-amber-200 rounded-lg"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700 block">
                    Cash Advance (₱)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={monthState.cashAdvance}
                    onChange={(e) =>
                      onUpdateState((p) => ({
                        ...p,
                        cashAdvance: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full px-2.5 py-2 font-mono bg-white border border-sky-200 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700 block">
                    Company Loan (₱)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={monthState.companyLoan}
                    onChange={(e) =>
                      onUpdateState((p) => ({
                        ...p,
                        companyLoan: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full px-2.5 py-2 font-mono bg-white border border-sky-200 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700 block">
                    Other Deductions (₱)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={monthState.otherDeductions}
                    onChange={(e) =>
                      onUpdateState((p) => ({
                        ...p,
                        otherDeductions: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full px-2.5 py-2 font-mono bg-white border border-sky-200 rounded-xl"
                  />
                </div>
              </div>
            </div>

            {/* Actual Take-Home Recording */}
            <div className="pt-3 border-t border-sky-100 grid grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700 block">
                  Actual 1st Payday Received (₱)
                </label>
                <input
                  type="number"
                  min={0}
                  value={monthState.actualFirstPaydaySalary}
                  onChange={(e) =>
                    onUpdateState((p) => ({
                      ...p,
                      actualFirstPaydaySalary: Math.max(
                        0,
                        Number(e.target.value) || 0
                      ),
                    }))
                  }
                  className="w-full px-3 py-2 font-mono font-bold bg-emerald-50/50 border border-emerald-200 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700 block">
                  Actual 2nd Payday Received (₱)
                </label>
                <input
                  type="number"
                  min={0}
                  value={monthState.actualSecondPaydaySalary}
                  onChange={(e) =>
                    onUpdateState((p) => ({
                      ...p,
                      actualSecondPaydaySalary: Math.max(
                        0,
                        Number(e.target.value) || 0
                      ),
                    }))
                  }
                  className="w-full px-3 py-2 font-mono font-bold bg-emerald-50/50 border border-emerald-200 rounded-xl"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Private Sector Salary Calculator Breakdown */}
        <div className="lg:col-span-6 space-y-5">
          <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-sky-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Wallet className="w-4 h-4 text-sky-600" />
                4. Private Sector Salary Breakdown
              </h2>
              <span className="text-[11px] font-mono text-slate-500">
                Rates Effective {systemConfig.effectiveDate}
              </span>
            </div>

            {/* Income Section */}
            <div className="space-y-2 text-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700 block">
                Income & Premiums
              </span>
              {[
                ['Basic Salary Earned', calc.basicSalary],
                ['Overtime Pay', calc.overtimePay],
                ['Night Shift Differential (NSD)', calc.nightShiftDiffPay],
                ['Regular Holiday Pay', calc.regularHolidayPay],
                ['Special Non-Working Holiday Pay', calc.specialHolidayPay],
                ['Rest Day Pay', calc.restDayPay],
                ['Other Allowances', calc.otherAllowances],
                ['Incentives & Bonuses', calc.incentivesBonuses],
              ].map(([lbl, val]) => (
                <div key={String(lbl)} className="flex justify-between py-0.5">
                  <span className="text-slate-600">{lbl}</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatPeso(Number(val))}
                  </span>
                </div>
              ))}
              <div className="flex justify-between pt-2 border-t border-sky-100 font-bold text-slate-900">
                <span>Total Additional Earnings</span>
                <span className="font-mono text-sky-700 tabular-nums">
                  {formatPeso(calc.totalAdditionalEarnings)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-extrabold text-slate-900">
                <span>Gross Salary</span>
                <span className="font-mono tabular-nums">
                  {formatPeso(calc.grossSalary)}
                </span>
              </div>
            </div>

            {/* Deductions Section */}
            <div className="space-y-2 text-xs pt-3 border-t border-sky-100">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 block">
                Employee Deductions (Statutory + Company)
              </span>
              {[
                ['SSS Employee Contribution', calc.sssEmployee],
                ['PhilHealth Employee Contribution', calc.philhealthEmployee],
                ['Pag-IBIG Employee Contribution', calc.pagibigEmployee],
                ['Withholding Tax (BIR)', calc.withholdingTax],
                ['Cash Advance', calc.cashAdvance],
                ['Company Loan', calc.companyLoan],
                ['Other Deductions', calc.otherDeductions],
              ].map(([lbl, val]) => (
                <div key={String(lbl)} className="flex justify-between py-0.5">
                  <span className="text-slate-600">{lbl}</span>
                  <span className="font-mono font-semibold text-rose-700 tabular-nums">
                    -{formatPeso(Number(val))}
                  </span>
                </div>
              ))}
              <div className="flex justify-between pt-2 border-t border-rose-100 font-bold text-rose-800">
                <span>Total Employee Deductions</span>
                <span className="font-mono tabular-nums">
                  -{formatPeso(calc.totalEmployeeDeductions)}
                </span>
              </div>
            </div>

            {/* Net & Actual Summary */}
            <div className="navy-glass-panel rounded-xl p-4 text-white space-y-2 text-xs">
              <div className="flex justify-between items-center text-sm font-extrabold">
                <span className="text-sky-200">Estimated Net Salary</span>
                <span className="font-mono text-lg text-white tabular-nums">
                  {formatPeso(calc.estimatedNetSalary)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/15 text-[11px]">
                <div>
                  <span className="text-sky-300 block">1st Payday Est.</span>
                  <span className="font-mono font-bold">
                    {formatPeso(calc.firstPaydayNet)}
                  </span>
                </div>
                <div>
                  <span className="text-sky-300 block">2nd Payday Est.</span>
                  <span className="font-mono font-bold">
                    {formatPeso(calc.secondPaydayNet)}
                  </span>
                </div>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-white/15">
                <span className="text-emerald-300 font-semibold">
                  Actual Take-Home Pay Recorded
                </span>
                <span className="font-mono font-bold text-emerald-300">
                  {calc.actualTakeHomePay > 0
                    ? formatPeso(calc.actualTakeHomePay)
                    : 'Pending Entry'}
                </span>
              </div>
            </div>

            {/* Separate Employer Contributions */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1.5">
              <span className="font-bold text-slate-800 block">
                Employer Contributions (Separate — Not Subtracted From Employee Pay)
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px] text-slate-700">
                <div>SSS ER: {formatPeso(calc.sssEmployer)}</div>
                <div>SSS EC: {formatPeso(calc.sssEcEmployer)}</div>
                <div>PH ER: {formatPeso(calc.philhealthEmployer)}</div>
                <div>Pag-IBIG ER: {formatPeso(calc.pagibigEmployer)}</div>
              </div>
              <div className="text-right font-mono font-bold text-slate-900">
                Total Employer Share: {formatPeso(calc.totalEmployerContributions)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
