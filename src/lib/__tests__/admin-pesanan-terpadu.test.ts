import { describe, expect, it } from 'vitest'
import {
  TAB_PROSES_PESANAN,
  pembatalanMenungguKeputusan,
  gabungkanDaftarPesanan,
  hitungJumlahTab,
  jadwalMenungguKonfirmasi,
  labelAksiKartu,
  labelAksiNotifikasi,
  labelTab,
  bolehSerahTerimaPesanan,
  pembayaranMenungguVerifikasi,
  penandaStatusPesanan,
  ringkasRiwayatStatus,
  saringDaftarPesanan,
  tabDariJenisNotifikasi,
  tabDariQuery,
  tautanProsesPesanan,
} from '@/lib/adminPesananTerpadu'
import { kunciPesananNotifikasi } from '@/lib/notifikasiKunci'

describe('Halaman Proses Pesanan terpadu', () => {
  it('menyediakan tiga tab alur kerja dan menerima query yang sah', () => {
    expect(TAB_PROSES_PESANAN.map((t) => t.label)).toEqual([
      'Perlu Tindakan',
      'Siap Diambil',
      'Riwayat / Selesai',
    ])
    for (const tab of TAB_PROSES_PESANAN) {
      expect(tabDariQuery(tab.value)).toBe(tab.value)
      expect(labelTab(tab.value)).toBe(tab.label)
    }
    expect(tabDariQuery(null)).toBe('perlu-tindakan')
    expect(tabDariQuery('tidak-ada')).toBe('perlu-tindakan')
    // Tautan lama tetap diarahkan ke tab padanan agar tidak rusak.
    expect(tabDariQuery('semua')).toBe('perlu-tindakan')
    expect(tabDariQuery('verifikasi-bayar')).toBe('perlu-tindakan')
    expect(tabDariQuery('konfirmasi-jadwal')).toBe('perlu-tindakan')
    expect(tabDariQuery('pembatalan-refund')).toBe('perlu-tindakan')
    expect(tabDariQuery('siap-diambil-selesai')).toBe('siap-diambil')
  })

  it('membuat tautan dengan ?order= agar pesanan langsung disorot', () => {
    expect(tautanProsesPesanan('perlu-tindakan', 'order-1')).toBe(
      '/admin/pesanan?tab=perlu-tindakan&order=order-1'
    )
    expect(tautanProsesPesanan('siap-diambil')).toBe('/admin/pesanan?tab=siap-diambil')
  })

  it('memetakan jenis notifikasi lama ke antrean Perlu Tindakan', () => {
    expect(tabDariJenisNotifikasi('BUKTI_DIUNGGAH')).toBe('perlu-tindakan')
    expect(tabDariJenisNotifikasi('PENGINGAT_JADWAL')).toBe('perlu-tindakan')
    expect(tabDariJenisNotifikasi('PEMBATALAN')).toBe('perlu-tindakan')
    expect(tabDariJenisNotifikasi('REFUND_KEPUTUSAN')).toBe('perlu-tindakan')
    expect(tabDariJenisNotifikasi('PESANAN_DIBUAT')).toBe('perlu-tindakan')
    expect(labelAksiNotifikasi('perlu-tindakan', 'PEMBATALAN')).toBe('Tinjau Pembatalan')
    expect(labelAksiNotifikasi('perlu-tindakan', 'REFUND_KEPUTUSAN')).toBe('Tinjau Pembatalan')
  })

  it('menggabungkan antrean menjadi satu pesanan tanpa duplikat', () => {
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
      siapDiambil: true,
      refundStatus: 'PERLU_DIPROSES',
    })
    // Status final dari sumber mana pun mengalahkan antrean pembayaran basi,
    // dan refund tidak lagi menambah penanda pembatalan.
    expect(penandaStatusPesanan(hasil[0])).toEqual([
      { label: 'Siap Diambil', variant: 'success' },
    ])
    expect(saringDaftarPesanan(hasil, 'siap-diambil')).toHaveLength(1)
    expect(
      saringDaftarPesanan(gabungkanDaftarPesanan({ jadwal: [dasar] }), 'perlu-tindakan')
    ).toHaveLength(0)
  })

  it('menempatkan setiap pesanan tepat di satu tab dan menghitung badge', () => {
    const dasar = {
      id: 'order-3',
      orderNumber: 'AKB-20261129-000003',
      orderStatus: 'MENUNGGU_DIAMBIL',
      paymentProofStatus: 'TERVERIFIKASI',
      paymentReviewStatus: 'DISETUJUI',
      paidAt: '2026-11-29T02:00:00.000Z',
      totalAmount: 100000,
      pickupStatus: 'DISETUJUI',
      pickupSundayDate: '2026-12-06',
      cancelReason: null,
      cancelledAt: null,
    }
    const daftar = gabungkanDaftarPesanan({
      semua: [
        { ...dasar, id: 'order-1', paymentProofStatus: 'MENUNGGU_VERIFIKASI', paymentReviewStatus: 'BELUM_DIPERIKSA', paidAt: null },
        dasar,
        { ...dasar, id: 'order-4', orderStatus: 'SELESAI' },
        { ...dasar, id: 'order-5', orderStatus: 'DIBATALKAN', cancelledAt: '2026-11-29T03:00:00.000Z' },
      ],
    })

    const jumlah = hitungJumlahTab(daftar)
    expect(jumlah).toEqual({ 'perlu-tindakan': 1, 'siap-diambil': 1, 'riwayat-selesai': 2 })
    expect(saringDaftarPesanan(daftar, 'perlu-tindakan')).toHaveLength(1)
    expect(saringDaftarPesanan(daftar, 'siap-diambil')).toHaveLength(1)
    expect(saringDaftarPesanan(daftar, 'riwayat-selesai')).toHaveLength(2)
    // Label aksi kartu mengikuti kebutuhan tindakan sebenarnya.
    expect(labelAksiKartu(daftar.find((o) => o.id === 'order-1')!)).toBe('Verifikasi Bayar')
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

describe('Tombol serah terima (selaras validasi server)', () => {
  it('hanya terbuka untuk pesanan terverifikasi yang berstatus siap diserahkan', () => {
    expect(
      bolehSerahTerimaPesanan({ orderStatus: 'MENUNGGU_DIAMBIL', paymentProofStatus: 'TERVERIFIKASI' })
    ).toBe(true)
    expect(
      bolehSerahTerimaPesanan({ orderStatus: 'SUDAH_DIBAYAR', paymentProofStatus: 'TERVERIFIKASI' })
    ).toBe(true)
    expect(
      bolehSerahTerimaPesanan({ orderStatus: 'MENUNGGU_DIAMBIL', paymentProofStatus: 'MENUNGGU_VERIFIKASI' })
    ).toBe(false)
    expect(
      bolehSerahTerimaPesanan({ orderStatus: 'MENUNGGU_PEMBAYARAN', paymentProofStatus: 'TERVERIFIKASI' })
    ).toBe(false)
    expect(
      bolehSerahTerimaPesanan({ orderStatus: 'SELESAI', paymentProofStatus: 'TERVERIFIKASI' })
    ).toBe(false)
    expect(bolehSerahTerimaPesanan({})).toBe(false)
  })
})

describe('Catatan perjalanan pesanan (bahasa alami)', () => {
  it('mengubah domain & status teknis menjadi kalimat Indonesia', () => {
    const hasil = ringkasRiwayatStatus([
      {
        id: 'r1',
        domain: 'PAYMENT',
        oldStatus: 'MENUNGGU_VERIFIKASI',
        newStatus: 'TERVERIFIKASI',
        reason: null,
        actorRole: 'ADMIN_UTAMA',
        createdAt: '2026-12-01T03:00:00.000Z',
      },
      {
        id: 'r2',
        domain: 'PICKUP',
        oldStatus: 'MENUNGGU_KONFIRMASI',
        newStatus: 'DISETUJUI',
        reason: null,
        actorRole: null,
        createdAt: '2026-12-01T02:00:00.000Z',
      },
    ])
    expect(hasil).toHaveLength(2)
    expect(hasil[0]).toContain('Pembayaran: Menunggu Verifikasi → Terverifikasi.')
    expect(hasil[0]).toContain('oleh Admin Utama')
    expect(hasil[1]).toContain('Jadwal pengambilan: Menunggu Konfirmasi → Disetujui.')
    // Tidak ada kode status mentah maupun timestamp ISO di tampilan.
    expect(JSON.stringify(hasil)).not.toContain('MENUNGGU_VERIFIKASI')
    expect(JSON.stringify(hasil)).not.toContain('T03:00:00')
  })

  it('membatasi maksimal tiga kejadian terakhir dan membuang duplikat', () => {
    const riwayat = Array.from({ length: 6 }, (_, i) => ({
      id: `r${i}`,
      domain: 'ORDER',
      oldStatus: 'MENUNGGU_PEMBAYARAN',
      newStatus: 'SUDAH_DIBAYAR',
      reason: null,
      actorRole: null,
      createdAt: null,
    }))
    const hasil = ringkasRiwayatStatus(riwayat)
    expect(hasil).toEqual(['Status pesanan: Menunggu Pembayaran → Sudah Dibayar.'])
    expect(
      ringkasRiwayatStatus(
        [
          { domain: 'ORDER', oldStatus: 'A', newStatus: 'B' },
          { domain: 'ORDER', oldStatus: 'B', newStatus: 'C' },
          { domain: 'ORDER', oldStatus: 'C', newStatus: 'D' },
          { domain: 'ORDER', oldStatus: 'D', newStatus: 'E' },
        ],
        3
      )
    ).toHaveLength(3)
  })

  it('menyertakan alasan dan tetap ramah untuk status yang belum dikenal', () => {
    const hasil = ringkasRiwayatStatus([
      {
        domain: 'PEMBATALAN',
        oldStatus: 'DIAJUKAN',
        newStatus: 'DISETUJUI',
        reason: 'Pembeli pindah kota',
        actorRole: 'CUSTOMER',
        createdAt: null,
      },
    ])
    expect(hasil[0]).toContain('Pembatalan: Diajukan → Disetujui.')
    expect(hasil[0]).toContain('oleh Pembeli')
    expect(hasil[0]).toContain('Alasan: Pembeli pindah kota.')
  })
})
