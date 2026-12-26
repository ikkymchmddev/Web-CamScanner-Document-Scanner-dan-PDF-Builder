# Web CamScanner (Document Scanner & PDF Builder)

Aplikasi web pemindai dokumen berbasis **React (Vite) + Tailwind CSS** yang berjalan **100% di sisi klien (client-side)** — tanpa backend, tanpa API key, dan siap di-deploy ke Vercel. Seluruh foto dokumen diproses langsung di browser perangkat Anda untuk menjaga privasi.

## Fitur Utama

- **Input Gambar (Kamera HP & File):** Drag-and-drop atau unggah `JPG`, `PNG`, `WEBP` (maks. 20 MB), tombol **Ambil Foto Kamera** (`capture="environment"`), serta tombol **Muat Contoh Kertas/Struk** (dan contoh Invoice) untuk demo instan.
- **Crop & Koreksi Perspektif (4-Point Crop):**
  - Editor quadrilateral 4 titik interaktif (mendukung mouse, touchscreen HP, dan arrow keys).
  - **Loupe / kaca pembesar presisi** otomatis saat menarik sudut.
  - **Auto-Detect Border** berbasis Canvas API (segmentasi latar + Otsu + Sobel + convex hull quad) dengan fallback aman.
  - **Perspective Warp (Homography 8-DOF)** murni via Canvas API dengan interpolasi bilinear (tanpa ketergantungan WASM besar, cepat & offline-safe).
- **Filter Dokumen Ala Scanner:**
  - **Original**, **Magic Scan** (perataan bayangan + kontras + unsharp mask), **Black & White** (Sauvola Adaptive Thresholding), dan **Grayscale**.
  - Slider real-time **Brightness**, **Contrast**, serta **Rotasi 90° kiri/kanan**.
- **Manajemen Multi-Halaman & Export PDF:**
  - Tambah banyak halaman, urutkan naik/turun, edit ulang crop/filter, scan ulang, hapus halaman, dan pratinjau penuh.
  - **Export PDF** (`jsPDF`, lazy-loaded) dengan pilihan ukuran **A4**, **Letter**, atau **Fit-to-Image**, margin opsional, serta **Download PNG** per halaman.
- **OCR Opsional (`Tesseract.js`):**
  - Dimuat secara lazy (*on-demand*) hanya saat tombol **Ekstrak Teks (OCR)** diklik agar bundle awal tetap ringan.
  - Mendukung Bahasa Indonesia + Inggris, salin teks, atau unduh `.txt`.
- **UI/UX:** Mobile-first, **Dark / Light mode** persisten, alur kerja 3 langkah, indikator loading progresif, dan penanganan error file rusak/terlalu besar.

## Struktur Proyek

```text
├── index.html
├── package.json
├── tailwind.config.js
├── vercel.json
├── vite.config.js
└── src/
    ├── App.jsx
    ├── index.css
    ├── main.jsx
    ├── components/
    │   ├── CropEditor.jsx
    │   ├── FilterEditor.jsx
    │   ├── Header.jsx
    │   ├── LoadingOverlay.jsx
    │   ├── OcrModal.jsx
    │   ├── PageSorter.jsx
    │   ├── PreviewModal.jsx
    │   ├── Toast.jsx
    │   └── UploadStep.jsx
    └── utils/
        ├── filters.js
        ├── ocrService.js
        ├── pdfExporter.js
        ├── perspectiveWarp.js
        └── sampleDocument.js
```

## Menjalankan di Lokal

```bash
npm install
npm run dev
```

Buka URL yang tampil di terminal (biasanya `http://localhost:5173`).

Untuk membuat build produksi lokal:

```bash
npm run build
npm run preview
```

## Deploy ke Vercel

1. Push repositori proyek ini ke GitHub / GitLab / Bitbucket.
2. Buka [Vercel](https://vercel.com), klik **Add New → Project**, lalu pilih repositori Anda.
3. Vercel akan mendeteksi preset **Vite** secara otomatis:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. File `vercel.json` sudah disertakan untuk rewrite SPA (`/(.*)` → `/index.html`).
5. Klik **Deploy** — selesai!

> **Catatan OCR:** Fitur OCR menggunakan `Tesseract.js` dan membutuhkan koneksi internet saat pertama kali dijalankan untuk mengunduh model bahasa (`ind` / `eng`). Fitur scan, crop, filter, PNG, dan PDF berjalan 100% offline.
