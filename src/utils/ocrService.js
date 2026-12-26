/**
 * Lazy-loaded Tesseract.js OCR wrapper.
 * Only downloads the Tesseract library & language data when the user clicks "Ekstrak Teks (OCR)".
 */

export const OCR_LANGUAGES = [
  { id: 'ind+eng', label: 'Indonesia + Inggris' },
  { id: 'ind', label: 'Bahasa Indonesia' },
  { id: 'eng', label: 'English' },
];

const STATUS_LABELS = {
  'loading tesseract core': 'Memuat inti engine OCR...',
  'initializing tesseract': 'Menginisialisasi engine OCR...',
  'loading language traineddata': 'Mengunduh model bahasa OCR...',
  'initializing api': 'Menyiapkan pengenal teks...',
  'recognizing text': 'Membaca & mengekstrak teks...',
};

/**
 * Runs OCR on an image data URL or canvas.
 * Supports cancellation via an AbortSignal-like controller `{ cancelled, worker }`.
 */
export async function extractTextWithOcr(imageSource, options = {}) {
  const { language = 'ind+eng', onProgress, controller } = options;

  onProgress?.({ status: 'Memuat modul Tesseract.js...', progress: 0.05 });

  // Dynamic import ensures Tesseract.js is split into a lazy chunk
  const { createWorker } = await import('tesseract.js');

  if (controller?.cancelled) {
    throw new Error('OCR dibatalkan oleh pengguna.');
  }

  let worker = null;
  try {
    worker = await createWorker(language, 1, {
      logger: (msg) => {
        if (!msg) return;
        const label = STATUS_LABELS[msg.status] || msg.status || 'Memproses OCR...';
        onProgress?.({
          status: label,
          progress: typeof msg.progress === 'number' ? msg.progress : 0,
        });
      },
    });

    if (controller) {
      controller.worker = worker;
      if (controller.cancelled) {
        await worker.terminate();
        throw new Error('OCR dibatalkan oleh pengguna.');
      }
    }

    const result = await worker.recognize(imageSource);
    const text = (result?.data?.text || '').trim();
    const confidence = Math.round(result?.data?.confidence || 0);
    const wordCount = text ? text.split(/\s+/).filter(Boolean).length : 0;

    return {
      text,
      confidence,
      wordCount,
    };
  } catch (err) {
    if (controller?.cancelled) {
      throw new Error('OCR dibatalkan oleh pengguna.');
    }
    const rawMsg = err?.message || String(err);
    if (rawMsg.toLowerCase().includes('fetch') || rawMsg.toLowerCase().includes('network')) {
      throw new Error(
        'Gagal mengunduh model bahasa OCR. Pastikan koneksi internet aktif saat pertama kali menjalankan OCR.'
      );
    }
    throw new Error(`Proses OCR gagal: ${rawMsg}`);
  } finally {
    if (worker) {
      try {
        await worker.terminate();
      } catch {
        // Ignore cleanup errors
      }
      if (controller) controller.worker = null;
    }
  }
}

/**
 * Downloads extracted OCR text as a UTF-8 .txt file.
 */
export function downloadTextFile(text, filename = 'hasil-ocr.txt') {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.toLowerCase().endsWith('.txt') ? filename : `${filename}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
