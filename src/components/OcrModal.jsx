import React, { useEffect, useState } from 'react';
import {
  X,
  Copy,
  Check,
  Download,
  FileText,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { OCR_LANGUAGES, downloadTextFile } from '../utils/ocrService';

export default function OcrModal({
  isOpen,
  onClose,
  title,
  text,
  onChangeText,
  confidence,
  wordCount,
  language,
  onRerunOcr,
  error,
}) {
  const [copied, setCopied] = useState(false);
  const [selectedLang, setSelectedLang] = useState(language || 'ind+eng');

  useEffect(() => {
    setSelectedLang(language || 'ind+eng');
  }, [language, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxt = () => {
    if (!text) return;
    const slug = (title || 'hasil-ocr')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '');
    downloadTextFile(text, `${slug || 'hasil-ocr'}.txt`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wcs-ocr-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3
              id="wcs-ocr-title"
              className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"
            >
              <FileText className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              Hasil Ekstraksi Teks (OCR)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {title || 'Dokumen Scan'} • Powered by Tesseract.js (client-side)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:text-white dark:hover:bg-slate-800 transition-colors"
            aria-label="Tutup jendela OCR"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Language & Stats Bar */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <select
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              aria-label="Pilih bahasa OCR"
            >
              {OCR_LANGUAGES.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onRerunOcr(selectedLang)}
              className="btn-secondary py-1.5 px-3 text-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Scan Ulang OCR
            </button>
          </div>

          {!error && (
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium tabular-nums">
                {wordCount} kata
              </span>
              {confidence > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full font-semibold tabular-nums ${
                    confidence >= 75
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : confidence >= 50
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                      : 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                  }`}
                >
                  Akurasi ~{confidence}%
                </span>
              )}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-5 flex-1 overflow-y-auto">
          {error ? (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="text-sm leading-relaxed">{error}</div>
            </div>
          ) : (
            <>
              <textarea
                value={text}
                onChange={(e) => onChangeText(e.target.value)}
                rows={12}
                placeholder="Tidak ada teks yang terdeteksi. Coba gunakan filter Magic Scan atau Black & White dengan kontras yang lebih tinggi lalu jalankan ulang OCR."
                className="w-full p-4 rounded-xl text-sm font-mono leading-relaxed bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
              />
              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                Anda dapat menyunting teks di atas sebelum menyalin atau mengunduhnya sebagai file `.txt`.
              </p>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5">
          <button type="button" onClick={onClose} className="btn-ghost text-xs sm:text-sm">
            Tutup
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!text}
              onClick={handleDownloadTxt}
              className="btn-secondary flex-1 sm:flex-none text-xs sm:text-sm"
            >
              <Download className="w-4 h-4" />
              Unduh .txt
            </button>
            <button
              type="button"
              disabled={!text}
              onClick={handleCopy}
              className={`btn-primary flex-1 sm:flex-none text-xs sm:text-sm ${
                copied ? 'bg-emerald-600 hover:bg-emerald-700' : ''
              }`}
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Tersalin!' : 'Salin Teks'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
