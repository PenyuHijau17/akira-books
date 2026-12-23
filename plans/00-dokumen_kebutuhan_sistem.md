# DOKUMEN KEBUTUHAN SISTEM — DRAF AWAL (HISTORIS)
## AKIRA BOOKS
| Metadata | Nilai |
|---|---|
| Kode Dokumen | AKB-HIST-000 |
| Versi | 2.0 — Baseline Web Katalog Publik, Pencatatan Penjualan Offline & Manajemen Akun |
| Tanggal | 22 Desember 2026 |
| Produk | Akira Books — Web Katalog Publik & Pencatatan Penjualan Offline |
| Status | **Aktif (Main Branch) — Fitur E-Commerce Diarsipkan ke Branch `e-commerce`** |
| Dasar | *Akira Books — Dokumen Kebutuhan Sistem v1.0* (23 bagian awal) |
| Bahasa Produk | Bahasa Indonesia |
> **Aturan Interpretasi:** Dokumen ini adalah spesifikasi kebutuhan versi awal sebelum pembaruan spesifikasi lengkap (*Requirements*, *Business Rules*, *Project Rules*, dan *Implementation Plan*). Apabila terdapat perbedaan atau pertentangan antara dokumen ini dengan `plans/01-requirements.md`, `plans/02-business-rules.md`, `plans/03-project-rules.md`, atau `plans/04-implementation-plns.md`, maka **dokumen `01`–`04` yang berlaku sebagai acuan utama**.
---
## 1. Ringkasan Konteks Draf Awal
Pada draf awal (23 bagian), Akira Books dirancang sebagai aplikasi web satu toko (bukan marketplace) untuk mendigitalisasi operasional **Booth CFD Klaten (buka Minggu pagi, tutup 09.00 WIB)**. Pada branch `main` saat ini, aplikasi difokuskan menjadi **Web Katalog Publik, Pencatatan Penjualan Offline, dan Manajemen Akun Pengguna**, sedangkan seluruh fitur transaksi/checkout online sebelumnya telah diarsipkan ke branch `e-commerce`.
| Area Draf Awal | Ringkasan Cakupan Awal | Status Pembaruan di Dokumen `01`–`04` |
|---|---|---|
| Tujuan & Teknologi | Web responsif (Docker, Next.js, TS, Prisma, PostgreSQL), QRIS toko, backup otomatis/manual | Dipertahankan & disesuaikan ke target produksi gratis (Cloudflare Pages, Neon, Brevo API) di `01` & `03` |
| Peran Pengguna | Pengunjung, Customer, Admin Biasa, Admin Utama (1 orang), otorisasi server-side | Dipertahankan & diperluas (banner, Toko Libur, hapus admin) di `01` & `02` |
| Akun & Keamanan | Hash password, rate limit login, OTP admin, recovery code Admin Utama, nonaktif/hapus Customer | Dipertahankan & dilengkapi aturan nonaktif/hapus Admin Biasa di `01` |
| Buku & Stok | Kode unik, kategori, foto, harga, modal per unit, stok integer `>= 0` per judul gabungan | **Ditetapkan sebagai keputusan final di `01` & `02`**: stok dikelola agregat per judul tanpa pemisahan fisik/kondisi per eksemplar[cite: 1] |
| Katalog & Beranda | Beranda, katalog (cari judul/penulis, filter kategori/harga), detail buku, info toko | Dipertahankan & ditambah modul **Banner Promosi** di `01` |
| Keranjang & Order | Keranjang tidak menahan stok; checkout pakai *row-level locking* & simpan snapshot harga | **Diarsipkan ke branch `e-commerce`** (tidak aktif di branch `main`) |
| Pembayaran QRIS | 1 QRIS toko, upload bukti, verifikasi 2 tahap, bukti baru, 1 transfer multi-order | **Diarsipkan ke branch `e-commerce`** (tidak aktif di branch `main`) |
| Tenggat & Pengingat | Tenggat default & khusus, perpanjangan web/WA, auto-cancel, pengingat tiap 2 jam | **Diarsipkan ke branch `e-commerce`** (tidak aktif di branch `main`) |
| Jadwal Pengambilan | Hari Minggu masa depan, tutup tetap **09.00 WIB**, approval admin, usul ubah jadwal, no-show manual | **Diarsipkan ke branch `e-commerce`** (tidak aktif di branch `main`) |
| Batal & Selesai | Batal final, paid-cancel butuh Admin Utama, selesai saat serah terima fisik | **Diarsipkan ke branch `e-commerce`** (tidak aktif di branch `main`) |
| Penjualan Offline & Laporan | Catat jual lapak, koreksi harga offline (approval Admin Utama), laporan harian/bulanan/tahunan, `Laba Kotor = Harga Aktual - Modal` | Dipertahankan sebagai fitur inti branch `main` di `01` & `02` |
| Notifikasi, Audit, Backup, UI | Notifikasi web, audit log lengkap, backup terpisah + uji restore, tema krem-cokelat Bahasa Indonesia | Dipertahankan & disesuaikan (backup serverless Prisma JSON + enkripsi Web Crypto) di `01` & `02` |
| Tahapan & Kesiapan (§21–§23) | Rencana 8 tahap awal, aturan checkpoint GitHub, dan kriteria kesiapan sebelum coding | Dipindahkan & dimutakhirkan ke `plans/04-implementation-plns.md` (14 tahap) & `plans/03-project-rules.md` |


