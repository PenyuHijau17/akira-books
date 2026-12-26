import { describe, it, expect } from 'vitest'
import { bangunWhereKatalog, bangunOrderKatalog } from '@/lib/katalogFilter'

describe('Filter katalog', () => {
  it('Semua (status kosong) sebagai default: tanpa filter status', () => {
    expect(bangunWhereKatalog({})).toEqual({})
    expect(bangunWhereKatalog({ status: '' })).toEqual({})
  })

  it('menyaring status TERSEDIA secara eksplisit', () => {
    expect(bangunWhereKatalog({ status: 'TERSEDIA' })).toEqual({
      status: 'TERSEDIA',
    })
  })

  it('Aktif = status TERSEDIA dengan stok lebih dari 0', () => {
    expect(bangunWhereKatalog({ status: 'AKTIF' })).toEqual({
      status: 'TERSEDIA',
      stockTotal: { gt: 0 },
    })
  })

  it('menyaring berdasarkan penulis secara case-insensitive', () => {
    expect(bangunWhereKatalog({ penulis: 'Tere Liye' })).toEqual({
      author: { equals: 'Tere Liye', mode: 'insensitive' },
    })
  })

  it('menyaring berdasarkan penerbit secara case-insensitive', () => {
    expect(bangunWhereKatalog({ penerbit: 'Gramedia', status: 'TERJUAL' })).toEqual({
      status: 'TERJUAL',
      publisher: { equals: 'Gramedia', mode: 'insensitive' },
    })
  })

  it('menggabungkan pencarian, kategori, penulis, dan penerbit', () => {
    const where: any = bangunWhereKatalog({
      q: 'laskar',
      kategori: 'kat-1',
      penulis: 'Andrea Hirata',
      penerbit: 'Bentang Pustaka',
    })
    expect(where.categoryId).toBe('kat-1')
    expect(where.author).toEqual({ equals: 'Andrea Hirata', mode: 'insensitive' })
    expect(where.publisher).toEqual({ equals: 'Bentang Pustaka', mode: 'insensitive' })
    expect(where.OR).toHaveLength(3)
  })

  it('multi-kategori: mencocokkan kategori utama maupun BookCategory', () => {
    const where = bangunWhereKatalog(
      { kategori: 'kat-1' },
      { idBukuKategori: ['buku-a', 'buku-b', 'buku-a', ' '] }
    )
    expect(where).toEqual({
      AND: [
        {
          OR: [
            { categoryId: 'kat-1' },
            { id: { in: ['buku-a', 'buku-b'] } },
          ],
        },
      ],
    })
  })

  it('multi-kategori tanpa baris BookCategory tetap mencocokkan kategori utama', () => {
    const where = bangunWhereKatalog({ kategori: 'kat-1' }, { idBukuKategori: [] })
    expect(where).toEqual({
      AND: [{ OR: [{ categoryId: 'kat-1' }] }],
    })
  })

  it('multi-kategori tetap dapat digabung dengan pencarian kata kunci', () => {
    const where: any = bangunWhereKatalog(
      { q: 'laskar', kategori: 'kat-1' },
      { idBukuKategori: ['buku-a'] }
    )
    expect(where.OR).toHaveLength(3)
    expect(where.AND).toEqual([
      { OR: [{ categoryId: 'kat-1' }, { id: { in: ['buku-a'] } }] },
    ])
  })

  it('menggabungkan status Aktif dengan kategori & kata kunci', () => {
    const where = bangunWhereKatalog({
      status: 'AKTIF',
      kategori: 'kat-1',
    })
    expect(where).toEqual({
      status: 'TERSEDIA',
      stockTotal: { gt: 0 },
      categoryId: 'kat-1',
    })
  })

  it('menentukan pengurutan harga dan terbaru', () => {
    expect(bangunOrderKatalog('harga_rendah')).toEqual({ sellingPrice: 'asc' })
    expect(bangunOrderKatalog('harga_tinggi')).toEqual({ sellingPrice: 'desc' })
    expect(bangunOrderKatalog()).toEqual({ id: 'desc' })
  })
})
