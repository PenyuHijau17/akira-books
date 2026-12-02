// src/lib/aksesBelanja.ts
// Aturan tampilan fitur belanja pelanggan. 100% Bahasa Indonesia.
// GR-02: ini hanya pembatas antarmuka — otorisasi akhir tetap ada di API
// (setiap endpoint keranjang/checkout/pesanan/tandai sudah menolak non-Customer).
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

/** Menu navbar atas; Keranjang dan Pesanan khusus bukan admin. */
export const TAUTAN_NAVIGASI: TautanNavigasi[] = [
  { href: '/katalog', label: 'Katalog', khususPelanggan: false },
  { href: '/keranjang', label: 'Keranjang', khususPelanggan: true },
  { href: '/pesanan', label: 'Pesanan', khususPelanggan: true },
  { href: '/account', label: 'Akun', khususPelanggan: false },
]

/**
 * Daftar menu navbar yang boleh tampil untuk suatu peran.
 * Saat sesi masih dimuat, tautan belanja sengaja disembunyikan agar akun admin
 * tidak sempat melihat Keranjang/Pesanan sebelum perannya diketahui (GR-02).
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
 * Tombol belanja (Tandai, + Keranjang, Lihat Keranjang) hanya tampil setelah
 * sesi diketahui dan bukan admin. Pengunjung tetap melihatnya seperti biasa.
 */
export function bolehTampilAksiBelanja(peran: unknown, sesiMuat: boolean): boolean {
  return !sesiMuat && !adminDilarangBelanja(peran)
}

/** Cek apakah path termasuk rute belanja pelanggan (termasuk sub-halaman). */
export function adalahRuteBelanjaPelanggan(pathname: unknown): boolean {
  const jalur = String(pathname ?? '').replace(/\/+$/, '') || '/'
  return RUTE_BELANJA_PELANGGAN.some(
    (rute) => jalur === rute || jalur.startsWith(`${rute}/`)
  )
}
