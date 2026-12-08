# BerkasLokal

**BerkasLokal** adalah aplikasi web alat dokumen (PDF, gambar, teks, dan ZIP) yang memproses seluruh file **langsung di browser pengguna**. File tidak pernah diunggah ke server, tanpa akun, tanpa pelacakan isi berkas, dan tanpa database.

## Prinsip Privasi

- **100% di sisi klien:** Pembacaan dan pengolahan file dijalankan di memori tab browser (menggunakan Web Worker dan Canvas browser).
- **Tanpa backend penyimpan file:** Tidak ada route API yang menerima unggahan berkas.
- **Pembersihan tautan lokal:** Object URL sementara otomatis dicabut setelah proses unduh.
- **Batasan jujur:** File besar bergantung pada RAM perangkat (peringatan muncul di atas ~100 MB), PDF terenkripsi/ber-sandi ditolak dengan pesan jelas, dan konversi DOCX ke PDF bersifat penyederhanaan (bukan pengganti Microsoft Word/LibreOffice).

---

## Fitur Lengkap (16 Alat)

### PDF
- **Gabung PDF** — Satukan beberapa file PDF dan atur urutannya.
- **Pisah PDF** — Pecah per halaman, ekstrak rentang tertentu (mis. `1-3, 5`), atau simpan per kelompok.
- **Kompres PDF**
  - *Mode Ringan:* Membuang metadata dan menyimpan ulang struktur PDF (teks tetap bisa diseleksi).
  - *Mode Kuat:* Merender ulang tiap halaman ke JPEG dengan pengaturan DPI dan kualitas.
- **Atur halaman** — Urutkan ulang, putar per halaman atau putar semua `+90°` sekaligus, dan hapus halaman.
- **Nomor halaman** — Tambahkan nomor halaman di kiri, tengah, atau kanan bawah.
- **Watermark** — Tambahkan cap teks miring di tengah halaman dengan pengaturan ukuran dan opasitas.
- **Hapus metadata PDF** — Menghapus judul, penulis, subjek, dan kata kunci dari dokumen PDF.

### Konversi
- **Gambar ke PDF** — Ubah satu atau banyak gambar (JPG, PNG, WebP, GIF) menjadi satu PDF atau satu PDF per gambar (ukuran asli atau pas A4).
- **DOCX ke PDF** — Ubah `.docx` ke PDF secara lokal dengan tata letak yang disederhanakan.
- **Teks ke PDF** — Ubah file `.txt` / `.md` atau teks yang diketik langsung (mendukung `# Judul` dan `- Daftar`) menjadi PDF A4/Letter.
- **PDF ke gambar** — Render halaman PDF pilihan ke JPG atau PNG (72 / 144 / 216 DPI).
- **Ekstrak teks** — Ambil teks dari PDF berbasis teks dengan pratinjau langsung, tombol **Salin teks**, dan unduh `.txt`.

### Gambar
- **Kompres gambar** — Kompres JPG, PNG, dan WebP, atur kualitas, ubah dimensi piksel (lebar/tinggi otomatis terisi dari gambar yang dijatuhkan, kunci rasio aspek, persen dari asli, atau batas sisi terpanjang), dan hapus metadata EXIF (lokasi & kamera).

### ZIP
- **Buat ZIP** — Kemas banyak file menjadi arsip ZIP dengan level kompresi 0–9.
- **Ekstrak ZIP** — Lihat daftar isi dan ukuran berkas di dalam ZIP, lalu unduh satu per satu atau semuanya.
- **Kompres ZIP** — Kemas ulang arsip ZIP pada level lebih tinggi, dengan opsi mengompres ulang gambar di dalamnya (dimensi gambar terbesar terdeteksi otomatis sebagai nilai awal batas sisi).

---

## Tech Stack

- **Framework:** Next.js 16 (App Router + Turbopack)
- **Bahasa & Styling:** TypeScript, Tailwind CSS v4
- **Pemrosesan Klien:**
  - `pdf-lib` — Susun, gabung, pisah, atur halaman, watermark, teks ke PDF
  - `pdfjs-dist` — Render halaman PDF ke gambar, kompres mode kuat, ekstrak teks (worker disalin ke `public/pdf.worker.min.mjs` saat `predev`/`prebuild`)
  - `fflate` — Buat, baca, dan kemas ulang ZIP
  - `mammoth` — Ekstrak struktur DOCX di browser
  - `OffscreenCanvas` / `createImageBitmap` + Web Worker — Kompres & ubah ukuran gambar tanpa memblokir UI
- **Pengujian:** Vitest

---

## Menjalankan di Lokal

Pastikan Node.js 20+ sudah terpasang.

```bash
# 1. Pasang dependensi
npm install

# 2. Jalankan mode pengembangan (otomatis menyalin worker pdfjs)
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser.

Perintah pemeriksaan lainnya:

```bash
# Jalankan unit test (Vitest)
npm test

# Jalankan ESLint
npm run lint

# Build produksi & jalankan server produksi
npm run build
npm run start
```

---

## Langkah Deploy dari GitHub

Aplikasi ini tidak membutuhkan **environment variables**, **API keys**, ataupun **database**.

### Opsi 1: Vercel (Direkomendasikan)

1. Push repositori proyek ini ke **GitHub** (`main`).
2. Masuk ke [vercel.com](https://vercel.com) menggunakan akun GitHub.
3. Klik **Add New... → Project**, lalu pilih repositori GitHub proyek ini.
4. Pastikan pengaturan build default Next.js terdeteksi:
   - **Framework Preset:** `Next.js`
   - **Build Command:** `npm run build` *(otomatis menjalankan `prebuild` untuk menyalin `public/pdf.worker.min.mjs`)*
   - **Output Directory:** biarkan default (`.next`)
   - **Environment Variables:** tidak perlu diisi apa pun.
5. Klik **Deploy** dan tunggu proses build selesai.

### Opsi 2: Netlify

1. Masuk ke [netlify.com](https://netlify.com) dan pilih **Add new site → Import an existing project → GitHub**.
2. Pilih repositori proyek.
3. Gunakan pengaturan default Next.js:
   - **Build command:** `npm run build`
   - **Publish directory:** `.next` (dengan Next.js Runtime aktif otomatis di Netlify).
4. Klik **Deploy site**.

### Opsi 3: Railway / Render / VPS (Node.js)

1. Hubungkan repositori GitHub (untuk Railway/Render) atau clone repo di server.
2. Jalankan perintah build:
   ```bash
   npm ci
   npm run build
   ```
3. Jalankan server produksi:
   ```bash
   npm run start
   ```
   Secara default berjalan di port `3000` (atau set `PORT` sesuai platform).

> **Catatan:** Jangan aktifkan mode *static HTML export* (`output: "export"`) tanpa menghapus konfigurasi `headers()` dan `cacheComponents` di `next.config.ts`, karena fitur header keamanan dan Partial Prerendering Next.js 16 berjalan melalui runtime Next.js standar seperti Vercel.
