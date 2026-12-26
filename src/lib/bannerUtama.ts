// src/lib/bannerUtama.ts
// Konstanta & helper murni untuk Banner Utama (hero default) di Beranda.
// Banner utama adalah Banner ke-1 yang tidak boleh dihapus/dinonaktifkan,
// tetapi judul, deskripsi, tautan, dan gambarnya dapat diedit lewat Kelola Banner.
// Latar gradien bawaan ditandai oleh sentinel GAMBAR_BANNER_UTAMA pada imageUrl.

export const ID_BANNER_UTAMA = 'banner-hero-utama'
export const GAMBAR_BANNER_UTAMA = 'default:hero'

export const KICKER_BANNER_UTAMA = 'Toko Buku Independen · Koleksi Terkurasi'
export const FOOTNOTE_BANNER_UTAMA =
  'Pembelian langsung di booth · bayar tunai atau QRIS di tempat · stok diperbarui setiap hari'
export const JUDUL_BANNER_UTAMA =
  'Buku pilihan untuk dibawa pulang, Minggu pagi.'
export const DESKRIPSI_BANNER_UTAMA =
  'Kami merawat koleksi buku original dan bekas yang terkurasi satu per satu. Telusuri katalognya lebih dulu, lalu beli langsung di booth CFD Klaten pada hari Minggu pagi.'

export type BannerUi = {
  id: string
  title?: string | null
  description?: string | null
  imageUrl: string
  url?: string | null
  sortOrder?: number
}

/** Banner utama bawaan untuk render awal sebelum API selesai dimuat. */
export const BANNER_UTAMA_BAWAAN: BannerUi = {
  id: ID_BANNER_UTAMA,
  title: JUDUL_BANNER_UTAMA,
  description: DESKRIPSI_BANNER_UTAMA,
  imageUrl: GAMBAR_BANNER_UTAMA,
  url: null,
  sortOrder: -1,
}

/** True bila objek banner adalah Banner Utama (hero default). */
export function adalahBannerUtama(
  banner: { id?: string | null } | null | undefined
): boolean {
  return Boolean(banner && banner.id === ID_BANNER_UTAMA)
}

/** True bila imageUrl berisi sentinel latar gradien bawaan Banner Utama. */
export function adalahGambarBannerUtama(imageUrl: unknown): boolean {
  return (
    typeof imageUrl === 'string' &&
    imageUrl.trim() === GAMBAR_BANNER_UTAMA
  )
}

/**
 * Pisahkan judul Banner Utama agar frasa "Minggu pagi." dapat diberi aksen
 * warna. Bila admin mengubah judul, seluruh judul tetap dirender utuh.
 */
export function pecahJudulBannerUtama(judul: string): {
  awal: string
  aksen: string
} {
  const teks = String(judul ?? '')
  const frasa = 'Minggu pagi.'
  const posisi = teks.indexOf(frasa)
  if (posisi < 0) return { awal: teks, aksen: '' }
  return {
    awal: teks.slice(0, posisi),
    aksen: teks.slice(posisi),
  }
}
