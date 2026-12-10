import React, { useState } from 'react';
import {
  Building2,
  HeartHandshake,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  PrivateBenefitsProfile,
  PrivateCompanyBenefitItem,
  PrivateSalaryCalculation,
} from '../types/payroll';
import { formatPeso } from '../utils/payrollEngine';

interface PrivateBenefitsTrackerProps {
  profile: PrivateBenefitsProfile;
  calc: PrivateSalaryCalculation;
  estimatedThirteenthMonth: number;
  onUpdateProfile: React.Dispatch<
    React.SetStateAction<PrivateBenefitsProfile>
  >;
}

export const PrivateBenefitsTracker: React.FC<PrivateBenefitsTrackerProps> = ({
  profile,
  calc,
  estimatedThirteenthMonth,
  onUpdateProfile,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] =
    useState<PrivateCompanyBenefitItem['category']>('allowance');
  const [estimatedValue, setEstimatedValue] = useState<number>(1500);
  const [frequency, setFrequency] =
    useState<PrivateCompanyBenefitItem['frequency']>('monthly');
  const [notes, setNotes] = useState('');

  const handleAddBenefit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const item: PrivateCompanyBenefitItem = {
      id: `cb-${Date.now().toString(36)}`,
      name: name.trim().slice(0, 80),
      category,
      estimatedValue: Math.max(0, Number(estimatedValue) || 0),
      frequency,
      notes: notes.trim().slice(0, 120),
    };
    onUpdateProfile((p) => ({
      ...p,
      companyItems: [...p.companyItems, item],
    }));
    setName('');
    setNotes('');
  };

  const vlRemaining = Math.max(
    0,
    profile.vacationLeaveTotal - profile.vacationLeaveUsed
  );
  const slRemaining = Math.max(0, profile.sickLeaveTotal - profile.sickLeaveUsed);
  const elRemaining = Math.max(
    0,
    profile.emergencyLeaveTotal - profile.emergencyLeaveUsed
  );

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-1">
        <div className="flex items-center gap-2 text-emerald-700">
          <HeartHandshake className="w-4 h-4" />
          <span className="text-xs font-semibold uppercase tracking-wide">
            Statutory Mandated vs Company-Provided Benefits
          </span>
        </div>
        <h1 className="text-lg sm:text-xl font-bold text-slate-900">
          Private Employee Benefits & Leave Credits Tracker
        </h1>
        <p className="text-xs text-slate-600">
          Tracks government-mandated benefits (SSS, PhilHealth, Pag-IBIG, 13th Month Pay) separately from company-provided leave credits, bonuses, and allowances.
        </p>
      </div>

      {/* Panel 1: Statutory Benefits (Mandated by Philippine Law) */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-sky-100 pb-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-600" />
            1. Statutory Benefits (Philippine Law Mandated)
          </h2>
          <span className="text-[11px] font-semibold text-sky-700">
            Monthly EE & ER Contributions
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2">
            <span className="font-bold text-slate-900 block">SSS Coverage</span>
            <div className="font-mono text-slate-700 space-y-0.5">
              <div>EE Share: {formatPeso(calc.sssEmployee)}</div>
              <div>ER Share: {formatPeso(calc.sssEmployer)}</div>
              <div>EC Share: {formatPeso(calc.sssEcEmployer)}</div>
            </div>
            <input
              type="text"
              placeholder="SSS Ref / Label (optional)"
              value={profile.sssNumberLabel}
              onChange={(e) =>
                onUpdateProfile((p) => ({
                  ...p,
                  sssNumberLabel: e.target.value,
                }))
              }
              className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-sky-200 rounded-lg"
            />
          </div>

          <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2">
            <span className="font-bold text-slate-900 block">PhilHealth</span>
            <div className="font-mono text-slate-700 space-y-0.5">
              <div>EE Share: {formatPeso(calc.philhealthEmployee)}</div>
              <div>ER Share: {formatPeso(calc.philhealthEmployer)}</div>
              <div>Total: {formatPeso(calc.philhealthEmployee + calc.philhealthEmployer)}</div>
            </div>
            <input
              type="text"
              placeholder="PhilHealth Label (optional)"
              value={profile.philhealthNumberLabel}
              onChange={(e) =>
                onUpdateProfile((p) => ({
                  ...p,
                  philhealthNumberLabel: e.target.value,
                }))
              }
              className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-sky-200 rounded-lg"
            />
          </div>

          <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2">
            <span className="font-bold text-slate-900 block">Pag-IBIG (HDMF)</span>
            <div className="font-mono text-slate-700 space-y-0.5">
              <div>EE Share: {formatPeso(calc.pagibigEmployee)}</div>
              <div>ER Share: {formatPeso(calc.pagibigEmployer)}</div>
              <div>Total: {formatPeso(calc.pagibigEmployee + calc.pagibigEmployer)}</div>
            </div>
            <input
              type="text"
              placeholder="Pag-IBIG MID Label (optional)"
              value={profile.pagibigNumberLabel}
              onChange={(e) =>
                onUpdateProfile((p) => ({
                  ...p,
                  pagibigNumberLabel: e.target.value,
                }))
              }
              className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-sky-200 rounded-lg"
            />
          </div>

          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
            <span className="font-bold text-slate-900 block">
              13th Month Pay (PD 851)
            </span>
            <div className="text-lg font-mono font-extrabold text-amber-800">
              {formatPeso(estimatedThirteenthMonth)}
            </div>
            <p className="text-[11px] text-slate-600 leading-snug">
              Statutory year-end benefit equal to 1/12 of total basic salary earned during the calendar year.
            </p>
          </div>
        </div>
      </div>

      {/* Panel 2: Company-Provided Leave Credits */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 border-b border-sky-100 pb-3">
          <Building2 className="w-4 h-4 text-emerald-600" />
          2. Company-Provided Paid Leave Credits & Usage
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {[
            {
              title: 'Paid Vacation Leave (VL)',
              totalKey: 'vacationLeaveTotal' as const,
              usedKey: 'vacationLeaveUsed' as const,
              total: profile.vacationLeaveTotal,
              used: profile.vacationLeaveUsed,
              remaining: vlRemaining,
              barColor: 'bg-sky-600',
            },
            {
              title: 'Sick Leave (SL)',
              totalKey: 'sickLeaveTotal' as const,
              usedKey: 'sickLeaveUsed' as const,
              total: profile.sickLeaveTotal,
              used: profile.sickLeaveUsed,
              remaining: slRemaining,
              barColor: 'bg-emerald-600',
            },
            {
              title: 'Emergency / Other Leave',
              totalKey: 'emergencyLeaveTotal' as const,
              usedKey: 'emergencyLeaveUsed' as const,
              total: profile.emergencyLeaveTotal,
              used: profile.emergencyLeaveUsed,
              remaining: elRemaining,
              barColor: 'bg-indigo-600',
            },
          ].map((lv) => {
            const pct =
              lv.total > 0 ? Math.min(100, (lv.remaining / lv.total) * 100) : 0;
            return (
              <div
                key={lv.title}
                className="p-4 rounded-xl bg-white border border-sky-200 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{lv.title}</span>
                  <span className="font-mono font-extrabold text-sky-700">
                    {lv.remaining}d left
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${lv.barColor}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-500 block">
                      Total Credits (Days)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={lv.total}
                      onChange={(e) =>
                        onUpdateProfile((p) => ({
                          ...p,
                          [lv.totalKey]: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono font-bold bg-sky-50/40 border border-sky-200 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-500 block">
                      Used (Days)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={lv.used}
                      onChange={(e) =>
                        onUpdateProfile((p) => ({
                          ...p,
                          [lv.usedKey]: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono font-bold bg-sky-50/40 border border-sky-200 rounded-lg"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Panel 3: Company Bonuses, Allowances & Other Company Benefits */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          3. Company Bonuses, Allowances & Perks
        </h2>

        <form
          onSubmit={handleAddBenefit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 p-3.5 rounded-xl bg-sky-50/70 border border-sky-100 items-end text-xs"
        >
          <div className="lg:col-span-3 space-y-1">
            <label className="font-semibold text-slate-700 block">
              Benefit Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Performance Bonus / Rice Subsidy"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-sky-200 rounded-lg"
            />
          </div>
          <div className="lg:col-span-2 space-y-1">
            <label className="font-semibold text-slate-700 block">
              Category
            </label>
            <select
              value={category}
              onChange={(e) =>
                setCategory(
                  e.target.value as PrivateCompanyBenefitItem['category']
                )
              }
              className="w-full px-2.5 py-2 bg-white border border-sky-200 rounded-lg"
            >
              <option value="bonus">Company Bonus</option>
              <option value="allowance">Allowance</option>
              <option value="leave">Leave Benefit</option>
              <option value="other_company">Other Company Benefit</option>
            </select>
          </div>
          <div className="lg:col-span-2 space-y-1">
            <label className="font-semibold text-slate-700 block">
              Est. Value (₱)
            </label>
            <input
              type="number"
              min={0}
              value={estimatedValue}
              onChange={(e) => setEstimatedValue(Number(e.target.value) || 0)}
              className="w-full px-2.5 py-2 font-mono bg-white border border-sky-200 rounded-lg"
            />
          </div>
          <div className="lg:col-span-2 space-y-1">
            <label className="font-semibold text-slate-700 block">
              Frequency
            </label>
            <select
              value={frequency}
              onChange={(e) =>
                setFrequency(
                  e.target.value as PrivateCompanyBenefitItem['frequency']
                )
              }
              className="w-full px-2.5 py-2 bg-white border border-sky-200 rounded-lg"
            >
              <option value="monthly">Monthly</option>
              <option value="annual">Annual</option>
              <option value="one_time">One-Time</option>
            </select>
          </div>
          <div className="lg:col-span-2 space-y-1">
            <label className="font-semibold text-slate-700 block">Notes</label>
            <input
              type="text"
              placeholder="Optional note"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-2.5 py-2 bg-white border border-sky-200 rounded-lg"
            />
          </div>
          <div className="lg:col-span-1">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {profile.companyItems.map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-xl bg-white border border-sky-200 flex items-start justify-between gap-2"
            >
              <div className="space-y-1 min-w-0">
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-emerald-100 text-emerald-800 inline-block">
                  {item.category.replace('_', ' ')} · {item.frequency}
                </span>
                <span className="font-bold text-slate-900 block truncate">
                  {item.name}
                </span>
                <span className="font-mono font-extrabold text-sky-700 block">
                  {formatPeso(item.estimatedValue)}
                </span>
                {item.notes && (
                  <p className="text-[11px] text-slate-500">{item.notes}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateProfile((p) => ({
                    ...p,
                    companyItems: p.companyItems.filter((c) => c.id !== item.id),
                  }))
                }
                aria-label={`Delete ${item.name}`}
                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
