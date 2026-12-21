// src/lib/navigasiNotifikasi.ts
// Aturan penempatan inbox notifikasi di navigasi atas.
// - Ikon lonceng, lencana angka, dan tautan /notifikasi telah dihapus dari
//   Header untuk seluruh peran (pengunjung, Customer, Admin Biasa, Admin Utama).
// Helper dipertahankan sebagai kompatibilitas agar tidak ada tautan/lencana
// notifikasi yang muncul kembali di navigasi.
// Logika murni agar dapat diuji unit (GR-10); tanpa data modal/laba (GR-03).

/** Nilai lama dipertahankan untuk kompatibilitas impor. */
export const HREF_INBOX_PESANAN = '/pesanan'
export const HREF_INBOX_NOTIFIKASI = '/notifikasi'

/** Halaman Pesanan tidak lagi menjadi inbox notifikasi pelanggan. */
export function pelangganMemakaiInboxPesanan(peran: unknown): boolean {
  void peran
  return false
}

/** Menu notifikasi tidak lagi ditampilkan untuk peran mana pun. */
export function bolehTampilMenuNotifikasi(peran: unknown): boolean {
  void peran
  return false
}

/** Tidak ada tautan navigasi yang menerima lencana notifikasi. */
export function hrefLencanaNotifikasi(peran: unknown): string | null {
  void peran
  return null
}

/** Teks lencana notifikasi untuk tautan navigasi selalu kosong. */
export function lencanaNotifikasiUntukHref(
  peran: unknown,
  href: string,
  jumlah: number
): string {
  void peran
  void href
  void jumlah
  return ''
}
