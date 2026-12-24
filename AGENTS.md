# AGENTS.md — PANDUAN EKSEKUSI AI AGENT (`opencode`)
## AKIRA BOOKS

| Metadata | Nilai |
|---|---|
| Kode Dokumen | AKB-AGT-001 |
| Versi | 2.0 — Aktif (Main Branch: Web Katalog Publik, Pencatatan Penjualan Offline & Manajemen Akun) |
| Tanggal | 22 Desember 2026 |
| Produk | Akira Books — Web Katalog Publik & Pencatatan Penjualan Offline (**Booth CFD Klaten**) |
| Target Pembaca | AI Agent (`opencode`), Developer, Pemilik Proyek |
| Bahasa Dokumen | Bahasa Indonesia |

> **Aturan Interpretasi:** Dokumen ini adalah **pintu masuk utama** bagi AI Agent (`opencode`) sebelum menganalisis, merancang, atau menulis kode di dalam repositori proyek web **Akira Books**. AI Agent wajib membaca dokumen terkait di folder `plans/` sebelum menjalankan tugas apa pun.

---

## 1. Peta Dokumentasi Proyek (`plans/`)

| File Dokumen | Kode | Peran & Hirarki Acuan |
|---|---|---|
| `plans/01-requirements.md` | AKB-REQ-LL-001 | **Acuan Utama Fitur & Kebutuhan Sistem** (`FR-xxx`, `NFR-xxx`, `AC-xxx`, matriks peran, UI/UX, batasan MVP) |
| `plans/02-business-rules.md` | AKB-BRL-LL-001 | **Acuan Utama Aturan Bisnis & Logika Transaksi** (`BR-xxx`, *state machine*, invarian stok/uang, konsistensi teknis, daftar keputusan) |
| `plans/03-project-rules.md` | AKB-PRJ-001 | **Aturan Kerja AI Agent & Standar Pengembangan** (`PR-xxx`, stack teknologi, Docker, Prisma, pengujian, aturan Git & Checkpoint) |
| `plans/04-implementation-plns.md` | AKB-IMP-001 | **Peta Jalan Implementasi Bertahap** (Tahap 1–6, 11–14 aktif; Tahap 7–10 diarsipkan ke branch `e-commerce`) |
| `plans/05-database-erd.md` | AKB-ERD-001 | **Rancangan Struktur Database (ERD)** (Acuan relasi tabel sebelum penyusunan `prisma/schema.prisma`) |
| `plans/00-dokumen_kebutuhan_sistem.md` | AKB-HIST-000 | **Draf Awal / Historis** *(Bukan acuan utama jika bertentangan dengan dokumen `01`–`05`)* |
| `plans/99-history-log.md` | AKB-HIST-001 | **Arsip Log Tahap 1–13 & Riwayat Lama** *(Tidak perlu dibaca setiap sesi kecuali melacak riwayat lama)* |

> **Larangan Penamaan File:** Dilarang mengubah nama file `plans/04-implementation-plns.md` tanpa izin eksplisit pemilik proyek.

### Dokumentasi Operasional (`docs/`)

| File Dokumen | Kode | Peran |
|---|---|---|
| `docs/panduan-customer.md` | AKB-PND-CUS-001 | Panduan alur Customer/Pengunjung (katalog, pencarian, filter, wishlist, akun, info Booth CFD Klaten) |
| `docs/panduan-admin.md` | AKB-PND-ADM-001 | Panduan Admin Biasa & Admin Utama (buku/modal, Toko Libur, banner, penjualan offline, laporan, backup/restore) |
| `docs/checklist-go-live.md` | AKB-CHK-GOLIVE-001 | Checklist rotasi kredensial, `.env` produksi (**Cloudflare Pages + Neon + Brevo API**), verifikasi backup, dan penandatanganan |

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
   - Verifikasi akhir cukup sekali per perubahan: `docker compose exec -T app npx tsc --noEmit` + test terkait; jalankan full suite/npm run build hanya bila perubahan lintas modul atau diminta pengguna. Setelah verifikasi PASS, otomatis jalankan `docker compose restart app` (atau docker compose up -d --build jika ada perubahan dependensi/build/env) agar perubahan langsung aktif di localhost:3000.
   - Laporkan hasil ringkas (file berubah, perintah verifikasi, status PASS/FAIL), bukan log mentah.
3. **Larangan editor encoding:** jangan mengganti teks non-ASCII (em dash, titik tengah, panah) lewat replace massal PowerShell; gunakan `edit` tool agar UTF-8 tetap bersih.

---

## 3. Guardrails Kritis (Invarian Sistem)

| ID | Batasan Kritis | Penegakan |
|---|---|---|
| GR-01 | **Stack Terkunci** | **Lokal:** Docker, Next.js 16, TypeScript, Prisma ORM, PostgreSQL. **Target Produksi Gratis Komersial:** **Cloudflare Pages / Workers** (`@opennextjs/cloudflare`), **Neon** (PostgreSQL serverless), dan **Brevo API** (HTTP REST API email OTP/reset password, bukan TCP SMTP `nodemailer`). Dilarang menambah layanan eksternal tanpa persetujuan. |
| GR-02 | **Otorisasi Server-Side** | Semua hak akses (`Pengunjung`, `Customer`, `Admin Biasa`, `Admin Utama`) wajib divalidasi di server, bukan hanya menyembunyikan tombol UI. |
| GR-03 | **Isolasi Modal & Laba** | Data **modal & keuntungan** dilarang keras muncul di UI, respons API, DTO, atau payload browser untuk **Admin Biasa**. |
| GR-04 | **Admin Utama Tunggal** | Sistem hanya memiliki **1 Admin Utama**. Tidak ada eskalasi ke Admin Utama kedua. |
| GR-05 | **Pemisahan Domain Status** | Status Buku, Pengajuan Banner, Banner Terbit, dan Penjualan Offline wajib disimpan secara terpisah. |
| GR-06 | **Audit Immutable** | Audit administratif bersifat *append-only* (tidak dapat diubah/dihapus melalui aplikasi oleh siapa pun) dan hanya dibaca Admin Utama. |
| GR-07 | **Checkpoint GitHub** | Kerjakan satu tahap pada satu waktu, jalankan verifikasi, lalu berhenti untuk ditinjau pengguna sebelum `git commit` / `git push`. |
| GR-08 | **Model Stok Per Judul** | Setiap judul buku memiliki sekumpulan stok total numerik (`integer >= 0`) dan modal per unit tanpa pemisahan data fisik/kondisi per eksemplar. |
| GR-09 | **Fokus Ruang Lingkup `main` vs `e-commerce`** | Branch `main` berfokus pada **Web Katalog Publik, Pencatatan Penjualan Offline, Banner Promosi, Toko Libur, dan Manajemen Akun Pengguna** untuk **Booth CFD Klaten (buka Minggu pagi, tutup 09.00 WIB)**. Seluruh fitur transaksi/checkout online (keranjang, QRIS, verifikasi 2 tahap, jadwal ambil, batal & *refund*) telah **diarsipkan ke branch `e-commerce`**. |
| GR-10 | **Unit Testing & Kualitas Kode** | Setiap implementasi tahap baru wajib disertai file unit test (`*.test.ts`) untuk logika bisnis, RBAC, dan guardrails terkait (GR-03, GR-06). Sebelum dianggap selesai, kode wajib lulus `docker compose exec app npx tsc --noEmit` (0 error) dan `docker compose exec app npm test` (semua test PASS). |

---

## 4. Daftar Keputusan Bisnis (`OD-xx`)

| ID | Keputusan |
|---|---|
| OD-01 | **Diarsipkan** ke branch `e-commerce` (urutan status jadwal & pembayaran online) |
| OD-02 | Kolom `mergedIntoBookId` di `Book` untuk merge duplikat khusus Admin Utama; `stockTotal` dipindahkan ke buku utama |
| OD-03 | **Diarsipkan** ke branch `e-commerce` (alokasi nominal 1 bukti QRIS multi-pesanan) |
| OD-04 | Banner Promosi aktif di `main` (maks. 3 pending/admin biasa, maks. 7 aktif global, autoplay 5 detik, judul maks. 60 karakter, deskripsi maks. 140 karakter); upload gambar JPG/PNG/WebP maks. 5 MB |
| OD-05 | **Lupa Kata Sandi & OTP memakai 6 digit via Brevo API** (HTTP REST API, gratis 300 email/hari, kompatibel Cloudflare Pages; fallback log terminal saat kredensial kosong). Kode berlaku 5 menit, jeda kirim ulang 60 detik, maks. 5 percobaan salah, respons generik (anti-enumerasi), reset mencabut semua sesi aktif + audit *append-only*. |

---

## 5. Protokol Work State

### Active (Ringkas — Branch `main`)
- **Arah produk & lokasi:** Branch `main` beroperasi sebagai **Web Katalog Publik, Pencatatan Penjualan Offline, dan Manajemen Akun Pengguna** untuk **Booth CFD Klaten (buka Minggu pagi, tutup 09.00 WIB)**.
- **Pengelolaan Penjualan & Laporan:** Modal Catat Penjualan gabungan (`OFFLINE` / `ONLINE`), diskon nominal-only (opsi persen dihapus), pembeli opsional non-Admin Utama, **Top Pembeli** 2 tab (Jumlah / Nominal), **Grafik Tren** 2 batang full-width, periode laporan `Harian` / `Mingguan` / `Bulanan` WIB, dan **Modal Riwayat Transaksi**.
- **Pengelolaan Katalog, Toko & Akun:** Modal Detail Buku + tombol WhatsApp toko (dilengkapi email akun bila login), manajemen Nomor WhatsApp Toko dengan verifikasi kata sandi Admin Utama (`PATCH /api/store-status`), sesi login multi-perangkat (hanya membersihkan sesi kedaluwarsa), Toast Global, dan Banner Promosi live preview 16:9.
- **Notifikasi:** Dihapus dari Header & navigasi pelanggan; hanya digunakan untuk kebutuhan internal sistem/admin.
- **Kualitas terakhir terverifikasi:** `tsc --noEmit` 0 error; `npm test` 104 file / 801+ test PASS; migrasi Prisma lokal sudah *in sync*.

*(Catatan riwayat rinci perubahan sebelumnya telah diarsipkan ke `plans/99-history-log.md` agar hemat token saat dibaca AI Agent.)*

### Blocked
- (none)

---

## 6. Implementasi Tahap Selanjutnya

- **Tahap 1–6 & 11–12:** Selesai di branch `main` (Tahap 7–10 diarsipkan ke branch `e-commerce`).
- **Tahap 13–14 (Aktif):** Penyesuaian backup *serverless* (ekspor JSON via Prisma + enkripsi Web Crypto API), penggantian pengiriman email dari SMTP `nodemailer` ke **Brevo API**, serta persiapan migrasi produksi gratis ke **Cloudflare Pages + Neon**.
- **Checkpoint GitHub:** Tunggu tinjauan pemilik proyek sebelum `git commit` / `git push` (GR-07).

Today's date: 22 Desember 2026

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->