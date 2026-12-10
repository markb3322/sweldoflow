import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  PrivateExpenseItem,
  PrivatePayrollMonthState,
  PrivateSalaryCalculation,
  PrivateThirteenthMonthRecord,
} from '../types/payroll';
import {
  calculateThirteenthMonthSummary,
  PRIVATE_EMPLOYMENT_LABELS,
} from './privatePayrollEngine';
import { MONTH_NAMES } from './payrollEngine';

function pdfPeso(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `PHP ${safe.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function exportPrivatePayrollPdf(
  state: PrivatePayrollMonthState,
  calc: PrivateSalaryCalculation,
  expenses: PrivateExpenseItem[],
  employeeEmail: string
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const monthLabel = `${MONTH_NAMES[state.month - 1]} ${state.year}`;
  const empLabel = PRIVATE_EMPLOYMENT_LABELS[state.employmentType];

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 215.9, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('SweldoFlow — Private Sector Payroll & Budget Report', 14, 13);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(186, 230, 253);
  doc.text(
    `Employee: ${state.employeeName || 'Private Employee'} (${employeeEmail || 'Synced'})  |  Company: ${state.companyName || 'Private Employer'}`,
    14,
    20
  );
  doc.text(
    `Period: ${monthLabel}  |  Type: ${empLabel}  |  Basic Monthly: ${pdfPeso(state.monthlyBasicSalary)}  |  Worked: ${calc.actualDaysWorked} days`,
    14,
    26
  );

  autoTable(doc, {
    startY: 36,
    head: [['Earnings & Statutory Summary', 'Amount (PHP)']],
    body: [
      ['Basic Salary Earned', pdfPeso(calc.basicSalary)],
      ['Overtime Pay', pdfPeso(calc.overtimePay)],
      ['Night Shift Differential (NSD)', pdfPeso(calc.nightShiftDiffPay)],
      ['Regular Holiday Earnings', pdfPeso(calc.regularHolidayPay)],
      ['Special Holiday Earnings', pdfPeso(calc.specialHolidayPay)],
      ['Rest Day Premium Pay', pdfPeso(calc.restDayPay)],
      ['Other Allowances & Incentives', pdfPeso(calc.otherAllowances + calc.incentivesBonuses)],
      ['Gross Salary', pdfPeso(calc.grossSalary)],
      ['SSS Employee Share', `-${pdfPeso(calc.sssEmployee)}`],
      ['PhilHealth Employee Share', `-${pdfPeso(calc.philhealthEmployee)}`],
      ['Pag-IBIG Employee Share', `-${pdfPeso(calc.pagibigEmployee)}`],
      ['Withholding Tax (BIR)', `-${pdfPeso(calc.withholdingTax)}`],
      ['Cash Advance / Company Loan / Other', `-${pdfPeso(calc.cashAdvance + calc.companyLoan + calc.otherDeductions)}`],
      ['Total Employee Deductions', `-${pdfPeso(calc.totalEmployeeDeductions)}`],
      ['Estimated Net Salary', pdfPeso(calc.estimatedNetSalary)],
      ['First Payday (Est. Net)', pdfPeso(calc.firstPaydayNet)],
      ['Second Payday (Est. Net)', pdfPeso(calc.secondPaydayNet)],
      ['Actual Take-Home Pay Recorded', calc.actualTakeHomePay > 0 ? pdfPeso(calc.actualTakeHomePay) : 'Pending Entry'],
      ['Employer Contributions (Separate — Not Deducted)', pdfPeso(calc.totalEmployerContributions)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [2, 132, 199], textColor: 255, fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 2.3 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  });

  if (expenses.length > 0) {
    const afterY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    autoTable(doc, {
      startY: afterY,
      head: [['Item', 'Category', 'Payday Allocation', 'Frequency', 'Amount']],
      body: expenses.map((e) => [
        e.name,
        e.category,
        e.assignedPayday.replace('_', ' '),
        e.frequency,
        pdfPeso(e.amount),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8.5 },
      styles: { fontSize: 8, cellPadding: 2 },
      columnStyles: { 4: { halign: 'right' } },
    });
  }

  doc.save(`SweldoFlow-Private-Payroll-${state.monthKey}.pdf`);
}

export function exportThirteenthMonthPdf(
  record: PrivateThirteenthMonthRecord,
  employeeName: string
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const summary = calculateThirteenthMonthSummary(record);

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 215.9, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(`SweldoFlow — ${record.year} 13th Month Pay Report`, 14, 13);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(186, 230, 253);
  doc.text(
    `Employee: ${employeeName || 'Private Employee'}  |  Active Months: ${summary.activeMonthsCount}/12  |  Status: ${record.paymentStatus.replace(/_/g, ' ').toUpperCase()}`,
    14,
    21
  );

  autoTable(doc, {
    startY: 34,
    head: [['Month', 'Status', 'Monthly Basic', 'Actual Basic Earned', 'Unpaid Adj.', 'Qualifying Adj.']],
    body: record.rows.map((r) => [
      r.monthName,
      r.active ? 'Included' : 'Inactive',
      pdfPeso(r.monthlyBasicSalary),
      pdfPeso(r.actualBasicSalaryEarned),
      `-${pdfPeso(r.unpaidAbsenceAdjustment)}`,
      pdfPeso(r.qualifyingBasicAdjustment),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [2, 132, 199], textColor: 255, fontSize: 8.5 },
    styles: { fontSize: 8, cellPadding: 2 },
  });

  const y1 = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  autoTable(doc, {
    startY: y1,
    head: [['13th Month Computation & Allocation Plan', 'Amount']],
    body: [
      ['Net Qualifying Basic Earnings (Jan–Dec)', pdfPeso(summary.netQualifyingBasicEarnings)],
      ['Estimated 13th Month Pay (÷ 12)', pdfPeso(summary.estimatedThirteenthMonthPay)],
      ['Previously Received Amount', pdfPeso(summary.previouslyReceivedAmount)],
      ['Remaining Expected Amount', pdfPeso(summary.remainingExpectedAmount)],
      ['Allocated Savings', pdfPeso(record.budgetAllocations.savings)],
      ['Allocated Emergency Fund', pdfPeso(record.budgetAllocations.emergencyFund)],
      ['Allocated Christmas & Family Needs', pdfPeso(record.budgetAllocations.christmasExpenses + record.budgetAllocations.familyNeeds)],
      ['Allocated Debt, Personal & Investments', pdfPeso(record.budgetAllocations.debtPayments + record.budgetAllocations.personalNeeds + record.budgetAllocations.futureInvestments + record.budgetAllocations.otherExpenses)],
      ['Remaining Unallocated Balance', pdfPeso(summary.budgetRemainingBalance)],
    ],
    theme: 'striped',
    headStyles: { fillColor: [16, 185, 129], textColor: 255, fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  });

  doc.save(`SweldoFlow-13th-Month-${record.year}.pdf`);
}

export function exportPrivateGeneratedBudgetPdf(
  record: import('../types/payroll').PrivateGeneratedBudgetRecord,
  employeeName: string,
  companyName: string,
  employeeEmail: string
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 215.9, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`SweldoFlow — ${record.scopeLabel} Report`, 14, 13);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(186, 230, 253);
  doc.text(
    `Employee: ${employeeName || 'Private Employee'} (${employeeEmail || 'Synced'})  |  Company: ${companyName || 'Private Employer'}`,
    14,
    20
  );
  doc.text(
    `Period: ${record.monthLabel}  |  Generated: ${new Date(record.generatedAtIso).toLocaleDateString('en-PH')}`,
    14,
    26
  );

  autoTable(doc, {
    startY: 36,
    head: [['Payday Budget Summary', 'Amount (PHP)']],
    body: [
      ['Gross Salary (Reference)', pdfPeso(record.grossSalary)],
      ['Total Statutory & Employee Deductions', `-${pdfPeso(record.totalDeductions)}`],
      ['Estimated Net Salary', pdfPeso(record.estimatedNetSalary)],
      [
        'Actual Take-Home Pay Recorded',
        record.actualTakeHomePay > 0 ? pdfPeso(record.actualTakeHomePay) : 'Using Estimated Net',
      ],
      ['Total Scoped Expenses', `-${pdfPeso(record.totalExpenses)}`],
      ['Reserved Savings Fund', `-${pdfPeso(record.reservedSavings)}`],
      ['Reserved Emergency Fund', `-${pdfPeso(record.reservedEmergency)}`],
      ['Remaining Balance', pdfPeso(record.remainingBalance)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [2, 132, 199], textColor: 255, fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 2.3 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  });

  if (record.expenseItems.length > 0) {
    const afterY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    autoTable(doc, {
      startY: afterY,
      head: [['Expense Item', 'Category', 'Frequency', 'Payday', 'Amount']],
      body: record.expenseItems.map((e) => [
        e.name,
        e.category,
        e.frequency,
        e.assignedPayday.replace('_', ' '),
        pdfPeso(e.amount),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8.5 },
      styles: { fontSize: 8, cellPadding: 2 },
      columnStyles: { 4: { halign: 'right' } },
    });
  }

  doc.save(`SweldoFlow-Private-Budget-${record.monthKey}-${record.scope}.pdf`);
}

