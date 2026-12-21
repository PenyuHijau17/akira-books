import { describe, expect, it } from 'vitest'
import {
  diskonSedangBerlaku,
  hitungDiskonSatuan,
  hitungDiskonTransaksi,
  hitungNominalDiskon,
  labelDiskon,
  labelPersenDiskon,
  normalisasiTipeDiskon,
  persenDiskonTampilan,
  susunDataDiskon,
  validasiDiskonProduk,
} from '@/lib/diskon'
import { hitungSnapshotPesanan } from '@/lib/pesanan'
import { teksHargaKatalog } from '@/lib/penjualanOffline'
import type { BukuUntukKeranjang } from '@/lib/keranjang'

const SEKARANG = new Date('2026-12-12T03:00:00.000Z')

describe('Diskon produk — perhitungan satuan', () => {
  it('menghitung potongan nominal tanpa melebihi harga', () => {
    expect(hitungNominalDiskon(100000, 'NOMINAL', 15000)).toBe(15000)
    expect(hitungNominalDiskon(100000, 'NOMINAL', 250000)).toBe(100000)
    expect(hitungNominalDiskon(0, 'NOMINAL', 5000)).toBe(0)
    expect(hitungNominalDiskon(100000, null, 5000)).toBe(0)
  })

  it('menghitung potongan persen dan membatasi maksimal 100%', () => {
    expect(hitungNominalDiskon(100000, 'PERSEN', 10)).toBe(10000)
    expect(hitungNominalDiskon(100000, 'PERSEN', 150)).toBe(100000)
    expect(hitungNominalDiskon(33333, 'PERSEN', 15)).toBe(5000)
  })

  it('hanya berlaku di dalam rentang tanggal', () => {
    const aturan = {
      discountType: 'NOMINAL',
      discountValue: 5000,
      discountStartAt: '2026-12-01T00:00:00.000Z',
      discountEndAt: '2026-12-20T00:00:00.000Z',
    }
    expect(diskonSedangBerlaku(aturan, SEKARANG)).toBe(true)
    expect(diskonSedangBerlaku(aturan, new Date('2026-11-30T23:59:00.000Z'))).toBe(false)
    expect(diskonSedangBerlaku(aturan, new Date('2026-12-21T00:00:00.000Z'))).toBe(false)
    expect(diskonSedangBerlaku(null, SEKARANG)).toBe(false)
    expect(diskonSedangBerlaku({ discountType: 'NOMINAL', discountValue: 0 }, SEKARANG)).toBe(false)
  })

  it('menghasilkan hargaFinal = hargaNormal - diskon dan nol saat tidak aktif', () => {
    const aktif = hitungDiskonSatuan(
      80000,
      {
        discountType: 'PERSEN',
        discountValue: 25,
        discountStartAt: '2026-12-01',
        discountEndAt: '2026-12-31',
      },
      SEKARANG
    )
    expect(aktif).toEqual({
      hargaNormal: 80000,
      nominalDiskon: 20000,
      hargaFinal: 60000,
      aktif: true,
    })

    const kedaluwarsa = hitungDiskonSatuan(
      80000,
      { discountType: 'PERSEN', discountValue: 25, discountEndAt: '2026-11-30' },
      SEKARANG
    )
    expect(kedaluwarsa).toEqual({
      hargaNormal: 80000,
      nominalDiskon: 0,
      hargaFinal: 80000,
      aktif: false,
    })
  })
})

describe('Diskon transaksi', () => {
  it('menghitung potongan transaksi nominal dan persen', () => {
    expect(hitungDiskonTransaksi(200000, 'NOMINAL', 25000)).toEqual({
      tipe: 'NOMINAL',
      nilai: 25000,
      nominalDiskon: 25000,
      totalAkhir: 175000,
    })
    expect(hitungDiskonTransaksi(200000, 'PERSEN', 10)).toEqual({
      tipe: 'PERSEN',
      nilai: 10,
      nominalDiskon: 20000,
      totalAkhir: 180000,
    })
  })

  it('tidak pernah menghasilkan total negatif dan mengabaikan input kosong', () => {
    expect(hitungDiskonTransaksi(50000, 'NOMINAL', 999999)).toMatchObject({
      nominalDiskon: 50000,
      totalAkhir: 0,
    })
    expect(hitungDiskonTransaksi(50000, null, 10000)).toEqual({
      tipe: null,
      nilai: 0,
      nominalDiskon: 0,
      totalAkhir: 50000,
    })
    expect(hitungDiskonTransaksi(0, 'PERSEN', 10)).toMatchObject({ totalAkhir: 0 })
  })
})

describe('Diskon — validasi & normalisasi input', () => {
  it('menormalisasi tipe dan menolak tipe tak dikenal', () => {
    expect(normalisasiTipeDiskon('nominal')).toBe('NOMINAL')
    expect(normalisasiTipeDiskon('persen')).toBe('PERSEN')
    expect(normalisasiTipeDiskon('bebas')).toBeNull()
    expect(normalisasiTipeDiskon(null)).toBeNull()
  })

  it('memvalidasi batas nilai dan rentang tanggal', () => {
    expect(validasiDiskonProduk({ hargaNormal: 50000, tipe: null, nilai: null })).toEqual({
      valid: true,
    })
    expect(
      validasiDiskonProduk({ hargaNormal: 50000, tipe: 'PERSEN', nilai: 10 })
    ).toEqual({
      valid: false,
      alasan: 'Diskon persen sudah tidak didukung. Gunakan diskon nominal (Rp).',
    })
    expect(
      validasiDiskonProduk({ hargaNormal: 50000, tipe: 'PERSEN', nilai: 0 }).valid
    ).toBe(false)
    expect(
      validasiDiskonProduk({ hargaNormal: 50000, tipe: 'NOMINAL', nilai: 5000 }).valid
    ).toBe(true)
    expect(
      validasiDiskonProduk({ hargaNormal: 50000, tipe: 'NOMINAL', nilai: 60000 }).valid
    ).toBe(false)
    expect(
      validasiDiskonProduk({
        hargaNormal: 50000,
        tipe: 'NOMINAL',
        nilai: 5000,
        mulai: '2026-12-20',
        akhir: '2026-12-01',
      }).valid
    ).toBe(false)
  })

  it('susunDataDiskon mengosongkan kolom saat tanpa diskon', () => {
    expect(
      susunDataDiskon({ hargaNormal: 50000, tipe: null, nilai: 10000 })
    ).toEqual({
      valid: true,
      data: {
        discountType: null,
        discountValue: null,
        discountStartAt: null,
        discountEndAt: null,
      },
    })

    const hasil = susunDataDiskon({
      hargaNormal: 50000,
      tipe: 'NOMINAL',
      nilai: 5000,
      mulai: '2026-12-01',
      akhir: '2026-12-31',
    })
    expect(hasil.valid).toBe(true)
    expect(hasil.data.discountType).toBe('NOMINAL')
    expect(hasil.data.discountValue).toBe(5000)
    expect(hasil.data.discountStartAt).toBeInstanceOf(Date)
    expect(hasil.data.discountEndAt).toBeInstanceOf(Date)

    const persenDitolak = susunDataDiskon({
      hargaNormal: 50000,
      tipe: 'PERSEN',
      nilai: 10,
    })
    expect(persenDitolak.valid).toBe(false)
    expect(persenDitolak.alasan).toContain('nominal')
    expect(persenDitolak.data.discountType).toBeNull()
  })

  it('menyusun label diskon untuk UI', () => {
    expect(labelDiskon('PERSEN', 10)).toBe('Diskon 10%')
    expect(labelDiskon('NOMINAL', 5000)).toContain('5.000')
    expect(labelDiskon(null, 5000)).toBeNull()
    expect(labelDiskon('PERSEN', 0)).toBeNull()
  })
})

describe('Badge diskon selalu berbentuk persen', () => {
  it('memakai nilai persen asli untuk diskon PERSEN', () => {
    expect(persenDiskonTampilan({ tipe: 'PERSEN', nilai: 15 })).toBe(15)
    expect(labelPersenDiskon({ tipe: 'PERSEN', nilai: 25 })).toBe('Diskon 25%')
  })

  it('menghitung persen dari nominal terhadap harga normal', () => {
    expect(
      persenDiskonTampilan({ tipe: 'NOMINAL', hargaNormal: 100000, nominalDiskon: 20000 })
    ).toBe(20)
    // Pembulatan Math.round: 12500/50000 = 25%
    expect(
      labelPersenDiskon({ tipe: 'NOMINAL', hargaNormal: 50000, nominalDiskon: 12500 })
    ).toBe('Diskon 25%')
  })

  it('membatasi hasil ke rentang 1%-99% dan null bila tidak ada diskon', () => {
    expect(persenDiskonTampilan({ tipe: 'PERSEN', nilai: 150 })).toBe(99)
    expect(persenDiskonTampilan({ tipe: 'PERSEN', nilai: 0.2 })).toBe(1)
    expect(persenDiskonTampilan({ tipe: 'NOMINAL', hargaNormal: 100000, nominalDiskon: 0 })).toBeNull()
    expect(persenDiskonTampilan({ tipe: null, nilai: 10 })).toBeNull()
    expect(labelPersenDiskon({ tipe: 'NOMINAL', hargaNormal: 0, nominalDiskon: 1000 })).toBeNull()
  })

  it('konsisten dengan angka pada teks harga katalog penjualan offline', () => {
    const teks = teksHargaKatalog({
      id: 'buku-1',
      code: 'BKU-1',
      title: 'Buku Diskon',
      sellingPrice: 100000,
      hargaNormal: 100000,
      nominalDiskon: 25000,
      hargaFinal: 75000,
      stokTersedia: 4,
    })
    expect(teks).toContain('Diskon 25%')
    expect(teks).toContain('→')
  })
})

describe('Snapshot pesanan memakai harga setelah diskon produk', () => {
  it('membekukan hargaNormal, nominalDiskon, dan hargaFinal per unit', () => {
    const buku: BukuUntukKeranjang = {
      id: 'buku-1',
      code: 'BKU-1',
      title: 'Buku Diskon',
      sellingPrice: 100000,
      stockTotal: 10,
      stockReserved: 0,
      discountType: 'NOMINAL',
      discountValue: 20000,
    }

    const hasil = hitungSnapshotPesanan(
      [{ id: 'item-1', bookId: 'buku-1', quantity: 2 }],
      { 'buku-1': buku },
      SEKARANG
    )

    expect(hasil.items[0]).toMatchObject({
      hargaNormal: 100000,
      nominalDiskon: 20000,
      hargaFinal: 80000,
      subtotal: 160000,
    })
    expect(hasil.total).toBe(160000)
  })
})
