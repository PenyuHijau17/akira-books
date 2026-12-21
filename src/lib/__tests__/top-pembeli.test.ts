import { describe, expect, it } from 'vitest'
import { normalisasiTopPembeli, susunTopPembeli } from '@/lib/penjualanOffline'

const BARIS = [
  {
    pembeliId: 'u-1',
    nama: 'Ani Lestari',
    email: 'ani@example.com',
    jumlahTransaksi: 3,
    totalUnit: 4,
    totalNominal: 150_000,
  },
  {
    pembeliId: 'u-2',
    nama: 'Budi Santoso',
    email: 'budi@example.com',
    jumlahTransaksi: 2,
    totalUnit: 2,
    totalNominal: 500_000,
  },
  {
    pembeliId: 'u-3',
    nama: 'Citra',
    email: 'citra@example.com',
    jumlahTransaksi: 8,
    totalUnit: 8,
    totalNominal: 200_000,
  },
]

describe('Top Pembeli laporan keuangan', () => {
  it('mengabaikan pembeli umum/walk-in dan hanya menerima field daftar putih', () => {
    const hasil = normalisasiTopPembeli([
      {
        pembeliId: 'u-1',
        nama: ' Ani ',
        email: ' ani@example.com ',
        jumlahTransaksi: 2,
        totalUnit: 3,
        totalNominal: 120_000,
        costPrice: 50_000,
        labaHistoris: 70_000,
      },
      { pembeliId: '', nama: 'Pembeli Umum', jumlahTransaksi: 5, totalNominal: 999_000 },
      { pembeliId: '   ', nama: 'Spasi', jumlahTransaksi: 2, totalNominal: 100_000 },
      { nama: 'Tanpa ID', jumlahTransaksi: 1 },
      { pembeliId: 'u-2', jumlahTransaksi: 0, totalNominal: 100_000 },
      null,
      'bukan-objek',
    ])

    expect(hasil).toEqual([
      {
        pembeliId: 'u-1',
        nama: 'Ani',
        email: 'ani@example.com',
        jumlahTransaksi: 2,
        totalUnit: 3,
        totalNominal: 120_000,
      },
    ])
    expect(JSON.stringify(hasil)).not.toContain('costPrice')
    expect(JSON.stringify(hasil)).not.toContain('laba')
    expect(normalisasiTopPembeli(null)).toEqual([])
  })

  it('mengurutkan tab jumlah berdasarkan transaksi lalu unit, nominal, dan nama', () => {
    const hasil = susunTopPembeli([
      ...BARIS,
      {
        pembeliId: 'u-4',
        nama: 'Dewi',
        email: 'dewi@example.com',
        jumlahTransaksi: 3,
        totalUnit: 6,
        totalNominal: 90_000,
      },
      {
        pembeliId: 'u-5',
        nama: 'Eko',
        email: 'eko@example.com',
        jumlahTransaksi: 3,
        totalUnit: 4,
        totalNominal: 150_000,
      },
    ])
    expect(hasil.berdasarkanJumlah.map((p) => p.pembeliId)).toEqual([
      'u-3',
      'u-4',
      'u-1',
      'u-5',
      'u-2',
    ])
  })

  it('mengurutkan tab nominal berdasarkan total rupiah', () => {
    const hasil = susunTopPembeli(BARIS)
    expect(hasil.berdasarkanNominal.map((p) => p.pembeliId)).toEqual(['u-2', 'u-3', 'u-1'])
    expect(hasil.berdasarkanNominal[0]).toMatchObject({
      nama: 'Budi Santoso',
      jumlahTransaksi: 2,
      totalNominal: 500_000,
    })
    expect(hasil.berdasarkanJumlah.map((p) => p.pembeliId)).toEqual(['u-3', 'u-1', 'u-2'])
  })

  it('membatasi maksimal 5 baris tanpa memutasi input', () => {
    const enam = Array.from({ length: 6 }, (_, indeks) => ({
      pembeliId: `u-${indeks + 1}`,
      nama: `Pembeli ${indeks + 1}`,
      email: `p${indeks + 1}@example.com`,
      jumlahTransaksi: indeks + 1,
      totalUnit: indeks + 1,
      totalNominal: (indeks + 1) * 10_000,
    }))
    const salinan = [...enam]
    const hasil = susunTopPembeli(enam)
    expect(hasil.berdasarkanJumlah).toHaveLength(5)
    expect(hasil.berdasarkanNominal).toHaveLength(5)
    expect(hasil.berdasarkanJumlah[0].pembeliId).toBe('u-6')
    expect(enam).toEqual(salinan)
    expect(susunTopPembeli(enam, 2).berdasarkanJumlah).toHaveLength(2)
  })
})
