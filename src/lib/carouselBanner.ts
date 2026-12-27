// src/lib/carouselBanner.ts
// Helper murni carousel banner publik:
// - Kelas titik indikator: titik aktif memanjang menjadi pil putih dengan
//   kontras tegas di atas pill gelap; titik lain tampil kecil dan redup.
// - Klasifikasi tautan tujuan banner: URL eksternal http/https dibuka di tab
//   baru (rel noopener noreferrer), path lokal dinavigasi internal.

export const KELAS_TITIK_BANNER =
  'h-2.5 rounded-full transition-all duration-300 ease-out'

/**
 * Peta kelas utuh (tanpa interpolasi string) agar Tailwind tetap memindai
 * seluruh utilitas yang dipakai pada build production.
 */
export const PETA_KELAS_TITIK_BANNER = {
  aktif:
    'h-2.5 rounded-full transition-all duration-300 ease-out w-7 bg-white shadow-sm',
  nonAktif:
    'h-2.5 rounded-full transition-all duration-300 ease-out w-2.5 bg-white/45 hover:bg-white/75',
} as const

/**
 * Susun kelas titik indikator: lebar berubah (pil) dan warna menegas saat aktif.
 * `transition-all duration-300` memberi animasi halus saat slide berganti.
 */
export function kelasTitikBanner(aktif: boolean): string {
  return aktif ? PETA_KELAS_TITIK_BANNER.aktif : PETA_KELAS_TITIK_BANNER.nonAktif
}

export type TujuanTautanBanner = {
  href: string
  /** true untuk http/https sehingga dibuka di tab baru. */
  eksternal: boolean
}

/**
 * Tentukan apakah URL tujuan banner aman dan layak dijadikan tautan.
 * - http/https → eksternal (tab baru)
 * - path lokal berawalan `/` atau anchor `#` → internal
 * - kosong atau skema lain (mis. javascript:) → null (tidak dapat diklik)
 */
export function tujuanTautanBanner(nilai: unknown): TujuanTautanBanner | null {
  const teks = typeof nilai === 'string' ? nilai.trim() : ''
  if (!teks) return null
  if (/^https?:\/\//i.test(teks)) return { href: teks, eksternal: true }
  if (teks.startsWith('/') && !teks.startsWith('//')) {
    return { href: teks, eksternal: false }
  }
  if (teks.startsWith('#')) return { href: teks, eksternal: false }
  return null
}
