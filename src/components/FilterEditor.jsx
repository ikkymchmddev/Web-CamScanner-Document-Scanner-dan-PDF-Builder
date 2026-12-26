import React, { useEffect, useRef, useState } from 'react';
import {
  RotateCcw,
  RotateCw,
  ArrowLeft,
  Save,
  Sun,
  Contrast,
  Sparkles,
  FileText,
  Eye,
  RefreshCw,
} from 'lucide-react';
import {
  FILTER_MODES,
  DEFAULT_FILTER_SETTINGS,
  applyFiltersToCanvas,
} from '../utils/filters';

export default function FilterEditor({
  warpedCanvas,
  filterSettings,
  onChangeSettings,
  onBackToCrop,
  onSavePage,
  onRunOcr,
  isEditingExisting,
  fileName,
}) {
  const previewCanvasRef = useRef(null);
  const [thumbnails, setThumbnails] = useState({});
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [isRendering, setIsRendering] = useState(false);

  const effectiveSettings = compareOriginal
    ? { ...filterSettings, mode: 'original', brightness: 0, contrast: 0 }
    : filterSettings;

  // Generate compact preview thumbnails for each of the 4 filter modes once per warped canvas / rotation
  useEffect(() => {
    if (!warpedCanvas) return;
    let cancelled = false;

    const timer = setTimeout(() => {
      const nextThumbs = {};
      for (const mode of FILTER_MODES) {
        if (cancelled) return;
        const thumbCanvas = applyFiltersToCanvas(
          warpedCanvas,
          {
            mode: mode.id,
            brightness: 0,
            contrast: 0,
            rotation: filterSettings.rotation,
          },
          { maxDim: 160 }
        );
        nextThumbs[mode.id] = thumbCanvas.toDataURL('image/jpeg', 0.8);
      }
      if (!cancelled) setThumbnails(nextThumbs);
    }, 20);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [warpedCanvas, filterSettings.rotation]);

  // Render live main preview canvas throttled via requestAnimationFrame
  useEffect(() => {
    if (!warpedCanvas || !previewCanvasRef.current) return;
    let rafId = null;
    setIsRendering(true);

    rafId = requestAnimationFrame(() => {
      try {
        applyFiltersToCanvas(warpedCanvas, effectiveSettings, {
          targetCanvas: previewCanvasRef.current,
          maxDim: 980,
        });
      } finally {
        setIsRendering(false);
      }
    });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    warpedCanvas,
    effectiveSettings.mode,
    effectiveSettings.brightness,
    effectiveSettings.contrast,
    effectiveSettings.rotation,
  ]);

  const rotateBy = (delta) => {
    const nextRot = ((filterSettings.rotation + delta) % 360 + 360) % 360;
    onChangeSettings({ ...filterSettings, rotation: nextRot });
  };

  const resetSliders = () => {
    onChangeSettings({
      ...filterSettings,
      brightness: DEFAULT_FILTER_SETTINGS.brightness,
      contrast: DEFAULT_FILTER_SETTINGS.contrast,
    });
  };

  const isRotated = filterSettings.rotation === 90 || filterSettings.rotation === 270;
  const outputW = warpedCanvas ? (isRotated ? warpedCanvas.height : warpedCanvas.width) : 0;
  const outputH = warpedCanvas ? (isRotated ? warpedCanvas.width : warpedCanvas.height) : 0;

  return (
    <div className="max-w-6xl mx-auto animate-fadeIn">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Live Preview Canvas */}
        <div className="lg:col-span-7 xl:col-span-8">
          <div className="card p-3 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                  Pratinjau Hasil Scan
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {fileName} • {outputW} × {outputH} px • Rotasi {filterSettings.rotation}°
                </p>
              </div>

              <button
                type="button"
                onMouseDown={() => setCompareOriginal(true)}
                onMouseUp={() => setCompareOriginal(false)}
                onMouseLeave={() => setCompareOriginal(false)}
                onTouchStart={() => setCompareOriginal(true)}
                onTouchEnd={() => setCompareOriginal(false)}
                onClick={() => {}}
                className={`btn-secondary py-1.5 px-3 text-xs shrink-0 select-none ${
                  compareOriginal
                    ? 'bg-blue-50 text-blue-700 border-blue-300 dark:bg-blue-950/70 dark:text-blue-300'
                    : ''
                }`}
                title="Tahan untuk membandingkan dengan gambar asli"
              >
                <Eye className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {compareOriginal ? 'Menampilkan Asli' : 'Tahan: Bandingkan'}
                </span>
                <span className="sm:hidden">{compareOriginal ? 'Asli' : 'Asli?'}</span>
              </button>
            </div>

            <div className="relative rounded-xl checker-bg border border-slate-200 dark:border-slate-800 p-3 sm:p-4 flex items-center justify-center min-h-[300px] sm:min-h-[440px] max-h-[62vh] overflow-hidden">
              <canvas
                ref={previewCanvasRef}
                className="max-w-full max-h-[56vh] w-auto h-auto object-contain rounded-md shadow-lg ring-1 ring-black/10 dark:ring-white/10 transition-opacity duration-150"
                style={{ opacity: isRendering ? 0.85 : 1 }}
              />
              {compareOriginal && (
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-slate-900/80 text-white text-[11px] font-semibold">
                  Original (Tanpa Filter)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Filter, Sliders, Rotation & Save Controls */}
        <div className="lg:col-span-5 xl:col-span-4 flex flex-col gap-4">
          {/* Filter Modes */}
          <div className="card p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Mode Filter Scanner
              </h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5">
              {FILTER_MODES.map((mode) => {
                const active = filterSettings.mode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onChangeSettings({ ...filterSettings, mode: mode.id })}
                    className={`group text-left rounded-xl p-2 border transition-all duration-150 ${
                      active
                        ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/50 ring-2 ring-blue-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 bg-slate-50/50 dark:bg-slate-950/40'
                    }`}
                  >
                    <div className="w-full aspect-[4/3] rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800 mb-2 flex items-center justify-center">
                      {thumbnails[mode.id] ? (
                        <img
                          src={thumbnails[mode.id]}
                          alt={mode.label}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      ) : (
                        <span className="text-[10px] text-slate-400">Memuat...</span>
                      )}
                    </div>
                    <div
                      className={`text-xs font-semibold truncate ${
                        active
                          ? 'text-blue-700 dark:text-blue-300'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {mode.label}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                      {mode.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sliders & Rotation */}
          <div className="card p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Penyesuaian &amp; Rotasi
              </h3>
              {(filterSettings.brightness !== 0 || filterSettings.contrast !== 0) && (
                <button
                  type="button"
                  onClick={resetSliders}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  Reset Slider
                </button>
              )}
            </div>

            {/* Brightness Slider */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label
                  htmlFor="wcs-brightness"
                  className="font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5"
                >
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  Brightness (Kecerahan)
                </label>
                <span className="font-semibold tabular-nums text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                  {filterSettings.brightness > 0
                    ? `+${filterSettings.brightness}`
                    : filterSettings.brightness}
                </span>
              </div>
              <input
                id="wcs-brightness"
                type="range"
                min={-50}
                max={50}
                step={1}
                value={filterSettings.brightness}
                onChange={(e) =>
                  onChangeSettings({
                    ...filterSettings,
                    brightness: Number(e.target.value),
                  })
                }
                className="slider-input"
              />
            </div>

            {/* Contrast Slider */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label
                  htmlFor="wcs-contrast"
                  className="font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5"
                >
                  <Contrast className="w-3.5 h-3.5 text-indigo-500" />
                  Contrast (Kontras)
                </label>
                <span className="font-semibold tabular-nums text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                  {filterSettings.contrast > 0
                    ? `+${filterSettings.contrast}`
                    : filterSettings.contrast}
                </span>
              </div>
              <input
                id="wcs-contrast"
                type="range"
                min={-50}
                max={50}
                step={1}
                value={filterSettings.contrast}
                onChange={(e) =>
                  onChangeSettings({
                    ...filterSettings,
                    contrast: Number(e.target.value),
                  })
                }
                className="slider-input"
              />
            </div>

            {/* Rotation 90° */}
            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => rotateBy(-90)}
                  className="btn-secondary py-2 text-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Putar 90° Kiri
                </button>
                <button
                  type="button"
                  onClick={() => rotateBy(90)}
                  className="btn-secondary py-2 text-xs"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Putar 90° Kanan
                </button>
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="card p-4 space-y-2.5">
            <button
              type="button"
              onClick={onSavePage}
              className="btn-primary w-full py-3 text-sm sm:text-base"
            >
              <Save className="w-4 h-4" />
              {isEditingExisting ? 'Perbarui Halaman' : 'Simpan ke Daftar Halaman'}
            </button>

            <button
              type="button"
              onClick={onRunOcr}
              className="btn-secondary w-full py-2.5 text-sm"
            >
              <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Ekstrak Teks (OCR)
            </button>

            <button
              type="button"
              onClick={onBackToCrop}
              className="btn-ghost w-full py-2 text-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Crop 4 Titik
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
