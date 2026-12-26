/**
 * Procedural demo document generator.
 * Creates realistic skewed camera-like photos of an Indonesian receipt or invoice on a textured desk
 * so visitors/recruiters can immediately test Auto-Detect Border, 4-Point Crop, Filters, PDF Export & OCR.
 */

import { computeHomography } from './perspectiveWarp';

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Draws a crisp flat receipt document canvas for projection onto a desk.
 */
function buildReceiptCanvas() {
  const w = 700;
  const h = 1020;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Warm off-white thermal paper base
  ctx.fillStyle = '#faf7f0';
  ctx.fillRect(0, 0, w, h);

  // Subtle paper speckle noise
  for (let i = 0; i < 4000; i++) {
    const nx = (i * 97) % w;
    const ny = (i * 223 + Math.floor(i / 7)) % h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(120,110,90,0.035)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(nx, ny, 2, 2);
  }

  // Slight horizontal crease line in middle of receipt
  const crease = ctx.createLinearGradient(0, 500, 0, 530);
  crease.addColorStop(0, 'rgba(0,0,0,0)');
  crease.addColorStop(0.45, 'rgba(0,0,0,0.055)');
  crease.addColorStop(0.55, 'rgba(255,255,255,0.08)');
  crease.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = crease;
  ctx.fillRect(0, 500, w, 30);

  // Top brand badge
  ctx.fillStyle = '#1d4ed8';
  drawRoundedRect(ctx, w / 2 - 42, 46, 84, 52, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KN', w / 2, 82);

  // Store Header
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText('KOPI NUSANTARA', w / 2, 146);

  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillStyle = '#374151';
  ctx.fillText('ROASTERY & BAKERY BANDUNG', w / 2, 178);

  ctx.font = '18px "Courier New", monospace';
  ctx.fillStyle = '#4b5563';
  ctx.fillText('Jl. Dago Pakar Barat No. 18, Bandung', w / 2, 208);
  ctx.fillText('Telp: (022) 250-8891 | NPWP: 09.112.441.8', w / 2, 234);

  // Dashed divider
  const drawDivider = (y) => {
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(46, y);
    ctx.lineTo(w - 46, y);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  drawDivider(262);

  // Receipt Meta
  ctx.textAlign = 'left';
  ctx.font = 'bold 19px "Courier New", monospace';
  ctx.fillStyle = '#1f2937';
  ctx.fillText('No. Struk : INV-2026-0418', 48, 298);
  ctx.fillText('Tanggal   : 27/12/2026 09:42', 48, 326);
  ctx.fillText('Kasir     : Raka Pratama', 48, 354);
  ctx.fillText('Meja      : Dine In #07', 48, 382);

  drawDivider(404);

  // Line Items
  const items = [
    ['2x', 'Es Kopi Susu Gula Aren', '56.000'],
    ['1x', 'V60 Single Origin Gayo', '38.000'],
    ['2x', 'Almond Croissant Butter', '64.000'],
    ['1x', 'Matcha Latte Oat Milk', '42.000'],
    ['1x', 'Banana Bread Slice', '25.000'],
  ];

  ctx.font = 'bold 19px "Courier New", monospace';
  ctx.fillStyle = '#111827';
  ctx.fillText('QTY ITEM', 48, 442);
  ctx.textAlign = 'right';
  ctx.fillText('HARGA (RP)', w - 48, 442);

  let y = 486;
  ctx.font = '20px "Courier New", monospace';
  for (const [qty, name, price] of items) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111827';
    ctx.fillText(`${qty}  ${name}`, 48, y);
    ctx.textAlign = 'right';
    ctx.fillText(price, w - 48, y);
    y += 42;
  }

  drawDivider(702);

  // Totals
  const totals = [
    ['Subtotal', '225.000', false],
    ['Diskon Member (10%)', '-22.500', false],
    ['PPN 11%', '22.275', false],
  ];
  y = 740;
  ctx.font = '20px "Courier New", monospace';
  for (const [label, val] of totals) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#374151';
    ctx.fillText(label, 48, y);
    ctx.textAlign = 'right';
    ctx.fillText(`Rp ${val}`, w - 48, y);
    y += 34;
  }

  drawDivider(836);

  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('TOTAL BAYAR', 48, 882);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#1d4ed8';
  ctx.fillText('Rp 224.775', w - 48, 882);

  ctx.font = '18px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#374151';
  ctx.fillText('Pembayaran: QRIS (LUNAS)', 48, 916);

  // Crisp barcode
  const bxStart = 170;
  const barWidth = 360;
  ctx.fillStyle = '#111827';
  let bx = bxStart;
  let seed = 42;
  while (bx < bxStart + barWidth) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const bw = 2 + (seed % 5);
    const gap = 2 + ((seed >> 4) % 4);
    if (bx + bw <= bxStart + barWidth) {
      ctx.fillRect(bx, 938, bw, 36);
    }
    bx += bw + gap;
  }

  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#374151';
  ctx.fillText('Terima kasih atas kunjungan Anda!', w / 2, 998);

  return c;
}

/**
 * Draws a crisp flat A4-style Invoice / Memo canvas for alternate sample.
 */
function buildInvoiceCanvas() {
  const w = 780;
  const h = 1040;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#fcfcfd';
  ctx.fillRect(0, 0, w, h);

  // Top accent bar
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, 14);
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(0, 14, w, 5);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText('INVOICE', 56, 86);

  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillStyle = '#2563eb';
  ctx.fillText('#INV-WEB-2026-119', 56, 114);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 21px Arial, sans-serif';
  ctx.fillText('PT Karya Digital Mandiri', w - 56, 80);
  ctx.font = '16px Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('Jl. Jenderal Sudirman Kav. 52', w - 56, 105);
  ctx.fillText('Jakarta Selatan 12190', w - 56, 128);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(56, 162);
  ctx.lineTo(w - 56, 162);
  ctx.stroke();

  // Bill To
  ctx.textAlign = 'left';
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText('DITAGIHKAN KEPADA', 56, 206);
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('CV Sinar Harapan Teknologi', 56, 236);
  ctx.font = '17px Arial, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText('Attn: Bapak Hendra Wijaya', 56, 264);
  ctx.fillText('Bandung, Jawa Barat', 56, 289);

  ctx.textAlign = 'right';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText('TANGGAL TERBIT', w - 56, 206);
  ctx.font = '18px Arial, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('27 Desember 2026', w - 56, 234);
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText('JATUH TEMPO', w - 56, 266);
  ctx.font = '18px Arial, sans-serif';
  ctx.fillStyle = '#b91c1c';
  ctx.fillText('10 Januari 2027', w - 56, 294);

  // Table header
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(56, 344, w - 112, 46);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('DESKRIPSI LAYANAN', 76, 373);
  ctx.textAlign = 'right';
  ctx.fillText('JUMLAH', w - 76, 373);

  const rows = [
    ['Pengembangan Aplikasi Web Scanner', 'Rp 12.500.000'],
    ['Integrasi UI/UX Responsif Mobile', 'Rp 4.500.000'],
    ['Optimasi Build & Deployment Vercel', 'Rp 2.000.000'],
    ['Dokumentasi Teknis & Pengujian QA', 'Rp 1.500.000'],
  ];

  let ry = 436;
  rows.forEach(([desc, amt], idx) => {
    if (idx % 2 === 1) {
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(56, ry - 30, w - 112, 54);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = '18px Arial, sans-serif';
    ctx.fillText(desc, 76, ry + 3);
    ctx.textAlign = 'right';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillText(amt, w - 76, ry + 3);
    ry += 56;
  });

  // Total Box
  ctx.fillStyle = '#eff6ff';
  drawRoundedRect(ctx, w - 340, 690, 284, 96, 10);
  ctx.fill();
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1e3a8a';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('TOTAL TAGIHAN', w - 318, 725);
  ctx.fillStyle = '#1d4ed8';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText('Rp 20.500.000', w - 318, 766);

  // Stamp
  ctx.save();
  ctx.translate(185, 860);
  ctx.rotate(-0.18);
  ctx.strokeStyle = '#16a34a';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, -95, -34, 190, 68, 10);
  ctx.stroke();
  ctx.fillStyle = '#16a34a';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VERIFIED', 0, 10);
  ctx.restore();

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748b';
  ctx.font = '15px Arial, sans-serif';
  ctx.fillText('Pembayaran dapat ditransfer ke Bank Mandiri No. 124-00-0987654-3', w / 2, 976);
  ctx.fillText('Dokumen contoh dibuat secara lokal di browser untuk pengujian Web CamScanner', w / 2, 1002);

  return c;
}

/**
 * Projects a flat document canvas onto a realistic wooden or slate desk using exact inverse homography
 * with subtle cast shadow and diagonal ambient lighting gradient.
 */
function projectDocumentOntoDesk(docCanvas, destQuad, deskTheme = 'wood') {
  const outW = 1280;
  const outH = 960;
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  // 1. Background desk texture
  if (deskTheme === 'wood') {
    const baseGrad = ctx.createLinearGradient(0, 0, outW, outH);
    baseGrad.addColorStop(0, '#5a3d2b');
    baseGrad.addColorStop(0.5, '#472f21');
    baseGrad.addColorStop(1, '#2f1e14');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, outW, outH);

    // Subtle wood grain planks
    for (let y = 0; y < outH; y += 3) {
      const wave = Math.sin(y * 0.04) * 0.5 + 0.5;
      ctx.fillStyle = `rgba(255, 220, 180, ${0.015 + wave * 0.025})`;
      ctx.fillRect(0, y, outW, 2);
    }
    ctx.strokeStyle = 'rgba(20, 10, 5, 0.25)';
    ctx.lineWidth = 2;
    for (let py = 180; py < outH; py += 200) {
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(outW, py);
      ctx.stroke();
    }
  } else {
    const slateGrad = ctx.createLinearGradient(0, 0, outW, outH);
    slateGrad.addColorStop(0, '#334155');
    slateGrad.addColorStop(0.5, '#1e293b');
    slateGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = slateGrad;
    ctx.fillRect(0, 0, outW, outH);
  }

  // 2. Soft drop shadow beneath the paper
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetX = 14;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#e5e7eb';
  ctx.beginPath();
  ctx.moveTo(destQuad[0].x, destQuad[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(destQuad[i].x, destQuad[i].y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 3. Inverse-map destination quad pixels directly from flat document canvas (exact perspective!)
  const deskImg = ctx.getImageData(0, 0, outW, outH);
  const dst = deskImg.data;

  const docW = docCanvas.width;
  const docH = docCanvas.height;
  const docCtx = docCanvas.getContext('2d', { willReadFrequently: true });
  const src = docCtx.getImageData(0, 0, docW, docH).data;

  const docCorners = [
    { x: 0, y: 0 },
    { x: docW - 1, y: 0 },
    { x: docW - 1, y: docH - 1 },
    { x: 0, y: docH - 1 },
  ];

  // Homography mapping desk (x, y) -> doc (u, v)
  const H = computeHomography(destQuad, docCorners);
  const [h0, h1, h2, h3, h4, h5, h6, h7] = H;

  const minX = Math.max(0, Math.floor(Math.min(...destQuad.map((p) => p.x))));
  const maxX = Math.min(outW - 1, Math.ceil(Math.max(...destQuad.map((p) => p.x))));
  const minY = Math.max(0, Math.floor(Math.min(...destQuad.map((p) => p.y))));
  const maxY = Math.min(outH - 1, Math.ceil(Math.max(...destQuad.map((p) => p.y))));

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const denom = h6 * x + h7 * y + 1;
      const sx = (h0 * x + h1 * y + h2) / denom;
      const sy = (h3 * x + h4 * y + h5) / denom;

      if (sx < 0 || sx >= docW - 1 || sy < 0 || sy >= docH - 1) continue;

      const x0 = sx | 0;
      const y0 = sy | 0;
      const fx = sx - x0;
      const fy = sy - y0;
      const ifx = 1 - fx;
      const ify = 1 - fy;

      const i00 = (y0 * docW + x0) * 4;
      const i10 = (y0 * docW + x0 + 1) * 4;
      const i01 = ((y0 + 1) * docW + x0) * 4;
      const i11 = ((y0 + 1) * docW + x0 + 1) * 4;

      const w00 = ifx * ify;
      const w10 = fx * ify;
      const w01 = ifx * fy;
      const w11 = fx * fy;

      // Subtle diagonal phone-shadow lighting gradient so Magic Scan & B&W filters really shine!
      const nx = x / outW;
      const ny = y / outH;
      const light = 1.0 - 0.16 * (nx * 0.7 + ny * 0.55) + 0.04 * (1 - ny);

      const dIdx = (y * outW + x) * 4;
      dst[dIdx] = Math.min(255, (src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11) * light);
      dst[dIdx + 1] = Math.min(
        255,
        (src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11) * (light * 0.985)
      );
      dst[dIdx + 2] = Math.min(
        255,
        (src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11) * (light * 0.95)
      );
      dst[dIdx + 3] = 255;
    }
  }

  ctx.putImageData(deskImg, 0, 0);
  return canvas;
}

/**
 * Generates a ready-to-load sample document image data URL.
 * @param {'receipt'|'invoice'} kind
 */
export function generateSampleDocument(kind = 'receipt') {
  if (kind === 'invoice') {
    const docCanvas = buildInvoiceCanvas();
    const quad = [
      { x: 325, y: 112 },
      { x: 896, y: 82 },
      { x: 998, y: 842 },
      { x: 266, y: 874 },
    ];
    const desk = projectDocumentOntoDesk(docCanvas, quad, 'slate');
    return {
      name: 'Contoh-Invoice-Proyek.jpg',
      dataUrl: desk.toDataURL('image/jpeg', 0.93),
    };
  }

  const docCanvas = buildReceiptCanvas();
  const quad = [
    { x: 405, y: 108 },
    { x: 848, y: 86 },
    { x: 942, y: 844 },
    { x: 332, y: 878 },
  ];
  const desk = projectDocumentOntoDesk(docCanvas, quad, 'wood');
  return {
    name: 'Contoh-Struk-Kopi.jpg',
    dataUrl: desk.toDataURL('image/jpeg', 0.93),
  };
}
