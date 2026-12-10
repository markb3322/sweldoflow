import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  MonthlyBudgetCalculation,
  PayrollMonthState,
  PayrollScope,
  UserSavingsProfile,
} from '../types/payroll';
import {
  EMPLOYMENT_TYPE_LABELS,
  formatGeneratedDateTime,
  getDaysInMonth,
  MONTH_NAMES,
} from './payrollEngine';

function pdfPeso(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `PHP ${safe.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function exportMonthlyBudgetPdf(
  monthState: PayrollMonthState,
  calc: MonthlyBudgetCalculation,
  savings: UserSavingsProfile,
  employeeName: string,
  employeeEmail: string,
  payrollScope: PayrollScope = 'whole_month',
  generatedAtIso?: string
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const daysInMonth = getDaysInMonth(monthState.year, monthState.month);
  const monthLabel = `${MONTH_NAMES[monthState.month - 1]} ${monthState.year}`;
  const scopeLabel =
    payrollScope === 'quincenas'
      ? 'Quincenas (1-15)'
      : payrollScope === 'katapusan'
      ? `Katapusan (16-${daysInMonth})`
      : `Whole Month (1-${daysInMonth})`;
  const empLabel = EMPLOYMENT_TYPE_LABELS[calc.employmentType];

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 215.9, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(`SweldoFlow — ${scopeLabel} Payroll Statement`, 14, 13);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(186, 230, 253);
  doc.text(
    `Period: ${monthLabel}  |  Type: ${empLabel}  |  Rate: ${pdfPeso(monthState.dailyRate)}  |  ${employeeName || 'Personal Ledger'} (${employeeEmail || 'Local'})`,
    14,
    21
  );

  const summaryHead =
    payrollScope === 'quincenas'
      ? [['Payroll Summary (1–15)', 'Quincenas (1–15)']]
      : payrollScope === 'katapusan'
      ? [[`Payroll Summary (16–${daysInMonth})`, `Katapusan (16–${daysInMonth})`]]
      : [['Monthly Payroll Summary', 'Quincenas (1–15)', `Katapusan (16–${daysInMonth})`, 'Monthly Total']];

  const pickCols = (qVal: string, kVal: string, mVal: string): string[] => {
    if (payrollScope === 'quincenas') return [qVal];
    if (payrollScope === 'katapusan') return [kVal];
    return [qVal, kVal, mVal];
  };

  // Executive KPI Summary Table
  autoTable(doc, {
    startY: 34,
    head: summaryHead,
    body: [
      [
        'Regular Working Days (Mon–Fri)',
        ...pickCols(
          `${calc.quincenas.workingDays} days`,
          `${calc.katapusan.workingDays} days`,
          `${calc.totalWorkingDays} days`
        ),
      ],
      [
        calc.employmentType === 'job_order'
          ? 'Sat/Sun OT Days (Paid at Daily Rate)'
          : 'Overtime / CTO Hours Rendered',
        ...pickCols(
          calc.employmentType === 'job_order'
            ? `${calc.quincenas.otDays} days`
            : `${calc.quincenas.otHours} hrs`,
          calc.employmentType === 'job_order'
            ? `${calc.katapusan.otDays} days`
            : `${calc.katapusan.otHours} hrs`,
          calc.employmentType === 'job_order'
            ? `${calc.totalOtDays} days`
            : `${calc.totalOtHours} hrs`
        ),
      ],
      [
        'Regular Salary',
        ...pickCols(
          pdfPeso(calc.quincenas.regularSalary),
          pdfPeso(calc.katapusan.regularSalary),
          pdfPeso(calc.totalRegularSalary)
        ),
      ],
      [
        calc.employmentType === 'job_order'
          ? 'Overtime Pay (Job Order Paid OT)'
          : 'CTO Absence Offset Pay (COS/Regular)',
        ...pickCols(
          calc.employmentType === 'job_order'
            ? pdfPeso(calc.quincenas.otSalary)
            : pdfPeso(calc.quincenas.ctoOffsetPay),
          calc.employmentType === 'job_order'
            ? pdfPeso(calc.katapusan.otSalary)
            : pdfPeso(calc.katapusan.ctoOffsetPay),
          calc.employmentType === 'job_order'
            ? pdfPeso(calc.totalOtEarnings)
            : pdfPeso(calc.totalCtoOffsetPay)
        ),
      ],
      [
        'OB Official Business Pay',
        ...pickCols(
          pdfPeso(calc.quincenas.obSalary),
          pdfPeso(calc.katapusan.obSalary),
          pdfPeso(calc.totalObEarnings)
        ),
      ],
      ...(calc.totalHolidayDays > 0
        ? [
            [
              `Holidays (${calc.totalHolidayDays} days stamped)`,
              ...pickCols(
                pdfPeso(calc.quincenas.holidaySalary),
                pdfPeso(calc.katapusan.holidaySalary),
                pdfPeso(calc.totalHolidayPay)
              ),
            ],
          ]
        : []),
      ...(calc.totalGratuityPay > 0
        ? [
            [
              `JO / COS Gratuity Pay${
                monthState.gratuityMonthsWorked
                  ? ` (${monthState.gratuityMonthsWorked} mos)`
                  : ''
              }`,
              ...pickCols(
                pdfPeso(calc.quincenas.gratuityPay),
                pdfPeso(calc.katapusan.gratuityPay),
                pdfPeso(calc.totalGratuityPay)
              ),
            ],
          ]
        : []),
      [
        'Deductions (SSS / PhilHealth / Pag-IBIG / Loans)',
        ...pickCols(
          `-${pdfPeso(calc.quincenas.deductionsShare)}`,
          `-${pdfPeso(calc.katapusan.deductionsShare)}`,
          `-${pdfPeso(calc.totalDeductions)}`
        ),
      ],
      [
        'Expected Net Take-Home Pay',
        ...pickCols(
          pdfPeso(calc.quincenas.expectedNetSalary),
          pdfPeso(calc.katapusan.expectedNetSalary),
          pdfPeso(calc.totalExpectedTakeHome)
        ),
      ],
      [
        'Actual Received Salary',
        ...pickCols(
          calc.quincenas.actualReceivedSalary > 0 ? pdfPeso(calc.quincenas.actualReceivedSalary) : 'Pending',
          calc.katapusan.actualReceivedSalary > 0 ? pdfPeso(calc.katapusan.actualReceivedSalary) : 'Pending',
          calc.totalActualReceived > 0 ? pdfPeso(calc.totalActualReceived) : 'Pending'
        ),
      ],
      [
        'Assigned Expenses',
        ...pickCols(
          `-${pdfPeso(calc.quincenas.totalExpenses)}`,
          `-${pdfPeso(calc.katapusan.totalExpenses)}`,
          `-${pdfPeso(calc.totalMonthlyExpenses)}`
        ),
      ],
      [
        'Remaining Balance After Bills',
        ...pickCols(
          pdfPeso(calc.quincenas.remainingBalance),
          pdfPeso(calc.katapusan.remainingBalance),
          pdfPeso(calc.totalRemainingBalance)
        ),
      ],
      [
        'Savings Fund + Emergency Fund (Settings)',
        ...pickCols(
          `-${pdfPeso(calc.quincenas.suggestedSavings + calc.quincenas.suggestedEmergencyFund)}`,
          `-${pdfPeso(calc.katapusan.suggestedSavings + calc.katapusan.suggestedEmergencyFund)}`,
          `-${pdfPeso(calc.totalSuggestedSavings + calc.totalSuggestedEmergency)}`
        ),
      ],
      [
        'Final Remaining Balance',
        ...pickCols(
          pdfPeso(calc.quincenas.availableSpendingMoney),
          pdfPeso(calc.katapusan.availableSpendingMoney),
          pdfPeso(calc.totalAvailableSpending)
        ),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [2, 132, 199], textColor: 255, fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    columnStyles:
      payrollScope === 'whole_month'
        ? {
            1: { halign: 'right' },
            2: { halign: 'right' },
            3: { halign: 'right', fontStyle: 'bold' },
          }
        : {
            1: { halign: 'right', fontStyle: 'bold' },
          },
  });

  const afterSummaryY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Quincenas & Katapusan Itemized Expenses filtered by scope
  const expenseRows = [
    ...(payrollScope !== 'katapusan'
      ? calc.quincenas.assignedExpenses.map((e) => [
          'Quincenas (1–15)',
          e.name,
          e.category,
          e.frequency,
          pdfPeso(e.periodAmount),
        ])
      : []),
    ...(payrollScope !== 'quincenas'
      ? calc.katapusan.assignedExpenses.map((e) => [
          `Katapusan (16–${daysInMonth})`,
          e.name,
          e.category,
          e.frequency,
          pdfPeso(e.periodAmount),
        ])
      : []),
  ];

  autoTable(doc, {
    startY: afterSummaryY,
    head: [['Payday Assignment', 'Expense Item', 'Category', 'Frequency', 'Allocated Amount']],
    body: expenseRows.length > 0 ? expenseRows : [['—', 'No expenses assigned', '—', '—', pdfPeso(0)]],
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    columnStyles: { 4: { halign: 'right', fontStyle: 'bold' } },
  });

  const afterExpensesY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Savings Tracker Footer Block
  doc.setFillColor(240, 249, 255);
  doc.setDrawColor(186, 230, 253);
  doc.roundedRect(14, afterExpensesY, 187.9, 22, 2, 2, 'FD');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text('Savings & Reserve Summary', 18, afterExpensesY + 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Accumulated Savings: ${pdfPeso(savings.accumulatedSavings)}   |   Target Goal: ${pdfPeso(savings.savingsTarget)}   |   Emergency Fund: ${pdfPeso(savings.emergencyFund)}`,
    18,
    afterExpensesY + 14
  );

  const dateGenStr = formatGeneratedDateTime(generatedAtIso);
  const sigDisplayName = (employeeName || 'Personal Payroll Account')
    .trim()
    .toUpperCase();

  let sigY = afterExpensesY + 34;
  if (sigY > 252) {
    doc.addPage();
    sigY = 28;
  }

  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'bold');
  doc.text(`Date Generated: ${dateGenStr}`, 14, sigY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('SweldoFlow Verified Payroll & Budget Statement', 14, sigY + 5);

  // Employee Signature Line & Connected Printed Name
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.4);
  doc.line(132, sigY + 2, 201.9, sigY + 2);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(sigDisplayName, 166.95, sigY + 7, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Employee Signature over Printed Name', 166.95, sigY + 11.5, {
    align: 'center',
  });

  const scopeSuffix =
    payrollScope === 'quincenas'
      ? '_Quincenas_1-15'
      : payrollScope === 'katapusan'
      ? `_Katapusan_16-${daysInMonth}`
      : '';

  doc.save(`SweldoFlow_${monthState.monthKey}${scopeSuffix}_Payroll_Report.pdf`);
}
