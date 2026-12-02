import { describe, expect, it } from 'vitest'
import {
  TAB_PROSES_PESANAN,
  pembatalanMenungguKeputusan,
  gabungkanDaftarPesanan,
  jadwalMenungguKonfirmasi,
  labelAksiNotifikasi,
  labelTab,
  pembayaranMenungguVerifikasi,
  penandaStatusPesanan,
  saringDaftarPesanan,
  tabDariJenisNotifikasi,
  tabDariQuery,
  tautanProsesPesanan,
} from '@/lib/adminPesananTerpadu'
import { kunciPesananNotifikasi } from '@/lib/notifikasiKunci'

describe('Halaman Proses Pesanan terpadu', () => {
  it('menyediakan lima tab yang diminta dan menerima query yang sah', () => {
    expect(TAB_PROSES_PESANAN.map((t) => t.label)).toEqual([
      'Semua',
      'Perlu Verifikasi Bayar',
      'Perlu Konfirmasi Jadwal',
      'Pembatalan',
      'Siap Diambil / Selesai',
    ])
    for (const tab of TAB_PROSES_PESANAN) {
      expect(tabDariQuery(tab.value)).toBe(tab.value)
      expect(labelTab(tab.value)).toBe(tab.label)
    }
    expect(tabDariQuery(null)).toBe('semua')
    expect(tabDariQuery('tidak-ada')).toBe('semua')
  })

  it('membuat tautan dengan ?order= agar pesanan langsung disorot', () => {
    expect(tautanProsesPesanan('verifikasi-bayar', 'order-1')).toBe(
      '/admin/pesanan?tab=verifikasi-bayar&order=order-1'
    )
    expect(tautanProsesPesanan('pembatalan-refund')).toBe(
      '/admin/pesanan?tab=pembatalan-refund'
    )
  })

  it('memetakan jenis notifikasi lama ke tab yang benar', () => {
    expect(tabDariJenisNotifikasi('BUKTI_DIUNGGAH')).toBe('verifikasi-bayar')
    expect(tabDariJenisNotifikasi('PENGINGAT_JADWAL')).toBe('konfirmasi-jadwal')
    expect(tabDariJenisNotifikasi('PEMBATALAN')).toBe('pembatalan-refund')
    expect(tabDariJenisNotifikasi('REFUND_KEPUTUSAN')).toBe('pembatalan-refund')
    expect(tabDariJenisNotifikasi('PESANAN_DIBUAT')).toBe('semua')
    expect(labelAksiNotifikasi('pembatalan-refund', 'PEMBATALAN')).toBe('Tinjau Pembatalan')
    expect(labelAksiNotifikasi('pembatalan-refund', 'REFUND_KEPUTUSAN')).toBe('Tinjau Pembatalan')
  })

  it('menggabungkan tiga antrean menjadi satu pesanan tanpa duplikat', () => {
    const dasar = {
      id: 'order-1',
      orderNumber: 'AKB-20261129-000001',
      orderStatus: 'MENUNGGU_DIAMBIL',
      paymentProofStatus: 'TERVERIFIKASI',
      paymentReviewStatus: 'DISETUJUI',
      paidAt: '2026-11-29T02:00:00.000Z',
      totalAmount: 150000,
      pickupStatus: 'DISETUJUI',
      pickupSundayDate: '2026-12-06',
      refundStatus: 'PERLU_DIPROSES',
      cancelReason: null,
      cancelledAt: null,
    }
    const hasil = gabungkanDaftarPesanan({
      pembayaran: [{ ...dasar, paymentProofStatus: 'MENUNGGU_VERIFIKASI', paidAt: null }],
      jadwal: [dasar],
      pembatalan: [dasar],
    })

    expect(hasil).toHaveLength(1)
    expect(hasil[0]).toMatchObject({
      id: 'order-1',
      perluBayar: false,
      perluJadwal: false,
      perluPembatalan: false,
      siapAtauSelesai: true,
      refundStatus: 'PERLU_DIPROSES',
    })
    // Status final dari sumber mana pun mengalahkan antrean pembayaran basi,
    // dan refund tidak lagi menambah penanda pembatalan.
    expect(penandaStatusPesanan(hasil[0])).toEqual([
      { label: 'Siap Diambil', variant: 'success' },
    ])
    expect(saringDaftarPesanan(hasil, 'siap-diambil-selesai')).toHaveLength(1)
    expect(saringDaftarPesanan(gabungkanDaftarPesanan({ jadwal: [dasar] }), 'verifikasi-bayar')).toHaveLength(0)
  })

  it('menghapus badge Perlu bayar begitu pembayaran lunas', () => {
    const lunas = {
      orderStatus: 'MENUNGGU_DIAMBIL',
      paymentProofStatus: 'TERVERIFIKASI',
      paymentReviewStatus: 'DISETUJUI',
      paidAt: '2026-11-29T02:00:00.000Z',
    }
    expect(pembayaranMenungguVerifikasi({ ...lunas, paymentProofStatus: 'MENUNGGU_VERIFIKASI' })).toBe(false)
    expect(pembayaranMenungguVerifikasi(lunas)).toBe(false)
    expect(
      pembayaranMenungguVerifikasi({
        ...lunas,
        paidAt: null,
        paymentProofStatus: 'MENUNGGU_VERIFIKASI',
        paymentReviewStatus: 'BELUM_DIPERIKSA',
      })
    ).toBe(true)
    expect(
      pembayaranMenungguVerifikasi({ orderStatus: 'MENUNGGU_PEMBAYARAN', paymentProofStatus: 'BELUM_DIUNGGAH' })
    ).toBe(true)
  })

  it('hanya menandai Perlu jadwal saat MENUNGGU_KONFIRMASI', () => {
    expect(jadwalMenungguKonfirmasi({ pickupStatus: 'MENUNGGU_KONFIRMASI' })).toBe(true)
    expect(jadwalMenungguKonfirmasi({ pickupStatus: 'DISETUJUI' })).toBe(false)
    expect(jadwalMenungguKonfirmasi({ pickupStatus: 'PERUBAHAN_MENUNGGU_PERSETUJUAN' })).toBe(false)
    expect(jadwalMenungguKonfirmasi({ pickupStatus: 'PERLU_TANGGAL_BARU' })).toBe(false)
  })

  it('tidak menganggap penolakan final pertama sebagai keputusan pembayaran selesai', () => {
    // BR-014: tolak ke-1 kembali ke pemeriksa awal yang sama.
    expect(
      pembayaranMenungguVerifikasi({
        orderStatus: 'MENUNGGU_PEMBAYARAN',
        paymentProofStatus: 'MENUNGGU_VERIFIKASI',
        paymentReviewStatus: 'DIKEMBALIKAN_KE_PEMERIKSA',
        paidAt: null,
      })
    ).toBe(true)
  })

  it('menandai pembatalan hanya bila pengajuannya belum final', () => {
    expect(pembatalanMenungguKeputusan({ orderStatus: 'MENUNGGU_DIAMBIL', cancelReason: 'Ubah rencana' })).toBe(true)
    expect(
      pembatalanMenungguKeputusan({
        orderStatus: 'DIBATALKAN',
        cancelReason: 'Ubah rencana',
        cancelledAt: '2026-11-29T02:00:00.000Z',
      })
    ).toBe(false)
    expect(pembatalanMenungguKeputusan({ orderStatus: 'MENUNGGU_DIAMBIL', cancelReason: null })).toBe(false)
  })

  it('menampilkan status ringkas bila tidak ada aksi tertunda', () => {
    const dasar = {
      id: 'order-2',
      orderNumber: 'AKB-20261129-000002',
      orderStatus: 'MENUNGGU_DIAMBIL',
      paymentProofStatus: 'TERVERIFIKASI',
      paymentReviewStatus: 'DISETUJUI',
      paidAt: '2026-11-29T02:00:00.000Z',
      totalAmount: 90000,
      pickupStatus: 'DISETUJUI',
      pickupSundayDate: '2026-12-06',
      cancelReason: null,
    }
    const [siap] = gabungkanDaftarPesanan({ jadwal: [dasar] })
    expect(penandaStatusPesanan(siap)).toEqual([{ label: 'Siap Diambil', variant: 'success' }])

    const [selesai] = gabungkanDaftarPesanan({
      pembatalan: [{ ...dasar, orderStatus: 'SELESAI' }],
    })
    expect(penandaStatusPesanan(selesai)).toEqual([{ label: 'Selesai', variant: 'success' }])
    expect(JSON.stringify(penandaStatusPesanan(siap)).toLowerCase()).not.toContain('modal')
    expect(JSON.stringify(penandaStatusPesanan(siap)).toLowerCase()).not.toContain('costprice')
  })
})

describe('Dedup notifikasi per pesanan', () => {
  it('mengenali semua notifikasi domain pesanan dan mengabaikan sistem/koreksi', () => {
    const args = {
      userId: 'penerima-1',
      entitasId: 'f85c0111-5bfc-42ef-b780-d9ada30cc60b',
      kategori: 'JADWAL',
    }
    expect(
      kunciPesananNotifikasi({
        ...args,
        groupKey: `pengingat:PENGINGAT_JADWAL:${args.entitasId}:6:penerima-1`,
        message: 'Jadwal menunggu keputusan.',
      })
    ).toBe(args.entitasId)
    expect(
      kunciPesananNotifikasi({
        ...args,
        groupKey: `bukti:diunggah:${args.entitasId}`,
        message: 'Bukti pesanan AKB-20261128-194725 belum diperiksa.',
      })
    ).toBe('AKB-20261128-194725')
    expect(
      kunciPesananNotifikasi({
        userId: 'penerima-1',
        groupKey: `koreksi-offline:usul:aaaaaaaa-1111-2222-3333-444444444444`,
        kategori: 'PENJUALAN',
      })
    ).toBeNull()
    expect(
      kunciPesananNotifikasi({
        userId: 'penerima-1',
        groupKey: 'outbox:gagal:EMAIL',
        kategori: 'SISTEM',
      })
    ).toBeNull()
  })
})
