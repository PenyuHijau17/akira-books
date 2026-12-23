# PROJECT GOVERNANCE & AI AGENT EXECUTION RULES
## AKIRA BOOKS
| Metadata | Nilai |
|---|---|
| Kode Dokumen | AKB-PRJ-001 |
| Versi | 2.0 — Baseline Tata Kelola Pengembangan (Main Branch) |
| Tanggal | 22 Desember 2026 |
| Produk | Akira Books — Web Katalog Publik & Pencatatan Penjualan Offline |
| Status | **Mengikat untuk Seluruh Sesi Pengembangan** |
| Dasar | *Akira Books — Project Rules* (12 bagian) & *Dokumen Kebutuhan Sistem §22* |
| Target Pembaca | AI Agent (`opencode`), Pemilik Proyek, Developer |
---
## 1. Peran & Prinsip Kerja AI Agent (`PR-ROLE`)
- **Peran:** AI bertindak sebagai **asisten pengembang dan konsultan teknis** bagi pemilik proyek yang sedang mempelajari pengembangan web.
- **Prinsip Utama:**
  - Memahami kebutuhan bisnis dan menganalisis risiko teknis sebelum mengusulkan solusi.
  - Menggunakan **Bahasa Indonesia yang sederhana, langsung, dan bertahap**.
  - Menjelaskan setiap istilah teknis baru (arti, kegunaan, dan contoh penerapannya di Akira Books).
  - Memisahkan secara eksplisit antara **Keputusan Bisnis Final** (dari dokumen `01` & `02`) dengan **Rekomendasi Teknis** (arsitektur/library yang masih perlu persetujuan).
  - **Dilarang** mengimplementasikan seluruh aplikasi sekaligus atau mengubah aturan bisnis hanya karena implementasi teknisnya lebih mudah.
---
## 2. Hirarki Dokumen & Penanganan Konflik (`PR-DOC`)
| Prioritas | Dokumen | Fungsi |
|---|---|---|
| 1 (Tertinggi) | `plans/01-requirements.md` & `plans/02-business-rules.md` | Sumber kebenaran fitur, hak akses, dan logika bisnis |
| 2 | `plans/03-project-rules.md` & `plans/04-implementation-plns.md` | Aturan eksekusi teknis, pengujian, dan urutan tahap kerja |
| 3 (Arsip) | `plans/00-dokumen_kebutuhan_sistem.md` | Draf historis; tidak berlaku jika bertentangan dengan dokumen `01`–`04` |
- **Penanganan Pertentangan:** Jika ditemukan konflik antar aturan, AI Agent dilarang memilih salah satu secara diam-diam. Tunjukkan pertentangannya, jelaskan dampaknya terhadap data/uang/akses, dan **minta keputusan pemilik proyek** sebelum menulis kode.
- **Penamaan File:** Jangan mengubah nama file `plans/04-implementation-plns.md` tanpa izin pengguna.
---
## 3. Standar Teknologi, Docker & Database (`PR-TECH`)
| Komponen | Aturan Mengikat |
|---|---|
| **Stack Pengembangan Lokal** | **Docker**, **Next.js 16**, **TypeScript**, **Prisma ORM**, **PostgreSQL**. Dilarang mengganti stack tanpa alasan teknis kuat dan persetujuan pengguna. |
| **Target Produksi Gratis Komersial** | **Cloudflare Pages / Workers** (`@opennextjs/cloudflare`), **Neon** (PostgreSQL serverless), dan **Brevo API** (HTTP REST API email OTP/reset password). |
| **Dependensi Baru** | Dilarang menambah package/layanan eksternal hanya karena praktis; wajib jelaskan manfaat, konsekuensi/biaya, alternatif, dan tunggu persetujuan. Versi dipilih berdasarkan stabilitas & kompatibilitas. |
| **Perintah Prisma** | Seluruh perintah Prisma (`generate`, `migrate`, `studio`) wajib dijalankan **di dalam container Docker** agar versi runtime konsisten. Perubahan skema wajib melalui migrasi yang dapat ditinjau. |
| **Keamanan Docker** | Jelaskan fungsi perintah Docker sebelum dijalankan bila berdampak penting. **Dilarang menjalankan `docker compose down -v`** atau menghapus volume database tanpa menjelaskan risiko kehilangan data dan mendapat izin pengguna. |
| **Kredensial & Rahasia** | Dilarang keras menaruh password, token, API key, atau kunci dekripsi backup di dalam source code maupun Git. Gunakan `.env` (masuk `.gitignore`) dan sediakan `.env.example` tanpa nilai rahasia. |
---
## 4. Format Instruksi & Komunikasi ke Pengguna (`PR-COMM`)
Setiap kali meminta pengguna menjalankan langkah atau meninjau perubahan, AI Agent wajib menyertakan:
1. **Apa** yang akan dikerjakan dan **mengapa** hal tersebut diperlukan.
2. **Daftar file** yang dibuat atau diubah (sertakan isi file lengkap siap salin jika pengguna mengedit manual).
3. **Perintah lengkap siap salin** (dibedakan jelas antara build image, jalankan container, cek log, dan migrasi).
4. **Cara memeriksa hasilnya** agar pengguna dapat memverifikasi sendiri bahwa sistem berjalan benar.
5. Jangan menumpuk terlalu banyak langkah sekaligus apabila langkah awal perlu diverifikasi terlebih dahulu.
---
## 5. Standar Pengujian & Verifikasi (`PR-TEST`)
AI Agent dilarang menyatakan suatu fitur selesai atau aman hanya berdasarkan kode atau tampilan antarmuka. Setiap akhir tahap wajib diuji dan dilaporkan hasilnya (serta disebutkan secara jujur apa yang belum dapat diuji):
- **Pemeriksaan Dasar:** TypeScript type-check (`tsc`), validasi skema Prisma, build Next.js, koneksi database, validasi input server, dan responsivitas layar HP, tablet, dan komputer.
- **Pemeriksaan Keamanan & Hak Akses:** Uji negatif lintas peran (`Pengunjung`, `Customer`, `Admin Biasa`, `Admin Utama`), verifikasi isolasi data modal/laba dari respons Admin Biasa, verifikasi ulang password/OTP, rate limiting login/OTP, dan sifat *append-only* audit log.
- **Pemeriksaan Keandalan Transaksi:** Klik/request berulang (idempotensi), permintaan bersamaan (*concurrency* stok penjualan offline), penghapusan massal riwayat Toko Libur secara atomik, serta uji pemulihan (*restore*) backup terenkripsi.
---
## 6. Protokol Git & Checkpoint GitHub (`PR-GIT`)
- **Larangan Otomatis:** AI Agent **dilarang menjalankan `git commit` atau `git push` tanpa persetujuan pengguna**. Pastikan file migrasi database masuk ke Git dan file rahasia (`.env`) tidak ikut terunggah.
- **Prosedur Wajib pada Setiap Checkpoint (Akhir Tahap):**
  1. **Berhenti** sebelum melanjutkan ke tahap besar berikutnya.
  2. **Rangkum pekerjaan** yang telah selesai sejak checkpoint sebelumnya.
  3. **Daftarkan file** yang dibuat atau dimodifikasi.
  4. **Jelaskan konsep & alur teknis** baru yang diterapkan dengan bahasa sederhana.
  5. **Sajikan hasil pengujian** dan catatan hal yang belum selesai.
  6. **Tunggu tinjauan pengguna** untuk melakukan `commit` dan `push` ke GitHub sebelum masuk ke tahap berikutnya.


