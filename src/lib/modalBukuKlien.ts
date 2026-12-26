// src/lib/modalBukuKlien.ts
// Event lintas komponen untuk perubahan data buku dari modal tambah/edit
// (dipicu Header/FAB atau halaman admin) agar katalog & daftar lain segar.

export const EVENT_BUKU_BERUBAH = 'akira:buku:berubah'

/** Segarkan daftar buku setelah buku ditambah/diubah/dihapus. */
export function beritahuBukuBerubah() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(EVENT_BUKU_BERUBAH))
}
