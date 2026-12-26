import React, { useRef, useState } from 'react';
import {
  Camera,
  Upload,
  FileImage,
  Sparkles,
  Crop,
  FileText,
  SlidersHorizontal,
  AlertCircle,
  ArrowRight,
  Receipt,
  FileSpreadsheet,
} from 'lucide-react';

export default function UploadStep({
  onFileSelected,
  onLoadSample,
  error,
  onClearError,
  pageCount,
  onGoToPages,
  replacingPageName,
  onCancelReplace,
}) {
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList) => {
    const file = fileList?.[0];
    if (!file) return;
    onFileSelected(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFiles(e.dataTransfer?.files);
  };

  return (
    <div className="max-w-3xl mx-auto animate-fadeIn">
      {/* Intro Hero */}
      <div className="text-center mb-6 sm:mb-8">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/80 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70 mb-3">
          <Sparkles className="w-3.5 h-3.5" />
          Pemrosesan Lokal — Privasi Terjaga
        </span>
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Ubah Foto Dokumen Jadi{' '}
          <span className="bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400 bg-clip-text text-transparent">
            Scan &amp; PDF Rapi
          </span>
        </h2>
        <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
          Ambil foto lewat kamera HP atau unggah gambar. Luruskan sudut secara presisi, terapkan
          filter ala scanner, lalu ekspor PDF multi-halaman atau ekstrak teks OCR.
        </p>
      </div>

      {/* Replacing existing page notice OR existing pages quick banner */}
      {replacingPageName ? (
        <div className="mb-4 px-4 py-3 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/70 flex items-center justify-between gap-3">
          <div className="text-sm text-amber-900 dark:text-amber-200">
            Mode Scan Ulang: pilih foto baru untuk mengganti{' '}
            <span className="font-semibold">&ldquo;{replacingPageName}&rdquo;</span>.
          </div>
          <button
            type="button"
            onClick={onCancelReplace}
            className="text-xs sm:text-sm font-semibold text-amber-800 dark:text-amber-300 hover:underline shrink-0"
          >
            Batal
          </button>
        </div>
      ) : (
        pageCount > 0 && (
          <div className="mb-4 px-4 py-3 rounded-2xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/70 flex items-center justify-between gap-3">
            <div className="text-sm text-blue-900 dark:text-blue-200">
              Menambahkan halaman baru ke daftar (<span className="font-semibold">{pageCount}</span>{' '}
              halaman sudah tersimpan).
            </div>
            <button
              type="button"
              onClick={onGoToPages}
              className="text-xs sm:text-sm font-semibold text-blue-700 dark:text-blue-300 hover:underline inline-flex items-center gap-1 shrink-0"
            >
              Susun PDF
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )
      )}

      {/* Error Alert */}
      {error && (
        <div
          className="mb-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/80 flex items-start gap-2.5 text-rose-800 dark:text-rose-200 animate-fadeIn"
          role="alert"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
          <div className="flex-1 text-sm leading-snug">{error}</div>
          <button
            type="button"
            onClick={onClearError}
            className="text-xs font-semibold underline opacity-80 hover:opacity-100 shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Main Dropzone Card */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`card p-6 sm:p-10 text-center border-2 border-dashed transition-all duration-200 ${
          isDragging
            ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 scale-[1.01]'
            : 'border-slate-300 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-600'
        }`}
      >
        <div
          className={`mx-auto w-16 h-16 rounded-2xl flex items-center justify-center mb-4 transition-all ${
            isDragging
              ? 'bg-blue-600 text-white scale-110 shadow-lg shadow-blue-600/30'
              : 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900'
          }`}
        >
          <FileImage className="w-8 h-8" />
        </div>

        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
          {isDragging ? 'Lepaskan gambar di sini...' : 'Tarik & lepas foto dokumen di sini'}
        </h3>
        <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Mendukung <span className="font-medium text-slate-700 dark:text-slate-300">JPG, PNG, WEBP</span>{' '}
          • Maks. 20 MB • Foto tidak pernah diunggah ke server mana pun
        </p>

        {/* Primary Action Buttons */}
        <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="btn-primary py-3 px-5 text-sm sm:text-base"
          >
            <Camera className="w-5 h-5" />
            Ambil Foto Kamera
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-secondary py-3 px-5 text-sm sm:text-base"
          >
            <Upload className="w-5 h-5" />
            Pilih File Gambar
          </button>
        </div>

        {/* Hidden Inputs */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />

        {/* Divider + Demo Samples */}
        <div className="mt-7 pt-6 border-t border-slate-200/80 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
            Ingin langsung mencoba tanpa menyiapkan foto?
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => onLoadSample('receipt')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 dark:text-amber-300 dark:border-amber-800/70 transition-colors"
            >
              <Receipt className="w-4 h-4" />
              Muat Contoh Kertas/Struk
            </button>
            <button
              type="button"
              onClick={() => onLoadSample('invoice')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/80 dark:bg-slate-800/80 dark:hover:bg-slate-700 dark:text-slate-300 dark:border-slate-700 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Coba Contoh Invoice
            </button>
          </div>
        </div>
      </div>

      {/* Feature Highlights */}
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="card p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Crop className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              Crop 4 Titik &amp; Loupe
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              Deteksi tepi otomatis + kaca pembesar presisi saat menarik sudut kertas.
            </p>
          </div>
        </div>

        <div className="card p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              Filter Ala Scanner
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              Magic Scan hapus bayangan, Hitam Putih adaptif, Grayscale &amp; rotasi 90°.
            </p>
          </div>
        </div>

        <div className="card p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              PDF Multi-Halaman &amp; OCR
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              Ekspor A4/Letter/Fit-to-Image, unduh PNG, dan ekstrak teks via Tesseract.js.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
