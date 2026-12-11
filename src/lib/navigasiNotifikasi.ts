// src/lib/navigasiNotifikasi.ts
// Aturan penempatan inbox notifikasi di navigasi atas.
// - Pelanggan (CUSTOMER): tidak punya menu Notifikasi terpisah; lencana belum
//   dibaca menempel pada tombol Pesanan dan riwayatnya ada di /pesanan.
// - Admin (ADMIN_BIASA/ADMIN_UTAMA): tetap memakai inbox terpisah /notifikasi.
// Logika murni agar dapat diuji unit (GR-10); tanpa data modal/laba (GR-03).

import { formatBadgeBelumDibaca } from '@/lib/notifikasi'
import { adalahRoleAdmin } from '@/lib/navigasiAdmin'

export const HREF_INBOX_PESANAN = '/pesanan'
export const HREF_INBOX_NOTIFIKASI = '/notifikasi'

/** Peran yang memakai halaman Pesanan sebagai inbox notifikasi. */
export function pelangganMemakaiInboxPesanan(peran: unknown): boolean {
  return peran === 'CUSTOMER'
}

/** Menu Notifikasi terpisah hanya dipertahankan untuk admin. */
export function bolehTampilMenuNotifikasi(peran: unknown): boolean {
  return adalahRoleAdmin(peran)
}

/** Href yang menerima lencana notifikasi belum dibaca untuk peran tersebut. */
export function hrefLencanaNotifikasi(peran: unknown): string | null {
  if (pelangganMemakaiInboxPesanan(peran)) return HREF_INBOX_PESANAN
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
