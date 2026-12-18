// src/instrumentation.ts
// Menjalankan pekerjaan terjadwal sekali per proses server.
//
// Mode Katalog + Penjualan Offline: penjadwal pembayaran online
// (auto-cancel, no-show, pengingat 2 jam) sengaja TIDAK dijalankan agar tidak
// membebani database, terutama pada lingkungan serverless Vercel. Seluruh kode
// penjadwal tetap tersimpan di src/lib/penjadwal.ts sehingga mudah diaktifkan
// kembali dengan memulihkan blok di bawah (lihat PESANAN_ONLINE_AKTIF).
//
// NFR-04: backup harian tetap berjalan karena bagian dari operasional toko.

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { jalankanTugasBackup } = await import('./lib/penjadwal')
    // NFR-04: kejar backup harian bila server mati pada jam yang terjadwal.
    jalankanTugasBackup()
  }
}
