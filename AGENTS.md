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
- **Perbaikan UX & Keamanan Nomor WhatsApp Toko + Email Akun pada Template WhatsApp (belum di-commit) — siap ditinjau:**
  - `src/components/admin/ModalStatusToko.tsx`: bila `whatsappNumber` tersimpan tampil mode terkunci/baca saja (nomor + label "Nomor tersimpan") dengan tombol **Ganti Nomor**; klik membuka form **Nomor WhatsApp Baru** (boleh kosong untuk menonaktifkan tombol WA), kolom wajib **Kata Sandi Admin Utama**, tombol **Batal** & **Simpan Perubahan**; bila belum ada nomor tampil form **Nomor WhatsApp Toko** + Kata Sandi + **Simpan Nomor WhatsApp**. Semua aksi memakai indikator loading (`Menyimpan nomor…`) dan banner sukses/gagal; state `status`/`whatsappNumber` langsung diperbarui di klien tanpa reload manual (plus `onBerhasil` ke beranda)
  - `src/app/store-status/page.tsx`: fallback URL disamakan — mode terkunci + **Ganti Nomor**, form edit dengan Kata Sandi Admin Utama, kirim `PATCH /api/store-status`, state langsung diperbarui
  - `src/app/api/store-status/route.ts`: handler baru `PATCH` — 401 tanpa sesi, 403 bukan ADMIN_UTAMA (GR-02), 400 tanpa `adminPassword`, verifikasi hash sandi Admin Utama di DB via `verifikasiPasswordAdminUtama` (401 `'Kata Sandi Admin Utama tidak valid'`), 400 nomor tidak valid; `$transaction` simpan nomor ternormalisasi (string kosong → `null`) + audit append-only `UBAH_NOMOR_WHATSAPP_TOKO` tanpa kata sandi (GR-06). `POST` kini hanya buka/tutup toko dan menolak `whatsappNumber` (400) agar tidak ada jalur ubah nomor tanpa sandi
  - `src/lib/whatsappToko.ts`: `pesanWhatsappBuku`/`tautanWhatsappBuku` menerima `email` opsional; bila terisi menyisipkan `({email})` tepat setelah kata "saya" pertama: `Mas, saya ({email}) lihat di web Akira Books ada buku {Judul Buku} dengan harga Rp {Harga} yang menarik minat saya. Apakah masih tersedia?`; bila kosong/tidak login memakai template standar tanpa email
  - `src/components/ModalDetailBuku.tsx`: prop `emailPengguna`; bila `undefined` & non-admin, memuat email dari `/api/auth` saat modal dibuka lalu meneruskannya ke tautan WA. `src/components/TandaiBukuContext.tsx` (`PenggunaTandai` menambah `email`) + `src/app/katalog/[slug]/page.tsx` meneruskan `pengguna?.email` ke tautan WA tombol **Tanya via WhatsApp**
  - Test: `src/lib/__tests__/store-status-api.test.ts` (19, termasuk 9 kasus PATCH: 401/403/400/401 sandi salah/200 simpan/200 hapus/400 nomor invalid/400 tanpa parameter + audit tanpa sandi, serta POST menolak `whatsappNumber`), `src/lib/__tests__/whatsapp-toko.test.ts` (12, template email/login & tautan), `src/components/__tests__/ModalDetailBuku.test.tsx` (5, tautan memuat email login), `src/components/admin/__tests__/modal-status-toko.test.tsx` (2 baru: mode terkunci + Ganti Nomor, form saat belum ada nomor)
  - Verifikasi: `docker compose exec -T app npx tsc --noEmit` **0 error**; `docker compose exec -T app npm test` **97 file / 773 test PASS**; ESLint bersih pada file baru/helper (`ModalStatusToko.tsx`, test baru, `whatsappToko.ts`, test terkait); restart `app`; smoke runtime: guest PATCH → 401, Admin Biasa → 403, Admin Utama tanpa sandi → 400, sandi salah → 401, sandi benar + nomor `0812-3456-7890` → 200 `6281234567890`, GET store-status menampilkan nomor, POST berisi `whatsappNumber` → 400, PATCH kosong → 200 `null` lalu nomor asli DB dipulihkan (`6282323343714`), audit `UBAH_NOMOR_WHATSAPP_TOKO` tanpa sandi (`ada_sandi=0`); `/`, `/katalog`, `/katalog/<id>`, `/store-status` (admin) → 200, `/api/auth` mengembalikan `email`
- **Penyederhanaan Notifikasi Admin/Sistem Toko, Skeleton Kartu Beranda, dan Penghapusan Dashboard Admin (belum di-commit) — siap ditinjau:**
  - Notifikasi khusus Admin: `src/app/api/notifikasi/route.ts` menolak non-admin (401 tamu, 403 Customer/pengguna biasa) dan semua GET/POST hanya memakai filter Sistem Toko (`sistemSaja: true` + `daftarUserIdNotifikasiYatim`); parameter `userId` dari klien diabaikan. `src/app/api/notifikasi/akun/route.ts` + `daftarAkunNotifikasi` di `src/lib/notifikasiServer.ts` hanya mengembalikan satu kelompok `__sistem__` ("Sistem Toko"); `filterPanelSistem` mencakup kategori `SISTEM`, awalan `outbox:`/`sistem:`/`toko:`/`koreksi-offline:`, dan notifikasi yatim. Notifikasi pelanggan/pesanan online lama (`pesanan:`, `jadwal:`, `pengingat`, `auto-cancel`, `PEMBAYARAN`) tidak lagi tampil/dikembalikan
  - `src/app/notifikasi/page.tsx`: tamu → `/login?redirect=/notifikasi`, Customer/non-admin → `/katalog`, Admin Biasa & Admin Utama → panel; `src/app/notifikasi/NotifikasiInboxKlien.tsx` ditulis ulang menjadi satu panel Notifikasi (tab Proses/Selesai, Muat Ulang, Tandai Dibaca/Tandai Semua, kartu peringatan Sistem Toko + tautan) tanpa Level-1 pilih akun pelanggan
  - `src/lib/navigasiNotifikasi.ts`: `pelangganMemakaiInboxPesanan` → `false`, `hrefLencanaNotifikasi` hanya `/notifikasi` untuk admin (Customer/pengunjung `null`); `src/components/Header.tsx` hanya mengambil `/api/notifikasi?ringkas=1` dan mendengarkan `EVENT_NOTIFIKASI_BERUBAH` untuk admin; `src/middleware.ts` menambahkan `/notifikasi` ke `halamanButuhLogin`
  - Skeleton Beranda: komponen baru `src/components/BookCardSkeleton.tsx` meniru struktur `BookCard` (kartu landscape `rounded-[14px]`, sampul kanan `w-3/5 sm:w-2/3`, gradien kiri, badge+stok, judul 2 baris, penulis, harga, tombol aksi, `animate-pulse`, `aria-hidden` + `data-slot="book-card-skeleton"`); `src/app/page.tsx` memakai 6 skeleton di dalam `BookGrid` saat memuat (tanpa kotak placeholder tinggi tetap)
  - Dashboard Admin dihapus: `src/app/admin/page.tsx` tetap memvalidasi sesi/peran server-side (tamu → `/login?redirect=/admin`, non-admin → `/katalog`) lalu `redirect('/admin/laporan')`; `src/lib/navigasiAdmin.ts` menghapus menu `Dashboard Admin` (`MENU_ADMIN` kini 5 item; Admin Biasa 2 menu, Admin Utama 5); tautan `← Dashboard` di `src/app/admin/penjualan/PenjualanHubKlien.tsx` dihapus; komponen `DashboardKlien.tsx` dan API `/api/admin/dashboard` tidak dihapus
  - Test: `src/lib/__tests__/notifikasi-api.test.ts` (7, baru), `src/lib/__tests__/notifikasi-daftar-akun.test.ts` (3, diperbarui: hanya Sistem Toko, mengabaikan notifikasi pelanggan/pesanan/jadwal lama, menyertakan `koreksi-offline`), `src/components/__tests__/BookCardSkeleton.test.tsx` (2, baru), `navigasi-admin.test.ts` (5), `navigasi-notifikasi.test.ts` (7), `middleware-auth.test.ts` (+`/notifikasi`)
  - Verifikasi: `docker compose exec -T app npx tsc --noEmit` **0 error**; `docker compose exec -T app npm test` **96 file / 761 test PASS**; restart `app`; smoke runtime: `/` 200 (6 skeleton, placeholder lama tidak ada), tamu `/notifikasi` & `/admin` → 307 `/login`, Admin Utama & Admin Biasa `/admin` → 307 `/admin/laporan`, `/admin/laporan` Admin Utama 200, `/notifikasi` kedua admin 200 tanpa teks Level-1 pilih akun, `GET /api/notifikasi` Admin Utama 200 hanya Sistem Toko/koreksi-offline (tanpa notifikasi pelanggan/pesanan lama), `GET /api/notifikasi/akun` hanya `__sistem__`, tamu `/api/notifikasi*` → 401
- **Pembaruan UI: Modal Catat Penjualan, Riwayat di Laporan, Modal Tambah Banner, Detail Buku tanpa tautan (belum di-commit) — siap ditinjau:**
  - `src/components/ModalDetailBuku.tsx`: tautan **Buka halaman detail** (beserta `hrefHalamanDetail`/`slug`) dihapus; route `/katalog/[slug]` tetap sebagai fallback URL langsung
  - `src/lib/modalPenjualanKlien.ts`: event `EVENT_BUKA_CATAT_PENJUALAN` + `bukaModalCatatPenjualan()` dan `EVENT_PENJUALAN_BERUBAH` + `beritahuPenjualanBerubah()`
  - `src/components/admin/ModalCatatPenjualan.tsx`: modal pop-up form Catat Penjualan (saluran Offline/Online, Buku Katalog via combobox atau Judul Manual non-katalog, kuantitas, harga jual aktual, diskon transaksi NOMINAL/PERSEN + pratinjau total, catatan) tanpa tabel riwayat; sukses `POST /api/admin/penjualan-offline`, reset form, kirim event perubahan penjualan
  - `src/components/Header.tsx`: Menu Admin **Catat Penjualan** membuka modal tanpa pindah halaman; modal global dirender untuk admin di halaman mana pun
  - `src/app/admin/DashboardKlien.tsx` & `src/app/admin/penjualan/PenjualanHubKlien.tsx`: klik KPI/pintasan/tautan Catat Penjualan membuka modal; dashboard menyegarkan ringkasan saat event penjualan berubah
  - `src/app/admin/penjualan-offline/page.tsx`: jadi fallback redirect server-side (Admin Utama → `/admin/laporan`, Admin Biasa → `/admin`, tamu → `/login`, non-admin → `/katalog`); form inline lama tidak dipakai lagi
  - `src/app/admin/laporan/page.tsx`: menambah seksi **Riwayat Penjualan** lengkap (badge saluran, filter Semua/Offline/Online, total pemasukan, tombol Muat Ulang & Catat Penjualan, detail + koreksi harga, tombol **Edit** khusus Admin Utama) dan **Modal Edit Transaksi** (item, saluran, kuantitas, harga, diskon, catatan, pratinjau total, kolom wajib Kata Sandi Admin Utama → `PATCH /api/admin/penjualan-offline/[saleId]`); memuat ulang laporan/riwayat saat event penjualan berubah
  - `src/components/admin/ModalBannerForm.tsx`: modal pop-up Tambah/Ajukan Banner dengan Live Preview 16:9, input gambar (URL/data) + ringkasan gambar, judul, deskripsi, URL tujuan; `POST /api/admin/banner`; event `akira:banner:berubah` lewat `src/lib/modalBannerKlien.ts`
  - `src/app/page.tsx`: tombol **+ Tambah Banner** kini membuka modal (bukan navigasi); `src/components/BannerCarousel.tsx` memuat ulang carousel saat event banner berubah
  - `src/app/admin/banner/page.tsx`: form inline diganti tombol **+ Tambah/Ajukan Banner** yang membuka `ModalBannerForm`; daftar banner/tab status tetap dikelola di halaman
  - Test: `ModalDetailBuku.test.tsx` diperbarui (tanpa tautan Buka halaman detail), test baru `ModalCatatPenjualan.test.tsx` (3) dan `ModalBannerForm.test.tsx` (3)
  - Verifikasi: `npx tsc --noEmit` **0 error**; `npm test` **94 file / 752 test PASS**; smoke runtime: `/`, `/katalog`, `/admin/laporan`, `/admin/banner` → 200, `/admin/penjualan-offline` Admin Utama → 307 `/admin/laporan`, Admin Biasa → 307 `/admin`, `GET /api/admin/penjualan-offline` Admin Utama 200 & Admin Biasa 200 tanpa `labaHistoris`/`costPrice`
- **Edit Riwayat Penjualan (khusus Admin Utama) + Detail Buku Modal Pop-up (belum di-commit) — siap ditinjau:**
  - `src/lib/penjualanOffline.ts`: helper baru `validasiEditPenjualan` (saluran OFFLINE/ONLINE, kuantitas & harga bulat > 0, diskon NOMINAL/PERSEN, catatan maks 500) dan `hitungPenyesuaianStokEdit` (stok tersedia = total - reserved, selisih kuantitas, alasan bila kurang)
  - `src/app/api/admin/penjualan-offline/[saleId]/route.ts`: handler `PATCH` edit transaksi — 401 tanpa sesi, 403 bukan ADMIN_UTAMA (GR-02), 400 `adminPassword` kosong, 403 sandi salah via `verifikasiPasswordAdminUtama`, 400 input invalid, 404 sale/item tak ada, 409 stok kurang/sale bukan SELESAI; `$transaction` `Serializable` dengan `SELECT ... FOR UPDATE` sale + buku; update item (kuantitas, harga jual, hargaNormal/nominalDiskon/hargaFinal/costPrice/subtotal) dan sale (saluran, catatan, diskon transaksi, totalSebelumDiskon/nominalDiskonTransaksi/totalAkhir); selisih kuantitas item katalog menyesuaikan `stockTotal` + `status` + `StockMovement` (`Edit penjualan {saleId} ...`) secara atomik; item manual non-katalog tanpa stok & `costPrice` 0; audit append-only `EDIT_PENJUALAN_OFFLINE`/`EDIT_PENJUALAN_ONLINE` tanpa kata sandi (GR-06); respons disaring `saringPenjualanUntukPeran` (GR-03)
  - `src/app/api/admin/penjualan-offline/route.ts`: select sale daftar menambah `diskonTipe` & `diskonNilai` agar modal edit terisi nilai saat ini
  - `src/app/admin/penjualan-offline/page.tsx`: tombol **Edit** di setiap item Riwayat hanya untuk `peran === 'ADMIN_UTAMA'`; modal **Edit Transaksi** berisi pilihan item (bila multi-item), Saluran (`Offline (Booth CFD Klaten)` / `Online`), Kuantitas, Harga jual aktual per unit, Diskon Transaksi (Nominal/Persen), Catatan opsional, pratinjau total seluruh item, dan kolom wajib **Kata Sandi Admin Utama**; sukses memuat ulang daftar + detail + ringkasan
  - `src/components/ModalDetailBuku.tsx`: modal pop-up detail buku (memuat data lengkap dari `/api/katalog/[slug]`; nomor WA dari `/api/store-status` bila prop tidak dikirim) — sampul, judul, penulis, penerbit/tahun, kategori, kondisi, deskripsi, harga normal/diskon + badge persen, stok tersedia, tombol **Tanya / Pesan via WhatsApp** (non-admin, hanya bila nomor toko diatur), tombol **Kelola di Katalog** (admin; memanggil `onKelola` bila ada), tautan fallback `Buka halaman detail`
  - `src/components/BookCard.tsx`: prop `onLihatDetail?: (buku) => void`; klik area kartu, judul, atau `Lihat Detail` membuka modal tanpa pindah rute (klik dengan modifier/tombol tengah tetap membuka `href` di tab baru; klik tombol aksi admin/wishlist tidak memicu modal)
  - `src/app/katalog/page.tsx`: kartu katalog memakai modal detail; tombol `Kelola di Katalog` menutup modal detail lalu membuka `BookFormModal` mode edit (`GET /api/admin/buku/{id}`), setelah simpan memuat ulang daftar
  - `src/app/page.tsx`: kartu etalase Beranda memakai modal detail (admin melihat tautan Kelola di Katalog → `/katalog`); route `/katalog/[slug]` tetap dipertahankan sebagai fallback URL langsung/dibagikan
  - Test baru: `penjualan-offline-edit.test.ts` (12), `penjualan-offline-edit-db.test.ts` (2 — database nyata: 401/403/400/404/409, stok naik/turun + `StockMovement`, audit tanpa sandi, laporan & ringkasan pemasukan ikut berubah, item manual tanpa stok/modal), `ModalDetailBuku.test.tsx` (4 — termasuk tombol WA tersembunyi untuk admin & nomor kosong)
  - Verifikasi: `tsc --noEmit` **0 error**; `npm test` **92 file / 746 test PASS** (exit 0); restart `app`; smoke runtime: `PATCH` tanpa sesi → 401, Admin Biasa → 403, tanpa sandi → 400, sandi salah → 403, sandi benar sale tak dikenal → 404; alur nyata buat transaksi uji → PATCH Admin Utama (OFFLINE→ONLINE, qty 1→2, harga 120000, diskon NOMINAL 5000) → 200 `totalAkhir` 235000, stok buku 4→3, `StockMovement` & audit `EDIT_PENJUALAN_ONLINE` tercatat, muncul di riwayat filter Online; daftar Admin Biasa tanpa `labaHistoris`/`costPrice` dan PATCH ke transaksi nyata → 403; data & stok uji dikembalikan (audit append-only dipertahankan); `/`, `/katalog`, `/katalog/<slug>`, `/api/katalog/<slug>` → 200
- **Catat Penjualan gabungan Offline & Online + Nomor WhatsApp Toko (belum di-commit) — siap ditinjau:**
  - Skema & migrasi `20261217000000_saluran_penjualan_whatsapp_toko` (sudah diterapkan, 21 migrasi): `OfflineSale.saluran String @default("OFFLINE")` + indeks, `StoreStatus.whatsappNumber String?`
  - Helper baru: `src/lib/penjualanOffline.ts` (saluran/filter/ringkasan), `src/lib/statusToko.ts` (`normalisasiNomorWhatsapp`, `validasiNomorWhatsapp`), `src/lib/whatsappToko.ts` (`formatHargaWhatsapp`, `pesanWhatsappBuku`, `tautanWhatsappBuku` template "Mas, saya lihat di web Akira Books ada buku {Judul} dengan harga Rp {Harga} ...")
  - `src/lib/penjualanServer.ts`: `catatPenjualanOffline` menerima `saluran`; `ringkasanLaporanKeuangan` memisahkan transaksi `OFFLINE` vs `ONLINE` (transaksi Online manual digabung ke komponen & riwayat online tanpa menyentuh `Order`); helper `ringkasanPemasukanPenjualan` (`{semua, offline, online}`, tanpa laba/modal)
  - `src/app/api/admin/penjualan-offline/route.ts`: GET mendukung `?saluran=` + `ringkasanPemasukan`; POST memvalidasi saluran (400 `'Saluran penjualan harus Offline atau Online'`), audit `CATAT_PENJUALAN_ONLINE`/`CATAT_PENJUALAN_OFFLINE`
  - `src/app/admin/penjualan-offline/page.tsx`: judul **Catat Penjualan**; form menambah pilihan **Saluran** (`Offline (Booth CFD Klaten)` / `Online`); teks lama "keranjang pelanggan terdampak…" dihapus; Riwayat gabungan dengan badge saluran, filter `Semua/Offline/Online`, dan ringkasan total pemasukan sesuai filter
  - Label navigasi menjadi **Catat Penjualan** (`navigasiAdmin.ts`, `admin-dashboard.ts` pintasan/KPI, `notifikasiKartu.ts` `'Buka Catat Penjualan'`, catatan `PenjualanHubKlien.tsx`)
  - `src/app/api/store-status/route.ts`: GET publik menyertakan `whatsappNumber`; POST Admin Utama dua mode (`isOpen` atau `whatsappNumber`, normalisasi, kosong → null, audit `UBAH_NOMOR_WHATSAPP_TOKO`, toggle tidak menimpa nomor)
  - `ModalStatusToko.tsx` & `/store-status`: seksi **Nomor WhatsApp Toko** khusus Admin Utama (di `/store-status` peran dicek via `/api/auth`; API tetap 403 non-Admin Utama); `/katalog/[slug]` menampilkan tombol **Tanya via WhatsApp** ke `https://wa.me/{nomor}?text=...` bila nomor diatur, tersembunyi bila kosong/untuk admin
  - Test baru: `penjualan-saluran.test.ts` (11), `whatsapp-toko.test.ts` (9); test diperbarui: `store-status-api.test.ts` (13), `penjualan-offline-db.test.ts` (+1 saluran ONLINE), `navigasi-admin.test.ts`, `admin-dashboard.test.ts`, `notifikasi-kartu.test.ts`
  - Verifikasi: `tsc --noEmit` **0 error**; `npm test` **89 file / 728 test PASS** (exit 0); restart `app` agar route terbaru terkompilasi; smoke runtime: `/admin/penjualan-offline`, `/admin/penjualan`, `/admin/laporan`, `/admin` → 200, HTML memuat judul **Catat Penjualan** & select **Saluran** tanpa teks keranjang lama, `GET /api/admin/penjualan-offline` memuat `saluran` + `ringkasanPemasukan` (Admin Biasa tanpa `labaHistoris`), `POST` saluran invalid → 400, `GET /api/store-status` memuat `whatsappNumber`, `POST { whatsappNumber }` Admin Biasa → 403, invalid → 400, Admin Utama → 200 tersimpan `6281234567890`, toggle `isOpen` mempertahankan nomor, string kosong menghapus nomor, body tanpa parameter → 400
- **Mode Katalog Publik + Pencatatan Penjualan Offline (belum di-commit) — siap ditinjau:**
  - Saklar pusat `src/lib/fiturOnline.ts` (`PESANAN_ONLINE_AKTIF = false`, `PESAN_NONAKTIF_ONLINE`, `adalahApiPemesananOnline()`, `responsPemesananOnlineNonaktif()` → **410 Gone**); satu-satunya berkas yang perlu diubah untuk mengaktifkan alur online kembali
  - `src/middleware.ts` memblokir seluruh awalan API pemesanan online sebelum pemeriksaan `butuhLogin()` (410) dan mengalihkan halaman online sebelum cek login lewat `tujuanPengalihanHalamanOnline()` (`/keranjang`, `/checkout`, `/pesanan*` → `/`; `/admin/{pesanan,qris,refund,jadwal,pembayaran,pembatalan}` → `/admin`), dilengkapi guard per-handler di `api/keranjang`, `api/checkout`, `api/pesanan`, `api/pesanan/[id]`, `api/pembayaran/{bukti,bukti/[id],metode,tenggat,cron}`, `api/jadwal`, `api/pembatalan`, `api/qris`, `api/qris/gambar/[id]`
  - Enam halaman dialihkan **tanpa menghapus berkas**: `/keranjang`, `/checkout`, `/pesanan`, `/pesanan/[id]` → `/`; `/admin/pesanan`, `/admin/qris` → `/admin` (komponen lama `PesananTerpaduKlien`, `ModalDetailPesanan`, `PanelJadwal/Pembayaran/Pembatalan`, `ModalKelolaQris` tetap tersimpan untuk re-enable)
  - `src/instrumentation.ts` hanya menjalankan `jalankanTugasBackup()`; penjadwal pembayaran online (auto-cancel, no-show, pengingat 2 jam) tidak dijalankan agar tidak membebani DB di lingkungan serverless, sedangkan kode penjadwal tetap utuh
  - Beranda (`src/app/page.tsx`): hero/kartu stok/Footer bernarasi katalog + pembelian langsung di **Booth CFD Klaten (Minggu pagi, tutup 09.00 WIB)**; tombol "Cara Pemesanan", langkah checkout 01–03, dan "judul siap dipesan hari ini" dihapus; kartu Jadwal Booth statis (`TEKS_BOOTH_CFD`); Status Toko interaktif (Admin Utama), tombol Tambah Banner, dan Kelola Buku di kartu Judul Tersedia dipertahankan
  - `src/components/BookCard.tsx` kehilangan prop/tombol keranjang; Katalog & Detail Buku tanpa tombol beli online, detail menampilkan panel "Informasi Pembelian" + "Cara Membeli" (booth CFD Klaten) dan Footer hanya Tandai/Kelola; `/ditandai` tetap aktif sebagai wishlist
  - Header/Footer: tautan Keranjang & Pesanan Saya dihapus (Katalog, Tema, Masuk/Daftar/Akun Saya, Menu Admin tetap); `src/lib/aksesBelanja.ts` `TAUTAN_NAVIGASI` = Katalog + Akun (`khususPelanggan` disimpan untuk re-enable); teks ModalAuth disesuaikan
  - Dashboard Admin: `susunKartuKpiDashboard` → **3 KPI** (`Penjualan Hari Ini` → `/admin/penjualan-offline`, `Pemasukan Hari Ini` → `/admin/laporan` hanya Admin Utama, `Total Judul Buku` → `/admin/buku`); `pratinjau` dan seluruh query `Order` dihapus dari `src/lib/admin-dashboard.ts` + `api/admin/dashboard` + `DashboardKlien.tsx`; `daftarPintasanAdmin` = Penjualan Offline, Kelola Buku, (+ Laporan Keuangan untuk Admin Utama). `Penjualan Hari Ini` = jumlah `OfflineSale` `SELESAI` hari ini WIB, `Pemasukan Hari Ini` = pendapatan riil offline (semantik Laporan), `Total Judul Buku` = buku non-merge `TERSEDIA`/`SEDANG_DIPESAN`
  - `src/lib/navigasiAdmin.ts`: `MODUL_PENJUALAN` tinggal `/admin/penjualan-offline`; `PenjualanHubKlien.tsx` ditulis ulang tanpa modal QRIS/badge unimplemented
  - Test diperbarui: `admin-dashboard.test.ts` (22), `navigasi-admin.test.ts` (5), `akses-belanja.test.ts` (21), `akses-belanja-api.test.ts` (8 — GET/POST → 410 tanpa memanggil `getSessionUser`), `middleware-auth.test.ts` (+3 test pengalihan halaman), `ModalAuth.test.tsx` (teks baru), helper lama dipertahankan agar riwayat test tetap lulus
  - Verifikasi: `tsc --noEmit` **0 error**; `npm test` **87 file / 701 test PASS** (exit 0); smoke runtime: `/`, `/katalog`, `/katalog/<slug>`, `/ditandai`, `/admin`, `/admin/penjualan`, `/admin/penjualan-offline` → 200; `/keranjang`, `/checkout`, `/pesanan`, `/pesanan/<id>` → 307 ke `/`; `/admin/pesanan`, `/admin/qris` → 307 ke `/admin` (guest lanjut ke `/login?redirect=/admin`); `POST /api/keranjang`, `GET /api/pesanan`, `POST /api/pembayaran/bukti`, `GET /api/jadwal`, `GET /api/admin/qris`, `GET /api/admin/pesanan` → 410; `GET /api/admin/dashboard` → 401 guest dan 3 KPI tanpa `pratinjau`/`costPrice`/`laba` untuk admin (pintasan 3 untuk Admin Utama, 2 untuk Admin Biasa); `/api/admin/{penjualan-offline,laporan,buku,banner}`, `/api/store-status`, `/api/auth` → 200; HTML beranda/katalog tanpa teks "Keranjang", "Pesanan Saya", "Cara Pemesanan"
  - Catatan: butir-butir di bawah adalah pekerjaan yang sudah di-commit pada `b1730f4`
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

- **Mode operasional aktif**: Katalog Publik + Pencatatan Penjualan Offline; alur pemesanan online/QRIS dinonaktifkan sementara lewat `src/lib/fiturOnline.ts` (410 + redirect) tanpa menghapus kode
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
