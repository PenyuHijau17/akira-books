// src/lib/navigasiNotifikasi.ts
// Aturan penempatan inbox notifikasi di navigasi atas.
// - Notifikasi kini khusus Admin (ADMIN_BIASA/ADMIN_UTAMA) untuk peringatan
//   Sistem Toko dan aktivitas penting admin. Pelanggan/pengunjung tidak
//   memiliki lonceng maupun lencana notifikasi pesanan.
// Logika murni agar dapat diuji unit (GR-10); tanpa data modal/laba (GR-03).

import { formatBadgeBelumDibaca } from '@/lib/notifikasi'
import { adalahRoleAdmin } from '@/lib/navigasiAdmin'

/** Dipertahankan untuk kompatibilitas; pelanggan tidak memakai inbox ini lagi. */
export const HREF_INBOX_PESANAN = '/pesanan'
export const HREF_INBOX_NOTIFIKASI = '/notifikasi'

/** Halaman Pesanan tidak lagi menjadi inbox notifikasi pelanggan. */
export function pelangganMemakaiInboxPesanan(peran: unknown): boolean {
  void peran
  return false
}

/** Menu Notifikasi hanya dipertahankan untuk admin. */
export function bolehTampilMenuNotifikasi(peran: unknown): boolean {
  return adalahRoleAdmin(peran)
}

/** Href yang menerima lencana notifikasi belum dibaca untuk peran tersebut. */
export function hrefLencanaNotifikasi(peran: unknown): string | null {
  if (adalahRoleAdmin(peran)) return HREF_INBOX_NOTIFIKASI
  return null
}

/**
 * Teks lencana notifikasi untuk sebuah tautan navigasi. Hanya tautan yang
 * memang menjadi inbox peran tersebut yang mendapat angka, sehingga tidak ada
 * lencana ganda antara Pesanan dan Notifikasi.
 */
export function lencanaNotifikasiUntukHref(
  peran: unknown,
  href: string,
  jumlah: number
): string {
  if (hrefLencanaNotifikasi(peran) !== href) return ''
  return formatBadgeBelumDibaca(jumlah)
}
