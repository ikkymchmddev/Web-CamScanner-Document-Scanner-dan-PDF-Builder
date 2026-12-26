/**
 * PDF & Image Exporter using jsPDF (lazy-loaded to keep initial bundle lean).
 * Supports A4, Letter, and Fit-to-Image with automatic portrait/landscape orientation per page.
 */

export const PDF_PAGE_SIZES = [
  { id: 'a4', label: 'A4', subtitle: '210 × 297 mm' },
  { id: 'letter', label: 'Letter', subtitle: '215.9 × 279.4 mm' },
  { id: 'fit', label: 'Fit-to-Image', subtitle: 'Sesuai rasio asli' },
];

const STANDARD_DIMENSIONS_MM = {
  a4: { w: 210, h: 297 },
  letter: { w: 215.9, h: 279.4 },
};

/**
 * Generates default PDF filename stamped with today's date.
 */
export function getDefaultPdfFilename() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `WebCamScanner-${y}-${m}-${d}.pdf`;
}

/**
 * Converts a canvas to PNG (for lossless text/B&W download) or compact JPEG.
 */
export function canvasToDataUrl(canvas, format = 'image/png', quality = 0.92) {
  return canvas.toDataURL(format, quality);
}

/**
 * Prepares a crisp PDF-ready image payload from a page's data URL.
 * B&W pages stay lossless PNG; color/gray pages become high-quality JPEG on white background.
 */
async function prepareImageForPdf(page) {
  const srcUrl = page.processedUrl;
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Gagal membaca gambar halaman "${page.name}".`));
    el.src = srcUrl;
  });

  const width = img.naturalWidth;
  const height = img.naturalHeight;

  if (page.filterSettings?.mode === 'bw') {
    return { dataUrl: srcUrl, format: 'PNG', width, height };
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0);

  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.9),
    format: 'JPEG',
    width,
    height,
  };
}

/**
 * Exports an array of scanned pages to a downloadable multi-page PDF.
 *
 * @param {Array<{id:string, name:string, processedUrl:string, filterSettings?:object}>} pages
 * @param {Object} options
 * @param {'a4'|'letter'|'fit'} [options.pageSize='a4']
 * @param {number} [options.marginMm=6]
 * @param {string} [options.fileName]
 * @param {Function} [options.onProgress] - callback(current, total)
 */
export async function exportPagesToPdf(pages, options = {}) {
  if (!pages || pages.length === 0) {
    throw new Error('Belum ada halaman untuk diekspor ke PDF.');
  }

  const {
    pageSize = 'a4',
    marginMm = 6,
    fileName = getDefaultPdfFilename(),
    onProgress,
  } = options;

  // Lazy-load jsPDF only when user exports PDF
  const { jsPDF } = await import('jspdf');

  let pdf = null;
  const total = pages.length;

  for (let i = 0; i < total; i++) {
    onProgress?.(i + 1, total);
    const { dataUrl, format, width, height } = await prepareImageForPdf(pages[i]);
    const isLandscape = width > height;

    let pageW;
    let pageH;
    let drawX;
    let drawY;
    let drawW;
    let drawH;
    let orientation = isLandscape ? 'landscape' : 'portrait';

    if (pageSize === 'fit') {
      // Scale pixels at ~150 DPI into realistic millimeter PDF dimensions
      const pxToMm = 25.4 / 150;
      pageW = Math.max(40, width * pxToMm);
      pageH = Math.max(40, height * pxToMm);
      drawX = 0;
      drawY = 0;
      drawW = pageW;
      drawH = pageH;
      orientation = pageW > pageH ? 'landscape' : 'portrait';
    } else {
      const base = STANDARD_DIMENSIONS_MM[pageSize] || STANDARD_DIMENSIONS_MM.a4;
      pageW = isLandscape ? base.h : base.w;
      pageH = isLandscape ? base.w : base.h;

      const usableW = Math.max(10, pageW - marginMm * 2);
      const usableH = Math.max(10, pageH - marginMm * 2);
      const scale = Math.min(usableW / width, usableH / height);

      drawW = width * scale;
      drawH = height * scale;
      drawX = (pageW - drawW) / 2;
      drawY = (pageH - drawH) / 2;
    }

    if (i === 0) {
      pdf = new jsPDF({
        orientation,
        unit: 'mm',
        format: [pageW, pageH],
        compress: true,
      });
    } else {
      pdf.addPage([pageW, pageH], orientation);
    }

    pdf.addImage(dataUrl, format, drawX, drawY, drawW, drawH, undefined, 'FAST');
  }

  const safeName = fileName.trim().replace(/[<>:"/\\|?*]+/g, '-') || getDefaultPdfFilename();
  const finalName = safeName.toLowerCase().endsWith('.pdf') ? safeName : `${safeName}.pdf`;
  pdf.save(finalName);
  return finalName;
}

/**
 * Triggers a browser file download from a data URL.
 */
export function downloadDataUrl(dataUrl, filename) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
