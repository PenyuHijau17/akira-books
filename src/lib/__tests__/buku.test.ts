import { describe, expect, it } from 'vitest'
import {
  dtoBuku,
  normalisasiCostPriceOpsional,
  normalisasiDaftarIdKategori,
  normalisasiPenerbit,
  normalisasiTahunTerbit,
  tahunTerbitTidakValid,
} from '@/lib/buku'

const bukuMentah = {
  id: 'buku-1',
  code: 'BK-0001',
  title: 'Janji di Ujung Senja',
  author: 'Nadia Rahma',
  publisher: null,
  publishYear: null,
  imageUrl: null,
  description: null,
  sellingPrice: 89000,
  costPrice: 55000,
  stockTotal: 4,
  stockReserved: 0,
  status: 'TERSEDIA',
  categoryId: 'kat-1',
  discountType: null,
  discountValue: null,
  discountStartAt: null,
  discountEndAt: null,
}

describe('Helper opsi buku (multi-kategori, penerbit & tahun terbit opsional)', () => {
  it('menormalkan daftar ID kategori dari array maupun string dipisah koma', () => {
    expect(normalisasiDaftarIdKategori(['kat-1', 'kat-2', 'kat-1', ' ', 'kat-3'])).toEqual([
      'kat-1',
      'kat-2',
      'kat-3',
    ])
    expect(normalisasiDaftarIdKategori('kat-1, kat-2 ,kat-1')).toEqual(['kat-1', 'kat-2'])
    expect(normalisasiDaftarIdKategori([], 'kat-lama')).toEqual(['kat-lama'])
    expect(normalisasiDaftarIdKategori(null)).toEqual([])
  })

  it('merapikan penerbit dan mengubah kosong menjadi null', () => {
    expect(normalisasiPenerbit('  Pustaka   Akira ')).toBe('Pustaka Akira')
    expect(normalisasiPenerbit('   ')).toBeNull()
    expect(normalisasiPenerbit(null)).toBeNull()
    expect(normalisasiPenerbit(undefined)).toBeNull()
  })

  it('memvalidasi tahun terbit opsional', () => {
    expect(normalisasiTahunTerbit('')).toBeNull()
    expect(normalisasiTahunTerbit(null)).toBeNull()
    expect(normalisasiTahunTerbit(2024)).toBe(2024)
    expect(normalisasiTahunTerbit('1998')).toBe(1998)
    expect(normalisasiTahunTerbit(1800)).toBe(1800)
    expect(normalisasiTahunTerbit(999)).toBeNull()
    expect(normalisasiTahunTerbit(2101)).toBeNull()
    expect(normalisasiTahunTerbit('abc')).toBeNull()
    expect(normalisasiTahunTerbit(2024.5)).toBeNull()

    expect(tahunTerbitTidakValid('')).toBe(false)
    expect(tahunTerbitTidakValid(null)).toBe(false)
    expect(tahunTerbitTidakValid(2024)).toBe(false)
    expect(tahunTerbitTidakValid(999)).toBe(true)
    expect(tahunTerbitTidakValid('abc')).toBe(true)
  })

  it('DTO buku memuat categoryIds dan field opsional null (GR-03 Admin Biasa)', () => {
    const dtoBiasa = dtoBuku(bukuMentah, 'ADMIN_BIASA', ['kat-1', 'kat-2'])
    expect(dtoBiasa).toMatchObject({
      publisher: null,
      publishYear: null,
      categoryId: 'kat-1',
      categoryIds: ['kat-1', 'kat-2'],
    })
    expect('costPrice' in dtoBiasa).toBe(false)

    const dtoUtama = dtoBuku(bukuMentah, 'ADMIN_UTAMA', ['kat-1', 'kat-2'])
    expect(dtoUtama).toMatchObject({ costPrice: 55000 })
  })

  it('DTO buku memakai categoryId lama sebagai cadangan categoryIds', () => {
    const dto = dtoBuku(bukuMentah, 'ADMIN_UTAMA')
    expect(dto.categoryIds).toEqual(['kat-1'])
    expect(dto.categoryId).toBe('kat-1')
  })

  it('menormalkan Harga Modal opsional (undefined/null/angka/tidak valid)', () => {
    expect(normalisasiCostPriceOpsional(undefined)).toEqual({
      valid: true,
      nilai: undefined,
    })
    expect(normalisasiCostPriceOpsional(null)).toEqual({ valid: true, nilai: null })
    expect(normalisasiCostPriceOpsional('')).toEqual({ valid: true, nilai: null })
    expect(normalisasiCostPriceOpsional('  ')).toEqual({ valid: true, nilai: null })
    expect(normalisasiCostPriceOpsional(0)).toEqual({ valid: true, nilai: 0 })
    expect(normalisasiCostPriceOpsional('55000')).toEqual({ valid: true, nilai: 55000 })
    expect(normalisasiCostPriceOpsional(12345.9)).toEqual({ valid: true, nilai: 12345 })
    expect(normalisasiCostPriceOpsional(-1).valid).toBe(false)
    expect(normalisasiCostPriceOpsional('abc').valid).toBe(false)
  })

  it('DTO buku dengan costPrice null tetap aman untuk Admin Utama', () => {
    const dto = dtoBuku({ ...bukuMentah, costPrice: null }, 'ADMIN_UTAMA')
    expect(dto.costPrice).toBeNull()
  })
})
