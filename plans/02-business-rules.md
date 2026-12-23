# BUSINESS RULES & DOMAIN INVARIANTS — LOW LEVEL
## AKIRA BOOKS
| Metadata | Nilai |
|---|---|
| Kode Dokumen | AKB-BRL-LL-001 |
| Versi | 2.0 — Baseline Web Katalog Publik, Pencatatan Penjualan Offline & Manajemen Akun |
| Tanggal | 22 Desember 2026 |
| Produk | Akira Books — Web Katalog Publik & Pencatatan Penjualan Offline |
| Status | **Acuan Wajib Validasi Server & Database (Main Branch)** |
| Dasar | *Akira Books — Business Rules* (19 bagian), *Requirements*, & Keputusan Pemilik Proyek |
| Bahasa Produk | Bahasa Indonesia |
> **Aturan Interpretasi:** Dokumen ini berisi aturan bisnis mengikat (`BR-xxx`), matriks transisi status (*state machine*), invarian konsistensi teknis, serta daftar keputusan terbuka (`OD-xxx`) yang berlaku pada branch `main` (**Web Katalog Publik, Pencatatan Penjualan Offline, dan Manajemen Akun Pengguna**). Aturan transaksi online/checkout sebelumnya telah diarsipkan ke branch `e-commerce`.
---
## 1. Aturan Bisnis Lintas Modul (`BR-001` s.d. `BR-018`)
| ID | Kategori | Aturan Bisnis Mengikat |
|---|---|---|
| `BR-001` | Sumber Kebenaran | Database dan server adalah *single source of truth* untuk status, stok, akun, dan riwayat penjualan offline. |
| `BR-002` | Otorisasi Server | Semua validasi hak akses diperiksa di server; menyembunyikan menu/tombol di UI tidak dianggap pengamanan. |
| `BR-003` | Isolasi Data Customer | Customer hanya dapat membaca/mengubah profil dan notifikasi miliknya sendiri. |
| `BR-004` | Isolasi Modal & Laba | Admin Biasa dilarang keras melihat atau mengubah modal & laba; field modal/laba tidak boleh ada dalam respons API, DTO, atau payload HTML/JSON untuk Admin Biasa. |
| `BR-005` | Admin Utama Tunggal | Sistem hanya memiliki **1 Admin Utama** (pemilik toko). Tidak ada mekanisme eskalasi ke Admin Utama kedua. |
| `BR-006` | Pemisahan Status | Status Buku, Pengajuan Banner, Banner Terbit, dan Penjualan Offline wajib disimpan pada atribut/kolom terpisah. |
| `BR-007` | Idempotensi & Anti-Duplikasi | Pengulangan request akibat klik ganda atau gangguan jaringan tidak boleh menciptakan pencatatan penjualan offline, pengurangan stok, notifikasi, atau catatan audit ganda. |
| `BR-008` | Waktu Server & WIB | Seluruh pencatatan waktu dan validasi menggunakan waktu server; tampilan antarmuka menggunakan zona waktu `Asia/Jakarta` (WIB). |
| `BR-009` | Validasi Toko Libur | Saat toko tutup atau status toko gagal diverifikasi, status libur tetap tampil di katalog publik sementara pencatatan penjualan offline tetap berjalan normal. |
| `BR-010` | Lokasi Fisik Terstandar | Seluruh penyebutan lokasi operasional fisik distandarkan menjadi **Booth CFD Klaten (buka Minggu pagi, tutup 09.00 WIB)**. |
| `BR-011` | Realisasi Laba Kotor | `Laba Kotor = Kuantitas × (Harga Jual Aktual - Modal per Unit)`. Laba terealisasi saat penjualan offline tercatat (`Selesai`). |
| `BR-012` | Retensi Laba Historis | Koreksi modal per unit oleh Admin Utama wajib alasan & riwayat, tidak menghapus laba historis, dan ditampilkan terpisah dari hasil hitung ulang modal terbaru. |
| `BR-013` | Koreksi Harga Offline | Usulan koreksi harga penjualan offline oleh Admin Biasa/Utama wajib alasan dan hanya berlaku setelah disetujui Admin Utama; sebelum disetujui, harga dan laba lama tetap aktif. |
| `BR-014` | Kapasitas & Edit Banner | Maksimal **3 pengajuan pending** per Admin Biasa; maksimal **7 banner aktif** bersamaan (tanpa auto-replace); banner terbit tidak bisa diedit (hapus permanen lalu buat baru); duplikat kombinasi gambar + URL pada banner aktif dilarang. |
| `BR-015` | Audit Append-Only | Audit administratif bersifat *immutable* (tidak dapat diedit/dihapus via aplikasi oleh siapa pun, termasuk Admin Utama) dan hanya dibaca Admin Utama. |
| `BR-016` | Pengiriman Email OTP | Pada target produksi serverless (**Cloudflare Pages**), pengiriman email OTP & reset password wajib menggunakan HTTP REST API (**Brevo API**), bukan koneksi TCP SMTP (`nodemailer`). |
| `BR-017` | Backup Serverless | Backup data produksi pada **Cloudflare Pages + Neon** menggunakan ekspor JSON via Prisma + enkripsi **Web Crypto API** (unduhan langsung atau Cloudflare Cron/R2) ditambah *Point-in-Time Restore* bawaan Neon. |
| `BR-018` | Model Stok Agregat per Judul | **Keputusan Bisnis Final:** Setiap master judul buku memiliki satu kumpulan stok total numerik (`integer >= 0`) dan satu nilai modal per unit aktif tanpa memisahkan data fisik maupun rincian kondisi per eksemplar. |
> **Catatan Arsip (`e-commerce`):** Aturan terkait keranjang belanja, checkout atomik online, pembayaran QRIS, verifikasi 2 tahap, tenggat 24 jam, jeda timer, jadwal pengambilan online, pembatalan pesanan online, dan *refund* telah diarsipkan ke branch `e-commerce`.
---
## 2. State Machine: Domain Status Aktif (Branch `main`)
### 2.1 Daftar Enum Status per Domain
| Domain Status | Nilai Status Resmi | Keterangan Kepemilikan |
|---|---|---|
| **Buku** | `TERSEDIA`, `TERJUAL`, `NONAKTIF` | Status `SEDANG_DIPESAN` hanya aktif pada branch `e-commerce` |
| **Penjualan Offline** | `SELESAI` | Langsung selesai saat dicatat di Booth CFD Klaten |
| **Koreksi Harga Offline** | `PENDING`, `DISETUJUI`, `DITOLAK` | Hanya Admin Utama yang dapat menyetujui/menolak |
| **Pengajuan Banner** | `Menunggu Persetujuan`, `Disetujui`, `Ditolak`, `Dibatalkan` | Kuota maks. 3 `Menunggu Persetujuan` per Admin Biasa |
| **Banner Terbit** | `Aktif`, `Nonaktif` | Kuota maks. 7 `Aktif` secara global |
---
## 3. Invarian Teknis & Konsistensi Data
1. **Penguncian Stok Agregat (*Concurrency*):** Operasi pencatatan penjualan offline wajib memakai transaksi database dengan *row-level locking* (`SELECT ... FOR UPDATE`) pada baris master buku (`Book`) sehingga `stockTotal >= requestedQty` selalu terjamin dan tidak pernah minus.
2. **Audit Log Append-Only:** Tabel audit log tidak boleh memiliki endpoint `UPDATE` maupun `DELETE` di lapisan aplikasi, dan diperkuat pembatasan hak akses di level database.
3. **Sinkronisasi Toko Libur:** Penghapusan massal riwayat Toko Libur dilakukan dalam satu transaksi atomik; jika satu baris gagal dihapus, seluruh penghapusan dibatalkan (*rollback*).
---
## 4. Register Keputusan Terbuka (`OD-xxx`)
| ID | Topik | Status & Keputusan |
|---|---|---|
| `OD-01` | **Urutan Status Jadwal & Pembayaran Online** | **Diarsipkan** ke branch `e-commerce` |
| `OD-02` | **Aturan Merge Buku Duplikat** | Fitur *Merge* khusus Admin Utama yang menjumlahkan `stockTotal` ke master buku tujuan sambil mempertahankan referensi ID historis pada transaksi lama |
| `OD-03` | **Validasi Nominal 1 Bukti QRIS Multi-Pesanan** | **Diarsipkan** ke branch `e-commerce` |
| `OD-04` | **Spesifikasi Banner & Penyedia Email** | Penyedia email produksi ditetapkan menggunakan **Brevo API** (HTTP REST API, gratis 300 email/hari); spesifikasi autoplay banner 5 detik, judul maks. 60 karakter, deskripsi maks. 140 karakter |


