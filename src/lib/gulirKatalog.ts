// src/lib/gulirKatalog.ts
// Helper gulir mulus ke bagian katalog di beranda (pengganti tautan /katalog).
// Aman dipanggil hanya dari event handler di klien; tidak menyentuh data sensitif.

export const ID_BAGIAN_KATALOG = 'katalog'

export type DokumenGulir = {
  getElementById: (id: string) => {
    scrollIntoView?: (opsi?: ScrollIntoViewOptions) => void
  } | null
}

/**
 * Gulir mulus ke elemen ber-id tertentu (default bagian katalog).
 * Mengembalikan true bila elemen ditemukan dan scrollIntoView dipanggil.
 */
export function gulirKeBagian(
  id: string,
  dokumen?: DokumenGulir | null
): boolean {
  const doc =
    dokumen ??
    (typeof document !== 'undefined'
      ? (document as unknown as DokumenGulir)
      : null)
  const elemen = doc?.getElementById(id)
  if (!elemen || typeof elemen.scrollIntoView !== 'function') return false
  elemen.scrollIntoView({ behavior: 'smooth', block: 'start' })
  return true
}
