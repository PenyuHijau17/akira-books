import { describe, it, expect } from 'vitest'
import {
  BATAS_PESANAN_LAIN,
  BATAS_PESANAN_PER_BUKTI,
  batasiPesananLainGabungan,
  labelPesananDilebur,
  rencanaPenggabungan,
  urutkanPesananTerbaru,
} from '../penggabunganPesanan'
import { validasiAlokasiMultiOrder } from '../pembayaran'

const pesanan = (
  id: string,
  createdAt: string,
  tambahan: Partial<{
    orderStatus: string
    totalAmount: number
    customerId: string
    mergedIntoOrderId: string | null
    orderNumber: string
  }> = {}
) => ({
  id,
  orderNumber: tambahan.orderNumber ?? `AKR-${id}`,
  createdAt,
  orderStatus: tambahan.orderStatus ?? 'MENUNGGU_PEMBAYARAN',
  totalAmount: tambahan.totalAmount ?? 50000,
  customerId: tambahan.customerId ?? 'cust-1',
  mergedIntoOrderId: tambahan.mergedIntoOrderId ?? null,
})

describe('Tahap 14 — Batas 3 pesanan per bukti QRIS', () => {
  it('membatasi pesanan lain menjadi maksimal 2 (total 3 termasuk pesanan utama)', () => {
    const daftar = [
      pesanan('utama', '2026-12-01T00:00:00Z'),
      pesanan('a', '2026-12-02T00:00:00Z'),
      pesanan('b', '2026-12-03T00:00:00Z'),
      pesanan('c', '2026-12-04T00:00:00Z'),
      pesanan('d', '2026-12-05T00:00:00Z'),
    ]
    const terbatas = batasiPesananLainGabungan({ utamaId: 'utama', daftar })
    expect(terbatas).toHaveLength(BATAS_PESANAN_LAIN)
    expect(BATAS_PESANAN_LAIN).toBe(2)
    // Dua yang paling baru: d lalu c.
    expect(terbatas.map((p) => p.id)).toEqual(['d', 'c'])
    expect(terbatas.some((p) => p.id === 'utama')).toBe(false)
  })

  it('tidak menambah pesanan bila belum ada pesanan lain', () => {
    const terbatas = batasiPesananLainGabungan({
      utamaId: 'utama',
      daftar: [pesanan('utama', '2026-12-01T00:00:00Z')],
    })
    expect(terbatas).toHaveLength(0)
  })

  it('mengurutkan dari yang paling baru dan menahan tanggal tidak valid di akhir', () => {
    const hasil = urutkanPesananTerbaru([
      pesanan('lama', '2026-11-01T00:00:00Z'),
      pesanan('tanpa-tanggal', ''),
      pesanan('baru', '2026-12-01T00:00:00Z'),
    ])
    expect(hasil.map((p) => p.id)).toEqual(['baru', 'lama', 'tanpa-tanggal'])
  })

  it('validasi alokasi menolak lebih dari 3 pesanan dan menerima tepat 3', () => {
    const tiga = [
      { id: 'a', totalAmount: 10000 },
      { id: 'b', totalAmount: 20000 },
      { id: 'c', totalAmount: 30000 },
    ]
    const diterima = validasiAlokasiMultiOrder({ orders: tiga, totalTransfer: 60000 })
    expect(diterima.valid).toBe(true)
    expect(diterima.alokasi).toHaveLength(3)

    const empat = [...tiga, { id: 'd', totalAmount: 40000 }]
    const ditolak = validasiAlokasiMultiOrder({ orders: empat, totalTransfer: 100000 })
    expect(ditolak.valid).toBe(false)
    expect(ditolak.alasan).toContain(String(BATAS_PESANAN_PER_BUKTI))
    expect(ditolak.alokasi).toHaveLength(0)
  })
})

describe('Tahap 14 — Rencana peleburan pesanan', () => {
  const utama = pesanan('utama', '2026-12-01T00:00:00Z', {
    orderStatus: 'SUDAH_DIBAYAR',
    totalAmount: 40000,
  })

  it('melebur pesanan pendukung yang masih menunggu pembayaran', () => {
    const rencana = rencanaPenggabungan({
      utama,
      lain: [
        pesanan('p1', '2026-12-02T00:00:00Z', { totalAmount: 25000 }),
        pesanan('p2', '2026-12-03T00:00:00Z', { totalAmount: 15000 }),
      ],
    })
    expect(rencana.boleh).toBe(true)
    expect(rencana.utamaId).toBe('utama')
    expect(rencana.dilebur.map((p) => p.id)).toEqual(['p2', 'p1'])
  })

  it('menolak pesanan yang sudah dibayar, sudah dilebur, atau milik customer lain', () => {
    const rencana = rencanaPenggabungan({
      utama,
      lain: [
        pesanan('lunas', '2026-12-02T00:00:00Z', { orderStatus: 'SUDAH_DIBAYAR' }),
        pesanan('sudah-lebur', '2026-12-03T00:00:00Z', { mergedIntoOrderId: 'lain' }),
        pesanan('milik-lain', '2026-12-04T00:00:00Z', { customerId: 'cust-2' }),
        pesanan('nol', '2026-12-05T00:00:00Z', { totalAmount: 0 }),
        pesanan('sah', '2026-12-06T00:00:00Z', { totalAmount: 12000 }),
      ],
    })
    expect(rencana.dilebur.map((p) => p.id)).toEqual(['sah'])
  })

  it('membatasi jumlah yang dilebur maksimal 2 dan memberi alasan saat kosong', () => {
    const rencana = rencanaPenggabungan({
      utama,
      lain: [
        pesanan('a', '2026-12-02T00:00:00Z'),
        pesanan('b', '2026-12-03T00:00:00Z'),
        pesanan('c', '2026-12-04T00:00:00Z'),
      ],
    })
    expect(rencana.dilebur).toHaveLength(2)

    const kosong = rencanaPenggabungan({ utama, lain: [] })
    expect(kosong.boleh).toBe(false)
    expect(kosong.alasan).toBeTruthy()
  })

  it('tidak menghitung pesanan utama dua kali', () => {
    const rencana = rencanaPenggabungan({
      utama,
      lain: [utama, pesanan('a', '2026-12-02T00:00:00Z')],
    })
    expect(rencana.dilebur.map((p) => p.id)).toEqual(['a'])
  })

  it('menyusun label notifikasi peleburan', () => {
    expect(
      labelPesananDilebur({ orderNumber: 'AKR-1' }, [
        { orderNumber: 'AKR-2' },
        { orderNumber: 'AKR-3' },
      ])
    ).toContain('AKR-2, AKR-3')
    expect(labelPesananDilebur({ orderNumber: 'AKR-1' }, [])).toContain('pesanan utama')
  })
})
