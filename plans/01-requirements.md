# SOFTWARE & BUSINESS REQUIREMENTS SPECIFICATION (SRS/BRD) — LOW LEVEL
## AKIRA BOOKS
| Metadata | Nilai |
|---|---|
| Kode Dokumen | AKB-REQ-LL-001 |
| Versi | 2.0 — Baseline Web Katalog Publik, Pencatatan Penjualan Offline & Manajemen Akun |
| Tanggal | 22 Desember 2026 |
| Produk | Akira Books — Web Katalog Publik & Pencatatan Penjualan Offline |
| Status | **Aktif (Main Branch) — Fitur E-Commerce Diarsipkan ke Branch `e-commerce`** |
| Dasar | *Akira Books — Requirements* (23 bagian), *Dokumen Kebutuhan Sistem v1.0*, & Keputusan Pemilik Proyek |
| Bahasa Produk | Bahasa Indonesia (100% antarmuka, validasi, notifikasi, status) |
| Audiens | Pemilik Proyek (Admin Utama), AI Agent (`opencode`), Developer, QA |
> **Aturan Interpretasi:** Dokumen ini memecah seluruh kebutuhan sistem Akira Books menjadi unit fungsional (`FR-xxx`), non-fungsional (`NFR-xxx`), dan kriteria penerimaan (`AC-xxx`) yang terukur dan dapat diuji. Aturan logika lintas proses dan poin keputusan terbuka yang tersisa dirinci pada `plans/02-business-rules.md`.
---
## 1. Ringkasan Eksekutif & Sasaran Bisnis
**Akira Books** (branch `main`) adalah aplikasi web satu toko (bukan marketplace) untuk **Web Katalog Publik, Pencatatan Penjualan Offline, dan Manajemen Akun Pengguna** yang mendukung operasional **Booth CFD Klaten (buka Minggu pagi, tutup 09.00 WIB)**. Seluruh fitur transaksi/checkout online sebelumnya (keranjang, pembayaran QRIS, verifikasi 2 tahap, dan jadwal pengambilan) sudah diarsipkan ke branch `e-commerce`.
### 1.1 Sasaran Bisnis (OBJ)
| ID | Masalah Operasional | Sasaran Bisnis | Bukti Keberhasilan Fungsional |
|---|---|---|---|
| OBJ-01 | Katalog tersebar di percakapan WA | Katalog online terpusat & banner promosi | Pengunjung mencari, memfilter, melihat detail buku & banner aktif |
| OBJ-02 | Transaksi online diarsipkan | Pemisahan ruang lingkup branch `main` vs `e-commerce` | Fitur keranjang, checkout & QRIS tidak aktif di branch `main` (diarsipkan ke `e-commerce`) |
| OBJ-03 | Stok rawan tidak sinkron saat jualan di lapak | Pencatatan stok agregat `integer >= 0` & kontrol Toko Libur | Tidak ada stok negatif saat pencatatan penjualan offline di Booth CFD Klaten[cite: 1] |
| OBJ-04 | Informasi buka/tutup booth tersebar | Status buka/tutup manual & informasi lokasi terstandar | Pengunjung melihat lokasi **Booth CFD Klaten (buka Minggu pagi, tutup 09.00 WIB)** & status Toko Libur |
| OBJ-05 | Pencatatan jual lapak & modal manual | Penjualan offline & kalkulasi laba kotor otomatis | Stok langsung berkurang sesuai kuantitas & laba kotor tercatat akurat[cite: 1] |
| OBJ-06 | Data modal & laporan sensitif | Pemisahan hak akses Admin Biasa vs Admin Utama | Admin Biasa tidak dapat melihat modal/laporan di UI maupun API |
| OBJ-07 | Koreksi data tanpa jejak audit | Audit log *append-only* & riwayat koreksi | Pelaku, waktu, alasan, nilai lama/baru tercatat permanen |
| OBJ-08 | Risiko kehilangan data & media | Backup otomatis harian (retensi 30 hari) & manual terenkripsi `age` / Web Crypto | Database dan seluruh file media dapat dipulihkan lewat uji restore |
### 1.2 Ruang Lingkup MVP
- **In-Scope MVP (Branch `main`):** Autentikasi & 4 peran pengguna; keamanan login, OTP tindakan sensitif, pemulihan akun & kode cadangan; katalog publik, pencarian, filter & detail buku; pengelolaan master buku berbasis **kuantitas stok total (`integer >= 0`) per judul** & kategori; modal per unit buku khusus Admin Utama; fitur **Toko Libur** (buka/tutup manual + riwayat + polling 5 detik); **Banner Promosi** (pengajuan Admin Biasa maks. 3 pending, manajemen Admin Utama maks. 7 aktif, carousel); penjualan offline & koreksi harga di **Booth CFD Klaten**; laporan keuangan khusus Admin Utama; notifikasi dalam website; audit log *immutable*; backup terenkripsi; UI responsif tema kertas klasik (krem & cokelat) 100% Bahasa Indonesia[cite: 1].
- **Out-of-Scope MVP (Diarsipkan ke Branch `e-commerce`):** Keranjang belanja & checkout atomik online; pembayaran QRIS & verifikasi bukti bayar 2 tahap; tenggat 24 jam & pengingat pembayaran 2 jam; jadwal pengambilan & gabung jadwal; pembatalan pesanan online & modul pengembalian dana (*refund*); aplikasi Android/iOS native terpisah; integrasi WhatsApp otomatis; ekspor laporan ke Excel; laporan buku terlaris; payment gateway otomatis; fitur marketplace atau multi-toko; pemisahan data maupun rincian kondisi fisik per eksemplar buku[cite: 1].
---
## 2. Konvensi Penomoran
- **`FR-[MODUL]-xxx`:** *Functional Requirement* (kebutuhan fitur).
- **`NFR-xxx`:** *Non-Functional Requirement* (keamanan, keandalan, UI/UX, operasional).
- **`AC-[MODUL]-xxx`:** *Acceptance Criteria* (kriteria pengujian kelulusan fitur).
- Referensi aturan bisnis lintas modul merujuk ke **`BR-xxx`** dan daftar keputusan terbuka **`OD-xxx`** pada `plans/02-business-rules.md`.
---
## 3. Aktor & Matriks Hak Akses (`RBAC`)
Sistem membagi pengguna ke dalam **4 peran** dengan penegakan otorisasi wajib di **server** (`BR-002`):
| Aksi / Objek Sistem | Pengunjung | Customer | Admin Biasa | Admin Utama |
|---|:---:|:---:|:---:|:---:|
| Lihat beranda, katalog, filter, detail buku, info toko, banner aktif | L | L | L | L |
| Daftar akun, login, logout, pemulihan password via email | T | T | T | T |
| Kelola profil sendiri (nama, password, WA opsional; email terkunci) | — | T | — | — |
| Lihat notifikasi dan alasan nonaktif milik sendiri | — | L | — | — |
| Ajukan hapus akun sendiri | — | T | — | — |
| Kelola data master buku, stok total, foto buku, kategori buku | — | — | T | T |
| Lihat & koreksi modal per unit buku, gabung buku duplikat | — | — | — | T |
| Catat penjualan offline di Booth CFD Klaten | — | — | T | T |
| Ajukan koreksi harga penjualan offline | — | — | T | T |
| Setujui koreksi harga offline | — | — | — | T |
| Sanksi / nonaktifkan / aktifkan kembali akun Customer | — | — | T | T |
| Ajukan banner (maks. 3 pending) & batalkan pengajuan sendiri | — | — | T | — |
| Setujui/tolak pengajuan banner, buat & kelola banner terbit (maks. 7 aktif) | — | — | — | T |
| Lihat daftar banner terbit (aktif/nonaktif) tanpa identitas pengaju | — | — | L | L |
| Buka / tutup **Toko Libur**, ubah alasan, hapus riwayat Toko Libur | — | — | — | T |
| Lihat status & riwayat **Toko Libur** | — | Status aktif saja | L | L |
| Lihat laporan penjualan & laporan keuangan | — | — | — | L |
| Kelola akun Admin Biasa (buat, ubah peran, nonaktif, hapus) | — | — | — | T + OTP |
| Pengaturan global toko | — | — | — | T + OTP |
| Lihat audit administratif (*immutable*) & kelola backup manual/restore | — | — | — | T |
*Keterangan:* `L` = Lihat/Baca, `T` = Tindakan/Ubah.
---
## 4. Kebutuhan Fungsional — Identitas, Akun & Keamanan (`FR-ACC`)
### `FR-ACC-001` — Registrasi, Login, Sesi & Logout
- **Aktor:** Pengunjung, Customer, Admin Biasa, Admin Utama.
- **Alur Utama:** (1) Input email & password; (2) Validasi kredensial (password diverifikasi terhadap hash aman); (3) Terbitkan sesi & cookie dengan atribut keamanan (`HttpOnly`, `Secure`, `SameSite`); (4) Arahkan sesuai peran; (5) Prosedur logout menghancurkan sesi server & cookie.
- **Exception:** Email/password salah, percobaan gagal melebihi batas (penguncian sementara otomatis), atau akun berstatus nonaktif → login ditolak tanpa membocorkan detail sensitif.
- **`AC-ACC-001`:** Sesi Customer tidak dapat mengakses endpoint admin; serangan *brute-force* diblokir sementara; akun nonaktif gagal login.
### `FR-ACC-002` — Pengelolaan Profil Customer
- **Aktor:** Customer terautentikasi.
- **Alur Utama:** Customer mengubah nama, nomor WhatsApp (opsional), atau password melalui halaman profil.
- **Aturan & Batasan:** **Email tidak dapat diubah langsung** oleh Customer melalui pengaturan profil; Customer hanya boleh membaca/mengubah profil miliknya sendiri.
- **`AC-ACC-002`:** Perubahan nama/WA/password tersimpan; upaya mengubah field email lewat API ditolak server.
### `FR-ACC-003` — Pemulihan Password & Pemulihan Akun Admin Utama
- **Customer:** Meminta tautan pemulihan via email terdaftar (tautan memiliki masa berlaku & sekali pakai).
- **Admin Utama:** Pemulihan menggunakan **(a) tautan email** atau **(b) kode pemulihan cadangan darurat** (dibuat secara kriptografis aman, ditampilkan sekali saat dibuat untuk disimpan pemilik toko, dan **disimpan dalam bentuk hash di server**). Proses membatasi percobaan gagal dan mencatat audit log.
- **`AC-ACC-003`:** Token kedaluwarsa ditolak; kode cadangan tidak dapat dipakai ulang dan tidak tersimpan *plaintext* di database; pemulihan tercatat di audit.
### `FR-ACC-004` — OTP Tindakan Sensitif Admin
- **Aktor:** Admin Utama (atau admin berwenang sesuai kebijakan).
- **Pemicu:** Mengelola akun admin, backup manual, dan tindakan sensitif yang ditetapkan pada implementasi (bukan pada setiap login).
- **Aturan:** OTP dikirim via HTTP REST API (**Brevo API** di produksi / log terminal di lokal), memiliki masa berlaku singkat, pembatasan percobaan gagal, dan proteksi anti-penggunaan ulang (*replay*).
- **`AC-ACC-004`:** Pembuatan admin atau backup manual tanpa OTP valid gagal; OTP yang sudah dipakai atau kedaluwarsa ditolak.
### `FR-ACC-005` — Peringatan & Penonaktifan Akun Customer
- **Aktor:** Admin berwenang.
- **Alur:** Admin memilih akun Customer → memilih peringatan, penonaktifan sementara, atau penonaktifan permanen → mengisi **alasan wajib** → simpan & catat audit.
- **Aturan:**
  - Akun nonaktif tidak dapat login.
  - **Penonaktifan sementara tidak aktif kembali secara otomatis berdasarkan tanggal/waktu**; akun tetap nonaktif sampai Admin mengaktifkannya kembali secara manual.
  - Customer tetap dapat melihat alasan penonaktifan melalui mekanisme yang tersedia **tanpa harus berhasil login** ke akun yang dinonaktifkan.
- **`AC-ACC-005`:** Akun nonaktif tidak bisa login namun dapat melihat alasan penonaktifan; akun tidak aktif otomatis setelah lewat hari tertentu.
### `FR-ACC-006` — Permintaan Penghapusan Akun Customer
- **Aktor:** Customer.
- **Alur:** Customer mengajukan penghapusan → selama status pending, Customer dapat membatalkan permintaannya → setelah diproses, akun dihapus permanen (irreversibel).
- **Aturan Retensi:** Riwayat permintaan dan pembatalannya dicatat. Data transaksi historis yang wajib disimpan untuk operasional, keamanan, atau kewajiban hukum **tetap dipertahankan** sesuai kebijakan retensi.
- **`AC-ACC-006`:** Pembatalan permohonan membatalkan penghapusan; catatan audit dan transaksi lama tetap ada setelah akun dihapus permanen.
### `FR-ACC-007` — Pengelolaan Akun Admin Biasa oleh Admin Utama
- **Aktor:** Admin Utama (satu-satunya).
- **Alur:** Admin Utama membuat akun Admin Biasa, menetapkan peran, menonaktifkan sementara (sampai diaktifkan manual), atau menghapus permanen.
- **Aturan:** Saat akun admin dinonaktifkan atau dihapus, **seluruh sesi aktifnya langsung dicabut**. Riwayat tindakan dan **identitas historis admin** pada transaksi offline maupun audit log **tidak boleh terhapus**.
- **`AC-ACC-007`:** Admin nonaktif langsung ter-logout pada request berikutnya; riwayat audit lama tetap menampilkan identitas admin pelaku.
---
## 5. Kebutuhan Fungsional — Master Buku, Katalog & Toko Libur (`FR-BOOK`, `FR-CAT`, `FR-SHP`)
### `FR-BOOK-001` — Pengelolaan Data Master Buku & Stok Agregat
- **Aktor:** Admin Biasa, Admin Utama.
- **Data Buku:** Kode unik / identitas buku, judul, penulis, penerbit, tahun terbit, satu atau lebih kategori, foto buku, deskripsi, harga jual, modal per unit (khusus Admin Utama), **jumlah stok total (`integer >= 0`)**, status ketersediaan, serta riwayat perubahan data.
- **Aturan Model Stok:** Setiap judul buku dikelola sebagai satu data master dengan sekumpulan stok total numerik (`integer >= 0`). Sistem **tidak memecah data atau mencatat rincian kondisi fisik per eksemplar item**.
- **`AC-BOOK-001`:** Admin Biasa dapat menambah/mengubah data buku dan angka stok total tanpa pernah menerima atau melihat field modal di UI maupun API; stok pecahan atau negatif ditolak.
### `FR-BOOK-002` — Pengelolaan & Koreksi Modal Buku (Khusus Admin Utama)
- **Aktor:** Admin Utama **saja**.
- **Alur:** Admin Utama memasukkan atau mengoreksi nilai **modal per unit buku** untuk suatu judul → **wajib mengisi alasan** → sistem menyimpan riwayat (`modal lama`, `modal baru`, `alasan`, `pelaku`, `waktu`).
- **Aturan Perhitungan:** Koreksi modal tidak mengubah laba historis dari penjualan offline yang sudah tercatat. Admin Utama dapat melihat **laba historis** dan **hasil perhitungan ulang berdasarkan modal terbaru** secara terpisah.
- **`AC-BOOK-002`:** Koreksi modal tanpa alasan ditolak; Admin Biasa mendapat HTTP 403/terblokir dan field modal tidak ada di DTO; laba historis tetap utuh.
### `FR-BOOK-003` — Status Ketersediaan, Penghapusan & Penggabungan Duplikat
- **Status Ketersediaan:** `Tersedia`, `Terjual`, `Nonaktif` *(status `Sedang Dipesan` hanya digunakan pada branch `e-commerce`)*.
- **Penghapusan:**
  - Buku **tanpa riwayat transaksi** boleh dihapus permanen; buku **dengan riwayat** hanya boleh dinonaktifkan (*soft deactivation*).
  - **Penggabungan buku duplikat** hanya boleh dilakukan **Admin Utama** dengan mempertahankan identitas dan keterlacakan seluruh transaksi lama.
- **`AC-BOOK-003`:** Buku berriwayat transaksi gagal dihapus permanen; hanya Admin Utama yang dapat melakukan *merge* buku duplikat.
### `FR-CAT-001` — Beranda, Katalog, Detail Buku & Informasi Toko
- **Beranda:** Menampilkan pengenalan singkat Akira Books, beberapa buku terbaru tersedia, tombol menuju katalog lengkap, navigasi info toko & login, serta area **Banner Promosi** (disembunyikan tanpa ruang kosong jika tidak ada banner aktif).
- **Katalog:** Kartu buku (foto, judul, penulis, harga jual, status ketersediaan), pencarian (judul atau penulis), dan filter (kategori, rentang harga).
- **Detail Buku:** Penerbit, tahun terbit, harga jual, deskripsi, kategori, foto, serta status ketersediaan dan **jumlah stok tersedia**.
- **Informasi Toko:** Menampilkan profil/info toko Akira Books dan lokasi standar **Booth CFD Klaten (buka Minggu pagi, tutup 09.00 WIB)**.
- **`AC-CAT-001`:** Pengunjung tanpa login dapat mencari/memfilter buku dan melihat informasi lokasi **Booth CFD Klaten**.
### `FR-SHP-001` — Pengaturan & Operasional Toko Libur
- **Aktor:** Admin Utama (kontrol buka/tutup), Admin Biasa (baca status & riwayat), Pengunjung/Customer (baca status aktif).
- **Aturan Buka/Tutup:**
  - Hanya Admin Utama yang dapat membuka dan menutup toko secara manual (tidak ada jadwal otomatis).
  - Menutup toko **wajib disertai alasan** (maksimal **200 karakter**, ketik manual tanpa preset). Alasan dapat diubah berulang kali selama toko tutup melalui **pratinjau dan konfirmasi** (membuka toko membersihkan alasan aktif dan tidak memerlukan alasan).
  - Tidak ada notifikasi khusus kepada Customer saat toko dibuka/ditutup, dan Customer tidak melihat perkiraan tanggal buka kembali.
- **Perilaku Saat Toko Tutup:**
  - Pengunjung/Customer tetap dapat daftar, login, melihat katalog, mengelola akun, dan melihat pengumuman alasan libur.
  - Pencatatan **penjualan offline** tetap berjalan normal.
- **Sinkronisasi Polling:**
  - Halaman toko dan katalog pelanggan melakukan **polling status setiap 5 detik** (dijeda otomatis saat tab browser tidak aktif, dan dilanjutkan saat tab aktif kembali).
- **Riwayat Toko Libur:**
  - Mencatat waktu tutup, waktu buka (*"Masih tutup"* jika masih aktif), durasi otomatis, nama & peran pelaku historis, dan alasan terakhir.
  - Ditampilkan urut terbaru dengan **pagination 20 data per halaman**. Admin Utama dapat menghapus riwayat yang sudah tidak aktif secara satuan atau massal secara **atomik** dan tercatat di **audit log** terpisah.
- **`AC-SHP-001`:** Penghapusan massal riwayat bersifat atomik dan masuk audit log.
---
## 6. Kebutuhan Fungsional — Banner Promosi (`FR-BNR`)
### `FR-BNR-001` — Pengajuan Banner oleh Admin Biasa
- **Aktor:** Admin Biasa.
- **Input:** Gambar banner (**wajib**), URL tujuan (opsional), judul (opsional), deskripsi (opsional).
- **Aturan:** Maksimal **3 pengajuan berstatus pending** per Admin Biasa; pengajuan baru maupun pembatalan tidak mengirim notifikasi otomatis kepada Admin Utama; Admin Biasa hanya melihat daftar & jumlah pending miliknya sendiri.
- **`AC-BNR-001`:** Admin Biasa ke-4 kalinya mengajukan saat 3 masih pending ditolak; batal pengajuan membebaskan kuota pending.
### `FR-BNR-002` — Persetujuan & Manajemen Banner Terbit (Admin Utama)
- **Aktor:** Admin Utama **saja**.
- **Aturan:** Admin Utama menyetujui/menolak pengajuan atau membuat banner langsung tanpa persetujuan. Maksimal **7 banner aktif** bersamaan (tanpa auto-replace). Banner terbit tidak dapat diedit (hapus permanen lalu buat baru). Admin Biasa dapat melihat daftar banner terbit tanpa identitas pengaju dan tanpa tombol kelola.
- **`AC-BNR-002`:** Publikasi banner ke-8 diblokir saat 7 banner aktif.
### `FR-BNR-003` — Tampilan Visual & Carousel Banner
- **Konten & Tampilan:** Mendukung berbagai rasio aspek gambar; URL internal membuka tab sama & eksternal tab baru; duplikat kombinasi gambar + URL pada banner aktif dilarang; teks tampil di dalam gambar dengan **efek blur di area kiri**.
- **Perilaku Carousel:** `> 1` aktif = autoplay + kontrol navigasi + jeda hover/sentuh; `1` aktif = statis; `0` aktif = area disembunyikan tanpa ruang kosong.
- **`AC-BNR-003`:** Duplikat kombinasi gambar + URL ditolak; carousel berhenti saat hover.
---
## 7. Kebutuhan Fungsional — Fitur Transaksi Online (Diarsipkan ke Branch `e-commerce`)
> **Catatan Ruang Lingkup:** Seluruh modul transaksi online sebelumnya — termasuk `FR-ORD` (Keranjang & Pemesanan Atomik), `FR-PAY` (Pembayaran QRIS, Unggah Bukti & Verifikasi 2 Tahap), `FR-DUE` (Tenggat 24 Jam & Pengingat Pembayaran 2 Jam), `FR-PICK` (Jadwal Pengambilan Minggu & Gabung Jadwal), `FR-CAN` (Pembatalan Pesanan Online), `FR-RFD` (Pengembalian Dana/Refund), dan `FR-DONE` (Penyelesaian Pesanan Online) — telah **diarsipkan ke branch `e-commerce`** dan tidak aktif pada branch `main`.
---
## 8. Kebutuhan Fungsional — Penjualan Offline & Laporan Keuangan (`FR-OFF`, `FR-REP`)
### `FR-OFF-001` — Penjualan Offline & Koreksi Harga
- **Pencatatan Penjualan Lapak:** Admin mencatat penjualan langsung di **Booth CFD Klaten (buka Minggu pagi, tutup 09.00 WIB)** tanpa pesanan online/QRIS (judul buku, kuantitas unit, harga jual aktual yang boleh berbeda dari katalog, modal per unit sesuai hak akses, laba kotor, waktu, admin, jenis `Offline`). Transaksi langsung berstatus `Selesai` dan mengurangi stok total secara atomik (`SELECT ... FOR UPDATE`).
- **Koreksi Harga Offline:** Semua admin dapat mengusulkan koreksi harga offline dengan **alasan wajib**; berlaku hanya setelah disetujui **Admin Utama**. Sebelum disetujui, harga dan laba lama tetap aktif.
- **`AC-OFF-001`:** Stok berkurang atomik saat penjualan offline tercatat; Admin Biasa tidak dapat menyetujui koreksi harga sendiri maupun melihat modal/laba.
### `FR-REP-001` — Laporan Penjualan & Keuangan (Khusus Admin Utama)
- **Aktor:** Admin Utama **saja**.
- **Cakupan Laporan MVP:** Penjualan offline harian, bulanan, tahunan; jumlah unit buku terjual; riwayat transaksi; laba kotor (`Laba Kotor = Kuantitas × (Harga Jual Aktual - Modal per Unit)`); serta perbandingan laba historis vs hasil hitung ulang modal terbaru.
- **Out-of-Scope MVP:** Ekspor Excel dan laporan buku terlaris.
- **`AC-REP-001`:** Endpoint laporan mengembalikan HTTP 403 untuk Admin Biasa dan Customer.
---
## 9. Kebutuhan Non-Fungsional & Infrastruktur (`NFR`)
| ID | Kategori | Spesifikasi Wajib |
|---|---|---|
| `NFR-01` | **Notifikasi Website** | Notifikasi in-app (penerima, isi, waktu, status baca, pengelompokan notifikasi sejenis, riwayat lengkap). Kegagalan kirim dicoba ulang bertahap (*retry*) tanpa duplikasi. |
| `NFR-02` | **Audit Log Immutable** | Mencatat seluruh aktivitas sensitif (harga, modal, penjualan offline, koreksi, peran, nonaktif/hapus akun, banner, Toko Libur, backup/restore). Bersifat *append-only* dan hanya dibaca Admin Utama. |
| `NFR-03` | **Backup & Pemulihan** | Pada lokal/Docker mendukung `pg_dump` + enkripsi `age` (retensi 30 hari). Untuk produksi serverless (**Cloudflare Pages + Neon**), backup memakai ekspor JSON via Prisma + enkripsi **Web Crypto API** (unduhan langsung atau Cloudflare Cron/R2) ditambah *Point-in-Time Restore* bawaan Neon. |
| `NFR-04` | **Desain, Bahasa & Responsivitas** | Identitas visual hangat & klasik nuansa kertas (**krem** dasar, **cokelat** navigasi/aksen, foto buku sebagai fokus). **100% Bahasa Indonesia**. Responsif penuh pada HP, tablet, dan komputer. |
| `NFR-05` | **Waktu & Zona Waktu** | Semua logika pencatatan, validasi, dan audit menggunakan **waktu server**. Tampilan antarmuka menggunakan zona waktu **`Asia/Jakarta` (WIB)**. |
| `NFR-06` | **Stack Teknologi** | **Pengembangan Lokal:** Docker, Next.js 16, TypeScript, Prisma ORM, PostgreSQL. **Target Produksi Gratis Komersial:** **Cloudflare Pages / Workers** (`@opennextjs/cloudflare`), **Neon** (PostgreSQL serverless), dan **Brevo API** (email OTP/reset password via HTTP API). |

