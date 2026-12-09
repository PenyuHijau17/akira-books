// src/lib/tabelAdmin.ts
// Kelas Tailwind bersama untuk tabel admin panjang (inventaris, pengguna,
// laporan) supaya kepala tabel tetap terlihat saat pengguna menggulir daftar.
// Latar memakai variabel tema (--bg-surface-muted) sehingga otomatis ikut
// Mode Cerah maupun Mode Gelap; tidak ada warna hardcode terang/gelap.

/**
 * Pembungkus tabel yang menggulir sendiri: tinggi dibatasi agar kepala tabel
 * menempel di dalam kartu, bukan menutupi navbar halaman.
 */
export const KELAS_WADAH_TABEL_GULIR =
  'max-h-[72vh] overflow-auto rounded-lg border border-[var(--border-subtle)]'

/**
 * Sel kepala tabel (<th>) yang menempel di atas saat daftar digulir.
 * `z-20` menjaga kepala tabel di atas sel isi; bayangan halus menandai bahwa
 * kepala tabel sedang menempel, bukan bagian dari baris data.
 */
export const KELAS_KEPALA_TABEL_MENEMPEL =
  'sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] shadow-[0_2px_6px_rgba(0,0,0,0.08)]'
