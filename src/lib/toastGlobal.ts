// src/lib/toastGlobal.ts
// Pemberitahuan mengambang global lintas halaman. Komponen <ToastGlobal />
// dipasang di root layout dan mendengarkan event ini, sehingga pesan sukses
// tetap tampil walau modal pemicunya sudah ditutup atau halaman berpindah.

export type VarianToastGlobal = 'success' | 'error' | 'warning' | 'info'

export type PayloadToastGlobal = {
  variant: VarianToastGlobal
  teks: string
  /** Durasi tampil dalam milidetik (default 3500 ms). */
  durasiMs?: number
}

export const EVENT_TOAST_GLOBAL = 'akira:toast:global'

/** Tampilkan toast mengambang global; aman dipanggil dari mana saja di klien. */
export function tampilkanToastGlobal(payload: PayloadToastGlobal) {
  if (typeof window === 'undefined') return
  const teks = String(payload?.teks ?? '').trim()
  if (!teks) return
  window.dispatchEvent(
    new CustomEvent<PayloadToastGlobal>(EVENT_TOAST_GLOBAL, {
      detail: {
        variant: payload.variant || 'info',
        teks,
        durasiMs: payload.durasiMs ?? 3500,
      },
    })
  )
}
