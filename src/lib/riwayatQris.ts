// src/lib/riwayatQris.ts
// Aturan murni retensi Riwayat QRIS (maksimal 5 entri terbaru).
// Tidak menyentuh database/file agar aman dipakai dari komponen klien dan
// mudah diuji unit (GR-10). Tidak ada data modal/laba (GR-03).

/** Jumlah maksimum entri riwayat QRIS yang disimpan & ditampilkan. */
export const BATAS_RIWAYAT_QRIS = 5

export type EntriRiwayatQris = {
  id: string
  createdAt: string | Date
  storageName?: string | null
}

function waktuEntri(nilai: string | Date): number {
  const ms = nilai instanceof Date ? nilai.getTime() : new Date(nilai).getTime()
  return Number.isFinite(ms) ? ms : 0
}

function batasAman(batas: number): number {
  if (!Number.isFinite(batas)) return BATAS_RIWAYAT_QRIS
  return Math.max(0, Math.trunc(batas))
}

/** Urutkan dari yang paling baru di atas (tie-break id agar deterministik). */
export function urutkanRiwayatQrisTerbaru<T extends EntriRiwayatQris>(
  riwayat: T[]
): T[] {
  return [...riwayat].sort(
    (a, b) =>
      waktuEntri(b.createdAt) - waktuEntri(a.createdAt) ||
      String(b.id).localeCompare(String(a.id))
  )
}

/** Ambil maksimal `batas` entri terbaru untuk ditampilkan. */
export function batasiRiwayatQris<T extends EntriRiwayatQris>(
  riwayat: T[],
  batas: number = BATAS_RIWAYAT_QRIS
): T[] {
  return urutkanRiwayatQrisTerbaru(riwayat).slice(0, batasAman(batas))
}

/**
 * Entri yang harus dihapus karena melebihi batas.
 * Selalu mengembalikan yang paling lama lebih dulu.
 */
export function riwayatQrisBerlebih<T extends EntriRiwayatQris>(
  riwayat: T[],
  batas: number = BATAS_RIWAYAT_QRIS
): T[] {
  return urutkanRiwayatQrisTerbaru(riwayat).slice(batasAman(batas))
}
