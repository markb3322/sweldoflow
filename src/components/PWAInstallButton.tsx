import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  variant?: 'default' | 'header' | 'sidebar';
  collapsed?: boolean;
  onAction?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  variant = 'default',
  collapsed = false,
  onAction,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleTrigger = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
    onAction?.();
  };

  const renderButton = () => {
    if (variant === 'sidebar') {
      return (
        <button
          type="button"
          onClick={handleTrigger}
          title="Install SweldoFlow App"
          aria-label="Install SweldoFlow App"
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap border ${
            collapsed ? 'lg:justify-center lg:px-2' : ''
          } ${
            isInstallable
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
              : 'bg-sky-50/80 text-sky-800 border-sky-200 hover:bg-sky-100'
          }`}
        >
          {isInstallable ? (
            <Download className="w-4 h-4 shrink-0" />
          ) : (
            <Smartphone className="w-4 h-4 shrink-0" />
          )}
          <span className={collapsed ? 'lg:hidden' : 'truncate'}>
            Install App
          </span>
        </button>
      );
    }

    if (variant === 'header') {
      return (
        <button
          type="button"
          onClick={handleTrigger}
          title="Install SweldoFlow Offline App"
          aria-label="Install SweldoFlow Offline App"
          className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 border ${
            isInstallable
              ? 'bg-emerald-500 hover:bg-emerald-600 text-white border-emerald-400 shadow-xs'
              : 'text-white bg-white/15 hover:bg-white/25 border-white/25'
          }`}
        >
          {isInstallable ? (
            <Download className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="sm:hidden">Install</span>
          <span className="hidden sm:inline">Install App</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={handleTrigger}
        className={`inline-flex items-center gap-1.5 font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 border ${
          isInstallable
            ? 'text-white bg-sky-600 hover:bg-sky-700 border-sky-600'
            : compact
            ? 'text-sky-700 bg-sky-50 hover:bg-sky-100 border-sky-200'
            : 'text-slate-800 bg-white hover:bg-sky-50 border-sky-200'
        } ${compact ? 'px-3 py-2 text-xs' : 'px-4 py-2.5 text-xs'}`}
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5" />
        ) : (
          <Smartphone className="w-3.5 h-3.5" />
        )}
        Install App
      </button>
    );
  };

  const guideModal =
    showGuide && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="no-print fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-white border border-sky-200 p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 text-sky-700">
                  <Download className="w-4 h-4 shrink-0" />
                  <h3 className="text-base font-bold text-slate-900">
                    Install SweldoFlow Offline App
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install instructions"
                  className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {isIOS ? (
                <p className="text-xs text-slate-600 leading-relaxed">
                  1. Tap the <strong>Share</strong> icon in Safari.<br />
                  2. Scroll down and tap <strong>Add to Home Screen</strong>.<br />
                  3. Open SweldoFlow anytime — even offline across Government, Private, and Personal Money modules!
                </p>
              ) : (
                <p className="text-xs text-slate-600 leading-relaxed">
                  1. Open your browser menu (<strong>⋮</strong> or the address bar install icon).<br />
                  2. Tap <strong>Install app</strong> or <strong>Add to Home Screen</strong>.<br />
                  3. Works offline across Government, Private, and Personal Money modules and auto-syncs when online.
                </p>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full rounded-xl bg-slate-900 text-white py-2.5 text-xs font-semibold hover:bg-slate-800"
              >
                Got it
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {renderButton()}
      {guideModal}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="no-print fixed bottom-4 left-4 right-4 sm:right-auto max-w-[calc(100vw-2rem)] z-40 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span className="leading-snug">Offline Mode — Saved locally · Auto-syncs when online</span>
    </div>
  );
};
