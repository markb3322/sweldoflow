import React, { useEffect, useRef, useState } from 'react';
import { Download, Image as ImageIcon, RectangleHorizontal, RectangleVertical } from 'lucide-react';
import {
  MonthlyBudgetCalculation,
  PayrollMonthState,
  PayrollScope,
  UserSavingsProfile,
} from '../types/payroll';
import {
  downloadQuarterReceiptPng,
  ReceiptOrientation,
  renderQuarterReceiptCanvas,
} from '../utils/receiptRenderer';

interface QuarterReceiptCardProps {
  monthState: PayrollMonthState;
  calc: MonthlyBudgetCalculation;
  savings: UserSavingsProfile;
  payrollScope: PayrollScope;
  employeeName: string;
  generatedAtIso?: string;
}

export const QuarterReceiptCard: React.FC<QuarterReceiptCardProps> = ({
  monthState,
  calc,
  savings,
  payrollScope,
  employeeName,
  generatedAtIso,
}) => {
  const [orientation, setOrientation] =
    useState<ReceiptOrientation>('landscape');
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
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
  }, [monthState, calc, savings, payrollScope, orientation, employeeName, generatedAtIso]);

  const handleDownloadPicture = () => {
    downloadQuarterReceiptPng(
      monthState,
      calc,
      savings,
      payrollScope,
      orientation,
      employeeName,
      generatedAtIso
    );
  };

  return (
    <div className="no-print glass-panel rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-sky-100 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sky-700">
            <ImageIcon className="w-4 h-4 shrink-0" />
            <span className="text-xs font-semibold uppercase tracking-wide">
              1/4 Size Payroll Receipt Picture
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
            Downloadable 1/4 Bondpaper Receipt (No Print Needed)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Switch between <strong>Landscape (5.5" × 4.25")</strong> or <strong>Portrait (4.25" × 5.5")</strong> quarter-sheet layout and download directly as a crisp PNG picture.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-sky-100/80 border border-sky-200 rounded-xl w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setOrientation('landscape')}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-w-0 ${
                orientation === 'landscape'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <RectangleHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Landscape (1/4)</span>
            </button>
            <button
              type="button"
              onClick={() => setOrientation('portrait')}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-w-0 ${
                orientation === 'portrait'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <RectangleVertical className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Portrait (1/4)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadPicture}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-xl shadow-sm transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4 shrink-0" />
            Download Receipt Picture (PNG)
          </button>
        </div>
      </div>

      {/* Live 1/4 Size Canvas Preview */}
      <div className="flex justify-center bg-slate-100/80 border border-slate-200 rounded-xl p-2.5 sm:p-6 overflow-hidden">
        <canvas
          ref={previewCanvasRef}
          className={`w-full h-auto shadow-lg rounded-sm bg-white ${
            orientation === 'landscape' ? 'max-w-[660px]' : 'max-w-[460px]'
          }`}
        />
      </div>
    </div>
  );
};
