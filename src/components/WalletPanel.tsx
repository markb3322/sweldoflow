import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard,
  Eye,
  EyeOff,
  PiggyBank,
  Settings,
  ShieldCheck,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  GeneratedBudgetRecord,
  MonthlyBudgetCalculation,
  PayrollMonthState,
  PayrollScope,
  UserSavingsProfile,
  WalletActionType,
  WalletCardType,
  WalletTransaction,
} from '../types/payroll';
import { formatPeso, getDaysInMonth, MONTH_NAMES } from '../utils/payrollEngine';

interface WalletPanelProps {
  monthState: PayrollMonthState;
  calc: MonthlyBudgetCalculation;
  savings: UserSavingsProfile;
  payrollScope: PayrollScope;
  generatedBudgets: GeneratedBudgetRecord[];
  transactions: WalletTransaction[];
  onAddTransaction: (tx: WalletTransaction) => void;
  onDeleteTransaction: (id: string) => void;
  onOpenSettings: () => void;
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

export const WalletPanel: React.FC<WalletPanelProps> = ({
  monthState,
  calc,
  savings,
  payrollScope,
  generatedBudgets,
  transactions,
  onAddTransaction,
  onDeleteTransaction,
  onOpenSettings,
}) => {
  const [balanceSource, setBalanceSource] = useState<'current_month' | 'all_generated'>(
    'current_month'
  );
  const [hideNumbers, setHideNumbers] = useState(false);

  // Transaction builder state
  const [selectedCard, setSelectedCard] =
    useState<WalletCardType>('landbank_payroll');
  const [actionType, setActionType] = useState<WalletActionType>('withdraw');
  const [amountInput, setAmountInput] = useState('500');
  const [reasonInput, setReasonInput] = useState('Pamasahe');
  const [cardFilter, setCardFilter] = useState<'all' | WalletCardType>('all');

  const daysInMonth = getDaysInMonth(monthState.year, monthState.month);
  const monthLabel = `${MONTH_NAMES[monthState.month - 1]} ${monthState.year}`;
  const scopeLabel =
    payrollScope === 'quincenas'
      ? 'Quincenas (1–15)'
      : payrollScope === 'katapusan'
      ? `Katapusan (16–${daysInMonth})`
      : `Whole Month (1–${daysInMonth})`;

  const cardholderName = (savings.fullName || '').trim() || 'SET FULL NAME IN SETTINGS';
  const hasCustomName = Boolean((savings.fullName || '').trim());

  // Landbank Payroll Balance Calculation
  const currentMonthRemaining =
    payrollScope === 'quincenas'
      ? calc.quincenas.availableSpendingMoney
      : payrollScope === 'katapusan'
      ? calc.katapusan.availableSpendingMoney
      : calc.totalAvailableSpending;

  const currentMonthNetSweldo =
    payrollScope === 'quincenas'
      ? calc.quincenas.expectedNetSalary
      : payrollScope === 'katapusan'
      ? calc.katapusan.expectedNetSalary
      : calc.totalExpectedTakeHome;

  const allGeneratedSummary = useMemo(() => {
    return generatedBudgets.reduce(
      (acc, rec) => {
        const net =
          rec.scope === 'quincenas'
            ? rec.quincenasNet
            : rec.scope === 'katapusan'
            ? rec.katapusanNet
            : rec.wholeNet;
        const exp =
          rec.scope === 'quincenas'
            ? rec.quincenasExpenses
            : rec.scope === 'katapusan'
            ? rec.katapusanExpenses
            : rec.wholeExpenses;
        const sav = rec.savingsFund ?? rec.suggestedSavings ?? 0;
        const emg = rec.emergencyFund ?? 0;
        const rem = rec.finalRemainingBalance ?? net - exp - sav - emg;
        return {
          net: acc.net + net,
          remaining: acc.remaining + rem,
        };
      },
      { net: 0, remaining: 0 }
    );
  }, [generatedBudgets]);

  const baseLandbankRemaining =
    balanceSource === 'all_generated'
      ? allGeneratedSummary.remaining
      : currentMonthRemaining;

  const baseLandbankNetSweldo =
    balanceSource === 'all_generated'
      ? allGeneratedSummary.net
      : currentMonthNetSweldo;

  const landbankNetDeducted = useMemo(() => {
    return transactions
      .filter((tx) => {
        if (tx.card !== 'landbank_payroll') return false;
        if (balanceSource === 'current_month') {
          return tx.monthKey === monthState.monthKey;
        }
        return true;
      })
      .reduce((sum, tx) => {
        return tx.action === 'withdraw' ? sum + tx.amount : sum - tx.amount;
      }, 0);
  }, [transactions, balanceSource, monthState.monthKey]);

  const landbankAvailableBalance = baseLandbankRemaining - landbankNetDeducted;
  const bpiTotalReserve = savings.accumulatedSavings + savings.emergencyFund;

  const numericAmount = Math.max(0, Number(amountInput) || 0);
  const currentSelectedBalance =
    selectedCard === 'landbank_payroll'
      ? landbankAvailableBalance
      : selectedCard === 'bpi_savings'
      ? savings.accumulatedSavings
      : savings.emergencyFund;

  const projectedBalance =
    actionType === 'withdraw'
      ? currentSelectedBalance - numericAmount
      : currentSelectedBalance + numericAmount;

  const filteredTxns = useMemo(() => {
    if (cardFilter === 'all') return transactions;
    return transactions.filter((t) => t.card === cardFilter);
  }, [transactions, cardFilter]);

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

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Header & Source Controls */}
      <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 sm:gap-5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 text-emerald-700">
            <Wallet className="w-4 h-4 shrink-0" />
            <span className="text-xs font-semibold uppercase tracking-wide">
              Digital Wallet & Bank Style Cards
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            Payroll Remaining Balance & Savings Cards
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl leading-relaxed">
            Track remaining sweldo on your Landbank Payroll card, deduct cash for short expenses with a reason (e.g. Pamasahe), and monitor your separate BPI Red Savings & Emergency Vault.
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
              {monthLabel} ({scopeLabel.split(' ')[0]})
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
              All Generated ({generatedBudgets.length})
            </button>
          </div>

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

      {/* Two Separate Digital Bank Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        {/* CARD 1: LANDBANK STYLE PAYROLL CARD */}
        <div className="flex flex-col">
          <div className="relative flex-1 flex flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-[#006b3c] via-[#00552f] to-[#00361d] text-white p-5 sm:p-7 shadow-lg border border-emerald-700/60">
            {/* Subtle Gold Ribbon Accent */}
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#eab308] via-[#fde047] to-[#ca8a04]" />
            <div
              className="pointer-events-none absolute -right-14 -bottom-14 w-56 h-56 rounded-full bg-yellow-400/10"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute right-10 -top-10 w-32 h-32 rounded-full bg-emerald-300/10"
              aria-hidden="true"
            />

            <div className="relative flex-1 flex flex-col justify-between gap-5">
              {/* Top Brand Row */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-yellow-400 text-[#004425] font-extrabold text-xs shrink-0">
                      L
                    </span>
                    <span className="font-display font-extrabold tracking-wide text-base sm:text-lg text-white truncate">
                      LANDBANK
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-yellow-200/90 mt-1">
                    Payroll ATM · Remaining Balance Wallet
                  </p>
                </div>

                <span className="text-[11px] font-mono font-bold tracking-wider text-yellow-300 uppercase shrink-0">
                  VISA DEBIT
                </span>
              </div>

              {/* EMV Chip & Card Number */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-yellow-100">
                  <EmvChipSvg variant="gold" />
                  <ContactlessSvg />
                </div>
                <span className="font-mono text-xs sm:text-sm tracking-widest text-emerald-100/90 truncate">
                  {hideNumbers ? '•••• •••• •••• ••••' : '4700 •••• •••• 1530'}
                </span>
              </div>

              {/* Main Remaining Balance */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium text-emerald-100/80 uppercase tracking-wider">
                  Available Remaining Balance
                </span>
                <div
                  className={`text-2xl sm:text-3xl font-mono font-extrabold tracking-tight ${
                    landbankAvailableBalance < 0 ? 'text-rose-200' : 'text-white'
                  }`}
                >
                  {maskAmt(landbankAvailableBalance, true)}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-yellow-200/95 font-mono pt-0.5">
                  <span>Net Sweldo: {maskAmt(baseLandbankNetSweldo, false)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Base Left: {maskAmt(baseLandbankRemaining, false)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Short/Taken: {maskAmt(landbankNetDeducted, false)}</span>
                </div>
              </div>

              {/* Cardholder & Quick Action */}
              <div className="flex items-end justify-between gap-3 pt-3 border-t border-white/15">
                <div className="min-w-0">
                  <span className="block text-[10px] text-emerald-200/80 uppercase tracking-wider mb-0.5">
                    Cardholder Name
                  </span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-display font-bold text-xs sm:text-sm tracking-wide uppercase truncate">
                      {cardholderName}
                    </span>
                    {!hasCustomName && (
                      <button
                        type="button"
                        onClick={onOpenSettings}
                        className="text-[10px] underline text-yellow-300 hover:text-yellow-200 shrink-0"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedCard('landbank_payroll');
                    setActionType('withdraw');
                  }}
                  className="px-3.5 py-2 text-[11px] font-bold rounded-lg bg-yellow-400 text-[#004425] hover:bg-yellow-300 transition-colors whitespace-nowrap shrink-0"
                >
                  Get / Short Cash
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* CARD 2: BPI RED STYLE SAVINGS & EMERGENCY CARD */}
        <div className="flex flex-col">
          <div className="relative flex-1 flex flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-[#b91c1c] via-[#991b1b] to-[#5f0c10] text-white p-5 sm:p-7 shadow-lg border border-rose-800/70">
            {/* Subtle Metallic Red & Champagne Ribbon */}
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#fecaca] via-[#ffffff] to-[#fde68a]" />
            <div
              className="pointer-events-none absolute -right-14 -bottom-14 w-56 h-56 rounded-full bg-white/10"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute right-12 -top-10 w-32 h-32 rounded-full bg-amber-300/10"
              aria-hidden="true"
            />

            <div className="relative flex-1 flex flex-col justify-between gap-5">
              {/* Top Brand Row */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center justify-center px-1.5 h-6 rounded-md bg-white text-[#991b1b] font-extrabold text-xs tracking-tight shrink-0">
                      BPI
                    </span>
                    <span className="font-display font-extrabold tracking-wide text-base sm:text-lg text-white truncate">
                      SAVINGS & EMERGENCY
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-rose-100/90 mt-1">
                    Separate Reserve Vault · Savings + Emergency Fund
                  </p>
                </div>

                <span className="text-[11px] font-mono font-bold tracking-wider text-amber-200 uppercase shrink-0">
                  MASTERCARD
                </span>
              </div>

              {/* EMV Chip & Card Number */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-rose-100">
                  <EmvChipSvg variant="silver" />
                  <ContactlessSvg />
                </div>
                <span className="font-mono text-xs sm:text-sm tracking-widest text-rose-100/90 truncate">
                  {hideNumbers ? '•••• •••• •••• ••••' : '5412 •••• •••• 8821'}
                </span>
              </div>

              {/* Total Reserve Balance + Split */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium text-rose-100/80 uppercase tracking-wider">
                  Total Vault Balance (Savings + Emergency)
                </span>
                <div className="text-2xl sm:text-3xl font-mono font-extrabold tracking-tight text-white">
                  {maskAmt(bpiTotalReserve, true)}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-amber-100/95 font-mono pt-0.5">
                  <span>Savings: {maskAmt(savings.accumulatedSavings, false)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Emergency: {maskAmt(savings.emergencyFund, false)}</span>
                </div>
              </div>

              {/* Cardholder & Quick Action */}
              <div className="flex items-end justify-between gap-3 pt-3 border-t border-white/15">
                <div className="min-w-0">
                  <span className="block text-[10px] text-rose-200/80 uppercase tracking-wider mb-0.5">
                    Cardholder Name
                  </span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-display font-bold text-xs sm:text-sm tracking-wide uppercase truncate">
                      {cardholderName}
                    </span>
                    {!hasCustomName && (
                      <button
                        type="button"
                        onClick={onOpenSettings}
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
                    setSelectedCard('bpi_savings');
                    setActionType('withdraw');
                  }}
                  className="px-3.5 py-2 text-[11px] font-bold rounded-lg bg-white text-[#991b1b] hover:bg-rose-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Use Reserve
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Withdraw / Add Transaction Form with Reason */}
      <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 pb-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900">
              Take Short Cash / Record Wallet Transaction (with Reason)
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Example: If ₱1,000 remains on your Landbank Payroll card and you take ₱500 for <strong>Pamasahe</strong>, your card immediately updates to ₱500.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl transition-colors whitespace-nowrap self-start sm:self-auto shrink-0"
          >
            <Settings className="w-3.5 h-3.5" />
            {hasCustomName ? `Name: ${savings.fullName}` : 'Add Full Name in Settings'}
          </button>
        </div>

        <form onSubmit={handleSubmitTx} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <button
              type="button"
              onClick={() => setSelectedCard('landbank_payroll')}
              className={`p-4 rounded-xl border text-left transition-colors space-y-1.5 min-w-0 ${
                selectedCard === 'landbank_payroll'
                  ? 'bg-[#00552f] text-white border-[#00552f] shadow-xs'
                  : 'bg-white text-slate-800 border-sky-200 hover:bg-emerald-50/60'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span className="text-xs font-bold inline-flex items-center gap-1.5 min-w-0 truncate">
                  <CreditCard className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Landbank Payroll</span>
                </span>
                <span className="text-xs font-mono font-bold shrink-0">
                  {maskAmt(landbankAvailableBalance, false)}
                </span>
              </div>
              <span
                className={`block text-[11px] leading-snug ${
                  selectedCard === 'landbank_payroll'
                    ? 'text-emerald-100'
                    : 'text-slate-500'
                }`}
              >
                Remaining balance after bills & savings
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedCard('bpi_savings')}
              className={`p-4 rounded-xl border text-left transition-colors space-y-1.5 min-w-0 ${
                selectedCard === 'bpi_savings'
                  ? 'bg-[#991b1b] text-white border-[#991b1b] shadow-xs'
                  : 'bg-white text-slate-800 border-sky-200 hover:bg-rose-50/60'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span className="text-xs font-bold inline-flex items-center gap-1.5 min-w-0 truncate">
                  <PiggyBank className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">BPI Red — Savings</span>
                </span>
                <span className="text-xs font-mono font-bold shrink-0">
                  {maskAmt(savings.accumulatedSavings, false)}
                </span>
              </div>
              <span
                className={`block text-[11px] leading-snug ${
                  selectedCard === 'bpi_savings'
                    ? 'text-rose-100'
                    : 'text-slate-500'
                }`}
              >
                Accumulated Savings Fund vault
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedCard('bpi_emergency')}
              className={`p-4 rounded-xl border text-left transition-colors space-y-1.5 min-w-0 ${
                selectedCard === 'bpi_emergency'
                  ? 'bg-[#991b1b] text-white border-[#991b1b] shadow-xs'
                  : 'bg-white text-slate-800 border-sky-200 hover:bg-rose-50/60'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span className="text-xs font-bold inline-flex items-center gap-1.5 min-w-0 truncate">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">BPI Red — Emergency</span>
                </span>
                <span className="text-xs font-mono font-bold shrink-0">
                  {maskAmt(savings.emergencyFund, false)}
                </span>
              </div>
              <span
                className={`block text-[11px] leading-snug ${
                  selectedCard === 'bpi_emergency'
                    ? 'text-rose-100'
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
                htmlFor="wallet-tx-amount"
                className="block text-xs font-semibold text-slate-700"
              >
                Amount (₱)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                  ₱
                </span>
                <input
                  id="wallet-tx-amount"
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
                htmlFor="wallet-tx-reason"
                className="block text-xs font-semibold text-slate-700"
              >
                Reason (e.g., Pamasahe, Short, Emergency)
              </label>
              <input
                id="wallet-tx-reason"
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

            {/* Submit (Aligned horizontally with input boxes on xl screens) */}
            <div className="sm:col-span-2 xl:col-span-2 xl:pt-6">
              <button
                type="submit"
                disabled={numericAmount <= 0 || !reasonInput.trim()}
                className="w-full px-4 py-2.5 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-40 rounded-xl shadow-xs transition-colors whitespace-nowrap"
              >
                {actionType === 'withdraw' ? 'Deduct Now' : 'Add Funds'}
              </button>
            </div>
          </div>

          {/* Live Projected Balance Preview */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <span className="text-slate-600">
              Projected Card Balance after{' '}
              <strong>{actionType === 'withdraw' ? 'deduction' : 'deposit'}</strong>:
            </span>
            <span className="font-mono font-bold text-slate-900">
              {formatPeso(currentSelectedBalance, true)}{' '}
              {actionType === 'withdraw' ? '−' : '+'} {formatPeso(numericAmount, true)} ={' '}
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

      {/* Wallet Transactions Log */}
      <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 border-b border-sky-100 pb-4">
          <div className="space-y-0.5">
            <h3 className="text-base font-bold text-slate-900">
              Wallet Deductions & Activity ({filteredTxns.length})
            </h3>
            <p className="text-xs text-slate-500">
              Every short cash-out and reserve adjustment with its reason is saved automatically.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-sky-100/80 border border-sky-200 rounded-xl w-full lg:w-auto">
            {(
              [
                ['all', 'All Cards'],
                ['landbank_payroll', 'Landbank'],
                ['bpi_savings', 'BPI Savings'],
                ['bpi_emergency', 'BPI Emergency'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCardFilter(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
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
              No wallet transactions recorded yet
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              Use the form above to take cash from your remaining balance (e.g., ₱500 for Pamasahe) or move funds into your BPI Red vault.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto pb-1 -mx-1 px-1">
            <table className="w-full min-w-[640px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-sky-100 text-slate-500 font-semibold">
                  <th className="py-3 pr-4">Date & Card</th>
                  <th className="py-3 px-3">Reason</th>
                  <th className="py-3 px-3">Month</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 pl-3 text-right">Undo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-50">
                {filteredTxns.map((tx) => {
                  const isWithdraw = tx.action === 'withdraw';
                  const cardTitle =
                    tx.card === 'landbank_payroll'
                      ? 'Landbank Payroll'
                      : tx.card === 'bpi_savings'
                      ? 'BPI Red · Savings'
                      : 'BPI Red · Emergency';
                  return (
                    <tr key={tx.id} className="hover:bg-sky-50/40">
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-block font-semibold ${
                            tx.card === 'landbank_payroll'
                              ? 'text-[#006837]'
                              : 'text-[#991b1b]'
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
