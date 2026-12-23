## 4. Protokol Work State & Riwayat Pembaruan

### Versi 2.0 — 22 Desember 2026 (Penyelarasan Branch `main` & Rencana Produksi Gratis)
- **Perubahan Arah Produk:** Aplikasi pada branch `main` diubah dari *full e-commerce* menjadi **Web Katalog Publik, Pencatatan Penjualan Offline, dan Manajemen Akun Pengguna**.
- **Pengarsipan Fitur Online:** Seluruh fitur transaksi/checkout online sebelumnya (keranjang belanja, pembayaran QRIS, verifikasi 2 tahap, tenggat 24 jam, jadwal pengambilan online, pembatalan pesanan online, dan *refund* / sebelumnya Tahap 7–10) telah **diarsipkan ke branch `e-commerce`**.
- **Standarisasi Lokasi Fisik:** Seluruh penyebutan lokasi operasional fisik distandarkan menjadi **Booth CFD Klaten (buka Minggu pagi, tutup 09.00 WIB)**.
- **Model Inventaris Buku:** Ditetapkan sebagai keputusan final menggunakan **stok agregat (`integer >= 0`) per judul** tanpa pemisahan fisik maupun atribut kondisi buku per eksemplar.
- **Target Produksi Gratis Komersial:** Menetapkan susunan stack produksi **Rp 0/bulan** menggunakan **Cloudflare Pages / Workers** (`@opennextjs/cloudflare`), **Neon** (PostgreSQL serverless), dan **Brevo API** (HTTP REST API email OTP/reset password tanpa wajib beli domain sendiri).
- **Pembaruan Dokumentasi:** Seluruh tab spesifikasi (`DOKUMEN KEBUTUHAN SISTEM`, `REQUIREMENTS`, `BUSINESS RULES`, `PROJECT RULES`, `IMPLEMENTATION PLAN`, dan `DATABASE ERD`) telah diperbarui ke **Versi 2.0**.

### Riwayat Pembaruan Pasca-Tahap 14 (Arsip `Active` dari `AGENTS.md`)
- **Penghapusan Notifikasi Header, Filter Admin Utama dari Pembeli, Perapian Riwayat Penjualan, Modal Riwayat Transaksi, Lebar Tren Full-Width, dan Label Periode Laporan:**
  - **Notifikasi dihapus dari Header & navigasi:** `src/components/Header.tsx` tidak lagi memuat ikon lonceng `Bell`, badge angka, fetch `/api/notifikasi?ringkas=1`, maupun listener `EVENT_NOTIFIKASI_BERUBAH`; `src/app/notifikasi/page.tsx` redirect server-side (`/notifikasi` → `/admin` untuk Admin Biasa/Admin Utama, `/` untuk tamu/Customer); `src/middleware.ts` menghapus `/notifikasi` dari `halamanButuhLogin`; `src/lib/navigasiAdmin.ts` menghapus menu `Peringatan Notifikasi` (`MENU_ADMIN` kini 4 item); `src/lib/navigasiNotifikasi.ts` selalu nonaktif.
  - **Pembeli non-Admin Utama:** `GET /api/admin/pembeli` memfilter `role: { not: 'ADMIN_UTAMA' }`; POST/PATCH `/api/admin/penjualan-offline` memvalidasi `buyerUserId` aktif & bukan `ADMIN_UTAMA`.
  - **Riwayat Penjualan & Modal Riwayat Transaksi `/admin/laporan`:** Filter disederhanakan (`Semua/Offline/Online`, `Muat Ulang`, `Catat Penjualan`); item berbentuk kartu ber-border + tombol `Edit` khusus `ADMIN_UTAMA`; Modal Riwayat Transaksi (`size="xl"`) terhubung ke tombol `Lihat Riwayat Transaksi`; Grafik Tren full-width dengan `Top 5 Buku Terlaris` & `Top Pembeli` di baris terpisah.
  - **Periode laporan:** `PERIODE_DEFAULT_LAPORAN = 'harian'`; `OPSI_PERIODE_LAPORAN` = `Harian`, `Mingguan`, `Bulanan` WIB.
  - Verifikasi: `tsc --noEmit` 0 error; `npm test` 104 file / 801 test PASS.
- **Perbaikan Sesi Login Multi-Perangkat, Perapian Kontrol Riwayat Penjualan, dan Kartu Top Pembeli 2 Tab:**
  - `POST /api/auth` `action=login` kini hanya membersihkan sesi kedaluwarsa (`expiresAt <= now`) sehingga sesi aktif lain tetap terjaga; reset sandi tetap mencabut semua sesi (`OD-05`).
  - Banner **Sesi berakhir** + tombol **Masuk Kembali** di `/admin/laporan` saat `401`.
  - Kartu **Top Pembeli** 2 tab (**Berdasarkan Jumlah** & **Berdasarkan Nominal**) via `sqlTopPembeli` di `src/lib/penjualanServer.ts` (mengabaikan walk-in).
  - Verifikasi: `tsc --noEmit` 0 error; `npm test` 104 file / 802 test PASS.
- **Diskon Nominal-Only, Pembeli Opsional pada Transaksi, Riwayat Pembelian Khusus Admin, Grafik Tren 2 Batang, dan Filter Pembeli:**
  - Opsi diskon **Persen (%)** dihapus; input hanya **Tanpa diskon** / **Nominal (Rp)** (data historis `PERSEN` tetap dikonversi saat dibaca/diedit).
  - Migrasi `20261219000000_pembeli_penjualan` (`OfflineSale.buyerUserId String?`, 22 migrasi); combobox `PilihPembeli.tsx` dan modal `Riwayat Pembelian` di `/admin/pengguna/PanelPengguna.tsx`.
  - `GrafikTren` selalu menampilkan 2 slot batang per titik (Online biru `#3B82F6` kiri, Offline oranye `#F97316` kanan).
  - Verifikasi: `tsc --noEmit` 0 error; `npm test` 101 file / 793 test PASS.
- **Konsistensi Gradasi Kartu Buku, Laporan Tanpa Periode Harian, Auto-Close Modal + Toast Global, dan Footer Sticky Subtotal/Total:**
  - Helper `harmonkanWarnaSampul` & `warnaFallbackDariTeks` di `src/lib/warnabuku.ts`; `ToastGlobal.tsx` dipasang di `src/app/layout.tsx`; ringkasan Subtotal/Diskon/Total dipindah ke footer sticky `ModalCatatPenjualan`.
  - Verifikasi: `tsc --noEmit` 0 error; `npm test` 99 file / 779 test PASS.
- **Perbaikan UX & Keamanan Nomor WhatsApp Toko + Email Akun pada Template WhatsApp:**
  - `PATCH /api/store-status` (khusus Admin Utama, wajib `adminPassword`, audit `UBAH_NOMOR_WHATSAPP_TOKO` tanpa sandi); mode terkunci + tombol `Ganti Nomor` di `ModalStatusToko.tsx` dan `/store-status`; template WhatsApp otomatis menyisipkan `({email})` saat user login.
  - Verifikasi: `tsc --noEmit` 0 error; `npm test` 97 file / 773 test PASS.
- **Penyederhanaan Notifikasi Admin/Sistem Toko, Skeleton Kartu Beranda, dan Penghapusan Dashboard Admin:**
  - Komponen `BookCardSkeleton.tsx` di beranda; `/admin` redirect ke `/admin/laporan`; notifikasi difokuskan khusus Sistem Toko/admin.
  - Verifikasi: `tsc --noEmit` 0 error; `npm test` 96 file / 761 test PASS.
- **Pembaruan UI: Modal Catat Penjualan, Riwayat di Laporan, Modal Tambah Banner, Detail Buku tanpa tautan:**
  - `ModalCatatPenjualan.tsx`, `ModalBannerForm.tsx` (Live Preview 16:9), dan Riwayat Penjualan + Modal Edit Transaksi di `/admin/laporan`; `/admin/penjualan-offline` menjadi fallback redirect.
  - Verifikasi: `tsc --noEmit` 0 error; `npm test` 94 file / 752 test PASS.
- **Edit Riwayat Penjualan (khusus Admin Utama) + Detail Buku Modal Pop-up:**
  - `PATCH /api/admin/penjualan-offline/[saleId]` (transaksi `Serializable`, `SELECT ... FOR UPDATE`, `StockMovement`, audit append-only tanpa sandi) dan `ModalDetailBuku.tsx`.
  - Verifikasi: `tsc --noEmit` 0 error; `npm test` 92 file / 746 test PASS.
- **Catat Penjualan gabungan Offline & Online + Nomor WhatsApp Toko:**
  - Migrasi `20261217000000_saluran_penjualan_whatsapp_toko` (21 migrasi): `OfflineSale.saluran` (`OFFLINE`/`ONLINE`) dan `StoreStatus.whatsappNumber`.
  - Verifikasi: `tsc --noEmit` 0 error; `npm test` 89 file / 728 test PASS.
- **Mode Katalog Publik + Pencatatan Penjualan Offline:**
  - Saklar pusat `src/lib/fiturOnline.ts` (`PESANAN_ONLINE_AKTIF = false`, 410 Gone untuk API online & redirect halaman online ke `/` atau `/admin`); beranda bernarasi **Booth CFD Klaten (Minggu pagi, tutup 09.00 WIB)**.
  - Verifikasi: `tsc --noEmit` 0 error; `npm test` 87 file / 701 test PASS.
- **Pembaruan UI/API lanjutan & Beranda/QRIS & Lupa Kata Sandi OTP (`OD-05`):**
  - Aturan `PR-SKILL` di `AGENTS.md`, `FormLupaSandi.tsx` 3 tahap OTP email, `ModalStatusToko.tsx`, `ModalKelolaQris.tsx` tanpa OTP, dan `Live Preview Banner`.
  - Diskon Produk & Transaksi (`20261211100000_tahap_14_diskon_produk_transaksi`, 19 migrasi), `PilihBukuCombobox.tsx`, dan periode Mingguan di Laporan Keuangan.

### Completed (Arsip Tahap 1–14)
- Tahap 1: Semua keputusan OD-01 s.d. OD-04 diterima dan dicatat di `prisma/schema.prisma` (dinaikkan melalui migrasi)
- Tahap 2: `docker compose up -d --build` berhasil; `prisma migrate dev --name init-tahap-1` sukses, 24 tabel dibuat di PostgreSQL
- Tahap 3: Semua file kode untuk fondasi aplikasi telah dibuat dan diverifikasi `tsc --noEmit` 0 error di dalam container Docker
- Tahap 4: Autentikasi & Hak Akses lengkap implementasi
  - Login/register/lupa-password halaman UI dengan 100% Bahasa Indonesia
  - API Routes auth, admin management terhubung ke PostgreSQL via Prisma Client
  - Middleware otorisasi server-side di `src/middleware.ts`
  - Password hashing dengan `crypto.scryptSync`
  - Script seed `prisma/seed.ts` untuk membuat akun Admin Utama awal beserta recovery code-nya
  - Admin account management endpoint: nonaktifkan/aktifkan Customer, buat/cabut Admin Biasa oleh Admin Utama dengan verifikasi OTP
  - Semua file kode tahap 4 diverifikasi `tsc --noEmit` 0 error
- Tahap 5: Katalog, Pengelolaan Buku, Toko Libur, dan Banner Promosi selesai, teruji E2E, dan di-push
- Tahap 6: Unit Testing & Quality Assurance selesai (13 file test, 121 test PASS) dan di-push
- Tahap 7: Keranjang Belanja & Pemesanan selesai *(kini diarsipkan ke branch `e-commerce`)*
  - Migrasi `tahap_7_keranjang_pesanan` tersinkron; checkout atomik `SELECT ... FOR UPDATE`, idempotensi, snapshot, tenggat 24 jam WIB; 121/121 test PASS
- Tahap 8: Pembayaran QRIS/CFD, Bukti Pembayaran, dan Alokasi Pembayaran selesai *(kini diarsipkan ke branch `e-commerce`)*
  - Migrasi `tahap_8_pembayaran_qris` dan `tahap_8_paused_at`; verifikasi 2 tahap, multi-order, auto-cancel/cron; 16 file / 165 test PASS (commit `0e20547`)
- Tahap 9: Jadwal dan Pengambilan selesai *(kini diarsipkan ke branch `e-commerce`)*
  - Migrasi `tahap_9_jadwal_pengambilan` dan `tahap_9_status_sebelumnya`; no-show & tombol Selesai atomik; 17 file / 190 test PASS (commit `0002298`)
- Tahap 10: Pembatalan dan Pengembalian Dana/Refund selesai *(kini diarsipkan ke branch `e-commerce`)*
  - Migrasi `tahap_10_pembatalan_refund`; pelepasan stok 1x & modul refund terpisah; 18 file / 208 test PASS
- Tahap 11: Penjualan Offline dan Laporan Keuangan selesai
  - Migrasi `20261127040000_tahap_11_penjualan_offline_laporan`; koreksi harga offline, isolasi modal/laba (GR-03), laporan harian/bulanan/tahunan WIB; 22 file / 225 test PASS
- Tahap 12: Notifikasi dan Pengingat selesai
  - Migrasi `20261128040000_tahap_12_notifikasi_pengingat`; `NotificationOutbox` retry bertahap & pengingat persisten; 26 file / 234 test PASS
- Tahap 13: Backup, Keamanan, dan Pengujian Menyeluruh selesai
  - Migrasi `20261129040000_tahap_13_backup_keamanan`; backup harian `pg_dump` + enkripsi `age` (retensi 30 hari), restore drill berhasil; 29 file / 248 test PASS, build 55 halaman
- Tahap 14: Persiapan Penggunaan (`Go-Live Readiness`) selesai
  - Audit akhir doc-vs-code, perbaikan `/api/admin/route.ts`, `crypto.randomInt` untuk OTP, perbaikan `toWIBString`; dokumentasi `docs/panduan-customer.md`, `docs/panduan-admin.md`, `docs/checklist-go-live.md`; 31 file / 259 test PASS, build 56 halaman


