import { describe, it, expect } from 'vitest'
import {
  bangunWhereKatalog,
  bangunOrderKatalog,
  terapkanVisibilitasKatalog,
} from '@/lib/katalogFilter'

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

  it('Semua (sentinel SEMUA) juga tidak memfilter status', () => {
    expect(bangunWhereKatalog({ status: 'SEMUA' })).toEqual({})
  })

  it('Aktif = status TERSEDIA dengan stok lebih dari 0', () => {
    expect(bangunWhereKatalog({ status: 'AKTIF' })).toEqual({
      status: 'TERSEDIA',
      stockTotal: { gt: 0 },
    })
  })

  it('Nonaktif menyaring status NONAKTIF', () => {
    expect(bangunWhereKatalog({ status: 'NONAKTIF' })).toEqual({
      status: 'NONAKTIF',
    })
  })

  it('menyaring berdasarkan penulis secara case-insensitive', () => {
    expect(bangunWhereKatalog({ penulis: 'Tere Liye' })).toEqual({
      author: { equals: 'Tere Liye', mode: 'insensitive' },
    })
  })

  it('menyaring berdasarkan penerbit secara case-insensitive', () => {
    expect(bangunWhereKatalog({ penerbit: 'Gramedia', status: 'NONAKTIF' })).toEqual({
      status: 'NONAKTIF',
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

describe('Visibilitas katalog: sembunyikan NONAKTIF dari non-admin', () => {
  it('tanpa filter status, non-admin mendapat syarat status bukan NONAKTIF', () => {
    expect(terapkanVisibilitasKatalog({}, { status: '' }, { admin: false })).toEqual({
      status: { not: 'NONAKTIF' },
    })
    expect(
      terapkanVisibilitasKatalog({}, { status: 'SEMUA' }, { admin: false })
    ).toEqual({ status: { not: 'NONAKTIF' } })
  })

  it('permintaan eksplisit NONAKTIF oleh non-admin dikembalikan kosong', () => {
    expect(
      terapkanVisibilitasKatalog(
        { status: 'NONAKTIF' },
        { status: 'NONAKTIF' },
        { admin: false }
      )
    ).toEqual({ status: { in: [] } })
  })

  it('filter AKTIF/TERSEDIA tetap dihormati tanpa menimpa status', () => {
    expect(
      terapkanVisibilitasKatalog(
        { status: 'TERSEDIA', stockTotal: { gt: 0 } },
        { status: 'AKTIF' },
        { admin: false }
      )
    ).toEqual({ status: 'TERSEDIA', stockTotal: { gt: 0 } })
  })

  it('admin tetap melihat semua status termasuk NONAKTIF', () => {
    expect(terapkanVisibilitasKatalog({}, { status: '' }, { admin: true })).toEqual({})
  })
})
