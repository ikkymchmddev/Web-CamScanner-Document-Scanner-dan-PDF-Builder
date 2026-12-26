import React, { useState } from 'react';
import {
  Plus,
  FileDown,
  ArrowUp,
  ArrowDown,
  Trash2,
  Download,
  FileText,
  SlidersHorizontal,
  RefreshCw,
  ZoomIn,
  Files,
  Check,
} from 'lucide-react';
import { FILTER_MODES } from '../utils/filters';
import { PDF_PAGE_SIZES } from '../utils/pdfExporter';

const FILTER_LABEL_MAP = Object.fromEntries(FILTER_MODES.map((m) => [m.id, m.shortLabel]));

export default function PageSorter({
  pages,
  pdfOptions,
  onChangePdfOptions,
  onMovePage,
  onDeletePage,
  onClearAll,
  onEditPage,
  onRescanPage,
  onDownloadPng,
  onOcrPage,
  onPreviewPage,
  onAddNewPage,
  onExportPdf,
}) {
  const [confirmClear, setConfirmClear] = useState(false);

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3500);
      return;
    }
    setConfirmClear(false);
    onClearAll();
  };

  if (pages.length === 0) {
    return (
      <div className="max-w-xl mx-auto text-center card p-10 animate-fadeIn">
        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
          <Files className="w-8 h-8" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Belum Ada Halaman Tersimpan
        </h2>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Pindai atau unggah foto dokumen terlebih dahulu untuk menyusun dan mengekspor PDF.
        </p>
        <button type="button" onClick={onAddNewPage} className="btn-primary mt-6 px-6 py-3">
          <Plus className="w-4 h-4" />
          Mulai Scan Dokumen
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto animate-fadeIn space-y-5">
      {/* Top Bar */}
      <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            Susun Halaman &amp; Export PDF
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/70">
              {pages.length} Halaman
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Atur urutan halaman, edit crop/filter, unduh PNG per halaman, atau gabungkan ke satu file PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onAddNewPage} className="btn-primary py-2 px-3.5 text-xs sm:text-sm">
            <Plus className="w-4 h-4" />
            Tambah Halaman
          </button>
          <button
            type="button"
            onClick={handleClearClick}
            className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 ${
              confirmClear
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 border-slate-200 hover:border-rose-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-300'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            {confirmClear ? 'Klik Lagi untuk Hapus Semua' : 'Hapus Semua'}
          </button>
        </div>
      </div>

      {/* Main Split: Pages List + Sticky PDF Export Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Multi-page Cards */}
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {pages.map((page, index) => {
            const isFirst = index === 0;
            const isLast = index === pages.length - 1;
            const filterLabel = FILTER_LABEL_MAP[page.filterSettings?.mode] || 'Magic';

            return (
              <div
                key={page.id}
                className="card overflow-hidden flex flex-col group transition-shadow hover:shadow-md"
              >
                {/* Thumbnail Header */}
                <div className="relative bg-slate-100 dark:bg-slate-950/80 checker-bg aspect-[4/3] flex items-center justify-center overflow-hidden p-3">
                  <img
                    src={page.thumbnailUrl || page.processedUrl}
                    alt={`Halaman ${index + 1}: ${page.name}`}
                    className="max-w-full max-h-full object-contain rounded shadow-sm ring-1 ring-black/10 cursor-pointer group-hover:scale-[1.02] transition-transform"
                    onClick={() => onPreviewPage(page, index)}
                  />

                  {/* Page number pill */}
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-slate-900/85 text-white text-xs font-bold shadow">
                    Hal {index + 1}
                  </span>

                  {/* Filter pill */}
                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 text-[10px] font-semibold border border-slate-200/80 dark:border-slate-700">
                    {filterLabel}
                  </span>

                  {/* Hover Zoom Icon */}
                  <button
                    type="button"
                    onClick={() => onPreviewPage(page, index)}
                    className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-lg bg-slate-900/70 hover:bg-slate-900 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                    title="Lihat ukuran penuh"
                    aria-label="Lihat ukuran penuh"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                </div>

                {/* Page Meta & Controls */}
                <div className="p-3.5 flex flex-col gap-3 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {page.name || `Dokumen ${index + 1}`}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {page.width} × {page.height} px • Rotasi {page.filterSettings?.rotation || 0}°
                      </p>
                    </div>

                    {/* Reorder Up/Down Buttons */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={isFirst}
                        onClick={() => onMovePage(index, -1)}
                        className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                        title="Pindahkan ke atas / lebih awal"
                        aria-label={`Pindahkan halaman ${index + 1} naik`}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isLast}
                        onClick={() => onMovePage(index, 1)}
                        className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                        title="Pindahkan ke bawah / lebih akhir"
                        aria-label={`Pindahkan halaman ${index + 1} turun`}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Action Buttons Grid */}
                  <div className="grid grid-cols-2 gap-1.5 mt-auto pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => onEditPage(page)}
                      className="btn-secondary py-1.5 px-2.5 text-xs"
                      title="Edit crop & filter halaman ini"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onRescanPage(page)}
                      className="btn-secondary py-1.5 px-2.5 text-xs"
                      title="Ganti foto halaman ini dengan scan baru"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Scan Ulang
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadPng(page, index)}
                      className="btn-secondary py-1.5 px-2.5 text-xs"
                      title="Unduh halaman sebagai PNG"
                    >
                      <Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      PNG
                    </button>
                    <button
                      type="button"
                      onClick={() => onOcrPage(page, index)}
                      className="btn-secondary py-1.5 px-2.5 text-xs"
                      title="Ekstrak teks dengan Tesseract OCR"
                    >
                      <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      OCR Teks
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeletePage(page.id)}
                    className="w-full py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Halaman
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Sticky PDF Builder Panel */}
        <div className="lg:col-span-4 lg:sticky lg:top-[132px]">
          <div className="card p-5 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileDown className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                Pengaturan Export PDF
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                1 halaman PDF per dokumen scan, orientasi otomatis mengikuti rasio gambar.
              </p>
            </div>

            {/* Filename Input */}
            <div>
              <label
                htmlFor="wcs-pdf-filename"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Nama File PDF
              </label>
              <div className="relative">
                <input
                  id="wcs-pdf-filename"
                  type="text"
                  value={pdfOptions.fileName}
                  onChange={(e) =>
                    onChangePdfOptions({ ...pdfOptions, fileName: e.target.value })
                  }
                  placeholder="WebCamScanner-2026.pdf"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Page Size Selection */}
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Ukuran Kertas
              </span>
              <div className="space-y-2">
                {PDF_PAGE_SIZES.map((sz) => {
                  const selected = pdfOptions.pageSize === sz.id;
                  return (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => onChangePdfOptions({ ...pdfOptions, pageSize: sz.id })}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-all ${
                        selected
                          ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200 ring-2 ring-blue-500/20'
                          : 'border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold">{sz.label}</div>
                        <div className="text-[11px] opacity-75">{sz.subtitle}</div>
                      </div>
                      {selected && (
                        <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Margin Toggle (applicable for A4 & Letter) */}
            {pdfOptions.pageSize !== 'fit' && (
              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Margin Halaman
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { val: 8, label: 'Rapi (8 mm)' },
                    { val: 0, label: 'Tanpa Margin' },
                  ].map((opt) => {
                    const active = pdfOptions.marginMm === opt.val;
                    return (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => onChangePdfOptions({ ...pdfOptions, marginMm: opt.val })}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Primary Export CTA */}
            <button
              type="button"
              onClick={onExportPdf}
              className="btn-primary w-full py-3.5 text-sm sm:text-base shadow-md shadow-blue-600/25"
            >
              <FileDown className="w-5 h-5" />
              Export PDF ({pages.length} Halaman)
            </button>

            <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
              Dibuat secara lokal menggunakan <code className="font-semibold">jsPDF</code> — tanpa
              watermark dan tanpa batas halaman.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
