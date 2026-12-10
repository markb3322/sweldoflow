import React, { useState } from 'react';
import {
  CalendarPlus,
  Info,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DoleHolidayClassification,
  PrivateHolidayDayEntry,
  PrivatePayrollMonthState,
  PrivateSalaryCalculation,
  SystemPrivatePayrollConfig,
} from '../types/payroll';
import {
  buildDefaultPrivateHolidayEntries,
  DOLE_CLASSIFICATION_LABELS,
} from '../utils/privatePayrollEngine';
import { formatPeso, MONTH_NAMES } from '../utils/payrollEngine';

interface PrivateHolidayPayManagerProps {
  monthState: PrivatePayrollMonthState;
  calc: PrivateSalaryCalculation;
  holidayEntries: PrivateHolidayDayEntry[];
  systemConfig: SystemPrivatePayrollConfig;
  onUpdateHolidayEntries: (entries: PrivateHolidayDayEntry[]) => void;
}

export const PrivateHolidayPayManager: React.FC<PrivateHolidayPayManagerProps> = ({
  monthState,
  calc,
  holidayEntries,
  systemConfig,
  onUpdateHolidayEntries,
}) => {
  const [newDate, setNewDate] = useState(`${monthState.monthKey}-01`);
  const [newName, setNewName] = useState('');
  const [newClass, setNewClass] =
    useState<DoleHolidayClassification>('regular_holiday');

  const monthLabel = `${MONTH_NAMES[monthState.month - 1]} ${monthState.year}`;
  const summary = calc.holidaySummary;
  const policy = systemConfig.holidayPolicy;

  const handleSyncDole = () => {
    const defaults = buildDefaultPrivateHolidayEntries(
      monthState.year,
      monthState.month,
      monthState.restDaysOfWeek,
      systemConfig.customHolidayOverrides
    );
    const existingByDate = new Map(holidayEntries.map((e) => [e.date, e]));
    const merged = defaults.map((def) => existingByDate.get(def.date) || def);
    onUpdateHolidayEntries(merged.sort((a, b) => a.day - b.day));
  };

  const handleAddHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(newDate)) return;
    const dayNum = Number(newDate.split('-')[2]) || 1;
    const dow = new Date(
      Number(newDate.split('-')[0]),
      Number(newDate.split('-')[1]) - 1,
      dayNum
    ).getDay();
    const isRest = monthState.restDaysOfWeek.includes(dow);

    const entry: PrivateHolidayDayEntry = {
      date: newDate,
      day: dayNum,
      holidayName: newName.trim().slice(0, 80),
      classification: newClass,
      attended: true,
      isRestDay: isRest,
      eligibleIfUnworked:
        newClass === 'regular_holiday' ||
        newClass === 'regular_on_rest_day' ||
        newClass === 'double_regular',
      hoursWorked: 8,
      overtimeHours: 0,
      nsdHours: 0,
      paydayAssignment: dayNum <= 15 ? 'first_payday' : 'second_payday',
    };
    const next = [...holidayEntries.filter((h) => h.date !== newDate), entry].sort(
      (a, b) => a.day - b.day
    );
    onUpdateHolidayEntries(next);
    setNewName('');
  };

  const updateRow = (
    date: string,
    patch: Partial<PrivateHolidayDayEntry>
  ) => {
    onUpdateHolidayEntries(
      holidayEntries.map((item) =>
        item.date === date ? { ...item, ...patch } : item
      )
    );
  };

  const removeRow = (date: string) => {
    onUpdateHolidayEntries(holidayEntries.filter((item) => item.date !== date));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-indigo-700">
            <Sparkles className="w-4 h-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">
              Philippine DOLE Holiday & Double Pay Computation
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">
            Holiday Pay Management ({monthLabel})
          </h1>
          <p className="text-xs text-slate-600">
            Daily Rate {formatPeso(calc.effectiveDailyRate)} · Hourly Rate{' '}
            {formatPeso(calc.effectiveHourlyRate)} ·{' '}
            {monthState.employmentType === 'monthly_paid'
              ? 'Monthly-Paid adds incremental DOLE holiday premium above base 100%.'
              : 'Daily/Hourly-Paid computes full statutory DOLE percentage.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleSyncDole}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white royal-header-bar rounded-xl self-start lg:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Sync DOLE Holidays for {monthLabel}
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="glass-panel rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[11px] font-medium text-slate-500 block">
            Regular Holiday Pay
          </span>
          <div className="text-base sm:text-lg font-mono font-extrabold text-slate-900 tabular-nums">
            {formatPeso(summary.totalRegularHolidayEarnings)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[11px] font-medium text-slate-500 block">
            Special Holiday Pay
          </span>
          <div className="text-base sm:text-lg font-mono font-extrabold text-slate-900 tabular-nums">
            {formatPeso(summary.totalSpecialHolidayEarnings)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[11px] font-medium text-slate-500 block">
            Rest Day Premium
          </span>
          <div className="text-base sm:text-lg font-mono font-extrabold text-indigo-700 tabular-nums">
            {formatPeso(summary.totalRestDayPremium)}
          </div>
        </div>
        <div className="glass-panel rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[11px] font-medium text-slate-500 block">
            Holiday Overtime
          </span>
          <div className="text-base sm:text-lg font-mono font-extrabold text-orange-600 tabular-nums">
            {formatPeso(summary.totalHolidayOvertime)}
          </div>
        </div>
        <div className="navy-glass-panel rounded-2xl p-4 shadow-sm space-y-1 text-white col-span-2 lg:col-span-1">
          <span className="text-[11px] font-medium text-sky-300 block">
            Total Holiday Pay
          </span>
          <div className="text-base sm:text-lg font-mono font-extrabold text-white tabular-nums">
            {formatPeso(summary.totalHolidayPay)}
          </div>
          <span className="text-[10px] text-sky-200 font-mono block">
            1st: {formatPeso(summary.firstPaydayHolidayPay)} · 2nd:{' '}
            {formatPeso(summary.secondPaydayHolidayPay)}
          </span>
        </div>
      </div>

      {/* Add Custom / Company Holiday Form */}
      <form
        onSubmit={handleAddHoliday}
        className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
      >
        <div className="lg:col-span-3 space-y-1">
          <label className="text-xs font-semibold text-slate-700 block">
            Holiday Date
          </label>
          <input
            type="date"
            required
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono bg-white border border-sky-200 rounded-xl"
          />
        </div>
        <div className="lg:col-span-4 space-y-1">
          <label className="text-xs font-semibold text-slate-700 block">
            Holiday / Proclamation Name
          </label>
          <input
            type="text"
            required
            placeholder="e.g., Special Local Holiday / Eid'l Fitr"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-white border border-sky-200 rounded-xl"
          />
        </div>
        <div className="lg:col-span-3 space-y-1">
          <label className="text-xs font-semibold text-slate-700 block">
            DOLE Classification
          </label>
          <select
            value={newClass}
            onChange={(e) =>
              setNewClass(e.target.value as DoleHolidayClassification)
            }
            className="w-full px-3 py-2 text-xs bg-white border border-sky-200 rounded-xl"
          >
            {Object.entries(DOLE_CLASSIFICATION_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <div className="lg:col-span-2">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Holiday
          </button>
        </div>
      </form>

      {/* Interactive Holiday Table */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <CalendarPlus className="w-4 h-4 text-sky-600" />
            Month Holidays & Attendance Premiums
          </h2>
          <span className="text-xs text-slate-500">
            {summary.entries.length} holiday entry(ies)
          </span>
        </div>

        {summary.entries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 p-6 text-center text-xs text-slate-500">
            No official DOLE holidays recorded for {monthLabel}. Click &quot;Sync DOLE Holidays&quot; or add a custom proclamation above.
          </div>
        ) : (
          <div className="overflow-x-auto -mx-2 px-2">
            <table className="w-full min-w-[920px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                  <th className="py-2.5 pr-3">Date</th>
                  <th className="py-2.5 px-2">Holiday Name & DOLE Classification</th>
                  <th className="py-2.5 px-2 text-center">Attended</th>
                  <th className="py-2.5 px-2 text-center">Rest Day</th>
                  <th className="py-2.5 px-2">Hours</th>
                  <th className="py-2.5 px-2">OT (&gt;8h)</th>
                  <th className="py-2.5 px-2">NSD Hrs</th>
                  <th className="py-2.5 px-2">Payday</th>
                  <th className="py-2.5 px-2 text-right">DOLE %</th>
                  <th className="py-2.5 px-2 text-right">Earned Pay</th>
                  <th className="py-2.5 pl-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50">
                {summary.entries.map((row) => {
                  const raw = holidayEntries.find((e) => e.date === row.date);
                  if (!raw) return null;
                  return (
                    <tr key={row.date} className="hover:bg-sky-50/40 align-top">
                      <td className="py-3 pr-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                        {row.date}
                      </td>
                      <td className="py-3 px-2 space-y-1.5 min-w-[230px]">
                        <span className="font-bold text-slate-900 block">
                          {row.holidayName}
                        </span>
                        <select
                          aria-label={`Classification for ${row.holidayName}`}
                          value={raw.classification}
                          onChange={(e) =>
                            updateRow(row.date, {
                              classification: e.target
                                .value as DoleHolidayClassification,
                            })
                          }
                          className="w-full px-2 py-1 text-[11px] bg-white border border-sky-200 rounded-lg"
                        >
                          {Object.entries(DOLE_CLASSIFICATION_LABELS).map(
                            ([k, v]) => (
                              <option key={k} value={k}>
                                {v}
                              </option>
                            )
                          )}
                        </select>
                        {!raw.attended && (
                          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={raw.eligibleIfUnworked}
                              onChange={(e) =>
                                updateRow(row.date, {
                                  eligibleIfUnworked: e.target.checked,
                                })
                              }
                            />
                            Eligible if unworked (present day before)
                          </label>
                        )}
                      </td>
                      <td className="py-3 px-2 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Attended ${row.holidayName}`}
                          checked={raw.attended}
                          onChange={(e) =>
                            updateRow(row.date, { attended: e.target.checked })
                          }
                          className="w-4 h-4 rounded border-slate-300"
                        />
                      </td>
                      <td className="py-3 px-2 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Rest day for ${row.holidayName}`}
                          checked={raw.isRestDay}
                          onChange={(e) =>
                            updateRow(row.date, { isRestDay: e.target.checked })
                          }
                          className="w-4 h-4 rounded border-slate-300"
                        />
                      </td>
                      <td className="py-3 px-2">
                        <input
                          type="number"
                          min={0}
                          max={8}
                          step={0.5}
                          disabled={!raw.attended}
                          value={raw.hoursWorked}
                          onChange={(e) =>
                            updateRow(row.date, {
                              hoursWorked: Math.max(
                                0,
                                Math.min(8, Number(e.target.value) || 0)
                              ),
                            })
                          }
                          className="w-16 px-2 py-1 font-mono bg-white border border-sky-200 rounded-lg disabled:opacity-40"
                        />
                      </td>
                      <td className="py-3 px-2">
                        <input
                          type="number"
                          min={0}
                          max={16}
                          step={0.5}
                          disabled={!raw.attended}
                          value={raw.overtimeHours}
                          onChange={(e) =>
                            updateRow(row.date, {
                              overtimeHours: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-16 px-2 py-1 font-mono bg-white border border-sky-200 rounded-lg disabled:opacity-40"
                        />
                      </td>
                      <td className="py-3 px-2">
                        <input
                          type="number"
                          min={0}
                          max={12}
                          step={0.5}
                          disabled={!raw.attended}
                          value={raw.nsdHours}
                          onChange={(e) =>
                            updateRow(row.date, {
                              nsdHours: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-16 px-2 py-1 font-mono bg-white border border-sky-200 rounded-lg disabled:opacity-40"
                        />
                      </td>
                      <td className="py-3 px-2">
                        <select
                          value={raw.paydayAssignment}
                          onChange={(e) =>
                            updateRow(row.date, {
                              paydayAssignment: e.target.value as
                                | 'first_payday'
                                | 'second_payday'
                                | 'split',
                            })
                          }
                          className="px-2 py-1 text-[11px] bg-white border border-sky-200 rounded-lg"
                        >
                          <option value="first_payday">1st Payday</option>
                          <option value="second_payday">2nd Payday</option>
                          <option value="split">Split 50/50</option>
                        </select>
                      </td>
                      <td className="py-3 px-2 text-right font-mono font-bold text-indigo-700">
                        {row.appliedBasePercent}%
                      </td>
                      <td className="py-3 px-2 text-right font-mono font-extrabold text-slate-900 tabular-nums">
                        {formatPeso(row.totalHolidayPay)}
                      </td>
                      <td className="py-3 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeRow(row.date)}
                          aria-label={`Remove ${row.holidayName}`}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

      {/* DOLE Statutory Rate Reference */}
      <div className="rounded-2xl bg-sky-50/70 border border-sky-200 p-4 sm:p-5 text-xs space-y-2">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <Info className="w-4 h-4 text-sky-700" />
          Active Admin DOLE Rate Multipliers (Effective {policy.effectiveDate})
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px] text-slate-700">
          <div>Regular Worked: {policy.regularWorkedPercent}%</div>
          <div>Regular Unworked: {policy.regularUnworkedPercent}%</div>
          <div>Regular on Rest Day: {policy.regularRestDayPercent}%</div>
          <div>Double Regular: {policy.doubleRegularWorkedPercent}%</div>
          <div>Special Non-Working: {policy.specialNonWorkingWorkedPercent}%</div>
          <div>Special on Rest Day: {policy.specialNonWorkingRestDayPercent}%</div>
          <div>Holiday OT: +{Math.round((policy.overtimeHolidayMultiplier - 1) * 100)}% of Hol Hr</div>
          <div>Night Shift Diff: +{policy.nightShiftDiffPercent}%</div>
        </div>
      </div>
    </div>
  );
};
