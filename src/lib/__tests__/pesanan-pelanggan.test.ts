import { describe, it, expect } from 'vitest'
import {
  FILTER_PESANAN_PELANGGAN,
  TAB_PESANAN_PELANGGAN,
  filterPesananPelanggan,
  hitungPerFilter,
  labelLencanaNotifikasi,
  pesananPerluTindakan,
} from '../pesananPelanggan'

const daftar = [
  { id: 'a', orderStatus: 'MENUNGGU_PEMBAYARAN' },
  { id: 'b', orderStatus: 'SUDAH_DIBAYAR' },
  { id: 'c', orderStatus: 'MENUNGGU_DIAMBIL' },
  { id: 'd', orderStatus: 'SELESAI' },
  { id: 'e', orderStatus: 'DIBATALKAN' },
]

describe('Tahap 14 — Tab utama Pesanan Saya', () => {
  it('menjadikan Daftar Pesanan Saya sebagai tab pertama (default)', () => {
    expect(TAB_PESANAN_PELANGGAN[0].value).toBe('daftar')
    expect(TAB_PESANAN_PELANGGAN.map((t) => t.value)).toEqual(['daftar', 'notifikasi'])
    expect(TAB_PESANAN_PELANGGAN[1].label).toBe('Notifikasi Pesanan')
  })

  it('menyediakan empat filter status cepat', () => {
    expect(FILTER_PESANAN_PELANGGAN.map((f) => f.value)).toEqual([
      'semua',
      'aktif',
      'selesai',
      'dibatalkan',
    ])
  })
})

describe('Tahap 14 — Filter pesanan pelanggan', () => {
  it('menampilkan seluruh pesanan pada filter Semua', () => {
    expect(filterPesananPelanggan(daftar, 'semua')).toHaveLength(5)
  })

  it('memisahkan pesanan aktif, selesai, dan dibatalkan', () => {
    expect(filterPesananPelanggan(daftar, 'aktif').map((p) => p.id)).toEqual(['a', 'b', 'c'])
    expect(filterPesananPelanggan(daftar, 'selesai').map((p) => p.id)).toEqual(['d'])
    expect(filterPesananPelanggan(daftar, 'dibatalkan').map((p) => p.id)).toEqual(['e'])
  })

  it('menghitung jumlah pesanan per filter', () => {
    expect(hitungPerFilter(daftar)).toEqual({
      semua: 5,
      aktif: 3,
      selesai: 1,
      dibatalkan: 1,
    })
  })

  it('menandai pesanan yang perlu tindakan customer', () => {
    expect(pesananPerluTindakan({ orderStatus: 'MENUNGGU_PEMBAYARAN' })).toBe(true)
    expect(
      pesananPerluTindakan({
        orderStatus: 'MENUNGGU_PEMBAYARAN',
        paymentProofStatus: 'PERLU_BUKTI_BARU',
      })
    ).toBe(true)
    expect(
      pesananPerluTindakan({ orderStatus: 'SUDAH_DIBAYAR', pickupStatus: 'PERLU_TANGGAL_BARU' })
    ).toBe(true)
    expect(pesananPerluTindakan({ orderStatus: 'SELESAI' })).toBe(false)
    expect(pesananPerluTindakan({ orderStatus: 'DIBATALKAN' })).toBe(false)
  })
})

describe('Tahap 14 — Lencana notifikasi', () => {
  it('menyembunyikan lencana saat tidak ada notifikasi belum dibaca', () => {
    expect(labelLencanaNotifikasi(0)).toBeNull()
    expect(labelLencanaNotifikasi(-3)).toBeNull()
    expect(labelLencanaNotifikasi(Number.NaN)).toBeNull()
  })

  it('membatasi angka lencana menjadi 99+', () => {
    expect(labelLencanaNotifikasi(7)).toBe('7')
    expect(labelLencanaNotifikasi(99)).toBe('99')
    expect(labelLencanaNotifikasi(120)).toBe('99+')
  })
})
