import React, { useCallback, useEffect, useRef, useState } from 'react';
import Header from './components/Header.jsx';
import UploadStep from './components/UploadStep.jsx';
import CropEditor from './components/CropEditor.jsx';
import FilterEditor from './components/FilterEditor.jsx';
import PageSorter from './components/PageSorter.jsx';
import OcrModal from './components/OcrModal.jsx';
import PreviewModal from './components/PreviewModal.jsx';
import LoadingOverlay from './components/LoadingOverlay.jsx';
import Toast from './components/Toast.jsx';

import {
  loadImageElement,
  imageToCanvas,
  detectDocumentBorder,
  warpPerspective,
  getDefaultCorners,
} from './utils/perspectiveWarp.js';
import { DEFAULT_FILTER_SETTINGS, applyFiltersToCanvas } from './utils/filters.js';
import {
  exportPagesToPdf,
  downloadDataUrl,
  getDefaultPdfFilename,
} from './utils/pdfExporter.js';
import { generateSampleDocument } from './utils/sampleDocument.js';
import { extractTextWithOcr } from './utils/ocrService.js';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

function makeId() {
  return `page-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createThumbnailDataUrl(canvas, maxDim = 480) {
  const scale = Math.min(1, maxDim / Math.max(canvas.width, canvas.height));
  const w = Math.max(1, Math.round(canvas.width * scale));
  const h = Math.max(1, Math.round(canvas.height * scale));
  const thumb = document.createElement('canvas');
  thumb.width = w;
  thumb.height = h;
  const ctx = thumb.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, w, h);
  return thumb.toDataURL('image/jpeg', 0.85);
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
}

export default function App() {
  // Theme state (persisted in localStorage)
  const [isDark, setIsDark] = useState(() => {
    try {
      const saved = localStorage.getItem('wcs-theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('wcs-theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage quota / privacy mode issues
    }
  }, [isDark]);

  // Workflow step: 1 = Upload, 2 = Crop & Filter, 3 = Multi-Page & Export PDF
  const [step, setStep] = useState(1);
  const [editSubStep, setEditSubStep] = useState('crop'); // 'crop' | 'filter'

  // Active working document
  const [sourceCanvas, setSourceCanvas] = useState(null);
  const [sourceDataUrl, setSourceDataUrl] = useState('');
  const [activeFileName, setActiveFileName] = useState('');
  const [corners, setCorners] = useState([]);
  const [initialCorners, setInitialCorners] = useState([]);
  const [detectionInfo, setDetectionInfo] = useState(null);
  const [warpedCanvas, setWarpedCanvas] = useState(null);
  const [filterSettings, setFilterSettings] = useState(DEFAULT_FILTER_SETTINGS);
  const [editingPageId, setEditingPageId] = useState(null);
  const [replacingPageId, setReplacingPageId] = useState(null);

  // Saved multi-page list
  const [pages, setPages] = useState([]);

  // PDF options
  const [pdfOptions, setPdfOptions] = useState({
    pageSize: 'a4',
    marginMm: 8,
    fileName: getDefaultPdfFilename(),
  });

  // UI feedback states
  const [uploadError, setUploadError] = useState('');
  const [loading, setLoading] = useState({ visible: false });
  const [toasts, setToasts] = useState([]);
  const [previewTarget, setPreviewTarget] = useState(null);

  // OCR Modal state
  const [ocrState, setOcrState] = useState({
    isOpen: false,
    title: '',
    sourceDataUrl: '',
    text: '',
    confidence: 0,
    wordCount: 0,
    language: 'ind+eng',
    error: '',
  });
  const ocrControllerRef = useRef(null);

  const pushToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Warn before closing tab if user has scanned pages
  useEffect(() => {
    if (pages.length === 0) return;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [pages.length]);

  // Helper: ingest a data URL image into Step 2 Crop Editor and run Auto-Detect Border
  const ingestImageDataUrl = useCallback(
    async (dataUrl, fileName, options = {}) => {
      const {
        presetCorners = null,
        presetFilter = DEFAULT_FILTER_SETTINGS,
        targetEditPageId = null,
        startSubStep = 'crop',
        silentAutoDetect = false,
      } = options;

      setLoading({
        visible: true,
        title: 'Menyiapkan gambar...',
        subtitle: 'Mendeteksi batas dokumen secara otomatis.',
      });

      try {
        await nextFrame();
        const img = await loadImageElement(dataUrl);
        const { canvas } = imageToCanvas(img, 2000);

        let nextCorners;
        let detInfo;

        if (presetCorners && presetCorners.length === 4) {
          nextCorners = presetCorners;
          detInfo = { detected: true, method: 'saved' };
        } else {
          const detected = detectDocumentBorder(canvas);
          nextCorners = detected.corners;
          detInfo = detected;
        }

        // Preserve compact JPEG dataURL for future re-editing of corners
        const savedSourceUrl =
          dataUrl.startsWith('data:image/jpeg') && dataUrl.length < 3_500_000
            ? dataUrl
            : canvas.toDataURL('image/jpeg', 0.9);

        setSourceCanvas(canvas);
        setSourceDataUrl(savedSourceUrl);
        setActiveFileName(fileName);
        setCorners(nextCorners);
        setInitialCorners(nextCorners);
        setDetectionInfo(detInfo);
        setFilterSettings(presetFilter);
        setEditingPageId(targetEditPageId);
        setWarpedCanvas(null);
        setUploadError('');

        if (startSubStep === 'filter' && presetCorners) {
          const warped = await warpPerspective(canvas, presetCorners, { maxOutputSize: 2000 });
          setWarpedCanvas(warped);
          setEditSubStep('filter');
        } else {
          setEditSubStep('crop');
        }

        setStep(2);

        if (!silentAutoDetect && !presetCorners) {
          if (detInfo.detected) {
            pushToast(
              'Batas dokumen terdeteksi otomatis. Periksa & sesuaikan sudut bila perlu.',
              'success'
            );
          } else {
            pushToast(
              'Tepi kertas kurang kontras — tarik 4 sudut secara manual ke tepi dokumen.',
              'info'
            );
          }
        }
      } catch (err) {
        console.error(err);
        const msg = err?.message || 'Gagal memproses gambar. File mungkin rusak.';
        setUploadError(msg);
        pushToast(msg, 'error');
      } finally {
        setLoading({ visible: false });
      }
    },
    [pushToast]
  );

  // Handle user-uploaded file (File picker, Camera capture, or Drag & Drop)
  const handleFileSelected = useCallback(
    (file) => {
      setUploadError('');

      if (!file) return;
      const mimeOk =
        ALLOWED_TYPES.includes(file.type) ||
        /\.(jpe?g|png|webp)$/i.test(file.name || '');

      if (!mimeOk) {
        const msg = `Format file "${file.name}" tidak didukung. Gunakan gambar JPG, PNG, atau WEBP.`;
        setUploadError(msg);
        pushToast(msg, 'error');
        return;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        const mb = (file.size / (1024 * 1024)).toFixed(1);
        const msg = `Ukuran file terlalu besar (${mb} MB). Batas maksimal adalah 20 MB.`;
        setUploadError(msg);
        pushToast(msg, 'error');
        return;
      }

      if (file.size === 0) {
        const msg = 'File kosong atau rusak. Silakan pilih gambar lain.';
        setUploadError(msg);
        pushToast(msg, 'error');
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') {
          setUploadError('Gagal membaca isi file gambar.');
          return;
        }
        ingestImageDataUrl(reader.result, file.name || 'foto-dokumen.jpg', {
          targetEditPageId: replacingPageId,
        });
      };
      reader.onerror = () => {
        const msg = 'Terjadi kesalahan saat membaca file. Pastikan file tidak rusak.';
        setUploadError(msg);
        pushToast(msg, 'error');
      };
      reader.readAsDataURL(file);
    },
    [ingestImageDataUrl, pushToast, replacingPageId]
  );

  // Handle loading built-in procedural demo receipt / invoice
  const handleLoadSample = useCallback(
    async (kind = 'receipt') => {
      setUploadError('');
      setLoading({
        visible: true,
        title: 'Membuat contoh dokumen...',
        subtitle:
          kind === 'invoice'
            ? 'Menyiapkan foto contoh invoice miring di atas meja gelap.'
            : 'Menyiapkan foto contoh struk belanja miring di atas meja kayu.',
      });

      try {
        await nextFrame();
        const sample = generateSampleDocument(kind);
        await ingestImageDataUrl(sample.dataUrl, sample.name, {
          targetEditPageId: replacingPageId,
        });
      } catch (err) {
        setLoading({ visible: false });
        pushToast(err?.message || 'Gagal memuat contoh dokumen.', 'error');
      }
    },
    [ingestImageDataUrl, pushToast, replacingPageId]
  );

  // Manual re-trigger Auto-Detect Border
  const handleAutoDetect = useCallback(async () => {
    if (!sourceCanvas) return;
    setLoading({
      visible: true,
      title: 'Mendeteksi tepi dokumen...',
      subtitle: 'Menganalisis kontras dan garis tepi kertas.',
    });
    try {
      await nextFrame();
      const result = detectDocumentBorder(sourceCanvas);
      setCorners(result.corners);
      setDetectionInfo(result);
      if (result.detected) {
        pushToast('Batas dokumen berhasil dideteksi ulang!', 'success');
      } else {
        pushToast(
          'Tepi dokumen sulit dibedakan dari latar belakang. Silakan sesuaikan titik sudut secara manual.',
          'warning'
        );
      }
    } catch {
      setCorners(getDefaultCorners(sourceCanvas.width, sourceCanvas.height, 0.06));
      pushToast('Deteksi otomatis gagal — menggunakan area awal.', 'warning');
    } finally {
      setLoading({ visible: false });
    }
  }, [sourceCanvas, pushToast]);

  // Apply 8-DOF homography perspective warp & proceed to Filter Editor
  const handleApplyCrop = useCallback(async () => {
    if (!sourceCanvas) return;
    setLoading({
      visible: true,
      title: 'Meluruskan perspektif...',
      subtitle: 'Menerapkan transformasi homografi & interpolasi bilinear.',
      progress: 0.05,
    });
    try {
      const warped = await warpPerspective(sourceCanvas, corners, {
        maxOutputSize: 2000,
        onProgress: (p) =>
          setLoading((prev) => ({
            ...prev,
            progress: p,
          })),
      });
      setWarpedCanvas(warped);
      setEditSubStep('filter');
    } catch (err) {
      pushToast(err?.message || 'Gagal meluruskan dokumen.', 'error');
    } finally {
      setLoading({ visible: false });
    }
  }, [sourceCanvas, corners, pushToast]);

  // Save processed page into multi-page list (insert or update existing)
  const handleSavePage = useCallback(async () => {
    if (!warpedCanvas) return;
    setLoading({
      visible: true,
      title: 'Menyimpan halaman scan...',
      subtitle: 'Merender filter resolusi penuh untuk kualitas PDF & cetak.',
    });

    try {
      await nextFrame();
      const finalCanvas = applyFiltersToCanvas(warpedCanvas, filterSettings);
      const processedUrl = finalCanvas.toDataURL('image/png');
      const thumbnailUrl = createThumbnailDataUrl(finalCanvas, 520);

      const cleanName = activeFileName.replace(/\.(jpe?g|png|webp)$/i, '') || 'Dokumen';
      const pageObj = {
        id: editingPageId || makeId(),
        name: cleanName,
        sourceUrl: sourceDataUrl,
        corners: corners.map((c) => ({ x: c.x, y: c.y })),
        filterSettings: { ...filterSettings },
        processedUrl,
        thumbnailUrl,
        width: finalCanvas.width,
        height: finalCanvas.height,
        updatedAt: Date.now(),
      };

      setPages((prev) => {
        if (editingPageId) {
          return prev.map((p) => (p.id === editingPageId ? pageObj : p));
        }
        return [...prev, pageObj];
      });

      const wasEdit = Boolean(editingPageId);
      setEditingPageId(null);
      setReplacingPageId(null);
      setStep(3);
      pushToast(
        wasEdit
          ? `Halaman "${cleanName}" berhasil diperbarui.`
          : `Halaman "${cleanName}" disimpan ke daftar PDF.`,
        'success'
      );
    } catch (err) {
      pushToast(err?.message || 'Gagal menyimpan halaman scan.', 'error');
    } finally {
      setLoading({ visible: false });
    }
  }, [
    warpedCanvas,
    filterSettings,
    activeFileName,
    editingPageId,
    sourceDataUrl,
    corners,
    pushToast,
  ]);

  // Multi-page management handlers
  const handleMovePage = useCallback((index, delta) => {
    setPages((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }, []);

  const handleDeletePage = useCallback(
    (id) => {
      setPages((prev) => prev.filter((p) => p.id !== id));
      pushToast('Halaman dihapus.', 'info');
    },
    [pushToast]
  );

  const handleClearAll = useCallback(() => {
    setPages([]);
    setEditingPageId(null);
    setReplacingPageId(null);
    setStep(1);
    pushToast('Semua halaman telah dihapus.', 'info');
  }, [pushToast]);

  const handleEditPage = useCallback(
    (page) => {
      setReplacingPageId(null);
      ingestImageDataUrl(page.sourceUrl, page.name, {
        presetCorners: page.corners,
        presetFilter: page.filterSettings || DEFAULT_FILTER_SETTINGS,
        targetEditPageId: page.id,
        startSubStep: 'filter',
        silentAutoDetect: true,
      });
    },
    [ingestImageDataUrl]
  );

  const handleRescanPage = useCallback(
    (page) => {
      setReplacingPageId(page.id);
      setEditingPageId(page.id);
      setUploadError('');
      setStep(1);
      pushToast(`Pilih atau ambil foto baru untuk mengganti "${page.name}".`, 'info');
    },
    [pushToast]
  );

  const handleDownloadPng = useCallback(
    (page, index) => {
      const safeName = (page.name || `halaman-${index + 1}`)
        .toLowerCase()
        .replace(/[^a-z0-9]+/gi, '-')
        .replace(/^-|-$/g, '');
      downloadDataUrl(page.processedUrl, `scan-${index + 1}-${safeName || 'dokumen'}.png`);
      pushToast(`Mengunduh PNG Halaman ${index + 1}.`, 'success');
    },
    [pushToast]
  );

  // Export Multi-Page PDF
  const handleExportPdf = useCallback(async () => {
    if (pages.length === 0) return;
    setLoading({
      visible: true,
      title: 'Membuat file PDF...',
      subtitle: `Menyiapkan 1 dari ${pages.length} halaman`,
      progress: 0.05,
    });
    try {
      const finalName = await exportPagesToPdf(pages, {
        ...pdfOptions,
        onProgress: (curr, total) => {
          setLoading({
            visible: true,
            title: 'Membuat file PDF...',
            subtitle: `Memproses halaman ${curr} dari ${total}`,
            progress: curr / total,
          });
        },
      });
      pushToast(`PDF "${finalName}" berhasil diunduh!`, 'success');
    } catch (err) {
      pushToast(err?.message || 'Gagal membuat PDF.', 'error');
    } finally {
      setLoading({ visible: false });
    }
  }, [pages, pdfOptions, pushToast]);

  // Run OCR with lazy-loaded Tesseract.js
  const runOcrOnDataUrl = useCallback(
    async (dataUrl, title, language = 'ind+eng') => {
      const controller = { cancelled: false, worker: null };
      ocrControllerRef.current = controller;

      const cancelOcr = async () => {
        controller.cancelled = true;
        try {
          await controller.worker?.terminate();
        } catch {
          // ignore
        }
        setLoading({ visible: false });
        pushToast('Proses OCR dibatalkan.', 'info');
      };

      setLoading({
        visible: true,
        title: 'Ekstrak Teks (OCR)...',
        subtitle: 'Memuat engine Tesseract.js...',
        progress: 0.05,
        onCancel: cancelOcr,
      });

      try {
        const result = await extractTextWithOcr(dataUrl, {
          language,
          controller,
          onProgress: ({ status, progress }) => {
            if (controller.cancelled) return;
            setLoading({
              visible: true,
              title: 'Ekstrak Teks (OCR)...',
              subtitle: status,
              progress,
              onCancel: cancelOcr,
            });
          },
        });

        setOcrState({
          isOpen: true,
          title,
          sourceDataUrl: dataUrl,
          text: result.text,
          confidence: result.confidence,
          wordCount: result.wordCount,
          language,
          error: '',
        });

        if (result.wordCount > 0) {
          pushToast(`Berhasil mengekstrak ${result.wordCount} kata!`, 'success');
        } else {
          pushToast('Tidak ada teks jelas terdeteksi pada gambar.', 'warning');
        }
      } catch (err) {
        if (!controller.cancelled) {
          setOcrState({
            isOpen: true,
            title,
            sourceDataUrl: dataUrl,
            text: '',
            confidence: 0,
            wordCount: 0,
            language,
            error: err?.message || 'Gagal menjalankan OCR.',
          });
          pushToast(err?.message || 'Gagal menjalankan OCR.', 'error');
        }
      } finally {
        ocrControllerRef.current = null;
        setLoading({ visible: false });
      }
    },
    [pushToast]
  );

  // Trigger OCR from Step 2 active filtered canvas
  const handleRunOcrActive = useCallback(async () => {
    if (!warpedCanvas) return;
    setLoading({
      visible: true,
      title: 'Menyiapkan gambar untuk OCR...',
      subtitle: 'Merender hasil filter resolusi penuh.',
    });
    await nextFrame();
    const filtered = applyFiltersToCanvas(warpedCanvas, filterSettings);
    const dataUrl = filtered.toDataURL('image/png');
    await runOcrOnDataUrl(dataUrl, activeFileName || 'Dokumen Scan', ocrState.language);
  }, [warpedCanvas, filterSettings, activeFileName, ocrState.language, runOcrOnDataUrl]);

  // Trigger OCR from a saved page in Step 3
  const handleOcrPage = useCallback(
    (page, index) => {
      setPreviewTarget(null);
      runOcrOnDataUrl(
        page.processedUrl,
        `Halaman ${index + 1} - ${page.name}`,
        ocrState.language
      );
    },
    [ocrState.language, runOcrOnDataUrl]
  );

  const handleRerunOcr = useCallback(
    (newLang) => {
      if (!ocrState.sourceDataUrl) return;
      runOcrOnDataUrl(ocrState.sourceDataUrl, ocrState.title, newLang);
    },
    [ocrState.sourceDataUrl, ocrState.title, runOcrOnDataUrl]
  );

  // Handle top stepper navigation
  const handleStepChange = (nextStep) => {
    if (nextStep === 1) {
      setReplacingPageId(null);
      setEditingPageId(null);
      setStep(1);
    } else if (nextStep === 2 && sourceCanvas) {
      setStep(2);
    } else if (nextStep === 3 && pages.length > 0) {
      setReplacingPageId(null);
      setEditingPageId(null);
      setStep(3);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Header
        currentStep={step}
        onStepChange={handleStepChange}
        hasSourceImage={Boolean(sourceCanvas)}
        pageCount={pages.length}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {step === 1 && (
          <UploadStep
            onFileSelected={handleFileSelected}
            onLoadSample={handleLoadSample}
            error={uploadError}
            onClearError={() => setUploadError('')}
            pageCount={pages.length}
            onGoToPages={() => {
              setReplacingPageId(null);
              setEditingPageId(null);
              setStep(3);
            }}
            replacingPageName={
              replacingPageId ? pages.find((p) => p.id === replacingPageId)?.name : ''
            }
            onCancelReplace={() => {
              setReplacingPageId(null);
              setEditingPageId(null);
              setStep(3);
            }}
          />
        )}

        {step === 2 && sourceCanvas && editSubStep === 'crop' && (
          <CropEditor
            sourceCanvas={sourceCanvas}
            fileName={activeFileName}
            corners={corners}
            onCornersChange={setCorners}
            detectionInfo={detectionInfo}
            onAutoDetect={handleAutoDetect}
            onResetCorners={() => {
              setCorners(initialCorners.length === 4 ? initialCorners : getDefaultCorners(sourceCanvas.width, sourceCanvas.height));
            }}
            onApplyCrop={handleApplyCrop}
            onChangeImage={() => setStep(1)}
          />
        )}

        {step === 2 && sourceCanvas && editSubStep === 'filter' && warpedCanvas && (
          <FilterEditor
            warpedCanvas={warpedCanvas}
            filterSettings={filterSettings}
            onChangeSettings={setFilterSettings}
            onBackToCrop={() => setEditSubStep('crop')}
            onSavePage={handleSavePage}
            onRunOcr={handleRunOcrActive}
            isEditingExisting={Boolean(editingPageId)}
            fileName={activeFileName}
          />
        )}

        {step === 3 && (
          <PageSorter
            pages={pages}
            pdfOptions={pdfOptions}
            onChangePdfOptions={setPdfOptions}
            onMovePage={handleMovePage}
            onDeletePage={handleDeletePage}
            onClearAll={handleClearAll}
            onEditPage={handleEditPage}
            onRescanPage={handleRescanPage}
            onDownloadPng={handleDownloadPng}
            onOcrPage={handleOcrPage}
            onPreviewPage={(page, index) => setPreviewTarget({ page, index })}
            onAddNewPage={() => {
              setEditingPageId(null);
              setReplacingPageId(null);
              setStep(1);
            }}
            onExportPdf={handleExportPdf}
          />
        )}
      </main>

      <footer className="border-t border-slate-200/70 dark:border-slate-800/80 py-4 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
        Web CamScanner • 100% Client-Side Document Scanner &amp; PDF Builder • Semua gambar
        diproses lokal di browser Anda
      </footer>

      {/* Modals, Overlays & Notifications */}
      <LoadingOverlay state={loading} />
      <Toast toasts={toasts} onDismiss={dismissToast} />
      <OcrModal
        isOpen={ocrState.isOpen}
        onClose={() => setOcrState((prev) => ({ ...prev, isOpen: false }))}
        title={ocrState.title}
        text={ocrState.text}
        onChangeText={(nextText) =>
          setOcrState((prev) => ({
            ...prev,
            text: nextText,
            wordCount: nextText.trim() ? nextText.trim().split(/\s+/).filter(Boolean).length : 0,
          }))
        }
        confidence={ocrState.confidence}
        wordCount={ocrState.wordCount}
        language={ocrState.language}
        error={ocrState.error}
        onRerunOcr={handleRerunOcr}
      />
      <PreviewModal
        page={previewTarget?.page}
        pageIndex={previewTarget?.index ?? 0}
        onClose={() => setPreviewTarget(null)}
        onDownloadPng={handleDownloadPng}
        onOcrPage={handleOcrPage}
      />
    </div>
  );
}
