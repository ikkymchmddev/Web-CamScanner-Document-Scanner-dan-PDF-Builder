/**
 * Perspective Warp (8-DOF Homography) & Auto-Detect Document Border
 * 100% pure client-side Canvas API — zero external WASM dependency, instant & offline-safe.
 */

export function distance(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Default inset quadrilateral (6% margin from edges).
 */
export function getDefaultCorners(width, height, insetRatio = 0.06) {
  const dx = width * insetRatio;
  const dy = height * insetRatio;
  return [
    { x: dx, y: dy },
    { x: width - dx, y: dy },
    { x: width - dx, y: height - dy },
    { x: dx, y: height - dy },
  ];
}

/**
 * Full image bounds quadrilateral.
 */
export function getFullCorners(width, height) {
  return [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];
}

/**
 * Orders 4 points consistently as [topLeft, topRight, bottomRight, bottomLeft].
 */
export function orderCorners(points) {
  if (!points || points.length !== 4) return points;

  // Centroid-based angular ordering first to avoid collisions on heavily rotated quads
  const cx = points.reduce((s, p) => s + p.x, 0) / 4;
  const cy = points.reduce((s, p) => s + p.y, 0) / 4;

  const sortedByAngle = [...points].sort(
    (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx)
  );

  // Pick top-left as the vertex with smallest (x + y)
  let tlIdx = 0;
  let minSum = Infinity;
  for (let i = 0; i < 4; i++) {
    const sum = sortedByAngle[i].x + sortedByAngle[i].y;
    if (sum < minSum) {
      minSum = sum;
      tlIdx = i;
    }
  }

  // Rotate array so TL is first (clockwise order in image coords where Y grows downward)
  const ordered = [
    sortedByAngle[tlIdx],
    sortedByAngle[(tlIdx + 1) % 4],
    sortedByAngle[(tlIdx + 2) % 4],
    sortedByAngle[(tlIdx + 3) % 4],
  ];

  // Ensure clockwise orientation (positive signed area in screen Y-down coords)
  if (signedPolygonArea(ordered) < 0) {
    return [ordered[0], ordered[3], ordered[2], ordered[1]];
  }
  return ordered;
}

export function signedPolygonArea(pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    area += p1.x * p2.y - p2.x * p1.y;
  }
  return area / 2;
}

/**
 * Validates that a 4-point quad is strictly convex, non-self-intersecting, and large enough.
 */
export function isValidQuad(corners, minEdge = 20) {
  if (!corners || corners.length !== 4) return false;

  const crossSigns = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    const c = corners[(i + 2) % 4];

    if (distance(a, b) < minEdge) return false;

    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const bcx = c.x - b.x;
    const bcy = c.y - b.y;
    const cross = abx * bcy - aby * bcx;

    if (Math.abs(cross) < 1e-2) return false;
    crossSigns.push(Math.sign(cross));
  }

  const allSameSign = crossSigns.every((s) => s === crossSigns[0]);
  if (!allSameSign) return false;

  return Math.abs(signedPolygonArea(corners)) > minEdge * minEdge * 0.5;
}

/**
 * Solves an n x n linear system Ax = b using Gaussian elimination with partial pivoting.
 */
function solveLinearSystem(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let row = col + 1; row < n; row++) {
      const absVal = Math.abs(M[row][col]);
      if (absVal > maxAbs) {
        maxAbs = absVal;
        pivotRow = row;
      }
    }

    if (maxAbs < 1e-12) {
      throw new Error('Matriks homografi singular — sudut tidak valid.');
    }

    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let j = col; j <= n; j++) {
      M[col][j] /= pivot;
    }

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = M[row][col];
      for (let j = col; j <= n; j++) {
        M[row][j] -= factor * M[col][j];
      }
    }
  }

  return M.map((row) => row[n]);
}

/**
 * Computes normalized projective homography mapping unit square [0,1]^2 -> quad corners.
 * Returns coefficients [h0, h1, h2, h3, h4, h5, h6, h7] with h8 = 1.
 */
export function computeHomographyFromUnitSquare(quadCorners) {
  const srcUnit = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ];

  const A = [];
  const b = [];

  for (let i = 0; i < 4; i++) {
    const u = srcUnit[i].x;
    const v = srcUnit[i].y;
    const x = quadCorners[i].x;
    const y = quadCorners[i].y;

    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
    b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
    b.push(y);
  }

  return solveLinearSystem(A, b);
}

/**
 * Computes general homography mapping srcPts (4) -> dstPts (4).
 */
export function computeHomography(srcPts, dstPts) {
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const u = srcPts[i].x;
    const v = srcPts[i].y;
    const x = dstPts[i].x;
    const y = dstPts[i].y;

    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
    b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
    b.push(y);
  }
  return solveLinearSystem(A, b);
}

/**
 * Loads an HTMLImageElement cleanly from a data URL, object URL, or URL.
 */
export function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (img.naturalWidth === 0 || img.naturalHeight === 0) {
        reject(new Error('Dimensi gambar tidak valid atau file rusak.'));
        return;
      }
      resolve(img);
    };
    img.onerror = () => reject(new Error('Gagal memuat gambar. Pastikan file tidak rusak.'));
    img.src = src;
  });
}

/**
 * Converts an image or canvas into a working HTMLCanvasElement capped at maxDim to avoid memory crashes.
 */
export function imageToCanvas(source, maxDim = 2200) {
  const srcW = source.naturalWidth || source.width;
  const srcH = source.naturalHeight || source.height;
  if (!srcW || !srcH) {
    throw new Error('Gambar tidak memiliki ukuran yang valid.');
  }

  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, w, h);
  return { canvas, scale, originalWidth: srcW, originalHeight: srcH };
}

/**
 * Yield to browser paint loop so loading overlays render smoothly.
 */
function nextTick() {
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
}

/**
 * Applies exact 8-DOF homography perspective warp with bilinear interpolation.
 *
 * @param {HTMLCanvasElement} sourceCanvas - Full working source image canvas
 * @param {Array<{x:number,y:number}>} rawCorners - 4 quadrilateral points in source canvas pixels
 * @param {Object} options
 * @param {number} [options.maxOutputSize=2200]
 * @param {Function} [options.onProgress]
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function warpPerspective(sourceCanvas, rawCorners, options = {}) {
  const { maxOutputSize = 2200, onProgress } = options;
  const corners = orderCorners(rawCorners);

  if (!isValidQuad(corners, 12)) {
    throw new Error('Posisi 4 sudut tidak valid atau saling menyilang. Rapikan kembali sudut dokumen.');
  }

  const [tl, tr, br, bl] = corners;
  const widthTop = distance(tl, tr);
  const widthBottom = distance(bl, br);
  const heightLeft = distance(tl, bl);
  const heightRight = distance(tr, br);

  let outW = Math.round(Math.max(widthTop, widthBottom));
  let outH = Math.round(Math.max(heightLeft, heightRight));

  if (outW < 32 || outH < 32) {
    throw new Error('Area dokumen yang dipilih terlalu kecil.');
  }

  const maxSide = Math.max(outW, outH);
  if (maxSide > maxOutputSize) {
    const scale = maxOutputSize / maxSide;
    outW = Math.round(outW * scale);
    outH = Math.round(outH * scale);
  }

  await nextTick();
  onProgress?.(0.1);

  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;
  const srcCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  const srcImgData = srcCtx.getImageData(0, 0, srcW, srcH);
  const src = srcImgData.data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
  const outImgData = outCtx.createImageData(outW, outH);
  const dst = outImgData.data;

  const H = computeHomographyFromUnitSquare(corners);
  const [h0, h1, h2, h3, h4, h5, h6, h7] = H;

  const invW = outW > 1 ? 1 / (outW - 1) : 0;
  const invH = outH > 1 ? 1 / (outH - 1) : 0;
  const maxSrcX = srcW - 1;
  const maxSrcY = srcH - 1;

  const chunkRows = 120;
  for (let y = 0; y < outH; y++) {
    const t = y * invH;
    const h1t = h1 * t + h2;
    const h4t = h4 * t + h5;
    const h7t = h7 * t + 1;
    let dstRowOffset = y * outW * 4;

    for (let x = 0; x < outW; x++) {
      const s = x * invW;
      const denom = h6 * s + h7t;
      let sx = (h0 * s + h1t) / denom;
      let sy = (h3 * s + h4t) / denom;

      // Clamp to source boundary
      if (sx < 0) sx = 0;
      else if (sx > maxSrcX) sx = maxSrcX;
      if (sy < 0) sy = 0;
      else if (sy > maxSrcY) sy = maxSrcY;

      const x0 = sx | 0;
      const y0 = sy | 0;
      const x1 = x0 < maxSrcX ? x0 + 1 : maxSrcX;
      const y1 = y0 < maxSrcY ? y0 + 1 : maxSrcY;

      const fx = sx - x0;
      const fy = sy - y0;
      const ifx = 1 - fx;
      const ify = 1 - fy;

      const w00 = ifx * ify;
      const w10 = fx * ify;
      const w01 = ifx * fy;
      const w11 = fx * fy;

      const i00 = (y0 * srcW + x0) * 4;
      const i10 = (y0 * srcW + x1) * 4;
      const i01 = (y1 * srcW + x0) * 4;
      const i11 = (y1 * srcW + x1) * 4;

      dst[dstRowOffset] = src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11;
      dst[dstRowOffset + 1] =
        src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11;
      dst[dstRowOffset + 2] =
        src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11;
      dst[dstRowOffset + 3] = 255;

      dstRowOffset += 4;
    }

    if (y > 0 && y % chunkRows === 0) {
      onProgress?.(0.1 + 0.85 * (y / outH));
      await nextTick();
    }
  }

  outCtx.putImageData(outImgData, 0, 0);
  onProgress?.(1);
  return outCanvas;
}

// ============================================================================
// Auto-Detect Document Border (Multi-strategy pure Canvas CV + safe fallback)
// ============================================================================

function computeOtsuThreshold(values, maxVal = 255) {
  const bins = 256;
  const hist = new Uint32Array(bins);
  const scale = 255 / maxVal;
  for (let i = 0; i < values.length; i++) {
    const bin = Math.min(255, Math.max(0, (values[i] * scale) | 0));
    hist[bin]++;
  }

  const total = values.length;
  let sum = 0;
  for (let i = 0; i < bins; i++) sum += i * hist[i];

  let sumB = 0;
  let wB = 0;
  let maxVar = -1;
  let threshold = 128;

  for (let i = 0; i < bins; i++) {
    wB += hist[i];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;

    sumB += i * hist[i];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const varBetween = wB * wF * (mB - mF) * (mB - mF);
    if (varBetween > maxVar) {
      maxVar = varBetween;
      threshold = i;
    }
  }

  return threshold / scale;
}

function gaussianBlur3x3(gray, w, h) {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < w - 1 ? x + 1 : w - 1;
      const sum =
        gray[ym * w + xm] +
        2 * gray[ym * w + x] +
        gray[ym * w + xp] +
        2 * gray[y * w + xm] +
        4 * gray[y * w + x] +
        2 * gray[y * w + xp] +
        gray[yp * w + xm] +
        2 * gray[yp * w + x] +
        gray[yp * w + xp];
      out[y * w + x] = sum / 16;
    }
  }
  return out;
}

function computeSobelMagnitude(gray, w, h) {
  const mag = new Float32Array(w * h);
  let maxMag = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const a = gray[(y - 1) * w + (x - 1)];
      const b = gray[(y - 1) * w + x];
      const c = gray[(y - 1) * w + (x + 1)];
      const d = gray[y * w + (x - 1)];
      const f = gray[y * w + (x + 1)];
      const g = gray[(y + 1) * w + (x - 1)];
      const hh = gray[(y + 1) * w + x];
      const k = gray[(y + 1) * w + (x + 1)];

      const gx = -a + c - 2 * d + 2 * f - g + k;
      const gy = -a - 2 * b - c + g + 2 * hh + k;
      const m = Math.hypot(gx, gy);
      mag[y * w + x] = m;
      if (m > maxMag) maxMag = m;
    }
  }
  return { mag, maxMag };
}

function morphErode(mask, w, h) {
  const out = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (
        mask[idx] &&
        mask[idx - 1] &&
        mask[idx + 1] &&
        mask[idx - w] &&
        mask[idx + w] &&
        mask[idx - w - 1] &&
        mask[idx - w + 1] &&
        mask[idx + w - 1] &&
        mask[idx + w + 1]
      ) {
        out[idx] = 1;
      }
    }
  }
  return out;
}

function morphDilate(mask, w, h) {
  const out = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (
        mask[idx] ||
        mask[idx - 1] ||
        mask[idx + 1] ||
        mask[idx - w] ||
        mask[idx + w] ||
        mask[idx - w - 1] ||
        mask[idx - w + 1] ||
        mask[idx + w - 1] ||
        mask[idx + w + 1]
      ) {
        out[idx] = 1;
      }
    }
  }
  return out;
}

/**
 * Finds the largest significant connected component boundary points.
 */
function findLargestComponentBoundary(mask, w, h, minAreaRatio = 0.08) {
  const visited = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  const minArea = w * h * minAreaRatio;

  let bestScore = -1;
  let bestBoundary = null;
  let bestArea = 0;

  for (let sy = 1; sy < h - 1; sy++) {
    for (let sx = 1; sx < w - 1; sx++) {
      const start = sy * w + sx;
      if (!mask[start] || visited[start]) continue;

      let top = 0;
      stack[top++] = start;
      visited[start] = 1;

      let count = 0;
      let borderTouches = 0;
      let sumX = 0;
      let sumY = 0;
      const boundary = [];

      while (top > 0) {
        const idx = stack[--top];
        const x = idx % w;
        const y = (idx / w) | 0;
        count++;
        sumX += x;
        sumY += y;

        const isBorder = x <= 1 || x >= w - 2 || y <= 1 || y >= h - 2;
        if (isBorder) borderTouches++;

        let isEdge = isBorder;
        const neighbors = [idx - 1, idx + 1, idx - w, idx + w];
        for (let n = 0; n < 4; n++) {
          const nIdx = neighbors[n];
          if (nIdx < 0 || nIdx >= w * h) continue;
          if (!mask[nIdx]) {
            isEdge = true;
          } else if (!visited[nIdx]) {
            visited[nIdx] = 1;
            stack[top++] = nIdx;
          }
        }

        if (isEdge) {
          boundary.push({ x, y });
        }
      }

      if (count < minArea || count > w * h * 0.96) continue;

      // Penalize background leaks touching excessive perimeter
      const perimeterRatio = borderTouches / (2 * (w + h));
      if (perimeterRatio > 0.65) continue;

      const cx = sumX / count / w;
      const cy = sumY / count / h;
      const centerBonus = 1 - Math.min(0.6, Math.hypot(cx - 0.5, cy - 0.5));
      const score = count * centerBonus * (1 - perimeterRatio * 0.7);

      if (score > bestScore) {
        bestScore = score;
        bestBoundary = boundary;
        bestArea = count;
      }
    }
  }

  return bestBoundary ? { boundary: bestBoundary, area: bestArea } : null;
}

/**
 * Andrew's monotone chain convex hull.
 */
function convexHull(points) {
  if (points.length <= 3) return points;
  const pts = [...points].sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));

  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower = [];
  for (let i = 0; i < pts.length; i++) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pts[i]) <= 0) {
      lower.pop();
    }
    lower.push(pts[i]);
  }

  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pts[i]) <= 0) {
      upper.pop();
    }
    upper.push(pts[i]);
  }

  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

/**
 * Reduces a closed convex polygon iteratively by removing the vertex contributing the least triangle area
 * until at most maxVertices remain.
 */
function simplifyHullToVertices(hull, maxVertices = 18) {
  const pts = [...hull];
  while (pts.length > maxVertices) {
    let minArea = Infinity;
    let removeIdx = 0;
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const prev = pts[(i - 1 + n) % n];
      const curr = pts[i];
      const next = pts[(i + 1) % n];
      const triArea = Math.abs(
        (curr.x - prev.x) * (next.y - prev.y) - (curr.y - prev.y) * (next.x - prev.x)
      );
      if (triArea < minArea) {
        minArea = triArea;
        removeIdx = i;
      }
    }
    pts.splice(removeIdx, 1);
  }
  return pts;
}

/**
 * Finds the maximum-area inscribed quadrilateral inside a simplified convex hull.
 */
function maxAreaQuadFromHull(hull) {
  if (hull.length < 4) return null;
  const pts = simplifyHullToVertices(hull, 18);
  const n = pts.length;
  if (n === 4) return orderCorners(pts);

  let bestArea = -1;
  let bestQuad = null;

  for (let a = 0; a < n - 3; a++) {
    for (let b = a + 1; b < n - 2; b++) {
      for (let c = b + 1; c < n - 1; c++) {
        for (let d = c + 1; d < n; d++) {
          const quad = [pts[a], pts[b], pts[c], pts[d]];
          const area = Math.abs(signedPolygonArea(quad));
          if (area > bestArea) {
            bestArea = area;
            bestQuad = quad;
          }
        }
      }
    }
  }

  return bestQuad ? orderCorners(bestQuad) : null;
}

/**
 * Evaluates how well a candidate quadrilateral aligns with real Sobel edges & geometry sanity.
 */
function scoreCandidateQuad(quad, mag, maxMag, w, h) {
  if (!quad || !isValidQuad(quad, Math.min(w, h) * 0.08)) return -1;

  const area = Math.abs(signedPolygonArea(quad));
  const areaRatio = area / (w * h);
  if (areaRatio < 0.1 || areaRatio > 0.96) return -1;

  // Check interior angles (reject ultra-sharp slivers)
  for (let i = 0; i < 4; i++) {
    const prev = quad[(i + 3) % 4];
    const curr = quad[i];
    const next = quad[(i + 1) % 4];
    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
    if (len < 1e-3) return -1;
    const cosA = Math.min(1, Math.max(-1, (v1x * v2x + v1y * v2y) / len));
    const angleDeg = (Math.acos(cosA) * 180) / Math.PI;
    if (angleDeg < 35 || angleDeg > 145) return -1;
  }

  // Sample average Sobel magnitude along each edge (checking +/- 2px perpendicular)
  const normMax = maxMag > 1e-3 ? maxMag : 1;
  let edgeStrengthSum = 0;
  let edgeSamples = 0;
  let strongEdgeHits = 0;

  for (let i = 0; i < 4; i++) {
    const p1 = quad[i];
    const p2 = quad[(i + 1) % 4];
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy);
    const nx = -dy / len;
    const ny = dx / len;
    const steps = Math.max(12, Math.round(len / 4));

    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const bx = p1.x + dx * t;
      const by = p1.y + dy * t;
      let localMax = 0;
      for (let off = -2; off <= 2; off++) {
        const px = Math.round(bx + nx * off);
        const py = Math.round(by + ny * off);
        if (px >= 1 && px < w - 1 && py >= 1 && py < h - 1) {
          const val = mag[py * w + px] / normMax;
          if (val > localMax) localMax = val;
        }
      }
      edgeStrengthSum += localMax;
      if (localMax > 0.14) strongEdgeHits++;
      edgeSamples++;
    }
  }

  const avgEdge = edgeSamples > 0 ? edgeStrengthSum / edgeSamples : 0;
  const hitRatio = edgeSamples > 0 ? strongEdgeHits / edgeSamples : 0;

  // Balanced score: reward crisp edge alignment, strong hit coverage, and realistic document area
  const areaScore = Math.min(1, areaRatio / 0.55);
  return avgEdge * 1.8 + hitRatio * 1.4 + areaScore * 0.55;
}

function medianOfSorted(arr) {
  if (!arr.length) return 0;
  const mid = arr.length >> 1;
  return arr.length % 2 === 0 ? (arr[mid - 1] + arr[mid]) / 2 : arr[mid];
}

/**
 * Automatically detects the 4 corners of a document / receipt in a photo.
 * Uses multi-strategy pure Canvas computer vision:
 *   1. Border-sampled background color distance segmentation + morphological clean + convex hull max-quad
 *   2. Bright-paper luminance Otsu segmentation + morphological clean + convex hull max-quad
 *   3. Adaptive Sobel edge component + convex hull max-quad
 * Falls back cleanly to a subtle inset rectangle if the image contrast is too low.
 */
export function detectDocumentBorder(sourceCanvas) {
  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;

  const maxDetectDim = 420;
  const scale = Math.min(1, maxDetectDim / Math.max(srcW, srcH));
  const w = Math.max(32, Math.round(srcW * scale));
  const h = Math.max(32, Math.round(srcH * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sourceCanvas, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h).data;
  const count = w * h;
  const gray = new Float32Array(count);

  // Extract grayscale and collect outer border pixels to estimate table/background color
  const borderR = [];
  const borderG = [];
  const borderB = [];
  const marginX = Math.max(2, Math.round(w * 0.04));
  const marginY = Math.max(2, Math.round(h * 0.04));

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      const r = imgData[p];
      const g = imgData[p + 1];
      const b = imgData[p + 2];
      gray[idx] = 0.299 * r + 0.587 * g + 0.114 * b;

      if (x < marginX || x >= w - marginX || y < marginY || y >= h - marginY) {
        if ((x + y) % 2 === 0) {
          borderR.push(r);
          borderG.push(g);
          borderB.push(b);
        }
      }
    }
  }

  borderR.sort((a, b) => a - b);
  borderG.sort((a, b) => a - b);
  borderB.sort((a, b) => a - b);
  const bgR = medianOfSorted(borderR);
  const bgG = medianOfSorted(borderG);
  const bgB = medianOfSorted(borderB);

  const blurred = gaussianBlur3x3(gray, w, h);
  const { mag, maxMag } = computeSobelMagnitude(blurred, w, h);

  const candidates = [];

  // Strategy 1: Color & luminance distance from border-sampled background
  const distVals = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const p = i * 4;
    const dr = imgData[p] - bgR;
    const dg = imgData[p + 1] - bgG;
    const db = imgData[p + 2] - bgB;
    distVals[i] = Math.min(255, Math.sqrt(0.3 * dr * dr + 0.59 * dg * dg + 0.11 * db * db));
  }
  const distOtsu = Math.max(24, computeOtsuThreshold(distVals, 255));
  let maskColor = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    maskColor[i] = distVals[i] > distOtsu ? 1 : 0;
  }
  maskColor = morphDilate(morphErode(maskColor, w, h), w, h);
  const compColor = findLargestComponentBoundary(maskColor, w, h, 0.08);
  if (compColor) {
    const hull = convexHull(compColor.boundary);
    const quad = maxAreaQuadFromHull(hull);
    const score = scoreCandidateQuad(quad, mag, maxMag, w, h);
    if (score > 0) candidates.push({ quad, score, method: 'color-segment' });
  }

  // Strategy 2: Bright-paper luminance Otsu threshold
  const lumOtsu = computeOtsuThreshold(blurred, 255);
  const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;
  let maskLum = new Uint8Array(count);
  const detectBright = bgLum < 195;
  for (let i = 0; i < count; i++) {
    maskLum[i] = detectBright ? (blurred[i] > lumOtsu ? 1 : 0) : blurred[i] < lumOtsu ? 1 : 0;
  }
  maskLum = morphDilate(morphErode(maskLum, w, h), w, h);
  const compLum = findLargestComponentBoundary(maskLum, w, h, 0.08);
  if (compLum) {
    const hull = convexHull(compLum.boundary);
    const quad = maxAreaQuadFromHull(hull);
    const score = scoreCandidateQuad(quad, mag, maxMag, w, h);
    if (score > 0) candidates.push({ quad, score, method: 'luminance-otsu' });
  }

  // Strategy 3: Strong Sobel edge connected component contour
  const edgeThreshold = Math.max(maxMag * 0.14, computeOtsuThreshold(mag, Math.max(1, maxMag)) * 0.85);
  let maskEdge = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    maskEdge[i] = mag[i] > edgeThreshold ? 1 : 0;
  }
  // Connect slightly broken edge segments via dilation
  maskEdge = morphDilate(maskEdge, w, h);

  // Collect strong edge hull points across dominant region via bounding flood or all interior edge points
  const edgePts = [];
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      if (maskEdge[y * w + x]) edgePts.push({ x, y });
    }
  }
  if (edgePts.length > 60 && edgePts.length < count * 0.45) {
    const hull = convexHull(edgePts);
    const quad = maxAreaQuadFromHull(hull);
    const score = scoreCandidateQuad(quad, mag, maxMag, w, h);
    if (score > 0) candidates.push({ quad, score: score * 0.9, method: 'sobel-hull' });
  }

  // Pick highest scoring candidate
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];

  if (best && best.score >= 0.72) {
    const invScale = 1 / scale;
    const mapped = best.quad.map((p) => ({
      x: Math.min(srcW, Math.max(0, p.x * invScale)),
      y: Math.min(srcH, Math.max(0, p.y * invScale)),
    }));
    return {
      corners: orderCorners(mapped),
      confidence: Math.min(1, best.score / 2.2),
      detected: true,
      method: best.method,
    };
  }

  // Clean fallback: slightly inset rectangle
  return {
    corners: getDefaultCorners(srcW, srcH, 0.06),
    confidence: 0,
    detected: false,
    method: 'fallback',
  };
}
