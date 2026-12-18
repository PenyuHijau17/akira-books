// src/lib/modalPenjualanKlien.ts
// Event lintas komponen untuk modal Catat Penjualan global (dipicu Menu Admin
// atau tombol pintas) serta pemberitahuan perubahan data penjualan.

export const EVENT_BUKA_CATAT_PENJUALAN = 'akira:catat-penjualan:buka'
export const EVENT_PENJUALAN_BERUBAH = 'akira:penjualan:berubah'

/** Minta Header membuka modal pop-up Catat Penjualan dari halaman mana pun. */
export function bukaModalCatatPenjualan() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(EVENT_BUKA_CATAT_PENJUALAN))
}

/** Segarkan daftar/laporan yang menampilkan data penjualan setelah pencatatan. */
export function beritahuPenjualanBerubah() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(EVENT_PENJUALAN_BERUBAH))
}
