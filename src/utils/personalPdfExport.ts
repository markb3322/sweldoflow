import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  PersonalBankAccount,
  PersonalMoneyTransaction,
} from '../types/payroll';
import {
  formatTransactionDescription,
  PersonalMoneySummary,
} from './personalMoneyEngine';

function pdfPeso(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `PHP ${safe.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export interface PersonalPdfReportParams {
  userName: string;
  periodTitle: string;
  periodKey: string;
  summary: PersonalMoneySummary;
  periodIncome: number;
  periodExpenses: number;
  periodSavingsNet: number;
  periodEmergencyNet: number;
  periodNetCashFlow: number;
  incomeByCategory: { category: string; amount: number }[];
  expensesByCategory: { category: string; amount: number }[];
  bankAccounts: PersonalBankAccount[];
  transactions: PersonalMoneyTransaction[];
}

export function exportPersonalMoneyReportPdf(
  params: PersonalPdfReportParams
): void {
  const {
    userName,
    periodTitle,
    periodKey,
    summary,
    periodIncome,
    periodExpenses,
    periodSavingsNet,
    periodEmergencyNet,
    periodNetCashFlow,
    incomeByCategory,
    expensesByCategory,
    bankAccounts,
    transactions,
  } = params;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
  });

  // Top Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 215.9, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('SweldoFlow — Personal Money Financial Statement', 14, 13);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(186, 230, 253);
  doc.text(
    `Account Holder: ${userName || 'Personal Account'}  |  Scope: ${periodTitle}`,
    14,
    20
  );
  doc.text(
    `Generated: ${new Date().toLocaleDateString('en-PH')}  |  Non-Employee / Stamby Mode · Owner-Only Private Report (RA 10173)`,
    14,
    26
  );

  // 1. Current Balances & Period Cash Flow Summary
  autoTable(doc, {
    startY: 36,
    head: [['Account Balances & Period Cash Flow Summary', 'Amount (PHP)']],
    body: [
      ['Personal Wallet Balance (Current)', pdfPeso(summary.currentWalletBalance)],
      ['Savings Fund Balance (Card A)', pdfPeso(summary.savingsFundBalance)],
      ['Emergency Fund Balance (Card B)', pdfPeso(summary.emergencyFundBalance)],
      [
        `Registered Bank / E-Wallet Total (${bankAccounts.length} accounts)`,
        pdfPeso(summary.totalBankBalances),
      ],
      ['Combined Personal Funds Total', pdfPeso(summary.totalCombinedFunds)],
      [`Period Money-In (${periodTitle})`, pdfPeso(periodIncome)],
      [`Period Expenses (${periodTitle})`, `-${pdfPeso(periodExpenses)}`],
      ['Period Net Cash Flow (Money-In - Expenses)', pdfPeso(periodNetCashFlow)],
      ['Period Net Transfers to Savings Fund', pdfPeso(periodSavingsNet)],
      ['Period Net Transfers to Emergency Fund', pdfPeso(periodEmergencyNet)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [13, 148, 136], textColor: 255, fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 2.3 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  });

  let nextY =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
      .finalY + 7;

  // 2. Category Breakdowns (Money-In & Expenses)
  if (incomeByCategory.length > 0 || expensesByCategory.length > 0) {
    const breakdownRows: string[][] = [];
    incomeByCategory.forEach((item) => {
      breakdownRows.push(['Money-In', item.category, pdfPeso(item.amount)]);
    });
    expensesByCategory.forEach((item) => {
      breakdownRows.push(['Expense', item.category, `-${pdfPeso(item.amount)}`]);
    });

    autoTable(doc, {
      startY: nextY,
      head: [['Flow Type', 'Category', 'Period Total (PHP)']],
      body: breakdownRows,
      theme: 'striped',
      headStyles: { fillColor: [2, 132, 199], textColor: 255, fontSize: 8.5 },
      styles: { fontSize: 8, cellPadding: 2 },
      columnStyles: { 2: { halign: 'right', fontStyle: 'bold' } },
    });

    nextY =
      (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
        .finalY + 7;
  }

  // 3. Registered Bank & E-Wallet Accounts (Safe Metadata Only)
  if (bankAccounts.length > 0) {
    autoTable(doc, {
      startY: nextY,
      head: [
        [
          'Provider / Bank',
          'Account Nickname',
          'Type',
          'Last 4 Digits',
          'Balance (PHP)',
        ],
      ],
      body: bankAccounts.map((acc) => [
        acc.bankName,
        acc.nickname,
        acc.accountType,
        acc.last4 ? `**** ${acc.last4}` : '—',
        pdfPeso(acc.balance),
      ]),
      theme: 'grid',
      headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8.5 },
      styles: { fontSize: 8, cellPadding: 2 },
      columnStyles: { 4: { halign: 'right', fontStyle: 'bold' } },
    });

    nextY =
      (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
        .finalY + 7;
  }

  // 4. Period Transaction Ledger
  if (transactions.length > 0) {
    autoTable(doc, {
      startY: nextY,
      head: [['Date', 'Activity / Category', 'Notes', 'Type', 'Amount (PHP)']],
      body: transactions.map((tx) => {
        const typeLabel =
          tx.kind === 'income'
            ? 'Money-In'
            : tx.kind === 'expense'
            ? 'Expense'
            : tx.kind === 'transfer'
            ? 'Transfer'
            : 'Wallet';
        const amtText =
          tx.kind === 'income' || tx.kind === 'wallet_add'
            ? `+${pdfPeso(tx.amount)}`
            : tx.kind === 'expense' || tx.kind === 'wallet_withdraw'
            ? `-${pdfPeso(tx.amount)}`
            : pdfPeso(tx.amount);
        return [
          tx.date,
          formatTransactionDescription(tx),
          tx.notes || '—',
          typeLabel,
          amtText,
        ];
      }),
      theme: 'striped',
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8 },
      styles: { fontSize: 7.5, cellPadding: 1.8 },
      columnStyles: { 4: { halign: 'right', fontStyle: 'bold' } },
    });
  }

  const safePeriod = periodKey.replace(/[^a-zA-Z0-9_-]/g, '-');
  doc.save(`SweldoFlow-Personal-Report-${safePeriod}.pdf`);
}

function escapeCsvCell(raw: string): string {
  const str = String(raw ?? '');
  const safeFormula = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safeFormula.replace(/"/g, '""')}"`;
}

export function exportPersonalMoneyCsv(
  transactions: PersonalMoneyTransaction[],
  periodKey: string
): void {
  const header = ['Date', 'Type', 'Category', 'From', 'To', 'Bank', 'Amount (PHP)', 'Notes'];
  const rows = transactions.map((tx) => [
    escapeCsvCell(tx.date),
    escapeCsvCell(tx.kind),
    escapeCsvCell(tx.category),
    escapeCsvCell(tx.fromAccount),
    escapeCsvCell(tx.toAccount),
    escapeCsvCell(tx.bankAccountLabel || ''),
    String(tx.amount.toFixed(2)),
    escapeCsvCell(tx.notes || ''),
  ]);
  const csvContent = [header.join(','), ...rows.map((r) => r.join(','))].join(
    '\n'
  );
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safePeriod = periodKey.replace(/[^a-zA-Z0-9_-]/g, '-');
  link.href = url;
  link.setAttribute('download', `SweldoFlow-Personal-Transactions-${safePeriod}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
