// src/lib/keranjangKlien.ts
// Sinkronisasi ringan antara halaman yang mengubah keranjang dan badge Header.
// Event hanya berjalan di browser; data tetap diverifikasi server (GR-02).

export const EVENT_KERANJANG_BERUBAH = 'akira:keranjang-berubah'

/** Beri tahu Header agar memuat ulang jumlah item setelah tambah/ubah/hapus. */
export function beritahuKeranjangBerubah(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(EVENT_KERANJANG_BERUBAH))
}
