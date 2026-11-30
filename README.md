# Artha — Manajemen Keuangan Pribadi

Aplikasi web lokal untuk mencatat transaksi, mengelola anggaran 50/30/20, memantau arus kas, menjadwalkan tagihan, dan menyusun target keuangan. Tersedia 18 kalkulator keuangan pribadi dan bisnis yang dapat dicari dan difilter.

## Versi web

PWA tersedia di [artha-finance](https://rafiabdillah.github.io/artha-finance/). Data tetap tersimpan di perangkat dan tidak dikirim ke server. Setelah pembaruan, muat ulang halaman agar service worker mengambil versi terbaru.

## Menjalankan secara lokal

Prasyarat: Node.js 20.19+ atau 22.12+.

```sh
npm install
npm run dev
```

Buka alamat lokal yang ditampilkan Vite. Aplikasi tidak memerlukan API key, backend, atau file `.env`.

## Verifikasi

```sh
npm test
npm run lint
npm run build
npm run preview
```

## Build produksi

```sh
npm run build
```

Hasil build berada di `dist/` dan dapat disajikan oleh static hosting. Service worker PWA dibuat otomatis untuk akses offline.

Push ke branch `main` menjalankan tes, type check, dan build melalui GitHub Actions, lalu men-deploy `dist/` ke GitHub Pages. Build lokal memakai base `/`; build Actions otomatis memakai base `/<nama-repositori>/`.

## Siklus gajian dan kalkulator

Siklus gajian dapat dipilih sebagai bulanan dengan tanggal 1–31 atau interval 1–90 hari berdasarkan tanggal jangkar. Periode ini digunakan secara konsisten pada ringkasan, transaksi, anggaran, analitik, dan laporan. Data lama dengan `cycleStartDay` otomatis dimigrasikan.

Katalog kalkulator mencakup dana darurat, bunga majemuk, KPR, pensiun, pendidikan, zakat/PPh 21, pelunasan utang, BEP, laba bisnis, ROI investasi, target tabungan, inflasi, tarif lepas, runway kas, ROI bisnis, harga jual, ekonomi pelanggan, dan biaya kendaraan.

## Data dan privasi

Data keuangan disimpan di `localStorage` browser perangkat ini, bukan dikirim ke server. Gunakan **Ekspor Backup JSON** secara berkala dan pindahkan perangkat dengan **Impor Backup JSON**. Menghapus data situs akan menghapus pembukuan lokal.

Impor CSV mendukung format ekspor Artha, termasuk transfer antar rekening. Pastikan nama rekening asal dan tujuan pada CSV sesuai dengan rekening yang tersedia.
