import { describe, expect, it } from 'vitest'
import {
  LABEL_RINGKASAN_TAMPILAN,
  infoKanalRiwayat,
  saringLaporanUntukTampilan,
  saringRiwayatTampilan,
} from '../laporanTampilan'

const laporanMentah = {
  periode: {
    jenis: 'mingguan',
    label: '23 Nov – 29 Nov 2026',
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
      'Total Buku Terjual',
      'Penjualan Online',
      'Penjualan Offline',
      'Jumlah Transaksi Online',
      'Jumlah Transaksi Offline',
    ])
    expect(LABEL_RINGKASAN_TAMPILAN).not.toContain('Pesanan Dibatalkan')
    expect(LABEL_RINGKASAN_TAMPILAN).not.toContain('Nominal Pembatalan')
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
    expect('pembatalan' in hasil.ringkasan).toBe(false)
    expect('nominalPembatalan' in hasil.ringkasan).toBe(false)
    expect(payload).not.toContain('pembatalan')
    expect(payload).not.toContain('Pembatalan')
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
    expect(hasil.statistik.titik).toEqual([])
    expect(hasil.statistik.topBuku).toEqual([])
    expect(hasil.statistik.topPembeli).toEqual({
      berdasarkanJumlah: [],
      berdasarkanNominal: [],
    })
    expect(hasil.riwayatHalaman).toEqual({
      halaman: 1,
      perHalaman: 20,
      total: 0,
      totalHalaman: 1,
    })
  })

  it('menyertakan titik grafik, Top 5, dan info paginasi riwayat', () => {
    const hasil = saringLaporanUntukTampilan({
      ...laporanMentah,
      statistik: {
        saluran: { online: 700_000, offline: 350_000 },
        titik: [
          { label: '08.00', online: 200_000, offline: 0 },
          { label: '09.00', online: 500_000, offline: 350_000 },
        ],
        topBuku: [
          { judul: 'Buku A', kode: 'A-1', unit: 4 },
          { judul: 'Buku B', kode: 'B-1', unit: 3 },
          { judul: 'Buku C', kode: 'C-1', unit: 2 },
          { judul: 'Buku D', kode: 'D-1', unit: 2 },
          { judul: 'Buku E', kode: 'E-1', unit: 1 },
          { judul: 'Buku F', kode: 'F-1', unit: 1 },
        ],
      },
      riwayatHalaman: { halaman: 2, perHalaman: 20, total: 41, totalHalaman: 3 },
    })

    expect(hasil.statistik.saluran).toEqual({ online: 700_000, offline: 350_000 })
    expect(hasil.statistik.titik).toHaveLength(2)
    expect(hasil.statistik.titik[1]).toEqual({ label: '09.00', online: 500_000, offline: 350_000 })
    expect(hasil.statistik.topBuku).toHaveLength(5)
    expect(hasil.statistik.topBuku[0].judul).toBe('Buku A')
    expect(hasil.statistik.topBuku[0]).toMatchObject({
      id: 'manual:Buku A',
      slug: '',
      kategoriList: [],
      sellingPrice: 0,
      status: 'TERSEDIA',
    })
    expect(hasil.riwayatHalaman).toEqual({
      halaman: 2,
      perHalaman: 20,
      total: 41,
      totalHalaman: 3,
    })
  })

  it('menyertakan data kartu aman pada Top 5 Buku tanpa modal/laba', () => {
    const hasil = saringLaporanUntukTampilan({
      ...laporanMentah,
      statistik: {
        topBuku: [
          {
            id: 'b-1',
            judul: 'Buku A',
            kode: 'A-1',
            unit: 4,
            slug: 'buku-a-a-1',
            author: 'Penulis A',
            publisher: 'Penerbit A',
            publishYear: 2024,
            kategori: 'Fiksi',
            kategoriList: ['Fiksi', 'Novel'],
            imageUrl: 'https://contoh.test/a.jpg',
            sellingPrice: 95_000,
            stockTotal: 7,
            status: 'TERSEDIA',
            discountType: 'PERSEN',
            discountValue: 10,
            discountStartAt: '2026-11-01T00:00:00.000Z',
            discountEndAt: '2026-12-31T23:59:59.000Z',
            costPrice: 60_000,
            labaHistoris: 150_000,
          },
        ],
      },
    })

    expect(hasil.statistik.topBuku[0]).toEqual({
      id: 'b-1',
      judul: 'Buku A',
      kode: 'A-1',
      unit: 4,
      slug: 'buku-a-a-1',
      author: 'Penulis A',
      publisher: 'Penerbit A',
      publishYear: 2024,
      kategori: 'Fiksi',
      kategoriList: ['Fiksi', 'Novel'],
      imageUrl: 'https://contoh.test/a.jpg',
      sellingPrice: 95_000,
      stockTotal: 7,
      status: 'TERSEDIA',
      discountType: 'PERSEN',
      discountValue: 10,
      discountStartAt: '2026-11-01T00:00:00.000Z',
      discountEndAt: '2026-12-31T23:59:59.000Z',
    })
    const payload = JSON.stringify(hasil.statistik.topBuku)
    expect(payload).not.toContain('costPrice')
    expect(payload).not.toContain('laba')
  })

  it('menyaring Top Pembeli: field sensitif dibuang dan pembeli umum diabaikan', () => {
    const hasil = saringLaporanUntukTampilan({
      ...laporanMentah,
      statistik: {
        topPembeli: {
          berdasarkanJumlah: [
            {
              pembeliId: 'u-1',
              nama: 'Ani',
              email: 'ani@example.com',
              jumlahTransaksi: 3,
              totalUnit: 4,
              totalNominal: 150_000,
              costPrice: 40_000,
              labaHistoris: 90_000,
            },
            { pembeliId: '', nama: 'Pembeli Umum', jumlahTransaksi: 9, totalNominal: 900_000 },
          ],
          berdasarkanNominal: [
            {
              pembeliId: 'u-2',
              nama: 'Budi',
              email: 'budi@example.com',
              jumlahTransaksi: 2,
              totalUnit: 2,
              totalNominal: 500_000,
            },
          ],
        },
      },
    })

    expect(hasil.statistik.topPembeli.berdasarkanJumlah).toEqual([
      {
        pembeliId: 'u-1',
        nama: 'Ani',
        email: 'ani@example.com',
        jumlahTransaksi: 3,
        totalUnit: 4,
        totalNominal: 150_000,
      },
    ])
    expect(hasil.statistik.topPembeli.berdasarkanNominal).toEqual([
      {
        pembeliId: 'u-2',
        nama: 'Budi',
        email: 'budi@example.com',
        jumlahTransaksi: 2,
        totalUnit: 2,
        totalNominal: 500_000,
      },
    ])
    const payload = JSON.stringify(hasil.statistik.topPembeli)
    expect(payload).not.toContain('costPrice')
    expect(payload).not.toContain('laba')
    expect(payload).not.toContain('Pembeli Umum')
  })
})
