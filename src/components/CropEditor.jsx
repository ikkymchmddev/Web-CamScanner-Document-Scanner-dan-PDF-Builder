import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Sparkles,
  RotateCcw,
  Maximize2,
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
  Crosshair,
  CheckCircle2,
} from 'lucide-react';
import {
  isValidQuad,
  getDefaultCorners,
  getFullCorners,
} from '../utils/perspectiveWarp';

const CORNER_LABELS = ['TL', 'TR', 'BR', 'BL'];
const CORNER_TITLES = ['Kiri Atas', 'Kanan Atas', 'Kanan Bawah', 'Kiri Bawah'];

/**
 * Computes a bilinearly interpolated point inside a quad for subtle grid guides.
 */
function bilinearPoint(corners, u, v) {
  const [tl, tr, br, bl] = corners;
  const topX = tl.x + (tr.x - tl.x) * u;
  const topY = tl.y + (tr.y - tl.y) * u;
  const botX = bl.x + (br.x - bl.x) * u;
  const botY = bl.y + (br.y - bl.y) * u;
  return {
    x: topX + (botX - topX) * v,
    y: topY + (botY - topY) * v,
  };
}

export default function CropEditor({
  sourceCanvas,
  fileName,
  corners,
  onCornersChange,
  detectionInfo,
  onAutoDetect,
  onApplyCrop,
  onChangeImage,
  onResetCorners,
}) {
  const containerRef = useRef(null);
  const loupeCanvasRef = useRef(null);
  const [displaySize, setDisplaySize] = useState({ width: 0, height: 0 });
  const [activeIndex, setActiveIndex] = useState(null);
  const [hoverIndex, setHoverIndex] = useState(null);

  const srcW = sourceCanvas?.width || 1;
  const srcH = sourceCanvas?.height || 1;

  // Measure fitted display dimensions cleanly while keeping aspect ratio intact
  const updateDisplaySize = useCallback(() => {
    const el = containerRef.current;
    if (!el || !sourceCanvas) return;

    const maxW = Math.max(220, el.clientWidth);
    const maxH = Math.max(260, Math.min(window.innerHeight * 0.58, 560));
    const scale = Math.min(maxW / srcW, maxH / srcH);
    setDisplaySize({
      width: Math.max(100, Math.round(srcW * scale)),
      height: Math.max(100, Math.round(srcH * scale)),
    });
  }, [sourceCanvas, srcW, srcH]);

  useEffect(() => {
    updateDisplaySize();
    const ro = new ResizeObserver(() => updateDisplaySize());
    if (containerRef.current) ro.observe(containerRef.current);
    window.addEventListener('resize', updateDisplaySize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateDisplaySize);
    };
  }, [updateDisplaySize]);

  // Draw the source image onto the display canvas whenever source or display size changes
  const previewCanvasRef = useRef(null);
  useEffect(() => {
    const c = previewCanvasRef.current;
    if (!c || !sourceCanvas || !displaySize.width || !displaySize.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(displaySize.width * dpr);
    c.height = Math.round(displaySize.height * dpr);
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceCanvas, 0, 0, displaySize.width, displaySize.height);
  }, [sourceCanvas, displaySize]);

  // Draw zoomed Loupe magnifier while dragging a corner handle
  useEffect(() => {
    if (activeIndex === null || !loupeCanvasRef.current || !sourceCanvas) return;
    const pt = corners[activeIndex];
    if (!pt) return;

    const size = 128;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const loupe = loupeCanvasRef.current;
    loupe.width = size * dpr;
    loupe.height = size * dpr;
    const ctx = loupe.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Zoom factor relative to displayed scale (roughly ~2.6x stronger than screen view)
    const displayScale = displaySize.width ? displaySize.width / srcW : 1;
    const zoomPerScreenPx = 2.6;
    const srcSampleSpan = size / (displayScale * zoomPerScreenPx);
    const halfSpan = srcSampleSpan / 2;

    // Dark backdrop for out-of-bounds areas when corner nears photo edge
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, size, size);

    const sx = pt.x - halfSpan;
    const sy = pt.y - halfSpan;

    // Clamp source rect safely and map destination offset
    const clipX0 = Math.max(0, sx);
    const clipY0 = Math.max(0, sy);
    const clipX1 = Math.min(srcW, sx + srcSampleSpan);
    const clipY1 = Math.min(srcH, sy + srcSampleSpan);

    const clipW = clipX1 - clipX0;
    const clipH = clipY1 - clipY0;

    if (clipW > 0 && clipH > 0) {
      const dx = ((clipX0 - sx) / srcSampleSpan) * size;
      const dy = ((clipY0 - sy) / srcSampleSpan) * size;
      const dw = (clipW / srcSampleSpan) * size;
      const dh = (clipH / srcSampleSpan) * size;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sourceCanvas, clipX0, clipY0, clipW, clipH, dx, dy, dw, dh);
    }

    // Precision crosshair centered at active corner
    const mid = size / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mid - 14, mid);
    ctx.lineTo(mid - 4, mid);
    ctx.moveTo(mid + 4, mid);
    ctx.lineTo(mid + 14, mid);
    ctx.moveTo(mid, mid - 14);
    ctx.lineTo(mid, mid - 4);
    ctx.moveTo(mid, mid + 4);
    ctx.lineTo(mid, mid + 14);
    ctx.stroke();

    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mid - 14, mid);
    ctx.lineTo(mid - 4, mid);
    ctx.moveTo(mid + 4, mid);
    ctx.lineTo(mid + 14, mid);
    ctx.moveTo(mid, mid - 14);
    ctx.lineTo(mid, mid - 4);
    ctx.moveTo(mid, mid + 4);
    ctx.lineTo(mid, mid + 14);
    ctx.stroke();

    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.arc(mid, mid, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }, [activeIndex, corners, sourceCanvas, displaySize.width, srcW, srcH]);

  const valid = isValidQuad(corners, Math.max(12, Math.min(srcW, srcH) * 0.03));
  const scaleX = displaySize.width / srcW;
  const scaleY = displaySize.height / srcH;

  const toDisp = (pt) => ({ x: pt.x * scaleX, y: pt.y * scaleY });
  const toSrcFromClient = (clientX, clientY) => {
    const rect = previewCanvasRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const x = ((clientX - rect.left) / rect.width) * srcW;
    const y = ((clientY - rect.top) / rect.height) * srcH;
    return {
      x: Math.min(srcW, Math.max(0, x)),
      y: Math.min(srcH, Math.max(0, y)),
    };
  };

  const handlePointerDown = (index, e) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveIndex(index);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (activeIndex === null) return;
    e.preventDefault();
    const nextPt = toSrcFromClient(e.clientX, e.clientY);
    if (!nextPt) return;

    const updated = corners.map((c, idx) => (idx === activeIndex ? nextPt : c));
    onCornersChange(updated);
  };

  const handlePointerUp = () => {
    if (activeIndex !== null) {
      setActiveIndex(null);
    }
  };

  const handleKeyNudge = (index, e) => {
    const step = e.shiftKey ? 15 : 4;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;

    e.preventDefault();
    const updated = corners.map((c, idx) =>
      idx === index
        ? {
            x: Math.min(srcW, Math.max(0, c.x + dx)),
            y: Math.min(srcH, Math.max(0, c.y + dy)),
          }
        : c
    );
    onCornersChange(updated);
  };

  const dispCorners = corners.map(toDisp);
  const polyPoints = dispCorners.map((p) => `${p.x},${p.y}`).join(' ');
  const strokeColor = valid ? '#3b82f6' : '#ef4444';

  // Smart Loupe positioning so finger/mouse never covers the magnified corner
  let loupeStyle = {};
  if (activeIndex !== null && displaySize.width > 0) {
    const pt = dispCorners[activeIndex];
    const loupeSize = 128;
    const offset = 36;
    const placeRight = pt.x < displaySize.width * 0.5;
    const placeBelow = pt.y < loupeSize + offset + 12;

    const left = Math.min(
      Math.max(8, placeRight ? pt.x + offset : pt.x - loupeSize - offset),
      Math.max(8, displaySize.width - loupeSize - 8)
    );
    const top = Math.min(
      Math.max(8, placeBelow ? pt.y + offset : pt.y - loupeSize - offset),
      Math.max(8, displaySize.height - loupeSize - 8)
    );
    loupeStyle = { left: `${left}px`, top: `${top}px` };
  }

  return (
    <div className="max-w-5xl mx-auto animate-fadeIn">
      {/* Top Toolbar */}
      <div className="card p-3 sm:p-4 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Sesuaikan 4 Sudut Dokumen
            </h2>
            {detectionInfo?.detected ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70">
                <CheckCircle2 className="w-3 h-3" />
                Auto-Detected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <Crosshair className="w-3 h-3" />
                Mode Manual
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {fileName} • {srcW} × {srcH} px — Tarik lingkaran sudut hingga pas di tepi kertas
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button type="button" onClick={onAutoDetect} className="btn-secondary py-2 px-3 text-xs">
            <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            Auto-Detect Border
          </button>
          <button
            type="button"
            onClick={() => onCornersChange(getFullCorners(srcW, srcH))}
            className="btn-secondary py-2 px-3 text-xs"
            title="Pilih seluruh gambar"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Pilih Semua
          </button>
          <button
            type="button"
            onClick={
              onResetCorners ||
              (() => onCornersChange(getDefaultCorners(srcW, srcH, 0.06)))
            }
            className="btn-ghost py-2 px-2.5 text-xs"
            title="Reset posisi sudut"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Warning when quad is invalid / self-intersecting */}
      {!valid && (
        <div
          className="mb-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs sm:text-sm flex items-center gap-2"
          role="alert"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>
            Sudut saling menyilang atau terlalu kecil. Rapikan posisi 4 titik agar membentuk segi
            empat cembung.
          </span>
        </div>
      )}

      {/* Interactive Crop Canvas Area */}
      <div className="card p-3 sm:p-5 bg-slate-900/5 dark:bg-slate-950/80">
        <div
          ref={containerRef}
          className="relative w-full flex items-center justify-center min-h-[260px] select-none"
        >
          {displaySize.width > 0 && (
            <div
              className="relative rounded-lg overflow-visible shadow-xl ring-1 ring-black/10 dark:ring-white/10"
              style={{
                width: `${displaySize.width}px`,
                height: `${displaySize.height}px`,
                touchAction: 'none',
              }}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              {/* Source Image Canvas */}
              <canvas
                ref={previewCanvasRef}
                className="block w-full h-full rounded-lg"
                style={{ width: displaySize.width, height: displaySize.height }}
              />

              {/* SVG Mask + Quad Overlay + Grid Guides */}
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
                viewBox={`0 0 ${displaySize.width} ${displaySize.height}`}
              >
                <defs>
                  <mask id="wcs-crop-mask">
                    <rect width={displaySize.width} height={displaySize.height} fill="white" />
                    <polygon points={polyPoints} fill="black" />
                  </mask>
                </defs>

                {/* Dim area outside selected document */}
                <rect
                  width={displaySize.width}
                  height={displaySize.height}
                  fill="rgba(15, 23, 42, 0.56)"
                  mask="url(#wcs-crop-mask)"
                  rx="8"
                />

                {/* Subtle bilinear perspective rule-of-thirds guides */}
                {valid &&
                  [1 / 3, 2 / 3].map((t) => {
                    const v1 = toDisp(bilinearPoint(corners, t, 0));
                    const v2 = toDisp(bilinearPoint(corners, t, 1));
                    const h1 = toDisp(bilinearPoint(corners, 0, t));
                    const h2 = toDisp(bilinearPoint(corners, 1, t));
                    return (
                      <g key={t} stroke="rgba(255,255,255,0.42)" strokeWidth="1" strokeDasharray="4 4">
                        <line x1={v1.x} y1={v1.y} x2={v2.x} y2={v2.y} />
                        <line x1={h1.x} y1={h1.y} x2={h2.x} y2={h2.y} />
                      </g>
                    );
                  })}

                {/* Outer polygon outline */}
                <polygon
                  points={polyPoints}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="2.5"
                  strokeDasharray={valid ? undefined : '7 5'}
                  strokeLinejoin="round"
                />

                {/* Subtle crisp inner edge for dark background visibility */}
                <polygon
                  points={polyPoints}
                  fill="none"
                  stroke="rgba(255,255,255,0.65)"
                  strokeWidth="1"
                  strokeLinejoin="round"
                />
              </svg>

              {/* Draggable 4-Corner Handles (large touch target >= 48px) */}
              {dispCorners.map((pt, idx) => {
                const isActive = activeIndex === idx;
                const isHover = hoverIndex === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Sudut ${CORNER_TITLES[idx]} (${CORNER_LABELS[idx]})`}
                    onPointerDown={(e) => handlePointerDown(idx, e)}
                    onPointerEnter={() => setHoverIndex(idx)}
                    onPointerLeave={() => setHoverIndex(null)}
                    onKeyDown={(e) => handleKeyNudge(idx, e)}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white z-20"
                    style={{ left: `${pt.x}px`, top: `${pt.y}px` }}
                  >
                    <span
                      className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center border-[3px] shadow-md transition-transform duration-100 ${
                        valid
                          ? 'bg-blue-600/90 border-white'
                          : 'bg-rose-600/90 border-white'
                      } ${isActive ? 'scale-125 ring-4 ring-blue-400/50' : isHover ? 'scale-110' : ''}`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    </span>
                    <span className="absolute -bottom-3.5 px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wider bg-slate-900/80 text-white shadow pointer-events-none">
                      {CORNER_LABELS[idx]}
                    </span>
                  </button>
                );
              })}

              {/* Precision Floating Loupe Magnifier while dragging */}
              {activeIndex !== null && (
                <div
                  className="absolute z-30 pointer-events-none animate-fadeIn"
                  style={loupeStyle}
                >
                  <div className="relative w-32 h-32 rounded-full overflow-hidden border-[3px] border-white shadow-2xl ring-2 ring-blue-600 bg-slate-900">
                    <canvas ref={loupeCanvasRef} className="w-full h-full block" />
                  </div>
                  <div className="mt-1 flex justify-center">
                    <span className="px-2 py-0.5 rounded-full bg-slate-900/90 text-white text-[10px] font-semibold tracking-wide shadow">
                      {CORNER_TITLES[activeIndex]} ({Math.round(corners[activeIndex].x)},{' '}
                      {Math.round(corners[activeIndex].y)})
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Helpful Tip */}
        <p className="mt-4 text-center text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
          Tips: Saat menarik salah satu titik sudut, <span className="font-semibold">kaca pembesar (loupe)</span>{' '}
          muncul otomatis untuk membantu penempatan sudut kertas secara presisi.
        </p>
      </div>

      {/* Bottom Action Bar */}
      <div className="mt-4 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <button type="button" onClick={onChangeImage} className="btn-secondary py-2.5 px-4">
          <ArrowLeft className="w-4 h-4" />
          Ganti Foto
        </button>

        <button
          type="button"
          disabled={!valid}
          onClick={onApplyCrop}
          className="btn-primary py-3 px-6 text-sm sm:text-base"
        >
          Terapkan Crop &amp; Lanjut ke Filter
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
