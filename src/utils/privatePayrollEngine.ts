import {
  DoleHolidayClassification,
  ExpenseFrequency,
  PrivateBenefitsProfile,
  PrivateEmploymentType,
  PrivateExpenseItem,
  PrivateHolidayDayCalculation,
  PrivateHolidayDayEntry,
  PrivateHolidayMonthSummary,
  PrivatePaydayScope,
  PrivatePayrollMonthState,
  PrivateSalaryCalculation,
  PrivateThirteenthMonthRecord,
  PrivateWorkScheduleType,
  SystemPrivatePayrollConfig,
  ThirteenthMonthRow,
} from '../types/payroll';
import { getDaysInMonth, getMonthKey, MONTH_NAMES } from './payrollEngine';
import { getDoleHolidaysForMonth } from './philippineHolidays';

export const PRIVATE_SALARY_PRESETS = [
  12000, 15000, 18000, 20000, 25000, 30000,
];

export const PRIVATE_EXPENSE_CATEGORIES = [
  'Transportation / Commute',
  'Food / Ulam',
  'WiFi',
  'Electricity',
  'Water',
  'Groceries',
  'Family Contribution',
  'Personal Expenses',
  'Loans',
  'Emergency Fund',
  'Savings',
  'Other Expenses',
];

export const DEFAULT_SYSTEM_PRIVATE_CONFIG: SystemPrivatePayrollConfig = {
  effectiveDate: '2025-01-01',
  updatedBy: 'System Default (PH 2025/2026 Statutory Table)',
  sss: {
    effectiveDate: '2025-01-01',
    minMsc: 5000,
    maxMsc: 35000,
    employeeRate: 0.05, // 5% EE share (2025 SSS 15% total schedule)
    employerRate: 0.1, // 10% ER share
    ecBelowThreshold: 10,
    ecAboveThreshold: 30,
    ecThresholdSalary: 15000,
  },
  philhealth: {
    effectiveDate: '2025-01-01',
    premiumRate: 0.05, // 5% total (2.5% EE, 2.5% ER)
    salaryFloor: 10000,
    salaryCeiling: 100000,
    employeeShareRatio: 0.5,
  },
  pagibig: {
    effectiveDate: '2025-01-01',
    employeeRateLow: 0.01,
    employeeRateHigh: 0.02,
    employerRate: 0.02,
    salaryCap: 10000, // 2% up to PHP 10,000 MFS = PHP 200 EE / PHP 200 ER
  },
  taxBracketsMonthly: [
    { minMonthlyTaxable: 0, maxMonthlyTaxable: 20833, baseTax: 0, excessRate: 0 },
    {
      minMonthlyTaxable: 20833.01,
      maxMonthlyTaxable: 33332.99,
      baseTax: 0,
      excessRate: 0.15,
    },
    {
      minMonthlyTaxable: 33333,
      maxMonthlyTaxable: 66666.99,
      baseTax: 1875,
      excessRate: 0.2,
    },
    {
      minMonthlyTaxable: 66667,
      maxMonthlyTaxable: 166666.99,
      baseTax: 8541.8,
      excessRate: 0.25,
    },
    {
      minMonthlyTaxable: 166667,
      maxMonthlyTaxable: 666666.99,
      baseTax: 33541.8,
      excessRate: 0.3,
    },
    {
      minMonthlyTaxable: 666667,
      maxMonthlyTaxable: null,
      baseTax: 183541.8,
      excessRate: 0.35,
    },
  ],
  holidayPolicy: {
    effectiveDate: '2025-01-01',
    regularWorkedPercent: 200,
    regularUnworkedPercent: 100,
    regularRestDayPercent: 260,
    specialNonWorkingWorkedPercent: 130,
    specialNonWorkingRestDayPercent: 150,
    specialWorkingWorkedPercent: 100,
    doubleRegularWorkedPercent: 300,
    doubleRegularRestDayPercent: 390,
    overtimeRegularMultiplier: 1.25,
    overtimeHolidayMultiplier: 1.3,
    nightShiftDiffPercent: 10,
    monthlyWorkDaysDivisor: 261,
  },
  thirteenthMonthRules: {
    excludeOvertimeAndHoliday: true,
    recommendedMinSavingsPercent: 20,
    recommendedMinEmergencyPercent: 15,
  },
  defaultCompanyName: '',
  defaultDailyScheduleDays: 22,
  customHolidayOverrides: [],
};

export const PRIVATE_EMPLOYMENT_LABELS: Record<PrivateEmploymentType, string> = {
  monthly_paid: 'Monthly Paid',
  daily_paid: 'Daily Paid',
  hourly_paid: 'Hourly Paid',
};

export const DOLE_CLASSIFICATION_LABELS: Record<
  DoleHolidayClassification,
  string
> = {
  regular_holiday: 'Regular Holiday (200% Worked / 100% Unworked)',
  special_non_working: 'Special Non-Working Holiday (130% Worked)',
  special_working: 'Special Working Day (100% Worked)',
  double_regular: 'Double Regular Holiday (300% Worked / 390% on Rest Day)',
  regular_on_rest_day: 'Regular Holiday on Rest Day (260% Worked)',
  special_on_rest_day: 'Special Non-Working on Rest Day (150% Worked)',
};

export function deriveRatesFromMonthlyBasic(
  monthlyBasicSalary: number,
  workScheduleType: PrivateWorkScheduleType,
  workDaysPerWeekCount: number,
  divisorYearDays = 261
): { dailyRate: number; hourlyRate: number } {
  const safeMonthly = Math.max(0, Number(monthlyBasicSalary) || 0);
  // DOLE Handbook Factor: 261 days/yr for 5-day workweek (approx 21.75/mo), 313 days/yr for 6-day (approx 26.08/mo)
  const annualFactor =
    workScheduleType === '6_days' || workDaysPerWeekCount >= 6
      ? 313
      : Math.max(200, divisorYearDays || 261);
  const dailyRate =
    safeMonthly > 0
      ? Math.round(((safeMonthly * 12) / annualFactor) * 100) / 100
      : 0;
  const hourlyRate = Math.round((dailyRate / 8) * 100) / 100;
  return { dailyRate, hourlyRate };
}

export function buildScheduleDaysForMonth(
  year: number,
  month: number,
  restDaysOfWeek: number[]
): {
  workedDays: number[];
  restDays: number[];
  holidayDays: number[];
} {
  const daysInMonth = getDaysInMonth(year, month);
  const restSet = new Set(restDaysOfWeek);
  const monthHolidays = getDoleHolidaysForMonth(year, month);
  const holidaySet = new Set(monthHolidays.map((h) => h.day));

  const workedDays: number[] = [];
  const restDays: number[] = [];
  const holidayDays: number[] = [];

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dow = new Date(year, month - 1, day).getDay();
    if (holidaySet.has(day)) {
      holidayDays.push(day);
    }
    if (restSet.has(dow)) {
      restDays.push(day);
    } else if (!holidaySet.has(day)) {
      workedDays.push(day);
    }
  }
  return { workedDays, restDays, holidayDays };
}

export function createDefaultPrivateMonthState(
  year: number,
  month: number,
  employeeName = '',
  companyName = '',
  monthlyBasicSalary = 20000
): PrivatePayrollMonthState {
  const workDaysOfWeek = [1, 2, 3, 4, 5];
  const restDaysOfWeek = [0, 6];
  const { dailyRate, hourlyRate } = deriveRatesFromMonthlyBasic(
    monthlyBasicSalary,
    '5_days',
    5
  );
  const schedule = buildScheduleDaysForMonth(year, month, restDaysOfWeek);

  return {
    monthKey: getMonthKey(year, month),
    year,
    month,
    companyName,
    employeeName,
    monthlyBasicSalary,
    dailyRate,
    hourlyRate,
    employmentType: 'monthly_paid',
    workScheduleType: '5_days',
    workDaysOfWeek,
    restDaysPerWeek: 2,
    restDaysOfWeek,
    deductRestDaysForMonthlyPaid: false,
    paidRestDayForDailyPaid: false,
    payrollFrequency: 'quincenas_katapusan',
    workedDays: schedule.workedDays,
    restDays: schedule.restDays,
    absentDays: [],
    paidLeaveDays: [],
    unpaidLeaveDays: [],
    holidayDays: schedule.holidayDays,
    overtimeHoursByDay: {},
    regularOvertimeHours: 0,
    restDayHoursWorked: 0,
    nsdHours: 0,
    otherAllowances: 0,
    incentivesBonuses: 0,
    autoComputeStatutory: true,
    manualSssEmployee: 0,
    manualPhilhealthEmployee: 0,
    manualPagibigEmployee: 0,
    manualWithholdingTax: 0,
    cashAdvance: 0,
    companyLoan: 0,
    otherDeductions: 0,
    actualFirstPaydaySalary: 0,
    actualSecondPaydaySalary: 0,
    actualSavingsDeposit: 0,
    actualEmergencyDeposit: 0,
    budgetGenerated: false,
  };
}

export function buildDefaultPrivateHolidayEntries(
  year: number,
  month: number,
  restDaysOfWeek: number[],
  customOverrides: SystemPrivatePayrollConfig['customHolidayOverrides'] = []
): PrivateHolidayDayEntry[] {
  const restSet = new Set(restDaysOfWeek);
  const holidays = getDoleHolidaysForMonth(year, month, customOverrides);

  return holidays.map((h) => {
    const dow = new Date(year, month - 1, h.day).getDay();
    const isRestDay = restSet.has(dow);
    let classification: DoleHolidayClassification =
      h.doleClassification ||
      (h.category === 'Regular' ? 'regular_holiday' : 'special_non_working');

    if (isRestDay) {
      if (classification === 'regular_holiday') {
        classification = 'regular_on_rest_day';
      } else if (classification === 'special_non_working') {
        classification = 'special_on_rest_day';
      }
    }

    return {
      date: h.date,
      day: h.day,
      holidayName: h.title,
      classification,
      attended: false,
      isRestDay,
      eligibleIfUnworked:
        classification === 'regular_holiday' ||
        classification === 'regular_on_rest_day' ||
        classification === 'double_regular',
      hoursWorked: 8,
      overtimeHours: 0,
      nsdHours: 0,
      paydayAssignment: h.day <= 15 ? 'first_payday' : 'second_payday',
    };
  });
}

export function getDoleBaseMultiplierPercent(
  classification: DoleHolidayClassification,
  attended: boolean,
  isRestDay: boolean,
  eligibleIfUnworked: boolean,
  policy: SystemPrivatePayrollConfig['holidayPolicy'],
  companyOverridePercent?: number
): number {
  let doleMinPercent = 0;

  if (!attended) {
    if (
      classification === 'regular_holiday' ||
      classification === 'regular_on_rest_day'
    ) {
      doleMinPercent = eligibleIfUnworked ? policy.regularUnworkedPercent : 0;
    } else if (classification === 'double_regular') {
      doleMinPercent = eligibleIfUnworked ? 200 : 0;
    } else {
      // Special non-working or special working: no work, no pay unless company policy grants
      doleMinPercent = 0;
    }
  } else {
    switch (classification) {
      case 'double_regular':
        doleMinPercent = isRestDay
          ? policy.doubleRegularRestDayPercent
          : policy.doubleRegularWorkedPercent;
        break;
      case 'regular_on_rest_day':
        doleMinPercent = policy.regularRestDayPercent;
        break;
      case 'regular_holiday':
        doleMinPercent = isRestDay
          ? policy.regularRestDayPercent
          : policy.regularWorkedPercent;
        break;
      case 'special_on_rest_day':
        doleMinPercent = policy.specialNonWorkingRestDayPercent;
        break;
      case 'special_non_working':
        doleMinPercent = isRestDay
          ? policy.specialNonWorkingRestDayPercent
          : policy.specialNonWorkingWorkedPercent;
        break;
      case 'special_working':
        doleMinPercent = isRestDay
          ? policy.specialNonWorkingRestDayPercent
          : policy.specialWorkingWorkedPercent;
        break;
    }
  }

  // Company override cannot go below statutory DOLE minimum
  if (
    typeof companyOverridePercent === 'number' &&
    Number.isFinite(companyOverridePercent)
  ) {
    return Math.max(doleMinPercent, companyOverridePercent);
  }
  return doleMinPercent;
}

export function calculatePrivateHolidayMonth(
  entries: PrivateHolidayDayEntry[],
  dailyRate: number,
  hourlyRate: number,
  employmentType: PrivateEmploymentType,
  config: SystemPrivatePayrollConfig = DEFAULT_SYSTEM_PRIVATE_CONFIG
): PrivateHolidayMonthSummary {
  const policy = config.holidayPolicy;
  const safeDaily = Math.max(0, dailyRate);
  const safeHourly = hourlyRate > 0 ? hourlyRate : safeDaily / 8;

  const calculated: PrivateHolidayDayCalculation[] = entries.map((entry) => {
    const effectiveClass: DoleHolidayClassification = entry.isRestDay
      ? entry.classification === 'regular_holiday'
        ? 'regular_on_rest_day'
        : entry.classification === 'special_non_working'
        ? 'special_on_rest_day'
        : entry.classification
      : entry.classification;

    const fullPercent = getDoleBaseMultiplierPercent(
      effectiveClass,
      entry.attended,
      entry.isRestDay,
      entry.eligibleIfUnworked,
      policy,
      entry.companyOverridePercent
    );

    // Monthly-paid employees already have 100% regular day pay inside Monthly Basic Salary.
    // To avoid double-counting base 100%, incremental holiday pay adds the portion above 100%
    // (or 0 if unworked regular holiday already included in monthly salary).
    const isMonthlyPaid = employmentType === 'monthly_paid';
    const payablePercent = isMonthlyPaid
      ? Math.max(0, fullPercent - 100)
      : fullPercent;

    const hours = entry.attended
      ? Math.max(0, Math.min(8, Number(entry.hoursWorked) || 8))
      : 8;
    const baseRatio = entry.attended ? hours / 8 : 1;
    const baseTotalPay =
      Math.round(safeDaily * (payablePercent / 100) * baseRatio * 100) / 100;

    // Break down into Regular / Special / Rest Day Premium for reporting clarity
    const isReg =
      effectiveClass === 'regular_holiday' ||
      effectiveClass === 'regular_on_rest_day' ||
      effectiveClass === 'double_regular';

    let regularHolidayPay = 0;
    let specialHolidayPay = 0;
    let restDayPremiumPay = 0;

    if (entry.isRestDay && entry.attended && fullPercent > 0) {
      // Isolate the rest-day uplift vs weekday holiday rate
      const nonRestPercent = getDoleBaseMultiplierPercent(
        effectiveClass === 'regular_on_rest_day'
          ? 'regular_holiday'
          : effectiveClass === 'special_on_rest_day'
          ? 'special_non_working'
          : effectiveClass,
        true,
        false,
        entry.eligibleIfUnworked,
        policy
      );
      const restDiffPct = Math.max(0, fullPercent - nonRestPercent);
      restDayPremiumPay =
        Math.round(safeDaily * (restDiffPct / 100) * baseRatio * 100) / 100;
      const corePay = Math.max(0, baseTotalPay - restDayPremiumPay);
      if (isReg) regularHolidayPay = corePay;
      else specialHolidayPay = corePay;
    } else {
      if (isReg) regularHolidayPay = baseTotalPay;
      else specialHolidayPay = baseTotalPay;
    }

    // Overtime beyond 8h uses applicable holiday hourly rate * OT holiday multiplier (130%)
    const otMultiplierPct = fullPercent * policy.overtimeHolidayMultiplier;
    const otHours = entry.attended ? Math.max(0, Number(entry.overtimeHours) || 0) : 0;
    const holidayOvertimePay =
      Math.round(safeHourly * (otMultiplierPct / 100) * otHours * 100) / 100;

    // Night shift differential (+10% of hourly rate * holiday rate)
    const nsdHours = entry.attended ? Math.max(0, Number(entry.nsdHours) || 0) : 0;
    const nsdBasePct = fullPercent > 0 ? fullPercent : 100;
    const nsdPay =
      Math.round(
        safeHourly *
          (nsdBasePct / 100) *
          (policy.nightShiftDiffPercent / 100) *
          nsdHours *
          100
      ) / 100;

    const totalHolidayPay =
      Math.round(
        (regularHolidayPay +
          specialHolidayPay +
          restDayPremiumPay +
          holidayOvertimePay +
          nsdPay) *
          100
      ) / 100;

    return {
      date: entry.date,
      day: entry.day,
      holidayName: entry.holidayName,
      classification: effectiveClass,
      attended: entry.attended,
      isRestDay: entry.isRestDay,
      eligibleIfUnworked: entry.eligibleIfUnworked,
      hoursWorked: entry.attended ? hours : 0,
      overtimeHours: otHours,
      nsdHours,
      paydayAssignment: entry.paydayAssignment,
      appliedBasePercent: fullPercent,
      appliedOtPercent: Math.round(otMultiplierPct * 10) / 10,
      regularHolidayPay,
      specialHolidayPay,
      restDayPremiumPay,
      holidayOvertimePay,
      nsdPay,
      totalHolidayPay,
    };
  });

  const totalRegularHolidayEarnings = calculated.reduce(
    (s, e) => s + e.regularHolidayPay,
    0
  );
  const totalSpecialHolidayEarnings = calculated.reduce(
    (s, e) => s + e.specialHolidayPay,
    0
  );
  const totalRestDayPremium = calculated.reduce(
    (s, e) => s + e.restDayPremiumPay,
    0
  );
  const totalHolidayOvertime = calculated.reduce(
    (s, e) => s + e.holidayOvertimePay,
    0
  );
  const totalHolidayNsdPay = calculated.reduce((s, e) => s + e.nsdPay, 0);
  const totalHolidayPay = calculated.reduce((s, e) => s + e.totalHolidayPay, 0);

  let firstPaydayHolidayPay = 0;
  let secondPaydayHolidayPay = 0;
  calculated.forEach((e) => {
    if (e.paydayAssignment === 'first_payday') {
      firstPaydayHolidayPay += e.totalHolidayPay;
    } else if (e.paydayAssignment === 'second_payday') {
      secondPaydayHolidayPay += e.totalHolidayPay;
    } else {
      firstPaydayHolidayPay += e.totalHolidayPay / 2;
      secondPaydayHolidayPay += e.totalHolidayPay / 2;
    }
  });

  return {
    entries: calculated,
    totalRegularHolidayEarnings:
      Math.round(totalRegularHolidayEarnings * 100) / 100,
    totalSpecialHolidayEarnings:
      Math.round(totalSpecialHolidayEarnings * 100) / 100,
    totalRestDayPremium: Math.round(totalRestDayPremium * 100) / 100,
    totalHolidayOvertime: Math.round(totalHolidayOvertime * 100) / 100,
    totalHolidayNsdPay: Math.round(totalHolidayNsdPay * 100) / 100,
    totalHolidayPay: Math.round(totalHolidayPay * 100) / 100,
    firstPaydayHolidayPay: Math.round(firstPaydayHolidayPay * 100) / 100,
    secondPaydayHolidayPay: Math.round(secondPaydayHolidayPay * 100) / 100,
  };
}

export function computeStatutoryContributions(
  monthlySalaryBasis: number,
  taxableMonthlyIncome: number,
  config: SystemPrivatePayrollConfig = DEFAULT_SYSTEM_PRIVATE_CONFIG
): {
  sssEmployee: number;
  sssEmployer: number;
  sssEcEmployer: number;
  philhealthEmployee: number;
  philhealthEmployer: number;
  pagibigEmployee: number;
  pagibigEmployer: number;
  withholdingTax: number;
} {
  const basis = Math.max(0, monthlySalaryBasis);

  // 1. SSS (round MSC to nearest 500 step clamped between minMsc & maxMsc)
  const rawMsc = Math.round(basis / 500) * 500;
  const msc =
    basis <= 0
      ? 0
      : Math.min(config.sss.maxMsc, Math.max(config.sss.minMsc, rawMsc));
  const sssEmployee = Math.round(msc * config.sss.employeeRate * 100) / 100;
  const sssEmployer = Math.round(msc * config.sss.employerRate * 100) / 100;
  const sssEcEmployer =
    msc <= 0
      ? 0
      : msc < config.sss.ecThresholdSalary
      ? config.sss.ecBelowThreshold
      : config.sss.ecAboveThreshold;

  // 2. PhilHealth (5% on [floor, ceiling], split EE/ER)
  const phBasis =
    basis <= 0
      ? 0
      : Math.min(
          config.philhealth.salaryCeiling,
          Math.max(config.philhealth.salaryFloor, basis)
        );
  const phTotal = phBasis * config.philhealth.premiumRate;
  const philhealthEmployee =
    Math.round(phTotal * config.philhealth.employeeShareRatio * 100) / 100;
  const philhealthEmployer = Math.round((phTotal - philhealthEmployee) * 100) / 100;

  // 3. Pag-IBIG (1% <= 1500, 2% > 1500, capped at salaryCap)
  const pagBasis = Math.min(config.pagibig.salaryCap, basis);
  const eeRate =
    basis <= 1500 ? config.pagibig.employeeRateLow : config.pagibig.employeeRateHigh;
  const pagibigEmployee = Math.round(pagBasis * eeRate * 100) / 100;
  const pagibigEmployer =
    Math.round(pagBasis * config.pagibig.employerRate * 100) / 100;

  // 4. Withholding Tax (BIR TRAIN Law brackets on taxable = taxableMonthlyIncome - statutory EE)
  const netTaxable = Math.max(
    0,
    taxableMonthlyIncome - sssEmployee - philhealthEmployee - pagibigEmployee
  );
  let withholdingTax = 0;
  for (const bracket of config.taxBracketsMonthly) {
    const withinMin = netTaxable >= bracket.minMonthlyTaxable;
    const withinMax =
      bracket.maxMonthlyTaxable === null ||
      netTaxable <= bracket.maxMonthlyTaxable;
    if (withinMin && withinMax) {
      const excess = Math.max(0, netTaxable - bracket.minMonthlyTaxable);
      withholdingTax =
        Math.round((bracket.baseTax + excess * bracket.excessRate) * 100) / 100;
      break;
    }
  }

  return {
    sssEmployee,
    sssEmployer,
    sssEcEmployer,
    philhealthEmployee,
    philhealthEmployer,
    pagibigEmployee,
    pagibigEmployer,
    withholdingTax,
  };
}

export function calculatePrivateSalary(
  state: PrivatePayrollMonthState,
  holidayEntries: PrivateHolidayDayEntry[],
  config: SystemPrivatePayrollConfig = DEFAULT_SYSTEM_PRIVATE_CONFIG
): PrivateSalaryCalculation {
  const daysInMonth = getDaysInMonth(state.year, state.month);
  const restSet = new Set(state.restDays);
  const holidaySet = new Set(holidayEntries.map((h) => h.day));
  const absentSet = new Set(state.absentDays);
  const unpaidSet = new Set(state.unpaidLeaveDays);
  const paidLeaveSet = new Set(state.paidLeaveDays);

  // Prevent double-deduction: a scheduled rest day is NEVER counted as an unexcused absence
  const cleanWorkedDays = Array.from(new Set(state.workedDays)).filter(
    (d) =>
      d >= 1 &&
      d <= daysInMonth &&
      !absentSet.has(d) &&
      !unpaidSet.has(d) &&
      !paidLeaveSet.has(d)
  );
  const cleanAbsentDays = Array.from(absentSet).filter(
    (d) => d >= 1 && d <= daysInMonth && !restSet.has(d) && !paidLeaveSet.has(d)
  );
  const cleanUnpaidLeaveDays = Array.from(unpaidSet).filter(
    (d) => d >= 1 && d <= daysInMonth && !restSet.has(d) && !cleanAbsentDays.includes(d)
  );
  const cleanPaidLeaveDays = Array.from(paidLeaveSet).filter(
    (d) => d >= 1 && d <= daysInMonth && !restSet.has(d)
  );

  let scheduledWorkDaysInMonth = 0;
  const restDowSet = new Set(state.restDaysOfWeek);
  for (let d = 1; d <= daysInMonth; d += 1) {
    const dow = new Date(state.year, state.month - 1, d).getDay();
    if (!restDowSet.has(dow)) scheduledWorkDaysInMonth += 1;
  }

  const derived = deriveRatesFromMonthlyBasic(
    state.monthlyBasicSalary,
    state.workScheduleType,
    state.workDaysOfWeek.length,
    config.holidayPolicy.monthlyWorkDaysDivisor
  );
  const effectiveDailyRate =
    state.dailyRate > 0 ? state.dailyRate : derived.dailyRate;
  const effectiveHourlyRate =
    state.hourlyRate > 0 ? state.hourlyRate : effectiveDailyRate / 8;

  // Holiday calculation
  const holidaySummary = calculatePrivateHolidayMonth(
    holidayEntries,
    effectiveDailyRate,
    effectiveHourlyRate,
    state.employmentType,
    config
  );

  // Avoid double-paying attended holidays inside regular worked days for daily-paid/hourly-paid
  const attendedHolidayDaySet = new Set(
    holidayEntries.filter((h) => h.attended).map((h) => h.day)
  );
  const regularWorkedNonHolidayCount = cleanWorkedDays.filter(
    (d) => !attendedHolidayDaySet.has(d)
  ).length;

  let basicSalary = 0;
  let payableDaysCount = 0;

  if (state.employmentType === 'monthly_paid') {
    const unpaidAbsenceCount =
      cleanAbsentDays.length +
      cleanUnpaidLeaveDays.length +
      (state.deductRestDaysForMonthlyPaid ? state.restDays.length : 0);
    const absenceDeduction = unpaidAbsenceCount * effectiveDailyRate;
    basicSalary = Math.max(0, state.monthlyBasicSalary - absenceDeduction);
    payableDaysCount = Math.max(
      0,
      cleanWorkedDays.length + cleanPaidLeaveDays.length
    );
  } else if (state.employmentType === 'daily_paid') {
    // Daily paid earns for actual working days worked + paid leaves (+ paid rest days if policy allows)
    const restPayable = state.paidRestDayForDailyPaid ? state.restDays.length : 0;
    payableDaysCount =
      regularWorkedNonHolidayCount + cleanPaidLeaveDays.length + restPayable;
    basicSalary = payableDaysCount * effectiveDailyRate;
  } else {
    // Hourly paid: 8 hours per regular working day worked + paid leave
    payableDaysCount = regularWorkedNonHolidayCount + cleanPaidLeaveDays.length;
    basicSalary = payableDaysCount * 8 * effectiveHourlyRate;
  }

  basicSalary = Math.round(basicSalary * 100) / 100;

  // Overtime hours (sum of day-level OT + aggregate regularOvertimeHours)
  const dayOtSum = Object.values(state.overtimeHoursByDay || {}).reduce(
    (sum, hrs) => sum + Math.max(0, Number(hrs) || 0),
    0
  );
  const totalRegularOtHours = Math.max(
    dayOtSum,
    Number(state.regularOvertimeHours) || 0
  );
  const overtimePay =
    Math.round(
      totalRegularOtHours *
        effectiveHourlyRate *
        config.holidayPolicy.overtimeRegularMultiplier *
        100
    ) / 100;

  // Rest day work (non-holiday) pays 130% hourly (for monthly paid, or 130% full for daily paid)
  const restDayHourlyRate = effectiveHourlyRate * 1.3;
  const restDayPay =
    Math.round(
      Math.max(0, Number(state.restDayHoursWorked) || 0) * restDayHourlyRate * 100
    ) / 100;

  // Night shift differential (+10% on regular NSD hours + holiday NSD)
  const regularNsdPay =
    Math.round(
      Math.max(0, Number(state.nsdHours) || 0) *
        effectiveHourlyRate *
        (config.holidayPolicy.nightShiftDiffPercent / 100) *
        100
    ) / 100;
  const nightShiftDiffPay =
    Math.round((regularNsdPay + holidaySummary.totalHolidayNsdPay) * 100) / 100;

  const regularHolidayPay = holidaySummary.totalRegularHolidayEarnings;
  const specialHolidayPay = holidaySummary.totalSpecialHolidayEarnings;
  const holidayRestAndOt =
    holidaySummary.totalRestDayPremium + holidaySummary.totalHolidayOvertime;

  const otherAllowances = Math.max(0, Number(state.otherAllowances) || 0);
  const incentivesBonuses = Math.max(0, Number(state.incentivesBonuses) || 0);

  const totalAdditionalEarnings =
    Math.round(
      (overtimePay +
        holidaySummary.totalHolidayOvertime +
        nightShiftDiffPay +
        regularHolidayPay +
        specialHolidayPay +
        restDayPay +
        holidaySummary.totalRestDayPremium +
        otherAllowances +
        incentivesBonuses) *
        100
    ) / 100;

  const grossSalary =
    Math.round((basicSalary + totalAdditionalEarnings) * 100) / 100;

  // Compute Statutory Rates (SSS & PhilHealth based on Basic Salary, Taxable income excludes non-taxable allowances where applicable; here basic + OT + holiday + incentives)
  const statutoryBasis =
    state.employmentType === 'monthly_paid'
      ? state.monthlyBasicSalary
      : basicSalary;
  const taxableGross = Math.max(0, grossSalary - otherAllowances);
  const statutory = computeStatutoryContributions(
    statutoryBasis,
    taxableGross,
    config
  );

  const sssEmployee = state.autoComputeStatutory
    ? statutory.sssEmployee
    : Math.max(0, Number(state.manualSssEmployee) || 0);
  const philhealthEmployee = state.autoComputeStatutory
    ? statutory.philhealthEmployee
    : Math.max(0, Number(state.manualPhilhealthEmployee) || 0);
  const pagibigEmployee = state.autoComputeStatutory
    ? statutory.pagibigEmployee
    : Math.max(0, Number(state.manualPagibigEmployee) || 0);
  const withholdingTax = state.autoComputeStatutory
    ? statutory.withholdingTax
    : Math.max(0, Number(state.manualWithholdingTax) || 0);

  const cashAdvance = Math.max(0, Number(state.cashAdvance) || 0);
  const companyLoan = Math.max(0, Number(state.companyLoan) || 0);
  const otherDeductions = Math.max(0, Number(state.otherDeductions) || 0);

  const totalEmployeeDeductions =
    Math.round(
      (sssEmployee +
        philhealthEmployee +
        pagibigEmployee +
        withholdingTax +
        cashAdvance +
        companyLoan +
        otherDeductions) *
        100
    ) / 100;

  const totalEmployerContributions =
    Math.round(
      (statutory.sssEmployer +
        statutory.sssEcEmployer +
        statutory.philhealthEmployer +
        statutory.pagibigEmployer) *
        100
    ) / 100;

  const estimatedNetSalary =
    Math.round((grossSalary - totalEmployeeDeductions) * 100) / 100;
  const actualTakeHomePay =
    Math.round(
      ((Number(state.actualFirstPaydaySalary) || 0) +
        (Number(state.actualSecondPaydaySalary) || 0)) *
        100
    ) / 100;

  // Split into First Payday (15th) and Second Payday (30th / End of month)
  const baseNonHoliday = Math.max(
    0,
    grossSalary - holidaySummary.totalHolidayPay
  );
  const firstPaydayGross =
    Math.round(
      (baseNonHoliday / 2 + holidaySummary.firstPaydayHolidayPay) * 100
    ) / 100;
  const secondPaydayGross =
    Math.round(
      (baseNonHoliday / 2 + holidaySummary.secondPaydayHolidayPay) * 100
    ) / 100;

  const firstPaydayDeductions =
    Math.round((totalEmployeeDeductions / 2) * 100) / 100;
  const secondPaydayDeductions =
    Math.round((totalEmployeeDeductions - firstPaydayDeductions) * 100) / 100;

  const firstPaydayNet =
    Math.round((firstPaydayGross - firstPaydayDeductions) * 100) / 100;
  const secondPaydayNet =
    Math.round((secondPaydayGross - secondPaydayDeductions) * 100) / 100;

  return {
    effectiveDailyRate: Math.round(effectiveDailyRate * 100) / 100,
    effectiveHourlyRate: Math.round(effectiveHourlyRate * 100) / 100,
    scheduledWorkDaysInMonth,
    actualDaysWorked: cleanWorkedDays.length,
    restDaysCount: state.restDays.length,
    paidLeaveCount: cleanPaidLeaveDays.length,
    unpaidLeaveCount: cleanUnpaidLeaveDays.length,
    absentCount: cleanAbsentDays.length,
    payableDaysCount,
    basicSalary,
    overtimePay:
      Math.round((overtimePay + holidaySummary.totalHolidayOvertime) * 100) /
      100,
    nightShiftDiffPay,
    regularHolidayPay,
    specialHolidayPay,
    restDayPay:
      Math.round((restDayPay + holidaySummary.totalRestDayPremium) * 100) / 100,
    otherAllowances,
    incentivesBonuses,
    totalAdditionalEarnings,
    grossSalary,
    sssEmployee,
    philhealthEmployee,
    pagibigEmployee,
    withholdingTax,
    cashAdvance,
    companyLoan,
    otherDeductions,
    totalEmployeeDeductions,
    sssEmployer: statutory.sssEmployer,
    sssEcEmployer: statutory.sssEcEmployer,
    philhealthEmployer: statutory.philhealthEmployer,
    pagibigEmployer: statutory.pagibigEmployer,
    totalEmployerContributions,
    estimatedNetSalary,
    actualTakeHomePay,
    firstPaydayGross,
    firstPaydayDeductions,
    firstPaydayNet,
    secondPaydayGross,
    secondPaydayDeductions,
    secondPaydayNet,
    holidaySummary: {
      ...holidaySummary,
      totalHolidayOvertime:
        Math.round(holidaySummary.totalHolidayOvertime * 100) / 100,
    },
  };
}

export function createDefaultThirteenthMonthRecord(
  year: number,
  defaultMonthlyBasic = 20000
): PrivateThirteenthMonthRecord {
  const rows: ThirteenthMonthRow[] = MONTH_NAMES.map((name, idx) => ({
    month: idx + 1,
    monthName: name,
    active: true,
    monthlyBasicSalary: defaultMonthlyBasic,
    actualBasicSalaryEarned: defaultMonthlyBasic,
    unpaidAbsenceAdjustment: 0,
    qualifyingBasicAdjustment: 0,
    notes: '',
  }));

  const defaultEst = defaultMonthlyBasic;
  const recSavings = Math.round(defaultEst * 0.25);
  const recEmergency = Math.round(defaultEst * 0.2);

  return {
    year,
    hireDate: '',
    separationDate: '',
    previouslyReceivedAmount: 0,
    paymentStatus: 'not_yet_received',
    rows,
    budgetAllocations: {
      savings: recSavings,
      emergencyFund: recEmergency,
      christmasExpenses: Math.round(defaultEst * 0.15),
      familyNeeds: Math.round(defaultEst * 0.15),
      debtPayments: 0,
      personalNeeds: Math.round(defaultEst * 0.1),
      futureInvestments: 0,
      otherExpenses: 0,
    },
  };
}

export function calculateThirteenthMonthSummary(
  record: PrivateThirteenthMonthRecord
): {
  totalBasicSalaryEarned: number;
  totalUnpaidAdjustments: number;
  totalQualifyingAdjustments: number;
  netQualifyingBasicEarnings: number;
  estimatedThirteenthMonthPay: number;
  previouslyReceivedAmount: number;
  remainingExpectedAmount: number;
  activeMonthsCount: number;
  budgetAllocatedTotal: number;
  budgetRemainingBalance: number;
  savingsReservePercent: number;
} {
  let totalBasicSalaryEarned = 0;
  let totalUnpaidAdjustments = 0;
  let totalQualifyingAdjustments = 0;
  let activeMonthsCount = 0;

  record.rows.forEach((row) => {
    if (!row.active) return;
    activeMonthsCount += 1;
    totalBasicSalaryEarned += Math.max(0, Number(row.actualBasicSalaryEarned) || 0);
    totalUnpaidAdjustments += Math.max(0, Number(row.unpaidAbsenceAdjustment) || 0);
    totalQualifyingAdjustments += Math.max(
      0,
      Number(row.qualifyingBasicAdjustment) || 0
    );
  });

  const netQualifyingBasicEarnings = Math.max(
    0,
    totalBasicSalaryEarned + totalQualifyingAdjustments - totalUnpaidAdjustments
  );
  const estimatedThirteenthMonthPay =
    Math.round((netQualifyingBasicEarnings / 12) * 100) / 100;
  const previouslyReceivedAmount = Math.max(
    0,
    Number(record.previouslyReceivedAmount) || 0
  );
  const remainingExpectedAmount = Math.max(
    0,
    Math.round((estimatedThirteenthMonthPay - previouslyReceivedAmount) * 100) /
      100
  );

  const alloc = record.budgetAllocations;
  const budgetAllocatedTotal =
    Math.max(0, Number(alloc.savings) || 0) +
    Math.max(0, Number(alloc.emergencyFund) || 0) +
    Math.max(0, Number(alloc.christmasExpenses) || 0) +
    Math.max(0, Number(alloc.familyNeeds) || 0) +
    Math.max(0, Number(alloc.debtPayments) || 0) +
    Math.max(0, Number(alloc.personalNeeds) || 0) +
    Math.max(0, Number(alloc.futureInvestments) || 0) +
    Math.max(0, Number(alloc.otherExpenses) || 0);

  const budgetRemainingBalance =
    Math.round((estimatedThirteenthMonthPay - budgetAllocatedTotal) * 100) / 100;

  const reservedCombined =
    Math.max(0, Number(alloc.savings) || 0) +
    Math.max(0, Number(alloc.emergencyFund) || 0) +
    Math.max(0, Number(alloc.futureInvestments) || 0);
  const savingsReservePercent =
    estimatedThirteenthMonthPay > 0
      ? Math.round((reservedCombined / estimatedThirteenthMonthPay) * 100)
      : 0;

  return {
    totalBasicSalaryEarned: Math.round(totalBasicSalaryEarned * 100) / 100,
    totalUnpaidAdjustments: Math.round(totalUnpaidAdjustments * 100) / 100,
    totalQualifyingAdjustments:
      Math.round(totalQualifyingAdjustments * 100) / 100,
    netQualifyingBasicEarnings:
      Math.round(netQualifyingBasicEarnings * 100) / 100,
    estimatedThirteenthMonthPay,
    previouslyReceivedAmount,
    remainingExpectedAmount,
    activeMonthsCount,
    budgetAllocatedTotal: Math.round(budgetAllocatedTotal * 100) / 100,
    budgetRemainingBalance,
    savingsReservePercent,
  };
}

export function createDefaultPrivateBenefitsProfile(): PrivateBenefitsProfile {
  return {
    sssNumberLabel: '',
    philhealthNumberLabel: '',
    pagibigNumberLabel: '',
    vacationLeaveTotal: 10,
    vacationLeaveUsed: 0,
    sickLeaveTotal: 10,
    sickLeaveUsed: 0,
    emergencyLeaveTotal: 3,
    emergencyLeaveUsed: 0,
    companyItems: [
      {
        id: 'cb-rice',
        name: 'Rice Subsidy / Meal Allowance',
        category: 'allowance',
        estimatedValue: 2000,
        frequency: 'monthly',
        notes: 'De minimis non-taxable allowance up to ₱2,000/month',
      },
      {
        id: 'cb-hmo',
        name: 'Company HMO Health Card',
        category: 'other_company',
        estimatedValue: 15000,
        frequency: 'annual',
        notes: 'In-patient & out-patient HMO coverage',
      },
    ],
  };
}

export function convertPrivateExpenseToPeriodAmount(
  amount: number,
  frequency: ExpenseFrequency,
  workDaysPerMonth = 22
): number {
  const safe = Math.max(0, Number(amount) || 0);
  switch (frequency) {
    case 'daily':
      return safe * Math.max(1, workDaysPerMonth);
    case 'weekly':
      return safe * 4;
    case 'quincenal':
      return safe * 2;
    case 'monthly':
    default:
      return safe;
  }
}

export function calculatePrivateBudgetByScope(
  scope: PrivatePaydayScope,
  salaryCalc: PrivateSalaryCalculation,
  monthState: PrivatePayrollMonthState,
  expenses: PrivateExpenseItem[],
  thirteenthEstNet: number,
  savingsAllocationMonthly: number,
  emergencyAllocationMonthly: number
): {
  grossPay: number;
  estimatedNetPay: number;
  actualTakeHomePay: number;
  effectivePayBase: number;
  totalDeductions: number;
  scopedExpenses: (PrivateExpenseItem & { periodAmount: number })[];
  totalExpenses: number;
  reservedSavings: number;
  reservedEmergency: number;
  remainingBalance: number;
} {
  const workDaysBase = Math.max(1, salaryCalc.actualDaysWorked || 22);
  const filtered = expenses.filter((e) => {
    if (scope === 'monthly_budget') {
      return (
        e.assignedPayday === 'first_payday' ||
        e.assignedPayday === 'second_payday' ||
        e.assignedPayday === 'monthly_budget'
      );
    }
    return e.assignedPayday === scope;
  });

  const scopedExpenses = filtered.map((e) => {
    const monthlyEquivalent = convertPrivateExpenseToPeriodAmount(
      e.amount,
      e.frequency,
      workDaysBase
    );
    const periodAmount =
      scope === 'first_payday' || scope === 'second_payday'
        ? e.frequency === 'monthly'
          ? monthlyEquivalent
          : e.frequency === 'quincenal'
          ? e.amount
          : e.frequency === 'weekly'
          ? e.amount * 2
          : e.amount * Math.round(workDaysBase / 2)
        : scope === 'thirteenth_month'
        ? e.amount
        : monthlyEquivalent;
    return {
      ...e,
      periodAmount: Math.round(periodAmount * 100) / 100,
    };
  });

  const totalExpenses =
    Math.round(
      scopedExpenses.reduce((s, e) => s + e.periodAmount, 0) * 100
    ) / 100;

  let grossPay = 0;
  let estimatedNetPay = 0;
  let actualTakeHomePay = 0;
  let totalDeductions = 0;
  let reservedSavings = 0;
  let reservedEmergency = 0;

  if (scope === 'first_payday') {
    grossPay = salaryCalc.firstPaydayGross;
    estimatedNetPay = salaryCalc.firstPaydayNet;
    actualTakeHomePay = Number(monthState.actualFirstPaydaySalary) || 0;
    totalDeductions = salaryCalc.firstPaydayDeductions;
    reservedSavings = Math.round((savingsAllocationMonthly / 2) * 100) / 100;
    reservedEmergency = Math.round((emergencyAllocationMonthly / 2) * 100) / 100;
  } else if (scope === 'second_payday') {
    grossPay = salaryCalc.secondPaydayGross;
    estimatedNetPay = salaryCalc.secondPaydayNet;
    actualTakeHomePay = Number(monthState.actualSecondPaydaySalary) || 0;
    totalDeductions = salaryCalc.secondPaydayDeductions;
    reservedSavings = Math.round((savingsAllocationMonthly / 2) * 100) / 100;
    reservedEmergency = Math.round((emergencyAllocationMonthly / 2) * 100) / 100;
  } else if (scope === 'thirteenth_month') {
    grossPay = thirteenthEstNet;
    estimatedNetPay = thirteenthEstNet;
    actualTakeHomePay = thirteenthEstNet;
    totalDeductions = 0;
    reservedSavings = Math.round(thirteenthEstNet * 0.25 * 100) / 100;
    reservedEmergency = Math.round(thirteenthEstNet * 0.2 * 100) / 100;
  } else {
    grossPay = salaryCalc.grossSalary;
    estimatedNetPay = salaryCalc.estimatedNetSalary;
    actualTakeHomePay = salaryCalc.actualTakeHomePay;
    totalDeductions = salaryCalc.totalEmployeeDeductions;
    reservedSavings = Math.max(0, savingsAllocationMonthly);
    reservedEmergency = Math.max(0, emergencyAllocationMonthly);
  }

  const effectivePayBase =
    actualTakeHomePay > 0 ? actualTakeHomePay : estimatedNetPay;
  const remainingBalance =
    Math.round(
      (effectivePayBase - totalExpenses - reservedSavings - reservedEmergency) *
        100
    ) / 100;

  return {
    grossPay,
    estimatedNetPay,
    actualTakeHomePay,
    effectivePayBase,
    totalDeductions,
    scopedExpenses,
    totalExpenses,
    reservedSavings,
    reservedEmergency,
    remainingBalance,
  };
}
