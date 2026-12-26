// src/lib/buku.ts
// DTO buku untuk admin: GR-03 — costPrice hanya boleh muncul untuk Admin Utama.
// Helper normalisasi field opsional (penerbit, tahun terbit) & multi-kategori.

import { boleLihatModalLaba, type RolePengguna } from '@/lib/rbac'

/**
 * Normalisasi daftar ID kategori dari input form/API.
 * Menerima array maupun string dipisah koma, membuang kosong & duplikat,
 * mempertahankan urutan. Bila hasil kosong, memakai `cadangan` (categoryId lama).
 */
export function normalisasiDaftarIdKategori(
  nilai: unknown,
  cadangan?: unknown
): string[] {
  const mentah: unknown[] = Array.isArray(nilai)
    ? nilai
    : typeof nilai === 'string'
      ? nilai.split(',')
      : []
  const hasil: string[] = []
  const terlihat = new Set<string>()
  for (const item of mentah) {
    const id = typeof item === 'string' ? item.trim() : String(item ?? '').trim()
    if (!id || terlihat.has(id)) continue
    terlihat.add(id)
    hasil.push(id)
  }
  if (hasil.length === 0 && typeof cadangan === 'string' && cadangan.trim()) {
    hasil.push(cadangan.trim())
  }
  return hasil
}

/** Rapikan nama penerbit; string kosong menjadi null (field opsional). */
export function normalisasiPenerbit(nilai: unknown): string | null {
  if (typeof nilai !== 'string') return null
  const rapi = nilai.trim().replace(/\s+/g, ' ')
  return rapi || null
}

/** Tahun terbit opsional: kosong/null menjadi null; selain itu bilangan bulat wajar. */
export function normalisasiTahunTerbit(nilai: unknown): number | null {
  if (nilai === null || nilai === undefined || nilai === '') return null
  const angka = Number(nilai)
  if (!Number.isInteger(angka) || angka < 1000 || angka > 2100) return null
  return angka
}

/** True bila input tahun terbit memang diisi namun tidak valid. */
export function tahunTerbitTidakValid(nilai: unknown): boolean {
  if (nilai === null || nilai === undefined || nilai === '') return false
  return normalisasiTahunTerbit(nilai) === null
}

/**
 * Normalisasi input Harga Modal (costPrice) dari API — opsional (GR-03).
 * - `undefined`: field tidak dikirim; pemanggil boleh mempertahankan nilai lama.
 * - `null` / string kosong: modal dikosongkan (null).
 * - angka >= 0: modal disimpan sebagai bilangan bulat.
 * - selain itu: tidak valid (valid: false).
 */
export function normalisasiCostPriceOpsional(nilai: unknown): {
  valid: boolean
  nilai: number | null | undefined
} {
  if (nilai === undefined) return { valid: true, nilai: undefined }
  if (nilai === null || (typeof nilai === 'string' && nilai.trim() === '')) {
    return { valid: true, nilai: null }
  }
  const angka = Number(nilai)
  if (!Number.isFinite(angka) || angka < 0) return { valid: false, nilai: null }
  return { valid: true, nilai: Math.trunc(angka) }
}

export function dtoBuku(
  buku: any,
  peran: RolePengguna | string,
  categoryIds?: string[]
) {
  const daftarKategori = normalisasiDaftarIdKategori(categoryIds ?? [], buku.categoryId)
  const aman: Record<string, unknown> = {
    id: buku.id,
    code: buku.code,
    title: buku.title,
    author: buku.author,
    publisher: buku.publisher ?? null,
    publishYear: buku.publishYear ?? null,
    imageUrl: buku.imageUrl,
    description: buku.description,
    sellingPrice: buku.sellingPrice,
    stockTotal: buku.stockTotal,
    stockReserved: buku.stockReserved,
    status: buku.status,
    categoryId: buku.categoryId || daftarKategori[0] || '',
    categoryIds: daftarKategori,
    discountType: buku.discountType ?? null,
    discountValue: buku.discountValue ?? null,
    discountStartAt: buku.discountStartAt ?? null,
    discountEndAt: buku.discountEndAt ?? null,
  }
  if (boleLihatModalLaba(peran as RolePengguna)) aman.costPrice = buku.costPrice
  return aman
}
