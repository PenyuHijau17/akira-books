// src/lib/bukuTampilan.ts
// Aturan tampilan & status turunan buku.
// Sumber kebenaran tetap database (BR-001): helper ini memastikan status yang
// tersimpan selalu konsisten dengan stok, termasuk data lama yang belum tersanutasi.
// Tidak ada field modal/laba di sini (GR-03).

export type StatusBuku = 'TERSEDIA' | 'SEDANG_DIPESAN' | 'TERJUAL' | 'NONAKTIF'
export type VarianStatusBuku = 'success' | 'warning' | 'neutral' | 'danger'

const STATUS_BUKU: StatusBuku[] = ['TERSEDIA', 'SEDANG_DIPESAN', 'TERJUAL', 'NONAKTIF']

const LABEL_STATUS_BUKU: Record<StatusBuku, string> = {
  TERSEDIA: 'Tersedia',
  SEDANG_DIPESAN: 'Sedang Dipesan',
  TERJUAL: 'Terjual',
  NONAKTIF: 'Nonaktif',
}

const VARIAN_STATUS_BUKU: Record<StatusBuku, VarianStatusBuku> = {
  TERSEDIA: 'success',
  SEDANG_DIPESAN: 'warning',
  TERJUAL: 'neutral',
  NONAKTIF: 'danger',
}

/** Judul tabel inventaris. "Judul" sengaja tidak dipakai sendiri: penulis ikut ditampilkan. */
export const KOLOM_TABEL_BUKU_ADMIN = [
  'Kode',
  'Judul & Penulis',
  'Kategori',
  'Harga Jual',
  'Stok',
  'Status',
  'Aksi',
] as const

export const TEKS_TANPA_SAMPUL = 'Belum ada sampul'

function stokAman(nilai: unknown): number {
  const angka = Number(nilai)
  return Number.isFinite(angka) ? angka : 0
}

function statusValid(nilai: unknown): StatusBuku | null {
  const teks = String(nilai ?? '').trim().toUpperCase()
  return STATUS_BUKU.find((status) => status === teks) ?? null
}

/**
 * Status buku mengikuti stok total:
 * - NONAKTIF tetap menang (tidak boleh otomatis aktif hanya karena stok ditambah).
 * - stockTotal 0 (atau kurang, sebagai perlindungan) otomatis TERJUAL.
 * - Buku TERJUAL yang diisi stoknya kembali ke TERSEDIA.
 * - SEDANG_DIPESAN dipertahankan selama stok total masih ada.
 */
export function statusBukuOtomatis(status: unknown, stockTotal: unknown): StatusBuku {
  const statusAman = statusValid(status) ?? 'TERSEDIA'
  if (statusAman === 'NONAKTIF') return 'NONAKTIF'
  if (stokAman(stockTotal) <= 0) return 'TERJUAL'
  if (statusAman === 'TERJUAL') return 'TERSEDIA'
  return statusAman
}

/** Label badge dalam Bahasa Indonesia, dihitung dari status tersimpan dan stok terkini. */
export function labelStatusBuku(status: unknown, stockTotal: unknown): string {
  return LABEL_STATUS_BUKU[statusBukuOtomatis(status, stockTotal)]
}

/** Varian warna badge tabel admin. */
export function varianStatusBuku(status: unknown, stockTotal: unknown): VarianStatusBuku {
  return VARIAN_STATUS_BUKU[statusBukuOtomatis(status, stockTotal)]
}

/**
 * Sampul diambil dari `imageUrl` (field tersimpan). `coverUrl` juga diterima
 * agar UI tetap tahan perubahan nama field di masa depan.
 */
export function sumberSampulBuku(
  buku: { imageUrl?: unknown; coverUrl?: unknown } | null | undefined
): string {
  const imageUrl = String(buku?.imageUrl ?? '').trim()
  if (imageUrl) return imageUrl
  return String(buku?.coverUrl ?? '').trim()
}
