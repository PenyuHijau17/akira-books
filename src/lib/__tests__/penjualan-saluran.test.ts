import { describe, expect, it } from 'vitest'
import {
  labelPendekSaluranPenjualan,
  labelSaluranPenjualan,
  normalisasiFilterSaluran,
  normalisasiSaluranPenjualan,
  saringRiwayatPenjualan,
  totalPemasukanPenjualan,
  validasiSaluranPenjualan,
} from '@/lib/penjualanOffline'
import { saringPenjualanUntukPeran } from '@/lib/penjualanServer'

describe('Saluran penjualan — normalisasi & validasi', () => {
  it('menormalisasi nilai OFFLINE/ONLINE tanpa peduli huruf besar dan spasi', () => {
    expect(normalisasiSaluranPenjualan('offline')).toBe('OFFLINE')
    expect(normalisasiSaluranPenjualan('  Online ')).toBe('ONLINE')
    expect(normalisasiSaluranPenjualan('ONLINE')).toBe('ONLINE')
  })

  it('mengembalikan null untuk nilai tidak dikenal', () => {
    expect(normalisasiSaluranPenjualan('toko')).toBeNull()
    expect(normalisasiSaluranPenjualan('')).toBeNull()
    expect(normalisasiSaluranPenjualan(null)).toBeNull()
    expect(normalisasiSaluranPenjualan(123)).toBeNull()
  })

  it('menganggap saluran kosong sebagai OFFLINE (kompatibel data historis)', () => {
    expect(validasiSaluranPenjualan(undefined)).toEqual({ valid: true, saluran: 'OFFLINE' })
    expect(validasiSaluranPenjualan(null)).toEqual({ valid: true, saluran: 'OFFLINE' })
    expect(validasiSaluranPenjualan('   ')).toEqual({ valid: true, saluran: 'OFFLINE' })
  })

  it('menerima OFFLINE dan ONLINE yang valid', () => {
    expect(validasiSaluranPenjualan('offline')).toEqual({ valid: true, saluran: 'OFFLINE' })
    expect(validasiSaluranPenjualan('Online')).toEqual({ valid: true, saluran: 'ONLINE' })
  })

  it('menolak saluran tidak dikenal dengan pesan jelas', () => {
    const hasil = validasiSaluranPenjualan('marketplace')
    expect(hasil.valid).toBe(false)
    expect(hasil.saluran).toBe('OFFLINE')
    expect(hasil.pesan).toBe('Saluran penjualan harus Offline atau Online')
  })
})

describe('Saluran penjualan — label tampilan', () => {
  it('memberi label lengkap untuk badge detail', () => {
    expect(labelSaluranPenjualan('OFFLINE')).toBe('Offline (Booth CFD Klaten)')
    expect(labelSaluranPenjualan('ONLINE')).toBe('Online')
    expect(labelSaluranPenjualan(null)).toBe('Offline (Booth CFD Klaten)')
  })

  it('memberi label pendek untuk badge riwayat & filter', () => {
    expect(labelPendekSaluranPenjualan('OFFLINE')).toBe('Offline')
    expect(labelPendekSaluranPenjualan('ONLINE')).toBe('Online')
    expect(labelPendekSaluranPenjualan(undefined)).toBe('Offline')
  })
})

describe('Riwayat penjualan gabungan — filter & total pemasukan', () => {
  const daftar = [
    { id: 's1', saluran: 'OFFLINE', pendapatan: 70_000 },
    { id: 's2', saluran: 'ONLINE', pendapatan: 120_000 },
    { id: 's3', saluran: undefined, pendapatan: 30_000 },
    { id: 's4', saluran: 'ONLINE', pendapatan: 80_000 },
  ]

  it('menormalisasi filter kosong/tidak dikenal menjadi SEMUA', () => {
    expect(normalisasiFilterSaluran(null)).toBe('SEMUA')
    expect(normalisasiFilterSaluran('')).toBe('SEMUA')
    expect(normalisasiFilterSaluran('lain')).toBe('SEMUA')
    expect(normalisasiFilterSaluran('offline')).toBe('OFFLINE')
    expect(normalisasiFilterSaluran('ONLINE')).toBe('ONLINE')
  })

  it('menyaring riwayat sesuai saluran tanpa menghilangkan data lama', () => {
    expect(saringRiwayatPenjualan(daftar, 'SEMUA')).toHaveLength(4)
    expect(saringRiwayatPenjualan(daftar, 'OFFLINE').map((s) => s.id)).toEqual(['s1', 's3'])
    expect(saringRiwayatPenjualan(daftar, 'ONLINE').map((s) => s.id)).toEqual(['s2', 's4'])
  })

  it('menjumlahkan pemasukan sesuai daftar yang sudah difilter', () => {
    expect(totalPemasukanPenjualan(daftar)).toBe(300_000)
    expect(totalPemasukanPenjualan(saringRiwayatPenjualan(daftar, 'OFFLINE'))).toBe(100_000)
    expect(totalPemasukanPenjualan(saringRiwayatPenjualan(daftar, 'ONLINE'))).toBe(200_000)
    expect(totalPemasukanPenjualan([])).toBe(0)
    expect(
      totalPemasukanPenjualan([
        { pendapatan: '50000' as unknown as number },
        { pendapatan: null },
      ])
    ).toBe(50_000)
  })
})

describe('GR-03 — ringkasan pemasukan tetap aman untuk Admin Biasa', () => {
  it('mempertahankan filter & ringkasan pemasukan tetapi membuang laba', () => {
    const payload = saringPenjualanUntukPeran(
      {
        daftar: [{ id: 's1', saluran: 'ONLINE', pendapatan: 50_000, labaHistoris: 20_000 }],
        filterSaluran: 'SEMUA',
        ringkasanPemasukan: { semua: 50_000, offline: 0, online: 50_000 },
        hakAkses: { bisaMencatat: true, bisaLihatKeuangan: false },
      },
      'ADMIN_BIASA'
    ) as any

    expect(payload.filterSaluran).toBe('SEMUA')
    expect(payload.ringkasanPemasukan).toEqual({ semua: 50_000, offline: 0, online: 50_000 })
    expect(payload.daftar[0].saluran).toBe('ONLINE')
    expect(payload.daftar[0]).not.toHaveProperty('labaHistoris')
    expect(JSON.stringify(payload)).not.toContain('labaHistoris')
  })
})
