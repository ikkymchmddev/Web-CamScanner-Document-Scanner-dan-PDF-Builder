/**
 * Scanner-grade Image Filters (Client-side Canvas API)
 * - Original
 * - Magic Scan (Shadow flattening / illumination normalization + contrast + unsharp mask)
 * - Black & White (Fast Sauvola Adaptive Thresholding via Integral Image O(W*H))
 * - Grayscale (Perceptual luminance + mild auto-level stretch)
 * Supports real-time Brightness, Contrast, and 90° Rotation.
 */

export const FILTER_MODES = [
  {
    id: 'original',
    label: 'Original',
    shortLabel: 'Original',
    description: 'Warna asli hasil crop',
  },
  {
    id: 'magic',
    label: 'Magic Scan',
    shortLabel: 'Magic',
    description: 'Cerahkan kertas, hapus bayangan & tajamkan teks',
  },
  {
    id: 'bw',
    label: 'Black & White',
    shortLabel: 'B&W',
    description: 'Hitam putih adaptif super tajam ala fotokopi',
  },
  {
    id: 'grayscale',
    label: 'Grayscale',
    shortLabel: 'Grayscale',
    description: 'Abu-abu bersih dengan kontras seimbang',
  },
];

export const DEFAULT_FILTER_SETTINGS = {
  mode: 'magic',
  brightness: 0, // -50 to +50
  contrast: 0, // -50 to +50
  rotation: 0, // 0, 90, 180, 270
};

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

/**
 * Computes rotated canvas for 0, 90, 180, or 270 degrees clockwise.
 */
export function rotateCanvas(sourceCanvas, rotationDeg = 0) {
  const rot = ((rotationDeg % 360) + 360) % 360;
  if (rot === 0) return sourceCanvas;

  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  const swap = rot === 90 || rot === 270;

  const out = document.createElement('canvas');
  out.width = swap ? sh : sw;
  out.height = swap ? sw : sh;
  const ctx = out.getContext('2d', { willReadFrequently: true });

  ctx.save();
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.drawImage(sourceCanvas, -sw / 2, -sh / 2);
  ctx.restore();

  return out;
}

/**
 * Helper to adjust brightness (-50..50) and contrast (-50..50) on a single value.
 */
function createToneLUT(brightness, contrast) {
  const lut = new Uint8ClampedArray(256);
  const bOffset = brightness * 1.9;
  const cVal = contrast * 2.1;
  const factor = (259 * (cVal + 255)) / (255 * (259 - cVal));

  for (let i = 0; i < 256; i++) {
    lut[i] = clampByte(factor * (i - 128) + 128 + bOffset);
  }
  return lut;
}

/**
 * Computes smooth local illumination background canvas using max-pooling downscale + blur upscale.
 * Dividing by this field flattens uneven shadows across paper while keeping ink & colors intact.
 */
function estimateIlluminationField(sourceCanvas) {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;

  // Work on a compact grid (max ~48 cells on longest side)
  const targetMax = 44;
  const scale = Math.min(1, targetMax / Math.max(w, h));
  const gw = Math.max(6, Math.round(w * scale));
  const gh = Math.max(6, Math.round(h * scale));

  const srcCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  const srcData = srcCtx.getImageData(0, 0, w, h).data;

  // Compute local high-percentile (88th-ish) luminance inside each cell
  const lumGrid = new Float32Array(gw * gh);
  const cellW = w / gw;
  const cellH = h / gh;

  for (let gy = 0; gy < gh; gy++) {
    const y0 = Math.floor(gy * cellH);
    const y1 = Math.min(h, Math.ceil((gy + 1) * cellH));
    for (let gx = 0; gx < gw; gx++) {
      const x0 = Math.floor(gx * cellW);
      const x1 = Math.min(w, Math.ceil((gx + 1) * cellW));

      // Subsample inside cell for blazing speed
      const stepX = Math.max(1, Math.floor((x1 - x0) / 8));
      const stepY = Math.max(1, Math.floor((y1 - y0) / 8));
      const samples = [];

      for (let y = y0; y < y1; y += stepY) {
        for (let x = x0; x < x1; x += stepX) {
          const p = (y * w + x) * 4;
          const lum = 0.299 * srcData[p] + 0.587 * srcData[p + 1] + 0.114 * srcData[p + 2];
          samples.push(lum);
        }
      }

      samples.sort((a, b) => a - b);
      // 85th percentile estimates paper brightness while ignoring dark text strokes
      const pIdx = Math.min(samples.length - 1, Math.floor(samples.length * 0.85));
      lumGrid[gy * gw + gx] = samples[pIdx] || 220;
    }
  }

  // Smooth the grid with 2 passes of 3x3 weighted box blur
  let curr = lumGrid;
  for (let pass = 0; pass < 2; pass++) {
    const next = new Float32Array(gw * gh);
    for (let gy = 0; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        let sum = 0;
        let wt = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = Math.min(gh - 1, Math.max(0, gy + dy));
          for (let dx = -1; dx <= 1; dx++) {
            const nx = Math.min(gw - 1, Math.max(0, gx + dx));
            const weight = dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1;
            sum += curr[ny * gw + nx] * weight;
            wt += weight;
          }
        }
        next[gy * gw + gx] = sum / wt;
      }
    }
    curr = next;
  }

  // Paint smoothed grid to small canvas and let bilinear Canvas drawImage upscale it seamlessly
  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = gw;
  smallCanvas.height = gh;
  const sCtx = smallCanvas.getContext('2d');
  const sImg = sCtx.createImageData(gw, gh);
  for (let i = 0; i < gw * gh; i++) {
    const v = clampByte(curr[i]);
    sImg.data[i * 4] = v;
    sImg.data[i * 4 + 1] = v;
    sImg.data[i * 4 + 2] = v;
    sImg.data[i * 4 + 3] = 255;
  }
  sCtx.putImageData(sImg, 0, 0);

  const fullCanvas = document.createElement('canvas');
  fullCanvas.width = w;
  fullCanvas.height = h;
  const fCtx = fullCanvas.getContext('2d', { willReadFrequently: true });
  fCtx.imageSmoothingEnabled = true;
  fCtx.imageSmoothingQuality = 'high';
  fCtx.drawImage(smallCanvas, 0, 0, w, h);

  return fCtx.getImageData(0, 0, w, h).data;
}

/**
 * Unsharp mask sharpening directly on RGBA buffer.
 */
function applyUnsharpMask(data, w, h, amount = 0.42) {
  const copy = new Uint8ClampedArray(data);
  const stride = w * 4;

  for (let y = 1; y < h - 1; y++) {
    const row = y * stride;
    for (let x = 1; x < w - 1; x++) {
      const i = row + x * 4;
      for (let c = 0; c < 3; c++) {
        const center = copy[i + c];
        const blur =
          (copy[i + c - stride] + copy[i + c + stride] + copy[i + c - 4] + copy[i + c + 4]) *
            0.18 +
          center * 0.28;
        const sharpened = center + amount * (center - blur);
        data[i + c] = clampByte(sharpened);
      }
    }
  }
}

/**
 * Fast O(W*H) Sauvola Adaptive Thresholding using Summed-Area Tables (Integral Images).
 */
function applySauvolaAdaptiveBW(data, w, h, brightness = 0, contrast = 0) {
  const N = w * h;
  const gray = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const p = i * 4;
    gray[i] = Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
  }

  // Integral image dimensions: (w + 1) x (h + 1)
  const iw = w + 1;
  const intSum = new Float64Array(iw * (h + 1));
  const intSqSum = new Float64Array(iw * (h + 1));

  for (let y = 1; y <= h; y++) {
    let rowSum = 0;
    let rowSq = 0;
    const gRow = (y - 1) * w;
    const iRow = y * iw;
    const pRow = (y - 1) * iw;
    for (let x = 1; x <= w; x++) {
      const val = gray[gRow + (x - 1)];
      rowSum += val;
      rowSq += val * val;
      intSum[iRow + x] = intSum[pRow + x] + rowSum;
      intSqSum[iRow + x] = intSqSum[pRow + x] + rowSq;
    }
  }

  // Window radius proportional to image size (captures ink + surrounding paper)
  const radius = Math.min(28, Math.max(9, Math.round(Math.min(w, h) * 0.028)));
  // Contrast adjusts Sauvola k (higher contrast -> cleaner, purer white background)
  const k = Math.min(0.45, Math.max(0.05, 0.2 + contrast * 0.0028));
  // Brightness shifts threshold down (brighter image = more pixels become white)
  const bias = brightness * 0.85;

  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(h - 1, y + radius);
    const top = y0 * iw;
    const bot = (y1 + 1) * iw;

    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(w - 1, x + radius);
      const right = x1 + 1;
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);

      const sum = intSum[bot + right] - intSum[top + right] - intSum[bot + x0] + intSum[top + x0];
      const sqSum =
        intSqSum[bot + right] - intSqSum[top + right] - intSqSum[bot + x0] + intSqSum[top + x0];

      const mean = sum / area;
      const variance = Math.max(0, sqSum / area - mean * mean);
      const std = Math.sqrt(variance);

      const threshold = mean * (1 + k * (std / 128 - 1)) - bias;
      const idx = y * w + x;
      const val = gray[idx] <= threshold ? 0 : 255;

      const p = idx * 4;
      data[p] = val;
      data[p + 1] = val;
      data[p + 2] = val;
      data[p + 3] = 255;
    }
  }
}

/**
 * Applies the selected scanner filter, brightness, contrast, and rotation to a canvas.
 *
 * @param {HTMLCanvasElement} sourceCanvas - Raw perspective-warped canvas
 * @param {{mode:string, brightness:number, contrast:number, rotation:number}} settings
 * @param {{targetCanvas?:HTMLCanvasElement, maxDim?:number}} options
 * @returns {HTMLCanvasElement}
 */
export function applyFiltersToCanvas(sourceCanvas, settings = DEFAULT_FILTER_SETTINGS, options = {}) {
  const { mode = 'magic', brightness = 0, contrast = 0, rotation = 0 } = settings;
  const { targetCanvas, maxDim } = options;

  // Optionally downscale for snappy real-time previews
  let baseCanvas = sourceCanvas;
  if (maxDim && Math.max(sourceCanvas.width, sourceCanvas.height) > maxDim) {
    const scale = maxDim / Math.max(sourceCanvas.width, sourceCanvas.height);
    const scaled = document.createElement('canvas');
    scaled.width = Math.max(1, Math.round(sourceCanvas.width * scale));
    scaled.height = Math.max(1, Math.round(sourceCanvas.height * scale));
    const sCtx = scaled.getContext('2d', { willReadFrequently: true });
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = 'high';
    sCtx.drawImage(sourceCanvas, 0, 0, scaled.width, scaled.height);
    baseCanvas = scaled;
  }

  const rotated = rotateCanvas(baseCanvas, rotation);
  const w = rotated.width;
  const h = rotated.height;

  const out = targetCanvas || document.createElement('canvas');
  if (out.width !== w) out.width = w;
  if (out.height !== h) out.height = h;
  const outCtx = out.getContext('2d', { willReadFrequently: true });
  outCtx.drawImage(rotated, 0, 0);

  if (mode === 'original' && brightness === 0 && contrast === 0) {
    return out;
  }

  const imgData = outCtx.getImageData(0, 0, w, h);
  const data = imgData.data;

  if (mode === 'original') {
    const lut = createToneLUT(brightness, contrast);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = lut[data[i]];
      data[i + 1] = lut[data[i + 1]];
      data[i + 2] = lut[data[i + 2]];
    }
  } else if (mode === 'grayscale') {
    // Compute gentle 2%..97% luminance histogram for crisp gray range
    const hist = new Uint32Array(256);
    const N = w * h;
    for (let i = 0; i < data.length; i += 4) {
      const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      hist[lum]++;
    }
    let low = 0;
    let high = 255;
    let acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= N * 0.02) {
        low = Math.min(low === 0 ? i : low, i);
        break;
      }
    }
    acc = 0;
    for (let i = 255; i >= 0; i--) {
      acc += hist[i];
      if (acc >= N * 0.03) {
        high = i;
        break;
      }
    }
    const span = Math.max(40, high - low);
    const lut = createToneLUT(brightness, contrast + 10);

    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const stretched = clampByte(((lum - low) * 255) / span);
      const v = lut[stretched];
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
    }
  } else if (mode === 'bw') {
    applySauvolaAdaptiveBW(data, w, h, brightness, contrast);
  } else if (mode === 'magic') {
    // Shadow-flattened Magic Scan: divide by estimated smooth illumination field + contrast + sharpen
    const illum = estimateIlluminationField(rotated);
    const lut = createToneLUT(brightness + 4, contrast + 16);

    for (let i = 0; i < data.length; i += 4) {
      const bg = Math.max(68, illum[i]);
      const normFactor = 248 / bg;

      let r = data[i] * normFactor;
      let g = data[i + 1] * normFactor;
      let b = data[i + 2] * normFactor;

      // Soft white-point snap to make paper uniformly crisp white while preserving ink & stamps
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (lum > 224 && sat < 28) {
        const push = Math.min(1, (lum - 224) / 22);
        r = r + (255 - r) * push;
        g = g + (255 - g) * push;
        b = b + (255 - b) * push;
      }

      // Subtle saturation boost so blue signatures / colored stamps stay vibrant
      const avg = (r + g + b) / 3;
      const satBoost = sat > 22 ? 1.15 : 1.0;
      r = avg + (r - avg) * satBoost;
      g = avg + (g - avg) * satBoost;
      b = avg + (b - avg) * satBoost;

      data[i] = lut[clampByte(r)];
      data[i + 1] = lut[clampByte(g)];
      data[i + 2] = lut[clampByte(b)];
    }

    applyUnsharpMask(data, w, h, 0.5);
  }

  outCtx.putImageData(imgData, 0, 0);
  return out;
}
