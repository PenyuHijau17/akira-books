// src/lib/pagination.ts
// Logika murni pagination katalog (tanpa database) agar mudah diuji (GR-10).

export const BATAS_HALAMAN_KATALOG_BAWAAN = 12
export const BATAS_HALAMAN_MAKSIMAL = 100

/** Nomor halaman dari query string: bilangan bulat >= 1, selain itu 1. */
export function normalisasiNomorHalaman(nilai: unknown): number {
  const angka = Number(nilai)
  if (!Number.isFinite(angka) || !Number.isInteger(angka) || angka < 1) return 1
  return angka
}

/** Jumlah item per halaman: bilangan bulat 1..100, selain itu cadangan. */
export function normalisasiBatasHalaman(
  nilai: unknown,
  cadangan: number = BATAS_HALAMAN_KATALOG_BAWAAN
): number {
  const angka = Number(nilai)
  if (!Number.isFinite(angka) || !Number.isInteger(angka) || angka < 1) return cadangan
  return Math.min(BATAS_HALAMAN_MAKSIMAL, angka)
}

/** Total halaman minimal 1 agar UI tetap menampilkan halaman tunggal. */
export function hitungTotalHalaman(total: number, batas: number): number {
  const jumlah = Math.max(0, Math.trunc(Number(total) || 0))
  const perHalaman = Math.max(1, Math.trunc(Number(batas) || 1))
  return Math.max(1, Math.ceil(jumlah / perHalaman))
}

export type NomorHalaman = number | '...'

/**
 * Daftar nomor halaman yang ditampilkan.
 * <= 7 halaman: semua nomor. Lebih dari itu: halaman awal, sekitar halaman
 * aktif, dan halaman akhir dengan elipsis.
 */
export function rentangNomorHalaman(
  halaman: number,
  totalHalaman: number
): NomorHalaman[] {
  const total = Math.max(1, Math.trunc(Number(totalHalaman) || 1))
  const aktif = Math.min(Math.max(1, Math.trunc(Number(halaman) || 1)), total)
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)

  const hasil: NomorHalaman[] = [1]
  const mulai = Math.max(2, aktif - 1)
  const akhir = Math.min(total - 1, aktif + 1)
  if (mulai > 2) hasil.push('...')
  for (let i = mulai; i <= akhir; i++) hasil.push(i)
  if (akhir < total - 1) hasil.push('...')
  hasil.push(total)
  return hasil
}
