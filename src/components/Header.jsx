import React from 'react';
import {
  Scan,
  Sun,
  Moon,
  Upload,
  Crop,
  Files,
  ShieldCheck,
  Check,
} from 'lucide-react';

const STEPS = [
  { id: 1, label: 'Ambil / Upload', shortLabel: 'Upload', icon: Upload },
  { id: 2, label: 'Crop & Filter', shortLabel: 'Crop & Filter', icon: Crop },
  { id: 3, label: 'Susun & Export PDF', shortLabel: 'Export PDF', icon: Files },
];

export default function Header({
  currentStep,
  onStepChange,
  hasSourceImage,
  pageCount,
  isDark,
  onToggleTheme,
}) {
  const canVisit = (stepId) => {
    if (stepId === 1) return true;
    if (stepId === 2) return hasSourceImage;
    if (stepId === 3) return pageCount > 0;
    return false;
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/90 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Top Row: Brand & Theme Toggle */}
        <div className="h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onStepChange(1)}
            className="flex items-center gap-2.5 text-left group focus:outline-none"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-sm shadow-blue-600/25 group-hover:scale-105 transition-transform">
              <Scan className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                  Web CamScanner
                </h1>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                Document Scanner &amp; PDF Builder
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/70 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70">
              <ShieldCheck className="w-3.5 h-3.5" />
              100% Client-Side
            </div>

            {pageCount > 0 && currentStep !== 3 && (
              <button
                type="button"
                onClick={() => onStepChange(3)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200/80 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70 dark:hover:bg-blue-900/60 transition-colors"
              >
                <Files className="w-3.5 h-3.5" />
                <span>{pageCount} Hal</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              className="w-9 h-9 rounded-xl inline-flex items-center justify-center border border-slate-200 dark:border-slate-800 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
              title={isDark ? 'Beralih ke Light Mode' : 'Beralih ke Dark Mode'}
              aria-label={isDark ? 'Beralih ke Light Mode' : 'Beralih ke Dark Mode'}
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Bottom Row: 3-Step Workflow Stepper */}
        <nav aria-label="Alur pemindaian dokumen" className="pb-3 pt-1">
          <ol className="grid grid-cols-3 gap-2 sm:gap-3">
            {STEPS.map((step) => {
              const Icon = step.icon;
              const active = currentStep === step.id;
              const completed =
                (step.id === 1 && hasSourceImage) ||
                (step.id === 2 && currentStep === 3 && pageCount > 0);
              const enabled = canVisit(step.id);

              return (
                <li key={step.id}>
                  <button
                    type="button"
                    disabled={!enabled}
                    onClick={() => enabled && onStepChange(step.id)}
                    aria-current={active ? 'step' : undefined}
                    className={`w-full flex items-center justify-center sm:justify-start gap-2 px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium border transition-all duration-150 ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-600/20'
                        : enabled
                        ? 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-blue-50/50 dark:hover:bg-blue-950/30'
                        : 'bg-slate-50/60 dark:bg-slate-900/40 text-slate-400 dark:text-slate-600 border-slate-200/60 dark:border-slate-800/60 cursor-not-allowed'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-bold shrink-0 ${
                        active
                          ? 'bg-white/20 text-white'
                          : completed
                          ? 'bg-emerald-500 text-white'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {completed && !active ? <Check className="w-3 h-3" /> : step.id}
                    </span>
                    <Icon className="w-3.5 h-3.5 hidden sm:block shrink-0 opacity-85" />
                    <span className="truncate sm:hidden">{step.shortLabel}</span>
                    <span className="truncate hidden sm:inline">{step.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </div>
    </header>
  );
}
