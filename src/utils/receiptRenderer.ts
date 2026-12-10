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

export type ReceiptOrientation = 'landscape' | 'portrait';

function peso(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `PHP ${safe.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawDottedLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y: number,
  x2: number,
  color = '#cbd5e1'
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function drawRow(
  ctx: CanvasRenderingContext2D,
  label: string,
  value: string,
  x: number,
  y: number,
  w: number,
  opts?: { bold?: boolean; color?: string; valueColor?: string; fontSize?: number }
) {
  const fs = opts?.fontSize ?? 24;
  ctx.font = `${opts?.bold ? '700' : '500'} ${fs}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillStyle = opts?.color ?? '#334155';
  ctx.textAlign = 'left';
  const maxLabelW = w * 0.58;
  let text = label;
  while (ctx.measureText(text).width > maxLabelW && text.length > 4) {
    text = `${text.slice(0, -2)}…`;
  }
  ctx.fillText(text, x, y);

  ctx.font = `${opts?.bold ? '700' : '600'} ${fs}px "JetBrains Mono", monospace`;
  ctx.fillStyle = opts?.valueColor ?? '#0f172a';
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w, y);
}

export function renderQuarterReceiptCanvas(
  canvas: HTMLCanvasElement,
  monthState: PayrollMonthState,
  calc: MonthlyBudgetCalculation,
  savings: UserSavingsProfile,
  payrollScope: PayrollScope,
  orientation: ReceiptOrientation,
  employeeName: string,
  generatedAtIso?: string
): void {
  const isLandscape = orientation === 'landscape';
  // True 1/4 Letter (5.5" x 4.25" landscape OR 4.25" x 5.5" portrait) @ 300 DPI
  const W = isLandscape ? 1650 : 1275;
  const H = isLandscape ? 1275 : 1650;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const daysInMonth = getDaysInMonth(monthState.year, monthState.month);
  const monthLabel = `${MONTH_NAMES[monthState.month - 1]} ${monthState.year}`;
  const scopeLabel =
    payrollScope === 'quincenas'
      ? 'QUINCENAS (DAYS 1–15)'
      : payrollScope === 'katapusan'
      ? `KATAPUSAN (DAYS 16–${daysInMonth})`
      : `WHOLE MONTH (DAYS 1–${daysInMonth})`;

  const isJobOrder = calc.employmentType === 'job_order';

  const workingDays =
    payrollScope === 'quincenas'
      ? calc.quincenas.workingDays
      : payrollScope === 'katapusan'
      ? calc.katapusan.workingDays
      : calc.totalWorkingDays;

  const regularSalary =
    payrollScope === 'quincenas'
      ? calc.quincenas.regularSalary
      : payrollScope === 'katapusan'
      ? calc.katapusan.regularSalary
      : calc.totalRegularSalary;

  const obPay =
    payrollScope === 'quincenas'
      ? calc.quincenas.obSalary
      : payrollScope === 'katapusan'
      ? calc.katapusan.obSalary
      : calc.totalObEarnings;

  const otOrCto =
    (isJobOrder
      ? payrollScope === 'quincenas'
        ? calc.quincenas.otSalary
        : payrollScope === 'katapusan'
        ? calc.katapusan.otSalary
        : calc.totalOtEarnings
      : payrollScope === 'quincenas'
      ? calc.quincenas.ctoOffsetPay
      : payrollScope === 'katapusan'
      ? calc.katapusan.ctoOffsetPay
      : calc.totalCtoOffsetPay) + obPay;

  const gratuityPay =
    payrollScope === 'quincenas'
      ? calc.quincenas.gratuityPay
      : payrollScope === 'katapusan'
      ? calc.katapusan.gratuityPay
      : calc.totalGratuityPay;

  const deductions =
    payrollScope === 'quincenas'
      ? calc.quincenas.deductionsShare
      : payrollScope === 'katapusan'
      ? calc.katapusan.deductionsShare
      : calc.totalDeductions;

  const netPay =
    payrollScope === 'quincenas'
      ? calc.quincenas.expectedNetSalary
      : payrollScope === 'katapusan'
      ? calc.katapusan.expectedNetSalary
      : calc.totalExpectedTakeHome;

  const totalExpenses =
    payrollScope === 'quincenas'
      ? calc.quincenas.totalExpenses
      : payrollScope === 'katapusan'
      ? calc.katapusan.totalExpenses
      : calc.totalMonthlyExpenses;

  const remainingBalance =
    payrollScope === 'quincenas'
      ? calc.quincenas.remainingBalance
      : payrollScope === 'katapusan'
      ? calc.katapusan.remainingBalance
      : calc.totalRemainingBalance;

  const suggestedSavings =
    payrollScope === 'quincenas'
      ? calc.quincenas.suggestedSavings + calc.quincenas.suggestedEmergencyFund
      : payrollScope === 'katapusan'
      ? calc.katapusan.suggestedSavings + calc.katapusan.suggestedEmergencyFund
      : calc.totalSuggestedSavings + calc.totalSuggestedEmergency;

  const availableSpending =
    payrollScope === 'quincenas'
      ? calc.quincenas.availableSpendingMoney
      : payrollScope === 'katapusan'
      ? calc.katapusan.availableSpendingMoney
      : calc.totalAvailableSpending;

  // Combine itemized expenses for the active scope
  const combinedMap = new Map<string, { name: string; amount: number }>();
  const sourcePeriods =
    payrollScope === 'quincenas'
      ? [calc.quincenas]
      : payrollScope === 'katapusan'
      ? [calc.katapusan]
      : [calc.quincenas, calc.katapusan];

  sourcePeriods.forEach((p) => {
    p.assignedExpenses.forEach((e) => {
      const existing = combinedMap.get(e.id);
      combinedMap.set(e.id, {
        name: e.name,
        amount: (existing?.amount ?? 0) + e.periodAmount,
      });
    });
  });
  const itemized = Array.from(combinedMap.values()).sort(
    (a, b) => b.amount - a.amount
  );

  // Outer crisp white receipt paper background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Outer receipt border
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  // Header band
  const headerH = isLandscape ? 168 : 196;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(24, 24, W - 48, headerH);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(24, 24 + headerH - 8, W - 48, 8);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    `SWELDOFLOW PAYROLL RECEIPT • 1/4 ${orientation.toUpperCase()}`,
    60,
    72
  );

  const maxHeaderW = W - 120;

  ctx.fillStyle = '#ffffff';
  let titleFs = 38;
  const headerTitle = `${monthLabel} — ${scopeLabel}`;
  ctx.font = `800 ${titleFs}px "Plus Jakarta Sans", system-ui, sans-serif`;
  while (ctx.measureText(headerTitle).width > maxHeaderW && titleFs > 26) {
    titleFs -= 2;
    ctx.font = `800 ${titleFs}px "Plus Jakarta Sans", system-ui, sans-serif`;
  }
  ctx.fillText(headerTitle, 60, 124);

  ctx.fillStyle = '#cbd5e1';
  let subFs = 22;
  const headerSub = `${employeeName || 'Personal Ledger'}  |  ${EMPLOYMENT_TYPE_LABELS[calc.employmentType]}  |  Rate: ${peso(monthState.dailyRate)}`;
  ctx.font = `500 ${subFs}px "Plus Jakarta Sans", system-ui, sans-serif`;
  while (ctx.measureText(headerSub).width > maxHeaderW && subFs > 16) {
    subFs -= 1;
    ctx.font = `500 ${subFs}px "Plus Jakarta Sans", system-ui, sans-serif`;
  }
  ctx.fillText(headerSub, 60, 162);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#bae6fd';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(
    isLandscape ? '5.5" × 4.25"' : '4.25" × 5.5"',
    W - 60,
    72
  );

  const bodyTop = 24 + headerH + 34;
  const footerH = 148;
  const bodyBottom = H - 24 - footerH;

  if (isLandscape) {
    // 2-column 1/4 Landscape Layout
    const colGap = 44;
    const colW = (W - 120 - colGap) / 2;
    const leftX = 60;
    const rightX = leftX + colW + colGap;

    // Left Card: Payroll & Net Summary
    ctx.fillStyle = '#f8fafc';
    drawRoundedRect(ctx, leftX, bodyTop, colW, bodyBottom - bodyTop, 16);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();

    let ly = bodyTop + 48;
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 26px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('EARNINGS & TAKE-HOME', leftX + 28, ly);
    ly += 24;
    drawDottedLine(ctx, leftX + 28, ly, leftX + colW - 28);
    ly += 44;

    drawRow(
      ctx,
      'Regular Workdays',
      `${workingDays} days`,
      leftX + 28,
      ly,
      colW - 56
    );
    ly += 42;
    drawRow(
      ctx,
      'Regular Salary',
      peso(regularSalary),
      leftX + 28,
      ly,
      colW - 56
    );
    ly += 42;
    drawRow(
      ctx,
      isJobOrder ? 'OT + OB Pay' : 'CTO + OB Pay',
      peso(otOrCto),
      leftX + 28,
      ly,
      colW - 56
    );
    ly += 42;
    if (gratuityPay > 0) {
      drawRow(
        ctx,
        'Gratuity Pay (JO/COS)',
        `+${peso(gratuityPay)}`,
        leftX + 28,
        ly,
        colW - 56,
        { valueColor: '#b45309' }
      );
      ly += 42;
    }
    drawRow(
      ctx,
      'Deductions',
      `-${peso(deductions)}`,
      leftX + 28,
      ly,
      colW - 56,
      { valueColor: '#be123c' }
    );
    ly += 30;

    // Net Take-Home Box
    ctx.fillStyle = '#e0f2fe';
    drawRoundedRect(ctx, leftX + 22, ly, colW - 44, 78, 12);
    ctx.fill();
    drawRow(
      ctx,
      'NET TAKE-HOME PAY',
      peso(netPay),
      leftX + 38,
      ly + 49,
      colW - 76,
      { bold: true, color: '#0369a1', valueColor: '#0369a1', fontSize: 26 }
    );
    ly += 116;

    drawRow(
      ctx,
      'Total Bills & Transport',
      `-${peso(totalExpenses)}`,
      leftX + 28,
      ly,
      colW - 56,
      { valueColor: '#c2410c' }
    );
    ly += 42;
    drawRow(
      ctx,
      'After Bills & Transport',
      peso(remainingBalance),
      leftX + 28,
      ly,
      colW - 56,
      { valueColor: remainingBalance >= 0 ? '#047857' : '#be123c' }
    );
    ly += 42;
    drawRow(
      ctx,
      'Savings + Emergency (Set)',
      `-${peso(suggestedSavings)}`,
      leftX + 28,
      ly,
      colW - 56,
      { valueColor: '#047857' }
    );
    ly += 42;
    drawRow(
      ctx,
      'Final Remaining Balance',
      peso(availableSpending),
      leftX + 28,
      ly,
      colW - 56,
      { bold: true, valueColor: availableSpending >= 0 ? '#0369a1' : '#be123c' }
    );

    // Right Card: Itemized Expenses & Transportation
    ctx.fillStyle = '#ffffff';
    drawRoundedRect(ctx, rightX, bodyTop, colW, bodyBottom - bodyTop, 16);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();

    let ry = bodyTop + 48;
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 26px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('ITEMIZED EXPENSES', rightX + 28, ry);
    ry += 24;
    drawDottedLine(ctx, rightX + 28, ry, rightX + colW - 28);
    ry += 42;

    const maxItems = 11;
    const shown = itemized.slice(0, maxItems);
    const hidden = itemized.slice(maxItems);

    if (shown.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('No itemized expenses assigned.', rightX + 28, ry);
    } else {
      shown.forEach((item) => {
        drawRow(
          ctx,
          item.name,
          peso(item.amount),
          rightX + 28,
          ry,
          colW - 56,
          { fontSize: 22 }
        );
        ry += 42;
      });
      if (hidden.length > 0) {
        const extraSum = hidden.reduce((s, i) => s + i.amount, 0);
        drawRow(
          ctx,
          `+ ${hidden.length} other expense(s)`,
          peso(extraSum),
          rightX + 28,
          ry,
          colW - 56,
          { fontSize: 22, color: '#64748b' }
        );
      }
    }

    // Subtotal bar at bottom of right card
    const subY = bodyBottom - 76;
    drawDottedLine(ctx, rightX + 28, subY - 12, rightX + colW - 28);
    drawRow(
      ctx,
      'TOTAL EXPENSES',
      peso(totalExpenses),
      rightX + 28,
      subY + 34,
      colW - 56,
      { bold: true, valueColor: '#be123c', fontSize: 25 }
    );
  } else {
    // Portrait 1/4 Receipt Layout (4.25" x 5.5")
    const px = 60;
    const pw = W - 120;
    let py = bodyTop + 14;

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 26px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PAYROLL EARNINGS SUMMARY', px, py);
    py += 20;
    drawDottedLine(ctx, px, py, px + pw);
    py += 40;

    drawRow(ctx, 'Regular Workdays', `${workingDays} days`, px, py, pw);
    py += 40;
    drawRow(ctx, 'Regular Salary', peso(regularSalary), px, py, pw);
    py += 40;
    drawRow(
      ctx,
      isJobOrder ? 'OT + OB Pay' : 'CTO + OB Pay',
      peso(otOrCto),
      px,
      py,
      pw
    );
    py += 40;
    if (gratuityPay > 0) {
      drawRow(ctx, 'Gratuity Pay (JO/COS)', `+${peso(gratuityPay)}`, px, py, pw, {
        valueColor: '#b45309',
      });
      py += 40;
    }
    drawRow(ctx, 'Deductions', `-${peso(deductions)}`, px, py, pw, {
      valueColor: '#be123c',
    });
    py += 24;

    ctx.fillStyle = '#e0f2fe';
    drawRoundedRect(ctx, px, py, pw, 72, 12);
    ctx.fill();
    drawRow(ctx, 'NET TAKE-HOME PAY', peso(netPay), px + 20, py + 45, pw - 40, {
      bold: true,
      color: '#0369a1',
      valueColor: '#0369a1',
      fontSize: 26,
    });
    py += 116;

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 26px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('ITEMIZED EXPENSES & BILLS', px, py);
    py += 20;
    drawDottedLine(ctx, px, py, px + pw);
    py += 38;

    const maxItems = gratuityPay > 0 ? 9 : 10;
    const shown = itemized.slice(0, maxItems);
    const hidden = itemized.slice(maxItems);

    shown.forEach((item) => {
      drawRow(ctx, item.name, peso(item.amount), px, py, pw, { fontSize: 22 });
      py += 38;
    });
    if (hidden.length > 0) {
      const extraSum = hidden.reduce((s, i) => s + i.amount, 0);
      drawRow(
        ctx,
        `+ ${hidden.length} other expense(s)`,
        peso(extraSum),
        px,
        py,
        pw,
        { fontSize: 22, color: '#64748b' }
      );
      py += 38;
    }

    py += 10;
    drawDottedLine(ctx, px, py, px + pw);
    py += 42;
    drawRow(ctx, 'TOTAL EXPENSES', `-${peso(totalExpenses)}`, px, py, pw, {
      bold: true,
      valueColor: '#be123c',
    });
    py += 44;

    ctx.fillStyle = '#ecfdf5';
    drawRoundedRect(ctx, px, py, pw, 162, 12);
    ctx.fill();
    drawRow(
      ctx,
      'After Bills & Transport',
      peso(remainingBalance),
      px + 20,
      py + 44,
      pw - 40,
      { valueColor: remainingBalance >= 0 ? '#047857' : '#be123c' }
    );
    drawRow(
      ctx,
      'Savings + Emergency (Set)',
      `-${peso(suggestedSavings)}`,
      px + 20,
      py + 92,
      pw - 40,
      { valueColor: '#047857' }
    );
    drawRow(
      ctx,
      'Final Remaining Balance',
      peso(availableSpending),
      px + 20,
      py + 140,
      pw - 40,
      { bold: true, color: '#0f172a', valueColor: availableSpending >= 0 ? '#0369a1' : '#be123c' }
    );
  }

  // Footer Bar with Vault Summary, Date Generated, and Employee Signature
  const footY = H - 24 - footerH + 16;
  drawDottedLine(ctx, 60, footY, W - 60);

  const dateGenLabel = formatGeneratedDateTime(generatedAtIso);
  const sigDisplayName = (employeeName || 'Personal Payroll Account')
    .trim()
    .toUpperCase();

  // Left: Vault + Date Generated
  ctx.fillStyle = '#475569';
  ctx.font = '600 19px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    `Vault Savings: ${peso(savings.accumulatedSavings)}  |  Emergency Fund: ${peso(savings.emergencyFund)}`,
    60,
    footY + 42
  );
  ctx.fillStyle = '#0369a1';
  ctx.font = '700 19px "JetBrains Mono", monospace';
  ctx.fillText(`Date Generated: ${dateGenLabel}`, 60, footY + 78);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 17px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('SweldoFlow Verified Ledger Receipt', 60, footY + 108);

  // Right: Employee Signature over Connected Printed Name
  const sigLineW = isLandscape ? 460 : 410;
  const sigRightX = W - 60;
  const sigLeftX = sigRightX - sigLineW;
  const sigCenterX = sigLeftX + sigLineW / 2;
  const sigLineY = footY + 58;

  // Subtle signed flourish on the signature line
  ctx.save();
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sigCenterX - 95, sigLineY - 12);
  ctx.bezierCurveTo(
    sigCenterX - 55,
    sigLineY - 38,
    sigCenterX - 20,
    sigLineY - 4,
    sigCenterX + 12,
    sigLineY - 22
  );
  ctx.bezierCurveTo(
    sigCenterX + 35,
    sigLineY - 34,
    sigCenterX + 62,
    sigLineY - 8,
    sigCenterX + 95,
    sigLineY - 18
  );
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(sigLeftX, sigLineY);
  ctx.lineTo(sigRightX, sigLineY);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  let nameFs = 21;
  ctx.font = `800 ${nameFs}px "Plus Jakarta Sans", system-ui, sans-serif`;
  while (ctx.measureText(sigDisplayName).width > sigLineW - 12 && nameFs > 14) {
    nameFs -= 1;
    ctx.font = `800 ${nameFs}px "Plus Jakarta Sans", system-ui, sans-serif`;
  }
  ctx.fillText(sigDisplayName, sigCenterX, sigLineY + 28);

  ctx.fillStyle = '#64748b';
  ctx.font = '600 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Employee Signature over Printed Name', sigCenterX, sigLineY + 54);
}

export function downloadQuarterReceiptPng(
  monthState: PayrollMonthState,
  calc: MonthlyBudgetCalculation,
  savings: UserSavingsProfile,
  payrollScope: PayrollScope,
  orientation: ReceiptOrientation,
  employeeName: string,
  generatedAtIso?: string
): void {
  const canvas = document.createElement('canvas');
  renderQuarterReceiptCanvas(
    canvas,
    monthState,
    calc,
    savings,
    payrollScope,
    orientation,
    employeeName,
    generatedAtIso
  );

  const fileName = `SweldoFlow_Receipt_${monthState.monthKey}_${payrollScope}_${orientation}_quarter.png`;

  if (canvas.toBlob) {
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 'image/png');
  } else {
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}
