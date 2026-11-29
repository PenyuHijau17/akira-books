import { describe, expect, it } from 'vitest'
import {
  TAB_PROSES_PESANAN,
  gabungkanDaftarPesanan,
  labelAksiNotifikasi,
  labelTab,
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
      'Pembatalan & Refund',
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
    expect(labelAksiNotifikasi('pembatalan-refund', 'REFUND_KEPUTUSAN')).toBe('Proses Refund')
  })

  it('menggabungkan empat antrean menjadi satu pesanan tanpa duplikat', () => {
    const dasar = {
      id: 'order-1',
      orderNumber: 'AKB-20261129-000001',
      orderStatus: 'MENUNGGU_DIAMBIL',
      paymentProofStatus: 'TERVERIFIKASI',
      paymentReviewStatus: 'DISETUJUI',
      totalAmount: 150000,
      pickupStatus: 'DISETUJUI',
      pickupSundayDate: '2026-12-06',
      refundStatus: null,
      cancelReason: null,
    }
    const hasil = gabungkanDaftarPesanan({
      pembayaran: [{ ...dasar, paymentProofStatus: 'MENUNGGU_VERIFIKASI' }],
      jadwal: [dasar],
      pembatalan: [dasar],
      refund: [{ ...dasar, refundStatus: 'PERLU_DIPROSES' }],
    })

    expect(hasil).toHaveLength(1)
    expect(hasil[0]).toMatchObject({
      id: 'order-1',
      perluBayar: true,
      perluJadwal: true,
      perluPembatalanRefund: true,
      siapAtauSelesai: true,
      refundStatus: 'PERLU_DIPROSES',
    })
    expect(saringDaftarPesanan(hasil, 'siap-diambil-selesai')).toHaveLength(1)
    expect(saringDaftarPesanan(gabungkanDaftarPesanan({ jadwal: [dasar] }), 'verifikasi-bayar')).toHaveLength(0)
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
