import {
  EmploymentType,
  ExpenseItem,
  GeneratedBudgetRecord,
  GlobalBenefitsConfig,
  ImportantEvent,
  MonthlyBudgetCalculation,
  PayrollMonthState,
  PayrollScope,
  PeriodBudgetSummary,
  UserSavingsProfile,
} from '../types/payroll';
import { getPhilippineHolidaysForMonth } from './philippineHolidays';

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  job_order: 'Job Order (Paid OT)',
  cos: 'COS (CTO Credits)',
  regular: 'Regular (CTO Credits)',
};

export const DEFAULT_EXPENSES: ExpenseItem[] = [
  {
    id: 'exp-commute',
    name: 'Commute / Transportation (Back and Forth)',
    amount: 50,
    frequency: 'daily',
    assignedPayday: 'split',
    category: 'Transportation',
  },
  {
    id: 'exp-food',
    name: 'Food / Ulam',
    amount: 30,
    frequency: 'daily',
    assignedPayday: 'split',
    category: 'Food',
  },
  {
    id: 'exp-wifi',
    name: 'WiFi / Internet',
    amount: 750,
    frequency: 'monthly',
    assignedPayday: 'quincenas',
    category: 'Utilities',
  },
  {
    id: 'exp-electricity',
    name: 'Electricity',
    amount: 500,
    frequency: 'monthly',
    assignedPayday: 'quincenas',
    category: 'Utilities',
  },
  {
    id: 'exp-water',
    name: 'Water Bill',
    amount: 150,
    frequency: 'monthly',
    assignedPayday: 'katapusan',
    category: 'Utilities',
  },
  {
    id: 'exp-groceries',
    name: 'Groceries',
    amount: 1000,
    frequency: 'monthly',
    assignedPayday: 'katapusan',
    category: 'Household',
  },
  {
    id: 'exp-load',
    name: 'Load / Mobile Data',
    amount: 100,
    frequency: 'monthly',
    assignedPayday: 'quincenas',
    category: 'Utilities',
  },
  {
    id: 'exp-personal',
    name: 'Personal Needs',
    amount: 300,
    frequency: 'monthly',
    assignedPayday: 'quincenas',
    category: 'Personal',
  },
  {
    id: 'exp-family',
    name: 'Family Contribution',
    amount: 500,
    frequency: 'monthly',
    assignedPayday: 'katapusan',
    category: 'Family',
  },
  {
    id: 'exp-other',
    name: 'Other Expenses',
    amount: 0,
    frequency: 'monthly',
    assignedPayday: 'katapusan',
    category: 'Other',
  },
];

export function formatPeso(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safe);
}

export function getMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function getDayOfWeek(year: number, month: number, day: number): number {
  // 0 = Sunday, 1 = Monday ... 6 = Saturday
  return new Date(year, month - 1, day).getDay();
}

export function getDefaultWorkdaysForMonth(year: number, month: number): number[] {
  const totalDays = getDaysInMonth(year, month);
  const workdays: number[] = [];
  for (let d = 1; d <= totalDays; d++) {
    const dow = getDayOfWeek(year, month, d);
    if (dow >= 1 && dow <= 5) {
      workdays.push(d);
    }
  }
  return workdays;
}

export function createDefaultMonthState(
  year: number,
  month: number,
  dailyRate = 470,
  employmentType: EmploymentType = 'job_order'
): PayrollMonthState {
  const phHolidays = getPhilippineHolidaysForMonth(year, month);
  const phHolidayDays = phHolidays.map((h) => h.day);
  const phHolidaySet = new Set<number>(phHolidayDays);

  return {
    monthKey: getMonthKey(year, month),
    year,
    month,
    employmentType,
    dailyRate,
    cosMonthlyRate: 14740,
    cosDivisorDays: 22,
    ctoUsedHours: 0,
    quincenasOtHours: 0,
    katapusanOtHours: 0,
    otHourlyRate: Math.round((dailyRate / 8) * 1.25 * 100) / 100,
    deductions: {
      sss: 0,
      philhealth: 0,
      pagibig: 0,
      loans: 0,
      other: 0,
    },
    checkedRegularDays: getDefaultWorkdaysForMonth(year, month).filter(
      (d) => !phHolidaySet.has(d)
    ),
    checkedOtDays: [],
    checkedHolidayDays: phHolidayDays,
    customHolidayNames: {},
    paidHolidays: employmentType === 'regular',
    gratuityEnabled: false,
    gratuityMonthsWorked: 0,
    gratuityAmount: 0,
    gratuityPayday: 'katapusan',
    actualQuincenasSalary: 0,
    actualKatapusanSalary: 0,
    actualQuincenasSavings: 0,
    actualKatapusanSavings: 0,
    emergencyContribution: 0,
    budgetGenerated: true,
  };
}

export interface GratuityTierInfo {
  suggestedAmount: number;
  tierLabel: string;
  shortBadge: string;
}

export function computeGratuityTier(monthsWorked: number): GratuityTierInfo {
  const safeMonths = Math.max(0, Number(monthsWorked) || 0);
  if (safeMonths <= 0) {
    return {
      suggestedAmount: 0,
      tierLabel: 'Enter months worked (e.g. 1 to 12)',
      shortBadge: '0 mos',
    };
  }
  if (safeMonths >= 4) {
    return {
      suggestedAmount: 7000,
      tierLabel: '4 months or more (as of Dec 15): up to ₱7,000',
      shortBadge: '4+ mos · ₱7,000',
    };
  }
  if (safeMonths >= 3) {
    return {
      suggestedAmount: 6000,
      tierLabel: '3 to less than 4 months: up to ₱6,000 (pro-rated)',
      shortBadge: '3–<4 mos · ₱6,000',
    };
  }
  if (safeMonths >= 2) {
    return {
      suggestedAmount: 5000,
      tierLabel: '2 to less than 3 months: up to ₱5,000 (pro-rated)',
      shortBadge: '2–<3 mos · ₱5,000',
    };
  }
  return {
    suggestedAmount: 4000,
    tierLabel: 'Less than 2 months: up to ₱4,000 (pro-rated)',
    shortBadge: '<2 mos · ₱4,000',
  };
}

export function computeExpensePeriodShare(
  item: ExpenseItem,
  period: 'quincenas' | 'katapusan',
  quincenasDays: number,
  katapusanDays: number
): number {
  const safeAmount = Math.max(0, Number(item.amount) || 0);
  if (safeAmount === 0) return 0;

  if (item.frequency === 'daily') {
    const periodDays = period === 'quincenas' ? quincenasDays : katapusanDays;
    if (item.assignedPayday === 'split' || item.assignedPayday === period) {
      return safeAmount * periodDays;
    }
    return 0;
  }

  if (item.frequency === 'weekly') {
    if (item.assignedPayday === 'split') {
      return safeAmount * 2;
    }
    if (item.assignedPayday === period) {
      return safeAmount * 4;
    }
    return 0;
  }

  if (item.frequency === 'quincenal') {
    if (item.assignedPayday === 'split' || item.assignedPayday === period) {
      return safeAmount;
    }
    return 0;
  }

  // Monthly: never double-counted
  if (item.assignedPayday === 'split') {
    return safeAmount / 2;
  }
  return item.assignedPayday === period ? safeAmount : 0;
}

export function calculateMonthlyBudget(
  state: PayrollMonthState,
  expenses: ExpenseItem[],
  savingsProfile?: Pick<
    UserSavingsProfile,
    'monthlySavingsAllocation' | 'monthlyEmergencyAllocation'
  >,
  benefitsConfig?: GlobalBenefitsConfig,
  importantEvents: ImportantEvent[] = []
): MonthlyBudgetCalculation {
  const daysInMonth = getDaysInMonth(state.year, state.month);
  const allWeekdays = getDefaultWorkdaysForMonth(state.year, state.month);
  const employmentType: EmploymentType = state.employmentType || 'job_order';
  const isJobOrder = employmentType === 'job_order';

  const monthPrefix = `${state.year}-${String(state.month).padStart(2, '0')}-`;
  const monthEvents = importantEvents
    .filter((ev) => ev.date.startsWith(monthPrefix))
    .sort((a, b) => a.date.localeCompare(b.date));

  const otEventDaySet = new Set<number>();
  const obEventDaySet = new Set<number>();
  const holidayEventDaySet = new Set<number>();
  monthEvents.forEach((ev) => {
    const dayNum = Number(ev.date.split('-')[2]);
    if (dayNum >= 1 && dayNum <= daysInMonth) {
      if (ev.type === 'OT') {
        otEventDaySet.add(dayNum);
      } else if (ev.type === 'OB') {
        obEventDaySet.add(dayNum);
      } else if (ev.type === 'HOLIDAY') {
        holidayEventDaySet.add(dayNum);
      }
    }
  });

  const validManualOtDays = state.checkedOtDays.filter((day) => {
    if (day < 1 || day > daysInMonth) return false;
    const dow = getDayOfWeek(state.year, state.month, day);
    return isJobOrder ? dow === 6 || dow === 0 : dow === 6;
  });

  const combinedOtDaySet = new Set<number>([
    ...validManualOtDays,
    ...otEventDaySet,
  ]);

  const rawHolidayDays = Array.isArray(state.checkedHolidayDays)
    ? state.checkedHolidayDays
    : [];
  const holidayDaySet = new Set<number>();
  [...rawHolidayDays, ...holidayEventDaySet].forEach((day) => {
    if (day < 1 || day > daysInMonth) return;
    // Explicit OT or OB events/checks override Holiday if worked
    if (combinedOtDaySet.has(day) || obEventDaySet.has(day)) return;
    holidayDaySet.add(day);
  });

  // Regular Mon-Fri days (excluding OB and Holiday days so neither is double-counted)
  const validRegularDays = state.checkedRegularDays.filter((day) => {
    if (day < 1 || day > daysInMonth) return false;
    if (obEventDaySet.has(day) || holidayDaySet.has(day)) return false;
    const dow = getDayOfWeek(state.year, state.month, day);
    return dow >= 1 && dow <= 5;
  });

  const allOtDays = Array.from(combinedOtDaySet).sort((a, b) => a - b);
  const allObDays = Array.from(obEventDaySet).sort((a, b) => a - b);
  const allHolidayDays = Array.from(holidayDaySet).sort((a, b) => a - b);

  const quincenasDays = validRegularDays.filter((d) => d <= 15).length;
  const katapusanDays = validRegularDays.filter((d) => d >= 16).length;

  const quincenasObDays = allObDays.filter((d) => d <= 15).length;
  const katapusanObDays = allObDays.filter((d) => d >= 16).length;

  const quincenasHolidayDays = allHolidayDays.filter((d) => d <= 15).length;
  const katapusanHolidayDays = allHolidayDays.filter((d) => d >= 16).length;

  const qWeekdayObDays = allObDays.filter((d) => {
    if (d > 15) return false;
    const dow = getDayOfWeek(state.year, state.month, d);
    return dow >= 1 && dow <= 5;
  }).length;
  const kWeekdayObDays = allObDays.filter((d) => {
    if (d < 16) return false;
    const dow = getDayOfWeek(state.year, state.month, d);
    return dow >= 1 && dow <= 5;
  }).length;

  const qWeekdayHolidayDays = allHolidayDays.filter((d) => {
    if (d > 15) return false;
    const dow = getDayOfWeek(state.year, state.month, d);
    return dow >= 1 && dow <= 5;
  }).length;
  const kWeekdayHolidayDays = allHolidayDays.filter((d) => {
    if (d < 16) return false;
    const dow = getDayOfWeek(state.year, state.month, d);
    return dow >= 1 && dow <= 5;
  }).length;

  const qTotalWeekdays = allWeekdays.filter((d) => d <= 15).length;
  const kTotalWeekdays = allWeekdays.filter((d) => d >= 16).length;
  const qAbsentDays = Math.max(
    0,
    qTotalWeekdays - (quincenasDays + qWeekdayObDays + qWeekdayHolidayDays)
  );
  const kAbsentDays = Math.max(
    0,
    kTotalWeekdays - (katapusanDays + kWeekdayObDays + kWeekdayHolidayDays)
  );
  const totalAbsentDays = qAbsentDays + kAbsentDays;

  const quincenasOtDays = allOtDays.filter((d) => d <= 15).length;
  const katapusanOtDays = allOtDays.filter((d) => d >= 16).length;

  // Unique calendar attendance days per half for daily transportation/food multiplier
  const qCalDaySet = new Set<number>();
  const kCalDaySet = new Set<number>();
  [...validRegularDays, ...allObDays, ...allOtDays].forEach((d) => {
    if (d <= 15) qCalDaySet.add(d);
    else kCalDaySet.add(d);
  });
  const qCalDays = qCalDaySet.size;
  const kCalDays = kCalDaySet.size;

  const dailyRate = Math.max(0, Number(state.dailyRate) || 0);
  const qEventOtHours =
    Array.from(otEventDaySet).filter((d) => d <= 15).length * 8;
  const kEventOtHours =
    Array.from(otEventDaySet).filter((d) => d >= 16).length * 8;
  const qOtHours = Math.max(0, Number(state.quincenasOtHours) || 0) + (isJobOrder ? 0 : qEventOtHours);
  const kOtHours = Math.max(0, Number(state.katapusanOtHours) || 0) + (isJobOrder ? 0 : kEventOtHours);

  // Office rule:
  // - Job Order: checked Sat/Sun OT + OT events + OB events are paid at dailyRate per day (e.g. ₱470/day)
  // - COS & Regular: OT earns CTO credits instead of cash OT; weekday OB counts as paid official business
  const totalCtoEarnedHours = isJobOrder ? 0 : qOtHours + kOtHours;
  const requestedCtoUsed = isJobOrder
    ? 0
    : Math.max(0, Number(state.ctoUsedHours) || 0);

  const qCtoUsedHours = isJobOrder
    ? 0
    : Math.min(qAbsentDays * 8, requestedCtoUsed);
  const kCtoUsedHours = isJobOrder
    ? 0
    : Math.min(kAbsentDays * 8, Math.max(0, requestedCtoUsed - qCtoUsedHours));

  const qCtoOffsetPay = isJobOrder ? 0 : (qCtoUsedHours / 8) * dailyRate;
  const kCtoOffsetPay = isJobOrder ? 0 : (kCtoUsedHours / 8) * dailyRate;

  const qOtPay = isJobOrder ? quincenasOtDays * dailyRate : 0;
  const kOtPay = isJobOrder ? katapusanOtDays * dailyRate : 0;

  const qObPay = isJobOrder
    ? quincenasObDays * dailyRate
    : qWeekdayObDays * dailyRate;
  const kObPay = isJobOrder
    ? katapusanObDays * dailyRate
    : kWeekdayObDays * dailyRate;

  const paidHolidays = state.paidHolidays ?? (employmentType === 'regular');
  const qHolidayPay = paidHolidays ? qWeekdayHolidayDays * dailyRate : 0;
  const kHolidayPay = paidHolidays ? kWeekdayHolidayDays * dailyRate : 0;

  const isGratuityEligible =
    employmentType === 'job_order' || employmentType === 'cos';
  const rawGratuityAmount = Math.max(0, Number(state.gratuityAmount) || 0);
  const gratuityActive =
    isGratuityEligible &&
    (state.gratuityEnabled ?? rawGratuityAmount > 0) &&
    rawGratuityAmount > 0;
  const gratuityPayday = state.gratuityPayday || 'katapusan';

  const qGratuityPay = !gratuityActive
    ? 0
    : gratuityPayday === 'quincenas'
    ? rawGratuityAmount
    : gratuityPayday === 'split'
    ? Math.round((rawGratuityAmount / 2) * 100) / 100
    : 0;
  const kGratuityPay = !gratuityActive
    ? 0
    : gratuityPayday === 'katapusan'
    ? rawGratuityAmount
    : gratuityPayday === 'split'
    ? Math.round((rawGratuityAmount - qGratuityPay) * 100) / 100
    : 0;

  const qGross =
    dailyRate * quincenasDays +
    qOtPay +
    qObPay +
    qHolidayPay +
    qCtoOffsetPay +
    qGratuityPay;
  const kGross =
    dailyRate * katapusanDays +
    kOtPay +
    kObPay +
    kHolidayPay +
    kCtoOffsetPay +
    kGratuityPay;
  const totalGross = qGross + kGross;

  let qDeductions = 0;
  let kDeductions = 0;

  if (benefitsConfig) {
    const rules = [
      benefitsConfig.sss,
      benefitsConfig.philhealth,
      benefitsConfig.pagibig,
      benefitsConfig.loans,
      benefitsConfig.other,
    ];
    rules.forEach((rule) => {
      const amt = Math.max(0, Number(rule?.amount) || 0);
      if (amt <= 0) return;
      const sched = rule.schedule || 'both';
      if (sched === 'both') {
        if (qGross > 0) qDeductions += amt;
        if (kGross > 0) kDeductions += amt;
      } else if (sched === 'quincenas') {
        if (qGross > 0) qDeductions += amt;
      } else if (sched === 'katapusan') {
        if (kGross > 0) kDeductions += amt;
      } else if (sched === 'split') {
        if (qGross > 0 && kGross > 0) {
          qDeductions += amt / 2;
          kDeductions += amt / 2;
        } else if (qGross > 0) {
          qDeductions += amt;
        } else if (kGross > 0) {
          kDeductions += amt;
        }
      }
    });
  } else {
    const legacyTotal =
      Math.max(0, state.deductions.sss || 0) +
      Math.max(0, state.deductions.philhealth || 0) +
      Math.max(0, state.deductions.pagibig || 0) +
      Math.max(0, state.deductions.loans || 0) +
      Math.max(0, state.deductions.other || 0);
    if (legacyTotal > 0 && totalGross > 0) {
      if (qGross > 0 && kGross > 0) {
        qDeductions = legacyTotal / 2;
        kDeductions = legacyTotal / 2;
      } else if (qGross > 0) {
        qDeductions = legacyTotal;
      } else {
        kDeductions = legacyTotal;
      }
    }
  }

  const totalDeductions = qDeductions + kDeductions;

  const buildPeriod = (
    period: 'quincenas' | 'katapusan',
    workingDays: number,
    absentDays: number,
    otDays: number,
    obDays: number,
    holidayDays: number,
    otHours: number,
    otSalary: number,
    obSalary: number,
    holidaySalary: number,
    gratuityPay: number,
    ctoEarnedHours: number,
    ctoUsedHours: number,
    ctoOffsetPay: number,
    deductionShare: number,
    actualReceived: number
  ): PeriodBudgetSummary => {
    const regularSalary = dailyRate * workingDays;
    const grossSalary =
      regularSalary +
      otSalary +
      obSalary +
      holidaySalary +
      gratuityPay +
      ctoOffsetPay;
    const expectedNetSalary = Math.max(0, grossSalary - deductionShare);

    const assignedExpenses = expenses
      .map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        frequency: item.frequency,
        assignedPayday: item.assignedPayday,
        periodAmount: computeExpensePeriodShare(
          item,
          period,
          qCalDays,
          kCalDays
        ),
      }))
      .filter((item) => item.periodAmount > 0);

    const totalExpenses = assignedExpenses.reduce(
      (sum, item) => sum + item.periodAmount,
      0
    );

    const baseIncome = actualReceived > 0 ? actualReceived : expectedNetSalary;
    const remainingBalance = baseIncome - totalExpenses;

    const monthlySavings = Math.max(
      0,
      Number(savingsProfile?.monthlySavingsAllocation ?? 0)
    );
    const monthlyEmergency = Math.max(
      0,
      Number(savingsProfile?.monthlyEmergencyAllocation ?? 0)
    );

    const hasBothPaydays = qGross > 0 && kGross > 0;
    const isThisActivePayday = grossSalary > 0;
    const periodSavingsShare = !isThisActivePayday
      ? 0
      : hasBothPaydays
      ? monthlySavings / 2
      : monthlySavings;
    const periodEmergencyShare = !isThisActivePayday
      ? 0
      : hasBothPaydays
      ? monthlyEmergency / 2
      : monthlyEmergency;

    const suggestedSavings = Math.round(periodSavingsShare * 100) / 100;
    const suggestedEmergencyFund = Math.round(periodEmergencyShare * 100) / 100;
    const availableSpendingMoney =
      remainingBalance - suggestedSavings - suggestedEmergencyFund;

    return {
      period,
      label: period === 'quincenas' ? 'Quincenas (15th)' : 'Katapusan (30th)',
      dateRangeLabel:
        period === 'quincenas' ? 'Days 1–15' : `Days 16–${daysInMonth}`,
      workingDays,
      absentDays,
      otDays,
      obDays,
      holidayDays,
      otHours,
      ctoEarnedHours,
      ctoUsedHours,
      ctoOffsetPay,
      regularSalary,
      otSalary,
      obSalary,
      holidaySalary,
      gratuityPay,
      grossSalary,
      deductionsShare: deductionShare,
      expectedNetSalary,
      actualReceivedSalary: actualReceived,
      assignedExpenses,
      totalExpenses,
      remainingBalance,
      suggestedSavings,
      suggestedEmergencyFund,
      availableSpendingMoney,
    };
  };

  const quincenas = buildPeriod(
    'quincenas',
    quincenasDays,
    qAbsentDays,
    quincenasOtDays,
    quincenasObDays,
    quincenasHolidayDays,
    qOtHours,
    qOtPay,
    qObPay,
    qHolidayPay,
    qGratuityPay,
    isJobOrder ? 0 : qOtHours,
    qCtoUsedHours,
    qCtoOffsetPay,
    qDeductions,
    state.actualQuincenasSalary
  );

  const katapusan = buildPeriod(
    'katapusan',
    katapusanDays,
    kAbsentDays,
    katapusanOtDays,
    katapusanObDays,
    katapusanHolidayDays,
    kOtHours,
    kOtPay,
    kObPay,
    kHolidayPay,
    kGratuityPay,
    isJobOrder ? 0 : kOtHours,
    kCtoUsedHours,
    kCtoOffsetPay,
    kDeductions,
    state.actualKatapusanSalary
  );

  const categoryTotals = new Map<string, number>();
  [...quincenas.assignedExpenses, ...katapusan.assignedExpenses].forEach(
    (exp) => {
      categoryTotals.set(
        exp.category,
        (categoryTotals.get(exp.category) || 0) + exp.periodAmount
      );
    }
  );

  const expenseBreakdownByCategory = Array.from(categoryTotals.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  const totalCtoUsedHours = qCtoUsedHours + kCtoUsedHours;

  return {
    employmentType,
    quincenas,
    katapusan,
    totalWorkingDays: quincenasDays + katapusanDays,
    totalAbsentDays,
    totalOtDays: quincenasOtDays + katapusanOtDays,
    totalObDays: quincenasObDays + katapusanObDays,
    totalHolidayDays: quincenasHolidayDays + katapusanHolidayDays,
    totalOtHours: qOtHours + kOtHours,
    totalCtoEarnedHours,
    totalCtoUsedHours,
    totalCtoRemainingHours: Math.max(0, totalCtoEarnedHours - requestedCtoUsed),
    totalCtoOffsetPay: qCtoOffsetPay + kCtoOffsetPay,
    totalRegularSalary: quincenas.regularSalary + katapusan.regularSalary,
    totalOtEarnings: quincenas.otSalary + katapusan.otSalary,
    totalObEarnings: quincenas.obSalary + katapusan.obSalary,
    totalHolidayPay: quincenas.holidaySalary + katapusan.holidaySalary,
    totalGratuityPay: quincenas.gratuityPay + katapusan.gratuityPay,
    totalGrossSalary: totalGross,
    totalDeductions,
    totalExpectedTakeHome:
      quincenas.expectedNetSalary + katapusan.expectedNetSalary,
    totalActualReceived:
      quincenas.actualReceivedSalary + katapusan.actualReceivedSalary,
    totalMonthlyExpenses: quincenas.totalExpenses + katapusan.totalExpenses,
    totalRemainingBalance:
      quincenas.remainingBalance + katapusan.remainingBalance,
    totalSuggestedSavings:
      quincenas.suggestedSavings + katapusan.suggestedSavings,
    totalSuggestedEmergency:
      quincenas.suggestedEmergencyFund + katapusan.suggestedEmergencyFund,
    totalAvailableSpending:
      quincenas.availableSpendingMoney + katapusan.availableSpendingMoney,
    monthEvents,
    expenseBreakdownByCategory,
  };
}

export function dedupeExpenseItems(items: ExpenseItem[]): ExpenseItem[] {
  const seenIds = new Set<string>();
  const seenSignatures = new Set<string>();
  const result: ExpenseItem[] = [];

  for (const item of items) {
    if (!item) continue;
    const sig = `${item.name.trim().toLowerCase()}__${item.amount}__${item.frequency}__${item.assignedPayday}`;
    if (seenIds.has(item.id) || seenSignatures.has(sig)) continue;
    seenIds.add(item.id);
    seenSignatures.add(sig);
    result.push(item);
  }
  return result;
}

export interface ScopedReportResolution {
  calc: MonthlyBudgetCalculation;
  resolvedExpenses: ExpenseItem[];
  generatedAtIso?: string;
  qRecord?: GeneratedBudgetRecord;
  kRecord?: GeneratedBudgetRecord;
  wRecord?: GeneratedBudgetRecord;
}

export function resolveScopedReportData(
  monthState: PayrollMonthState,
  currentExpenses: ExpenseItem[],
  generatedBudgets: GeneratedBudgetRecord[],
  savingsProfile?: Pick<
    UserSavingsProfile,
    'monthlySavingsAllocation' | 'monthlyEmergencyAllocation'
  >,
  benefitsConfig?: GlobalBenefitsConfig,
  importantEvents: ImportantEvent[] = [],
  scope: PayrollScope = 'whole_month'
): ScopedReportResolution {
  const monthRecords = generatedBudgets.filter(
    (r) => r.monthKey === monthState.monthKey
  );
  const qRecord = monthRecords.find((r) => r.scope === 'quincenas');
  const kRecord = monthRecords.find((r) => r.scope === 'katapusan');
  const wRecord = monthRecords.find((r) => r.scope === 'whole_month');

  let resolvedExpenses: ExpenseItem[];
  let generatedAtIso: string | undefined;

  if (scope === 'quincenas') {
    const qBase = qRecord?.expenseItems ?? [];
    const splitFromOthers = [
      ...(wRecord?.expenseItems ?? []),
      ...currentExpenses,
    ].filter((e) => e.assignedPayday === 'split' || (!qRecord && e.assignedPayday === 'quincenas'));
    resolvedExpenses =
      qBase.length > 0
        ? dedupeExpenseItems([...qBase, ...splitFromOthers])
        : dedupeExpenseItems(
            currentExpenses.length > 0
              ? currentExpenses
              : wRecord?.expenseItems ?? []
          );
    generatedAtIso = qRecord?.generatedAtIso || wRecord?.generatedAtIso;
  } else if (scope === 'katapusan') {
    const kBase = kRecord?.expenseItems ?? [];
    const splitFromOthers = [
      ...(wRecord?.expenseItems ?? []),
      ...currentExpenses,
    ].filter((e) => e.assignedPayday === 'split' || (!kRecord && e.assignedPayday === 'katapusan'));
    resolvedExpenses =
      kBase.length > 0
        ? dedupeExpenseItems([...kBase, ...splitFromOthers])
        : dedupeExpenseItems(
            currentExpenses.length > 0
              ? currentExpenses
              : wRecord?.expenseItems ?? []
          );
    generatedAtIso = kRecord?.generatedAtIso || wRecord?.generatedAtIso;
  } else {
    // Whole Month combines all generated Quincenas + Katapusan + Whole Month + current expenses
    resolvedExpenses = dedupeExpenseItems([
      ...(qRecord?.expenseItems ?? []),
      ...(kRecord?.expenseItems ?? []),
      ...(wRecord?.expenseItems ?? []),
      ...currentExpenses,
    ]);
    const timestamps = [
      wRecord?.generatedAtIso,
      qRecord?.generatedAtIso,
      kRecord?.generatedAtIso,
    ]
      .filter((t): t is string => Boolean(t))
      .sort((a, b) => b.localeCompare(a));
    generatedAtIso = timestamps[0];
  }

  const calc = calculateMonthlyBudget(
    monthState,
    resolvedExpenses,
    savingsProfile,
    benefitsConfig,
    importantEvents
  );

  return {
    calc,
    resolvedExpenses,
    generatedAtIso,
    qRecord,
    kRecord,
    wRecord,
  };
}

export function formatGeneratedDateTime(iso?: string): string {
  const dateObj = iso ? new Date(iso) : new Date();
  const valid = Number.isNaN(dateObj.getTime()) ? new Date() : dateObj;
  return valid.toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
