// src/lib/carouselBanner.ts
// Kelas titik indikator carousel banner. Titik aktif memanjang menjadi pil
// penanda slide dengan transisi halus; titik lain tampil kecil.

export const KELAS_TITIK_BANNER =
  'h-2.5 rounded-full transition-all duration-300 ease-out'

/**
 * Susun kelas titik indikator: lebar berubah (pil) dan warna menegas saat aktif.
 * `transition-all duration-300` memberi animasi halus saat slide berganti.
 */
export function kelasTitikBanner(aktif: boolean): string {
  return [
    KELAS_TITIK_BANNER,
    aktif
      ? 'w-7 bg-[var(--accent-soft)]'
      : 'w-2.5 bg-[var(--accent-soft)]/50 hover:bg-[var(--accent-soft)]/80',
  ].join(' ')
}
