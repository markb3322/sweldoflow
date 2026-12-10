import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  Check,
  CreditCard,
  Eye,
  EyeOff,
  Palette,
  PiggyBank,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  PrivateBenefitsProfile,
  PrivateExpenseItem,
  PrivateGeneratedBudgetRecord,
  PrivatePayrollMonthState,
  PrivateSalaryCalculation,
  UserSavingsProfile,
  WalletActionType,
  WalletCardType,
  WalletTransaction,
} from '../types/payroll';
import { calculatePrivateBudgetByScope } from '../utils/privatePayrollEngine';
import { formatPeso, MONTH_NAMES } from '../utils/payrollEngine';

export interface BankCardTheme {
  id: string;
  label: string;
  shortCode: string;
  isCustom?: boolean;
  cardGradient: string;
  cardBorder: string;
  ribbonGradient: string;
  badgeClass: string;
  chipVariant: 'gold' | 'silver';
  networkLabel: string;
  binPrefix: string;
  defaultLast4: string;
  subTextClass: string;
  accentTextClass: string;
  actionButtonClass: string;
  selectedButtonBg: string;
  ledgerTextClass: string;
}

export const BANK_CARD_THEMES: BankCardTheme[] = [
  {
    id: 'bdo',
    label: 'BDO Unibank',
    shortCode: 'BDO',
    cardGradient: 'bg-gradient-to-br from-[#00338d] via-[#002366] to-[#00143d]',
    cardBorder: 'border-blue-800/70',
    ribbonGradient: 'bg-gradient-to-r from-[#facc15] via-[#fde047] to-[#eab308]',
    badgeClass: 'bg-[#facc15] text-[#002366]',
    chipVariant: 'gold',
    networkLabel: 'VISA DEBIT',
    binPrefix: '4532',
    defaultLast4: '4019',
    subTextClass: 'text-blue-100/90',
    accentTextClass: 'text-yellow-200',
    actionButtonClass: 'bg-[#facc15] text-[#002366] hover:bg-yellow-300',
    selectedButtonBg: 'bg-[#002366] text-white border-[#002366]',
    ledgerTextClass: 'text-[#00338d]',
  },
  {
    id: 'bpi',
    label: 'BPI',
    shortCode: 'BPI',
    cardGradient: 'bg-gradient-to-br from-[#b91c1c] via-[#991b1b] to-[#5f0c10]',
    cardBorder: 'border-rose-800/70',
    ribbonGradient: 'bg-gradient-to-r from-[#fecaca] via-[#ffffff] to-[#fde68a]',
    badgeClass: 'bg-white text-[#991b1b]',
    chipVariant: 'silver',
    networkLabel: 'MASTERCARD',
    binPrefix: '5412',
    defaultLast4: '8821',
    subTextClass: 'text-rose-100/90',
    accentTextClass: 'text-amber-200',
    actionButtonClass: 'bg-white text-[#991b1b] hover:bg-rose-50',
    selectedButtonBg: 'bg-[#991b1b] text-white border-[#991b1b]',
    ledgerTextClass: 'text-[#991b1b]',
  },
  {
    id: 'landbank',
    label: 'LANDBANK',
    shortCode: 'L',
    cardGradient: 'bg-gradient-to-br from-[#006b3c] via-[#00552f] to-[#00361d]',
    cardBorder: 'border-emerald-700/60',
    ribbonGradient: 'bg-gradient-to-r from-[#eab308] via-[#fde047] to-[#ca8a04]',
    badgeClass: 'bg-yellow-400 text-[#004425]',
    chipVariant: 'gold',
    networkLabel: 'VISA DEBIT',
    binPrefix: '4700',
    defaultLast4: '1530',
    subTextClass: 'text-emerald-100/90',
    accentTextClass: 'text-yellow-200',
    actionButtonClass: 'bg-yellow-400 text-[#004425] hover:bg-yellow-300',
    selectedButtonBg: 'bg-[#00552f] text-white border-[#00552f]',
    ledgerTextClass: 'text-[#006837]',
  },
  {
    id: 'unionbank',
    label: 'UnionBank',
    shortCode: 'UB',
    cardGradient: 'bg-gradient-to-br from-[#ea580c] via-[#c2410c] to-[#1e293b]',
    cardBorder: 'border-orange-700/70',
    ribbonGradient: 'bg-gradient-to-r from-[#fed7aa] via-[#fb923c] to-[#f97316]',
    badgeClass: 'bg-white text-[#c2410c]',
    chipVariant: 'gold',
    networkLabel: 'VISA PLATINUM',
    binPrefix: '4127',
    defaultLast4: '7310',
    subTextClass: 'text-orange-100/90',
    accentTextClass: 'text-amber-200',
    actionButtonClass: 'bg-white text-[#c2410c] hover:bg-orange-50',
    selectedButtonBg: 'bg-[#c2410c] text-white border-[#c2410c]',
    ledgerTextClass: 'text-[#c2410c]',
  },
  {
    id: 'atom_bank',
    label: 'Atom Bank',
    shortCode: 'ATM',
    cardGradient: 'bg-gradient-to-br from-[#0f172a] via-[#064e3b] to-[#022c22]',
    cardBorder: 'border-lime-500/40',
    ribbonGradient: 'bg-gradient-to-r from-[#bef264] via-[#4ade80] to-[#2dd4bf]',
    badgeClass: 'bg-[#a3e635] text-[#052e16]',
    chipVariant: 'silver',
    networkLabel: 'MASTERCARD',
    binPrefix: '5289',
    defaultLast4: '2048',
    subTextClass: 'text-emerald-100/90',
    accentTextClass: 'text-lime-300',
    actionButtonClass: 'bg-[#a3e635] text-[#052e16] hover:bg-lime-300',
    selectedButtonBg: 'bg-[#064e3b] text-white border-[#064e3b]',
    ledgerTextClass: 'text-[#065f46]',
  },
  {
    id: 'metrobank',
    label: 'Metrobank',
    shortCode: 'MB',
    cardGradient: 'bg-gradient-to-br from-[#1d4ed8] via-[#1e3a8a] to-[#0f172a]',
    cardBorder: 'border-indigo-700/70',
    ribbonGradient: 'bg-gradient-to-r from-[#93c5fd] via-[#ffffff] to-[#60a5fa]',
    badgeClass: 'bg-white text-[#1e3a8a]',
    chipVariant: 'silver',
    networkLabel: 'MASTERCARD',
    binPrefix: '5390',
    defaultLast4: '6612',
    subTextClass: 'text-blue-100/90',
    accentTextClass: 'text-sky-200',
    actionButtonClass: 'bg-white text-[#1e3a8a] hover:bg-blue-50',
    selectedButtonBg: 'bg-[#1e3a8a] text-white border-[#1e3a8a]',
    ledgerTextClass: 'text-[#1e3a8a]',
  },
  {
    id: 'security_bank',
    label: 'Security Bank',
    shortCode: 'SB',
    cardGradient: 'bg-gradient-to-br from-[#0c4a6e] via-[#075985] to-[#0f172a]',
    cardBorder: 'border-sky-700/70',
    ribbonGradient: 'bg-gradient-to-r from-[#38bdf8] via-[#bae6fd] to-[#0ea5e9]',
    badgeClass: 'bg-[#38bdf8] text-[#082f49]',
    chipVariant: 'silver',
    networkLabel: 'MASTERCARD',
    binPrefix: '5421',
    defaultLast4: '3394',
    subTextClass: 'text-sky-100/90',
    accentTextClass: 'text-sky-200',
    actionButtonClass: 'bg-[#38bdf8] text-[#082f49] hover:bg-sky-300',
    selectedButtonBg: 'bg-[#075985] text-white border-[#075985]',
    ledgerTextClass: 'text-[#075985]',
  },
  {
    id: 'rcbc',
    label: 'RCBC',
    shortCode: 'RCBC',
    cardGradient: 'bg-gradient-to-br from-[#1e3a8a] via-[#172554] to-[#090d16]',
    cardBorder: 'border-blue-900/70',
    ribbonGradient: 'bg-gradient-to-r from-[#fde047] via-[#93c5fd] to-[#60a5fa]',
    badgeClass: 'bg-[#facc15] text-[#172554]',
    chipVariant: 'gold',
    networkLabel: 'VISA DEBIT',
    binPrefix: '4618',
    defaultLast4: '9054',
    subTextClass: 'text-blue-100/90',
    accentTextClass: 'text-amber-200',
    actionButtonClass: 'bg-[#facc15] text-[#172554] hover:bg-yellow-300',
    selectedButtonBg: 'bg-[#172554] text-white border-[#172554]',
    ledgerTextClass: 'text-[#1e3a8a]',
  },
  {
    id: 'pnb',
    label: 'PNB',
    shortCode: 'PNB',
    cardGradient: 'bg-gradient-to-br from-[#0f766e] via-[#115e59] to-[#042f2e]',
    cardBorder: 'border-teal-700/70',
    ribbonGradient: 'bg-gradient-to-r from-[#fef08a] via-[#5eead4] to-[#14b8a6]',
    badgeClass: 'bg-[#fef08a] text-[#042f2e]',
    chipVariant: 'gold',
    networkLabel: 'MASTERCARD',
    binPrefix: '5190',
    defaultLast4: '5108',
    subTextClass: 'text-teal-100/90',
    accentTextClass: 'text-yellow-200',
    actionButtonClass: 'bg-[#fef08a] text-[#042f2e] hover:bg-yellow-100',
    selectedButtonBg: 'bg-[#115e59] text-white border-[#115e59]',
    ledgerTextClass: 'text-[#0f766e]',
  },
  {
    id: 'gotyme',
    label: 'GoTyme Bank',
    shortCode: 'GT',
    cardGradient: 'bg-gradient-to-br from-[#0e7490] via-[#155e75] to-[#090d16]',
    cardBorder: 'border-cyan-600/70',
    ribbonGradient: 'bg-gradient-to-r from-[#22d3ee] via-[#a5f3fc] to-[#06b6d4]',
    badgeClass: 'bg-[#22d3ee] text-[#083344]',
    chipVariant: 'silver',
    networkLabel: 'VISA DEBIT',
    binPrefix: '4888',
    defaultLast4: '4290',
    subTextClass: 'text-cyan-100/90',
    accentTextClass: 'text-cyan-200',
    actionButtonClass: 'bg-[#22d3ee] text-[#083344] hover:bg-cyan-300',
    selectedButtonBg: 'bg-[#155e75] text-white border-[#155e75]',
    ledgerTextClass: 'text-[#0e7490]',
  },
  {
    id: 'maya',
    label: 'Maya Bank',
    shortCode: 'MY',
    cardGradient: 'bg-gradient-to-br from-[#064e3b] via-[#065f46] to-[#090d16]',
    cardBorder: 'border-emerald-500/60',
    ribbonGradient: 'bg-gradient-to-r from-[#34d399] via-[#a7f3d0] to-[#10b981]',
    badgeClass: 'bg-[#34d399] text-[#022c22]',
    chipVariant: 'silver',
    networkLabel: 'VISA VIRTUAL',
    binPrefix: '4920',
    defaultLast4: '7782',
    subTextClass: 'text-emerald-100/90',
    accentTextClass: 'text-emerald-300',
    actionButtonClass: 'bg-[#34d399] text-[#022c22] hover:bg-emerald-300',
    selectedButtonBg: 'bg-[#065f46] text-white border-[#065f46]',
    ledgerTextClass: 'text-[#047857]',
  },
  {
    id: 'seabank',
    label: 'SeaBank',
    shortCode: 'SEA',
    cardGradient: 'bg-gradient-to-br from-[#f97316] via-[#ea580c] to-[#1e1b4b]',
    cardBorder: 'border-orange-500/70',
    ribbonGradient: 'bg-gradient-to-r from-[#fde047] via-[#fdba74] to-[#fb923c]',
    badgeClass: 'bg-white text-[#c2410c]',
    chipVariant: 'gold',
    networkLabel: 'MASTERCARD',
    binPrefix: '5311',
    defaultLast4: '6145',
    subTextClass: 'text-orange-100/90',
    accentTextClass: 'text-amber-200',
    actionButtonClass: 'bg-white text-[#c2410c] hover:bg-orange-50',
    selectedButtonBg: 'bg-[#ea580c] text-white border-[#ea580c]',
    ledgerTextClass: 'text-[#c2410c]',
  },
  {
    id: 'cimb',
    label: 'CIMB Bank',
    shortCode: 'CIMB',
    cardGradient: 'bg-gradient-to-br from-[#be123c] via-[#9f1239] to-[#18181b]',
    cardBorder: 'border-rose-700/70',
    ribbonGradient: 'bg-gradient-to-r from-[#fda4af] via-[#ffffff] to-[#f43f5e]',
    badgeClass: 'bg-white text-[#9f1239]',
    chipVariant: 'silver',
    networkLabel: 'VISA DEBIT',
    binPrefix: '4476',
    defaultLast4: '3812',
    subTextClass: 'text-rose-100/90',
    accentTextClass: 'text-rose-200',
    actionButtonClass: 'bg-white text-[#9f1239] hover:bg-rose-50',
    selectedButtonBg: 'bg-[#9f1239] text-white border-[#9f1239]',
    ledgerTextClass: 'text-[#9f1239]',
  },
  {
    id: 'gcash',
    label: 'GCash Card',
    shortCode: 'G',
    cardGradient: 'bg-gradient-to-br from-[#007dfe] via-[#0055c4] to-[#002f7a]',
    cardBorder: 'border-blue-500/70',
    ribbonGradient: 'bg-gradient-to-r from-[#bae6fd] via-[#ffffff] to-[#38bdf8]',
    badgeClass: 'bg-white text-[#0055c4]',
    chipVariant: 'silver',
    networkLabel: 'VISA DEBIT',
    binPrefix: '4238',
    defaultLast4: '1199',
    subTextClass: 'text-sky-100/90',
    accentTextClass: 'text-sky-200',
    actionButtonClass: 'bg-white text-[#0055c4] hover:bg-blue-50',
    selectedButtonBg: 'bg-[#0055c4] text-white border-[#0055c4]',
    ledgerTextClass: 'text-[#0055c4]',
  },
  {
    id: 'custom_navy',
    label: 'Custom · Royal Navy',
    shortCode: 'BNK',
    isCustom: true,
    cardGradient: 'bg-gradient-to-br from-[#1e293b] via-[#0f172a] to-[#172554]',
    cardBorder: 'border-slate-700',
    ribbonGradient: 'bg-gradient-to-r from-[#60a5fa] via-[#93c5fd] to-[#facc15]',
    badgeClass: 'bg-white text-[#0f172a]',
    chipVariant: 'gold',
    networkLabel: 'DEBIT CARD',
    binPrefix: '4000',
    defaultLast4: '0001',
    subTextClass: 'text-slate-200/90',
    accentTextClass: 'text-sky-200',
    actionButtonClass: 'bg-white text-[#0f172a] hover:bg-slate-100',
    selectedButtonBg: 'bg-[#0f172a] text-white border-[#0f172a]',
    ledgerTextClass: 'text-slate-900',
  },
  {
    id: 'custom_crimson',
    label: 'Custom · Crimson Red',
    shortCode: 'BNK',
    isCustom: true,
    cardGradient: 'bg-gradient-to-br from-[#991b1b] via-[#7f1d1d] to-[#27090b]',
    cardBorder: 'border-rose-900/70',
    ribbonGradient: 'bg-gradient-to-r from-[#fecaca] via-[#fda4af] to-[#fde68a]',
    badgeClass: 'bg-white text-[#7f1d1d]',
    chipVariant: 'silver',
    networkLabel: 'SAVINGS CARD',
    binPrefix: '5000',
    defaultLast4: '0002',
    subTextClass: 'text-rose-100/90',
    accentTextClass: 'text-amber-200',
    actionButtonClass: 'bg-white text-[#7f1d1d] hover:bg-rose-50',
    selectedButtonBg: 'bg-[#7f1d1d] text-white border-[#7f1d1d]',
    ledgerTextClass: 'text-[#991b1b]',
  },
  {
    id: 'custom_emerald',
    label: 'Custom · Emerald Gold',
    shortCode: 'BNK',
    isCustom: true,
    cardGradient: 'bg-gradient-to-br from-[#047857] via-[#065f46] to-[#022c22]',
    cardBorder: 'border-emerald-800/70',
    ribbonGradient: 'bg-gradient-to-r from-[#fde047] via-[#a7f3d0] to-[#34d399]',
    badgeClass: 'bg-yellow-300 text-[#022c22]',
    chipVariant: 'gold',
    networkLabel: 'DEBIT CARD',
    binPrefix: '4000',
    defaultLast4: '0003',
    subTextClass: 'text-emerald-100/90',
    accentTextClass: 'text-yellow-200',
    actionButtonClass: 'bg-yellow-300 text-[#022c22] hover:bg-yellow-200',
    selectedButtonBg: 'bg-[#065f46] text-white border-[#065f46]',
    ledgerTextClass: 'text-[#047857]',
  },
  {
    id: 'custom_charcoal',
    label: 'Custom · Obsidian Slate',
    shortCode: 'BNK',
    isCustom: true,
    cardGradient: 'bg-gradient-to-br from-[#27272a] via-[#18181b] to-[#09090b]',
    cardBorder: 'border-zinc-700',
    ribbonGradient: 'bg-gradient-to-r from-[#a3e635] via-[#38bdf8] to-[#818cf8]',
    badgeClass: 'bg-zinc-100 text-zinc-900',
    chipVariant: 'silver',
    networkLabel: 'DIGITAL CARD',
    binPrefix: '5000',
    defaultLast4: '0004',
    subTextClass: 'text-zinc-200/90',
    accentTextClass: 'text-lime-300',
    actionButtonClass: 'bg-zinc-100 text-zinc-900 hover:bg-white',
    selectedButtonBg: 'bg-zinc-900 text-white border-zinc-900',
    ledgerTextClass: 'text-zinc-900',
  },
];

export function resolveBankTheme(bankId?: string): BankCardTheme {
  return (
    BANK_CARD_THEMES.find((b) => b.id === bankId) || BANK_CARD_THEMES[0]
  );
}

function deriveShortCode(label: string, fallback: string): string {
  const cleaned = label.trim().replace(/[^a-zA-Z0-9\s]/g, '');
  if (!cleaned) return fallback;
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase().slice(0, 4);
  }
  return cleaned.slice(0, 3).toUpperCase();
}

interface PrivateWalletPanelProps {
  monthState: PrivatePayrollMonthState;
  calc: PrivateSalaryCalculation;
  expenses: PrivateExpenseItem[];
  generatedBudgets: PrivateGeneratedBudgetRecord[];
  thirteenthEstNet: number;
  savings: UserSavingsProfile;
  benefitsProfile: PrivateBenefitsProfile;
  transactions: WalletTransaction[];
  onAddTransaction: (tx: WalletTransaction) => void;
  onDeleteTransaction: (id: string) => void;
  onUpdateBenefitsProfile: (next: PrivateBenefitsProfile) => void;
  onUpdateSavings: (next: UserSavingsProfile) => void;
  onOpenPayroll: () => void;
}

const REASON_PRESETS = [
  'Pamasahe',
  'Pagkain / Lunch',
  'Load / Data',
  'Bills Short',
  'Medical / Pharmacy',
  'Emergency',
];

const AMOUNT_PRESETS = [100, 200, 300, 500, 1000];

const EmvChipSvg: React.FC<{ variant: 'gold' | 'silver' }> = ({ variant }) => (
  <svg
    width="42"
    height="30"
    viewBox="0 0 42 30"
    fill="none"
    aria-hidden="true"
    className="shrink-0 drop-shadow-xs"
  >
    <rect
      x="0.5"
      y="0.5"
      width="41"
      height="29"
      rx="5.5"
      fill={variant === 'gold' ? '#facc15' : '#e2e8f0'}
      stroke={variant === 'gold' ? '#ca8a04' : '#94a3b8'}
    />
    <path
      d="M14 1V29M28 1V29M1 11H14M1 19H14M28 11H41M28 19H41M14 15H28"
      stroke={variant === 'gold' ? '#a16207' : '#64748b'}
      strokeWidth="1.1"
    />
  </svg>
);

const ContactlessSvg: React.FC = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="opacity-80 shrink-0"
  >
    <path
      d="M6.5 16.5C8.2 14.2 8.2 9.8 6.5 7.5M10.2 18.5C12.8 14.8 12.8 9.2 10.2 5.5M14 20.5C17.6 15.5 17.6 8.5 14 3.5"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

export const PrivateWalletPanel: React.FC<PrivateWalletPanelProps> = ({
  monthState,
  calc,
  expenses,
  generatedBudgets,
  thirteenthEstNet,
  savings,
  benefitsProfile,
  transactions,
  onAddTransaction,
  onDeleteTransaction,
  onUpdateBenefitsProfile,
  onUpdateSavings,
  onOpenPayroll,
}) => {
  const [balanceSource, setBalanceSource] = useState<
    'current_month' | 'all_generated'
  >('current_month');
  const [hideNumbers, setHideNumbers] = useState(false);
  const [showCustomizeDrawer, setShowCustomizeDrawer] = useState(false);
  const [showVaultGoals, setShowVaultGoals] = useState(false);

  // Transaction builder state (isolated strictly to private_* cards)
  const [selectedCard, setSelectedCard] =
    useState<WalletCardType>('private_payroll');
  const [actionType, setActionType] = useState<WalletActionType>('withdraw');
  const [amountInput, setAmountInput] = useState('500');
  const [reasonInput, setReasonInput] = useState('Pamasahe');
  const [cardFilter, setCardFilter] = useState<
    'all' | 'private_payroll' | 'private_savings' | 'private_emergency'
  >('all');

  const monthLabel = `${MONTH_NAMES[monthState.month - 1]} ${monthState.year}`;
  const cardholderName =
    (monthState.employeeName || '').trim() ||
    (savings.fullName || '').trim() ||
    'SET NAME IN PAYROLL';
  const hasCustomName = Boolean(
    (monthState.employeeName || '').trim() || (savings.fullName || '').trim()
  );

  // Bank themes & labels for Card 1 (Payroll) & Card 2 (Savings & Emergency)
  const payrollBankTheme = resolveBankTheme(
    benefitsProfile.payrollBankId || 'bdo'
  );
  const savingsBankTheme = resolveBankTheme(
    benefitsProfile.savingsBankId || 'bpi'
  );

  const payrollBankTitle =
    (benefitsProfile.payrollBankName || '').trim() || payrollBankTheme.label;
  const savingsBankTitle =
    (benefitsProfile.savingsBankName || '').trim() || savingsBankTheme.label;

  const payrollShortCode = (benefitsProfile.payrollBankName || '').trim()
    ? deriveShortCode(
        benefitsProfile.payrollBankName || '',
        payrollBankTheme.shortCode
      )
    : payrollBankTheme.shortCode;
  const savingsShortCode = (benefitsProfile.savingsBankName || '').trim()
    ? deriveShortCode(
        benefitsProfile.savingsBankName || '',
        savingsBankTheme.shortCode
      )
    : savingsBankTheme.shortCode;

  const cleanDigits = (val?: string, fallback = '0000') => {
    const digits = (val || '').replace(/\D/g, '').slice(-4);
    return digits.length > 0 ? digits.padStart(4, '0') : fallback;
  };
  const payrollLast4 = cleanDigits(
    benefitsProfile.payrollBankLast4,
    payrollBankTheme.defaultLast4
  );
  const savingsLast4 = cleanDigits(
    benefitsProfile.savingsBankLast4,
    savingsBankTheme.defaultLast4
  );

  // Monthly budget calculation anchored on actualTakeHomePay || estimatedNetSalary
  const monthlyBudgetCalc = useMemo(
    () =>
      calculatePrivateBudgetByScope(
        'monthly_budget',
        calc,
        monthState,
        expenses,
        thirteenthEstNet,
        savings.monthlySavingsAllocation,
        savings.monthlyEmergencyAllocation
      ),
    [
      calc,
      monthState,
      expenses,
      thirteenthEstNet,
      savings.monthlySavingsAllocation,
      savings.monthlyEmergencyAllocation,
    ]
  );

  const allGeneratedSummary = useMemo(() => {
    return generatedBudgets.reduce(
      (acc, rec) => {
        const net =
          rec.actualTakeHomePay > 0
            ? rec.actualTakeHomePay
            : rec.estimatedNetSalary;
        return {
          net: acc.net + net,
          remaining: acc.remaining + rec.remainingBalance,
        };
      },
      { net: 0, remaining: 0 }
    );
  }, [generatedBudgets]);

  const basePayrollRemaining =
    balanceSource === 'all_generated'
      ? allGeneratedSummary.remaining
      : monthlyBudgetCalc.remainingBalance;

  const basePayrollNetSweldo =
    balanceSource === 'all_generated'
      ? allGeneratedSummary.net
      : monthlyBudgetCalc.effectivePayBase;

  // Strictly filter to Private Wallet cards ONLY so Government transactions never mix
  const privateTransactions = useMemo(
    () =>
      transactions.filter(
        (tx) =>
          tx.card === 'private_payroll' ||
          tx.card === 'private_savings' ||
          tx.card === 'private_emergency'
      ),
    [transactions]
  );

  const payrollNetDeducted = useMemo(() => {
    return privateTransactions
      .filter((tx) => {
        if (tx.card !== 'private_payroll') return false;
        if (balanceSource === 'current_month') {
          return tx.monthKey === monthState.monthKey;
        }
        return true;
      })
      .reduce((sum, tx) => {
        return tx.action === 'withdraw' ? sum + tx.amount : sum - tx.amount;
      }, 0);
  }, [privateTransactions, balanceSource, monthState.monthKey]);

  const payrollAvailableBalance = basePayrollRemaining - payrollNetDeducted;
  const savingsVaultTotal = savings.accumulatedSavings + savings.emergencyFund;
  const savingsGoalPct =
    savings.savingsTarget > 0
      ? Math.min(
          100,
          Math.round((savings.accumulatedSavings / savings.savingsTarget) * 100)
        )
      : 0;

  const numericAmount = Math.max(0, Number(amountInput) || 0);
  const currentSelectedBalance =
    selectedCard === 'private_payroll'
      ? payrollAvailableBalance
      : selectedCard === 'private_savings'
      ? savings.accumulatedSavings
      : savings.emergencyFund;

  const projectedBalance =
    actionType === 'withdraw'
      ? currentSelectedBalance - numericAmount
      : currentSelectedBalance + numericAmount;

  const filteredTxns = useMemo(() => {
    if (cardFilter === 'all') return privateTransactions;
    return privateTransactions.filter((t) => t.card === cardFilter);
  }, [privateTransactions, cardFilter]);

  const handleSubmitTx = (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0 || !reasonInput.trim()) return;

    onAddTransaction({
      id: `wtx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      card: selectedCard,
      action: actionType,
      amount: numericAmount,
      reason: reasonInput.trim().slice(0, 100),
      monthKey: monthState.monthKey,
      createdAtIso: new Date().toISOString(),
    });
    setAmountInput('');
  };

  const maskAmt = (val: number, decimals = true) =>
    hideNumbers ? '₱••••••' : formatPeso(val, decimals);

  const handleSelectPayrollBank = (bankId: string) => {
    const theme = resolveBankTheme(bankId);
    onUpdateBenefitsProfile({
      ...benefitsProfile,
      payrollBankId: bankId,
      payrollBankName: theme.isCustom
        ? benefitsProfile.payrollBankName || 'My Payroll Bank'
        : '',
    });
  };

  const handleSelectSavingsBank = (bankId: string) => {
    const theme = resolveBankTheme(bankId);
    onUpdateBenefitsProfile({
      ...benefitsProfile,
      savingsBankId: bankId,
      savingsBankName: theme.isCustom
        ? benefitsProfile.savingsBankName || 'My Savings Bank'
        : '',
    });
  };

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Header & Source Controls */}
      <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 sm:gap-5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 text-indigo-700">
            <Wallet className="w-4 h-4 shrink-0" />
            <span className="text-xs font-semibold uppercase tracking-wide">
              Private Sector Digital Wallet &amp; Multi-Bank Style Cards
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            Payroll Account &amp; Separate Savings Cards ({payrollBankTitle} ·{' '}
            {savingsBankTitle})
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl leading-relaxed">
            Pick any Philippine bank card design (BPI, BDO, Landbank, UnionBank, Atom Bank, Metrobank, GoTyme, Maya, SeaBank, or Custom Bank) for your payroll take-home card and your dedicated Savings &amp; Emergency Reserve vault.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full xl:w-auto shrink-0">
          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-sky-100/80 border border-sky-200 rounded-xl flex-1 sm:flex-initial">
            <button
              type="button"
              onClick={() => setBalanceSource('current_month')}
              className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap truncate ${
                balanceSource === 'current_month'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              {monthLabel}
            </button>
            <button
              type="button"
              onClick={() => setBalanceSource('all_generated')}
              className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap truncate ${
                balanceSource === 'all_generated'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              All Reports ({generatedBudgets.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowCustomizeDrawer((prev) => !prev)}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
              showCustomizeDrawer
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            Choose Bank Cards
          </button>

          <button
            type="button"
            onClick={() => setHideNumbers((prev) => !prev)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-sky-200 hover:bg-sky-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            {hideNumbers ? (
              <>
                <Eye className="w-3.5 h-3.5" />
                Show
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                Hide
              </>
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Multi-Bank Card Customizer */}
      {showCustomizeDrawer && (
        <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-5 border border-indigo-200">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-indigo-700">
                <Building2 className="w-4 h-4 shrink-0" />
                <h3 className="text-base font-bold text-slate-900">
                  Customize Your Payroll &amp; Savings Bank Card Styles
                </h3>
              </div>
              <p className="text-xs text-slate-500">
                Visual styling only (RA 10173 safe): optionally set a custom bank display name and masked last-4 digits label. Never enter full card numbers, PINs, CVVs, or OTPs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCustomizeDrawer(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl self-start sm:self-auto shrink-0"
            >
              <Check className="w-3.5 h-3.5" />
              Done
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Card 1 Selector: Payroll Card */}
            <div className="space-y-3 p-4 rounded-xl bg-sky-50/50 border border-sky-200">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                  1. Payroll ATM / Salary Card Bank
                </span>
                <span className="text-xs font-semibold text-indigo-700">
                  {payrollBankTitle}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {BANK_CARD_THEMES.map((bank) => {
                  const active =
                    (benefitsProfile.payrollBankId || 'bdo') === bank.id;
                  return (
                    <button
                      key={`pay-${bank.id}`}
                      type="button"
                      onClick={() => handleSelectPayrollBank(bank.id)}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                          : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-sm shrink-0 ${bank.cardGradient} border border-white/40`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{bank.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="sm:col-span-2 space-y-1">
                  <label
                    htmlFor="payroll-bank-custom-name"
                    className="block text-[11px] font-semibold text-slate-700"
                  >
                    Custom Bank Name Label (optional)
                  </label>
                  <input
                    id="payroll-bank-custom-name"
                    type="text"
                    maxLength={40}
                    placeholder={`e.g. ${payrollBankTheme.label}, EastWest, China Bank`}
                    value={benefitsProfile.payrollBankName || ''}
                    onChange={(e) =>
                      onUpdateBenefitsProfile({
                        ...benefitsProfile,
                        payrollBankName: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="payroll-bank-last4"
                    className="block text-[11px] font-semibold text-slate-700"
                  >
                    Last 4 Digits (display)
                  </label>
                  <input
                    id="payroll-bank-last4"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder={payrollBankTheme.defaultLast4}
                    value={benefitsProfile.payrollBankLast4 || ''}
                    onChange={(e) =>
                      onUpdateBenefitsProfile({
                        ...benefitsProfile,
                        payrollBankLast4: e.target.value
                          .replace(/\D/g, '')
                          .slice(0, 4),
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>
            </div>

            {/* Card 2 Selector: Savings & Emergency Card */}
            <div className="space-y-3 p-4 rounded-xl bg-rose-50/40 border border-rose-200">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                  2. Savings &amp; Emergency Reserve Card Bank
                </span>
                <span className="text-xs font-semibold text-rose-700">
                  {savingsBankTitle}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {BANK_CARD_THEMES.map((bank) => {
                  const active =
                    (benefitsProfile.savingsBankId || 'bpi') === bank.id;
                  return (
                    <button
                      key={`sav-${bank.id}`}
                      type="button"
                      onClick={() => handleSelectSavingsBank(bank.id)}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                          : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-sm shrink-0 ${bank.cardGradient} border border-white/40`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{bank.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="sm:col-span-2 space-y-1">
                  <label
                    htmlFor="savings-bank-custom-name"
                    className="block text-[11px] font-semibold text-slate-700"
                  >
                    Custom Savings Bank Label (optional)
                  </label>
                  <input
                    id="savings-bank-custom-name"
                    type="text"
                    maxLength={40}
                    placeholder={`e.g. ${savingsBankTheme.label}, Atom Bank, Maya`}
                    value={benefitsProfile.savingsBankName || ''}
                    onChange={(e) =>
                      onUpdateBenefitsProfile({
                        ...benefitsProfile,
                        savingsBankName: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="savings-bank-last4"
                    className="block text-[11px] font-semibold text-slate-700"
                  >
                    Last 4 Digits (display)
                  </label>
                  <input
                    id="savings-bank-last4"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder={savingsBankTheme.defaultLast4}
                    value={benefitsProfile.savingsBankLast4 || ''}
                    onChange={(e) =>
                      onUpdateBenefitsProfile({
                        ...benefitsProfile,
                        savingsBankLast4: e.target.value
                          .replace(/\D/g, '')
                          .slice(0, 4),
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-sky-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Two Separate Digital Bank Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        {/* CARD 1: PRIVATE PAYROLL CARD */}
        <div className="flex flex-col">
          <div
            className={`relative flex-1 flex flex-col justify-between overflow-hidden rounded-2xl ${payrollBankTheme.cardGradient} text-white p-5 sm:p-7 shadow-lg border ${payrollBankTheme.cardBorder}`}
          >
            <div
              className={`absolute top-0 inset-x-0 h-1.5 ${payrollBankTheme.ribbonGradient}`}
            />
            <div
              className="pointer-events-none absolute -right-14 -bottom-14 w-56 h-56 rounded-full bg-white/10"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute right-10 -top-10 w-32 h-32 rounded-full bg-white/10"
              aria-hidden="true"
            />

            <div className="relative flex-1 flex flex-col justify-between gap-5">
              {/* Top Brand Row */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center justify-center px-1.5 min-w-[24px] h-6 rounded-md font-extrabold text-xs tracking-tight shrink-0 ${payrollBankTheme.badgeClass}`}
                    >
                      {payrollShortCode}
                    </span>
                    <span className="font-display font-extrabold tracking-wide text-base sm:text-lg text-white uppercase truncate">
                      {payrollBankTitle}
                    </span>
                  </div>
                  <p
                    className={`text-[11px] font-medium mt-1 ${payrollBankTheme.subTextClass}`}
                  >
                    Private Payroll ATM · Remaining Balance Wallet
                    {monthState.companyName ? ` · ${monthState.companyName}` : ''}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span
                    className={`text-[11px] font-mono font-bold tracking-wider uppercase ${payrollBankTheme.accentTextClass}`}
                  >
                    {payrollBankTheme.networkLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCustomizeDrawer(true)}
                    className="text-[10px] underline text-white/80 hover:text-white"
                  >
                    Change Bank
                  </button>
                </div>
              </div>

              {/* EMV Chip & Masked Number */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-white/90">
                  <EmvChipSvg variant={payrollBankTheme.chipVariant} />
                  <ContactlessSvg />
                </div>
                <span className="font-mono text-xs sm:text-sm tracking-widest text-white/90 truncate">
                  {hideNumbers
                    ? '•••• •••• •••• ••••'
                    : `${payrollBankTheme.binPrefix} •••• •••• ${payrollLast4}`}
                </span>
              </div>

              {/* Main Remaining Balance */}
              <div className="space-y-1.5">
                <span
                  className={`block text-[11px] font-medium uppercase tracking-wider ${payrollBankTheme.subTextClass}`}
                >
                  Available Remaining Balance
                </span>
                <div
                  className={`text-2xl sm:text-3xl font-mono font-extrabold tracking-tight tabular-nums ${
                    payrollAvailableBalance < 0 ? 'text-rose-200' : 'text-white'
                  }`}
                >
                  {maskAmt(payrollAvailableBalance, true)}
                </div>
                <div
                  className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono pt-0.5 ${payrollBankTheme.accentTextClass}`}
                >
                  <span>Net Sweldo: {maskAmt(basePayrollNetSweldo, false)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Base Left: {maskAmt(basePayrollRemaining, false)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Short/Taken: {maskAmt(payrollNetDeducted, false)}</span>
                </div>
              </div>

              {/* Cardholder & Quick Action */}
              <div className="flex items-end justify-between gap-3 pt-3 border-t border-white/15">
                <div className="min-w-0">
                  <span
                    className={`block text-[10px] uppercase tracking-wider mb-0.5 ${payrollBankTheme.subTextClass}`}
                  >
                    Cardholder Name
                  </span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-display font-bold text-xs sm:text-sm tracking-wide uppercase truncate">
                      {cardholderName}
                    </span>
                    {!hasCustomName && (
                      <button
                        type="button"
                        onClick={onOpenPayroll}
                        className="text-[10px] underline text-yellow-200 hover:text-white shrink-0"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedCard('private_payroll');
                    setActionType('withdraw');
                  }}
                  className={`px-3.5 py-2 text-[11px] font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${payrollBankTheme.actionButtonClass}`}
                >
                  Get / Short Cash
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* CARD 2: SEPARATE SAVINGS & EMERGENCY RESERVE CARD */}
        <div className="flex flex-col">
          <div
            className={`relative flex-1 flex flex-col justify-between overflow-hidden rounded-2xl ${savingsBankTheme.cardGradient} text-white p-5 sm:p-7 shadow-lg border ${savingsBankTheme.cardBorder}`}
          >
            <div
              className={`absolute top-0 inset-x-0 h-1.5 ${savingsBankTheme.ribbonGradient}`}
            />
            <div
              className="pointer-events-none absolute -right-14 -bottom-14 w-56 h-56 rounded-full bg-white/10"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute right-12 -top-10 w-32 h-32 rounded-full bg-white/10"
              aria-hidden="true"
            />

            <div className="relative flex-1 flex flex-col justify-between gap-5">
              {/* Top Brand Row */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center justify-center px-1.5 min-w-[24px] h-6 rounded-md font-extrabold text-xs tracking-tight shrink-0 ${savingsBankTheme.badgeClass}`}
                    >
                      {savingsShortCode}
                    </span>
                    <span className="font-display font-extrabold tracking-wide text-base sm:text-lg text-white uppercase truncate">
                      {savingsBankTitle} · SAVINGS
                    </span>
                  </div>
                  <p
                    className={`text-[11px] font-medium mt-1 ${savingsBankTheme.subTextClass}`}
                  >
                    Separate Reserve Vault · Savings + Emergency Fund
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span
                    className={`text-[11px] font-mono font-bold tracking-wider uppercase ${savingsBankTheme.accentTextClass}`}
                  >
                    {savingsBankTheme.networkLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCustomizeDrawer(true)}
                    className="text-[10px] underline text-white/80 hover:text-white"
                  >
                    Change Bank
                  </button>
                </div>
              </div>

              {/* EMV Chip & Card Number */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-white/90">
                  <EmvChipSvg variant={savingsBankTheme.chipVariant} />
                  <ContactlessSvg />
                </div>
                <span className="font-mono text-xs sm:text-sm tracking-widest text-white/90 truncate">
                  {hideNumbers
                    ? '•••• •••• •••• ••••'
                    : `${savingsBankTheme.binPrefix} •••• •••• ${savingsLast4}`}
                </span>
              </div>

              {/* Total Reserve Balance + Split */}
              <div className="space-y-1.5">
                <span
                  className={`block text-[11px] font-medium uppercase tracking-wider ${savingsBankTheme.subTextClass}`}
                >
                  Total Vault Balance (Savings + Emergency)
                </span>
                <div className="text-2xl sm:text-3xl font-mono font-extrabold tracking-tight tabular-nums text-white">
                  {maskAmt(savingsVaultTotal, true)}
                </div>
                <div
                  className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono pt-0.5 ${savingsBankTheme.accentTextClass}`}
                >
                  <span>
                    Savings: {maskAmt(savings.accumulatedSavings, false)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Emergency: {maskAmt(savings.emergencyFund, false)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Goal: {savingsGoalPct}%</span>
                </div>
              </div>

              {/* Cardholder & Quick Action */}
              <div className="flex items-end justify-between gap-3 pt-3 border-t border-white/15">
                <div className="min-w-0">
                  <span
                    className={`block text-[10px] uppercase tracking-wider mb-0.5 ${savingsBankTheme.subTextClass}`}
                  >
                    Cardholder Name
                  </span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-display font-bold text-xs sm:text-sm tracking-wide uppercase truncate">
                      {cardholderName}
                    </span>
                    {!hasCustomName && (
                      <button
                        type="button"
                        onClick={onOpenPayroll}
                        className="text-[10px] underline text-amber-200 hover:text-white shrink-0"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedCard('private_savings');
                    setActionType('deposit');
                  }}
                  className={`px-3.5 py-2 text-[11px] font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${savingsBankTheme.actionButtonClass}`}
                >
                  Add / Use Vault
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Savings Goal & Monthly Vault Controls */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <PiggyBank className="w-4 h-4 text-emerald-700 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900">
                Savings Goal Progress &amp; Monthly Vault Allocations
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              Savings Vault:{' '}
              <strong className="font-mono text-slate-800">
                {maskAmt(savings.accumulatedSavings, false)}
              </strong>{' '}
              of Target{' '}
              <strong className="font-mono text-slate-800">
                {maskAmt(savings.savingsTarget, false)}
              </strong>{' '}
              ({savingsGoalPct}%) · Monthly Auto-Reserve:{' '}
              <strong className="font-mono text-emerald-700">
                {maskAmt(
                  savings.monthlySavingsAllocation +
                    savings.monthlyEmergencyAllocation,
                  false
                )}
              </strong>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowVaultGoals((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-sky-700" />
            {showVaultGoals ? 'Hide Vault Settings' : 'Edit Vault & Goal'}
          </button>
        </div>

        <div className="h-2.5 w-full rounded-full bg-emerald-100 overflow-hidden">
          <div
            className="h-full bg-emerald-600 rounded-full transition-all duration-300"
            style={{ width: `${savingsGoalPct}%` }}
          />
        </div>

        {showVaultGoals && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-sky-100">
            <div className="space-y-1">
              <label
                htmlFor="priv-vault-target"
                className="block text-[11px] font-semibold text-slate-700"
              >
                Savings Goal Target (₱)
              </label>
              <input
                id="priv-vault-target"
                type="number"
                min={0}
                value={savings.savingsTarget}
                onChange={(e) =>
                  onUpdateSavings({
                    ...savings,
                    savingsTarget: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full px-3 py-2 text-xs font-mono font-semibold bg-white border border-sky-200 rounded-lg text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="priv-vault-accumulated"
                className="block text-[11px] font-semibold text-slate-700"
              >
                Current Savings Balance (₱)
              </label>
              <input
                id="priv-vault-accumulated"
                type="number"
                min={0}
                value={savings.accumulatedSavings}
                onChange={(e) =>
                  onUpdateSavings({
                    ...savings,
                    accumulatedSavings: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full px-3 py-2 text-xs font-mono font-semibold bg-white border border-sky-200 rounded-lg text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="priv-vault-emergency"
                className="block text-[11px] font-semibold text-slate-700"
              >
                Emergency Fund Balance (₱)
              </label>
              <input
                id="priv-vault-emergency"
                type="number"
                min={0}
                value={savings.emergencyFund}
                onChange={(e) =>
                  onUpdateSavings({
                    ...savings,
                    emergencyFund: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full px-3 py-2 text-xs font-mono font-semibold bg-white border border-sky-200 rounded-lg text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="priv-vault-monthly-sav"
                className="block text-[11px] font-semibold text-slate-700"
              >
                Monthly Savings Plan (₱)
              </label>
              <input
                id="priv-vault-monthly-sav"
                type="number"
                min={0}
                value={savings.monthlySavingsAllocation}
                onChange={(e) =>
                  onUpdateSavings({
                    ...savings,
                    monthlySavingsAllocation: Math.max(
                      0,
                      Number(e.target.value) || 0
                    ),
                  })
                }
                className="w-full px-3 py-2 text-xs font-mono font-semibold bg-white border border-sky-200 rounded-lg text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="priv-vault-monthly-emg"
                className="block text-[11px] font-semibold text-slate-700"
              >
                Monthly Emergency Plan (₱)
              </label>
              <input
                id="priv-vault-monthly-emg"
                type="number"
                min={0}
                value={savings.monthlyEmergencyAllocation}
                onChange={(e) =>
                  onUpdateSavings({
                    ...savings,
                    monthlyEmergencyAllocation: Math.max(
                      0,
                      Number(e.target.value) || 0
                    ),
                  })
                }
                className="w-full px-3 py-2 text-xs font-mono font-semibold bg-white border border-sky-200 rounded-lg text-slate-900"
              />
            </div>
          </div>
        )}
      </div>

      {/* Withdraw / Add Transaction Form with Reason */}
      <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 pb-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900">
              Take Short Cash / Deposit to Wallet Cards (with Reason)
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Deduct unplanned cash-outs (e.g. Pamasahe, Lunch) from your{' '}
              <strong>{payrollBankTitle}</strong> payroll balance or add/withdraw funds directly on your{' '}
              <strong>{savingsBankTitle}</strong> Savings &amp; Emergency vault.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPayroll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors whitespace-nowrap self-start sm:self-auto shrink-0"
          >
            <Settings className="w-3.5 h-3.5" />
            {hasCustomName
              ? `Name: ${cardholderName}`
              : 'Set Employee Name in Payroll'}
          </button>
        </div>

        <form onSubmit={handleSubmitTx} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <button
              type="button"
              onClick={() => setSelectedCard('private_payroll')}
              className={`p-4 rounded-xl border text-left transition-colors space-y-1.5 min-w-0 ${
                selectedCard === 'private_payroll'
                  ? `${payrollBankTheme.selectedButtonBg} shadow-xs`
                  : 'bg-white text-slate-800 border-sky-200 hover:bg-sky-50/70'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span className="text-xs font-bold inline-flex items-center gap-1.5 min-w-0 truncate">
                  <CreditCard className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{payrollBankTitle} Payroll</span>
                </span>
                <span className="text-xs font-mono font-bold shrink-0">
                  {maskAmt(payrollAvailableBalance, false)}
                </span>
              </div>
              <span
                className={`block text-[11px] leading-snug ${
                  selectedCard === 'private_payroll'
                    ? 'text-white/85'
                    : 'text-slate-500'
                }`}
              >
                Remaining take-home balance after bills &amp; savings
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedCard('private_savings')}
              className={`p-4 rounded-xl border text-left transition-colors space-y-1.5 min-w-0 ${
                selectedCard === 'private_savings'
                  ? `${savingsBankTheme.selectedButtonBg} shadow-xs`
                  : 'bg-white text-slate-800 border-sky-200 hover:bg-rose-50/50'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span className="text-xs font-bold inline-flex items-center gap-1.5 min-w-0 truncate">
                  <PiggyBank className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{savingsBankTitle} — Savings</span>
                </span>
                <span className="text-xs font-mono font-bold shrink-0">
                  {maskAmt(savings.accumulatedSavings, false)}
                </span>
              </div>
              <span
                className={`block text-[11px] leading-snug ${
                  selectedCard === 'private_savings'
                    ? 'text-white/85'
                    : 'text-slate-500'
                }`}
              >
                Accumulated Savings Fund vault
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedCard('private_emergency')}
              className={`p-4 rounded-xl border text-left transition-colors space-y-1.5 min-w-0 ${
                selectedCard === 'private_emergency'
                  ? `${savingsBankTheme.selectedButtonBg} shadow-xs`
                  : 'bg-white text-slate-800 border-sky-200 hover:bg-rose-50/50'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span className="text-xs font-bold inline-flex items-center gap-1.5 min-w-0 truncate">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {savingsBankTitle} — Emergency
                  </span>
                </span>
                <span className="text-xs font-mono font-bold shrink-0">
                  {maskAmt(savings.emergencyFund, false)}
                </span>
              </div>
              <span
                className={`block text-[11px] leading-snug ${
                  selectedCard === 'private_emergency'
                    ? 'text-white/85'
                    : 'text-slate-500'
                }`}
              >
                Emergency Reserve vault
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-4 items-start">
            {/* Action Type */}
            <div className="xl:col-span-3 space-y-2">
              <span className="block text-xs font-semibold text-slate-700">
                Action
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setActionType('withdraw')}
                  className={`inline-flex items-center justify-center gap-1 px-3 py-2.5 text-xs font-bold rounded-xl border transition-colors whitespace-nowrap ${
                    actionType === 'withdraw'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                  }`}
                >
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                  Get / Short
                </button>
                <button
                  type="button"
                  onClick={() => setActionType('deposit')}
                  className={`inline-flex items-center justify-center gap-1 px-3 py-2.5 text-xs font-bold rounded-xl border transition-colors whitespace-nowrap ${
                    actionType === 'deposit'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-sky-200 hover:bg-emerald-50'
                  }`}
                >
                  <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
                  Add / Return
                </button>
              </div>
            </div>

            {/* Amount */}
            <div className="xl:col-span-3 space-y-2">
              <label
                htmlFor="priv-wallet-tx-amount"
                className="block text-xs font-semibold text-slate-700"
              >
                Amount (₱)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                  ₱
                </span>
                <input
                  id="priv-wallet-tx-amount"
                  type="number"
                  min={1}
                  step="any"
                  required
                  placeholder="500"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono font-semibold bg-white border border-sky-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {AMOUNT_PRESETS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAmountInput(String(amt))}
                    className="px-2.5 py-1 text-[11px] font-mono bg-sky-50 text-slate-700 border border-sky-200 rounded-md hover:bg-sky-100 transition-colors"
                  >
                    ₱{amt}
                  </button>
                ))}
              </div>
            </div>

            {/* Reason */}
            <div className="sm:col-span-2 xl:col-span-4 space-y-2">
              <label
                htmlFor="priv-wallet-tx-reason"
                className="block text-xs font-semibold text-slate-700"
              >
                Reason (e.g., Pamasahe, Short, Emergency)
              </label>
              <input
                id="priv-wallet-tx-reason"
                type="text"
                required
                placeholder="e.g., Pamasahe, Food, Short bills"
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-sky-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {REASON_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setReasonInput(preset)}
                    className={`px-2.5 py-1 text-[11px] rounded-md border transition-colors ${
                      reasonInput === preset
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-sky-200 hover:bg-sky-50'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Submit */}
            <div className="sm:col-span-2 xl:col-span-2 xl:pt-6">
              <button
                type="submit"
                disabled={numericAmount <= 0 || !reasonInput.trim()}
                className="w-full px-4 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 rounded-xl shadow-xs transition-colors whitespace-nowrap"
              >
                {actionType === 'withdraw' ? 'Deduct Now' : 'Add Funds'}
              </button>
            </div>
          </div>

          {/* Live Projected Balance Preview */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <span className="text-slate-600">
              Projected Card Balance after{' '}
              <strong>
                {actionType === 'withdraw' ? 'deduction' : 'deposit'}
              </strong>
              :
            </span>
            <span className="font-mono font-bold text-slate-900">
              {formatPeso(currentSelectedBalance, true)}{' '}
              {actionType === 'withdraw' ? '−' : '+'}{' '}
              {formatPeso(numericAmount, true)} ={' '}
              <span
                className={
                  projectedBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }
              >
                {formatPeso(projectedBalance, true)}
              </span>
            </span>
          </div>
        </form>
      </div>

      {/* Private Wallet Transactions Log */}
      <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 border-b border-sky-100 pb-4">
          <div className="space-y-0.5">
            <h3 className="text-base font-bold text-slate-900">
              Private Wallet Deductions &amp; Reserve Activity (
              {filteredTxns.length})
            </h3>
            <p className="text-xs text-slate-500">
              Isolated to your Private Sector wallet. Every cash-out and reserve adjustment is saved automatically.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-sky-100/80 border border-sky-200 rounded-xl w-full lg:w-auto">
            {(
              [
                ['all', 'All Cards'],
                ['private_payroll', `${payrollBankTitle}`],
                ['private_savings', `${savingsBankTitle} Savings`],
                ['private_emergency', `${savingsBankTitle} Emergency`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCardFilter(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap truncate max-w-[160px] ${
                  cardFilter === key
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredTxns.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sky-200 bg-sky-50/40 p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700">
              No private wallet transactions recorded yet
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              Use the form above to take cash from your {payrollBankTitle} remaining balance or deposit into your {savingsBankTitle} Savings &amp; Emergency reserve card.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto pb-1 -mx-1 px-1">
            <table className="w-full min-w-[640px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                  <th className="py-3 pr-4">Date &amp; Card</th>
                  <th className="py-3 px-3">Reason</th>
                  <th className="py-3 px-3">Month</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 pl-3 text-right">Undo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50">
                {filteredTxns.map((tx) => {
                  const isWithdraw = tx.action === 'withdraw';
                  const isPayroll = tx.card === 'private_payroll';
                  const cardTitle = isPayroll
                    ? `${payrollBankTitle} · Payroll`
                    : tx.card === 'private_savings'
                    ? `${savingsBankTitle} · Savings`
                    : `${savingsBankTitle} · Emergency`;
                  return (
                    <tr key={tx.id} className="hover:bg-sky-50/40">
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-block font-semibold ${
                            isPayroll
                              ? payrollBankTheme.ledgerTextClass
                              : savingsBankTheme.ledgerTextClass
                          }`}
                        >
                          {cardTitle}
                        </span>
                        <span className="block text-[11px] text-slate-400 mt-0.5">
                          {new Date(tx.createdAtIso).toLocaleString('en-PH', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-medium text-slate-900">
                        {tx.reason}
                      </td>
                      <td className="py-3.5 px-3 font-mono text-slate-500 whitespace-nowrap">
                        {tx.monthKey}
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-mono font-bold whitespace-nowrap ${
                          isWithdraw ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {isWithdraw ? '-' : '+'}
                        {formatPeso(tx.amount, true)}
                      </td>
                      <td className="py-3.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx.id)}
                          aria-label={`Undo wallet transaction ${tx.reason}`}
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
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
    </div>
  );
};
