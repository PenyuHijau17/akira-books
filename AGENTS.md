# AGENTS.md — PANDUAN EKSEKUSI AI AGENT (`opencode`)
## AKIRA BOOKS

| Metadata | Nilai |
|---|---|
| Kode Dokumen | AKB-AGT-001 |
| Versi | 1.5 — Aktif (Tahap 14: Persiapan Penggunaan / Go-Live Readiness) |
| Tanggal | 15 Desember 2026 |
| Produk | Akira Books — Website Operasional Toko Buku |
| Target Pembaca | AI Agent (`opencode`), Developer, Pemilik Proyek |
| Bahasa Dokumen | Bahasa Indonesia |

> **Aturan Interpretasi:** Dokumen ini adalah **pintu masuk utama** bagi AI Agent (`opencode`) sebelum menganalisis, merancang, atau menulis kode di dalam repositori proyek web **Akira Books**. AI Agent wajib membaca dokumen terkait di folder `plans/` sebelum menjalankan tugas apa pun.

---

## 1. Peta Dokumentasi Proyek (`plans/`)

| File Dokumen | Kode | Peran & Hirarki Acuan |
|---|---|---|
| `plans/01-requirements.md` | AKB-REQ-LL-001 | **Acuan Utama Fitur & Kebutuhan Sistem** (`FR-xxx`, `NFR-xxx`, `AC-xxx`, matriks peran, UI/UX, batasan MVP) |
| `plans/02-business-rules.md` | AKB-BRL-LL-001 | **Acuan Utama Aturan Bisnis & Logika Transaksi** (`BR-xxx`, *state machine*, invarian stok/uang, konsistensi teknis, daftar keputusan)[cite: 4] |
| `plans/03-project-rules.md` | AKB-PRJ-001 | **Aturan Kerja AI Agent & Standar Pengembangan** (`PR-xxx`, stack teknologi, Docker, Prisma, pengujian, aturan Git & Checkpoint)[cite: 4] |
| `plans/04-implementation-plns.md` | AKB-IMP-001 | **Peta Jalan Implementasi Bertahap** (Tahap 1 s.d. Tahap 14, *deliverable*, dan *gate* kelulusan)[cite: 4] |
| `plans/05-database-erd.md` | AKB-ERD-001 | **Rancangan Awal Struktur Database (ERD)** (Acuan relasi tabel sebelum penyusunan `prisma/schema.prisma`) |
| `plans/00-dokumen_kebutuhan_sistem.md` | AKB-HIST-000 | **Draf Awal / Historis** *(Bukan acuan utama jika bertentangan dengan dokumen `01`–`05`)*[cite: 4] |
| `plans/99-history-log.md` | AKB-HIST-001 | **Arsip Log Tahap 1–13** *(Tidak perlu dibaca setiap sesi kecuali melacak riwayat lama)* |

> **Larangan Penamaan File:** Dilarang mengubah nama file `plans/04-implementation-plns.md` tanpa izin eksplisit pemilik proyek[cite: 4].

### Dokumentasi Operasional (`docs/`) — Tahap 14

| File Dokumen | Kode | Peran |
|---|---|---|
| `docs/panduan-customer.md` | AKB-PND-CUS-001 | Panduan lengkap alur Customer (daftar, katalog, keranjang, checkout, QRIS, jadwal Minggu, pembatalan, refund, notifikasi) |
| `docs/panduan-admin.md` | AKB-PND-ADM-001 | Panduan Admin Biasa & Admin Utama (buku/modal, Toko Libur, banner, verifikasi 2 tahap, jadwal/no-show, pembatalan/refund, offline/laporan, notifikasi, backup/restore age) |
| `docs/checklist-go-live.md` | AKB-CHK-GOLIVE-001 | Checklist rotasi kredensial, kunci age & penyimpanan privat, `.env` produksi, verifikasi backup harian, pengujian awal, dan penandatanganan |

---

## 2. Protokol Wajib Sebelum Coding (`PR-START`)

Setiap memulai sesi atau mengerjakan tahap/fitur baru, AI Agent **WAJIB** menjalankan urutan berikut:
1. **Baca Dokumen Acuan:** Baca `AGENTS.md` dan dokumen `plans/01` s.d. `05` yang relevan dengan tugas.
2. **Periksa Lingkungan & Kode:** Periksa struktur folder proyek, konfigurasi Docker, skema Prisma, serta dokumentasi Next.js lokal di `node_modules/next/dist/docs/` sesuai versi terpasang.
3. **Muat Skill yang Relevan:** Periksa daftar `skill` yang tersedia di lingkungan `opencode` (misalnya `tdd-workflow`, `security-review`, `coding-standards`) dan muat `skill` yang sesuai dengan konteks tugas sebelum merancang atau menulis kode.
4. **Pisahkan Fakta vs Rekomendasi:** Rangkum pemahaman kebutuhan dan pisahkan dengan tegas antara **Keputusan Bisnis Final** vs **Rekomendasi Teknis**.
5. **Deteksi Konflik / Ambiguitas:** Jika ditemukan aturan yang bertentangan atau belum diputuskan (lihat Register Keputusan di `02-business-rules.md`), **hentikan bagian terdampak dan minta keputusan pemilik proyek**.
6. **Tunggu Persetujuan:** Dilarang menulis kode implementasi besar, mengubah skema database, atau menambah dependensi sebelum rancangan disetujui pengguna.

### Protokol Skill Otomatis & Pola Hemat Token (`PR-SKILL`)

Aturan permanen untuk setiap sesi pengerjaan di repositori ini:

1. **Aktifkan skill ECC secara otomatis** tanpa menunggu instruksi pengguna, sesuai konteks tugas:
   - Pekerjaan UI/React/Next.js (halaman, komponen, modal, tata letak, aksesibilitas) → `frontend-design-direction` + `frontend-patterns` (tambahkan `frontend-a11y` bila menyentuh form, modal, atau navigasi keyboard).
   - Pekerjaan yang menyentuh autentikasi, otorisasi, input pengguna, rahasia, endpoint API, atau pembayaran → `security-review`.
   - Sebelum menyatakan pekerjaan selesai → `verification-loop`; gate resmi tetap `npx tsc --noEmit` (0 error) + `npm test` (GR-10).
   - Pekerjaan data/pengujian → `tdd-workflow`, `prisma-patterns`, atau `postgres-patterns` bila relevan.
   - Maksimal 3–4 skill per tugas dan jangan memuat ulang skill yang sudah ada di konteks.
2. **Pola hemat token (wajib):**
   - Langsung baca file target yang disebut pengguna (`read`/`grep` terarah) sebelum menjelajah repo; jangan membaca seluruh `plans/` bila tugas hanya menyentuh satu halaman.
   - Gunakan `grep`/`glob` untuk menemukan simbol, lalu baca hanya rentang baris yang relevan.
   - Jangan mengulang pembacaan file yang isinya sudah ada di konteks dan jangan menyalin isi file ke jawaban.
   - Verifikasi akhir cukup sekali per perubahan: `docker compose exec -T app npx tsc --noEmit` + test terkait; jalankan full suite/`npm run build` hanya bila perubahan lintas modul atau diminta pengguna.
   - Laporkan hasil ringkas (file berubah, perintah verifikasi, status PASS/FAIL), bukan log mentah.
3. **Larangan editor encoding:** jangan mengganti teks non-ASCII (em dash, titik tengah, panah) lewat replace massal PowerShell; gunakan `edit` tool agar UTF-8 tetap bersih.

---

## 3. Guardrails Kritis (Invarian Sistem)

| ID | Batasan Kritis | Penegakan |
|---|---|---|
| GR-01 | **Stack Terkunci** | Docker, Next.js, TypeScript, Prisma, PostgreSQL[cite: 4]. Dilarang menambah layanan eksternal atau **Mailpit** tanpa persetujuan terpisah[cite: 4]. **Pengecualian disetujui:** pengiriman email OTP Lupa Kata Sandi lewat Nodemailer + Gmail SMTP (OD-05), dipakai di server dan tidak pernah mengirim data modal/laba (GR-03) |
| GR-02 | **Otorisasi Server-Side** | Semua hak akses (`Pengunjung`, `Customer`, `Admin Biasa`, `Admin Utama`) wajib divalidasi di server, bukan hanya menyembunyikan tombol UI[cite: 4]. |
| GR-03 | **Isolasi Modal & Laba** | Data **modal & keuntungan** dilarang keras muncul di UI, respons API, DTO, atau payload browser untuk **Admin Biasa**[cite: 4]. |
| GR-04 | **Admin Utama Tunggal** | Sistem hanya memiliki **1 Admin Utama**[cite: 4]. Tidak ada eskalasi ke Admin Utama kedua dan tidak ada persetujuan pembayaran otomatis[cite: 4]. |
| GR-05 | **Pemisahan Domain Status** | Status Pesanan, Bukti Pembayaran, Jadwal, Refund, dan status pendukung lainnya wajib disimpan secara terpisah[cite: 4]. |
| GR-06 | **Audit Immutable** | Audit administratif bersifat *append-only* (tidak dapat diubah/dihapus melalui aplikasi oleh siapa pun) dan hanya dibaca Admin Utama[cite: 4]. |
| GR-07 | **Checkpoint GitHub** | Kerjakan satu tahap pada satu waktu, jalankan verifikasi, lalu berhenti untuk ditinjau pengguna sebelum `git commit` / `git push`[cite: 4]. |
| GR-08 | **Model Stok Per Judul** | Setiap judul buku memiliki sekumpulan stok total numerik (`integer >= 0`) dan modal per unit tanpa pemisahan data fisik/kondisi per eksemplar[cite: 4]. |
| GR-09 | **Prioritas Fitur Inti MVP** | Fitur **Banner Promosi** (`FR-BNR` / Tahap 6) **ditunda dari MVP awal** atas keputusan pemilik proyek. Fokus pengerjaan hanya pada fitur inti operasional toko (katalog, stok, pemesanan, pembayaran QRIS/CFD, jadwal Minggu, penjualan offline, laporan, dan Toko Libur). |
| GR-10 | **Unit Testing & Kualitas Kode** | Setiap implementasi tahap baru wajib disertai file unit test (*.test.ts) untuk logika bisnis, RBAC, dan guardrails terkait (GR-03, GR-06). Sebelum dianggap selesai, kode wajib lulus `docker compose exec app npx tsc --noEmit` (0 error) dan `docker compose exec app npm test` (semua test PASS) |

---

## 4. Daftar Keputusan Bisnis (OD-xx)

| ID | Keputusan |
|---|---|
| OD-01 | Status utama pesanan Menunggu Pembayaran hingga pembayaran final Admin Utama; jika jadwal disetujui → Menunggu Diambil; jika belum → Sudah Dibayar dulu |
| OD-02 | Kolom mergedIntoBookId di Book untuk merge duplikat; stockTotal dipindahkan ke buku utama |
| OD-03 | Tabel OrderPaymentAllocation (many-to-many Order ↔ PaymentEvidence) dengan allocatedAmount |
| OD-04 | Banner Promosi ditunda dari MVP (GR-09); format upload JPG/PNG/WebP max 5MB; email abstraksi log-terminal |
| OD-05 | **Lupa Kata Sandi memakai OTP 6 digit via email Nodemailer + Gmail SMTP** (disetujui pemilik proyek, pengecualian GR-01). Kode berlaku 5 menit, jeda kirim ulang 60 detik, maks 5 percobaan salah, respons pengiriman selalu generik (anti-enumerasi), pengirim `Akira Books <GMAIL_USER>`, dan reset mencabut semua sesi aktif + audit append-only tanpa menyimpan kata sandi. Bila `GMAIL_USER` atau `GMAIL_APP_PASSWORD` kosong, kode ditulis ke terminal server (mode pengembangan) |

---

## 5. Protokol Work State


### Active
- Tahap 14 menunggu peninjauan pemilik proyek sebelum `git commit` / `git push` (GR-07)
- **Pembaruan UI/API lanjutan (belum di-commit) — siap ditinjau:**
  - **Aturan permanen di `AGENTS.md`:** bagian `PR-SKILL` mewajibkan aktivasi otomatis skill ECC (`frontend-design-direction`, `frontend-patterns`, `frontend-a11y`, `security-review`, `verification-loop`) + pola hemat token (baca file target langsung, verifikasi akhir sekali per perubahan, larangan replace non-ASCII via PowerShell)
  - **Beranda (`src/app/page.tsx`):** tautan **Kelola Buku** (`/admin/buku`) ditambahkan di dalam kartu `Judul Tersedia` khusus Admin (Admin Biasa & Admin Utama); pengunjung/Customer tetap kartu statis; tidak ada tautan terpisah lain di halaman
  - **Dashboard Admin (`src/app/admin/DashboardKlien.tsx`, `src/lib/admin-dashboard.ts`, `src/app/api/admin/dashboard/route.ts`):** KPI jadi **3 kartu sejajar** (Perlu Tindakan, Siap Diambil, Pemasukan Hari Ini), `pratinjau.stokMenipis`/`ambangStokMenipis` dihapus dari API, dan blok "Buku Stok Menipis" dihapus; helper baru `formatJadwalPengambilanWIB` membaca ISO lengkap maupun `YYYY-MM-DD`, menampilkan tanggal WIB atau `-` (memperbaiki `Invalid Date`)
  - **Laporan Keuangan (`src/app/admin/laporan/page.tsx`):** bar filter memakai grid 3 kolom `md:items-end` (Periode, input tanggal/bulan/tahun, tombol setinggi 38px) dengan teks petunjuk periode di slot tetap `min-h-5` di luar grid; tombol tidak bergeser saat periode diganti
  - **Lupa Kata Sandi 3 tahap:** `FormLupaSandi.tsx` memisahkan tahap email → **verifikasi OTP** (`POST /api/auth/forgot-password/verify-otp`, helper `verifikasiKodeOtp` di `src/lib/otp.ts`, kode valid tidak dihapus) → form Kata Sandi Baru + Konfirmasi (`POST /reset` tetap memverifikasi ulang OTP); semua handler memakai `try/finally` sehingga loading selalu reset; `sisaPercobaan` tetap dibatasi 5
  - Test: `admin-dashboard.test.ts` (22, termasuk 3 test `formatJadwalPengambilanWIB`) dan `otp-lupa-sandi.test.ts` (36, termasuk verifikasi tahap 2 & route `verify-otp`)
  - Verifikasi: `tsc --noEmit` **0 error**, `npm test` **87 file / 697 test PASS**, ESLint file baru bersih; smoke runtime: beranda 200, guest tanpa tautan Kelola Buku, `/admin` 200 tanpa bagian stok menipis, `GET /api/admin/dashboard` kartuKpi=3 (`stokMenipis` tidak ada di kartu/pratinjau), `/admin/laporan` 200 dengan grid baru, `/forgot-password` 200 tahap email saja, `POST /api/auth/forgot-password/verify-otp` input salah → 400
- **Pembaruan UI/API beranda & QRIS (belum di-commit) — siap ditinjau:**
  - **Status Toko interaktif (Admin Utama):** kartu Status Toko di beranda menjadi tombol (aria-haspopup dialog) yang membuka `src/components/admin/ModalStatusToko.tsx`; modal memuat status terbaru, menutup toko dengan alasan wajib (`validasiAlasanTutup`) atau membuka kembali, lalu memanggil `onBerhasil` sehingga badge hero beranda berubah tanpa pindah halaman. Pengunjung, Customer, dan Admin Biasa tetap melihat kartu statis. `/store-status` tetap ada sebagai URL fallback
  - **Kelola QRIS jadi modal tanpa OTP:** `src/components/admin/ModalKelolaQris.tsx` (QRIS aktif, form ganti QRIS, riwayat maks 5 via `batasiRiwayatQris` beserta `peringatan` pesanan aktif) dipakai dari tombol "QRIS Toko" di Menu Admin (`Header.tsx`) dan kartu hub `PenjualanHubKlien.tsx`; `/admin/qris` dipertahankan sebagai fallback URL yang langsung membuka modal
  - Verifikasi QRIS kini **tanpa OTP**: `validasiKonfirmasiSensitif` di `src/lib/pembayaran.ts` hanya mewajibkan `konfirmasi="YA"` + kata sandi (OTP hanya divalidasi bila pemanggil lama masih mengirimnya), `POST /api/admin/qris` tetap mewajibkan sesi ADMIN_UTAMA (GR-02) + `validasiKredensial`; route `POST /api/admin/qris/otp` **dihapus** beserta seluruh state/handler OTP di halaman
  - **Live Preview Banner:** form Tambah/Ajukan Banner memakai tata letak dua kolom dengan pratinjau 16:9 real-time (gambar, overlay Judul/Deskripsi di sisi kiri, indikator URL Tujuan), helper murni `src/lib/bannerPratinjau.ts` (`jenisSumberGambar`, `pratinjauBannerSiap`, `ringkasSumberGambar`) meringkas `data:image/...;base64` menjadi label "Gambar terunggah (JPEG) · ±N KB" + tombol Ganti agar kolom tidak penuh teks panjang
  - **Tombol + Tambah Banner:** tombol sejajar kanan judul "Promo & Berita Terkini" di beranda lewat prop `actions` `Section`, hanya tampil untuk Admin Biasa & Admin Utama (peran dari `/api/auth`), menuju `/admin/banner`
  - **Jadwal Pengambilan dinamis:** helper `src/lib/jadwalBeranda.ts` (`pilihJadwalPengambilanAktif`, `labelTanggalMinggu`, `TEKS_BOOTH_CFD`) memilih satu pesanan Customer ber-`pickupStatus='DISETUJUI'` dengan tanggal Minggu terdekat yang belum lewat; kartu menampilkan tanggal + "Booth CFD Klaten · tutup 09.00 WIB" + tautan detail pesanan, atau "Setiap Minggu pagi" bila tidak ada. Semua penyebutan "Booth CFD" di beranda (langkah belanja, hero, alur, Footer) menjadi "Booth CFD Klaten"
  - Test baru: `src/lib/__tests__/jadwal-beranda.test.ts` (9) dan `src/lib/__tests__/banner-pratinjau.test.ts` (8); `src/lib/__tests__/pembayaran-berkas.test.ts` disesuaikan (password + "YA" tanpa OTP, OTP salah tetap ditolak)
  - Verifikasi: `tsc --noEmit` **0 error**, `npm test` **87 file / 686 test PASS**, `eslint` pada file baru bersih (sisa temuan `set-state-in-effect`/`no-html-link-for-pages` sudah ada sejak HEAD), smoke runtime: beranda 200 menampilkan "Booth CFD Klaten", `POST /api/admin/qris/otp` → 404, `POST /api/admin/qris` tanpa konfirmasi → 400 dan dengan kata sandi benar tanpa berkas → 400 "Gambar QRIS wajib diunggah" (gerbang OTP hilang), `/admin/qris` & `/admin/banner` 200
- **Fitur Lupa Kata Sandi via OTP email (OD-05, belum di-commit) — siap ditinjau:**
  - `src/lib/otp.ts`: kode 6 digit `crypto.randomInt`, simpan `sha256` ke `OtpCode`, TTL 5 menit, jeda kirim 60 detik, maks 5 percobaan, pengiriman **Nodemailer Gmail SMTP** (`service: "gmail"`, `GMAIL_USER` + `GMAIL_APP_PASSWORD`, `from: Akira Books <GMAIL_USER>`, fallback log terminal bila kredensial kosong), reset dalam satu transaksi (ganti `passwordHash` scrypt, hapus OTP, cabut semua sesi, audit `RESET_KATA_SANDI` tanpa kata sandi)
  - Dependensi email: `nodemailer` + `@types/nodemailer` terpasang di `package.json` dan container; paket `resend` dihapus
  - Route baru: `POST /api/auth/forgot-password/send-otp` (200 generik untuk email tak terdaftar/nonaktif, 400 format salah, 429 cooldown + `sisaDetik`, 502 gagal kirim) dan `POST /api/auth/forgot-password/reset` (400 OTP salah/kedaluwarsa + `sisaPercobaan`, 429 percobaan habis, 403 akun nonaktif, 200 sukses)
  - Action lama `POST /api/auth { action: 'lupa-password' }` didelegasikan ke helper OTP yang sama (satu sumber kebenaran)
  - UI: komponen bersama `src/components/auth/FormLupaSandi.tsx` (2 tahap: email → OTP 6 digit + sandi baru + konfirmasi, kirim ulang dengan hitung mundur 60 detik, pesan generik, redirect `/login` setelah sukses) dipakai di **modal auth mode "lupa"** dan **halaman mandiri `/forgot-password`**; `KolomSandi` diekstrak ke `src/components/auth/KolomSandi.tsx`; `/reset-password` dialihkan ke `/forgot-password`
  - Migrasi `20261214063223_add_otp_code` (tabel `OtpCode` + indeks `email`) sudah diterapkan; `prisma generate` dijalankan agar Prisma Client mengenali `otpCode`
  - Verifikasi hemat (sesuai instruksi): `npx tsc --noEmit` 0 error; `npm test -- src/lib/__tests__/otp-lupa-sandi.test.ts src/components/auth/__tests__/ModalAuth.test.tsx` → **31 test PASS** (27 OTP + 4 ModalAuth). Full suite & `npm run build` belum dijalankan atas permintaan pemilik proyek
- Penyempurnaan Tahap 14 (belum di-commit) — siap ditinjau:
  - `/admin/pesanan` dirombak menjadi 3 tab alur kerja berbadge angka (Perlu Tindakan / Siap Diambil / Riwayat-Selesai) tanpa duplikasi; kartu antrean menampilkan kode, pembeli, total, ringkasan buku, jadwal, dan label aksi
  - Detail pesanan kini modal pop-up dengan empat info inti, panel keputusan aktif saja, collapsible untuk pembatalan/tindakan lanjutan/riwayat, serta footer sticky "Simpan Keputusan & Tutup"
  - Diskon Produk di form Kelola Buku (nominal/persen, masa berlaku, pratinjau) dan Diskon Transaksi di Penjualan Offline; snapshot `hargaNormal/nominalDiskon/hargaFinal` pada item online & offline
  - Laporan dan laba memakai uang riil setelah diskon; migrasi `20261211100000_tahap_14_diskon_produk_transaksi` diterapkan (19 migrasi)
  - Badge diskon selalu berbentuk persen ("Diskon X%") di Katalog, Detail Buku, Keranjang, dan Penjualan Offline via `persenDiskonTampilan`/`labelPersenDiskon` di `src/lib/diskon.ts` (PERSEN memakai nilai asli, NOMINAL dihitung `round(nominal/hargaNormal×100)`, dibatasi 1%–99%)
  - Penjualan Offline memakai combobox pencarian judul/kode (`src/components/PilihBukuCombobox.tsx`, tampil sisa stok + harga) dan mode **Judul Manual (non-katalog)**; item manual memakai `bookId: ''` + `manualTitle`, tidak mengurangi stok katalog, `costPrice` 0, dan dikecualikan dari perhitungan laba
  - Laporan Keuangan menambah periode **Mingguan** (Senin–Minggu WIB dari tanggal acuan), panel **Tren Pemasukan Online vs Offline** (per jam/hari/bulan sesuai periode), **Top 5 Buku Terlaris**, serta Riwayat Transaksi dipaginasi 20 per halaman; kartu ringkasan, titik grafik, Top 5, dan total riwayat dihitung lewat agregasi SQL (`date_trunc` + offset 7 jam WIB) dan pengurutan riwayat dilakukan di database
  - **Dashboard Admin `/admin` disederhanakan**: satu judul "Dashboard Admin" + satu baris identitas peran aktif (WIB), grid "Pintasan Cepat / AKSES MODUL" dihapus, diganti **empat kartu KPI** yang bisa diklik (Perlu Tindakan → `/admin/pesanan?tab=perlu-tindakan`, Siap Diambil → `/admin/pesanan?tab=siap-diambil`, Pemasukan Hari Ini → `/admin/laporan` khusus Admin Utama, Stok Menipis → `/admin/buku`) plus pratinjau **Antrean Perlu Tindakan** (maks 5 baris, klik membuka modal `?order=`) dan **Buku Stok Menipis** (maks 5 judul)
  - KPI dashboard dihitung di server (`src/lib/admin-dashboard.ts` + `src/app/api/admin/dashboard/route.ts`) memakai helper pesanan terpadu; `pemasukanHariIni` memakai semantik laporan (`paidAt` hari ini WIB & `paymentProofStatus='TERVERIFIKASI'`, SQL `refundNominal`/alokasi) sehingga bukan modal/laba (GR-03). Kartu Pemasukan untuk Admin Biasa tampil tanpa tautan (laporan tetap 403, GR-02)
  - **Modal `/admin/pesanan` dirapikan**: empat info inti (Kode & Pembeli, Daftar Buku, Total & Bukti Bayar, Jadwal Aktif) tampil sekali di atas; log teknis "Riwayat Status" diganti collapsible **Catatan Perjalanan Pesanan** berisi maksimal 3 kalimat alami (`ringkasRiwayatStatus`); blok "Item Pesanan" dan riwayat teknis di panel pembatalan dihapus; pesanan siap serah terima mendapat tombol utama **Selesaikan Pesanan (Buku Diserahkan)** (`POST /api/admin/jadwal/{id}` `action: SELESAIKAN`, syarat `bolehSerahTerimaPesanan` identik `validasiSelesai`) dengan "Batalkan Pesanan" & "Tindakan Jadwal Lanjutan" dilipat tertutup default
  - Verifikasi: `tsc --noEmit` 0 error, `npm test` 84 file / 640 test PASS, `npm run build` sukses (70 halaman), restart `app` & `db` sukses, smoke API/UI terverifikasi (periode mingguan 7 titik, Top 5, paginasi, penjualan manual tanpa stok/laba, 403 laporan untuk Admin Biasa, KPI pemasukan 88.000 saat uji `paidAt` hari ini lalu dipulihkan, penolakan 409 `SELESAIKAN` untuk pesanan belum siap, payload tanpa field modal/laba)

### Blocked
- (none)

## 6. Implementasi Tahap Selanjutnya

- **Tahap 1 s.d. Tahap 13**: Selesai, ditinjau, dan di-push sesuai konfirmasi pemilik proyek
- **Tahap 14**: Implementasi & dokumentasi selesai dan terverifikasi; **100% Siap Tinjauan Go-Live** — menunggu peninjauan pemilik proyek (GR-07)
- **Tahap berikutnya setelah peninjauan**: penandatanganan `docs/checklist-go-live.md`, rotasi kredensial produksi, lalu `git commit` / `git push` jika disetujui

Today's date: 29 November 2026

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
