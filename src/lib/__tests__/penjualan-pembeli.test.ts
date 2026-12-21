import { describe, expect, it } from 'vitest'
import {
  daftarPembeliUnik,
  normalisasiIdPembeli,
  normalisasiPembeliRingkas,
  saringPembeliPilihan,
  saringRiwayatPenjualan,
} from '@/lib/penjualanOffline'

const PEMBELI_A = { id: 'u-1', name: 'Ani Lestari', email: 'ani@example.com' }
const PEMBELI_B = { id: 'u-2', name: 'Budi Santoso', email: 'budi@example.com' }

const DAFTAR = [
  { id: 's-1', saluran: 'OFFLINE', buyerUserId: 'u-1', pembeli: PEMBELI_A },
  { id: 's-2', saluran: 'ONLINE', buyerUserId: 'u-2', pembeli: PEMBELI_B },
  { id: 's-3', saluran: 'OFFLINE', buyerUserId: null, pembeli: null },
  { id: 's-4', saluran: 'ONLINE', buyerUserId: 'u-1', pembeli: PEMBELI_A },
]

describe('Pembeli opsional pada transaksi penjualan', () => {
  it('menormalkan ID pembeli kosong menjadi null (pembeli umum)', () => {
    expect(normalisasiIdPembeli('  u-1 ')).toBe('u-1')
    expect(normalisasiIdPembeli('')).toBeNull()
    expect(normalisasiIdPembeli('   ')).toBeNull()
    expect(normalisasiIdPembeli(null)).toBeNull()
    expect(normalisasiIdPembeli(123)).toBeNull()
  })

  it('membentuk DTO pembeli ringkas daftar putih tanpa data sensitif', () => {
    expect(
      normalisasiPembeliRingkas({
        id: 'u-1',
        name: 'Ani',
        email: 'ani@example.com',
        passwordHash: 'rahasia',
      })
    ).toEqual({ id: 'u-1', name: 'Ani', email: 'ani@example.com' })
    expect(normalisasiPembeliRingkas({ id: 'u-2', email: 'x@example.com' })).toEqual({
      id: 'u-2',
      name: 'Tanpa nama',
      email: 'x@example.com',
    })
    expect(normalisasiPembeliRingkas(null)).toBeNull()
    expect(normalisasiPembeliRingkas({ name: 'Tanpa ID' })).toBeNull()
  })

  it('mencari pilihan pembeli berdasarkan nama atau email', () => {
    const daftar = [PEMBELI_A, PEMBELI_B]
    expect(saringPembeliPilihan(daftar, 'ani').map((p) => p.id)).toEqual(['u-1'])
    expect(saringPembeliPilihan(daftar, 'BUDI@').map((p) => p.id)).toEqual(['u-2'])
    expect(saringPembeliPilihan(daftar, 'tidak-ada')).toEqual([])
    expect(saringPembeliPilihan(daftar, '', 1)).toHaveLength(1)
  })

  it('menyusun daftar pembeli unik dari riwayat untuk dropdown filter', () => {
    expect(daftarPembeliUnik(DAFTAR).map((p) => p.id)).toEqual(['u-1', 'u-2'])
  })

  it('menyaring riwayat berdasarkan saluran dan filter pembeli', () => {
    expect(saringRiwayatPenjualan(DAFTAR, 'SEMUA').map((s) => s.id)).toEqual([
      's-1',
      's-2',
      's-3',
      's-4',
    ])
    expect(
      saringRiwayatPenjualan(DAFTAR, 'SEMUA', { pembeliId: 'u-1' }).map((s) => s.id)
    ).toEqual(['s-1', 's-4'])
    expect(
      saringRiwayatPenjualan(DAFTAR, 'ONLINE', { cariPembeli: 'budi' }).map((s) => s.id)
    ).toEqual(['s-2'])
    expect(
      saringRiwayatPenjualan(DAFTAR, 'OFFLINE', { cariPembeli: 'ani@example' }).map(
        (s) => s.id
      )
    ).toEqual(['s-1'])
    // Filter pembeli tidak memunculkan pembeli umum bila dicari.
    expect(
      saringRiwayatPenjualan(DAFTAR, 'SEMUA', { cariPembeli: 'umum' })
    ).toEqual([])
  })

  it('mengembalikan seluruh riwayat saat filter pembeli kosong', () => {
    expect(
      saringRiwayatPenjualan(DAFTAR, 'SEMUA', { pembeliId: '', cariPembeli: '   ' })
    ).toHaveLength(4)
  })
})
