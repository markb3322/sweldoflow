import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  Code2,
  CreditCard,
  Database,
  FileCheck2,
  FileText,
  Gift,
  HeartHandshake,
  Landmark,
  Layers,
  LayoutDashboard,
  Lock,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { EmployeeSector } from '../types/payroll';

export type AboutSectionTab =
  | 'overview'
  | 'private_company'
  | 'materials'
  | 'guide'
  | 'terms'
  | 'privacy';

export type AboutNavTargetTab =
  | 'dashboard'
  | 'calendar'
  | 'expenses'
  | 'savings'
  | 'wallet'
  | 'reports'
  | 'private_dashboard'
  | 'private_payroll'
  | 'private_holidays'
  | 'private_13th'
  | 'private_benefits'
  | 'private_budget'
  | 'private_wallet'
  | 'private_reports'
  | 'personal_dashboard'
  | 'personal_income'
  | 'personal_expenses'
  | 'personal_wallet'
  | 'personal_banks'
  | 'personal_reports'
  | 'admin_sectors'
  | 'settings';

interface AboutGuidePanelProps {
  section?: AboutSectionTab;
  onChangeSection?: (section: AboutSectionTab) => void;
  activeSector?: EmployeeSector;
  isAdminUser?: boolean;
  onNavigateTab: (tab: AboutNavTargetTab) => void;
}

const TERMS_ACK_KEY = 'sweldoflow_v1_terms_ack';

const TECH_MATERIALS = [
  {
    layer: 'Frontend Framework',
    name: 'React 19 + TypeScript 7',
    purpose:
      'Strict typed state management across both Government and Private Company payroll engines, interactive calendars, and modals.',
  },
  {
    layer: 'Private & DOLE Engine',
    name: 'privatePayrollEngine.ts + philippineHolidays.ts',
    purpose:
      'Computes Monthly/Daily/Hourly basic pay, configurable rest-day policies, DOLE holiday premiums, SSS/PhilHealth/Pag-IBIG, TRAIN withholding tax, and PD 851 13th Month Pay.',
  },
  {
    layer: 'Personal Finance Engine',
    name: 'personalMoneyEngine.ts + personalStorageSync.ts',
    purpose:
      'Independent non-employee wallet, Money-In, Expenses, dual Savings & Emergency Fund cards, bank/e-wallet tracking, and daily/weekly/monthly reporting.',
  },
  {
    layer: 'Cloud & Auth Isolation',
    name: 'Firebase Auth + Cloud Firestore (UID & Owner Scoped)',
    purpose:
      'Per-user UID and employment-sector security rules ensuring employees only read their own payroll, while Personal Money collections remain strictly owner-only.',
  },
  {
    layer: 'Build & Offline Engine',
    name: 'Vite 8 + vite-plugin-pwa',
    purpose:
      'Service Worker offline caching, installable mobile/desktop PWA support, and UID-scoped localStorage buffering with cloud sync.',
  },
  {
    layer: 'UI & Styling Material',
    name: 'Tailwind CSS v4 (@tailwindcss/vite)',
    purpose:
      'Crisp slate, sky-blue, indigo, and teal surface hierarchy, tabular-nums numeric alignment, responsive CSS grids, and print-ready styles.',
  },
  {
    layer: '3D & Chart Visuals',
    name: 'Three.js + Responsive SVG Charts + Canvas 2D',
    purpose:
      'Interactive 3D Budget Towers for Government Savings, Private Employee analytics, Personal Money 6-month charts, and 1/4 PNG receipt exports.',
  },
  {
    layer: 'Document Export',
    name: 'jsPDF + jspdf-autotable',
    purpose:
      'Bondpaper PDF reports for Private Payslips, 13th Month Pay summaries, Payday Budget reports, Government payslips, and Admin Sector compliance rosters.',
  },
];

const UI_PATTERNS = [
  {
    name: 'Three-Mode Workspace & Personal Access',
    detail:
      'Adapts the sidebar across Government, Private Company, and Personal Money Manager (Non-Employee / Stamby Mode), with Personal Money accessible to all approved users.',
  },
  {
    name: 'Private Attendance & Rest-Day Brush Calendar',
    detail:
      'Click-to-mark Worked, Rest Day, Paid Leave, Unpaid Leave, Absent, and daily Overtime hours without double-deducting rest days.',
  },
  {
    name: 'DOLE Holiday & Double-Pay Matrix',
    detail:
      'Tracks Regular, Special Non-Working, Special Working, Double Regular, and Holiday-on-Rest-Day premiums with OT >8h and 10% NSD.',
  },
  {
    name: 'Personal Wallet, Savings & Emergency Cards',
    detail:
      'Independent digital Personal Wallet paired with separate Savings Fund and Emergency Fund wallet cards plus multi-bank/e-wallet balance & transfer ledgers.',
  },
  {
    name: 'Government Digital Wallet & 1/4 PNG Receipts',
    detail:
      'Landbank-style Payroll and BPI Red-style Savings cards with reason-tagged withdrawals and thermal/1/4 PNG receipt export for Government members.',
  },
  {
    name: 'Effective-Date Statutory Config Console',
    detail:
      'Admin Portal controls SSS, PhilHealth, Pag-IBIG, TRAIN Withholding Tax brackets, DOLE multipliers, and custom holiday proclamations.',
  },
];

const PRIVATE_COMPANY_PARTS: {
  part: string;
  title: string;
  moduleLabel: string;
  tabKey: AboutNavTargetTab;
  summary: string;
  highlights: string[];
}[] = [
  {
    part: '01',
    title: 'Private Sector Registration, Approval & Data Privacy',
    moduleLabel: 'Employee Sectors',
    tabKey: 'admin_sectors',
    summary:
      'Users select Private Company Employee during registration or receive a pre-approved company invite from an administrator.',
    highlights: [
      'Two separate employee sectors: Government Employee and Private Company Employee.',
      'Four RBAC roles: System Administrator, Payroll Administrator, Government Employee, and Private Sector Employee.',
      'Strict per-user Firestore rules ensure no employee can read another employee’s private salary, deductions, or personal budget records.',
    ],
  },
  {
    part: '02',
    title: 'Private Employee Dashboard & Visual Analytics',
    moduleLabel: 'Open Private Dashboard',
    tabKey: 'private_dashboard',
    summary:
      'Executive overview of your monthly compensation, Quincenas vs. Katapusan split, statutory deductions, 13th Month progress, savings, and remaining budget.',
    highlights: [
      '10 KPI Cards: Monthly Basic Salary, Estimated Gross Salary, Estimated Net Salary, Quincenas Salary, Katapusan Salary, Total Deductions, Overtime Earnings, Estimated 13th Month Pay, Current Savings, and Remaining Budget.',
      '5 Responsive Charts: Monthly Income vs Expenses, Salary Deductions Breakdown, Annual 13th Month Pay Progress, Savings Growth, and Budget Allocation.',
      'Separate Employer Contributions panel showing SSS ER, PhilHealth ER, Pag-IBIG ER, and EC shares—never subtracted from employee take-home pay.',
    ],
  },
  {
    part: '03',
    title: 'Payroll Settings & Interactive Attendance Calendar',
    moduleLabel: 'Open Payroll & Calendar',
    tabKey: 'private_payroll',
    summary:
      'Flexible private company setup supporting monthly-paid, daily-paid, and hourly-paid workers across custom workweeks and payroll frequencies.',
    highlights: [
      'Salary & Arrangement: Company Name, Employee Name, Monthly Basic (₱12k–₱30k presets or custom), Daily Rate, Hourly Rate, Monthly/Daily/Hourly Paid types, 5-day / 6-day / Custom workweeks, 1 / 2 / Custom rest days, and Weekly / Every 15 Days / Quincenas & Katapusan / Monthly frequencies.',
      'Interactive Calendar Brush: Stamp Actual Worked Days, Rest Days, Paid Leave, Unpaid Leave, Absences, and daily Overtime hours with automatic Philippine holiday badges.',
      'Labor-Compliant Rest Day Rules: Prevents automatic Saturday/Sunday deductions and avoids double deductions for monthly-paid rest days.',
    ],
  },
  {
    part: '04',
    title: 'Private Salary Calculator & Effective-Date Statutory Rules',
    moduleLabel: 'Open Payroll & Calendar',
    tabKey: 'private_payroll',
    summary:
      'Computes Gross Salary, Additional Earnings, Employee Statutory Deductions, Estimated Net Salary, and Actual Take-Home Pay.',
    highlights: [
      'Income Breakdown: Basic Salary, Overtime Pay, Night Shift Differential, Regular & Special Holiday Pay, Rest Day Pay, Other Allowances, and Incentives/Bonuses.',
      'Employee Deductions: Auto-computed or manual overrides for SSS, PhilHealth, Pag-IBIG, BIR Withholding Tax (TRAIN brackets), Cash Advance, Company Loan, and Other Deductions.',
      'Keeps Estimated Net Salary separate from Actual Received Take-Home Pay (1st & 2nd Payday inputs) plus one-click Private Payslip PDF export.',
    ],
  },
  {
    part: '05',
    title: 'DOLE Holiday Pay & Premium Calculator',
    moduleLabel: 'Open Holiday Pay',
    tabKey: 'private_holidays',
    summary:
      'Dedicated Philippine Department of Labor and Employment (DOLE) holiday and double-pay manager synced with the national proclamation calendar.',
    highlights: [
      'Supports Regular Holidays (200% worked / 100% unworked when eligible), Special Non-Working (130%), Special Working (100%), Double Regular (300%), and Holiday on Rest Day (260% / 150% / 390%).',
      'Per-holiday controls for Attended status, Rest Day flag, Eligible Unworked day-before rule, hours worked, Overtime >8h, and 10% Night Shift Differential (10 PM–6 AM).',
      'Assign each holiday payout to First Payday, Second Payday, or Split 50/50 and add custom local or company proclamations.',
    ],
  },
  {
    part: '06',
    title: '13th Month Pay Management & Budget Planner (PD 851)',
    moduleLabel: 'Open 13th Month Pay',
    tabKey: 'private_13th',
    summary:
      'Calculates your statutory 13th Month Pay based on actual basic salary earned during the calendar year divided by 12, then helps allocate the payout responsibly.',
    highlights: [
      'January–December Basic Salary Ledger supporting mid-year hire dates, separation dates, unpaid absence deductions, and qualifying basic salary adjustments.',
      'Excludes overtime, holiday premiums, and non-basic allowances by default unless governed by company policy.',
      'Tracks Previously Received Amount, Remaining Expected Pay, Payment Status (Not Yet Received / Partially Received / Fully Received), PDF export, and a dedicated 13th Month Pay Budget Planner with Savings & Emergency Fund protection alerts.',
    ],
  },
  {
    part: '07',
    title: 'Private Employee Benefits & Leave Credits Tracker',
    moduleLabel: 'Open Benefits Tracker',
    tabKey: 'private_benefits',
    summary:
      'Separates mandatory government statutory benefits from additional employer-provided leaves, allowances, and bonuses.',
    highlights: [
      'Statutory Benefits Section: Live readout of monthly and annual SSS, PhilHealth, Pag-IBIG, and PD 851 13th Month Pay coverage.',
      'Company Leave Balances: Enter total credits and monitor days used/remaining for Paid Vacation Leave (VL), Sick Leave (SL), and Emergency/Other Leave.',
      'Company Perks Ledger: Track Rice/Meal/Transportation allowances, HMO/Insurance, Performance Bonuses, and custom employer benefits.',
    ],
  },
  {
    part: '08',
    title: 'Expenses (Budget Plan) & Separate Generate Reports',
    moduleLabel: 'Open Expenses',
    tabKey: 'private_budget',
    summary:
      'Separates daily/payday expense budgeting (Expenses) from archived Payday Budget Reports, Payroll History, and PDF generation (Reports).',
    highlights: [
      'Expenses (Budget Plan): Allocate First Payday, Second Payday, Monthly, and 13th Month expenses across all 12 categories anchored on actual take-home pay.',
      'Private Multi-Bank Wallet & Savings Card: Choose BDO, BPI, Landbank, UnionBank, Atom Bank, Metrobank, GoTyme, Maya, SeaBank, or Custom Bank card styles for Payroll and Savings/Emergency vaults.',
      'Reports (Generate Reports): Generate and filter archived Payday Budget Reports, save monthly Payroll History snapshots, and export individual Payday, Payroll, and 13th Month PDFs.',
    ],
  },
];

const PRIVATE_GUIDE_STEPS: {
  step: string;
  title: string;
  tabLabel: string;
  tabKey: AboutNavTargetTab;
  instructions: string[];
}[] = [
  {
    step: '01',
    title: 'Configure Company Name, Salary & Work Schedule',
    tabLabel: 'Open Payroll & Calendar',
    tabKey: 'private_payroll',
    instructions: [
      'Enter your Company Name (optional), Employee Name, and Monthly Basic Salary (choose ₱12k–₱30k quick presets or type any custom amount).',
      'Select Employment Type (Monthly Paid, Daily Paid, or Hourly Paid), Work Schedule (5 days, 6 days, or Custom), Rest Days (1, 2, or Custom), and Payroll Frequency.',
      'Verify rest-day treatment toggles so monthly-paid workers are not penalized on off-duty weekends.',
    ],
  },
  {
    step: '02',
    title: 'Stamp Attendance, Leaves, Overtime & Holidays',
    tabLabel: 'Open Payroll & Calendar',
    tabKey: 'private_payroll',
    instructions: [
      'Pick an attendance brush (Worked, Rest Day, Paid Leave, Unpaid Leave, Absent) and click dates on the Private Attendance Calendar.',
      'Log Overtime hours, Night Shift Differential, Allowances, Incentives, and any Cash Advance or Company Loan deductions.',
      'Check Estimated Net Salary vs. Actual Take-Home Pay, then inspect separate Employer Contributions.',
    ],
  },
  {
    step: '03',
    title: 'Review DOLE Holiday & Rest-Day Premiums',
    tabLabel: 'Open Holiday Pay',
    tabKey: 'private_holidays',
    instructions: [
      'Open Holiday Pay to confirm Philippine Regular Holidays, Special Non-Working Days, or Double Holidays for the selected month.',
      'Toggle Attended, Rest Day, or Eligible Unworked status, enter hours worked or OT >8h, and choose First Payday, Second Payday, or Split.',
    ],
  },
  {
    step: '04',
    title: 'Track January–December 13th Month Pay & Allocate Budget',
    tabLabel: 'Open 13th Month Pay',
    tabKey: 'private_13th',
    instructions: [
      'Set optional Hire or Separation dates for accurate pro-rated computation, then verify actual basic salary earned per month (excluding OT/holiday pay).',
      'Record Previously Received 13th Month payouts, set Payment Status, and plan Savings, Emergency Fund, Investments, Christmas, and Family allocations.',
    ],
  },
  {
    step: '05',
    title: 'Monitor Statutory vs. Company Benefits & Leave Credits',
    tabLabel: 'Open Benefits Tracker',
    tabKey: 'private_benefits',
    instructions: [
      'Review SSS, PhilHealth, Pag-IBIG, and 13th Month statutory entitlements separately from employer-provided perks.',
      'Update Vacation Leave, Sick Leave, and Emergency Leave credits as you use them, and log company bonuses or allowances.',
    ],
  },
  {
    step: '06',
    title: 'Build Expenses Budget Plan & Generate Separate Reports',
    tabLabel: 'Open Expenses',
    tabKey: 'private_budget',
    instructions: [
      'Open Expenses to choose First Payday, Second Payday, Monthly Budget, or 13th Month Pay Budget and add Transportation, Food, Utilities, Loans, Emergency Fund, and Savings items.',
      'Open Reports to generate archived Payday Budget Reports, save monthly payroll snapshots, and export Bondpaper PDF reports anytime.',
    ],
  },
];

const GOV_GUIDE_STEPS: {
  step: string;
  title: string;
  tabLabel: string;
  tabKey: AboutNavTargetTab;
  instructions: string[];
}[] = [
  {
    step: '01',
    title: 'Set Your Full Name, Benefits & Monthly Savings',
    tabLabel: 'Open Settings',
    tabKey: 'settings',
    instructions: [
      'Enter your Full Name under Account Holder Profile so it appears on your digital Landbank/BPI cards, Receipts, and PDFs.',
      'Configure SSS, PhilHealth, Pag-IBIG, Loans, or Other deductions and choose whether each deducts on Quincenas (15th), Katapusan (30th), Both, or Split 50/50.',
      'Set your monthly Savings Fund and Emergency Fund allocations plus Important Events (Job Fair OT, OB, or custom holidays).',
    ],
  },
  {
    step: '02',
    title: 'Mark Attendance, Rate Type & Philippine Holidays',
    tabLabel: 'Open Calendar',
    tabKey: 'calendar',
    instructions: [
      'Select your employment type: Job Order (JO), Contract of Service (COS with ₱12k–₱17k monthly conversion or custom daily rate), or Regular.',
      'Click calendar dates to stamp Workdays, Absent days, OT, OB, or Philippine Holiday (with automatic holiday presets included).',
      'Review Quincenas (1–15) and Katapusan (16–End) totals updating live in the summary strip.',
    ],
  },
  {
    step: '03',
    title: 'Build Monthly Expenses & Generate Saved Entry',
    tabLabel: 'Open Expenses',
    tabKey: 'expenses',
    instructions: [
      'Click + Add Expenses to open the builder pop-up. Ungenerated months start blank so previous months never mix.',
      'Add bills or daily transportation (daily items automatically split based on 15th vs 30th workdays).',
      'Click Generate & Save Expenses to close the modal and lock the entry into both the Expenses table and Savings page table.',
    ],
  },
  {
    step: '04',
    title: 'Manage Remaining Balance & Cash-Outs in Wallet',
    tabLabel: 'Open Wallet',
    tabKey: 'wallet',
    instructions: [
      'Check your available remaining sweldo on the green Landbank-style Payroll card and your reserve vault on the separate BPI Red card.',
      'Whenever you pull cash for short needs (for example ₱500 for Pamasahe), enter the amount and reason to update the card balance immediately.',
      'Use Undo/Delete on any ledger row if you need to revert an entry.',
    ],
  },
  {
    step: '05',
    title: 'View Receipt Pop-Up, Print & Download PNG / PDF',
    tabLabel: 'Open Reports',
    tabKey: 'reports',
    instructions: [
      'Click View Receipt on the Dashboard, Expenses table (View button), or Reports tab to open the official Receipt Pop-Up.',
      'Switch between Receipt Style and 1/4 Picture (Landscape or Portrait), then click Print, DL Picture (PNG), or DL PDF.',
    ],
  },
];

const PERSONAL_GUIDE_STEPS: {
  step: string;
  title: string;
  tabLabel: string;
  tabKey: AboutNavTargetTab;
  instructions: string[];
}[] = [
  {
    step: '01',
    title: 'Record Manual Money-In (No Employer or Payroll Required)',
    tabLabel: 'Open Money-In',
    tabKey: 'personal_income',
    instructions: [
      'Open Personal Money Manager from the sidebar (available to Personal Mode users and every Government/Private member).',
      'Select a Money Type (Allowance, Gift, Business Income, Side Hustle, Remittance, or Other), enter numeric amount, pick date, and save.',
      'Search, filter, edit, or delete entries anytime with confirmation safeguards.',
    ],
  },
  {
    step: '02',
    title: 'Track Daily, Weekly & Monthly Personal Expenses',
    tabLabel: 'Open Personal Expenses',
    tabKey: 'personal_expenses',
    instructions: [
      'Choose Food, Transportation, Bills, Shopping, Personal Needs, Emergency, or Other and save with date and optional notes.',
      'Inspect Selected Day, Selected Week, and Selected Month totals automatically above your filtered expense ledger.',
    ],
  },
  {
    step: '03',
    title: 'Manage Your Digital Personal Wallet Balance',
    tabLabel: 'Open Wallet & Funds',
    tabKey: 'personal_wallet',
    instructions: [
      'Your Personal Wallet updates automatically using: Total Money-In − Total Expenses − Transfers to Funds + Withdrawals from Funds.',
      'Manually add cash or withdraw from your Personal Wallet with complete transaction logging.',
    ],
  },
  {
    step: '04',
    title: 'Use Separate Savings Fund & Emergency Fund Cards',
    tabLabel: 'Open Wallet & Funds',
    tabKey: 'personal_wallet',
    instructions: [
      'Maintain two dedicated wallet cards: Savings Fund (future goals) and Emergency Fund (unexpected needs), each with its own balance and ledger.',
      'Link deposits/withdrawals to your Personal Wallet so transfers deduct from one and add to the other without creating fake income or expenses.',
    ],
  },
  {
    step: '05',
    title: 'Register Bank / E-Wallet Cards & Record Safe Transfers',
    tabLabel: 'Open Banks & Cards',
    tabKey: 'personal_banks',
    instructions: [
      'Add BDO, BPI, Land Bank, Metrobank, UnionBank, PNB, GCash, Maya, or custom providers using only nickname, account type, optional last 4 digits, and manual balance.',
      'Use the Transfer tool to move funds across Personal Wallet, Savings Fund, Emergency Fund, and registered bank cards without distorting income or expense reports.',
    ],
  },
  {
    step: '06',
    title: 'Generate Financial Statements, Print & Export PDF / CSV',
    tabLabel: 'Open Personal Reports',
    tabKey: 'personal_reports',
    instructions: [
      'Open Reports to switch between Selected Day, Selected Week, Selected Month, or All-Time personal financial statements.',
      'Print directly to Bondpaper or export a formatted PDF Financial Statement or CSV transaction ledger anytime.',
    ],
  },
];

const TERMS_CLAUSES = [
  {
    num: '01',
    title: 'Acceptance & Personal Budgeting Scope',
    body: 'By using SweldoFlow, you agree that this application is provided strictly as a personal payroll estimation, attendance tracker, expense planner, and non-employee Personal Money Manager tool for Government, Private Company, and Personal Mode users.',
  },
  {
    num: '02',
    title: 'Calculation & Official Payslip Verification',
    body: 'All Quincenas (15th), Katapusan (30th), Weekly, Monthly, Job Order (JO), Contract of Service (COS), Overtime (OT), Night Shift Differential (NSD), DOLE Holiday, 13th Month Pay (PD 851), SSS, PhilHealth, Pag-IBIG, and BIR Withholding Tax figures are estimates computed from your inputs and configured tables. You remain responsible for verifying final net pay and statutory remittances against official employer or HR payslips.',
  },
  {
    num: '03',
    title: 'Cloud Account Isolation & Local Backup Responsibility',
    body: 'Approved users store sector-specific payroll records and owner-only Personal Money records under their own authenticated user ID in Cloud Firestore alongside offline local device caching. Always safeguard your Google account credentials and export PDF or PNG reports for permanent personal recordkeeping.',
  },
  {
    num: '04',
    title: 'No Banking Integration & No Financial/Legal Advice',
    body: 'All digital wallet cards (Landbank-style, BPI-style, Personal Wallet, Savings/Emergency Fund cards, and registered bank/e-wallet nicknames) and statutory calculators are personal budgeting tools only. SweldoFlow does not store full bank numbers, PINs, passwords, or OTPs, and does not process real bank transfers or provide certified financial, tax, or legal advice.',
  },
  {
    num: '05',
    title: 'Developer Attribution & Proper Use',
    body: 'SweldoFlow was designed and developed by Mark Brian Angco. Users may use the application freely for personal payroll and money management, provided they do not misrepresent authorship or use third-party bank, company, or government names in a misleading manner.',
  },
];

export const AboutGuidePanel: React.FC<AboutGuidePanelProps> = ({
  section: controlledSection,
  onChangeSection,
  activeSector = 'government',
  isAdminUser = false,
  onNavigateTab,
}) => {
  const [internalSection, setInternalSection] =
    useState<AboutSectionTab>('overview');
  const [guideSectorTab, setGuideSectorTab] =
    useState<EmployeeSector>(activeSector);

  useEffect(() => {
    setGuideSectorTab(activeSector);
  }, [activeSector]);

  const section = controlledSection ?? internalSection;
  const setSection = (next: AboutSectionTab) => {
    setInternalSection(next);
    onChangeSection?.(next);
  };

  const canOpenPrivateModule = activeSector === 'private' || isAdminUser;
  const canOpenGovModule = activeSector === 'government' || isAdminUser;

  const canNavigateToTab = (tabKey: AboutNavTargetTab): boolean => {
    if (tabKey === 'settings') return true;
    if (tabKey.startsWith('personal_')) return true;
    if (tabKey === 'admin_sectors') return isAdminUser;
    if (tabKey.startsWith('private_')) return canOpenPrivateModule;
    return canOpenGovModule;
  };

  const [termsAckDate, setTermsAckDate] = useState<string | null>(() => {
    try {
      return localStorage.getItem(TERMS_ACK_KEY);
    } catch {
      return null;
    }
  });

  const handleToggleTermsAck = () => {
    try {
      if (termsAckDate) {
        localStorage.removeItem(TERMS_ACK_KEY);
        setTermsAckDate(null);
      } else {
        const nowIso = new Date().toISOString();
        localStorage.setItem(TERMS_ACK_KEY, nowIso);
        setTermsAckDate(nowIso);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const activeGuideSteps =
    guideSectorTab === 'private'
      ? PRIVATE_GUIDE_STEPS
      : guideSectorTab === 'personal'
      ? PERSONAL_GUIDE_STEPS
      : GOV_GUIDE_STEPS;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header Banner */}
      <div className="glass-panel rounded-2xl p-5 sm:p-7 shadow-sm space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <p className="text-xs font-semibold text-sky-700 tracking-wide">
              SweldoFlow · Government, Private Company &amp; Personal Money Manager · Developed by Mark Brian Angco
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              About SweldoFlow, Private Company, Personal Money, Guide &amp; Privacy Act
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Explore Public/Government payroll, Private Company Employee payroll &amp; DOLE holiday tools, the standalone Personal Money Manager (Non-Employee / Stamby Mode), step-by-step guides, and RA 10173 data privacy protections.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1 p-1 bg-sky-100/80 border border-sky-200 rounded-xl shrink-0">
            {(
              [
                ['overview', 'About & Idea'],
                ['private_company', 'Private Company'],
                ['materials', 'Material & UI'],
                ['guide', 'How to Use'],
                ['terms', 'Terms & Agreement'],
                ['privacy', 'Privacy Act'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSection(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  section === key
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION 1: ABOUT, DEVELOPER & CORE IDEA */}
      {section === 'overview' && (
        <div className="space-y-6">
          {/* Developer Attribution Card */}
          <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold text-sky-700 block">
                  Developer & Creator
                </span>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  Developed by Mark Brian Angco
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Built for both Philippine Public/Government workers and Private Company employees to manage salaries, statutory deductions, 13th Month Pay, expenses, and savings clearly.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSection('private_company')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors whitespace-nowrap"
              >
                <Building2 className="w-3.5 h-3.5" />
                Private Company Modules
              </button>
              <button
                type="button"
                onClick={() => setSection('terms')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors whitespace-nowrap"
              >
                <FileCheck2 className="w-3.5 h-3.5 text-sky-700" />
                Terms & Agreement
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2 text-sky-700">
                <BookOpen className="w-4 h-4 shrink-0" />
                <h2 className="text-base font-bold text-slate-900">
                  Where the Idea Came From (Dual-Sector Concept & Purpose)
                </h2>
              </div>
              <div className="space-y-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
                <p>
                  Many Filipino workers across both sectors—whether{' '}
                  <strong className="text-slate-900">
                    Government Job Order (JO), Contract of Service (COS), and Regular employees
                  </strong>{' '}
                  or{' '}
                  <strong className="text-slate-900">
                    Private Company monthly, daily, and hourly paid workers
                  </strong>
                  —rely on pocket calendars and notebooks to verify paydays, overtime, holiday pay, deductions, and household budgets.
                </p>
                <p>
                  <strong className="text-slate-900">SweldoFlow</strong> separates public and private payroll regulations cleanly under one secure system: Government members track JO/COS/Plantilla pay, CTO, OB, and Landbank/BPI budgets, while Private Company members use dedicated attendance rest-day rules, SSS/PhilHealth/Pag-IBIG &amp; BIR withholding tax tables, DOLE Holiday &amp; Double-Pay calculators, PD 851 13th Month Pay tracking, Benefits &amp; Leave ledgers, and Payday Budget Reports.
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2 text-emerald-700">
                <Layers className="w-4 h-4 shrink-0" />
                <h2 className="text-base font-bold text-slate-900">
                  Core Design Principles
                </h2>
              </div>
              <ul className="space-y-2.5 text-xs text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Strict Sector Separation:</strong> Government payroll rules and Private DOLE/statutory rules run in dedicated modules that never mix or overwrite each other.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Per-User Data Isolation:</strong> Every employee accesses only their own salary, deductions, benefits, and budget data under their authenticated UID.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Effective-Date Statutory Tables:</strong> SSS, PhilHealth, Pag-IBIG, BIR TRAIN tax brackets, and DOLE holiday multipliers are admin-configurable by effective date.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Offline-First + PDF Ready:</strong> Works seamlessly offline with automatic cloud sync and exports Bondpaper PDFs and 1/4 PNG receipts.
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* Three-Mode Architecture Comparison */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-sky-100 pb-3">
                <div className="flex items-center gap-2 text-sky-700">
                  <Landmark className="w-4 h-4 shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    Public / Government Module
                  </h3>
                </div>
                <span className="text-[11px] font-medium text-slate-500">
                  JO · COS · Regular
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Tailored for public sector 15th (Quincenas) &amp; 30th (Katapusan) schedules, Job Order daily rates, Contract of Service ₱12k–₱17k conversions, CTO, OB, 3D Savings Towers, and Landbank/BPI-style budget cards.
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-slate-600">
                <span>Dashboard</span>
                <span aria-hidden="true">·</span>
                <span>Calendar</span>
                <span aria-hidden="true">·</span>
                <span>Expenses</span>
                <span aria-hidden="true">·</span>
                <span>Savings &amp; 3D</span>
                <span aria-hidden="true">·</span>
                <span>Wallet</span>
                <span aria-hidden="true">·</span>
                <span>Reports</span>
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-indigo-100 pb-3">
                <div className="flex items-center gap-2 text-indigo-700">
                  <Building2 className="w-4 h-4 shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    Private Company Module
                  </h3>
                </div>
                <span className="text-[11px] font-medium text-indigo-700">
                  DOLE · PD 851 · Statutory
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Complete private-sector suite covering Monthly/Daily/Hourly schedules, configurable rest-day policies, interactive attendance, SSS/PhilHealth/Pag-IBIG/BIR calculations, DOLE holiday pay, 13th Month Pay &amp; Budget Planner, Benefits/Leave Tracker, and Payday Reports.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setSection('private_company')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:text-indigo-800 hover:underline"
                >
                  Explore all 8 Private Company parts
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-teal-100 pb-3">
                <div className="flex items-center gap-2 text-teal-700">
                  <Wallet className="w-4 h-4 shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    Personal Money Manager
                  </h3>
                </div>
                <span className="text-[11px] font-medium text-teal-700">
                  Stamby · Owner-Only
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Standalone Non-Employee / Stamby Mode for manual Money-In, daily/weekly/monthly Expenses, Personal Wallet, separate Savings &amp; Emergency Fund cards, and multi-bank/e-wallet tracking—open to all approved users with strict owner-only privacy.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onNavigateTab('personal_dashboard')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                >
                  Open Personal Money Manager
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Quick Links to Other Sections */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            <button
              type="button"
              onClick={() => setSection('private_company')}
              className="glass-panel rounded-2xl p-5 text-left hover:border-indigo-300 transition-colors space-y-1.5"
            >
              <div className="flex items-center justify-between text-indigo-700">
                <Building2 className="w-4 h-4" />
                <ArrowRight className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">
                Private Company (All Parts)
              </h3>
              <p className="text-xs text-slate-500">
                Full breakdown of Dashboard, Calendar, DOLE Holidays, 13th Month, Benefits, and Payday Budgets.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSection('materials')}
              className="glass-panel rounded-2xl p-5 text-left hover:border-sky-300 transition-colors space-y-1.5"
            >
              <div className="flex items-center justify-between text-sky-700">
                <Code2 className="w-4 h-4" />
                <ArrowRight className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">
                Material Code &amp; UI Stack
              </h3>
              <p className="text-xs text-slate-500">
                Inspect React, Tailwind CSS, Private Payroll Engine, Firestore rules, Three.js, and jsPDF modules.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSection('guide')}
              className="glass-panel rounded-2xl p-5 text-left hover:border-sky-300 transition-colors space-y-1.5"
            >
              <div className="flex items-center justify-between text-emerald-700">
                <FileText className="w-4 h-4" />
                <ArrowRight className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">
                Step-by-Step User Guide
              </h3>
              <p className="text-xs text-slate-500">
                Switch between Private Company Employee and Government Employee walkthroughs.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSection('terms')}
              className="glass-panel rounded-2xl p-5 text-left hover:border-sky-300 transition-colors space-y-1.5"
            >
              <div className="flex items-center justify-between text-indigo-700">
                <FileCheck2 className="w-4 h-4" />
                <ArrowRight className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">
                Terms &amp; Agreement
              </h3>
              <p className="text-xs text-slate-500">
                Review usage terms, statutory estimation disclaimer, and developer attribution.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSection('privacy')}
              className="glass-panel rounded-2xl p-5 text-left hover:border-sky-300 transition-colors space-y-1.5"
            >
              <div className="flex items-center justify-between text-rose-700">
                <ShieldCheck className="w-4 h-4" />
                <ArrowRight className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">
                Privacy Act &amp; Security
              </h3>
              <p className="text-xs text-slate-500">
                Read RA 10173 compliance, sector salary isolation, and non-affiliation safeguards.
              </p>
            </button>
          </div>
        </div>
      )}

      {/* SECTION 2: PRIVATE COMPANY EMPLOYEE SYSTEM — ALL PARTS */}
      {section === 'private_company' && (
        <div className="space-y-6">
          {/* Private Company Hero Intro */}
          <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="space-y-1.5 max-w-3xl">
              <p className="text-xs font-semibold text-indigo-700">
                Private Company Employee Payroll &amp; Budgeting System · Philippine Labor &amp; Statutory Compliance
              </p>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                Complete Guide to Every Private Company Module
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Designed exclusively for Private Sector workers—supporting Monthly, Daily, and Hourly arrangements, custom workdays and rest days, Philippine DOLE holiday premiums, configurable SSS/PhilHealth/Pag-IBIG/BIR tax rules, PD 851 13th Month Pay, Leave &amp; Company Benefits, and Payday Budget Reports.
              </p>
            </div>

            {canOpenPrivateModule ? (
              <button
                type="button"
                onClick={() => onNavigateTab('private_dashboard')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors whitespace-nowrap self-start lg:self-auto shrink-0"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                Open Private Dashboard
              </button>
            ) : (
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                Available to Private Company Employee accounts
              </span>
            )}
          </div>

          {/* Core Workspace Pages Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {(
              [
                ['private_dashboard', 'Private Dashboard', LayoutDashboard, '10 KPIs & 5 Charts'],
                ['private_payroll', 'Payroll & Calendar', CalendarDays, 'Salary & Attendance'],
                ['private_holidays', 'Holiday Pay', Sparkles, 'DOLE Multipliers'],
                ['private_13th', '13th Month Pay', Gift, 'PD 851 & Allocator'],
                ['private_benefits', 'Benefits Tracker', HeartHandshake, 'Statutory & Leaves'],
                ['private_budget', 'Expenses', Receipt, 'Payday Budget Plan'],
                ['private_wallet', 'Bank Wallet', CreditCard, 'Multi-Bank Cards'],
                ['private_reports', 'Reports', FileText, 'Generate & PDFs'],
              ] as const
            ).map(([tabKey, label, Icon, subtitle]) => {
              const allowed = canNavigateToTab(tabKey);
              return allowed ? (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => onNavigateTab(tabKey)}
                  className="glass-panel rounded-xl p-3.5 text-left hover:border-indigo-300 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between text-indigo-700">
                    <Icon className="w-4 h-4 shrink-0" />
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </div>
                  <span className="text-xs font-bold text-slate-900 block truncate">
                    {label}
                  </span>
                  <span className="text-[11px] text-slate-500 block truncate">
                    {subtitle}
                  </span>
                </button>
              ) : (
                <div
                  key={tabKey}
                  className="glass-panel rounded-xl p-3.5 space-y-1 opacity-90"
                >
                  <div className="flex items-center justify-between text-slate-500">
                    <Icon className="w-4 h-4 shrink-0" />
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                  </div>
                  <span className="text-xs font-bold text-slate-900 block truncate">
                    {label}
                  </span>
                  <span className="text-[11px] text-slate-500 block truncate">
                    {subtitle}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Detailed Breakdown of All 8 Parts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {PRIVATE_COMPANY_PARTS.map((item) => {
              const allowed = canNavigateToTab(item.tabKey);
              return (
                <div
                  key={item.part}
                  className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3 border-b border-sky-100 pb-3">
                      <div className="space-y-0.5">
                        <span className="font-mono tabular-nums text-[11px] font-bold text-indigo-700">
                          Part {item.part}
                        </span>
                        <h3 className="text-sm sm:text-base font-bold text-slate-900">
                          {item.title}
                        </h3>
                      </div>

                      {allowed && (
                        <button
                          type="button"
                          onClick={() => onNavigateTab(item.tabKey)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                        >
                          {item.moduleLabel}
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {item.summary}
                    </p>

                    <ul className="space-y-2 text-xs text-slate-700">
                      {item.highlights.map((bullet, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Philippine Labor & Statutory Compliance Reference Table */}
          <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-sky-100 pb-3.5">
              <div className="flex items-center gap-2 text-indigo-700">
                <Award className="w-4 h-4 shrink-0" />
                <h3 className="text-base font-bold text-slate-900">
                  Private Company Philippine Statutory &amp; DOLE Calculation Standards
                </h3>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                Configurable by Effective Date in Admin Portal
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                    <th className="py-2.5 pr-4">Rule / Contribution</th>
                    <th className="py-2.5 px-3">Default Formula / Policy</th>
                    <th className="py-2.5 pl-3">Take-Home Pay Handling</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-50 text-slate-700">
                  <tr>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                      SSS Contribution
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      MSC-capped Employee Rate (5%) + Employer Share (10%) &amp; EC
                    </td>
                    <td className="py-2.5 pl-3">
                      Only Employee Share deducts from net pay; Employer Share shown separately.
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                      PhilHealth Premium
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      5% of Basic Salary (₱10k–₱100k floor/ceiling), split 50/50 EE &amp; ER
                    </td>
                    <td className="py-2.5 pl-3">
                      50% Employee Share deducts from salary; 50% Employer Share stays separate.
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                      Pag-IBIG (HDMF)
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      2% Employee &amp; 2% Employer capped at ₱10,000 MFS (₱200 EE max)
                    </td>
                    <td className="py-2.5 pl-3">
                      Employee Share deducts from net salary; Employer Share reported separately.
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                      BIR Withholding Tax
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      TRAIN Law monthly brackets after SSS, PhilHealth &amp; Pag-IBIG
                    </td>
                    <td className="py-2.5 pl-3">
                      Taxable earnings ₱20,833/mo and below remain ₱0 withholding tax.
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                      DOLE Holiday &amp; Rest Day
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      Regular 200% (Unworked 100%) · Special 130% · Double 300% · NSD +10%
                    </td>
                    <td className="py-2.5 pl-3">
                      Added to Gross Salary &amp; split cleanly between 1st and 2nd paydays.
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                      13th Month Pay (PD 851)
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      Total Basic Salary Earned (Jan–Dec) ÷ 12 (Pro-rated for hire/exit)
                    </td>
                    <td className="py-2.5 pl-3">
                      Excludes OT &amp; holiday premiums; planned via Savings &amp; Emergency reserve rules.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setGuideSectorTab('private');
                  setSection('guide');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:text-indigo-800 hover:underline"
              >
                Read the 6-Step Private Company User Guide
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              {isAdminUser && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('admin_sectors')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors"
                >
                  Open Employee Sector Management
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: MATERIAL CODE & UI SYSTEM */}
      {section === 'materials' && (
        <div className="space-y-6">
          <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="border-b border-sky-100 pb-3.5">
              <div className="flex items-center gap-2 text-sky-700">
                <Code2 className="w-4 h-4 shrink-0" />
                <h2 className="text-base font-bold text-slate-900">
                  Material Code &amp; Technical Libraries Used
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Verified libraries, calculation engines, and cloud persistence modules powering Government &amp; Private Company workflows.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                    <th className="py-2.5 pr-4">Layer</th>
                    <th className="py-2.5 px-3">Material / Package</th>
                    <th className="py-2.5 pl-3">Role in SweldoFlow</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-50">
                  {TECH_MATERIALS.map((row) => (
                    <tr key={row.layer} className="hover:bg-sky-50/40">
                      <td className="py-3 pr-4 font-semibold text-slate-700 whitespace-nowrap">
                        {row.layer}
                      </td>
                      <td className="py-3 px-3 font-mono font-semibold text-sky-800">
                        {row.name}
                      </td>
                      <td className="py-3 pl-3 text-slate-600 leading-relaxed">
                        {row.purpose}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-slate-900 border-b border-sky-100 pb-3.5">
              <Smartphone className="w-4 h-4 text-sky-700 shrink-0" />
              <h2 className="text-base font-bold">
                UI Components &amp; Interface Architecture
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {UI_PATTERNS.map((item) => (
                <div
                  key={item.name}
                  className="p-4 rounded-xl bg-sky-50/50 border border-sky-100 space-y-1"
                >
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                    {item.name}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: STEP-BY-STEP USER GUIDE */}
      {section === 'guide' && (
        <div className="space-y-4">
          {/* Sector Guide Switcher */}
          <div className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Select Employee Sector Walkthrough
              </h2>
              <p className="text-xs text-slate-500">
                Follow step-by-step setup instructions tailored to your employment sector.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-sky-100/80 border border-sky-200 rounded-xl self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setGuideSectorTab('private')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  guideSectorTab === 'private'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                Private Company
              </button>
              <button
                type="button"
                onClick={() => setGuideSectorTab('government')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  guideSectorTab === 'government'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <Landmark className="w-3.5 h-3.5" />
                Government
              </button>
              <button
                type="button"
                onClick={() => setGuideSectorTab('personal')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  guideSectorTab === 'personal'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <Wallet className="w-3.5 h-3.5" />
                Personal Money
              </button>
            </div>
          </div>

          {activeGuideSteps.map((item) => {
            const allowed = canNavigateToTab(item.tabKey);
            return (
              <div
                key={`${guideSectorTab}-${item.step}`}
                className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-sky-100 pb-3">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 tabular-nums">
                    {item.step}. {item.title}
                  </h2>
                  {allowed ? (
                    <button
                      type="button"
                      onClick={() => onNavigateTab(item.tabKey)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
                    >
                      {item.tabLabel}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                      {guideSectorTab === 'private'
                        ? 'Private Company Module'
                        : guideSectorTab === 'personal'
                        ? 'Personal Money Module'
                        : 'Government Module'}
                    </span>
                  )}
                </div>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-600">
                  {item.instructions.map((line, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono tabular-nums text-xs font-bold text-sky-700 mt-0.5 shrink-0">
                        {idx + 1})
                      </span>
                      <span className="leading-relaxed">{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {/* SECTION 5: TERMS & AGREEMENT */}
      {section === 'terms' && (
        <div className="space-y-6">
          <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 pb-4">
              <div>
                <div className="flex items-center gap-2 text-indigo-700">
                  <FileCheck2 className="w-4 h-4 shrink-0" />
                  <h2 className="text-base font-bold text-slate-900">
                    SweldoFlow Terms of Use &amp; User Agreement
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Developed by <strong className="text-slate-800">Mark Brian Angco</strong> · Effective 2026
                </p>
              </div>

              <button
                type="button"
                onClick={handleToggleTermsAck}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors whitespace-nowrap self-start sm:self-auto ${
                  termsAckDate
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {termsAckDate
                  ? `Agreed (${new Date(termsAckDate).toLocaleDateString('en-PH')})`
                  : 'I Agree to Terms'}
              </button>
            </div>

            <div className="space-y-3">
              {TERMS_CLAUSES.map((clause) => (
                <div
                  key={clause.num}
                  className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 space-y-1"
                >
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 tabular-nums">
                    {clause.num}. {clause.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {clause.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sky-100 text-xs text-slate-500">
              <span>
                Creator &amp; Lead Developer: <strong className="text-slate-900">Mark Brian Angco</strong>
              </span>
              <button
                type="button"
                onClick={() => setSection('privacy')}
                className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:text-sky-800"
              >
                View Privacy Act (RA 10173)
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 6: DATA PRIVACY ACT & BANKING DISCLAIMER */}
      {section === 'privacy' && (
        <div className="space-y-6">
          <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-emerald-700 border-b border-sky-100 pb-3.5">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <h2 className="text-base font-bold text-slate-900">
                Republic Act No. 10173 — Data Privacy Act of 2012 Compliance
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
              <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-100 space-y-2">
                <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs">
                  <Database className="w-4 h-4" />
                  Per-User UID &amp; Owner-Only Personal Money Isolation
                </div>
                <p className="text-xs text-slate-700">
                  Every user&apos;s payroll records are strictly isolated under their authenticated UID. In addition, <strong>Personal Money Manager</strong> transactions, wallet balances, Savings/Emergency funds, and registered bank cards are strictly owner-only—administrators cannot view private personal money transactions.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-sky-50/60 border border-sky-100 space-y-2">
                <div className="flex items-center gap-2 text-sky-800 font-bold text-xs">
                  <Lock className="w-4 h-4" />
                  Right to Access, Rectify &amp; Erase
                </div>
                <p className="text-xs text-slate-700">
                  Consistent with your rights as a data subject under the Philippine Data Privacy Act, you retain full ownership of your records. You can edit any month or transaction, export PDFs, or clear device &amp; cloud data anytime via Settings.
                </p>
              </div>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-rose-700 border-b border-rose-100 pb-3.5">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <h2 className="text-base font-bold text-slate-900">
                Banking &amp; Statutory Agency Non-Affiliation Notice
              </h2>
            </div>

            <div className="space-y-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
              <div className="p-4 rounded-xl bg-rose-50/50 border border-rose-100 space-y-2">
                <div className="flex items-center gap-2 font-bold text-rose-900 text-xs">
                  <CreditCard className="w-4 h-4 shrink-0" />
                  No Live Bank or Government Agency Integration
                </div>
                <ul className="space-y-1.5 text-xs text-rose-950/90 list-disc pl-5">
                  <li>
                    The <strong>Landbank-style</strong>, <strong>BPI-style</strong>, <strong>Private Multi-Bank Cards</strong>, and <strong>Personal Money Bank / E-Wallet Cards</strong> (BDO, BPI, Land Bank, Metrobank, UnionBank, PNB, GCash, Maya, Custom) plus statutory/BIR calculators are personal budgeting and manual tracking tools only.
                  </li>
                  <li>
                    SweldoFlow is <strong>not affiliated with, endorsed by, or integrated with</strong> any bank or government agency (LANDBANK, BPI, BDO, Metrobank, UnionBank, PNB, GCash, Maya, DOLE, BIR, SSS, PhilHealth, or Pag-IBIG Fund).
                  </li>
                  <li>
                    <strong>Security Protection:</strong> Only optional last 4 digits may be entered for card identification. Never enter complete bank account numbers, ATM PINs, CVV codes, OTPs, or online banking passwords anywhere in the app.
                  </li>
                  <li>
                    Always verify official payroll credits, 13th Month payouts, tax withholdings, and remittance receipts through your employer HR/payroll portal or official government agency portals.
                  </li>
                </ul>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-slate-500">
                  Want to manage or export your saved workspace data?
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateTab('settings')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors"
                >
                  Go to Settings &amp; Data Manager
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
