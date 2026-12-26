// src/lib/aksesBelanja.ts
// Aturan tampilan fitur belanja pelanggan. 100% Bahasa Indonesia.
// GR-02: ini hanya pembatas antarmuka — otorisasi akhir tetap ada di API
// (setiap endpoint menolak non-Customer atau mengembalikan 410 ketika mode
// pemesanan online dinonaktifkan, lihat src/lib/fiturOnline.ts).
// GR-03: helper ini tidak menyentuh data modal/laba.

import { adalahRoleAdmin } from '@/lib/navigasiAdmin'

/** Rute alur belanja pelanggan yang tidak boleh dibuka akun admin. */
export const RUTE_BELANJA_PELANGGAN = [
  '/keranjang',
  '/checkout',
  '/pesanan',
  '/ditandai',
] as const

/** Tujuan pengalihan untuk admin yang membuka halaman belanja. */
export const TUJUAN_ALIH_ADMIN = '/admin'

/** Admin Utama/Admin Biasa tidak boleh memakai fitur belanja pelanggan. */
export function adminDilarangBelanja(peran: unknown): boolean {
  return adalahRoleAdmin(peran)
}

export type TautanNavigasi = {
  href: string
  label: string
  khususPelanggan: boolean
}

/** Menu navbar atas.
 * Mode Katalog Publik + Pencatatan Penjualan Offline: tautan Keranjang dan
 * Pesanan dihapus dari navigasi karena alur pemesanan online dinonaktifkan
 * (lihat src/lib/fiturOnline.ts). Tombol Katalog juga dihapus karena katalog
 * sudah menyatu di beranda (/); Akun tetap disediakan sebagai tautan umum.
 */
export const TAUTAN_NAVIGASI: TautanNavigasi[] = [
  { href: '/account', label: 'Akun', khususPelanggan: false },
]

/**
 * Daftar menu navbar yang boleh tampil untuk suatu peran.
 * Seluruh tautan saat ini bersifat umum (Akun); penanda khususPelanggan
 * dipertahankan agar alur belanja mudah diaktifkan kembali.
 */
export function tautanNavigasiUntukPeran(
  peran: unknown,
  sesiMuat: boolean = false
): TautanNavigasi[] {
  return TAUTAN_NAVIGASI.filter((tautan) => {
    if (!tautan.khususPelanggan) return true
    return !sesiMuat && !adminDilarangBelanja(peran)
  })
}

/**
 * Tombol aksi belanja (Tandai) hanya tampil setelah sesi diketahui dan bukan
 * admin. Pengunjung tetap melihatnya seperti biasa.
 */
export function bolehTampilAksiBelanja(peran: unknown, sesiMuat: boolean): boolean {
  return !sesiMuat && !adminDilarangBelanja(peran)
}

export type AturanHubungiToko = {
  /** Tombol "Hubungi Toko" dirender atau disembunyikan sama sekali. */
  tampilkan: boolean
  /** Tombol dirender dalam keadaan nonaktif (disabled). */
  nonaktif: boolean
  /** Alasan nonaktif untuk title/aria, mis. saat toko tutup. */
  alasan: string | null
}

/**
 * Aturan tombol "Hubungi Toko" pada kartu buku dan detail buku:
 * - Admin Utama tidak memakai tombol ini (disembunyikan total).
 * - Saat status toko Tutup (false), pengunjung/pelanggan tidak bisa menekan
 *   tombol (dirender nonaktif dengan alasan).
 * - Status belum diketahui (null) dianggap belum tutup agar tidak menutup akses
 *   sebelum data status toko selesai dimuat.
 */
export function aturanHubungiToko(
  peran: unknown,
  tokoBuka: boolean | null | undefined
): AturanHubungiToko {
  if (peran === 'ADMIN_UTAMA') {
    return { tampilkan: false, nonaktif: true, alasan: null }
  }
  if (tokoBuka === false) {
    return { tampilkan: true, nonaktif: true, alasan: 'Toko sedang tutup' }
  }
  return { tampilkan: true, nonaktif: false, alasan: null }
}

/** Cek apakah path termasuk rute belanja pelanggan (termasuk sub-halaman). */
export function adalahRuteBelanjaPelanggan(pathname: unknown): boolean {
  const jalur = String(pathname ?? '').replace(/\/+$/, '') || '/'
  return RUTE_BELANJA_PELANGGAN.some(
    (rute) => jalur === rute || jalur.startsWith(`${rute}/`)
  )
}
