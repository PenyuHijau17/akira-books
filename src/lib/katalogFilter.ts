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

export const STATUS_KATALOG_AKTIF = 'AKTIF'

export function bangunWhereKatalog(
  filter: KatalogFilter,
  opsi?: OpsiWhereKatalog
): Record<string, unknown> {
  const status = String(filter.status || '').trim()
  const where: Record<string, unknown> = {}

  // Semua (status kosong) = tanpa filter status.
  // Aktif = berstatus TERSEDIA dan masih memiliki stok > 0.
  if (status === STATUS_KATALOG_AKTIF) {
    where.status = 'TERSEDIA'
    where.stockTotal = { gt: 0 }
  } else if (status) {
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

export function bangunOrderKatalog(sort?: string): Record<string, 'asc' | 'desc'> {
  if (sort === 'harga_rendah') return { sellingPrice: 'asc' }
  if (sort === 'harga_tinggi') return { sellingPrice: 'desc' }
  return { id: 'desc' }
}
