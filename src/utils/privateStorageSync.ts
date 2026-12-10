import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  DoleHolidayClassification,
  ExpenseFrequency,
  PrivateBenefitsProfile,
  PrivateEmploymentType,
  PrivateExpenseItem,
  PrivateGeneratedBudgetRecord,
  PrivateHolidayDayEntry,
  PrivatePaydayScope,
  PrivatePayrollFrequency,
  PrivatePayrollHistoryRecord,
  PrivatePayrollMonthState,
  PrivateRestDaysCount,
  PrivateThirteenthMonthRecord,
  PrivateWorkScheduleType,
  SystemPrivatePayrollConfig,
} from '../types/payroll';
import {
  DEFAULT_SYSTEM_PRIVATE_CONFIG,
  createDefaultPrivateBenefitsProfile,
  createDefaultThirteenthMonthRecord,
} from './privatePayrollEngine';
import { sanitizeId } from './storageSync';

const BASE_PREFIX = 'sweldoflow_priv_v1';

function prefixFor(uid: string | null): string {
  const safe = uid ? uid.replace(/[^a-zA-Z0-9_\-]/g, '_') : 'anon';
  return `${BASE_PREFIX}_u_${safe}`;
}

function clampNum(val: unknown, fallback = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.min(10000000, num);
}

function clampSignedNum(val: unknown, fallback = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(-10000000, Math.min(10000000, num));
}

function clampInt(
  val: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const num = Math.trunc(Number(val));
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function sanitizeMonthKey(raw: string): string {
  const trimmed = (raw || '').trim();
  if (/^[0-9]{4}-[0-9]{2}$/.test(trimmed)) return trimmed;
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function sanitizeYearKey(raw: number | string): string {
  const str = String(raw || '').trim();
  if (/^[0-9]{4}$/.test(str)) return str;
  return String(new Date().getFullYear());
}

function sanitizePrivEmpType(raw: unknown): PrivateEmploymentType {
  if (raw === 'daily_paid' || raw === 'hourly_paid') return raw;
  return 'monthly_paid';
}

function sanitizeScheduleType(raw: unknown): PrivateWorkScheduleType {
  if (raw === '6_days' || raw === 'custom') return raw;
  return '5_days';
}

function sanitizeFrequencyType(raw: unknown): PrivatePayrollFrequency {
  if (raw === 'weekly' || raw === 'every_15_days' || raw === 'monthly') {
    return raw;
  }
  return 'quincenas_katapusan';
}

function sanitizePaydayScope(raw: unknown): PrivatePaydayScope {
  if (
    raw === 'first_payday' ||
    raw === 'second_payday' ||
    raw === 'thirteenth_month'
  ) {
    return raw;
  }
  return 'monthly_budget';
}

function sanitizeExpenseFreq(raw: unknown): ExpenseFrequency {
  if (raw === 'daily' || raw === 'weekly' || raw === 'quincenal') return raw;
  return 'monthly';
}

function sanitizeDayArr(arr: unknown): number[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((n) => Math.trunc(Number(n)))
    .filter((n) => Number.isFinite(n) && n >= 1 && n <= 31)
    .slice(0, 31);
}

function sanitizeDowArr(arr: unknown, fallback: number[]): number[] {
  if (!Array.isArray(arr)) return fallback;
  const clean = arr
    .map((n) => Math.trunc(Number(n)))
    .filter((n) => Number.isFinite(n) && n >= 0 && n <= 6)
    .slice(0, 7);
  return clean;
}

// --- Local Storage Helpers (UID Scoped) ---
export function loadLocalPrivateConfig(): SystemPrivatePayrollConfig {
  try {
    const raw = localStorage.getItem(`${BASE_PREFIX}_sys_config`);
    return raw
      ? { ...DEFAULT_SYSTEM_PRIVATE_CONFIG, ...(JSON.parse(raw) as SystemPrivatePayrollConfig) }
      : DEFAULT_SYSTEM_PRIVATE_CONFIG;
  } catch {
    return DEFAULT_SYSTEM_PRIVATE_CONFIG;
  }
}

export function saveLocalPrivateConfig(cfg: SystemPrivatePayrollConfig): void {
  try {
    localStorage.setItem(`${BASE_PREFIX}_sys_config`, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function loadLocalPrivateMonth(
  uid: string,
  monthKey: string
): PrivatePayrollMonthState | null {
  try {
    const raw = localStorage.getItem(`${prefixFor(uid)}_month_${monthKey}`);
    return raw ? (JSON.parse(raw) as PrivatePayrollMonthState) : null;
  } catch {
    return null;
  }
}

export function saveLocalPrivateMonth(
  uid: string,
  state: PrivatePayrollMonthState
): void {
  try {
    localStorage.setItem(
      `${prefixFor(uid)}_month_${state.monthKey}`,
      JSON.stringify(state)
    );
  } catch {
    // ignore
  }
}

export function loadLocalPrivateHolidayLog(
  uid: string,
  monthKey: string
): PrivateHolidayDayEntry[] | null {
  try {
    const raw = localStorage.getItem(`${prefixFor(uid)}_holidays_${monthKey}`);
    return raw ? (JSON.parse(raw) as PrivateHolidayDayEntry[]) : null;
  } catch {
    return null;
  }
}

export function saveLocalPrivateHolidayLog(
  uid: string,
  monthKey: string,
  entries: PrivateHolidayDayEntry[]
): void {
  try {
    localStorage.setItem(
      `${prefixFor(uid)}_holidays_${monthKey}`,
      JSON.stringify(entries)
    );
  } catch {
    // ignore
  }
}

export function loadLocalPrivateThirteenth(
  uid: string,
  year: number
): PrivateThirteenthMonthRecord | null {
  try {
    const raw = localStorage.getItem(`${prefixFor(uid)}_13th_${year}`);
    return raw ? (JSON.parse(raw) as PrivateThirteenthMonthRecord) : null;
  } catch {
    return null;
  }
}

export function saveLocalPrivateThirteenth(
  uid: string,
  record: PrivateThirteenthMonthRecord
): void {
  try {
    localStorage.setItem(
      `${prefixFor(uid)}_13th_${record.year}`,
      JSON.stringify(record)
    );
  } catch {
    // ignore
  }
}

export function loadLocalPrivateBenefits(
  uid: string
): PrivateBenefitsProfile | null {
  try {
    const raw = localStorage.getItem(`${prefixFor(uid)}_benefits`);
    return raw ? (JSON.parse(raw) as PrivateBenefitsProfile) : null;
  } catch {
    return null;
  }
}

export function saveLocalPrivateBenefits(
  uid: string,
  profile: PrivateBenefitsProfile
): void {
  try {
    localStorage.setItem(`${prefixFor(uid)}_benefits`, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function loadLocalPrivateExpenses(
  uid: string,
  monthKey: string
): PrivateExpenseItem[] | null {
  try {
    const raw = localStorage.getItem(`${prefixFor(uid)}_exp_${monthKey}`);
    return raw ? (JSON.parse(raw) as PrivateExpenseItem[]) : null;
  } catch {
    return null;
  }
}

export function saveLocalPrivateExpenses(
  uid: string,
  monthKey: string,
  list: PrivateExpenseItem[]
): void {
  try {
    localStorage.setItem(
      `${prefixFor(uid)}_exp_${monthKey}`,
      JSON.stringify(list)
    );
  } catch {
    // ignore
  }
}

export function loadLocalPrivateGeneratedBudgets(
  uid: string
): PrivateGeneratedBudgetRecord[] {
  try {
    const raw = localStorage.getItem(`${prefixFor(uid)}_budgets`);
    return raw ? (JSON.parse(raw) as PrivateGeneratedBudgetRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalPrivateGeneratedBudgets(
  uid: string,
  list: PrivateGeneratedBudgetRecord[]
): void {
  try {
    localStorage.setItem(`${prefixFor(uid)}_budgets`, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function loadLocalPrivateHistory(
  uid: string
): PrivatePayrollHistoryRecord[] {
  try {
    const raw = localStorage.getItem(`${prefixFor(uid)}_history`);
    return raw ? (JSON.parse(raw) as PrivatePayrollHistoryRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalPrivateHistory(
  uid: string,
  list: PrivatePayrollHistoryRecord[]
): void {
  try {
    localStorage.setItem(`${prefixFor(uid)}_history`, JSON.stringify(list));
  } catch {
    // ignore
  }
}

// --- Firestore System Private Payroll Config ---
export async function fetchSystemPrivatePayrollConfig(): Promise<SystemPrivatePayrollConfig> {
  const path = 'systemConfig/privatePayrollConfig';
  try {
    const snap = await getDoc(doc(db, 'systemConfig', 'privatePayrollConfig'));
    if (!snap.exists()) return DEFAULT_SYSTEM_PRIVATE_CONFIG;
    const d = snap.data();
    return {
      effectiveDate: String(
        d.effectiveDate || DEFAULT_SYSTEM_PRIVATE_CONFIG.effectiveDate
      ),
      updatedBy: String(d.updatedBy || ''),
      sss: { ...DEFAULT_SYSTEM_PRIVATE_CONFIG.sss, ...(d.sss || {}) },
      philhealth: {
        ...DEFAULT_SYSTEM_PRIVATE_CONFIG.philhealth,
        ...(d.philhealth || {}),
      },
      pagibig: {
        ...DEFAULT_SYSTEM_PRIVATE_CONFIG.pagibig,
        ...(d.pagibig || {}),
      },
      taxBracketsMonthly: Array.isArray(d.taxBracketsMonthly)
        ? d.taxBracketsMonthly
        : DEFAULT_SYSTEM_PRIVATE_CONFIG.taxBracketsMonthly,
      holidayPolicy: {
        ...DEFAULT_SYSTEM_PRIVATE_CONFIG.holidayPolicy,
        ...(d.holidayPolicy || {}),
      },
      thirteenthMonthRules: {
        ...DEFAULT_SYSTEM_PRIVATE_CONFIG.thirteenthMonthRules,
        ...(d.thirteenthMonthRules || {}),
      },
      defaultCompanyName: String(d.defaultCompanyName || ''),
      defaultDailyScheduleDays: Number(d.defaultDailyScheduleDays ?? 22),
      customHolidayOverrides: Array.isArray(d.customHolidayOverrides)
        ? d.customHolidayOverrides
        : [],
    };
  } catch {
    return DEFAULT_SYSTEM_PRIVATE_CONFIG;
  }
}

export async function saveSystemPrivatePayrollConfig(
  cfg: SystemPrivatePayrollConfig,
  adminEmail: string
): Promise<void> {
  const path = 'systemConfig/privatePayrollConfig';
  const ref = doc(db, 'systemConfig', 'privatePayrollConfig');
  const effDate = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(cfg.effectiveDate)
    ? cfg.effectiveDate
    : new Date().toISOString().slice(0, 10);

  const mutable = {
    effectiveDate: effDate,
    updatedBy: (adminEmail || cfg.updatedBy || 'Admin').slice(0, 254),
    sss: cfg.sss,
    philhealth: cfg.philhealth,
    pagibig: cfg.pagibig,
    taxBracketsMonthly: (cfg.taxBracketsMonthly || []).slice(0, 20),
    holidayPolicy: cfg.holidayPolicy,
    thirteenthMonthRules: cfg.thirteenthMonthRules,
    defaultCompanyName: (cfg.defaultCompanyName || '').slice(0, 120),
    defaultDailyScheduleDays: clampInt(cfg.defaultDailyScheduleDays, 1, 31, 22),
    customHolidayOverrides: (cfg.customHolidayOverrides || []).slice(0, 100),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: 'privatePayrollConfig',
        ...mutable,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutable);
    }
    saveLocalPrivateConfig(cfg);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Firestore Private Months ---
export async function fetchAllCloudPrivateMonths(
  uid: string
): Promise<PrivatePayrollMonthState[]> {
  const path = `users/${uid}/privateMonths`;
  try {
    const q = query(
      collection(db, 'users', uid, 'privateMonths'),
      where('userId', '==', uid),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        const otMap: Record<number, number> = {};
        if (d.overtimeHoursByDay && typeof d.overtimeHoursByDay === 'object') {
          Object.entries(d.overtimeHoursByDay).forEach(([k, v]) => {
            const num = Number(k);
            if (Number.isFinite(num)) otMap[num] = clampNum(v, 0);
          });
        }
        return {
          monthKey: String(d.monthKey),
          year: Number(d.year),
          month: Number(d.month),
          companyName: String(d.companyName || ''),
          employeeName: String(d.employeeName || ''),
          monthlyBasicSalary: Number(d.monthlyBasicSalary ?? 0),
          dailyRate: Number(d.dailyRate ?? 0),
          hourlyRate: Number(d.hourlyRate ?? 0),
          employmentType: sanitizePrivEmpType(d.employmentType),
          workScheduleType: sanitizeScheduleType(d.workScheduleType),
          workDaysOfWeek: sanitizeDowArr(d.workDaysOfWeek, [1, 2, 3, 4, 5]),
          restDaysPerWeek: clampInt(
            d.restDaysPerWeek,
            1,
            3,
            2
          ) as PrivateRestDaysCount,
          restDaysOfWeek: sanitizeDowArr(d.restDaysOfWeek, [0, 6]),
          deductRestDaysForMonthlyPaid: Boolean(d.deductRestDaysForMonthlyPaid),
          paidRestDayForDailyPaid: Boolean(d.paidRestDayForDailyPaid),
          payrollFrequency: sanitizeFrequencyType(d.payrollFrequency),
          workedDays: sanitizeDayArr(d.workedDays),
          restDays: sanitizeDayArr(d.restDays),
          absentDays: sanitizeDayArr(d.absentDays),
          paidLeaveDays: sanitizeDayArr(d.paidLeaveDays),
          unpaidLeaveDays: sanitizeDayArr(d.unpaidLeaveDays),
          holidayDays: sanitizeDayArr(d.holidayDays),
          overtimeHoursByDay: otMap,
          regularOvertimeHours: Number(d.regularOvertimeHours ?? 0),
          restDayHoursWorked: Number(d.restDayHoursWorked ?? 0),
          nsdHours: Number(d.nsdHours ?? 0),
          otherAllowances: Number(d.otherAllowances ?? 0),
          incentivesBonuses: Number(d.incentivesBonuses ?? 0),
          autoComputeStatutory:
            typeof d.autoComputeStatutory === 'boolean'
              ? d.autoComputeStatutory
              : true,
          manualSssEmployee: Number(d.manualSssEmployee ?? 0),
          manualPhilhealthEmployee: Number(d.manualPhilhealthEmployee ?? 0),
          manualPagibigEmployee: Number(d.manualPagibigEmployee ?? 0),
          manualWithholdingTax: Number(d.manualWithholdingTax ?? 0),
          cashAdvance: Number(d.cashAdvance ?? 0),
          companyLoan: Number(d.companyLoan ?? 0),
          otherDeductions: Number(d.otherDeductions ?? 0),
          actualFirstPaydaySalary: Number(d.actualFirstPaydaySalary ?? 0),
          actualSecondPaydaySalary: Number(d.actualSecondPaydaySalary ?? 0),
          actualSavingsDeposit: Number(d.actualSavingsDeposit ?? 0),
          actualEmergencyDeposit: Number(d.actualEmergencyDeposit ?? 0),
          budgetGenerated: Boolean(d.budgetGenerated),
        } as PrivatePayrollMonthState;
      })
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudPrivateMonth(
  uid: string,
  state: PrivatePayrollMonthState
): Promise<void> {
  const cleanKey = sanitizeMonthKey(state.monthKey);
  const path = `users/${uid}/privateMonths/${cleanKey}`;
  const ref = doc(db, 'users', uid, 'privateMonths', cleanKey);

  const otMap: Record<string, number> = {};
  Object.entries(state.overtimeHoursByDay || {})
    .slice(0, 31)
    .forEach(([k, v]) => {
      const val = clampNum(v, 0);
      if (val > 0) otMap[String(k).slice(0, 4)] = val;
    });

  const mutable = {
    companyName: (state.companyName || '').trim().slice(0, 120),
    employeeName: (state.employeeName || '').trim().slice(0, 120),
    monthlyBasicSalary: clampNum(state.monthlyBasicSalary, 0),
    dailyRate: clampNum(state.dailyRate, 0),
    hourlyRate: clampNum(state.hourlyRate, 0),
    employmentType: sanitizePrivEmpType(state.employmentType),
    workScheduleType: sanitizeScheduleType(state.workScheduleType),
    workDaysOfWeek: sanitizeDowArr(state.workDaysOfWeek, [1, 2, 3, 4, 5]),
    restDaysPerWeek: clampInt(state.restDaysPerWeek, 1, 3, 2),
    restDaysOfWeek: sanitizeDowArr(state.restDaysOfWeek, [0, 6]),
    deductRestDaysForMonthlyPaid: Boolean(state.deductRestDaysForMonthlyPaid),
    paidRestDayForDailyPaid: Boolean(state.paidRestDayForDailyPaid),
    payrollFrequency: sanitizeFrequencyType(state.payrollFrequency),
    workedDays: sanitizeDayArr(state.workedDays),
    restDays: sanitizeDayArr(state.restDays),
    absentDays: sanitizeDayArr(state.absentDays),
    paidLeaveDays: sanitizeDayArr(state.paidLeaveDays),
    unpaidLeaveDays: sanitizeDayArr(state.unpaidLeaveDays),
    holidayDays: sanitizeDayArr(state.holidayDays),
    overtimeHoursByDay: otMap,
    regularOvertimeHours: clampNum(state.regularOvertimeHours, 0),
    restDayHoursWorked: clampNum(state.restDayHoursWorked, 0),
    nsdHours: clampNum(state.nsdHours, 0),
    otherAllowances: clampNum(state.otherAllowances, 0),
    incentivesBonuses: clampNum(state.incentivesBonuses, 0),
    autoComputeStatutory: Boolean(state.autoComputeStatutory),
    manualSssEmployee: clampNum(state.manualSssEmployee, 0),
    manualPhilhealthEmployee: clampNum(state.manualPhilhealthEmployee, 0),
    manualPagibigEmployee: clampNum(state.manualPagibigEmployee, 0),
    manualWithholdingTax: clampNum(state.manualWithholdingTax, 0),
    cashAdvance: clampNum(state.cashAdvance, 0),
    companyLoan: clampNum(state.companyLoan, 0),
    otherDeductions: clampNum(state.otherDeductions, 0),
    actualFirstPaydaySalary: clampNum(state.actualFirstPaydaySalary, 0),
    actualSecondPaydaySalary: clampNum(state.actualSecondPaydaySalary, 0),
    actualSavingsDeposit: clampNum(state.actualSavingsDeposit, 0),
    actualEmergencyDeposit: clampNum(state.actualEmergencyDeposit, 0),
    budgetGenerated: Boolean(state.budgetGenerated),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const [yStr, mStr] = cleanKey.split('-');
      await setDoc(ref, {
        userId: uid,
        monthKey: cleanKey,
        year: clampInt(state.year, 2020, 2100, Number(yStr) || 2026),
        month: clampInt(state.month, 1, 12, Number(mStr) || 1),
        ...mutable,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutable);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Firestore Private Holiday Logs ---
export async function fetchAllCloudPrivateHolidayLogs(
  uid: string
): Promise<Record<string, PrivateHolidayDayEntry[]>> {
  const path = `users/${uid}/privateHolidayLogs`;
  try {
    const q = query(
      collection(db, 'users', uid, 'privateHolidayLogs'),
      where('userId', '==', uid),
      limit(60)
    );
    const snap = await getDocs(q);
    const out: Record<string, PrivateHolidayDayEntry[]> = {};
    snap.docs.forEach((docSnap) => {
      const d = docSnap.data();
      const key = String(d.monthKey || docSnap.id);
      if (Array.isArray(d.entries)) {
        out[key] = d.entries.map((e: Record<string, any>) => ({
          date: String(e.date || ''),
          day: Number(e.day ?? 1),
          holidayName: String(e.holidayName || 'Holiday'),
          classification: (e.classification ||
            'regular_holiday') as DoleHolidayClassification,
          attended: Boolean(e.attended),
          isRestDay: Boolean(e.isRestDay),
          eligibleIfUnworked:
            typeof e.eligibleIfUnworked === 'boolean'
              ? e.eligibleIfUnworked
              : true,
          hoursWorked: Number(e.hoursWorked ?? 8),
          overtimeHours: Number(e.overtimeHours ?? 0),
          nsdHours: Number(e.nsdHours ?? 0),
          paydayAssignment:
            e.paydayAssignment === 'first_payday' ||
            e.paydayAssignment === 'second_payday'
              ? e.paydayAssignment
              : 'split',
          companyOverridePercent:
            typeof e.companyOverridePercent === 'number'
              ? e.companyOverridePercent
              : undefined,
        }));
      }
    });
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudPrivateHolidayLog(
  uid: string,
  monthKey: string,
  entries: PrivateHolidayDayEntry[]
): Promise<void> {
  const cleanKey = sanitizeMonthKey(monthKey);
  const path = `users/${uid}/privateHolidayLogs/${cleanKey}`;
  const ref = doc(db, 'users', uid, 'privateHolidayLogs', cleanKey);
  const cleanEntries = (entries || []).slice(0, 31).map((e) => ({
    date: String(e.date || '').slice(0, 10),
    day: clampInt(e.day, 1, 31, 1),
    holidayName: String(e.holidayName || 'Holiday').slice(0, 80),
    classification: e.classification,
    attended: Boolean(e.attended),
    isRestDay: Boolean(e.isRestDay),
    eligibleIfUnworked: Boolean(e.eligibleIfUnworked),
    hoursWorked: clampNum(e.hoursWorked, 8),
    overtimeHours: clampNum(e.overtimeHours, 0),
    nsdHours: clampNum(e.nsdHours, 0),
    paydayAssignment: e.paydayAssignment || 'first_payday',
    ...(typeof e.companyOverridePercent === 'number'
      ? { companyOverridePercent: clampNum(e.companyOverridePercent, 100) }
      : {}),
  }));

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        userId: uid,
        monthKey: cleanKey,
        entries: cleanEntries,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        entries: cleanEntries,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Firestore 13th Month Pay & Budget ---
export async function fetchCloudPrivateThirteenthMonth(
  uid: string,
  year: number
): Promise<PrivateThirteenthMonthRecord | null> {
  const yearKey = sanitizeYearKey(year);
  const path = `users/${uid}/privateThirteenthMonth/${yearKey}`;
  try {
    const snap = await getDoc(
      doc(db, 'users', uid, 'privateThirteenthMonth', yearKey)
    );
    if (!snap.exists()) return null;
    const d = snap.data();
    const def = createDefaultThirteenthMonthRecord(year);
    return {
      year: Number(d.year ?? year),
      hireDate: String(d.hireDate || ''),
      separationDate: String(d.separationDate || ''),
      previouslyReceivedAmount: Number(d.previouslyReceivedAmount ?? 0),
      paymentStatus:
        d.paymentStatus === 'partially_received' ||
        d.paymentStatus === 'fully_received'
          ? d.paymentStatus
          : 'not_yet_received',
      rows: Array.isArray(d.rows) && d.rows.length === 12 ? d.rows : def.rows,
      budgetAllocations: {
        ...def.budgetAllocations,
        ...(d.budgetAllocations || {}),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudPrivateThirteenthMonth(
  uid: string,
  record: PrivateThirteenthMonthRecord
): Promise<void> {
  const yearKey = sanitizeYearKey(record.year);
  const path = `users/${uid}/privateThirteenthMonth/${yearKey}`;
  const ref = doc(db, 'users', uid, 'privateThirteenthMonth', yearKey);
  const mutable = {
    hireDate: String(record.hireDate || '').slice(0, 10),
    separationDate: String(record.separationDate || '').slice(0, 10),
    previouslyReceivedAmount: clampNum(record.previouslyReceivedAmount, 0),
    paymentStatus: record.paymentStatus || 'not_yet_received',
    rows: (record.rows || []).slice(0, 12),
    budgetAllocations: record.budgetAllocations,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        userId: uid,
        yearKey,
        year: clampInt(record.year, 2020, 2100, new Date().getFullYear()),
        ...mutable,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutable);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Firestore Private Benefits Profile ---
export async function fetchCloudPrivateBenefits(
  uid: string
): Promise<PrivateBenefitsProfile> {
  const path = `users/${uid}/privateBenefits/default`;
  try {
    const snap = await getDoc(
      doc(db, 'users', uid, 'privateBenefits', 'default')
    );
    if (!snap.exists()) return createDefaultPrivateBenefitsProfile();
    const d = snap.data();
    return {
      sssNumberLabel: String(d.sssNumberLabel || ''),
      philhealthNumberLabel: String(d.philhealthNumberLabel || ''),
      pagibigNumberLabel: String(d.pagibigNumberLabel || ''),
      vacationLeaveTotal: Number(d.vacationLeaveTotal ?? 10),
      vacationLeaveUsed: Number(d.vacationLeaveUsed ?? 0),
      sickLeaveTotal: Number(d.sickLeaveTotal ?? 10),
      sickLeaveUsed: Number(d.sickLeaveUsed ?? 0),
      emergencyLeaveTotal: Number(d.emergencyLeaveTotal ?? 3),
      emergencyLeaveUsed: Number(d.emergencyLeaveUsed ?? 0),
      companyItems: Array.isArray(d.companyItems) ? d.companyItems : [],
      payrollBankId: typeof d.payrollBankId === 'string' ? d.payrollBankId : 'bdo',
      payrollBankName: typeof d.payrollBankName === 'string' ? d.payrollBankName : '',
      payrollBankLast4: typeof d.payrollBankLast4 === 'string' ? d.payrollBankLast4 : '',
      savingsBankId: typeof d.savingsBankId === 'string' ? d.savingsBankId : 'bpi',
      savingsBankName: typeof d.savingsBankName === 'string' ? d.savingsBankName : '',
      savingsBankLast4: typeof d.savingsBankLast4 === 'string' ? d.savingsBankLast4 : '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudPrivateBenefits(
  uid: string,
  profile: PrivateBenefitsProfile
): Promise<void> {
  const path = `users/${uid}/privateBenefits/default`;
  const ref = doc(db, 'users', uid, 'privateBenefits', 'default');
  const mutable = {
    sssNumberLabel: String(profile.sssNumberLabel || '').slice(0, 40),
    philhealthNumberLabel: String(profile.philhealthNumberLabel || '').slice(
      0,
      40
    ),
    pagibigNumberLabel: String(profile.pagibigNumberLabel || '').slice(0, 40),
    vacationLeaveTotal: clampNum(profile.vacationLeaveTotal, 0),
    vacationLeaveUsed: clampNum(profile.vacationLeaveUsed, 0),
    sickLeaveTotal: clampNum(profile.sickLeaveTotal, 0),
    sickLeaveUsed: clampNum(profile.sickLeaveUsed, 0),
    emergencyLeaveTotal: clampNum(profile.emergencyLeaveTotal, 0),
    emergencyLeaveUsed: clampNum(profile.emergencyLeaveUsed, 0),
    companyItems: (profile.companyItems || []).slice(0, 50),
    payrollBankId: String(profile.payrollBankId || 'bdo').slice(0, 40),
    payrollBankName: String(profile.payrollBankName || '').slice(0, 40),
    payrollBankLast4: String(profile.payrollBankLast4 || '').replace(/[^0-9]/g, '').slice(0, 4),
    savingsBankId: String(profile.savingsBankId || 'bpi').slice(0, 40),
    savingsBankName: String(profile.savingsBankName || '').slice(0, 40),
    savingsBankLast4: String(profile.savingsBankLast4 || '').replace(/[^0-9]/g, '').slice(0, 4),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: 'default',
        userId: uid,
        ...mutable,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutable);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Firestore Private Expenses ---
export async function fetchAllCloudPrivateExpensesByMonth(
  uid: string
): Promise<Record<string, PrivateExpenseItem[]>> {
  const path = `users/${uid}/privateExpenses`;
  try {
    const q = query(
      collection(db, 'users', uid, 'privateExpenses'),
      where('userId', '==', uid),
      limit(300)
    );
    const snap = await getDocs(q);
    const grouped: Record<string, PrivateExpenseItem[]> = {};
    snap.docs.forEach((docSnap) => {
      const d = docSnap.data();
      const monthKey = String(d.monthKey || '');
      if (!monthKey) return;
      const prefix = `${monthKey}__`;
      const rawId = String(d.id || docSnap.id);
      const clientId = rawId.startsWith(prefix)
        ? rawId.slice(prefix.length)
        : rawId;
      if (!grouped[monthKey]) grouped[monthKey] = [];
      grouped[monthKey].push({
        id: clientId,
        monthKey,
        name: String(d.name || 'Expense'),
        amount: Number(d.amount ?? 0),
        frequency: sanitizeExpenseFreq(d.frequency),
        assignedPayday: sanitizePaydayScope(d.assignedPayday),
        category: String(d.category || 'Other Expenses'),
      });
    });
    return grouped;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncPrivateMonthExpensesToCloud(
  uid: string,
  monthKey: string,
  expenses: PrivateExpenseItem[]
): Promise<void> {
  const path = `users/${uid}/privateExpenses`;
  try {
    const q = query(
      collection(db, 'users', uid, 'privateExpenses'),
      where('userId', '==', uid),
      limit(300)
    );
    const existingSnap = await getDocs(q);
    const cleanKey = sanitizeMonthKey(monthKey);
    const existingDocs = new Map<string, Record<string, any>>();
    existingSnap.docs.forEach((d) => {
      if (d.data().monthKey === cleanKey) existingDocs.set(d.id, d.data());
    });

    const desiredIds = new Set<string>();
    const batch = writeBatch(db);
    let ops = 0;

    for (const exp of expenses.slice(0, 100)) {
      const safeExp = sanitizeId(exp.id, 'pexp');
      const docId = safeExp.startsWith(`${cleanKey}__`)
        ? safeExp.slice(0, 128)
        : `${cleanKey}__${safeExp}`.slice(0, 128);
      if (desiredIds.has(docId)) continue;
      desiredIds.add(docId);
      const ref = doc(db, 'users', uid, 'privateExpenses', docId);
      const cleanName = (exp.name || '').trim().slice(0, 100) || 'Expense';
      const cleanAmt = clampNum(exp.amount, 0);
      const cleanFreq = sanitizeExpenseFreq(exp.frequency);
      const cleanScope = sanitizePaydayScope(exp.assignedPayday);
      const cleanCat =
        (exp.category || '').trim().slice(0, 50) || 'Other Expenses';

      const prev = existingDocs.get(docId);
      if (!prev) {
        batch.set(ref, {
          id: docId,
          userId: uid,
          monthKey: cleanKey,
          name: cleanName,
          amount: cleanAmt,
          frequency: cleanFreq,
          assignedPayday: cleanScope,
          category: cleanCat,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        ops += 1;
      } else if (
        prev.name !== cleanName ||
        Number(prev.amount) !== cleanAmt ||
        prev.frequency !== cleanFreq ||
        prev.assignedPayday !== cleanScope ||
        prev.category !== cleanCat
      ) {
        batch.update(ref, {
          monthKey: cleanKey,
          name: cleanName,
          amount: cleanAmt,
          frequency: cleanFreq,
          assignedPayday: cleanScope,
          category: cleanCat,
          updatedAt: serverTimestamp(),
        });
        ops += 1;
      }
    }

    for (const existingDocId of existingDocs.keys()) {
      if (!desiredIds.has(existingDocId)) {
        batch.delete(doc(db, 'users', uid, 'privateExpenses', existingDocId));
        ops += 1;
      }
    }

    if (ops > 0) await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Firestore Private Generated Budgets & History ---
export async function fetchAllCloudPrivateGeneratedBudgets(
  uid: string
): Promise<PrivateGeneratedBudgetRecord[]> {
  const path = `users/${uid}/privateGeneratedBudgets`;
  try {
    const q = query(
      collection(db, 'users', uid, 'privateGeneratedBudgets'),
      where('userId', '==', uid),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          monthKey: String(d.monthKey || ''),
          monthLabel: String(d.monthLabel || ''),
          scope: sanitizePaydayScope(d.scope),
          scopeLabel: String(d.scopeLabel || ''),
          grossSalary: Number(d.grossSalary ?? 0),
          estimatedNetSalary: Number(d.estimatedNetSalary ?? 0),
          actualTakeHomePay: Number(d.actualTakeHomePay ?? 0),
          totalDeductions: Number(d.totalDeductions ?? 0),
          totalExpenses: Number(d.totalExpenses ?? 0),
          reservedSavings: Number(d.reservedSavings ?? 0),
          reservedEmergency: Number(d.reservedEmergency ?? 0),
          remainingBalance: Number(d.remainingBalance ?? 0),
          expenseItems: Array.isArray(d.expenseItems) ? d.expenseItems : [],
          generatedAtIso: String(
            d.generatedAtIso || new Date().toISOString()
          ),
        } as PrivateGeneratedBudgetRecord;
      })
      .sort((a, b) => b.generatedAtIso.localeCompare(a.generatedAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudPrivateGeneratedBudget(
  uid: string,
  rec: PrivateGeneratedBudgetRecord
): Promise<void> {
  const safeId = sanitizeId(rec.id, 'pbud');
  const path = `users/${uid}/privateGeneratedBudgets/${safeId}`;
  const ref = doc(db, 'users', uid, 'privateGeneratedBudgets', safeId);
  const cleanKey = sanitizeMonthKey(rec.monthKey);
  const mutable = {
    monthLabel: (rec.monthLabel || cleanKey).slice(0, 60),
    scope: sanitizePaydayScope(rec.scope),
    scopeLabel: (rec.scopeLabel || rec.scope).slice(0, 60),
    grossSalary: clampNum(rec.grossSalary, 0),
    estimatedNetSalary: clampNum(rec.estimatedNetSalary, 0),
    actualTakeHomePay: clampNum(rec.actualTakeHomePay, 0),
    totalDeductions: clampNum(rec.totalDeductions, 0),
    totalExpenses: clampNum(rec.totalExpenses, 0),
    reservedSavings: clampNum(rec.reservedSavings, 0),
    reservedEmergency: clampNum(rec.reservedEmergency, 0),
    remainingBalance: clampSignedNum(rec.remainingBalance, 0),
    expenseItems: (rec.expenseItems || []).slice(0, 100),
    generatedAtIso: String(
      rec.generatedAtIso || new Date().toISOString()
    ).slice(0, 64),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        userId: uid,
        monthKey: cleanKey,
        ...mutable,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutable);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudPrivateGeneratedBudget(
  uid: string,
  budgetId: string
): Promise<void> {
  const safeId = sanitizeId(budgetId);
  const path = `users/${uid}/privateGeneratedBudgets/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'privateGeneratedBudgets', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllCloudPrivateHistory(
  uid: string
): Promise<PrivatePayrollHistoryRecord[]> {
  const path = `users/${uid}/privateHistory`;
  try {
    const q = query(
      collection(db, 'users', uid, 'privateHistory'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          monthKey: String(d.monthKey || ''),
          label: String(d.label || ''),
          employmentType: sanitizePrivEmpType(d.employmentType),
          monthlyBasicSalary: Number(d.monthlyBasicSalary ?? 0),
          grossSalary: Number(d.grossSalary ?? 0),
          overtimeEarnings: Number(d.overtimeEarnings ?? 0),
          holidayPay: Number(d.holidayPay ?? 0),
          totalEmployeeDeductions: Number(d.totalEmployeeDeductions ?? 0),
          estimatedNetSalary: Number(d.estimatedNetSalary ?? 0),
          actualTakeHomePay: Number(d.actualTakeHomePay ?? 0),
          totalExpenses: Number(d.totalExpenses ?? 0),
          savingsAllocated: Number(d.savingsAllocated ?? 0),
          savedAtIso: String(d.savedAtIso || new Date().toISOString()),
        } as PrivatePayrollHistoryRecord;
      })
      .sort((a, b) => b.savedAtIso.localeCompare(a.savedAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudPrivateHistory(
  uid: string,
  rec: PrivatePayrollHistoryRecord
): Promise<void> {
  const safeId = sanitizeId(rec.id, 'phist');
  const path = `users/${uid}/privateHistory/${safeId}`;
  const ref = doc(db, 'users', uid, 'privateHistory', safeId);
  const cleanKey = sanitizeMonthKey(rec.monthKey);
  const mutable = {
    label: (rec.label || cleanKey).slice(0, 80),
    employmentType: sanitizePrivEmpType(rec.employmentType),
    monthlyBasicSalary: clampNum(rec.monthlyBasicSalary, 0),
    grossSalary: clampNum(rec.grossSalary, 0),
    overtimeEarnings: clampNum(rec.overtimeEarnings, 0),
    holidayPay: clampNum(rec.holidayPay, 0),
    totalEmployeeDeductions: clampNum(rec.totalEmployeeDeductions, 0),
    estimatedNetSalary: clampNum(rec.estimatedNetSalary, 0),
    actualTakeHomePay: clampNum(rec.actualTakeHomePay, 0),
    totalExpenses: clampNum(rec.totalExpenses, 0),
    savingsAllocated: clampNum(rec.savingsAllocated, 0),
    savedAtIso: String(rec.savedAtIso || new Date().toISOString()).slice(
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
        monthKey: cleanKey,
        ...mutable,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutable);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudPrivateHistory(
  uid: string,
  historyId: string
): Promise<void> {
  const safeId = sanitizeId(historyId);
  const path = `users/${uid}/privateHistory/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'privateHistory', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
