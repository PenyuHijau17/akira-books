import { describe, expect, it } from 'vitest'
import {
  LABEL_RINGKASAN_TAMPILAN,
  infoKanalRiwayat,
  saringLaporanUntukTampilan,
  saringRiwayatTampilan,
} from '../laporanTampilan'

const laporanMentah = {
  periode: {
    jenis: 'harian',
    label: 'Hari ini',
    mulai: '2026-11-30T00:00:00.000Z',
    sampai: '2026-12-01T00:00:00.000Z',
    zonaWaktu: 'Asia/Jakarta',
  },
  ringkasan: {
    pembayaranTerverifikasi: 1_250_000,
    penjualanOnline: 700_000,
    penjualanOffline: 350_000,
    totalPenjualanSelesai: 1_050_000,
    totalUnit: 9,
    jumlahOrderSelesai: 3,
    jumlahPenjualanOffline: 2,
    pembatalan: 1,
    nominalPembatalan: 150_000,
    refundSelesai: 1,
    nominalRefundSelesai: 150_000,
    refundMenunggu: 2,
    nominalRefundMenunggu: 90_000,
  },
  laba: {
    historisOnline: 100_000,
    historisOffline: 50_000,
    historisTotal: 150_000,
    hitungUlangTotal: 170_000,
    selisih: 20_000,
  },
  riwayat: [
    {
      jenis: 'PEMBAYARAN_TERVERIFIKASI',
      referensi: 'INV-001',
      waktu: '2026-11-30T02:00:00.000Z',
      nominal: 500_000,
      keterangan: 'Pembayaran diterima',
    },
    {
      jenis: 'PENJUALAN_OFFLINE',
      referensi: 'offline-01',
      waktu: '2026-11-30T03:00:00.000Z',
      nominal: 350_000,
      keterangan: 'Penjualan booth',
    },
    {
      jenis: 'REFUND_SELESAI',
      referensi: 'INV-099',
      waktu: '2026-11-30T04:00:00.000Z',
      nominal: 150_000,
      keterangan: 'Dana dikembalikan',
    },
  ],
}

describe('Penyaringan tampilan Laporan Keuangan', () => {
  it('menampilkan hanya label ringkasan yang diminta', () => {
    expect(LABEL_RINGKASAN_TAMPILAN).toEqual([
      'Total Pemasukan',
      'Penjualan Online',
      'Penjualan Offline',
      'Total Buku Terjual',
      'Jumlah Transaksi Online',
      'Jumlah Transaksi Offline',
      'Pesanan Dibatalkan',
      'Nominal Pembatalan',
    ])
  })

  it('membuang laba, modal, dan rincian refund dari payload halaman', () => {
    const hasil = saringLaporanUntukTampilan(laporanMentah)
    const payload = JSON.stringify(hasil)

    expect(payload).not.toContain('laba')
    expect(payload).not.toContain('Laba')
    expect(payload).not.toContain('modal')
    expect(payload).not.toContain('costPrice')
    expect(payload).not.toContain('refund')
    expect(payload).not.toContain('Refund')

    expect(hasil.ringkasan.pembayaranTerverifikasi).toBe(1_250_000)
    expect(hasil.ringkasan.penjualanOnline).toBe(700_000)
    expect(hasil.ringkasan.penjualanOffline).toBe(350_000)
    expect(hasil.ringkasan.totalUnit).toBe(9)
    expect(hasil.ringkasan.pembatalan).toBe(1)
    expect(hasil.ringkasan.nominalPembatalan).toBe(150_000)
  })

  it('menyaring entri refund dari riwayat transaksi', () => {
    const hasil = saringRiwayatTampilan(laporanMentah.riwayat)
    expect(hasil).toHaveLength(2)
    expect(hasil.map((entri) => entri.jenis)).toEqual([
      'PEMBAYARAN_TERVERIFIKASI',
      'PENJUALAN_OFFLINE',
    ])
  })

  it('menentukan kanal Online/Offline pada riwayat', () => {
    expect(infoKanalRiwayat('PEMBAYARAN_TERVERIFIKASI')).toEqual({
      label: 'Pembayaran Diterima',
      kanal: 'Online',
    })
    expect(infoKanalRiwayat('PENJUALAN_ONLINE')).toEqual({
      label: 'Penjualan Selesai',
      kanal: 'Online',
    })
    expect(infoKanalRiwayat('PENJUALAN_OFFLINE')).toEqual({
      label: 'Penjualan Langsung',
      kanal: 'Offline',
    })
    expect(infoKanalRiwayat('PEMBATALAN')).toEqual({
      label: 'Pesanan Dibatalkan',
      kanal: 'Online',
    })
  })

  it('aman untuk payload kosong', () => {
    const hasil = saringLaporanUntukTampilan(null)
    expect(hasil.periode.zonaWaktu).toBe('Asia/Jakarta')
    expect(hasil.ringkasan.totalUnit).toBe(0)
    expect(hasil.riwayat).toEqual([])
  })
})
