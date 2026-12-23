# IMPLEMENTATION PLAN & QUALITY GATES — LOW LEVEL
## AKIRA BOOKS
| Metadata | Nilai |
|---|---|
| Kode Dokumen | AKB-IMP-001 |
| Versi | 2.0 — Peta Jalan Implementasi Bertahap (Main Branch) |
| Tanggal | 22 Desember 2026 |
| Produk | Akira Books — Web Katalog Publik & Pencatatan Penjualan Offline |
| Status | **Siap Dijadikan Panduan Eksekusi & Arsip Tahap** |
| Dasar | `01-requirements.md`, `02-business-rules.md`, `03-project-rules.md` |
| Bahasa Produk | Bahasa Indonesia |
> **Aturan Eksekusi:** Dokumen ini membagi pengembangan **Akira Books** ke dalam tahapan berurutan. Tahap transaksi online (sebelumnya Tahap 7–10) telah **diarsipkan ke branch `e-commerce`** dan tidak lagi menjadi bagian dari alur aktif branch `main`.
---
## Ringkasan Fase & Gerbang Kelulusan (*Exit Gates*)
| Tahap | Nama Tahap | Deliverable Utama | Status di Branch `main` |
|---|---|---|---|
| **1** | Analisis & Rancangan | Rancangan arsitektur, ERD/skema Prisma (stok agregat per judul), keputusan `OD-02` & `OD-04` | **Selesai** |
| **2** | Persiapan Lingkungan | Verifikasi Next.js 16 + TS, Docker Compose, PostgreSQL, Prisma, `.env.example`, Git | **Selesai** |
| **3** | Fondasi Aplikasi | Layout tema krem-cokelat Bahasa Indonesia, RBAC helper, API contract, audit *append-only*, WIB | **Selesai** |
| **4** | Autentikasi & Hak Akses | Login/register, sesi aman, rate limit, 4 peran, OTP admin, recovery code, sanksi/hapus akun | **Selesai** |
| **5** | Buku, Katalog & Toko Libur | CRUD master buku & stok total (`>= 0`), modal (Admin Utama), katalog/filter, Toko Libur (polling 5 detik & riwayat) | **Selesai** |
| **6** | Banner Promosi | Pengajuan Admin Biasa (maks. 3 pending), kelola Admin Utama (maks. 7 aktif), carousel | **Selesai** |
| **7–10** | Keranjang, QRIS, Jadwal, Batal & Refund | Seluruh alur transaksi online, verifikasi 2 tahap, tenggat 24 jam, jadwal ambil & refund | **Diarsipkan ke branch `e-commerce`** |
| **11** | Penjualan Offline & Laporan | Catat jual lapak di Booth CFD Klaten, koreksi harga offline, kalkulasi laba kotor, dashboard laporan Admin Utama | **Selesai (Inti `main`)** |
| **12** | Notifikasi & Pengingat | Inbox notifikasi web, pengelompokan, *retry* gagal kirim tanpa duplikasi | **Selesai** |
| **13** | Backup, Keamanan & QA Total | Backup lokal (`pg_dump` + `age`), penyesuaian backup serverless (Prisma JSON + Web Crypto), regression UAT | **Selesai / Penyesuaian Produksi** |
| **14** | Persiapan Penggunaan & Migrasi Cloud | Audit akhir dokumen vs kode, panduan Customer & Admin, migrasi ke **Cloudflare Pages + Neon + Brevo API** | **Aktif (Go-Live)** |
---
## Rincian Pekerjaan per Tahap (Aktif di Branch `main`)
### Tahap 1 — Analisis dan Rancangan
- Membaca `AGENTS.md`, `plans/00` s.d. `04`, dan dokumentasi Next.js lokal.
- Memeriksa struktur folder, kode awal, dan konfigurasi Docker yang sudah ada.
- Menetapkan model master buku berbasis **stok agregat (`integer >= 0`) per judul** tanpa pemisahan fisik/kondisi per eksemplar.
- Menstandarkan lokasi operasional fisik menjadi **Booth CFD Klaten (buka Minggu pagi, tutup 09.00 WIB)**.
### Tahap 2 — Persiapan Lingkungan
- Memverifikasi proyek Next.js 16 + TypeScript, Docker & Docker Compose, PostgreSQL, dan koneksi Prisma.
- Menyiapkan `.env` (di-ignore Git), `.env.example` tanpa nilai rahasia, serta memeriksa `.gitignore` dan repositori GitHub.
### Tahap 3 — Fondasi Aplikasi
- Layout dasar & navigasi 100% Bahasa Indonesia dengan identitas visual hangat klasik (krem & cokelat, responsif HP/tablet/desktop).
- Standar validasi input server, format error & kontrak respons API, serta helper transaksi atomik Prisma.
- Middleware/guard otorisasi server-side dan mekanisme pembersihan/isolasi data modal & laba dari respons Admin Biasa.
- Fondasi tabel & layanan audit administratif *append-only*, penyimpanan file media aman, penanganan waktu server (`Asia/Jakarta`), serta fondasi *outbox* notifikasi.
### Tahap 4 — Autentikasi dan Hak Akses
- Registrasi Customer, login Customer/Admin, cookie sesi aman, logout, serta *rate limiting* & penguncian sementara percobaan login gagal.
- Penegakan 4 peran (`Pengunjung`, `Customer`, `Admin Biasa`, `Admin Utama` tunggal).
- Kelola profil Customer (email terkunci, WA opsional) & pemulihan password via tautan email.
- Kelola akun Admin Biasa oleh Admin Utama (buat, ubah peran, nonaktif manual, hapus permanen dengan pencabutan sesi langsung & retensi identitas historis di audit).
- Pemulihan akun Admin Utama (tautan email + kode pemulihan cadangan ter-hash).
- Sanksi/penonaktifan Customer (alasan wajib, tetap tampil tanpa login, re-aktivasi manual) & pengajuan penghapusan akun.
- Verifikasi ulang password & OTP tindakan sensitif + tampilan Audit Log khusus Admin Utama.
### Tahap 5 — Katalog, Pengelolaan Buku, dan Toko Libur
- **Buku & Katalog:** CRUD master buku per judul (kode unik, judul, penulis, penerbit, tahun terbit, kategori, foto, deskripsi, harga jual, **kuantitas stok total `integer >= 0`**, status ketersediaan); pengelolaan & koreksi **modal per unit** khusus Admin Utama (wajib alasan & riwayat, isolasi dari Admin Biasa); pencarian & filter katalog; detail buku; hapus permanen (tanpa riwayat) vs nonaktif (berriwayat); *merge* buku duplikat oleh Admin Utama.
- **Toko Libur:** Buka/tutup manual oleh Admin Utama (alasan wajib maks. 200 karakter, ubah alasan via pratinjau & konfirmasi); polling status tiap 5 detik di halaman toko dan katalog (jeda saat tab tidak aktif); riwayat pagination 20/halaman & hapus riwayat satuan/massal secara atomik + audit log.
### Tahap 6 — Sistem Banner Promosi
- Pengajuan banner oleh Admin Biasa (wajib gambar; opsional URL, judul, deskripsi; maks. 3 pending per admin; batal mandiri tanpa notifikasi ke Admin Utama).
- Persetujuan/penolakan Admin Utama (alasan tolak opsional & tersembunyi dari Admin Biasa; identitas pengaju hanya terlihat Admin Utama).
- Manajemen banner terbit oleh Admin Utama: buat langsung, pisah daftar aktif/nonaktif, urutkan banner aktif, aktifkan/nonaktifkan, hapus permanen tanpa tempat sampah, maks. **7 banner aktif**, larangan edit banner terbit, larangan duplikat kombinasi gambar + URL pada banner aktif.
- Tampilan responsif berbagai rasio gambar, teks di dalam gambar dengan blur area kiri otomatis, tanpa CTA, dan carousel autoplay (jeda hover/sentuh, statis jika 1, sembunyi jika 0).
### Tahap 7–10 — Modul Transaksi Online *(Diarsipkan ke Branch `e-commerce`)*
> Seluruh rincian pekerjaan Tahap 7 (Keranjang & Pemesanan), Tahap 8 (Pembayaran & QRIS), Tahap 9 (Jadwal & Pengambilan), dan Tahap 10 (Pembatalan & Refund) tidak aktif di branch `main` dan disimpan sebagai arsip di branch `e-commerce`.
### Tahap 11 — Penjualan Offline dan Laporan Keuangan
- Pencatatan penjualan langsung di **Booth CFD Klaten** (*Offline*) oleh admin (judul buku, kuantitas unit, harga aktual boleh beda katalog, langsung `Selesai`, kurangi stok total secara atomik) + alur usul koreksi harga offline (disetujui Admin Utama).
- Kalkulasi laba kotor (`Kuantitas × (Harga Jual Aktual - Modal per Unit)`), pemisahan laba historis vs hasil hitung ulang modal terbaru, serta dashboard laporan keuangan khusus Admin Utama (harian/bulanan/tahunan, unit terjual, riwayat transaksi).
### Tahap 12 — Notifikasi dan Pengingat
- Notifikasi dalam website untuk peristiwa bisnis aktif, penanda baca, pengelompokan notifikasi sejenis, *retry* bertahap jika gagal kirim tanpa duplikasi, dan peringatan admin jika gagal berulang.
### Tahap 13 — Backup, Keamanan, dan Pengujian Menyeluruh
- Konfigurasi backup otomatis harian (retensi 30 hari) + backup manual di lokal/Docker (`pg_dump` + enkripsi `age`) serta penyesuaian skema backup produksi serverless (ekspor JSON via Prisma + enkripsi **Web Crypto API** / unduhan langsung atau Cloudflare Cron/R2).
- Pengujian keamanan RBAC, isolasi modal/laba, audit *immutable*, *concurrency* stok penjualan offline, seluruh skenario Toko Libur, seluruh skenario Banner, responsivitas HP/tablet/desktop, konsistensi Bahasa Indonesia, dan build produksi.
### Tahap 14 — Persiapan Penggunaan & Migrasi Produksi (`Go-Live Readiness`)
- Audit kesesuaian akhir kode terhadap dokumen `01`–`04`, verifikasi keamanan kredensial & penyimpanan file, penyusunan panduan singkat penggunaan Customer & Admin.
- Migrasi deployment produksi komersial gratis ke **Cloudflare Pages / Workers** (`@opennextjs/cloudflare`), database **Neon (PostgreSQL)**, dan layanan email OTP **Brevo API**.


