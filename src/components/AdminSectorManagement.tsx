import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Building2,
  CheckCircle2,
  FileDown,
  Landmark,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  Wallet,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  DoleHolidayClassification,
  EmployeeSector,
  MemberAccount,
  MemberInvite,
  MemberRole,
  SystemPrivatePayrollConfig,
  UserPermissionRole,
} from '../types/payroll';
import {
  DEFAULT_SYSTEM_PRIVATE_CONFIG,
  DOLE_CLASSIFICATION_LABELS,
} from '../utils/privatePayrollEngine';
import { isBootstrapAdminEmail } from '../firebase';

interface AdminSectorManagementProps {
  currentUserUid: string;
  currentUserEmail: string;
  isSystemAdmin: boolean;
  isPayrollAdmin: boolean;
  membersList: MemberAccount[];
  memberInvites: MemberInvite[];
  membersLoading: boolean;
  systemConfig: SystemPrivatePayrollConfig;
  onRefreshMembers: () => Promise<void>;
  onApproveMember: (member: MemberAccount) => Promise<void>;
  onRejectMember: (member: MemberAccount) => Promise<void>;
  onUpdateMemberFull: (
    memberId: string,
    updates: {
      fullName: string;
      birthday: string;
      role: MemberRole;
      adminRole: UserPermissionRole;
      sector: EmployeeSector;
      classification: string;
      accountActive: boolean;
    }
  ) => Promise<void>;
  onToggleAccountActive: (member: MemberAccount) => Promise<void>;
  onDeleteMember: (memberId: string) => Promise<void>;
  onAddUserInvite: (input: {
    fullName: string;
    email: string;
    birthday: string;
    role: MemberRole;
    adminRole: UserPermissionRole;
    sector: EmployeeSector;
    classification: string;
    accountActive: boolean;
  }) => Promise<void>;
  onDeleteMemberInvite: (inviteId: string) => Promise<void>;
  onSaveSystemConfig: (cfg: SystemPrivatePayrollConfig) => Promise<void>;
  onOpenMemberExpenses?: (memberUid: string) => void;
}

type AdminSectionTab = 'directory' | 'rates_config' | 'reports';
type DirectoryFilter =
  | 'all'
  | 'government'
  | 'private'
  | 'personal'
  | 'admins'
  | 'pending'
  | 'deactivated'
  | 'invites';

const ROLE_LABELS: Record<UserPermissionRole, string> = {
  system_admin: 'System Administrator',
  payroll_admin: 'Payroll Administrator',
  government_employee: 'Government Employee',
  private_employee: 'Private Sector Employee',
  personal_user: 'Personal / Non-Employee',
};

const GOV_CLASSIFICATIONS = [
  'Job Order (JO)',
  'Contract of Service (COS)',
  'Regular / Plantilla',
];

const PRIVATE_CLASSIFICATIONS = [
  'Monthly Paid Employee',
  'Daily Paid Employee',
  'Hourly Paid Employee',
];

const PERSONAL_CLASSIFICATIONS = [
  'Personal Finance / Non-Employee',
  'Freelancer / Side Hustle',
  'Student / Allowance',
  'Homemaker / Household Budget',
];

function defaultClassForSector(sec: EmployeeSector): string {
  if (sec === 'private') return PRIVATE_CLASSIFICATIONS[0];
  if (sec === 'personal') return PERSONAL_CLASSIFICATIONS[0];
  return GOV_CLASSIFICATIONS[0];
}

function defaultRoleForSector(sec: EmployeeSector): UserPermissionRole {
  if (sec === 'private') return 'private_employee';
  if (sec === 'personal') return 'personal_user';
  return 'government_employee';
}

export const AdminSectorManagement: React.FC<AdminSectorManagementProps> = ({
  currentUserUid,
  isSystemAdmin,
  isPayrollAdmin,
  membersList,
  memberInvites,
  membersLoading,
  systemConfig,
  onRefreshMembers,
  onApproveMember,
  onRejectMember,
  onUpdateMemberFull,
  onToggleAccountActive,
  onDeleteMember,
  onAddUserInvite,
  onDeleteMemberInvite,
  onSaveSystemConfig,
  onOpenMemberExpenses,
}) => {
  const [section, setSection] = useState<AdminSectionTab>('directory');
  const [filter, setFilter] = useState<DirectoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Add User Form
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newBirthday, setNewBirthday] = useState('');
  const [newSector, setNewSector] = useState<EmployeeSector>('private');
  const [newAdminRole, setNewAdminRole] =
    useState<UserPermissionRole>('private_employee');
  const [newClassification, setNewClassification] = useState(
    PRIVATE_CLASSIFICATIONS[0]
  );
  const [savingUser, setSavingUser] = useState(false);

  // Inline Edit Member
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editBirthday, setEditBirthday] = useState('');
  const [editSector, setEditSector] = useState<EmployeeSector>('private');
  const [editAdminRole, setEditAdminRole] =
    useState<UserPermissionRole>('private_employee');
  const [editClassification, setEditClassification] = useState('');
  const [editActive, setEditActive] = useState(true);

  // Editable Copy of System Config
  const [draftConfig, setDraftConfig] =
    useState<SystemPrivatePayrollConfig>(systemConfig);
  const [savingConfig, setSavingConfig] = useState(false);

  useEffect(() => {
    setDraftConfig(systemConfig);
  }, [systemConfig]);

  // Custom Holiday Override Form
  const [ovrDate, setOvrDate] = useState('');
  const [ovrName, setOvrName] = useState('');
  const [ovrClass, setOvrClass] =
    useState<DoleHolidayClassification>('special_non_working');

  const stats = useMemo(() => {
    const gov = membersList.filter((m) => (m.sector || 'government') === 'government');
    const priv = membersList.filter((m) => m.sector === 'private');
    const personal = membersList.filter((m) => m.sector === 'personal');
    const pending = membersList.filter((m) => m.status === 'pending');
    const deactivated = membersList.filter((m) => m.accountActive === false);
    const admins = membersList.filter(
      (m) =>
        m.role === 'admin' ||
        m.adminRole === 'system_admin' ||
        m.adminRole === 'payroll_admin'
    );
    return { gov, priv, personal, pending, deactivated, admins };
  }, [membersList]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return membersList.filter((m) => {
      const mSector = m.sector || 'government';
      if (filter === 'government' && mSector !== 'government') return false;
      if (filter === 'private' && mSector !== 'private') return false;
      if (filter === 'personal' && mSector !== 'personal') return false;
      if (filter === 'pending' && m.status !== 'pending') return false;
      if (filter === 'deactivated' && m.accountActive !== false) return false;
      if (
        filter === 'admins' &&
        m.role !== 'admin' &&
        m.adminRole !== 'system_admin' &&
        m.adminRole !== 'payroll_admin'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.classification || '').toLowerCase().includes(q)
      );
    });
  }, [membersList, filter, searchQuery]);

  const handleAddUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim()) return;
    setSavingUser(true);
    try {
      const derivedRole: MemberRole =
        newAdminRole === 'system_admin' ? 'admin' : 'member';
      await onAddUserInvite({
        fullName: newName.trim(),
        email: newEmail.trim().toLowerCase(),
        birthday: newBirthday,
        role: derivedRole,
        adminRole: newAdminRole,
        sector: newSector,
        classification: newClassification,
        accountActive: true,
      });
      setNewName('');
      setNewEmail('');
      setNewBirthday('');
    } finally {
      setSavingUser(false);
    }
  };

  const handleSaveSystemConfigClick = async () => {
    setSavingConfig(true);
    try {
      await onSaveSystemConfig(draftConfig);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleExportSectorRosterPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'letter' });
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 279.4, 26, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('SweldoFlow — Employee Sector & Payroll Classification Report', 14, 12);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(186, 230, 253);
    doc.text(
      `Total Users: ${membersList.length}  |  Government: ${stats.gov.length}  |  Private: ${stats.priv.length}  |  Personal: ${stats.personal.length}  |  Statutory Effective Date: ${systemConfig.effectiveDate}`,
      14,
      20
    );

    autoTable(doc, {
      startY: 32,
      head: [
        [
          'Employee Name',
          'Email',
          'Sector',
          'Payroll Category',
          'Classification',
          'Permission Role',
          'Account Status',
        ],
      ],
      body: membersList.map((m) => {
        const sec = m.sector || 'government';
        const permRole =
          m.adminRole ||
          (m.role === 'admin'
            ? 'system_admin'
            : defaultRoleForSector(sec));
        return [
          m.fullName,
          m.email,
          sec === 'private'
            ? 'Private Company'
            : sec === 'personal'
            ? 'Personal Mode'
            : 'Government',
          sec === 'private'
            ? 'DOLE / SSS / PH / Pag-IBIG / BIR'
            : sec === 'personal'
            ? 'Independent Personal Money Manager'
            : 'Public Sector / JO-COS-Reg',
          m.classification || 'Standard',
          ROLE_LABELS[permRole],
          `${m.status.toUpperCase()} (${m.accountActive === false ? 'Deactivated' : 'Active'})`,
        ];
      }),
      theme: 'grid',
      headStyles: { fillColor: [2, 132, 199], textColor: 255, fontSize: 8.5 },
      styles: { fontSize: 8, cellPadding: 2 },
    });

    doc.save('SweldoFlow-Employee-Sector-Report.pdf');
  };

  if (!isPayrollAdmin) {
    return (
      <div className="glass-panel rounded-2xl p-8 text-center text-xs text-slate-600">
        Restricted to authorized System Administrators and Payroll Administrators.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Portal Sub-Tabs */}
      <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-indigo-700">
              <ShieldCheck className="w-4 h-4" />
              <span className="text-xs font-semibold uppercase tracking-wide">
                Admin Portal · Role-Based Access Control
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              EMPLOYEE SECTOR MANAGEMENT
            </h1>
            <p className="text-xs text-slate-600">
              Manage Government & Private Company employee sectors, 4 permission tiers, account activation, statutory rate tables, and payroll reports.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['directory', 'Users, Roles & Sectors', Users],
                ['rates_config', 'Statutory & DOLE Config', Settings2],
                ['reports', 'Sector Payroll Reports', FileDown],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSection(key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors ${
                  section === key
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-sky-50 border border-sky-100">
            <span className="text-[11px] text-slate-500 block">Total Users</span>
            <span className="font-mono font-extrabold text-base text-slate-900">
              {membersList.length}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-blue-50 border border-blue-100">
            <span className="text-[11px] text-slate-500 block">
              Government Sector
            </span>
            <span className="font-mono font-extrabold text-base text-blue-800">
              {stats.gov.length}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-100">
            <span className="text-[11px] text-slate-500 block">
              Private Sector
            </span>
            <span className="font-mono font-extrabold text-base text-indigo-800">
              {stats.priv.length}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-teal-50 border border-teal-100">
            <span className="text-[11px] text-slate-500 block">
              Personal Mode
            </span>
            <span className="font-mono font-extrabold text-base text-teal-800">
              {stats.personal.length}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
            <span className="text-[11px] text-slate-500 block">
              System &amp; Payroll Admins
            </span>
            <span className="font-mono font-extrabold text-base text-emerald-800">
              {stats.admins.length}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-100">
            <span className="text-[11px] text-slate-500 block">
              Pending Approval
            </span>
            <span className="font-mono font-extrabold text-base text-amber-800">
              {stats.pending.length}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-100">
            <span className="text-[11px] text-slate-500 block">
              Deactivated
            </span>
            <span className="font-mono font-extrabold text-base text-rose-700">
              {stats.deactivated.length}
            </span>
          </div>
        </div>
      </div>

      {/* SECTION 1: USER ROLE & SECTOR DIRECTORY */}
      {section === 'directory' && (
        <div className="space-y-5">
          {/* Add New User Form (System Admin) */}
          {isSystemAdmin && (
            <form
              onSubmit={handleAddUserSubmit}
              className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm space-y-3 text-xs"
            >
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-indigo-600" />
                Add New User & Pre-Assign Employee Sector
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                <div className="lg:col-span-2 space-y-1">
                  <label className="font-semibold text-slate-700 block">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Employee Full Name"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-sky-200 rounded-lg"
                  />
                </div>
                <div className="lg:col-span-3 space-y-1">
                  <label className="font-semibold text-slate-700 block">
                    Google Email
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="employee@gmail.com"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-sky-200 rounded-lg"
                  />
                </div>
                <div className="lg:col-span-2 space-y-1">
                  <label className="font-semibold text-slate-700 block">
                    Birthday
                  </label>
                  <input
                    type="date"
                    required
                    value={newBirthday}
                    onChange={(e) => setNewBirthday(e.target.value)}
                    className="w-full px-2.5 py-2 font-mono bg-white border border-sky-200 rounded-lg"
                  />
                </div>
                <div className="lg:col-span-2 space-y-1">
                  <label className="font-semibold text-slate-700 block">
                    Employee Sector
                  </label>
                  <select
                    value={newSector}
                    onChange={(e) => {
                      const s = e.target.value as EmployeeSector;
                      setNewSector(s);
                      setNewClassification(defaultClassForSector(s));
                      if (
                        newAdminRole === 'government_employee' ||
                        newAdminRole === 'private_employee' ||
                        newAdminRole === 'personal_user'
                      ) {
                        setNewAdminRole(defaultRoleForSector(s));
                      }
                    }}
                    className="w-full px-2.5 py-2 bg-white border border-sky-200 rounded-lg"
                  >
                    <option value="government">Government Employee</option>
                    <option value="private">Private Company Employee</option>
                    <option value="personal">Personal (Non-Employee)</option>
                  </select>
                </div>
                <div className="lg:col-span-2 space-y-1">
                  <label className="font-semibold text-slate-700 block">
                    Permission Role
                  </label>
                  <select
                    value={newAdminRole}
                    onChange={(e) =>
                      setNewAdminRole(e.target.value as UserPermissionRole)
                    }
                    className="w-full px-2.5 py-2 bg-white border border-sky-200 rounded-lg"
                  >
                    <option value="private_employee">
                      Private Sector Employee
                    </option>
                    <option value="government_employee">
                      Government Employee
                    </option>
                    <option value="personal_user">
                      Personal / Non-Employee
                    </option>
                    <option value="payroll_admin">Payroll Administrator</option>
                    <option value="system_admin">System Administrator</option>
                  </select>
                </div>
                <div className="lg:col-span-1">
                  <button
                    type="submit"
                    disabled={savingUser}
                    className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Search, Sector Filters & Refresh */}
          <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by employee name, email, or classification..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-sky-200 rounded-xl"
                />
              </div>

              <button
                type="button"
                disabled={membersLoading}
                onClick={() => void onRefreshMembers()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-xl self-start lg:self-auto"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${membersLoading ? 'animate-spin' : ''}`}
                />
                Refresh Directory
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', `All Users (${membersList.length})`],
                  ['government', `Government (${stats.gov.length})`],
                  ['private', `Private Company (${stats.priv.length})`],
                  ['personal', `Personal Mode (${stats.personal.length})`],
                  ['admins', `Admins (${stats.admins.length})`],
                  ['pending', `Pending (${stats.pending.length})`],
                  ['deactivated', `Deactivated (${stats.deactivated.length})`],
                  ['invites', `Pre-Approved (${memberInvites.length})`],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={`px-3 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
                    filter === k
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {filter === 'invites' ? (
              <div className="overflow-x-auto -mx-2 px-2">
                <table className="w-full min-w-[720px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                      <th className="py-2.5 pr-3">Name</th>
                      <th className="py-2.5 px-2">Email</th>
                      <th className="py-2.5 px-2">Sector & Classification</th>
                      <th className="py-2.5 px-2">Permission Role</th>
                      <th className="py-2.5 pl-2 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-50">
                    {memberInvites.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-2.5 pr-3 font-semibold text-slate-900">
                          {inv.fullName}
                        </td>
                        <td className="py-2.5 px-2 font-mono text-slate-700">
                          {inv.email}
                        </td>
                        <td className="py-2.5 px-2 text-slate-700">
                          {inv.sector === 'private'
                            ? 'Private Company Employee'
                            : inv.sector === 'personal'
                            ? 'Personal (Non-Employee)'
                            : 'Government Employee'}{' '}
                          · {inv.classification || 'Standard'}
                        </td>
                        <td className="py-2.5 px-2 font-semibold text-indigo-700">
                          {ROLE_LABELS[
                            inv.adminRole ||
                              (inv.role === 'admin'
                                ? 'system_admin'
                                : defaultRoleForSector(inv.sector || 'government'))
                          ]}
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          {isSystemAdmin && (
                            <button
                              type="button"
                              onClick={() => void onDeleteMemberInvite(inv.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md"
                            >
                              <Trash2 className="w-3 h-3" />
                              Remove
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto -mx-2 px-2">
                <table className="w-full min-w-[980px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                      <th className="py-2.5 pr-3">Employee & Email</th>
                      <th className="py-2.5 px-2">Sector & Payroll Category</th>
                      <th className="py-2.5 px-2">Classification</th>
                      <th className="py-2.5 px-2">Role & Status</th>
                      <th className="py-2.5 pl-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-50">
                    {filteredMembers.map((mem) => {
                      const isEditing = editingUid === mem.uid;
                      const mSector = mem.sector || 'government';
                      const mPermRole: UserPermissionRole =
                        mem.adminRole ||
                        (mem.role === 'admin'
                          ? 'system_admin'
                          : defaultRoleForSector(mSector));
                      const isBoot = isBootstrapAdminEmail(mem.email);
                      const isActive = mem.accountActive !== false;

                      return (
                        <tr
                          key={mem.uid}
                          className={`hover:bg-sky-50/40 align-top ${
                            !isActive ? 'bg-rose-50/40' : ''
                          }`}
                        >
                          <td className="py-3 pr-3 space-y-1">
                            {isEditing ? (
                              <div className="space-y-1">
                                <input
                                  type="text"
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  className="px-2.5 py-1 border border-sky-300 rounded-lg bg-white w-48"
                                />
                                <input
                                  type="date"
                                  value={editBirthday}
                                  onChange={(e) =>
                                    setEditBirthday(e.target.value)
                                  }
                                  className="block px-2.5 py-1 font-mono border border-sky-300 rounded-lg bg-white"
                                />
                              </div>
                            ) : (
                              <>
                                <span className="font-bold text-slate-900 block">
                                  {mem.fullName}
                                </span>
                                <span className="font-mono text-[11px] text-slate-500 block">
                                  {mem.email} · {mem.birthday || 'No bday'}
                                </span>
                              </>
                            )}
                          </td>

                          <td className="py-3 px-2 space-y-1">
                            {isEditing ? (
                              <select
                                value={editSector}
                                onChange={(e) => {
                                  const s = e.target.value as EmployeeSector;
                                  setEditSector(s);
                                  setEditClassification(defaultClassForSector(s));
                                  if (
                                    editAdminRole === 'government_employee' ||
                                    editAdminRole === 'private_employee' ||
                                    editAdminRole === 'personal_user'
                                  ) {
                                    setEditAdminRole(defaultRoleForSector(s));
                                  }
                                }}
                                className="px-2.5 py-1 border border-sky-300 rounded-lg bg-white"
                              >
                                <option value="government">
                                  Government Employee
                                </option>
                                <option value="private">
                                  Private Company Employee
                                </option>
                                <option value="personal">
                                  Personal (Non-Employee)
                                </option>
                              </select>
                            ) : (
                              <>
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase rounded ${
                                    mSector === 'private'
                                      ? 'bg-indigo-100 text-indigo-800'
                                      : mSector === 'personal'
                                      ? 'bg-teal-100 text-teal-800'
                                      : 'bg-sky-100 text-sky-800'
                                  }`}
                                >
                                  {mSector === 'private' ? (
                                    <Building2 className="w-3 h-3" />
                                  ) : mSector === 'personal' ? (
                                    <Wallet className="w-3 h-3" />
                                  ) : (
                                    <Landmark className="w-3 h-3" />
                                  )}
                                  {mSector === 'private'
                                    ? 'Private Company'
                                    : mSector === 'personal'
                                    ? 'Personal Mode'
                                    : 'Government'}
                                </span>
                                <span className="block text-[11px] text-slate-500">
                                  {mSector === 'private'
                                    ? 'DOLE / SSS / PH / Pag-IBIG / BIR'
                                    : mSector === 'personal'
                                    ? 'Independent Personal Money Manager'
                                    : 'Public Sector / JO-COS-Reg'}
                                </span>
                              </>
                            )}
                          </td>

                          <td className="py-3 px-2">
                            {isEditing ? (
                              <input
                                type="text"
                                value={editClassification}
                                onChange={(e) =>
                                  setEditClassification(e.target.value)
                                }
                                className="px-2.5 py-1 border border-sky-300 rounded-lg bg-white w-40"
                              />
                            ) : (
                              <span className="font-medium text-slate-700">
                                {mem.classification ||
                                  defaultClassForSector(mSector)}
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-2 space-y-1">
                            {isEditing ? (
                              <div className="space-y-1.5">
                                {isSystemAdmin && (
                                  <select
                                    value={editAdminRole}
                                    onChange={(e) =>
                                      setEditAdminRole(
                                        e.target.value as UserPermissionRole
                                      )
                                    }
                                    className="px-2 py-1 border border-sky-300 rounded-lg bg-white"
                                  >
                                    <option value="government_employee">
                                      Government Employee
                                    </option>
                                    <option value="private_employee">
                                      Private Sector Employee
                                    </option>
                                    <option value="personal_user">
                                      Personal / Non-Employee
                                    </option>
                                    <option value="payroll_admin">
                                      Payroll Administrator
                                    </option>
                                    <option value="system_admin">
                                      System Administrator
                                    </option>
                                  </select>
                                )}
                                <label className="flex items-center gap-1.5 text-[11px] font-semibold">
                                  <input
                                    type="checkbox"
                                    checked={editActive}
                                    onChange={(e) =>
                                      setEditActive(e.target.checked)
                                    }
                                  />
                                  Account Active
                                </label>
                              </div>
                            ) : (
                              <>
                                <span className="font-bold text-slate-800 block">
                                  {ROLE_LABELS[mPermRole]}
                                </span>
                                <div className="flex items-center gap-2 text-[11px]">
                                  <span
                                    className={`font-bold uppercase ${
                                      mem.status === 'approved'
                                        ? 'text-emerald-700'
                                        : mem.status === 'pending'
                                        ? 'text-amber-700'
                                        : 'text-rose-700'
                                    }`}
                                  >
                                    {mem.status}
                                  </span>
                                  <span className="text-slate-300">·</span>
                                  <span
                                    className={`font-semibold ${
                                      isActive
                                        ? 'text-emerald-700'
                                        : 'text-rose-700'
                                    }`}
                                  >
                                    {isActive ? 'Active' : 'Deactivated'}
                                  </span>
                                </div>
                              </>
                            )}
                          </td>

                          <td className="py-3 pl-2 text-right whitespace-nowrap">
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const derivedRole: MemberRole =
                                        editAdminRole === 'system_admin'
                                          ? 'admin'
                                          : 'member';
                                      await onUpdateMemberFull(mem.uid, {
                                        fullName: editName,
                                        birthday: editBirthday,
                                        role: isSystemAdmin ? derivedRole : mem.role,
                                        adminRole: isSystemAdmin
                                          ? editAdminRole
                                          : mPermRole,
                                        sector: editSector,
                                        classification: editClassification,
                                        accountActive: editActive,
                                      });
                                      setEditingUid(null);
                                    }}
                                    className="px-2.5 py-1 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingUid(null)}
                                    className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg"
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
                                      className="inline-flex items-center gap-1 px-2.5 py-1 font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                                    >
                                      <UserCheck className="w-3.5 h-3.5" />
                                      Approve
                                    </button>
                                  )}
                                  {!isBoot && mem.status === 'pending' && (
                                    <button
                                      type="button"
                                      onClick={() => void onRejectMember(mem)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg"
                                    >
                                      <UserX className="w-3.5 h-3.5" />
                                      Decline
                                    </button>
                                  )}
                                  {!isBoot && mem.uid !== currentUserUid && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void onToggleAccountActive(mem)
                                      }
                                      className={`inline-flex items-center gap-1 px-2.5 py-1 font-semibold rounded-lg ${
                                        isActive
                                          ? 'text-rose-700 bg-rose-50 hover:bg-rose-100'
                                          : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                                      }`}
                                    >
                                      <Ban className="w-3.5 h-3.5" />
                                      {isActive ? 'Deactivate' : 'Activate'}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingUid(mem.uid);
                                      setEditName(mem.fullName);
                                      setEditBirthday(mem.birthday);
                                      setEditSector(mSector);
                                      setEditAdminRole(mPermRole);
                                      setEditClassification(
                                        mem.classification ||
                                          defaultClassForSector(mSector)
                                      );
                                      setEditActive(isActive);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    Edit
                                  </button>
                                  {isSystemAdmin &&
                                    onOpenMemberExpenses &&
                                    mSector === 'government' && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onOpenMemberExpenses(mem.uid)
                                        }
                                        className="px-2.5 py-1 font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg"
                                      >
                                        Gov Expenses
                                      </button>
                                    )}
                                  {isSystemAdmin &&
                                    !isBoot &&
                                    mem.uid !== currentUserUid && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void onDeleteMember(mem.uid)
                                        }
                                        className="inline-flex items-center gap-1 px-2 py-1 font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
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
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: STATUTORY DEDUCTIONS, DOLE & 13TH MONTH CONFIG */}
      {section === 'rates_config' && (
        <div className="space-y-5">
          <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Configurable Statutory Contribution & Tax Rules (Effective-Date Based)
                </h2>
                <p className="text-xs text-slate-500">
                  Update Philippine SSS, PhilHealth, Pag-IBIG, Withholding Tax brackets, DOLE Holiday multipliers, and 13th Month rules system-wide.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setDraftConfig(DEFAULT_SYSTEM_PRIVATE_CONFIG)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Defaults
                </button>
                <button
                  type="button"
                  disabled={savingConfig}
                  onClick={() => void handleSaveSystemConfigClick()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingConfig ? 'Saving...' : 'Save System Rates'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700 block">
                  Policy Effective Date
                </label>
                <input
                  type="date"
                  value={draftConfig.effectiveDate}
                  onChange={(e) =>
                    setDraftConfig((p) => ({
                      ...p,
                      effectiveDate: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 font-mono bg-white border border-sky-200 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700 block">
                  Default Work Days Divisor / Year (261=5d, 313=6d)
                </label>
                <input
                  type="number"
                  min={200}
                  max={365}
                  value={draftConfig.holidayPolicy.monthlyWorkDaysDivisor}
                  onChange={(e) =>
                    setDraftConfig((p) => ({
                      ...p,
                      holidayPolicy: {
                        ...p.holidayPolicy,
                        monthlyWorkDaysDivisor: Math.max(
                          200,
                          Number(e.target.value) || 261
                        ),
                      },
                    }))
                  }
                  className="w-full px-3 py-2 font-mono bg-white border border-sky-200 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700 block">
                  Default Monthly Schedule Days
                </label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={draftConfig.defaultDailyScheduleDays}
                  onChange={(e) =>
                    setDraftConfig((p) => ({
                      ...p,
                      defaultDailyScheduleDays: Math.min(
                        31,
                        Math.max(1, Number(e.target.value) || 22)
                      ),
                    }))
                  }
                  className="w-full px-3 py-2 font-mono bg-white border border-sky-200 rounded-xl"
                />
              </div>
            </div>

            {/* SSS / PhilHealth / Pag-IBIG Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2.5">
                <span className="font-bold text-slate-900 block">
                  SSS Rate Table ({draftConfig.sss.effectiveDate})
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-600 block">
                      Employee Share Rate (0.05 = 5%)
                    </label>
                    <input
                      type="number"
                      step={0.005}
                      value={draftConfig.sss.employeeRate}
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          sss: {
                            ...p.sss,
                            employeeRate: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-white border border-sky-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 block">
                      Employer Share Rate (0.10 = 10%)
                    </label>
                    <input
                      type="number"
                      step={0.005}
                      value={draftConfig.sss.employerRate}
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          sss: {
                            ...p.sss,
                            employerRate: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-white border border-sky-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 block">
                      Min MSC (₱)
                    </label>
                    <input
                      type="number"
                      value={draftConfig.sss.minMsc}
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          sss: {
                            ...p.sss,
                            minMsc: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-white border border-sky-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 block">
                      Max MSC (₱)
                    </label>
                    <input
                      type="number"
                      value={draftConfig.sss.maxMsc}
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          sss: {
                            ...p.sss,
                            maxMsc: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-white border border-sky-200 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2.5">
                <span className="font-bold text-slate-900 block">
                  PhilHealth Rate Table
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-600 block">
                      Premium Rate (0.05 = 5%)
                    </label>
                    <input
                      type="number"
                      step={0.005}
                      value={draftConfig.philhealth.premiumRate}
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          philhealth: {
                            ...p.philhealth,
                            premiumRate: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-white border border-sky-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 block">
                      EE Share Ratio (0.5 = 50%)
                    </label>
                    <input
                      type="number"
                      step={0.05}
                      value={draftConfig.philhealth.employeeShareRatio}
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          philhealth: {
                            ...p.philhealth,
                            employeeShareRatio: Math.max(
                              0,
                              Math.min(1, Number(e.target.value) || 0.5)
                            ),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-white border border-sky-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 block">
                      Salary Floor (₱)
                    </label>
                    <input
                      type="number"
                      value={draftConfig.philhealth.salaryFloor}
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          philhealth: {
                            ...p.philhealth,
                            salaryFloor: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-white border border-sky-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 block">
                      Salary Ceiling (₱)
                    </label>
                    <input
                      type="number"
                      value={draftConfig.philhealth.salaryCeiling}
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          philhealth: {
                            ...p.philhealth,
                            salaryCeiling: Math.max(
                              0,
                              Number(e.target.value) || 0
                            ),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-white border border-sky-200 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2.5">
                <span className="font-bold text-slate-900 block">
                  Pag-IBIG & 13th Month Policy
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-600 block">
                      EE High Rate (0.02 = 2%)
                    </label>
                    <input
                      type="number"
                      step={0.005}
                      value={draftConfig.pagibig.employeeRateHigh}
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          pagibig: {
                            ...p.pagibig,
                            employeeRateHigh: Math.max(
                              0,
                              Number(e.target.value) || 0
                            ),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-white border border-sky-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 block">
                      MFS Cap (₱)
                    </label>
                    <input
                      type="number"
                      value={draftConfig.pagibig.salaryCap}
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          pagibig: {
                            ...p.pagibig,
                            salaryCap: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-white border border-sky-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 block">
                      13th Min Savings (%)
                    </label>
                    <input
                      type="number"
                      value={draftConfig.thirteenthMonthRules.recommendedMinSavingsPercent}
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          thirteenthMonthRules: {
                            ...p.thirteenthMonthRules,
                            recommendedMinSavingsPercent: Math.max(
                              0,
                              Number(e.target.value) || 0
                            ),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-white border border-sky-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 block">
                      13th Min Emergency (%)
                    </label>
                    <input
                      type="number"
                      value={
                        draftConfig.thirteenthMonthRules
                          .recommendedMinEmergencyPercent
                      }
                      onChange={(e) =>
                        setDraftConfig((p) => ({
                          ...p,
                          thirteenthMonthRules: {
                            ...p.thirteenthMonthRules,
                            recommendedMinEmergencyPercent: Math.max(
                              0,
                              Number(e.target.value) || 0
                            ),
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-white border border-sky-200 rounded-lg"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* BIR Monthly Withholding Tax Brackets (Effective-Date Configurable) */}
            <div className="p-4 rounded-xl bg-white border border-sky-200 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900 block">
                    BIR Monthly Withholding Tax Brackets (TRAIN Law Table)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Taxable income = Gross Basic + Taxable Allowances + OT/Holiday − SSS − PhilHealth − Pag-IBIG.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDraftConfig((p) => ({
                      ...p,
                      taxBracketsMonthly: [
                        ...p.taxBracketsMonthly,
                        {
                          minMonthlyTaxable: 0,
                          maxMonthlyTaxable: null,
                          baseTax: 0,
                          excessRate: 0.15,
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg"
                >
                  <Plus className="w-3 h-3" />
                  Add Bracket
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-sky-100 text-[11px] text-slate-500">
                      <th className="py-1.5 pr-2">Min Monthly Taxable (₱)</th>
                      <th className="py-1.5 px-2">Max Monthly Taxable (₱, blank = ∞)</th>
                      <th className="py-1.5 px-2">Base Tax (₱)</th>
                      <th className="py-1.5 px-2">Excess Rate (0.15 = 15%)</th>
                      <th className="py-1.5 pl-2 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-50">
                    {draftConfig.taxBracketsMonthly.map((br, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 pr-2">
                          <input
                            type="number"
                            value={br.minMonthlyTaxable}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value) || 0);
                              setDraftConfig((p) => ({
                                ...p,
                                taxBracketsMonthly: p.taxBracketsMonthly.map((item, i) =>
                                  i === idx ? { ...item, minMonthlyTaxable: val } : item
                                ),
                              }));
                            }}
                            className="w-full px-2 py-1 font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                          />
                        </td>
                        <td className="py-1.5 px-2">
                          <input
                            type="number"
                            placeholder="No upper limit"
                            value={br.maxMonthlyTaxable === null ? '' : br.maxMonthlyTaxable}
                            onChange={(e) => {
                              const raw = e.target.value.trim();
                              const val = raw === '' ? null : Math.max(0, Number(raw) || 0);
                              setDraftConfig((p) => ({
                                ...p,
                                taxBracketsMonthly: p.taxBracketsMonthly.map((item, i) =>
                                  i === idx ? { ...item, maxMonthlyTaxable: val } : item
                                ),
                              }));
                            }}
                            className="w-full px-2 py-1 font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                          />
                        </td>
                        <td className="py-1.5 px-2">
                          <input
                            type="number"
                            step={0.01}
                            value={br.baseTax}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value) || 0);
                              setDraftConfig((p) => ({
                                ...p,
                                taxBracketsMonthly: p.taxBracketsMonthly.map((item, i) =>
                                  i === idx ? { ...item, baseTax: val } : item
                                ),
                              }));
                            }}
                            className="w-full px-2 py-1 font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                          />
                        </td>
                        <td className="py-1.5 px-2">
                          <input
                            type="number"
                            step={0.01}
                            min={0}
                            max={1}
                            value={br.excessRate}
                            onChange={(e) => {
                              const val = Math.max(0, Math.min(1, Number(e.target.value) || 0));
                              setDraftConfig((p) => ({
                                ...p,
                                taxBracketsMonthly: p.taxBracketsMonthly.map((item, i) =>
                                  i === idx ? { ...item, excessRate: val } : item
                                ),
                              }));
                            }}
                            className="w-full px-2 py-1 font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                          />
                        </td>
                        <td className="py-1.5 pl-2 text-right">
                          {draftConfig.taxBracketsMonthly.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraftConfig((p) => ({
                                  ...p,
                                  taxBracketsMonthly: p.taxBracketsMonthly.filter(
                                    (_, i) => i !== idx
                                  ),
                                }))
                              }
                              className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* DOLE Holiday Policy & Custom Overrides */}
            <div className="p-4 rounded-xl bg-white border border-sky-200 space-y-3 text-xs">
              <span className="font-bold text-slate-900 block">
                DOLE Holiday & Overtime Multipliers
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] text-slate-600 block">
                    Regular Holiday Worked (%)
                  </label>
                  <input
                    type="number"
                    value={draftConfig.holidayPolicy.regularWorkedPercent}
                    onChange={(e) =>
                      setDraftConfig((p) => ({
                        ...p,
                        holidayPolicy: {
                          ...p.holidayPolicy,
                          regularWorkedPercent: Number(e.target.value) || 200,
                        },
                      }))
                    }
                    className="w-full px-2.5 py-1.5 font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-600 block">
                    Special Non-Working (%)
                  </label>
                  <input
                    type="number"
                    value={draftConfig.holidayPolicy.specialNonWorkingWorkedPercent}
                    onChange={(e) =>
                      setDraftConfig((p) => ({
                        ...p,
                        holidayPolicy: {
                          ...p.holidayPolicy,
                          specialNonWorkingWorkedPercent:
                            Number(e.target.value) || 130,
                        },
                      }))
                    }
                    className="w-full px-2.5 py-1.5 font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-600 block">
                    Regular OT Multiplier (1.25)
                  </label>
                  <input
                    type="number"
                    step={0.05}
                    value={draftConfig.holidayPolicy.overtimeRegularMultiplier}
                    onChange={(e) =>
                      setDraftConfig((p) => ({
                        ...p,
                        holidayPolicy: {
                          ...p.holidayPolicy,
                          overtimeRegularMultiplier:
                            Number(e.target.value) || 1.25,
                        },
                      }))
                    }
                    className="w-full px-2.5 py-1.5 font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-600 block">
                    Night Shift Diff (%)
                  </label>
                  <input
                    type="number"
                    value={draftConfig.holidayPolicy.nightShiftDiffPercent}
                    onChange={(e) =>
                      setDraftConfig((p) => ({
                        ...p,
                        holidayPolicy: {
                          ...p.holidayPolicy,
                          nightShiftDiffPercent: Number(e.target.value) || 10,
                        },
                      }))
                    }
                    className="w-full px-2.5 py-1.5 font-mono bg-sky-50/40 border border-sky-200 rounded-lg"
                  />
                </div>
              </div>

              {/* System-Wide Custom Holiday Override Adder */}
              <div className="pt-3 border-t border-sky-100 space-y-2">
                <span className="font-semibold text-slate-800 block">
                  System-Wide Holiday Proclamations / Overrides ({draftConfig.customHolidayOverrides.length})
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="date"
                    value={ovrDate}
                    onChange={(e) => setOvrDate(e.target.value)}
                    className="px-2.5 py-1.5 font-mono border border-sky-200 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="Proclamation name"
                    value={ovrName}
                    onChange={(e) => setOvrName(e.target.value)}
                    className="px-2.5 py-1.5 border border-sky-200 rounded-lg"
                  />
                  <select
                    value={ovrClass}
                    onChange={(e) =>
                      setOvrClass(e.target.value as DoleHolidayClassification)
                    }
                    className="px-2.5 py-1.5 border border-sky-200 rounded-lg"
                  >
                    {Object.entries(DOLE_CLASSIFICATION_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (!ovrDate || !ovrName.trim()) return;
                      setDraftConfig((p) => ({
                        ...p,
                        customHolidayOverrides: [
                          ...p.customHolidayOverrides.filter(
                            (o) => o.date !== ovrDate
                          ),
                          {
                            date: ovrDate,
                            name: ovrName.trim(),
                            classification: ovrClass,
                          },
                        ],
                      }));
                      setOvrDate('');
                      setOvrName('');
                    }}
                    className="px-3 py-1.5 font-bold text-white bg-slate-900 rounded-lg"
                  >
                    Add Override
                  </button>
                </div>
                {draftConfig.customHolidayOverrides.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {draftConfig.customHolidayOverrides.map((ovr) => (
                      <span
                        key={ovr.date}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-50 border border-purple-200 text-[11px] font-semibold text-purple-900"
                      >
                        {ovr.date}: {ovr.name} ({ovr.classification})
                        <button
                          type="button"
                          onClick={() =>
                            setDraftConfig((p) => ({
                              ...p,
                              customHolidayOverrides:
                                p.customHolidayOverrides.filter(
                                  (o) => o.date !== ovr.date
                                ),
                            }))
                          }
                          className="text-rose-600 hover:text-rose-800 ml-1"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: ADMIN PAYROLL REPORTS */}
      {section === 'reports' && (
        <div className="glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Sector Payroll Roster & Compliance Summary Report
              </h2>
              <p className="text-xs text-slate-500">
                Displays organizational sector distribution, classifications, and active statutory rule dates while keeping individual employee take-home pay strictly private.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportSectorRosterPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white royal-header-bar rounded-xl self-start sm:self-auto"
            >
              <FileDown className="w-3.5 h-3.5" />
              Download Sector Report PDF
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
              <div className="flex items-center justify-between font-bold text-blue-900">
                <span className="flex items-center gap-1.5">
                  <Landmark className="w-4 h-4" />
                  Government Sector Employees
                </span>
                <span className="font-mono text-base">{stats.gov.length}</span>
              </div>
              <p className="text-slate-600">
                Payroll Module: Public Sector Payroll (Job Order, Contract of Service, Regular/Plantilla, CTO, Official Business, Landbank/BPI Wallet).
              </p>
            </div>

            <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
              <div className="flex items-center justify-between font-bold text-indigo-900">
                <span className="flex items-center gap-1.5">
                  <Building2 className="w-4 h-4" />
                  Private Company Employees
                </span>
                <span className="font-mono text-base">{stats.priv.length}</span>
              </div>
              <p className="text-slate-600">
                Payroll Module: Private Employee Payroll &amp; Budget Planner (Monthly/Daily/Hourly, DOLE Holiday &amp; Double Pay, SSS/PhilHealth/Pag-IBIG/BIR, PD 851 13th Month Pay).
              </p>
            </div>

            <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-200 space-y-2">
              <div className="flex items-center justify-between font-bold text-teal-900">
                <span className="flex items-center gap-1.5">
                  <Wallet className="w-4 h-4" />
                  Personal Mode (Non-Employee)
                </span>
                <span className="font-mono text-base">{stats.personal.length}</span>
              </div>
              <p className="text-slate-600">
                Independent Personal Money Manager (Money-In, Expenses, Wallet, Savings &amp; Emergency Funds, Registered Banks). Personal financial transactions remain strictly owner-private.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4 text-xs flex items-center gap-2 text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Strict Data Isolation Active: Employees only access their assigned payroll sector, and Personal Money Manager records are readable exclusively by each account owner.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
