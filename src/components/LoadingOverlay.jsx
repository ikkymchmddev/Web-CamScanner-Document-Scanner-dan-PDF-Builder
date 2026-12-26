import React from 'react';
import { ScanLine, X } from 'lucide-react';

export default function LoadingOverlay({ state }) {
  if (!state?.visible) return null;

  const pct =
    typeof state.progress === 'number'
      ? Math.max(0, Math.min(100, Math.round(state.progress * 100)))
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-busy="true"
    >
      <div className="w-full max-w-xs sm:max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 text-center">
        <div className="relative mx-auto w-16 h-16 mb-4 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/70 flex items-center justify-center overflow-hidden">
          <ScanLine className="w-8 h-8 text-blue-600 dark:text-blue-400 relative z-10" />
          <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent opacity-80 animate-scanline" />
        </div>

        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {state.title || 'Memproses dokumen...'}
        </h3>
        {state.subtitle && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {state.subtitle}
          </p>
        )}

        {pct !== null ? (
          <div className="mt-4">
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-200 ease-out"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 tabular-nums">
              {pct}%
            </p>
          </div>
        ) : (
          <div className="mt-4 flex justify-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-bounce [animation-delay:-0.25s]" />
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-bounce [animation-delay:-0.12s]" />
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-bounce" />
          </div>
        )}

        {state.onCancel && (
          <button
            type="button"
            onClick={state.onCancel}
            className="mt-5 btn-secondary py-2 px-4 text-xs w-full"
          >
            <X className="w-3.5 h-3.5" />
            Batalkan Proses
          </button>
        )}
      </div>
    </div>
  );
}
