import {
  PersonalAccountTarget,
  PersonalBankAccount,
  PersonalBankAccountType,
  PersonalExpenseCategory,
  PersonalIncomeCategory,
  PersonalMoneyTransaction,
} from '../types/payroll';

export const PERSONAL_INCOME_CATEGORIES: PersonalIncomeCategory[] = [
  'Allowance',
  'Gift',
  'Business Income',
  'Side Hustle',
  'Remittance',
  'Other',
];

export const PERSONAL_EXPENSE_CATEGORIES: PersonalExpenseCategory[] = [
  'Food',
  'Transportation',
  'Bills',
  'Shopping',
  'Personal Needs',
  'Emergency',
  'Other',
];

export const PERSONAL_BANK_PROVIDERS = [
  'BDO',
  'BPI',
  'Land Bank',
  'Metrobank',
  'UnionBank',
  'PNB',
  'GCash',
  'Maya',
  'Other',
] as const;

export const PERSONAL_BANK_ACCOUNT_TYPES: PersonalBankAccountType[] = [
  'Savings',
  'Checking',
  'E-Wallet',
  'Debit / Cash Card',
  'Other',
];

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function roundPeso(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function formatPesoSimple(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

/**
 * Returns [mondayKey, sundayKey] (YYYY-MM-DD) for the week containing dateKey.
 */
export function getWeekBounds(dateKey: string): { start: string; end: string } {
  const match = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(dateKey);
  const base = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date();
  const dayOfWeek = base.getDay(); // 0=Sun..6=Sat
  const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const mon = new Date(base.getFullYear(), base.getMonth(), base.getDate() + diffToMon);
  const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
  const fmt = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;
  return { start: fmt(mon), end: fmt(sun) };
}

export interface PersonalMoneySummary {
  totalMoneyIn: number;
  totalExpenses: number;
  transfersToSavings: number;
  transfersToEmergency: number;
  withdrawalsFromSavings: number;
  withdrawalsFromEmergency: number;
  walletDirectAdds: number;
  walletDirectWithdraws: number;
  bankToWalletTransfers: number;
  walletToBankTransfers: number;
  currentWalletBalance: number;
  savingsFundBalance: number;
  emergencyFundBalance: number;
  totalBankBalances: number;
  totalCombinedFunds: number;
  incomeByCategory: { category: string; amount: number }[];
  expensesByCategory: { category: string; amount: number }[];
}

export interface PersonalPeriodMetrics {
  income: number;
  expenses: number;
  savingsNet: number;
  emergencyNet: number;
  netCashFlow: number;
  transactionCount: number;
}

export interface PersonalDashboardReport {
  daily: PersonalPeriodMetrics;
  weekly: PersonalPeriodMetrics;
  monthly: PersonalPeriodMetrics;
  weekStart: string;
  weekEnd: string;
  monthKey: string;
  recentMonthlySeries: {
    monthKey: string;
    label: string;
    income: number;
    expenses: number;
    savingsNet: number;
    emergencyNet: number;
  }[];
}

export function computePersonalMoneySummary(
  transactions: PersonalMoneyTransaction[],
  bankAccounts: PersonalBankAccount[]
): PersonalMoneySummary {
  let totalMoneyIn = 0;
  let totalExpenses = 0;
  let transfersToSavings = 0;
  let transfersToEmergency = 0;
  let withdrawalsFromSavings = 0;
  let withdrawalsFromEmergency = 0;
  let walletDirectAdds = 0;
  let walletDirectWithdraws = 0;
  let bankToWalletTransfers = 0;
  let walletToBankTransfers = 0;

  let savingsFundBalance = 0;
  let emergencyFundBalance = 0;

  const incomeCategoryMap: Record<string, number> = {};
  const expenseCategoryMap: Record<string, number> = {};

  for (const tx of transactions) {
    const amt = Math.max(0, Number(tx.amount) || 0);
    if (amt <= 0) continue;

    if (tx.kind === 'income') {
      totalMoneyIn += amt;
      const cat = tx.category || 'Other';
      incomeCategoryMap[cat] = (incomeCategoryMap[cat] || 0) + amt;
      continue;
    }

    if (tx.kind === 'expense') {
      totalExpenses += amt;
      const cat = tx.category || 'Other';
      expenseCategoryMap[cat] = (expenseCategoryMap[cat] || 0) + amt;
      continue;
    }

    if (tx.kind === 'wallet_add') {
      walletDirectAdds += amt;
      continue;
    }

    if (tx.kind === 'wallet_withdraw') {
      walletDirectWithdraws += amt;
      continue;
    }

    if (tx.kind === 'transfer') {
      const from = tx.fromAccount;
      const to = tx.toAccount;

      // Wallet movements
      if (from === 'wallet' && to === 'savings') {
        transfersToSavings += amt;
      } else if (from === 'savings' && to === 'wallet') {
        withdrawalsFromSavings += amt;
      } else if (from === 'wallet' && to === 'emergency') {
        transfersToEmergency += amt;
      } else if (from === 'emergency' && to === 'wallet') {
        withdrawalsFromEmergency += amt;
      } else if (from === 'bank' && to === 'wallet') {
        bankToWalletTransfers += amt;
      } else if (from === 'wallet' && to === 'bank') {
        walletToBankTransfers += amt;
      } else if (from === 'external' && to === 'wallet') {
        walletDirectAdds += amt;
      } else if (from === 'wallet' && to === 'external') {
        walletDirectWithdraws += amt;
      }

      // Savings Fund balance movements
      if (to === 'savings' && from !== 'savings') {
        savingsFundBalance += amt;
      }
      if (from === 'savings' && to !== 'savings') {
        savingsFundBalance -= amt;
      }

      // Emergency Fund balance movements
      if (to === 'emergency' && from !== 'emergency') {
        emergencyFundBalance += amt;
      }
      if (from === 'emergency' && to !== 'emergency') {
        emergencyFundBalance -= amt;
      }
    }
  }

  // Formula: Current Wallet Balance = Total Money-In − Total Expenses − Transfers to Savings and Emergency Funds + Withdrawals from Savings and Emergency Funds (plus direct wallet deposits/withdrawals & bank transfers)
  const currentWalletBalance = roundPeso(
    totalMoneyIn -
      totalExpenses -
      transfersToSavings -
      transfersToEmergency +
      withdrawalsFromSavings +
      withdrawalsFromEmergency +
      walletDirectAdds -
      walletDirectWithdraws +
      bankToWalletTransfers -
      walletToBankTransfers
  );

  const totalBankBalances = roundPeso(
    bankAccounts.reduce((sum, acc) => sum + (Number(acc.balance) || 0), 0)
  );

  const safeSavings = roundPeso(savingsFundBalance);
  const safeEmergency = roundPeso(emergencyFundBalance);

  const incomeByCategory = Object.entries(incomeCategoryMap)
    .map(([category, amount]) => ({ category, amount: roundPeso(amount) }))
    .sort((a, b) => b.amount - a.amount);

  const expensesByCategory = Object.entries(expenseCategoryMap)
    .map(([category, amount]) => ({ category, amount: roundPeso(amount) }))
    .sort((a, b) => b.amount - a.amount);

  return {
    totalMoneyIn: roundPeso(totalMoneyIn),
    totalExpenses: roundPeso(totalExpenses),
    transfersToSavings: roundPeso(transfersToSavings),
    transfersToEmergency: roundPeso(transfersToEmergency),
    withdrawalsFromSavings: roundPeso(withdrawalsFromSavings),
    withdrawalsFromEmergency: roundPeso(withdrawalsFromEmergency),
    walletDirectAdds: roundPeso(walletDirectAdds),
    walletDirectWithdraws: roundPeso(walletDirectWithdraws),
    bankToWalletTransfers: roundPeso(bankToWalletTransfers),
    walletToBankTransfers: roundPeso(walletToBankTransfers),
    currentWalletBalance,
    savingsFundBalance: safeSavings,
    emergencyFundBalance: safeEmergency,
    totalBankBalances,
    totalCombinedFunds: roundPeso(
      currentWalletBalance + safeSavings + safeEmergency + totalBankBalances
    ),
    incomeByCategory,
    expensesByCategory,
  };
}

function summarizePeriod(
  txs: PersonalMoneyTransaction[]
): PersonalPeriodMetrics {
  let income = 0;
  let expenses = 0;
  let savingsNet = 0;
  let emergencyNet = 0;

  for (const tx of txs) {
    const amt = Math.max(0, Number(tx.amount) || 0);
    if (tx.kind === 'income') income += amt;
    else if (tx.kind === 'expense') expenses += amt;
    else if (tx.kind === 'transfer') {
      if (tx.toAccount === 'savings' && tx.fromAccount !== 'savings') {
        savingsNet += amt;
      } else if (tx.fromAccount === 'savings' && tx.toAccount !== 'savings') {
        savingsNet -= amt;
      }
      if (tx.toAccount === 'emergency' && tx.fromAccount !== 'emergency') {
        emergencyNet += amt;
      } else if (tx.fromAccount === 'emergency' && tx.toAccount !== 'emergency') {
        emergencyNet -= amt;
      }
    }
  }

  return {
    income: roundPeso(income),
    expenses: roundPeso(expenses),
    savingsNet: roundPeso(savingsNet),
    emergencyNet: roundPeso(emergencyNet),
    netCashFlow: roundPeso(income - expenses),
    transactionCount: txs.length,
  };
}

export function computePersonalPeriodReports(
  transactions: PersonalMoneyTransaction[],
  anchorDateKey: string
): PersonalDashboardReport {
  const safeAnchor = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(anchorDateKey)
    ? anchorDateKey
    : getTodayDateKey();
  const { start: weekStart, end: weekEnd } = getWeekBounds(safeAnchor);
  const monthKey = safeAnchor.slice(0, 7);

  const dailyTxs = transactions.filter((t) => t.date === safeAnchor);
  const weeklyTxs = transactions.filter(
    (t) => t.date >= weekStart && t.date <= weekEnd
  );
  const monthlyTxs = transactions.filter(
    (t) => t.date.slice(0, 7) === monthKey
  );

  // Build 6-month trailing series anchored on safeAnchor month
  const [anchorY, anchorM] = monthKey.split('-').map(Number);
  const SHORT_MONTHS = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const recentMonthlySeries = [];
  for (let offset = -5; offset <= 0; offset += 1) {
    const dt = new Date(anchorY, anchorM - 1 + offset, 1);
    const mKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(
      2,
      '0'
    )}`;
    const slice = transactions.filter((t) => t.date.slice(0, 7) === mKey);
    const metrics = summarizePeriod(slice);
    recentMonthlySeries.push({
      monthKey: mKey,
      label: `${SHORT_MONTHS[dt.getMonth()]} ${String(dt.getFullYear()).slice(2)}`,
      income: metrics.income,
      expenses: metrics.expenses,
      savingsNet: Math.max(0, metrics.savingsNet),
      emergencyNet: Math.max(0, metrics.emergencyNet),
    });
  }

  return {
    daily: summarizePeriod(dailyTxs),
    weekly: summarizePeriod(weeklyTxs),
    monthly: summarizePeriod(monthlyTxs),
    weekStart,
    weekEnd,
    monthKey,
    recentMonthlySeries,
  };
}

export function getTargetLabel(
  target: PersonalAccountTarget,
  bankLabel?: string
): string {
  switch (target) {
    case 'wallet':
      return 'Personal Wallet';
    case 'savings':
      return 'Savings Fund';
    case 'emergency':
      return 'Emergency Fund';
    case 'bank':
      return bankLabel ? bankLabel : 'Registered Bank / E-Wallet';
    default:
      return 'External Cash';
  }
}

export function formatTransactionDescription(
  tx: PersonalMoneyTransaction
): string {
  if (tx.kind === 'income') {
    return `${tx.category} (Money-In)`;
  }
  if (tx.kind === 'expense') {
    return `${tx.category} (Expense)`;
  }
  if (tx.kind === 'wallet_add') {
    return 'Direct Wallet Deposit';
  }
  if (tx.kind === 'wallet_withdraw') {
    return 'Direct Wallet Withdrawal';
  }
  const fromLbl = getTargetLabel(tx.fromAccount, tx.bankAccountLabel);
  const toLbl = getTargetLabel(tx.toAccount, tx.bankAccountLabel);
  return `Transfer: ${fromLbl} → ${toLbl}`;
}

export function getBankThemeClasses(bankName: string): {
  cardBg: string;
  accentText: string;
  subtitleText: string;
} {
  const lower = bankName.toLowerCase();
  if (lower.includes('bdo')) {
    return {
      cardBg: 'bg-gradient-to-br from-[#00338d] via-[#0a45ad] to-[#022463] text-white border-blue-800',
      accentText: 'text-amber-300',
      subtitleText: 'text-blue-100',
    };
  }
  if (lower.includes('bpi')) {
    return {
      cardBg: 'bg-gradient-to-br from-[#9e1b32] via-[#b81d38] to-[#731022] text-white border-rose-900',
      accentText: 'text-amber-200',
      subtitleText: 'text-rose-100',
    };
  }
  if (lower.includes('land')) {
    return {
      cardBg: 'bg-gradient-to-br from-[#046a38] via-[#058246] to-[#024926] text-white border-emerald-900',
      accentText: 'text-lime-200',
      subtitleText: 'text-emerald-100',
    };
  }
  if (lower.includes('metro')) {
    return {
      cardBg: 'bg-gradient-to-br from-[#102a5c] via-[#1b3f82] to-[#0b1b3c] text-white border-indigo-900',
      accentText: 'text-sky-200',
      subtitleText: 'text-slate-200',
    };
  }
  if (lower.includes('union')) {
    return {
      cardBg: 'bg-gradient-to-br from-[#c2410c] via-[#ea580c] to-[#9a3412] text-white border-orange-900',
      accentText: 'text-amber-100',
      subtitleText: 'text-orange-100',
    };
  }
  if (lower.includes('pnb')) {
    return {
      cardBg: 'bg-gradient-to-br from-[#075985] via-[#0369a1] to-[#0c4a6e] text-white border-sky-900',
      accentText: 'text-amber-200',
      subtitleText: 'text-sky-100',
    };
  }
  if (lower.includes('gcash')) {
    return {
      cardBg: 'bg-gradient-to-br from-[#007dfe] via-[#0062d6] to-[#0045a5] text-white border-blue-700',
      accentText: 'text-cyan-100',
      subtitleText: 'text-blue-100',
    };
  }
  if (lower.includes('maya')) {
    return {
      cardBg: 'bg-gradient-to-br from-[#064e3b] via-[#0f766e] to-[#0f172a] text-white border-teal-900',
      accentText: 'text-emerald-300',
      subtitleText: 'text-teal-100',
    };
  }
  return {
    cardBg: 'bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950 text-white border-slate-800',
    accentText: 'text-sky-300',
    subtitleText: 'text-slate-300',
  };
}
