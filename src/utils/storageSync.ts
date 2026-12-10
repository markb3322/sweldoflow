import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  db,
  handleFirestoreError,
  isBootstrapAdminEmail,
  OperationType,
} from '../firebase';
import {
  EmployeeSector,
  ExpenseItem,
  GeneratedBudgetRecord,
  GlobalBenefitsConfig,
  ImportantEvent,
  MemberAccount,
  MemberInvite,
  MemberRole,
  MemberStatus,
  PayrollHistoryRecord,
  PayrollMonthState,
  UserPermissionRole,
  UserSavingsProfile,
  WalletTransaction,
} from '../types/payroll';

const BASE_LOCAL_PREFIX = 'sweldoflow_v1';
let activeUidScope: string | null = null;

export function setActiveStorageUser(uid: string | null): void {
  activeUidScope = uid ? uid.replace(/[^a-zA-Z0-9_\-]/g, '_') : null;
}

function getScopedPrefix(): string {
  return activeUidScope
    ? `${BASE_LOCAL_PREFIX}_u_${activeUidScope}`
    : BASE_LOCAL_PREFIX;
}

export function sanitizeId(raw: string, fallback = 'item'): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  return cleaned.length > 0 ? cleaned : fallback;
}

export async function hashEmailId(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(normalized);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const bytes = Array.from(new Uint8Array(digest));
    return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Deterministic fallback hash if SubtleCrypto is unavailable
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `inv_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0)
    .toString(16)
    .padStart(8, '0')}`;
}

export function loadLocalExpenses(): ExpenseItem[] | null {
  try {
    const raw = localStorage.getItem(`${getScopedPrefix()}_expenses`);
    return raw ? (JSON.parse(raw) as ExpenseItem[]) : null;
  } catch {
    return null;
  }
}

export function saveLocalExpenses(expenses: ExpenseItem[]): void {
  try {
    localStorage.setItem(
      `${getScopedPrefix()}_expenses`,
      JSON.stringify(expenses)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalMonthExpenses(monthKey: string): ExpenseItem[] | null {
  try {
    const raw = localStorage.getItem(
      `${getScopedPrefix()}_month_expenses_${monthKey}`
    );
    return raw ? (JSON.parse(raw) as ExpenseItem[]) : null;
  } catch {
    return null;
  }
}

export function saveLocalMonthExpenses(
  monthKey: string,
  expenses: ExpenseItem[]
): void {
  try {
    localStorage.setItem(
      `${getScopedPrefix()}_month_expenses_${monthKey}`,
      JSON.stringify(expenses)
    );
  } catch {
    // ignore storage quota errors
  }
}

function normalizeParsedMonth(
  parsed: Partial<PayrollMonthState>
): PayrollMonthState {
  const empType = parsed.employmentType || 'job_order';
  return {
    monthKey: parsed.monthKey || '',
    year: Number(parsed.year || new Date().getFullYear()),
    month: Number(parsed.month || new Date().getMonth() + 1),
    employmentType: empType,
    dailyRate: Number(parsed.dailyRate ?? 470),
    cosMonthlyRate: Number(parsed.cosMonthlyRate ?? 0),
    cosDivisorDays: Number(parsed.cosDivisorDays ?? 22),
    ctoUsedHours: Number(parsed.ctoUsedHours ?? 0),
    quincenasOtHours: Number(parsed.quincenasOtHours ?? 0),
    katapusanOtHours: Number(parsed.katapusanOtHours ?? 0),
    otHourlyRate: Number(parsed.otHourlyRate ?? 0),
    deductions: parsed.deductions || {
      sss: 0,
      philhealth: 0,
      pagibig: 0,
      loans: 0,
      other: 0,
    },
    checkedRegularDays: Array.isArray(parsed.checkedRegularDays)
      ? parsed.checkedRegularDays.map(Number)
      : [],
    checkedOtDays: Array.isArray(parsed.checkedOtDays)
      ? parsed.checkedOtDays.map(Number)
      : [],
    checkedHolidayDays: Array.isArray(parsed.checkedHolidayDays)
      ? parsed.checkedHolidayDays.map(Number)
      : [],
    customHolidayNames: parsed.customHolidayNames || {},
    paidHolidays:
      typeof parsed.paidHolidays === 'boolean'
        ? parsed.paidHolidays
        : empType === 'regular',
    gratuityEnabled: Boolean(parsed.gratuityEnabled),
    gratuityMonthsWorked: Number(parsed.gratuityMonthsWorked ?? 0),
    gratuityAmount: Number(parsed.gratuityAmount ?? 0),
    gratuityPayday: parsed.gratuityPayday || 'katapusan',
    actualQuincenasSalary: Number(parsed.actualQuincenasSalary ?? 0),
    actualKatapusanSalary: Number(parsed.actualKatapusanSalary ?? 0),
    actualQuincenasSavings: Number(parsed.actualQuincenasSavings ?? 0),
    actualKatapusanSavings: Number(parsed.actualKatapusanSavings ?? 0),
    emergencyContribution: Number(parsed.emergencyContribution ?? 0),
    budgetGenerated: Boolean(parsed.budgetGenerated),
  };
}

export function loadLocalMonth(monthKey: string): PayrollMonthState | null {
  try {
    const raw = localStorage.getItem(`${getScopedPrefix()}_month_${monthKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PayrollMonthState>;
    return normalizeParsedMonth(parsed);
  } catch {
    return null;
  }
}

export function saveLocalMonth(state: PayrollMonthState): void {
  try {
    localStorage.setItem(
      `${getScopedPrefix()}_month_${state.monthKey}`,
      JSON.stringify(state)
    );
  } catch {
    // ignore
  }
}

export function listAllLocalMonths(): PayrollMonthState[] {
  try {
    const months: PayrollMonthState[] = [];
    const scoped = getScopedPrefix();
    const prefix = `${scoped}_month_`;
    const expensesPrefix = `${scoped}_month_expenses_`;
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix) && !key.startsWith(expensesPrefix)) {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PayrollMonthState>;
          if (parsed.monthKey) {
            months.push(normalizeParsedMonth(parsed));
          }
        }
      }
    }
    return months.sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  } catch {
    return [];
  }
}

export function listAllLocalMonthExpensesMap(): Record<string, ExpenseItem[]> {
  const result: Record<string, ExpenseItem[]> = {};
  try {
    const expensesPrefix = `${getScopedPrefix()}_month_expenses_`;
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(expensesPrefix)) {
        const monthKey = key.slice(expensesPrefix.length);
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as ExpenseItem[];
          if (Array.isArray(parsed)) {
            result[monthKey] = parsed;
          }
        }
      }
    }
  } catch {
    // ignore
  }
  return result;
}

export function deleteLocalMonth(monthKey: string): void {
  try {
    localStorage.removeItem(`${getScopedPrefix()}_month_${monthKey}`);
    localStorage.removeItem(`${getScopedPrefix()}_month_expenses_${monthKey}`);
  } catch {
    // ignore
  }
}

export function loadGeneratedBudgets(): GeneratedBudgetRecord[] {
  try {
    const raw = localStorage.getItem(`${getScopedPrefix()}_generated_budgets`);
    return raw ? (JSON.parse(raw) as GeneratedBudgetRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveGeneratedBudgets(records: GeneratedBudgetRecord[]): void {
  try {
    localStorage.setItem(
      `${getScopedPrefix()}_generated_budgets`,
      JSON.stringify(records)
    );
  } catch {
    // ignore
  }
}

export function clearAllLocalData(): void {
  try {
    const scoped = getScopedPrefix();
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(`${scoped}_`)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => localStorage.removeItem(key));
  } catch {
    // ignore
  }
}

export function readLegacyUnscopedLocalData() {
  const prev = activeUidScope;
  activeUidScope = null;
  try {
    const months = listAllLocalMonths();
    const expensesMap = listAllLocalMonthExpensesMap();
    const generatedBudgets = loadGeneratedBudgets();
    const savings = loadLocalSavings();
    const benefits = loadLocalBenefits();
    const importantEvents = loadImportantEvents();
    const walletTransactions = loadWalletTransactions();
    const history = loadLocalHistory();
    const hasData =
      months.length > 0 ||
      generatedBudgets.length > 0 ||
      walletTransactions.length > 0 ||
      importantEvents.length > 0 ||
      history.length > 0 ||
      Object.values(expensesMap).some((list) => list.length > 0);
    return {
      hasData,
      months,
      expensesMap,
      generatedBudgets,
      savings,
      benefits,
      importantEvents,
      walletTransactions,
      history,
    };
  } finally {
    activeUidScope = prev;
  }
}

export function clearLegacyUnscopedLocalData(): void {
  const prev = activeUidScope;
  activeUidScope = null;
  try {
    clearAllLocalData();
  } finally {
    activeUidScope = prev;
  }
}

export function loadLocalSavings(): UserSavingsProfile | null {
  try {
    const raw = localStorage.getItem(`${getScopedPrefix()}_savings`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserSavingsProfile>;
    return {
      fullName: typeof parsed.fullName === 'string' ? parsed.fullName : '',
      savingsTarget: Number(parsed.savingsTarget ?? 10000),
      accumulatedSavings: Number(parsed.accumulatedSavings ?? 0),
      emergencyFund: Number(parsed.emergencyFund ?? 0),
      monthlySavingsAllocation: Number(parsed.monthlySavingsAllocation ?? 2000),
      monthlyEmergencyAllocation: Number(parsed.monthlyEmergencyAllocation ?? 1000),
    };
  } catch {
    return null;
  }
}

export function saveLocalSavings(profile: UserSavingsProfile): void {
  try {
    localStorage.setItem(
      `${getScopedPrefix()}_savings`,
      JSON.stringify(profile)
    );
  } catch {
    // ignore
  }
}

export function loadWalletTransactions(): WalletTransaction[] {
  try {
    const raw = localStorage.getItem(`${getScopedPrefix()}_wallet_txns`);
    return raw ? (JSON.parse(raw) as WalletTransaction[]) : [];
  } catch {
    return [];
  }
}

export function saveWalletTransactions(txns: WalletTransaction[]): void {
  try {
    localStorage.setItem(
      `${getScopedPrefix()}_wallet_txns`,
      JSON.stringify(txns)
    );
  } catch {
    // ignore
  }
}

export function loadLocalHistory(): PayrollHistoryRecord[] {
  try {
    const raw = localStorage.getItem(`${getScopedPrefix()}_history`);
    return raw ? (JSON.parse(raw) as PayrollHistoryRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalHistory(records: PayrollHistoryRecord[]): void {
  try {
    localStorage.setItem(`${getScopedPrefix()}_history`, JSON.stringify(records));
  } catch {
    // ignore
  }
}

export const DEFAULT_BENEFITS_CONFIG: GlobalBenefitsConfig = {
  sss: { amount: 0, schedule: 'both' },
  philhealth: { amount: 0, schedule: 'both' },
  pagibig: { amount: 0, schedule: 'both' },
  loans: { amount: 0, schedule: 'both' },
  other: { amount: 0, schedule: 'both' },
};

export function loadLocalBenefits(): GlobalBenefitsConfig | null {
  try {
    const raw = localStorage.getItem(`${getScopedPrefix()}_benefits`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GlobalBenefitsConfig>;
    return {
      sss: parsed.sss || { amount: 0, schedule: 'both' },
      philhealth: parsed.philhealth || { amount: 0, schedule: 'both' },
      pagibig: parsed.pagibig || { amount: 0, schedule: 'both' },
      loans: parsed.loans || { amount: 0, schedule: 'both' },
      other: parsed.other || { amount: 0, schedule: 'both' },
    };
  } catch {
    return null;
  }
}

export function saveLocalBenefits(config: GlobalBenefitsConfig): void {
  try {
    localStorage.setItem(
      `${getScopedPrefix()}_benefits`,
      JSON.stringify(config)
    );
  } catch {
    // ignore
  }
}

export function loadImportantEvents(): ImportantEvent[] {
  try {
    const raw = localStorage.getItem(`${getScopedPrefix()}_events`);
    return raw ? (JSON.parse(raw) as ImportantEvent[]) : [];
  } catch {
    return [];
  }
}

export function saveImportantEvents(events: ImportantEvent[]): void {
  try {
    localStorage.setItem(`${getScopedPrefix()}_events`, JSON.stringify(events));
  } catch {
    // ignore
  }
}

// --- Firestore Sanitization Helpers ---
function clampNum(val: unknown, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(10000000, n));
}

function clampSignedNum(val: unknown, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(-10000000, Math.min(10000000, n));
}

function clampInt(
  val: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const n = Math.trunc(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeMonthKey(val: unknown): string {
  const raw = String(val || '').trim();
  if (/^[0-9]{4}-[0-9]{2}$/.test(raw)) return raw;
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function sanitizeFrequency(
  val: unknown
): 'daily' | 'weekly' | 'quincenal' | 'monthly' {
  return val === 'daily' ||
    val === 'weekly' ||
    val === 'quincenal' ||
    val === 'monthly'
    ? val
    : 'monthly';
}

function sanitizePayday(val: unknown): 'quincenas' | 'katapusan' | 'split' {
  return val === 'quincenas' || val === 'katapusan' || val === 'split'
    ? val
    : 'split';
}

function sanitizeScope(
  val: unknown
): 'whole_month' | 'quincenas' | 'katapusan' {
  return val === 'quincenas' || val === 'katapusan' || val === 'whole_month'
    ? val
    : 'whole_month';
}

function sanitizeEmploymentType(
  val: unknown
): 'job_order' | 'cos' | 'regular' {
  return val === 'cos' || val === 'regular' || val === 'job_order'
    ? val
    : 'job_order';
}

function sanitizeBirthday(val: string | undefined): string {
  const trimmed = (val || '').trim().slice(0, 10);
  return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(trimmed) ? trimmed : '';
}

function sanitizeBenefitsConfig(
  cfg: GlobalBenefitsConfig
): GlobalBenefitsConfig {
  const cleanRule = (rule?: { amount?: number; schedule?: string }) => {
    const sched =
      rule?.schedule === 'quincenas' ||
      rule?.schedule === 'katapusan' ||
      rule?.schedule === 'split'
        ? rule.schedule
        : 'both';
    return {
      amount: clampNum(rule?.amount, 0),
      schedule: sched as GlobalBenefitsConfig['sss']['schedule'],
    };
  };
  return {
    sss: cleanRule(cfg?.sss),
    philhealth: cleanRule(cfg?.philhealth),
    pagibig: cleanRule(cfg?.pagibig),
    loans: cleanRule(cfg?.loans),
    other: cleanRule(cfg?.other),
  };
}

function sanitizeHolidayNamesMap(
  map?: Record<number, string>
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!map) return out;
  const entries = Object.entries(map).slice(0, 31);
  for (const [k, v] of entries) {
    if (typeof v === 'string' && v.trim()) {
      out[String(k).slice(0, 4)] = v.trim().slice(0, 60);
    }
  }
  return out;
}

// --- Member Registration & Admin Approval Helpers ---
function sanitizeSector(raw: unknown): EmployeeSector {
  if (raw === 'private') return 'private';
  if (raw === 'personal') return 'personal';
  return 'government';
}

function defaultRoleForSector(sector: EmployeeSector): UserPermissionRole {
  if (sector === 'private') return 'private_employee';
  if (sector === 'personal') return 'personal_user';
  return 'government_employee';
}

function defaultClassForSector(sector: EmployeeSector): string {
  if (sector === 'private') return 'Private Company Employee';
  if (sector === 'personal') return 'Personal Finance (Non-Employee)';
  return 'Government Employee';
}

function sanitizePermissionRole(
  raw: unknown,
  role: MemberRole,
  sector: EmployeeSector
): UserPermissionRole {
  if (
    raw === 'system_admin' ||
    raw === 'payroll_admin' ||
    raw === 'government_employee' ||
    raw === 'private_employee' ||
    raw === 'personal_user'
  ) {
    return raw;
  }
  if (role === 'admin') return 'system_admin';
  return defaultRoleForSector(sector);
}

function mapMemberDoc(d: Record<string, any>): MemberAccount {
  const role: MemberRole = d.role === 'admin' ? 'admin' : 'member';
  const sector: EmployeeSector = sanitizeSector(d.sector);
  const adminRole: UserPermissionRole = sanitizePermissionRole(
    d.adminRole,
    role,
    sector
  );
  return {
    uid: String(d.uid || ''),
    email: String(d.email || ''),
    fullName: String(d.fullName || ''),
    birthday: String(d.birthday || ''),
    role,
    adminRole,
    sector,
    classification:
      typeof d.classification === 'string' && d.classification.trim()
        ? d.classification.trim()
        : defaultClassForSector(sector),
    accountActive:
      typeof d.accountActive === 'boolean' ? d.accountActive : true,
    status:
      d.status === 'approved' || d.status === 'rejected'
        ? d.status
        : 'pending',
    inviteId: String(d.inviteId || ''),
    requestedAt: String(d.requestedAt || ''),
    approvedBy: String(d.approvedBy || ''),
    createdAtIso: d.createdAt?.toDate?.()?.toISOString?.() || undefined,
    updatedAtIso: d.updatedAt?.toDate?.()?.toISOString?.() || undefined,
  };
}

function mapInviteDoc(d: Record<string, any>): MemberInvite {
  const role: MemberRole = d.role === 'admin' ? 'admin' : 'member';
  const sector: EmployeeSector = sanitizeSector(d.sector);
  const adminRole: UserPermissionRole = sanitizePermissionRole(
    d.adminRole,
    role,
    sector
  );
  return {
    id: String(d.id || ''),
    email: String(d.email || ''),
    fullName: String(d.fullName || ''),
    birthday: String(d.birthday || ''),
    role,
    adminRole,
    sector,
    classification:
      typeof d.classification === 'string' ? d.classification.trim() : '',
    accountActive:
      typeof d.accountActive === 'boolean' ? d.accountActive : true,
    status:
      d.status === 'approved' || d.status === 'rejected'
        ? d.status
        : 'pending',
    invitedBy: String(d.invitedBy || ''),
    createdAtIso: d.createdAt?.toDate?.()?.toISOString?.() || undefined,
    updatedAtIso: d.updatedAt?.toDate?.()?.toISOString?.() || undefined,
  };
}

export async function fetchMemberAccount(
  uid: string
): Promise<MemberAccount | null> {
  const path = `members/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'members', uid));
    if (!snap.exists()) return null;
    return mapMemberDoc(snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchMyInviteByEmail(
  email: string
): Promise<MemberInvite | null> {
  if (!email) return null;
  const inviteId = await hashEmailId(email);
  const path = `memberInvites/${inviteId}`;
  try {
    const snap = await getDoc(doc(db, 'memberInvites', inviteId));
    if (!snap.exists()) return null;
    return mapInviteDoc(snap.data());
  } catch {
    // Permission denied if invite does not exist yet or does not match email
    return null;
  }
}

export async function submitMemberRegistration(
  user: User,
  fullNameInput: string,
  birthdayInput: string,
  sectorInput: EmployeeSector = 'government',
  classificationInput = ''
): Promise<MemberAccount> {
  const path = `members/${user.uid}`;
  const ref = doc(db, 'members', user.uid);
  const email = (user.email || '').trim().toLowerCase().slice(0, 254);
  const isAdminEmail = isBootstrapAdminEmail(email);

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const existingData = mapMemberDoc(existingSnap.data());
      const nextName =
        fullNameInput.trim().slice(0, 120) || existingData.fullName;
      const nextBirthday =
        sanitizeBirthday(birthdayInput) || existingData.birthday;
      const nextSector =
        existingData.status === 'pending' || existingData.status === 'rejected'
          ? sanitizeSector(sectorInput || existingData.sector)
          : existingData.sector || 'government';
      const nextClass =
        (classificationInput || existingData.classification || '')
          .trim()
          .slice(0, 60);

      if (existingData.status === 'rejected') {
        await updateDoc(ref, {
          fullName: nextName || 'Member',
          birthday: nextBirthday,
          sector: nextSector,
          classification: nextClass,
          adminRole: defaultRoleForSector(nextSector),
          status: 'pending',
          requestedAt: new Date().toISOString(),
          updatedAt: serverTimestamp(),
        });
      } else if (
        nextName !== existingData.fullName ||
        nextBirthday !== existingData.birthday ||
        (existingData.status === 'pending' &&
          nextSector !== existingData.sector)
      ) {
        const updatePayload: Record<string, any> = {
          fullName: nextName || existingData.fullName,
          birthday: nextBirthday,
          updatedAt: serverTimestamp(),
        };
        if (existingData.status === 'pending') {
          updatePayload.sector = nextSector;
          updatePayload.classification = nextClass;
          updatePayload.adminRole = defaultRoleForSector(nextSector);
        }
        await updateDoc(ref, updatePayload);
      }
      const refreshed = await getDoc(ref);
      return mapMemberDoc(refreshed.data()!);
    }

    const invite = isAdminEmail ? null : await fetchMyInviteByEmail(email);
    const resolvedName =
      fullNameInput.trim().slice(0, 120) ||
      invite?.fullName ||
      (user.displayName || '').trim().slice(0, 120) ||
      (isAdminEmail ? 'Mark Brian Angco' : 'Member');
    const resolvedBirthday =
      sanitizeBirthday(birthdayInput) || invite?.birthday || '';

    const role: MemberRole = isAdminEmail
      ? 'admin'
      : invite?.status === 'approved' && invite.role === 'admin'
      ? 'admin'
      : 'member';
    const sector: EmployeeSector =
      invite?.status === 'approved' && invite.sector
        ? invite.sector
        : sanitizeSector(sectorInput);
    const adminRole: UserPermissionRole = isAdminEmail
      ? 'system_admin'
      : invite?.status === 'approved' && invite.adminRole
      ? invite.adminRole
      : defaultRoleForSector(sector);
    const classification = (
      classificationInput ||
      invite?.classification ||
      defaultClassForSector(sector)
    )
      .trim()
      .slice(0, 60);
    const accountActive =
      invite?.status === 'approved' && typeof invite.accountActive === 'boolean'
        ? invite.accountActive
        : true;
    const status: MemberStatus = isAdminEmail
      ? 'approved'
      : invite?.status === 'approved'
      ? 'approved'
      : 'pending';
    const inviteId = invite?.status === 'approved' ? invite.id : '';
    const approvedBy = isAdminEmail
      ? email
      : invite?.status === 'approved'
      ? invite.invitedBy
      : '';

    const payload = {
      uid: user.uid,
      email,
      fullName: resolvedName,
      birthday: resolvedBirthday,
      role,
      adminRole,
      sector,
      classification,
      accountActive,
      status,
      inviteId,
      requestedAt: new Date().toISOString(),
      approvedBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload);
    return {
      uid: user.uid,
      email,
      fullName: resolvedName,
      birthday: resolvedBirthday,
      role,
      adminRole,
      sector,
      classification,
      accountActive,
      status,
      inviteId,
      requestedAt: payload.requestedAt,
      approvedBy,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listAllMembers(): Promise<MemberAccount[]> {
  const path = 'members';
  try {
    const q = query(
      collection(db, 'members'),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapMemberDoc(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllMemberInvites(): Promise<MemberInvite[]> {
  const path = 'memberInvites';
  try {
    const q = query(
      collection(db, 'memberInvites'),
      orderBy('updatedAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapInviteDoc(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateMember(
  memberId: string,
  updates: {
    fullName?: string;
    birthday?: string;
    role?: MemberRole;
    adminRole?: UserPermissionRole;
    sector?: EmployeeSector;
    classification?: string;
    accountActive?: boolean;
    status?: MemberStatus;
    approvedBy?: string;
    inviteId?: string;
  }
): Promise<void> {
  const safeId = sanitizeId(memberId);
  const path = `members/${safeId}`;
  try {
    const payload: Record<string, any> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof updates.fullName === 'string') {
      payload.fullName = updates.fullName.trim().slice(0, 120) || 'Member';
    }
    if (typeof updates.birthday === 'string') {
      payload.birthday = sanitizeBirthday(updates.birthday);
    }
    if (updates.role) payload.role = updates.role;
    if (updates.adminRole) payload.adminRole = updates.adminRole;
    if (updates.sector) payload.sector = sanitizeSector(updates.sector);
    if (typeof updates.classification === 'string') {
      payload.classification = updates.classification.trim().slice(0, 60);
    }
    if (typeof updates.accountActive === 'boolean') {
      payload.accountActive = updates.accountActive;
    }
    if (updates.status) payload.status = updates.status;
    if (typeof updates.approvedBy === 'string') {
      payload.approvedBy = updates.approvedBy.slice(0, 254);
    }
    if (typeof updates.inviteId === 'string') {
      payload.inviteId = updates.inviteId.slice(0, 128);
    }
    await updateDoc(doc(db, 'members', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteMember(memberId: string): Promise<void> {
  const safeId = sanitizeId(memberId);
  const path = `members/${safeId}`;
  try {
    await deleteDoc(doc(db, 'members', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminUpsertMemberInvite(
  adminEmail: string,
  input: {
    email: string;
    fullName: string;
    birthday: string;
    role?: MemberRole;
    adminRole?: UserPermissionRole;
    sector?: EmployeeSector;
    classification?: string;
    accountActive?: boolean;
    status?: MemberStatus;
  }
): Promise<MemberInvite> {
  const normalizedEmail = input.email.trim().toLowerCase().slice(0, 254);
  const inviteId = await hashEmailId(normalizedEmail);
  const path = `memberInvites/${inviteId}`;
  const ref = doc(db, 'memberInvites', inviteId);
  const fullName = input.fullName.trim().slice(0, 120) || 'Member';
  const birthday = sanitizeBirthday(input.birthday);
  const sector: EmployeeSector = sanitizeSector(input.sector);
  const role: MemberRole =
    input.role === 'admin' ||
    input.adminRole === 'system_admin'
      ? 'admin'
      : 'member';
  const adminRole: UserPermissionRole = sanitizePermissionRole(
    input.adminRole,
    role,
    sector
  );
  const classification = (
    input.classification || defaultClassForSector(sector)
  )
    .trim()
    .slice(0, 60);
  const accountActive =
    typeof input.accountActive === 'boolean' ? input.accountActive : true;
  const status: MemberStatus = input.status || 'approved';
  const invitedBy = adminEmail.trim().toLowerCase().slice(0, 254);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: inviteId,
        email: normalizedEmail,
        fullName,
        birthday,
        role,
        adminRole,
        sector,
        classification,
        accountActive,
        status,
        invitedBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        fullName,
        birthday,
        role,
        adminRole,
        sector,
        classification,
        accountActive,
        status,
        invitedBy,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id: inviteId,
      email: normalizedEmail,
      fullName,
      birthday,
      role,
      adminRole,
      sector,
      classification,
      accountActive,
      status,
      invitedBy,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeleteMemberInvite(inviteId: string): Promise<void> {
  const safeId = sanitizeId(inviteId);
  const path = `memberInvites/${safeId}`;
  try {
    await deleteDoc(doc(db, 'memberInvites', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Firestore Cloud Workspace Sync Helpers ---
export async function ensureUserProfileDoc(
  user: User,
  member: MemberAccount,
  fallbackSavings: UserSavingsProfile,
  fallbackBenefits: GlobalBenefitsConfig
): Promise<{
  savings: UserSavingsProfile;
  benefitsConfig: GlobalBenefitsConfig;
  existed: boolean;
}> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      const cloudBenefits = data.benefitsConfig
        ? sanitizeBenefitsConfig(data.benefitsConfig as GlobalBenefitsConfig)
        : fallbackBenefits;
      return {
        existed: true,
        savings: {
          fullName:
            typeof data.fullName === 'string' && data.fullName.trim()
              ? data.fullName
              : member.fullName || fallbackSavings.fullName || '',
          savingsTarget: Number(
            data.savingsTarget ?? fallbackSavings.savingsTarget
          ),
          accumulatedSavings: Number(
            data.accumulatedSavings ?? fallbackSavings.accumulatedSavings
          ),
          emergencyFund: Number(
            data.emergencyFund ?? fallbackSavings.emergencyFund
          ),
          monthlySavingsAllocation: Number(
            data.monthlySavingsAllocation ??
              fallbackSavings.monthlySavingsAllocation
          ),
          monthlyEmergencyAllocation: Number(
            data.monthlyEmergencyAllocation ??
              fallbackSavings.monthlyEmergencyAllocation
          ),
        },
        benefitsConfig: cloudBenefits,
      };
    }

    const initialName =
      (fallbackSavings.fullName || '').trim() ||
      member.fullName ||
      (user.displayName || 'Employee').slice(0, 120);
    const cleanBenefits = sanitizeBenefitsConfig(fallbackBenefits);

    await setDoc(ref, {
      uid: user.uid,
      email: (user.email || member.email || 'user@gmail.com')
        .toLowerCase()
        .slice(0, 254),
      displayName: (user.displayName || initialName || 'Employee').slice(
        0,
        120
      ),
      fullName: initialName.slice(0, 120),
      birthday: sanitizeBirthday(member.birthday),
      savingsTarget: clampNum(fallbackSavings.savingsTarget, 10000),
      accumulatedSavings: clampNum(fallbackSavings.accumulatedSavings, 0),
      emergencyFund: clampNum(fallbackSavings.emergencyFund, 0),
      monthlySavingsAllocation: clampNum(
        fallbackSavings.monthlySavingsAllocation,
        2000
      ),
      monthlyEmergencyAllocation: clampNum(
        fallbackSavings.monthlyEmergencyAllocation,
        1000
      ),
      benefitsConfig: cleanBenefits,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      existed: false,
      savings: {
        ...fallbackSavings,
        fullName: initialName,
      },
      benefitsConfig: cleanBenefits,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudSavingsAndBenefits(
  uid: string,
  profile: UserSavingsProfile,
  benefitsConfig: GlobalBenefitsConfig,
  birthday = ''
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: (profile.fullName || '').trim().slice(0, 120),
      birthday: sanitizeBirthday(birthday),
      savingsTarget: clampNum(profile.savingsTarget, 0),
      accumulatedSavings: clampNum(profile.accumulatedSavings, 0),
      emergencyFund: clampNum(profile.emergencyFund, 0),
      monthlySavingsAllocation: clampNum(profile.monthlySavingsAllocation, 0),
      monthlyEmergencyAllocation: clampNum(
        profile.monthlyEmergencyAllocation,
        0
      ),
      benefitsConfig: sanitizeBenefitsConfig(benefitsConfig),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function mapCloudMonthDoc(d: Record<string, any>): PayrollMonthState {
  const empType =
    d.employmentType === 'cos' || d.employmentType === 'regular'
      ? d.employmentType
      : 'job_order';
  const holidayMap: Record<number, string> = {};
  if (d.customHolidayNames && typeof d.customHolidayNames === 'object') {
    for (const [k, v] of Object.entries(d.customHolidayNames)) {
      const num = Number(k);
      if (Number.isFinite(num) && typeof v === 'string') {
        holidayMap[num] = v;
      }
    }
  }
  return {
    monthKey: String(d.monthKey),
    year: Number(d.year),
    month: Number(d.month),
    employmentType: empType,
    dailyRate: Number(d.dailyRate ?? 470),
    cosMonthlyRate: Number(d.cosMonthlyRate ?? 0),
    cosDivisorDays: Number(d.cosDivisorDays ?? 22),
    ctoUsedHours: Number(d.ctoUsedHours ?? 0),
    quincenasOtHours: Number(d.quincenasOtHours ?? 0),
    katapusanOtHours: Number(d.katapusanOtHours ?? 0),
    otHourlyRate: Number(d.otHourlyRate ?? 0),
    deductions: {
      sss: Number(d.sssDeduction ?? 0),
      philhealth: Number(d.philhealthDeduction ?? 0),
      pagibig: Number(d.pagibigDeduction ?? 0),
      loans: Number(d.loansDeduction ?? 0),
      other: Number(d.otherDeduction ?? 0),
    },
    checkedRegularDays: Array.isArray(d.checkedRegularDays)
      ? d.checkedRegularDays.map(Number)
      : [],
    checkedOtDays: Array.isArray(d.checkedOtDays)
      ? d.checkedOtDays.map(Number)
      : [],
    checkedHolidayDays: Array.isArray(d.checkedHolidayDays)
      ? d.checkedHolidayDays.map(Number)
      : [],
    customHolidayNames: holidayMap,
    paidHolidays:
      typeof d.paidHolidays === 'boolean'
        ? d.paidHolidays
        : empType === 'regular',
    gratuityEnabled: Boolean(d.gratuityEnabled),
    gratuityMonthsWorked: Number(d.gratuityMonthsWorked ?? 0),
    gratuityAmount: Number(d.gratuityAmount ?? 0),
    gratuityPayday:
      d.gratuityPayday === 'quincenas' || d.gratuityPayday === 'split'
        ? d.gratuityPayday
        : 'katapusan',
    actualQuincenasSalary: Number(d.actualQuincenasSalary ?? 0),
    actualKatapusanSalary: Number(d.actualKatapusanSalary ?? 0),
    actualQuincenasSavings: Number(d.actualQuincenasSavings ?? 0),
    actualKatapusanSavings: Number(d.actualKatapusanSavings ?? 0),
    emergencyContribution: Number(d.emergencyContribution ?? 0),
    budgetGenerated: Boolean(d.budgetGenerated),
  };
}

export async function fetchAllCloudMonths(
  uid: string
): Promise<PayrollMonthState[]> {
  const path = `users/${uid}/months`;
  try {
    const q = query(
      collection(db, 'users', uid, 'months'),
      where('userId', '==', uid),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCloudMonthDoc(d.data()))
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudMonth(
  uid: string,
  state: PayrollMonthState
): Promise<void> {
  const cleanMonthKey = sanitizeMonthKey(state.monthKey);
  const path = `users/${uid}/months/${cleanMonthKey}`;
  const ref = doc(db, 'users', uid, 'months', cleanMonthKey);
  const gratuityPayday = sanitizePayday(
    state.gratuityPayday === 'quincenas' || state.gratuityPayday === 'split'
      ? state.gratuityPayday
      : 'katapusan'
  );
  const commonMutableFields = {
    employmentType: sanitizeEmploymentType(state.employmentType),
    dailyRate: clampNum(state.dailyRate, 0),
    cosMonthlyRate: clampNum(state.cosMonthlyRate, 0),
    cosDivisorDays: clampInt(state.cosDivisorDays, 1, 31, 22),
    ctoUsedHours: clampNum(state.ctoUsedHours, 0),
    quincenasOtHours: clampNum(state.quincenasOtHours, 0),
    katapusanOtHours: clampNum(state.katapusanOtHours, 0),
    otHourlyRate: clampNum(state.otHourlyRate, 0),
    sssDeduction: clampNum(state.deductions?.sss, 0),
    philhealthDeduction: clampNum(state.deductions?.philhealth, 0),
    pagibigDeduction: clampNum(state.deductions?.pagibig, 0),
    loansDeduction: clampNum(state.deductions?.loans, 0),
    otherDeduction: clampNum(state.deductions?.other, 0),
    actualQuincenasSalary: clampNum(state.actualQuincenasSalary, 0),
    actualKatapusanSalary: clampNum(state.actualKatapusanSalary, 0),
    actualQuincenasSavings: clampNum(state.actualQuincenasSavings, 0),
    actualKatapusanSavings: clampNum(state.actualKatapusanSavings, 0),
    emergencyContribution: clampNum(state.emergencyContribution, 0),
    checkedRegularDays: (state.checkedRegularDays || [])
      .map((n) => Math.trunc(Number(n)))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 31)
      .slice(0, 31),
    checkedOtDays: (state.checkedOtDays || [])
      .map((n) => Math.trunc(Number(n)))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 31)
      .slice(0, 31),
    checkedHolidayDays: (state.checkedHolidayDays || [])
      .map((n) => Math.trunc(Number(n)))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 31)
      .slice(0, 31),
    customHolidayNames: sanitizeHolidayNamesMap(state.customHolidayNames),
    paidHolidays: Boolean(state.paidHolidays),
    gratuityEnabled: Boolean(state.gratuityEnabled),
    gratuityMonthsWorked: Math.max(
      0,
      Math.min(600, clampNum(state.gratuityMonthsWorked, 0))
    ),
    gratuityAmount: clampNum(state.gratuityAmount, 0),
    gratuityPayday,
    budgetGenerated: Boolean(state.budgetGenerated),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const [yPart, mPart] = cleanMonthKey.split('-');
      await setDoc(ref, {
        userId: uid,
        monthKey: cleanMonthKey,
        year: clampInt(state.year, 2020, 2100, Number(yPart) || 2026),
        month: clampInt(state.month, 1, 12, Number(mPart) || 1),
        ...commonMutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, commonMutableFields);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudMonth(
  uid: string,
  monthKey: string
): Promise<void> {
  const path = `users/${uid}/months/${monthKey}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'months', monthKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function makeExpenseDocId(monthKey: string, expenseId: string): string {
  const safeExp = sanitizeId(expenseId, 'exp');
  const prefix = `${monthKey}__`;
  return safeExp.startsWith(prefix)
    ? safeExp.slice(0, 128)
    : `${prefix}${safeExp}`.slice(0, 128);
}

function extractClientExpenseId(docId: string, monthKey: string): string {
  const prefix = `${monthKey}__`;
  return docId.startsWith(prefix) ? docId.slice(prefix.length) : docId;
}

export async function fetchAllCloudExpensesByMonth(
  uid: string
): Promise<Record<string, ExpenseItem[]>> {
  const path = `users/${uid}/expenses`;
  try {
    const q = query(
      collection(db, 'users', uid, 'expenses'),
      where('userId', '==', uid),
      limit(300)
    );
    const snap = await getDocs(q);
    const grouped: Record<string, ExpenseItem[]> = {};
    snap.docs.forEach((docSnap) => {
      const d = docSnap.data();
      const monthKey = String(d.monthKey || '');
      if (!monthKey) return;
      if (!grouped[monthKey]) grouped[monthKey] = [];
      grouped[monthKey].push({
        id: extractClientExpenseId(String(d.id || docSnap.id), monthKey),
        name: String(d.name || 'Expense'),
        amount: Number(d.amount ?? 0),
        frequency: d.frequency || 'monthly',
        assignedPayday: d.assignedPayday || 'split',
        category: String(d.category || 'Other'),
      });
    });
    return grouped;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncMonthExpensesToCloud(
  uid: string,
  monthKey: string,
  expenses: ExpenseItem[]
): Promise<void> {
  const path = `users/${uid}/expenses`;
  try {
    const q = query(
      collection(db, 'users', uid, 'expenses'),
      where('userId', '==', uid),
      limit(300)
    );
    const existingSnap = await getDocs(q);
    const cleanMonthKey = sanitizeMonthKey(monthKey);
    const existingMonthDocs = new Map<string, Record<string, any>>();
    existingSnap.docs.forEach((d) => {
      if (d.data().monthKey === cleanMonthKey) {
        existingMonthDocs.set(d.id, d.data());
      }
    });

    const desiredIds = new Set<string>();
    const batch = writeBatch(db);
    let opCount = 0;

    for (const exp of expenses.slice(0, 100)) {
      const docId = makeExpenseDocId(cleanMonthKey, exp.id);
      if (desiredIds.has(docId)) continue;
      desiredIds.add(docId);
      const ref = doc(db, 'users', uid, 'expenses', docId);
      const cleanName = (exp.name || '').trim().slice(0, 100) || 'Expense';
      const cleanAmount = clampNum(exp.amount, 0);
      const cleanFreq = sanitizeFrequency(exp.frequency);
      const cleanPayday = sanitizePayday(exp.assignedPayday);
      const cleanCategory =
        (exp.category || '').trim().slice(0, 50) || 'Other';

      const prev = existingMonthDocs.get(docId);
      if (!prev) {
        batch.set(ref, {
          id: docId,
          userId: uid,
          monthKey: cleanMonthKey,
          name: cleanName,
          amount: cleanAmount,
          frequency: cleanFreq,
          assignedPayday: cleanPayday,
          category: cleanCategory,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        opCount += 1;
      } else if (
        prev.name !== cleanName ||
        Number(prev.amount) !== cleanAmount ||
        prev.frequency !== cleanFreq ||
        prev.assignedPayday !== cleanPayday ||
        prev.category !== cleanCategory
      ) {
        batch.update(ref, {
          monthKey: cleanMonthKey,
          name: cleanName,
          amount: cleanAmount,
          frequency: cleanFreq,
          assignedPayday: cleanPayday,
          category: cleanCategory,
          updatedAt: serverTimestamp(),
        });
        opCount += 1;
      }
    }

    for (const existingDocId of existingMonthDocs.keys()) {
      if (!desiredIds.has(existingDocId)) {
        batch.delete(doc(db, 'users', uid, 'expenses', existingDocId));
        opCount += 1;
      }
    }

    if (opCount > 0) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAllCloudGeneratedBudgets(
  uid: string
): Promise<GeneratedBudgetRecord[]> {
  const path = `users/${uid}/generatedBudgets`;
  try {
    const q = query(
      collection(db, 'users', uid, 'generatedBudgets'),
      where('userId', '==', uid),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        const fallbackIso =
          d.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString();
        return {
          id: String(d.id || docSnap.id),
          monthKey: String(d.monthKey),
          monthLabel: String(d.monthLabel),
          scope: sanitizeScope(d.scope),
          scopeLabel: String(d.scopeLabel),
          employmentType: sanitizeEmploymentType(d.employmentType),
          dailyRate: Number(d.dailyRate ?? 0),
          quincenasDays: Number(d.quincenasDays ?? 0),
          quincenasNet: Number(d.quincenasNet ?? 0),
          quincenasExpenses: Number(d.quincenasExpenses ?? 0),
          katapusanDays: Number(d.katapusanDays ?? 0),
          katapusanNet: Number(d.katapusanNet ?? 0),
          katapusanExpenses: Number(d.katapusanExpenses ?? 0),
          wholeDays: Number(d.wholeDays ?? 0),
          wholeNet: Number(d.wholeNet ?? 0),
          wholeExpenses: Number(d.wholeExpenses ?? 0),
          grossPay: Number(d.grossPay ?? 0),
          deductions: Number(d.deductions ?? 0),
          otPay: Number(d.otPay ?? 0),
          obPay: Number(d.obPay ?? 0),
          gratuityPay: Number(d.gratuityPay ?? 0),
          savingsFund: Number(d.savingsFund ?? 0),
          emergencyFund: Number(d.emergencyFund ?? 0),
          finalRemainingBalance: Number(d.finalRemainingBalance ?? 0),
          expenseCount: Number(d.expenseCount ?? 0),
          expenseItems: Array.isArray(d.expenseItems) ? d.expenseItems : [],
          suggestedSavings: Number(d.suggestedSavings ?? 0),
          generatedAtIso: String(d.generatedAtIso || fallbackIso),
        };
      })
      .sort((a, b) => b.generatedAtIso.localeCompare(a.generatedAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudGeneratedBudget(
  uid: string,
  record: GeneratedBudgetRecord
): Promise<void> {
  const safeId = sanitizeId(record.id);
  const path = `users/${uid}/generatedBudgets/${safeId}`;
  const ref = doc(db, 'users', uid, 'generatedBudgets', safeId);
  const cleanMonthKey = sanitizeMonthKey(record.monthKey);
  const cleanScope = sanitizeScope(record.scope);
  const cleanEmpType = sanitizeEmploymentType(record.employmentType);
  const cleanExpenseItems = (record.expenseItems || [])
    .slice(0, 100)
    .map((item) => ({
      id: String(item.id || '').slice(0, 128),
      name: String(item.name || 'Expense').trim().slice(0, 100) || 'Expense',
      amount: clampNum(item.amount, 0),
      frequency: sanitizeFrequency(item.frequency),
      assignedPayday: sanitizePayday(item.assignedPayday),
      category: String(item.category || 'Other').trim().slice(0, 50) || 'Other',
    }));

  const mutableFields = {
    monthLabel:
      (String(record.monthLabel || cleanMonthKey).trim().slice(0, 60)) ||
      cleanMonthKey,
    scope: cleanScope,
    scopeLabel:
      (String(record.scopeLabel || cleanScope).trim().slice(0, 60)) ||
      cleanScope,
    employmentType: cleanEmpType,
    dailyRate: clampNum(record.dailyRate, 0),
    quincenasDays: clampInt(record.quincenasDays, 0, 15, 0),
    quincenasNet: clampNum(record.quincenasNet, 0),
    quincenasExpenses: clampNum(record.quincenasExpenses, 0),
    katapusanDays: clampInt(record.katapusanDays, 0, 16, 0),
    katapusanNet: clampNum(record.katapusanNet, 0),
    katapusanExpenses: clampNum(record.katapusanExpenses, 0),
    wholeDays: clampInt(record.wholeDays, 0, 31, 0),
    wholeNet: clampNum(record.wholeNet, 0),
    wholeExpenses: clampNum(record.wholeExpenses, 0),
    grossPay: clampNum(record.grossPay, 0),
    deductions: clampNum(record.deductions, 0),
    otPay: clampNum(record.otPay, 0),
    obPay: clampNum(record.obPay, 0),
    gratuityPay: clampNum(record.gratuityPay, 0),
    savingsFund: clampNum(record.savingsFund, 0),
    emergencyFund: clampNum(record.emergencyFund, 0),
    finalRemainingBalance: clampSignedNum(record.finalRemainingBalance, 0),
    expenseCount: clampInt(
      record.expenseCount ?? cleanExpenseItems.length,
      0,
      200,
      cleanExpenseItems.length
    ),
    expenseItems: cleanExpenseItems,
    suggestedSavings: clampNum(record.suggestedSavings, 0),
    generatedAtIso: String(
      record.generatedAtIso || new Date().toISOString()
    ).slice(0, 64),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        userId: uid,
        monthKey: cleanMonthKey,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutableFields);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudGeneratedBudget(
  uid: string,
  budgetId: string
): Promise<void> {
  const safeId = sanitizeId(budgetId);
  const path = `users/${uid}/generatedBudgets/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'generatedBudgets', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllCloudWalletTransactions(
  uid: string
): Promise<WalletTransaction[]> {
  const path = `users/${uid}/walletTransactions`;
  try {
    const q = query(
      collection(db, 'users', uid, 'walletTransactions'),
      where('userId', '==', uid),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        const fallbackIso =
          d.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString();
        return {
          id: String(d.id || docSnap.id),
          card: d.card,
          action: d.action,
          amount: Number(d.amount ?? 0),
          reason: String(d.reason || ''),
          monthKey: String(d.monthKey || ''),
          createdAtIso: String(d.createdAtIso || fallbackIso),
        };
      })
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudWalletTransaction(
  uid: string,
  tx: WalletTransaction
): Promise<void> {
  const safeId = sanitizeId(tx.id);
  const path = `users/${uid}/walletTransactions/${safeId}`;
  const ref = doc(db, 'users', uid, 'walletTransactions', safeId);
  const allowedCards = [
    'landbank_payroll',
    'bpi_savings',
    'bpi_emergency',
    'private_payroll',
    'private_savings',
    'private_emergency',
  ] as const;
  const cleanCard = (allowedCards as readonly string[]).includes(tx.card)
    ? tx.card
    : 'landbank_payroll';
  const cleanAction = tx.action === 'deposit' ? 'deposit' : 'withdraw';
  const mutableFields = {
    card: cleanCard,
    action: cleanAction,
    amount: clampNum(tx.amount, 0),
    reason: (tx.reason || '').trim().slice(0, 120) || 'Wallet entry',
    monthKey: sanitizeMonthKey(tx.monthKey),
    createdAtIso: String(tx.createdAtIso || new Date().toISOString()).slice(
      0,
      64
    ),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        userId: uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutableFields);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudWalletTransaction(
  uid: string,
  txId: string
): Promise<void> {
  const safeId = sanitizeId(txId);
  const path = `users/${uid}/walletTransactions/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'walletTransactions', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllCloudImportantEvents(
  uid: string
): Promise<ImportantEvent[]> {
  const path = `users/${uid}/events`;
  try {
    const q = query(
      collection(db, 'users', uid, 'events'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          date: String(d.date || ''),
          title: String(d.title || 'Event'),
          type: d.type,
        };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudImportantEvent(
  uid: string,
  ev: ImportantEvent
): Promise<void> {
  const safeId = sanitizeId(ev.id);
  const path = `users/${uid}/events/${safeId}`;
  const ref = doc(db, 'users', uid, 'events', safeId);
  const rawDate = String(ev.date || '').trim().slice(0, 10);
  const cleanDate = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(rawDate)
    ? rawDate
    : new Date().toISOString().slice(0, 10);
  const cleanType =
    ev.type === 'OT' || ev.type === 'OB' || ev.type === 'HOLIDAY'
      ? ev.type
      : 'OT';
  const mutableFields = {
    date: cleanDate,
    title: (ev.title || '').trim().slice(0, 80) || 'Event',
    type: cleanType,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        userId: uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutableFields);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudImportantEvent(
  uid: string,
  eventId: string
): Promise<void> {
  const safeId = sanitizeId(eventId);
  const path = `users/${uid}/events/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'events', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCloudHistory(
  uid: string
): Promise<PayrollHistoryRecord[]> {
  const path = `users/${uid}/history`;
  try {
    const q = query(
      collection(db, 'users', uid, 'history'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          monthKey: String(d.monthKey),
          label: String(d.label),
          dailyRate: Number(d.dailyRate ?? 0),
          quincenasDays: Number(d.quincenasDays ?? 0),
          katapusanDays: Number(d.katapusanDays ?? 0),
          quincenasExpected: Number(d.quincenasExpected ?? 0),
          katapusanExpected: Number(d.katapusanExpected ?? 0),
          quincenasActual: Number(d.quincenasActual ?? 0),
          katapusanActual: Number(d.katapusanActual ?? 0),
          otHours: Number(d.otHours ?? 0),
          otEarnings: Number(d.otEarnings ?? 0),
          totalDeductions: Number(d.totalDeductions ?? 0),
          totalExpenses: Number(d.totalExpenses ?? 0),
          actualSavings: Number(d.actualSavings ?? 0),
          emergencyContribution: Number(d.emergencyContribution ?? 0),
          savedAtIso:
            d.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        };
      })
      .sort((a, b) => b.savedAtIso.localeCompare(a.savedAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudHistoryRecord(
  uid: string,
  record: PayrollHistoryRecord
): Promise<void> {
  const safeId = sanitizeId(record.id);
  const path = `users/${uid}/history/${safeId}`;
  const ref = doc(db, 'users', uid, 'history', safeId);
  const cleanMonthKey = sanitizeMonthKey(record.monthKey);
  const cleanLabel =
    (record.label || '').trim().slice(0, 80) || cleanMonthKey || 'Snapshot';
  const mutableFields = {
    label: cleanLabel,
    dailyRate: clampNum(record.dailyRate, 0),
    quincenasDays: clampInt(record.quincenasDays, 0, 15, 0),
    katapusanDays: clampInt(record.katapusanDays, 0, 16, 0),
    quincenasExpected: clampNum(record.quincenasExpected, 0),
    katapusanExpected: clampNum(record.katapusanExpected, 0),
    quincenasActual: clampNum(record.quincenasActual, 0),
    katapusanActual: clampNum(record.katapusanActual, 0),
    otHours: clampNum(record.otHours, 0),
    otEarnings: clampNum(record.otEarnings, 0),
    totalDeductions: clampNum(record.totalDeductions, 0),
    totalExpenses: clampNum(record.totalExpenses, 0),
    actualSavings: clampNum(record.actualSavings, 0),
    emergencyContribution: clampNum(record.emergencyContribution, 0),
    updatedAt: serverTimestamp(),
  };
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        userId: uid,
        monthKey: cleanMonthKey,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutableFields);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudHistoryRecord(
  uid: string,
  historyId: string
): Promise<void> {
  const safeId = sanitizeId(historyId);
  const path = `users/${uid}/history/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'history', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllUserCloudData(uid: string): Promise<void> {
  const subcollections = [
    'months',
    'expenses',
    'generatedBudgets',
    'walletTransactions',
    'events',
    'history',
  ] as const;

  for (const sub of subcollections) {
    const path = `users/${uid}/${sub}`;
    try {
      const q = query(
        collection(db, 'users', uid, sub),
        where('userId', '==', uid),
        limit(300)
      );
      const snap = await getDocs(q);
      if (snap.empty) continue;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

// --- Admin-Only Member Expenses View & Edit Helpers ---
export interface MemberWorkspaceSnapshot {
  member: MemberAccount;
  profileExisted: boolean;
  savings: UserSavingsProfile;
  benefitsConfig: GlobalBenefitsConfig;
  months: PayrollMonthState[];
  expensesMap: Record<string, ExpenseItem[]>;
  generatedBudgets: GeneratedBudgetRecord[];
  events: ImportantEvent[];
}

export async function ensureMemberProfileDocForAdmin(
  member: MemberAccount,
  savingsFallback?: UserSavingsProfile,
  benefitsFallback?: GlobalBenefitsConfig
): Promise<void> {
  const safeUid = sanitizeId(member.uid);
  const path = `users/${safeUid}`;
  const ref = doc(db, 'users', safeUid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) return;
    const cleanBenefits = sanitizeBenefitsConfig(
      benefitsFallback || DEFAULT_BENEFITS_CONFIG
    );
    const fullName = (member.fullName || 'Employee').trim().slice(0, 120);
    await setDoc(ref, {
      uid: safeUid,
      email: (member.email || 'member@gmail.com').trim().toLowerCase().slice(0, 254),
      displayName: fullName,
      fullName,
      birthday: sanitizeBirthday(member.birthday),
      savingsTarget: clampNum(savingsFallback?.savingsTarget ?? 10000, 10000),
      accumulatedSavings: clampNum(savingsFallback?.accumulatedSavings ?? 0, 0),
      emergencyFund: clampNum(savingsFallback?.emergencyFund ?? 0, 0),
      monthlySavingsAllocation: clampNum(
        savingsFallback?.monthlySavingsAllocation ?? 2000,
        2000
      ),
      monthlyEmergencyAllocation: clampNum(
        savingsFallback?.monthlyEmergencyAllocation ?? 1000,
        1000
      ),
      benefitsConfig: cleanBenefits,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchMemberWorkspaceForAdmin(
  member: MemberAccount
): Promise<MemberWorkspaceSnapshot> {
  const safeUid = sanitizeId(member.uid);
  const defaultSavings: UserSavingsProfile = {
    fullName: member.fullName || '',
    savingsTarget: 10000,
    accumulatedSavings: 0,
    emergencyFund: 0,
    monthlySavingsAllocation: 2000,
    monthlyEmergencyAllocation: 1000,
  };

  let profileExisted = false;
  let savings: UserSavingsProfile = defaultSavings;
  let benefitsConfig: GlobalBenefitsConfig = DEFAULT_BENEFITS_CONFIG;

  try {
    const profileSnap = await getDoc(doc(db, 'users', safeUid));
    if (profileSnap.exists()) {
      profileExisted = true;
      const data = profileSnap.data();
      benefitsConfig = data.benefitsConfig
        ? sanitizeBenefitsConfig(data.benefitsConfig as GlobalBenefitsConfig)
        : DEFAULT_BENEFITS_CONFIG;
      savings = {
        fullName:
          typeof data.fullName === 'string' && data.fullName.trim()
            ? data.fullName
            : member.fullName || '',
        savingsTarget: Number(data.savingsTarget ?? 10000),
        accumulatedSavings: Number(data.accumulatedSavings ?? 0),
        emergencyFund: Number(data.emergencyFund ?? 0),
        monthlySavingsAllocation: Number(data.monthlySavingsAllocation ?? 2000),
        monthlyEmergencyAllocation: Number(
          data.monthlyEmergencyAllocation ?? 1000
        ),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${safeUid}`);
  }

  const [months, expensesMap, generatedBudgets, events] = await Promise.all([
    fetchAllCloudMonths(safeUid),
    fetchAllCloudExpensesByMonth(safeUid),
    fetchAllCloudGeneratedBudgets(safeUid),
    fetchAllCloudImportantEvents(safeUid),
  ]);

  return {
    member,
    profileExisted,
    savings,
    benefitsConfig,
    months,
    expensesMap,
    generatedBudgets,
    events,
  };
}

export async function saveMemberExpensesForAdmin(params: {
  member: MemberAccount;
  profileExisted: boolean;
  savings: UserSavingsProfile;
  benefitsConfig: GlobalBenefitsConfig;
  monthState: PayrollMonthState;
  monthExpenses: ExpenseItem[];
  budgetRecord?: GeneratedBudgetRecord;
}): Promise<void> {
  const {
    member,
    profileExisted,
    savings,
    benefitsConfig,
    monthState,
    monthExpenses,
    budgetRecord,
  } = params;

  if (!profileExisted) {
    await ensureMemberProfileDocForAdmin(member, savings, benefitsConfig);
  }

  await Promise.all([
    saveCloudMonth(member.uid, monthState),
    syncMonthExpensesToCloud(member.uid, monthState.monthKey, monthExpenses),
    ...(budgetRecord
      ? [saveCloudGeneratedBudget(member.uid, budgetRecord)]
      : []),
  ]);
}

