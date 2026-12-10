import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Cake,
  Calendar,
  CalendarOff,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  FolderOpen,
  LogIn,
  LogOut,
  Mail,
  Pencil,
  PiggyBank,
  Plus,
  Receipt,
  RefreshCw,
  Settings,
  ShieldCheck,
  Target,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import {
  DeductionSchedule,
  GeneratedBudgetRecord,
  GlobalBenefitsConfig,
  ImportantEvent,
  ImportantEventType,
  MemberAccount,
  MemberInvite,
  MemberRole,
  PayrollMonthState,
  PayrollScope,
  UserSavingsProfile,
} from '../types/payroll';
import {
  EMPLOYMENT_TYPE_LABELS,
  formatPeso,
  getDaysInMonth,
  MONTH_NAMES,
} from '../utils/payrollEngine';
import { isBootstrapAdminEmail } from '../firebase';
import { PWAInstallButton } from './PWAInstallButton';
import { useOnlineStatus } from '../hooks/usePWAInstall';

interface SettingsPanelProps {
  savings: UserSavingsProfile;
  benefitsConfig: GlobalBenefitsConfig;
  importantEvents: ImportantEvent[];
  activeMonthKey: string;
  generatedBudgets: GeneratedBudgetRecord[];
  savedMonths: PayrollMonthState[];
  expensesCount: number;
  historyCount: number;
  currentUserEmail: string;
  currentMember: MemberAccount | null;
  isAdminUser: boolean;
  cloudSyncing: boolean;
  lastCloudSyncIso: string | null;
  membersList: MemberAccount[];
  memberInvites: MemberInvite[];
  membersLoading: boolean;
  onSyncNow: () => Promise<void>;
  onSwitchAccount: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onRefreshMembers: () => Promise<void>;
  onApproveMember: (member: MemberAccount) => Promise<void>;
  onRejectMember: (member: MemberAccount) => Promise<void>;
  onUpdateMemberInfo: (
    memberId: string,
    fullName: string,
    birthday: string,
    role: MemberRole
  ) => Promise<void>;
  onDeleteMember: (memberId: string) => Promise<void>;
  onAddMemberInvite: (
    fullName: string,
    email: string,
    birthday: string,
    role: MemberRole
  ) => Promise<void>;
  onDeleteMemberInvite: (inviteId: string) => Promise<void>;
  onUpdateSavings: (updater: (prev: UserSavingsProfile) => UserSavingsProfile) => void;
  onUpdateBenefits: (
    updater: (prev: GlobalBenefitsConfig) => GlobalBenefitsConfig
  ) => void;
  onAddEvent: (event: ImportantEvent) => void;
  onDeleteEvent: (id: string) => void;
  onLoadGeneratedBudget: (monthKey: string, scope: PayrollScope) => void;
  onDeleteGeneratedBudget: (id: string) => void;
  onLoadSavedMonth: (monthKey: string) => void;
  onDeleteSavedMonth: (monthKey: string) => void;
  onDeleteAllData: () => void;
  onOpenMemberExpenses?: (memberUid: string) => void;
}

const SAVINGS_PRESETS = [500, 1000, 2000, 3000, 5000];
const EMERGENCY_PRESETS = [300, 500, 1000, 1500, 2000];
const TARGET_PRESETS = [5000, 10000, 20000, 50000];
const BENEFIT_FIELDS: {
  key: keyof GlobalBenefitsConfig;
  label: string;
}[] = [
  { key: 'sss', label: 'SSS Contribution' },
  { key: 'philhealth', label: 'PhilHealth' },
  { key: 'pagibig', label: 'Pag-IBIG' },
  { key: 'loans', label: 'Office / Salary Loans' },
  { key: 'other', label: 'Other Benefit Deduction' },
];
const SCHEDULE_OPTIONS: { value: DeductionSchedule; label: string }[] = [
  { value: 'both', label: 'Both Paydays (15th & 30th)' },
  { value: 'quincenas', label: 'Quincenas Only (15th)' },
  { value: 'katapusan', label: 'Katapusan Only (30th)' },
  { value: 'split', label: 'Split 50/50 (15th & 30th)' },
];

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  savings,
  benefitsConfig,
  importantEvents,
  activeMonthKey,
  generatedBudgets,
  savedMonths,
  expensesCount,
  historyCount,
  currentUserEmail,
  currentMember,
  isAdminUser,
  cloudSyncing,
  lastCloudSyncIso,
  membersList,
  memberInvites,
  membersLoading,
  onSyncNow,
  onSwitchAccount,
  onSignOut,
  onRefreshMembers,
  onApproveMember,
  onRejectMember,
  onUpdateMemberInfo,
  onDeleteMember,
  onAddMemberInvite,
  onDeleteMemberInvite,
  onUpdateSavings,
  onUpdateBenefits,
  onAddEvent,
  onDeleteEvent,
  onLoadGeneratedBudget,
  onDeleteGeneratedBudget,
  onLoadSavedMonth,
  onDeleteSavedMonth,
  onDeleteAllData,
  onOpenMemberExpenses,
}) => {
  const [scopeFilter, setScopeFilter] = useState<'all' | PayrollScope>('all');
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [eventTitle, setEventTitle] = useState('Job Fair');
  const [eventDate, setEventDate] = useState(`${activeMonthKey}-15`);
  const [eventType, setEventType] = useState<ImportantEventType>('OT');
  const [memberFilter, setMemberFilter] = useState<
    'all' | 'pending' | 'approved' | 'rejected' | 'invites'
  >('all');
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberBirthday, setNewMemberBirthday] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<MemberRole>('member');
  const [memberFormSaving, setMemberFormSaving] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberBirthday, setEditMemberBirthday] = useState('');
  const [editMemberRole, setEditMemberRole] = useState<MemberRole>('member');
  const isOnline = useOnlineStatus();

  const generatedTableRef = useRef<HTMLDivElement | null>(null);
  const monthsTableRef = useRef<HTMLDivElement | null>(null);

  const slideTable = (
    ref: React.RefObject<HTMLDivElement | null>,
    dir: 'left' | 'right'
  ) => {
    if (!ref.current) return;
    ref.current.scrollBy({
      left: dir === 'left' ? -240 : 240,
      behavior: 'smooth',
    });
  };

  const filteredGenerated = useMemo(() => {
    if (scopeFilter === 'all') return generatedBudgets;
    return generatedBudgets.filter((rec) => rec.scope === scopeFilter);
  }, [generatedBudgets, scopeFilter]);

  const benefitTotals = useMemo(() => {
    let qTotal = 0;
    let kTotal = 0;
    BENEFIT_FIELDS.forEach(({ key }) => {
      const rule = benefitsConfig[key];
      const amt = Math.max(0, Number(rule.amount) || 0);
      if (amt <= 0) return;
      if (rule.schedule === 'both') {
        qTotal += amt;
        kTotal += amt;
      } else if (rule.schedule === 'quincenas') {
        qTotal += amt;
      } else if (rule.schedule === 'katapusan') {
        kTotal += amt;
      } else if (rule.schedule === 'split') {
        qTotal += amt / 2;
        kTotal += amt / 2;
      }
    });
    return { qTotal, kTotal, monthlyTotal: qTotal + kTotal };
  }, [benefitsConfig]);

  const handleSubmitEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventDate) return;
    onAddEvent({
      id: `evt-${Date.now().toString(36)}`,
      date: eventDate,
      title:
        eventTitle.trim().slice(0, 80) ||
        (eventType === 'OT'
          ? 'OT Event'
          : eventType === 'OB'
          ? 'OB Event'
          : 'Holiday'),
      type: eventType,
    });
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Settings Intro */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-sky-700">
              <Settings className="w-4 h-4 shrink-0" />
              <span className="text-xs font-semibold uppercase tracking-wide">
                App Settings & Data Manager
              </span>
            </div>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                isOnline ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {isOnline ? (
                <>
                  <Wifi className="w-3.5 h-3.5 shrink-0" />
                  Online · Auto-Save Active
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 shrink-0" />
                  Offline · Auto-Saves When Online
                </>
              )}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            Generated Budgets, Saved Months & Offline App
          </h2>
          <p className="text-xs text-slate-600">
            Install SweldoFlow to work offline anytime. Changes save locally right away and sync automatically when internet returns.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0 w-full lg:w-auto">
          <PWAInstallButton />
          <div className="grid grid-cols-3 gap-2 text-center w-full sm:w-auto">
            <div className="px-2.5 sm:px-3 py-2 rounded-xl bg-sky-50 border border-sky-100 min-w-0">
              <span className="block text-[10px] text-slate-500 truncate">Generated</span>
              <span className="font-mono font-bold text-sm text-slate-900">
                {generatedBudgets.length}
              </span>
            </div>
            <div className="px-2.5 sm:px-3 py-2 rounded-xl bg-sky-50 border border-sky-100 min-w-0">
              <span className="block text-[10px] text-slate-500 truncate">Months</span>
              <span className="font-mono font-bold text-sm text-slate-900">
                {savedMonths.length}
              </span>
            </div>
            <div className="px-2.5 sm:px-3 py-2 rounded-xl bg-sky-50 border border-sky-100 min-w-0">
              <span className="block text-[10px] text-slate-500 truncate">Expenses</span>
              <span className="font-mono font-bold text-sm text-slate-900">
                {expensesCount}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Cloud Database Sync, Account Session & Admin Members Management */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-sky-100 pb-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sky-700">
              <Cloud className="w-4 h-4 shrink-0" />
              <span className="text-xs font-semibold uppercase tracking-wide">
                Cloud Sync & Admin Member Approvals
              </span>
              {isAdminUser ? (
                <span className="px-2 py-0.5 text-[10px] font-extrabold uppercase rounded bg-indigo-600 text-white">
                  Admin Account
                </span>
              ) : (
                <span className="px-2 py-0.5 text-[10px] font-extrabold uppercase rounded bg-emerald-600 text-white">
                  Approved Member
                </span>
              )}
            </div>
            <h3 className="text-base font-bold text-slate-900">
              {currentMember?.fullName || savings.fullName || currentUserEmail}
            </h3>
            <p className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1 font-mono">
                <Mail className="w-3.5 h-3.5 text-sky-600" />
                {currentUserEmail}
              </span>
              {currentMember?.birthday && (
                <span className="inline-flex items-center gap-1 font-mono">
                  <Cake className="w-3.5 h-3.5 text-sky-600" />
                  {currentMember.birthday}
                </span>
              )}
              <span className="text-[11px] text-emerald-700 font-semibold">
                {cloudSyncing
                  ? 'Syncing across devices...'
                  : lastCloudSyncIso
                  ? `Cloud synced ${new Date(lastCloudSyncIso).toLocaleTimeString('en-PH')}`
                  : 'Connected to Cloud Database'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={cloudSyncing || !isOnline}
              onClick={() => void onSyncNow()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 disabled:opacity-50 rounded-xl whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`}
              />
              {cloudSyncing ? 'Syncing...' : 'Sync Phone & Web'}
            </button>
            <button
              type="button"
              onClick={() => void onSwitchAccount()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              Switch Google Account
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {!isAdminUser ? (
          <div className="rounded-xl bg-sky-50/70 border border-sky-100 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-700">
            <div>
              <span className="font-bold text-slate-900 block">
                Member Directory & Approvals
              </span>
              <span>
                Member access, role assignments, and approvals are restricted to authorized administrators.
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Add / Pre-Approve Member Form (Name, Email, Birthday) */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newMemberName.trim() || !newMemberEmail.trim()) return;
                setMemberFormSaving(true);
                try {
                  await onAddMemberInvite(
                    newMemberName.trim(),
                    newMemberEmail.trim(),
                    newMemberBirthday,
                    newMemberRole
                  );
                  setNewMemberName('');
                  setNewMemberEmail('');
                  setNewMemberBirthday('');
                  setNewMemberRole('member');
                } finally {
                  setMemberFormSaving(false);
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 p-4 rounded-xl bg-indigo-50/60 border border-indigo-100 items-end"
            >
              <div className="lg:col-span-3 space-y-1">
                <label
                  htmlFor="admin-add-member-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Member Name
                </label>
                <input
                  id="admin-add-member-name"
                  type="text"
                  required
                  placeholder="e.g., Maria Santos"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-indigo-200 rounded-lg text-slate-900"
                />
              </div>

              <div className="lg:col-span-4 space-y-1">
                <label
                  htmlFor="admin-add-member-email"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Member Gmail / Email
                </label>
                <input
                  id="admin-add-member-email"
                  type="email"
                  required
                  placeholder="member@gmail.com"
                  value={newMemberEmail}
                  onChange={(e) => setNewMemberEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-indigo-200 rounded-lg text-slate-900"
                />
              </div>

              <div className="lg:col-span-2 space-y-1">
                <label
                  htmlFor="admin-add-member-bday"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Birthday
                </label>
                <input
                  id="admin-add-member-bday"
                  type="date"
                  required
                  value={newMemberBirthday}
                  onChange={(e) => setNewMemberBirthday(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-indigo-200 rounded-lg text-slate-900"
                />
              </div>

              <div className="lg:col-span-1 space-y-1">
                <label
                  htmlFor="admin-add-member-role"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Role
                </label>
                <select
                  id="admin-add-member-role"
                  value={newMemberRole}
                  onChange={(e) => setNewMemberRole(e.target.value as MemberRole)}
                  className="w-full px-2 py-2 text-xs bg-white border border-indigo-200 rounded-lg text-slate-900"
                >
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div className="lg:col-span-2">
                <button
                  type="submit"
                  disabled={memberFormSaving}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {memberFormSaving ? 'Saving...' : 'Add & Approve'}
                </button>
              </div>
            </form>

            {/* Filter Bar + Refresh */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', `All Members (${membersList.length})`],
                    [
                      'pending',
                      `Pending (${membersList.filter((m) => m.status === 'pending').length})`,
                    ],
                    [
                      'approved',
                      `Approved (${membersList.filter((m) => m.status === 'approved').length})`,
                    ],
                    [
                      'rejected',
                      `Declined (${membersList.filter((m) => m.status === 'rejected').length})`,
                    ],
                    ['invites', `Pre-Approved (${memberInvites.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMemberFilter(key)}
                    className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
                      memberFilter === key
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={membersLoading}
                onClick={() => void onRefreshMembers()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg self-start sm:self-auto"
              >
                <Users className="w-3.5 h-3.5 text-sky-600" />
                {membersLoading ? 'Loading...' : 'Refresh Members'}
              </button>
            </div>

            {/* Members / Invites Table */}
            {memberFilter === 'invites' ? (
              memberInvites.length === 0 ? (
                <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 p-5 text-center text-xs text-slate-500">
                  No pre-approved email invites yet. Add a member Name, Email, and Birthday above.
                </div>
              ) : (
                <div className="overflow-x-auto pb-1">
                  <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                        <th className="py-2.5 pr-3">Name</th>
                        <th className="py-2.5 px-2">Email</th>
                        <th className="py-2.5 px-2">Birthday</th>
                        <th className="py-2.5 px-2">Role & Status</th>
                        <th className="py-2.5 pl-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sky-50">
                      {memberInvites.map((inv) => (
                        <tr key={inv.id} className="hover:bg-sky-50/40">
                          <td className="py-2.5 pr-3 font-semibold text-slate-900">
                            {inv.fullName}
                          </td>
                          <td className="py-2.5 px-2 font-mono text-slate-700">
                            {inv.email}
                          </td>
                          <td className="py-2.5 px-2 font-mono text-slate-700">
                            {inv.birthday || '—'}
                          </td>
                          <td className="py-2.5 px-2">
                            <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-emerald-100 text-emerald-800">
                              {inv.role} · {inv.status}
                            </span>
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            <button
                              type="button"
                              onClick={() => void onDeleteMemberInvite(inv.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md"
                            >
                              <Trash2 className="w-3 h-3" />
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              (() => {
                const visibleMembers =
                  memberFilter === 'all'
                    ? membersList
                    : membersList.filter((m) => m.status === memberFilter);
                if (visibleMembers.length === 0) {
                  return (
                    <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 p-5 text-center text-xs text-slate-500">
                      No members in this filter yet.
                    </div>
                  );
                }
                return (
                  <div className="overflow-x-auto pb-1">
                    <table className="w-full min-w-[840px] text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                          <th className="py-3 pr-4">Member Name</th>
                          <th className="py-3 px-3">Email</th>
                          <th className="py-3 px-3">Birthday</th>
                          <th className="py-3 px-3">Role & Approval Status</th>
                          <th className="py-3 pl-3 text-right">Admin Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sky-50">
                        {visibleMembers.map((mem) => {
                          const isEditing = editingMemberId === mem.uid;
                          const isSelf = isBootstrapAdminEmail(mem.email);
                          return (
                            <tr key={mem.uid} className="hover:bg-sky-50/40">
                              <td className="py-3 pr-4 font-semibold text-slate-900">
                                {isEditing ? (
                                  <input
                                    type="text"
                                    value={editMemberName}
                                    onChange={(e) =>
                                      setEditMemberName(e.target.value)
                                    }
                                    className="px-2.5 py-1.5 text-xs border border-sky-300 rounded-lg bg-white w-40"
                                  />
                                ) : (
                                  mem.fullName
                                )}
                              </td>
                              <td className="py-3 px-3 font-mono text-slate-700">
                                {mem.email}
                              </td>
                              <td className="py-3 px-3 font-mono text-slate-700">
                                {isEditing ? (
                                  <input
                                    type="date"
                                    value={editMemberBirthday}
                                    onChange={(e) =>
                                      setEditMemberBirthday(e.target.value)
                                    }
                                    className="px-2.5 py-1.5 text-xs border border-sky-300 rounded-lg bg-white"
                                  />
                                ) : (
                                  mem.birthday || '—'
                                )}
                              </td>
                              <td className="py-3 px-3">
                                {isEditing ? (
                                  <select
                                    value={editMemberRole}
                                    onChange={(e) =>
                                      setEditMemberRole(
                                        e.target.value as MemberRole
                                      )
                                    }
                                    className="px-2.5 py-1.5 text-xs border border-sky-300 rounded-lg bg-white"
                                  >
                                    <option value="member">Member</option>
                                    <option value="admin">Admin</option>
                                  </select>
                                ) : (
                                  <div className="inline-flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span className="font-semibold uppercase text-slate-700">
                                      {mem.sector === 'private' ? 'Private' : 'Gov'} · {mem.role}
                                    </span>
                                    <span aria-hidden="true" className="text-slate-300">
                                      ·
                                    </span>
                                    <span
                                      className={`inline-flex items-center gap-1 font-bold uppercase ${
                                        mem.status === 'approved'
                                          ? 'text-emerald-700'
                                          : mem.status === 'pending'
                                          ? 'text-amber-700'
                                          : 'text-rose-700'
                                      }`}
                                    >
                                      {mem.status === 'approved' ? (
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                      ) : mem.status === 'pending' ? (
                                        <Clock className="w-3.5 h-3.5" />
                                      ) : (
                                        <XCircle className="w-3.5 h-3.5" />
                                      )}
                                      {mem.status}
                                    </span>
                                    {mem.accountActive === false && (
                                      <span className="text-rose-700 font-semibold">
                                        · Deactivated
                                      </span>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 pl-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-2">
                                  {isEditing ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          await onUpdateMemberInfo(
                                            mem.uid,
                                            editMemberName,
                                            editMemberBirthday,
                                            editMemberRole
                                          );
                                          setEditingMemberId(null);
                                        }}
                                        className="px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                                      >
                                        Save
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingMemberId(null)}
                                        className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                                      >
                                        Cancel
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      {mem.status !== 'approved' && (
                                        <button
                                          type="button"
                                          onClick={() => void onApproveMember(mem)}
                                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                                        >
                                          <UserCheck className="w-3.5 h-3.5" />
                                          Approve
                                        </button>
                                      )}
                                      {!isSelf && mem.status !== 'rejected' && (
                                        <button
                                          type="button"
                                          onClick={() => void onRejectMember(mem)}
                                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg"
                                        >
                                          <UserX className="w-3.5 h-3.5" />
                                          Decline
                                        </button>
                                      )}
                                      {isAdminUser && onOpenMemberExpenses && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onOpenMemberExpenses(mem.uid)
                                          }
                                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg"
                                          title={`View & edit ${mem.fullName}'s expenses`}
                                        >
                                          <Receipt className="w-3.5 h-3.5" />
                                          Expenses
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingMemberId(mem.uid);
                                          setEditMemberName(mem.fullName);
                                          setEditMemberBirthday(mem.birthday);
                                          setEditMemberRole(mem.role);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                        Edit
                                      </button>
                                      {!isSelf && mem.uid !== currentMember?.uid && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void onDeleteMember(mem.uid)
                                          }
                                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                          Remove
                                        </button>
                                      )}
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()
            )}
          </div>
        )}
      </div>

      {/* Account Holder Profile (Full Name for Digital Cards & Receipts) */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-sky-100 pb-3.5">
          <div>
            <div className="flex items-center gap-2 text-sky-700">
              <User className="w-4 h-4 shrink-0" />
              <span className="text-xs font-semibold uppercase tracking-wide">
                Account Holder Profile
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-0.5">
              Full Name (Cards, Receipts & Reports)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Displayed on your digital Landbank Payroll card, BPI Red Savings & Emergency card, Receipt pop-ups, and exported PDFs.
            </p>
          </div>
          {(savings.fullName || '').trim() && (
            <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 whitespace-nowrap self-start sm:self-auto">
              Active: {savings.fullName}
            </span>
          )}
        </div>

        <div className="max-w-lg space-y-1.5">
          <label
            htmlFor="settings-full-name"
            className="block text-xs font-semibold text-slate-700"
          >
            Employee / Cardholder Full Name
          </label>
          <input
            id="settings-full-name"
            type="text"
            placeholder="e.g., Juan Dela Cruz"
            value={savings.fullName ?? ''}
            onChange={(e) =>
              onUpdateSavings((prev) => ({
                ...prev,
                fullName: e.target.value,
              }))
            }
            className="w-full px-3.5 py-2.5 text-sm font-medium bg-white border border-sky-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      {/* Savings Fund & Emergency Fund Settings */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 pb-4">
          <div>
            <div className="flex items-center gap-2 text-emerald-700">
              <PiggyBank className="w-4 h-4" />
              <span className="text-xs font-semibold uppercase tracking-wide">
                Savings Fund & Emergency Fund Configuration
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-0.5">
              Edit Monthly Savings Fund, Emergency Fund & Vault Balances
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              These amounts are automatically deducted alongside Expenses and Deductions when you click GENERATE MY BUDGET, and automatically listed in the Savings page table.
            </p>
          </div>

          <div className="px-3.5 py-2 rounded-xl bg-sky-50 border border-sky-100 text-xs shrink-0">
            <span className="text-slate-500 block">Per Payday (15th / 30th)</span>
            <span className="font-mono font-bold text-slate-900">
              Savings {formatPeso(savings.monthlySavingsAllocation / 2)} + Emergency{' '}
              {formatPeso(savings.monthlyEmergencyAllocation / 2)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Monthly Savings Fund */}
          <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-100 space-y-2.5">
            <label
              htmlFor="settings-monthly-savings"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-800"
            >
              <PiggyBank className="w-3.5 h-3.5 text-emerald-600" />
              Monthly Savings Fund Deduction (₱)
            </label>
            <input
              id="settings-monthly-savings"
              type="number"
              min={0}
              step={100}
              value={savings.monthlySavingsAllocation}
              onChange={(e) =>
                onUpdateSavings((prev) => ({
                  ...prev,
                  monthlySavingsAllocation: Math.max(
                    0,
                    Number(e.target.value) || 0
                  ),
                }))
              }
              className="w-full px-3 py-2 text-sm font-mono font-semibold bg-white border border-emerald-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <div className="flex flex-wrap gap-1.5">
              {SAVINGS_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    onUpdateSavings((prev) => ({
                      ...prev,
                      monthlySavingsAllocation: preset,
                    }))
                  }
                  className={`px-2.5 py-1 text-xs font-mono rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    savings.monthlySavingsAllocation === preset
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-emerald-200 hover:bg-emerald-50'
                  }`}
                >
                  ₱{preset.toLocaleString()}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              Whole Month deducts {formatPeso(savings.monthlySavingsAllocation)}; Quincenas/Katapusan deducts{' '}
              {formatPeso(savings.monthlySavingsAllocation / 2)}.
            </p>
          </div>

          {/* Monthly Emergency Fund */}
          <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-100 space-y-2.5">
            <label
              htmlFor="settings-monthly-emergency"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-800"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
              Monthly Emergency Fund Deduction (₱)
            </label>
            <input
              id="settings-monthly-emergency"
              type="number"
              min={0}
              step={100}
              value={savings.monthlyEmergencyAllocation}
              onChange={(e) =>
                onUpdateSavings((prev) => ({
                  ...prev,
                  monthlyEmergencyAllocation: Math.max(
                    0,
                    Number(e.target.value) || 0
                  ),
                }))
              }
              className="w-full px-3 py-2 text-sm font-mono font-semibold bg-white border border-amber-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            <div className="flex flex-wrap gap-1.5">
              {EMERGENCY_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    onUpdateSavings((prev) => ({
                      ...prev,
                      monthlyEmergencyAllocation: preset,
                    }))
                  }
                  className={`px-2.5 py-1 text-xs font-mono rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    savings.monthlyEmergencyAllocation === preset
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-white text-slate-700 border-amber-200 hover:bg-amber-50'
                  }`}
                >
                  ₱{preset.toLocaleString()}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              Whole Month deducts {formatPeso(savings.monthlyEmergencyAllocation)}; Quincenas/Katapusan deducts{' '}
              {formatPeso(savings.monthlyEmergencyAllocation / 2)}.
            </p>
          </div>
        </div>

        {/* Vault Balances & Target Goal */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-sky-100">
          <div className="space-y-1.5">
            <label
              htmlFor="settings-savings-target"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
            >
              <Target className="w-3.5 h-3.5 text-sky-600" />
              Savings Target Goal (₱)
            </label>
            <input
              id="settings-savings-target"
              type="number"
              min={0}
              step={500}
              value={savings.savingsTarget}
              onChange={(e) =>
                onUpdateSavings((prev) => ({
                  ...prev,
                  savingsTarget: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="w-full px-3 py-2 text-sm font-mono font-semibold bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {TARGET_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    onUpdateSavings((prev) => ({
                      ...prev,
                      savingsTarget: preset,
                    }))
                  }
                  className={`px-2 py-0.5 text-[11px] font-mono rounded border transition-colors whitespace-nowrap shrink-0 ${
                    savings.savingsTarget === preset
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-sky-50 text-slate-700 border-sky-200 hover:bg-sky-100'
                  }`}
                >
                  ₱{preset.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-accumulated-savings"
              className="block text-xs font-semibold text-slate-700"
            >
              Accumulated Savings Fund Balance (₱)
            </label>
            <input
              id="settings-accumulated-savings"
              type="number"
              min={0}
              step={100}
              value={savings.accumulatedSavings}
              onChange={(e) =>
                onUpdateSavings((prev) => ({
                  ...prev,
                  accumulatedSavings: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="w-full px-3 py-2 text-sm font-mono font-semibold bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <p className="text-[11px] text-slate-500">
              Updates automatically when generating monthly budgets.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-emergency-balance"
              className="block text-xs font-semibold text-slate-700"
            >
              Emergency Fund Reserve Balance (₱)
            </label>
            <input
              id="settings-emergency-balance"
              type="number"
              min={0}
              step={100}
              value={savings.emergencyFund}
              onChange={(e) =>
                onUpdateSavings((prev) => ({
                  ...prev,
                  emergencyFund: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="w-full px-3 py-2 text-sm font-mono font-semibold bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <p className="text-[11px] text-slate-500">
              Edit manually anytime or let generated months accumulate it.
            </p>
          </div>
        </div>
      </div>

      {/* Benefit Deductions Settings (Moved from Attendance Calendar) */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 pb-4">
          <div>
            <div className="flex items-center gap-2 text-rose-700">
              <ShieldCheck className="w-4 h-4" />
              <span className="text-xs font-semibold uppercase tracking-wide">
                Benefit Deductions (SSS, PhilHealth, Pag-IBIG & Loans)
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-0.5">
              Edit Benefit Deductions & Payday Schedule
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Deductions subtract directly from Quincenas and/or Katapusan Gross Pay (e.g., ₱4,700 − ₱700 SSS = ₱4,000 Net Pay).
            </p>
          </div>

          <div className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs shrink-0">
            <span className="text-rose-700 block">
              Quincenas: <strong className="font-mono">-{formatPeso(benefitTotals.qTotal)}</strong> · Katapusan:{' '}
              <strong className="font-mono">-{formatPeso(benefitTotals.kTotal)}</strong>
            </span>
            <span className="text-[11px] text-slate-600 font-mono">
              Total Monthly Deductions: -{formatPeso(benefitTotals.monthlyTotal)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {BENEFIT_FIELDS.map(({ key, label }) => {
            const rule = benefitsConfig[key];
            return (
              <div
                key={key}
                className="p-3.5 rounded-xl bg-white border border-sky-200 space-y-2"
              >
                <label
                  htmlFor={`benefit-${key}`}
                  className="block text-xs font-semibold text-slate-800 truncate"
                >
                  {label}
                </label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400">
                    ₱
                  </span>
                  <input
                    id={`benefit-${key}`}
                    type="number"
                    min={0}
                    step={50}
                    value={rule.amount}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      onUpdateBenefits((prev) => ({
                        ...prev,
                        [key]: { ...prev[key], amount: val },
                      }));
                    }}
                    className="w-full pl-6 pr-2.5 py-1.5 text-sm font-mono font-semibold bg-sky-50/40 border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <select
                  aria-label={`${label} deduction schedule`}
                  value={rule.schedule}
                  onChange={(e) => {
                    const nextSched = e.target.value as DeductionSchedule;
                    onUpdateBenefits((prev) => ({
                      ...prev,
                      [key]: { ...prev[key], schedule: nextSched },
                    }));
                  }}
                  className="w-full px-2 py-1.5 text-[11px] font-medium bg-white border border-slate-200 rounded-lg text-slate-700"
                >
                  {SCHEDULE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      </div>

      {/* Important Events Settings (Job Fair / OT & OB Calendar Stamps) */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 pb-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-700">
              <CalendarPlus className="w-4 h-4 shrink-0" />
              <span className="text-xs font-semibold uppercase tracking-wide">
                Important Events (OT & OB Calendar Stamps)
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-0.5">
              Add Important Event (e.g. Job Fair / Local Holiday) under OT, OB or Holiday
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Dates with an event stamp <strong>OT</strong>, <strong>OB</strong>, or <strong>HOLIDAY</strong> directly on the Attendance Calendar instead of a plain day number. For Job Order, <strong>OT</strong> and <strong>OB</strong> automatically pay your daily rate.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmitEvent}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 p-3.5 sm:p-4 rounded-xl bg-sky-50/70 border border-sky-100 items-end"
        >
          <div className="lg:col-span-4 space-y-1.5">
            <label
              htmlFor="event-title-input"
              className="block text-xs font-semibold text-slate-700"
            >
              Important Event Name
            </label>
            <input
              id="event-title-input"
              type="text"
              required
              placeholder="e.g., Job Fair, Local Fiesta, Special Holiday"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <div className="flex flex-wrap gap-1.5">
              {['Job Fair', 'Local Holiday', 'Field Work'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setEventTitle(preset)}
                  className={`px-2 py-0.5 text-[11px] rounded border transition-colors ${
                    eventTitle === preset
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-sky-200 hover:bg-sky-100'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-3 space-y-1.5">
            <label
              htmlFor="event-date-input"
              className="block text-xs font-semibold text-slate-700"
            >
              Event Date
            </label>
            <input
              id="event-date-input"
              type="date"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="lg:col-span-3 space-y-1.5">
            <span className="block text-xs font-semibold text-slate-700">
              Event Type (Calendar Stamp & Pay)
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setEventType('OT')}
                className={`inline-flex items-center justify-center gap-1 px-2 py-2 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap ${
                  eventType === 'OT'
                    ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
                    : 'bg-white text-slate-700 border-sky-200 hover:bg-orange-50'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                OT
              </button>
              <button
                type="button"
                onClick={() => setEventType('OB')}
                className={`inline-flex items-center justify-center gap-1 px-2 py-2 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap ${
                  eventType === 'OB'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-white text-slate-700 border-sky-200 hover:bg-indigo-50'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5 shrink-0" />
                OB
              </button>
              <button
                type="button"
                onClick={() => setEventType('HOLIDAY')}
                className={`inline-flex items-center justify-center gap-1 px-2 py-2 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap ${
                  eventType === 'HOLIDAY'
                    ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                    : 'bg-white text-slate-700 border-sky-200 hover:bg-purple-50'
                }`}
              >
                <CalendarOff className="w-3.5 h-3.5 shrink-0" />
                HOL
              </button>
            </div>
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Event
            </button>
          </div>
        </form>

        {importantEvents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 p-5 text-center text-xs text-slate-500">
            No important events added yet. Add a Job Fair or special date above as <strong>OT</strong> or <strong>OB</strong> to stamp it on the calendar.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {importantEvents.map((ev) => (
              <div
                key={ev.id}
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                  ev.type === 'OT'
                    ? 'bg-orange-50/70 border-orange-200'
                    : ev.type === 'OB'
                    ? 'bg-indigo-50/70 border-indigo-200'
                    : 'bg-purple-50/70 border-purple-200'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 text-[11px] font-extrabold rounded text-white ${
                        ev.type === 'OT'
                          ? 'bg-orange-600'
                          : ev.type === 'OB'
                          ? 'bg-indigo-600'
                          : 'bg-purple-600'
                      }`}
                    >
                      {ev.type}
                    </span>
                    <span className="text-xs font-mono font-semibold text-slate-800">
                      {ev.date}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {ev.title}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {ev.type === 'OT'
                      ? 'Auto adds daily rate OT for Job Order'
                      : ev.type === 'OB'
                      ? 'Paid Official Business for Job Order'
                      : 'Stamped as Holiday on Attendance Calendar'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteEvent(ev.id)}
                  aria-label={`Delete event ${ev.title} on ${ev.date}`}
                  className="p-1.5 text-rose-600 hover:bg-rose-100 rounded-lg transition-colors shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Table 1: Generated Month Budgets (Quincenas, Katapusan & Whole Date) */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Generated Month Table (Quincenas, Katapusan & Whole Date)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Every time you click GENERATE MY BUDGET, it is listed here so you can inspect, open, or delete individual entries anytime.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto min-w-0">
            <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-sky-100/80 border border-sky-200 rounded-xl w-full sm:w-auto max-w-full">
              {(
                [
                  ['all', 'All'],
                  ['whole_month', 'Whole Date'],
                  ['quincenas', 'Quincenas'],
                  ['katapusan', 'Katapusan'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setScopeFilter(key)}
                  className={`px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors text-center whitespace-nowrap min-w-0 ${
                    scopeFilter === key
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {filteredGenerated.length > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => slideTable(generatedTableRef, 'left')}
                  aria-label="Slide generated budgets table left"
                  className="p-2 text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => slideTable(generatedTableRef, 'right')}
                  aria-label="Slide generated budgets table right"
                  className="p-2 text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {filteredGenerated.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 p-6 text-center space-y-1.5">
            <p className="text-sm font-medium text-slate-700">
              No generated month budgets recorded for this filter yet
            </p>
            <p className="text-xs text-slate-500">
              Select Quincenas, Katapusan, or Whole Month and click GENERATE MY BUDGET to save an entry here.
            </p>
          </div>
        ) : (
          <div
            ref={generatedTableRef}
            className="overflow-x-auto pb-2 -mx-2 px-2 scroll-smooth"
          >
            <table className="w-full min-w-[840px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                  <th className="py-3 pr-3">Month & Scope</th>
                  <th className="py-3 px-2 text-right">Quincenas (1–15)</th>
                  <th className="py-3 px-2 text-right">Katapusan (16–End)</th>
                  <th className="py-3 px-2 text-right">Net Pay</th>
                  <th className="py-3 px-2 text-right">Expenses</th>
                  <th className="py-3 px-2 text-right">Savings + Emergency</th>
                  <th className="py-3 px-2 text-right">Remaining Bal.</th>
                  <th className="py-3 pl-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50">
                {filteredGenerated.map((rec) => {
                  const activeNet =
                    rec.scope === 'quincenas'
                      ? rec.quincenasNet
                      : rec.scope === 'katapusan'
                      ? rec.katapusanNet
                      : rec.wholeNet;
                  const activeExp =
                    rec.scope === 'quincenas'
                      ? rec.quincenasExpenses
                      : rec.scope === 'katapusan'
                      ? rec.katapusanExpenses
                      : rec.wholeExpenses;
                  const recSavings = rec.savingsFund ?? rec.suggestedSavings ?? 0;
                  const recEmergency = rec.emergencyFund ?? 0;
                  const recRemaining =
                    rec.finalRemainingBalance ??
                    activeNet - activeExp - recSavings - recEmergency;

                  return (
                    <tr key={rec.id} className="hover:bg-sky-50/40">
                      <td className="py-3 pr-3">
                        <span className="font-semibold text-slate-900 block">
                          {rec.monthLabel} · {rec.scopeLabel}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {EMPLOYMENT_TYPE_LABELS[rec.employmentType]} · Rate{' '}
                          {formatPeso(rec.dailyRate)} ·{' '}
                          {new Date(rec.generatedAtIso).toLocaleDateString('en-PH')}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right font-mono">
                        <span className="block font-semibold text-slate-900">
                          {formatPeso(rec.quincenasNet)}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {rec.quincenasDays} days
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right font-mono">
                        <span className="block font-semibold text-slate-900">
                          {formatPeso(rec.katapusanNet)}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {rec.katapusanDays} days
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right font-mono">
                        <span className="block font-bold text-sky-700">
                          {formatPeso(activeNet)}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {rec.wholeDays} total days
                        </span>
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-orange-600">
                        {formatPeso(activeExp)}
                      </td>
                      <td className="py-3 px-2 text-right font-mono font-semibold text-emerald-700">
                        {formatPeso(recSavings + recEmergency)}
                        <span className="block text-[10px] font-normal text-slate-500">
                          S:{formatPeso(recSavings)} · E:{formatPeso(recEmergency)}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-2 text-right font-mono font-bold ${
                          recRemaining >= 0 ? 'text-slate-900' : 'text-rose-700'
                        }`}
                      >
                        {formatPeso(recRemaining)}
                      </td>
                      <td className="py-3 pl-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onLoadGeneratedBudget(rec.monthKey, rec.scope)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-md"
                          >
                            <FolderOpen className="w-3 h-3" />
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteGeneratedBudget(rec.id)}
                            aria-label={`Delete generated budget ${rec.monthLabel} ${rec.scopeLabel}`}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Table 2: Saved Calendar Months Breakdown */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Saved Calendar Attendance by Month
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Inspect checked working days across Quincenas (1–15), Katapusan (16–end), and Whole Date, or remove a saved month.
            </p>
          </div>

          {savedMonths.length > 0 && (
            <div className="flex items-center gap-1.5 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => slideTable(monthsTableRef, 'left')}
                aria-label="Slide saved months table left"
                className="p-2 text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => slideTable(monthsTableRef, 'right')}
                aria-label="Slide saved months table right"
                className="p-2 text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-lg transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {savedMonths.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 p-6 text-center text-xs text-slate-500">
            No saved calendar months stored on this device.
          </div>
        ) : (
          <div
            ref={monthsTableRef}
            className="overflow-x-auto pb-2 -mx-2 px-2 scroll-smooth"
          >
            <table className="w-full min-w-[700px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                  <th className="py-3 pr-3">Month / Year</th>
                  <th className="py-3 px-2">Type & Rate</th>
                  <th className="py-3 px-2 text-right">Quincenas (1–15)</th>
                  <th className="py-3 px-2 text-right">Katapusan (16–End)</th>
                  <th className="py-3 px-2 text-right">Whole Date</th>
                  <th className="py-3 pl-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50">
                {savedMonths.map((m) => {
                  const daysTotal = getDaysInMonth(m.year, m.month);
                  const qDays = m.checkedRegularDays.filter((d) => d <= 15).length;
                  const kDays = m.checkedRegularDays.filter((d) => d >= 16).length;
                  const monthTitle = `${MONTH_NAMES[m.month - 1]} ${m.year}`;

                  return (
                    <tr key={m.monthKey} className="hover:bg-sky-50/40">
                      <td className="py-3 pr-3 font-semibold text-slate-900">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-sky-600" />
                          {monthTitle}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-slate-700">
                        {EMPLOYMENT_TYPE_LABELS[m.employmentType]} ·{' '}
                        <span className="font-mono">{formatPeso(m.dailyRate)}</span>
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-slate-800">
                        {qDays} workdays (1–15)
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-slate-800">
                        {kDays} workdays (16–{daysTotal})
                      </td>
                      <td className="py-3 px-2 text-right font-mono font-semibold text-sky-700">
                        {qDays + kDays} days (1–{daysTotal})
                      </td>
                      <td className="py-3 pl-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onLoadSavedMonth(m.monthKey)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-md"
                          >
                            <FolderOpen className="w-3 h-3" />
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSavedMonth(m.monthKey)}
                            aria-label={`Delete saved month ${monthTitle}`}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete All Data Section */}
      <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-rose-700">
              <AlertTriangle className="w-4 h-4" />
              <h3 className="text-base font-bold text-rose-900">
                Delete All Data & Reset App
              </h3>
            </div>
            <p className="text-xs text-rose-800/90 max-w-2xl">
              Permanently erase all {savedMonths.length} saved month(s), {generatedBudgets.length} generated budget table row(s), {historyCount} archived report(s), custom expenses, and savings vault balances from this device.
            </p>
          </div>

          {!confirmDeleteAll ? (
            <button
              type="button"
              onClick={() => setConfirmDeleteAll(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              Delete All Data
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onDeleteAllData();
                  setConfirmDeleteAll(false);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-rose-700 hover:bg-rose-800 rounded-xl transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Yes, Delete All Data
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteAll(false)}
                className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
