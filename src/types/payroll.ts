export type ExpenseFrequency = 'daily' | 'weekly' | 'quincenal' | 'monthly';
export type PaydayAssignment = 'quincenas' | 'katapusan' | 'split';
export type EmploymentType = 'job_order' | 'cos' | 'regular';
export type PayrollScope = 'whole_month' | 'quincenas' | 'katapusan';
export type ImportantEventType = 'OT' | 'OB' | 'HOLIDAY';
export type DeductionSchedule = 'both' | 'quincenas' | 'katapusan' | 'split';
export type MemberRole = 'admin' | 'member';
export type EmployeeSector = 'government' | 'private' | 'personal';
export type UserPermissionRole =
  | 'system_admin'
  | 'payroll_admin'
  | 'government_employee'
  | 'private_employee'
  | 'personal_user';
export type MemberStatus = 'pending' | 'approved' | 'rejected';

export interface MemberAccount {
  uid: string;
  email: string;
  fullName: string;
  birthday: string; // YYYY-MM-DD or ''
  role: MemberRole;
  adminRole?: UserPermissionRole;
  sector?: EmployeeSector;
  classification?: string;
  accountActive?: boolean;
  status: MemberStatus;
  inviteId: string;
  requestedAt: string;
  approvedBy: string;
  createdAtIso?: string;
  updatedAtIso?: string;
}

export interface MemberInvite {
  id: string;
  email: string;
  fullName: string;
  birthday: string; // YYYY-MM-DD or ''
  role: MemberRole;
  adminRole?: UserPermissionRole;
  sector?: EmployeeSector;
  classification?: string;
  accountActive?: boolean;
  status: MemberStatus;
  invitedBy: string;
  createdAtIso?: string;
  updatedAtIso?: string;
}

export interface ImportantEvent {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  type: ImportantEventType;
}

export interface BenefitDeductionRule {
  amount: number;
  schedule: DeductionSchedule;
}

export interface GlobalBenefitsConfig {
  sss: BenefitDeductionRule;
  philhealth: BenefitDeductionRule;
  pagibig: BenefitDeductionRule;
  loans: BenefitDeductionRule;
  other: BenefitDeductionRule;
}

export interface ExpenseItem {
  id: string;
  name: string;
  amount: number;
  frequency: ExpenseFrequency;
  assignedPayday: PaydayAssignment;
  category: string;
}

export interface DeductionsConfig {
  sss: number;
  philhealth: number;
  pagibig: number;
  loans: number;
  other: number;
}

export interface PayrollMonthState {
  monthKey: string; // YYYY-MM
  year: number;
  month: number; // 1-12
  employmentType: EmploymentType;
  dailyRate: number;
  cosMonthlyRate?: number;
  cosDivisorDays?: number;
  ctoUsedHours: number;
  quincenasOtHours: number;
  katapusanOtHours: number;
  otHourlyRate: number;
  deductions: DeductionsConfig;
  checkedRegularDays: number[]; // Mon-Fri day numbers (1..31)
  checkedOtDays: number[]; // Saturday/Sunday day numbers (1..31)
  checkedHolidayDays?: number[]; // Calendar days stamped as HOLIDAY (1..31)
  customHolidayNames?: Record<number, string>; // Optional custom holiday labels per day
  paidHolidays?: boolean; // Whether weekday holidays pay dailyRate (default true for Regular, false for JO/COS)
  gratuityEnabled?: boolean; // Job Order & COS year-end gratuity pay toggle
  gratuityMonthsWorked?: number; // Months of satisfactory service (e.g. 4+, 3-<4, 2-<3, <2)
  gratuityAmount?: number; // Computed or manually typed gratuity pay amount
  gratuityPayday?: PaydayAssignment; // Payday coverage for gratuity release (default katapusan)
  actualQuincenasSalary: number;
  actualKatapusanSalary: number;
  actualQuincenasSavings: number;
  actualKatapusanSavings: number;
  emergencyContribution: number;
  budgetGenerated: boolean;
}

export interface UserSavingsProfile {
  fullName?: string;
  savingsTarget: number;
  accumulatedSavings: number;
  emergencyFund: number;
  monthlySavingsAllocation: number;
  monthlyEmergencyAllocation: number;
}

export type WalletCardType =
  | 'landbank_payroll'
  | 'bpi_savings'
  | 'bpi_emergency'
  | 'private_payroll'
  | 'private_savings'
  | 'private_emergency';
export type WalletActionType = 'withdraw' | 'deposit';

export interface WalletTransaction {
  id: string;
  card: WalletCardType;
  action: WalletActionType;
  amount: number;
  reason: string;
  monthKey: string;
  createdAtIso: string;
}

export interface PayrollHistoryRecord {
  id: string;
  monthKey: string;
  label: string;
  dailyRate: number;
  quincenasDays: number;
  katapusanDays: number;
  quincenasExpected: number;
  katapusanExpected: number;
  quincenasActual: number;
  katapusanActual: number;
  otHours: number;
  otEarnings: number;
  totalDeductions: number;
  totalExpenses: number;
  actualSavings: number;
  emergencyContribution: number;
  savedAtIso: string;
}

export interface PeriodBudgetSummary {
  period: 'quincenas' | 'katapusan';
  label: string;
  dateRangeLabel: string;
  workingDays: number;
  absentDays: number;
  otDays: number;
  obDays: number;
  holidayDays: number;
  otHours: number;
  ctoEarnedHours: number;
  ctoUsedHours: number;
  ctoOffsetPay: number;
  regularSalary: number;
  otSalary: number;
  obSalary: number;
  holidaySalary: number;
  gratuityPay: number;
  grossSalary: number;
  deductionsShare: number;
  expectedNetSalary: number;
  actualReceivedSalary: number;
  assignedExpenses: {
    id: string;
    name: string;
    category: string;
    frequency: ExpenseFrequency;
    assignedPayday: PaydayAssignment;
    periodAmount: number;
  }[];
  totalExpenses: number;
  remainingBalance: number;
  suggestedSavings: number;
  suggestedEmergencyFund: number;
  availableSpendingMoney: number;
}

export interface MonthlyBudgetCalculation {
  employmentType: EmploymentType;
  quincenas: PeriodBudgetSummary;
  katapusan: PeriodBudgetSummary;
  totalWorkingDays: number;
  totalAbsentDays: number;
  totalOtDays: number;
  totalObDays: number;
  totalHolidayDays: number;
  totalOtHours: number;
  totalCtoEarnedHours: number;
  totalCtoUsedHours: number;
  totalCtoRemainingHours: number;
  totalCtoOffsetPay: number;
  totalRegularSalary: number;
  totalOtEarnings: number;
  totalObEarnings: number;
  totalHolidayPay: number;
  totalGratuityPay: number;
  totalGrossSalary: number;
  totalDeductions: number;
  totalExpectedTakeHome: number;
  totalActualReceived: number;
  totalMonthlyExpenses: number;
  totalRemainingBalance: number;
  totalSuggestedSavings: number;
  totalSuggestedEmergency: number;
  totalAvailableSpending: number;
  monthEvents: ImportantEvent[];
  expenseBreakdownByCategory: { category: string; amount: number }[];
}

export interface GeneratedBudgetRecord {
  id: string;
  monthKey: string;
  monthLabel: string;
  scope: PayrollScope;
  scopeLabel: string;
  employmentType: EmploymentType;
  dailyRate: number;
  quincenasDays: number;
  quincenasNet: number;
  quincenasExpenses: number;
  katapusanDays: number;
  katapusanNet: number;
  katapusanExpenses: number;
  wholeDays: number;
  wholeNet: number;
  wholeExpenses: number;
  grossPay?: number;
  deductions?: number;
  otPay?: number;
  obPay?: number;
  gratuityPay?: number;
  savingsFund?: number;
  emergencyFund?: number;
  finalRemainingBalance?: number;
  expenseCount?: number;
  expenseItems?: ExpenseItem[];
  suggestedSavings: number;
  generatedAtIso: string;
}

// ============================================================================
// PRIVATE SECTOR EMPLOYEE PAYROLL & BUDGETING SYSTEM TYPES
// ============================================================================

export type PrivateEmploymentType = 'monthly_paid' | 'daily_paid' | 'hourly_paid';
export type PrivateWorkScheduleType = '5_days' | '6_days' | 'custom';
export type PrivateRestDaysCount = 1 | 2 | 3;
export type PrivatePayrollFrequency =
  | 'weekly'
  | 'every_15_days'
  | 'quincenas_katapusan'
  | 'monthly';
export type PrivatePaydayScope =
  | 'first_payday'
  | 'second_payday'
  | 'monthly_budget'
  | 'thirteenth_month';

export type DoleHolidayClassification =
  | 'regular_holiday'
  | 'special_non_working'
  | 'special_working'
  | 'double_regular'
  | 'regular_on_rest_day'
  | 'special_on_rest_day';

export interface PrivateHolidayDayEntry {
  date: string; // YYYY-MM-DD
  day: number; // 1..31
  holidayName: string;
  classification: DoleHolidayClassification;
  attended: boolean;
  isRestDay: boolean;
  eligibleIfUnworked: boolean; // DOLE present/paid-leave day before regular holiday
  hoursWorked: number; // up to 8 regular holiday hours (0-24)
  overtimeHours: number; // hours beyond 8
  nsdHours: number; // 10pm-6am night shift differential hours
  paydayAssignment: 'first_payday' | 'second_payday' | 'split';
  companyOverridePercent?: number; // Optional company policy >= DOLE minimum
}

export interface PrivatePayrollMonthState {
  monthKey: string; // YYYY-MM
  year: number;
  month: number; // 1-12
  companyName: string;
  employeeName: string;
  monthlyBasicSalary: number;
  dailyRate: number;
  hourlyRate: number;
  employmentType: PrivateEmploymentType;
  workScheduleType: PrivateWorkScheduleType;
  workDaysOfWeek: number[]; // 0=Sun..6=Sat
  restDaysPerWeek: PrivateRestDaysCount;
  restDaysOfWeek: number[]; // 0=Sun..6=Sat
  deductRestDaysForMonthlyPaid: boolean; // false by default per PH labor rule
  paidRestDayForDailyPaid: boolean; // false by default unless company grants
  payrollFrequency: PrivatePayrollFrequency;
  // Attendance day arrays (1..31)
  workedDays: number[];
  restDays: number[];
  absentDays: number[];
  paidLeaveDays: number[];
  unpaidLeaveDays: number[];
  holidayDays: number[];
  overtimeHoursByDay: Record<number, number>;
  // Hours & Pay Adjustments
  regularOvertimeHours: number;
  restDayHoursWorked: number;
  nsdHours: number;
  otherAllowances: number; // Non-taxable / taxable allowances total
  incentivesBonuses: number;
  // Additional & Custom Deductions (Statutory SSS/PH/PagIBIG/Tax can be auto or manual override)
  autoComputeStatutory: boolean;
  manualSssEmployee: number;
  manualPhilhealthEmployee: number;
  manualPagibigEmployee: number;
  manualWithholdingTax: number;
  cashAdvance: number;
  companyLoan: number;
  otherDeductions: number;
  // Payday actuals & budget flags
  actualFirstPaydaySalary: number;
  actualSecondPaydaySalary: number;
  actualSavingsDeposit: number;
  actualEmergencyDeposit: number;
  budgetGenerated: boolean;
}

export interface PrivateHolidayDayCalculation {
  date: string;
  day: number;
  holidayName: string;
  classification: DoleHolidayClassification;
  attended: boolean;
  isRestDay: boolean;
  eligibleIfUnworked: boolean;
  hoursWorked: number;
  overtimeHours: number;
  nsdHours: number;
  paydayAssignment: 'first_payday' | 'second_payday' | 'split';
  appliedBasePercent: number;
  appliedOtPercent: number;
  regularHolidayPay: number;
  specialHolidayPay: number;
  restDayPremiumPay: number;
  holidayOvertimePay: number;
  nsdPay: number;
  totalHolidayPay: number;
}

export interface PrivateHolidayMonthSummary {
  entries: PrivateHolidayDayCalculation[];
  totalRegularHolidayEarnings: number;
  totalSpecialHolidayEarnings: number;
  totalRestDayPremium: number;
  totalHolidayOvertime: number;
  totalHolidayNsdPay: number;
  totalHolidayPay: number;
  firstPaydayHolidayPay: number;
  secondPaydayHolidayPay: number;
}

export interface PrivateSalaryCalculation {
  effectiveDailyRate: number;
  effectiveHourlyRate: number;
  scheduledWorkDaysInMonth: number;
  actualDaysWorked: number;
  restDaysCount: number;
  paidLeaveCount: number;
  unpaidLeaveCount: number;
  absentCount: number;
  payableDaysCount: number;
  // Income components
  basicSalary: number;
  overtimePay: number;
  nightShiftDiffPay: number;
  regularHolidayPay: number;
  specialHolidayPay: number;
  restDayPay: number;
  otherAllowances: number;
  incentivesBonuses: number;
  totalAdditionalEarnings: number;
  grossSalary: number;
  // Employee Statutory & Company Deductions (NEVER includes employer share)
  sssEmployee: number;
  philhealthEmployee: number;
  pagibigEmployee: number;
  withholdingTax: number;
  cashAdvance: number;
  companyLoan: number;
  otherDeductions: number;
  totalEmployeeDeductions: number;
  // Employer Contributions (displayed separately, never subtracted from take-home)
  sssEmployer: number;
  sssEcEmployer: number;
  philhealthEmployer: number;
  pagibigEmployer: number;
  totalEmployerContributions: number;
  // Net & Take-Home
  estimatedNetSalary: number;
  actualTakeHomePay: number;
  // Payday breakdown (e.g., Quincenas / Katapusan or Biweekly)
  firstPaydayGross: number;
  firstPaydayDeductions: number;
  firstPaydayNet: number;
  secondPaydayGross: number;
  secondPaydayDeductions: number;
  secondPaydayNet: number;
  holidaySummary: PrivateHolidayMonthSummary;
}

export type ThirteenthMonthPaymentStatus =
  | 'not_yet_received'
  | 'partially_received'
  | 'fully_received';

export interface ThirteenthMonthRow {
  month: number; // 1..12
  monthName: string;
  active: boolean; // supports mid-year hire or separation
  monthlyBasicSalary: number;
  actualBasicSalaryEarned: number;
  unpaidAbsenceAdjustment: number;
  qualifyingBasicAdjustment: number;
  notes: string;
}

export interface ThirteenthMonthBudgetAllocations {
  savings: number;
  emergencyFund: number;
  christmasExpenses: number;
  familyNeeds: number;
  debtPayments: number;
  personalNeeds: number;
  futureInvestments: number;
  otherExpenses: number;
}

export interface PrivateThirteenthMonthRecord {
  year: number;
  hireDate: string; // YYYY-MM-DD or ''
  separationDate: string; // YYYY-MM-DD or ''
  previouslyReceivedAmount: number;
  paymentStatus: ThirteenthMonthPaymentStatus;
  rows: ThirteenthMonthRow[];
  budgetAllocations: ThirteenthMonthBudgetAllocations;
}

export interface PrivateCompanyBenefitItem {
  id: string;
  name: string;
  category: 'bonus' | 'allowance' | 'leave' | 'other_company';
  estimatedValue: number;
  frequency: 'monthly' | 'annual' | 'one_time';
  notes: string;
}

export interface PrivateBenefitsProfile {
  sssNumberLabel: string;
  philhealthNumberLabel: string;
  pagibigNumberLabel: string;
  vacationLeaveTotal: number;
  vacationLeaveUsed: number;
  sickLeaveTotal: number;
  sickLeaveUsed: number;
  emergencyLeaveTotal: number;
  emergencyLeaveUsed: number;
  companyItems: PrivateCompanyBenefitItem[];
  payrollBankId?: string;
  payrollBankName?: string;
  payrollBankLast4?: string;
  savingsBankId?: string;
  savingsBankName?: string;
  savingsBankLast4?: string;
}

export interface PrivateExpenseItem {
  id: string;
  monthKey: string;
  name: string;
  category: string;
  amount: number;
  frequency: ExpenseFrequency;
  assignedPayday: PrivatePaydayScope;
}

export interface PrivateGeneratedBudgetRecord {
  id: string;
  monthKey: string;
  monthLabel: string;
  scope: PrivatePaydayScope;
  scopeLabel: string;
  grossSalary: number;
  estimatedNetSalary: number;
  actualTakeHomePay: number;
  totalDeductions: number;
  totalExpenses: number;
  reservedSavings: number;
  reservedEmergency: number;
  remainingBalance: number;
  expenseItems: PrivateExpenseItem[];
  generatedAtIso: string;
}

export interface PrivatePayrollHistoryRecord {
  id: string;
  monthKey: string;
  label: string;
  employmentType: PrivateEmploymentType;
  monthlyBasicSalary: number;
  grossSalary: number;
  overtimeEarnings: number;
  holidayPay: number;
  totalEmployeeDeductions: number;
  estimatedNetSalary: number;
  actualTakeHomePay: number;
  totalExpenses: number;
  savingsAllocated: number;
  savedAtIso: string;
}

// Configurable Effective-Date Statutory & DOLE System Settings (Admin Managed)
export interface SssRateConfig {
  effectiveDate: string;
  minMsc: number;
  maxMsc: number;
  employeeRate: number; // e.g., 0.045 (4.5%) or 0.05 (5%)
  employerRate: number; // e.g., 0.095 (9.5%) or 0.10 (10%)
  ecBelowThreshold: number; // e.g., 10
  ecAboveThreshold: number; // e.g., 30
  ecThresholdSalary: number; // e.g., 15000
}

export interface PhilhealthRateConfig {
  effectiveDate: string;
  premiumRate: number; // e.g., 0.05 (5%)
  salaryFloor: number; // e.g., 10000
  salaryCeiling: number; // e.g., 100000
  employeeShareRatio: number; // e.g., 0.5 (50%)
}

export interface PagibigRateConfig {
  effectiveDate: string;
  employeeRateLow: number; // e.g., 0.01 (<= 1500)
  employeeRateHigh: number; // e.g., 0.02 (> 1500)
  employerRate: number; // e.g., 0.02
  salaryCap: number; // e.g., 10000 (2024+ MFS cap)
}

export interface WithholdingTaxBracket {
  minMonthlyTaxable: number;
  maxMonthlyTaxable: number | null; // null = no upper limit
  baseTax: number;
  excessRate: number; // e.g. 0.15
}

export interface DoleHolidayPolicyConfig {
  effectiveDate: string;
  regularWorkedPercent: number; // DOLE min 200
  regularUnworkedPercent: number; // DOLE min 100
  regularRestDayPercent: number; // DOLE min 260
  specialNonWorkingWorkedPercent: number; // DOLE min 130
  specialNonWorkingRestDayPercent: number; // DOLE min 150
  specialWorkingWorkedPercent: number; // DOLE min 100
  doubleRegularWorkedPercent: number; // DOLE min 300
  doubleRegularRestDayPercent: number; // DOLE min 390
  overtimeRegularMultiplier: number; // 1.25
  overtimeHolidayMultiplier: number; // 1.30 on top of holiday hourly rate
  nightShiftDiffPercent: number; // min 10
  monthlyWorkDaysDivisor: number; // default 261 or 313
}

export interface SystemPrivatePayrollConfig {
  effectiveDate: string;
  updatedBy: string;
  sss: SssRateConfig;
  philhealth: PhilhealthRateConfig;
  pagibig: PagibigRateConfig;
  taxBracketsMonthly: WithholdingTaxBracket[];
  holidayPolicy: DoleHolidayPolicyConfig;
  thirteenthMonthRules: {
    excludeOvertimeAndHoliday: boolean;
    recommendedMinSavingsPercent: number;
    recommendedMinEmergencyPercent: number;
  };
  defaultCompanyName: string;
  defaultDailyScheduleDays: number;
  customHolidayOverrides: {
    date: string;
    name: string;
    classification: DoleHolidayClassification;
  }[];
}

// --- Personal Money Manager (Non-Employee / Stamby Mode) ---
export type PersonalIncomeCategory =
  | 'Allowance'
  | 'Gift'
  | 'Business Income'
  | 'Side Hustle'
  | 'Remittance'
  | 'Other';

export type PersonalExpenseCategory =
  | 'Food'
  | 'Transportation'
  | 'Bills'
  | 'Shopping'
  | 'Personal Needs'
  | 'Emergency'
  | 'Other';

export type PersonalTransactionKind =
  | 'income'
  | 'expense'
  | 'wallet_add'
  | 'wallet_withdraw'
  | 'transfer';

export type PersonalAccountTarget =
  | 'external'
  | 'wallet'
  | 'savings'
  | 'emergency'
  | 'bank';

export type PersonalBankAccountType =
  | 'Savings'
  | 'Checking'
  | 'E-Wallet'
  | 'Debit / Cash Card'
  | 'Other';

export interface PersonalMoneyTransaction {
  id: string;
  kind: PersonalTransactionKind;
  category: string;
  fromAccount: PersonalAccountTarget;
  toAccount: PersonalAccountTarget;
  bankAccountId: string;
  bankAccountLabel: string;
  amount: number;
  date: string; // YYYY-MM-DD
  notes: string;
  createdAtIso: string;
}

export interface PersonalBankAccount {
  id: string;
  bankName: string;
  nickname: string;
  accountType: PersonalBankAccountType;
  last4: string; // Optional 4 digits only
  balance: number;
  createdAtIso: string;
  updatedAtIso: string;
}
