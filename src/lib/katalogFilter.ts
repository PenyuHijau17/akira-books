// src/lib/katalogFilter.ts
// Penyusun filter katalog (murni) agar bisa diuji tanpa database.

export type KatalogFilter = {
  q?: string
  kategori?: string
  penulis?: string
  penerbit?: string
  status?: string
  sort?: string
}

export type OpsiWhereKatalog = {
  /** ID buku yang memiliki kategori terpilih pada tabel BookCategory. */
  idBukuKategori?: string[]
}

export const STATUS_KATALOG_SEMUA = 'SEMUA'
export const STATUS_KATALOG_AKTIF = 'AKTIF'
export const STATUS_KATALOG_NONAKTIF = 'NONAKTIF'

export function bangunWhereKatalog(
  filter: KatalogFilter,
  opsi?: OpsiWhereKatalog
): Record<string, unknown> {
  const status = String(filter.status || '').trim()
  const where: Record<string, unknown> = {}

  // Semua (SEMUA atau kosong) = tanpa filter status.
  // Aktif = berstatus TERSEDIA dan masih memiliki stok > 0.
  // Nonaktif = berstatus NONAKTIF.
  if (status === STATUS_KATALOG_AKTIF) {
    where.status = 'TERSEDIA'
    where.stockTotal = { gt: 0 }
  } else if (status && status !== STATUS_KATALOG_SEMUA) {
    where.status = status
  }

  if (filter.q) {
    where.OR = [
      { title: { contains: filter.q, mode: 'insensitive' } },
      { author: { contains: filter.q, mode: 'insensitive' } },
      { code: { contains: filter.q, mode: 'insensitive' } },
    ]
  }
  if (filter.kategori) {
    if (opsi) {
      // Multi-kategori: cocokkan kategori utama (Book.categoryId) maupun
      // kategori tambahan pada tabel BookCategory.
      const idKategori = Array.from(
        new Set((opsi.idBukuKategori || []).map((id) => String(id || '').trim()).filter(Boolean))
      )
      where.AND = [
        {
          OR: [
            { categoryId: filter.kategori },
            ...(idKategori.length ? [{ id: { in: idKategori } }] : []),
          ],
        },
      ]
    } else {
      // Kompatibilitas pemanggil lama tanpa data BookCategory.
      where.categoryId = filter.kategori
    }
  }
  if (filter.penulis) where.author = { equals: filter.penulis, mode: 'insensitive' }
  if (filter.penerbit) where.publisher = { equals: filter.penerbit, mode: 'insensitive' }

  return where
}

/**
 * Buku berstatus NONAKTIF hanya boleh tampil di tampilan Admin.
 * Untuk publik/pelanggan, sembunyikan seluruh buku NONAKTIF walaupun filter
 * status kosong/SEMUA; permintaan eksplisit status NONAKTIF dikembalikan kosong.
 * Tidak mengubah filter untuk Admin (Biasa/Utama).
 */
export function terapkanVisibilitasKatalog(
  where: Record<string, unknown>,
  filter: KatalogFilter,
  opsi: { admin: boolean }
): Record<string, unknown> {
  if (opsi.admin) return where
  const status = String(filter.status || '').trim()
  if (status === STATUS_KATALOG_NONAKTIF) {
    return { ...where, status: { in: [] } }
  }
  // Filter status lain (TERSEDIA/SEDANG_DIPESAN/AKTIF) sudah mengecualikan
  // NONAKTIF; hanya kondisi tanpa filter status yang perlu ditambah syarat.
  if (where.status !== undefined) return where
  return { ...where, status: { not: 'NONAKTIF' } }
}

export function bangunOrderKatalog(sort?: string): Record<string, 'asc' | 'desc'> {
  if (sort === 'harga_rendah') return { sellingPrice: 'asc' }
  if (sort === 'harga_tinggi') return { sellingPrice: 'desc' }
  return { id: 'desc' }
}
