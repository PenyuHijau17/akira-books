import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  KartuTransaksiPenjualan,
  susunTabelTransaksiPenjualan,
  type TransaksiPenjualanRingkas,
} from '@/components/admin/KartuTransaksiPenjualan'

const transaksiContoh: TransaksiPenjualanRingkas = {
  id: 'sale-1',
  soldAt: '2026-12-20T02:30:00.000Z',
  status: 'SELESAI',
  saluran: 'OFFLINE',
  pembeli: { id: 'u-1', name: 'Ani', email: 'ani@example.com' },
  pendapatan: 120_000,
  unit: 3,
  labaHistoris: 45_000,
  diskonTipe: 'NOMINAL',
  diskonNilai: 10_000,
  totalSebelumDiskon: 130_000,
  nominalDiskonTransaksi: 10_000,
  totalAkhir: 120_000,
  items: [
    {
      id: 'item-1',
      bookId: 'b-1',
      quantity: 2,
      actualSellingPrice: 50_000,
      snapshotTitle: 'Buku Pertama',
      subtotal: 100_000,
    },
    {
      id: 'item-2',
      bookId: '',
      quantity: 1,
      actualSellingPrice: 30_000,
      snapshotTitle: 'Buku Manual',
      subtotal: 30_000,
    },
  ],
}

describe('susunTabelTransaksiPenjualan', () => {
  it('menyusun baris item, total unit, diskon, dan total akhir', () => {
    const tabel = susunTabelTransaksiPenjualan(transaksiContoh)

    expect(tabel.baris).toHaveLength(2)
    expect(tabel.baris[0]).toMatchObject({
      judul: 'Buku Pertama',
      kuantitas: 2,
      hargaSatuan: 50_000,
      subtotal: 100_000,
      dihapus: false,
      manual: false,
    })
    expect(tabel.baris[1]).toMatchObject({
      judul: 'Buku Manual',
      manual: true,
      dihapus: false,
    })
    expect(tabel.totalUnit).toBe(3)
    expect(tabel.subtotalItem).toBe(130_000)
    expect(tabel.nominalDiskon).toBe(10_000)
    expect(tabel.totalAkhir).toBe(120_000)
  })

  it('memakai fallback subtotal dan menghitung diskon PERSEN historis', () => {
    const tabel = susunTabelTransaksiPenjualan({
      id: 'sale-lama',
      soldAt: '2026-11-01T03:00:00.000Z',
      saluran: 'ONLINE',
      pendapatan: 180_000,
      nominalDiskonTransaksi: 0,
      diskonTipe: 'PERSEN',
      diskonNilai: 10,
      totalSebelumDiskon: 200_000,
      totalAkhir: 180_000,
      items: [
        {
          id: 'i-1',
          bookId: 'b-1',
          quantity: 2,
          actualSellingPrice: 100_000,
          snapshotTitle: 'Buku Lama',
        },
      ],
    })

    expect(tabel.baris[0].subtotal).toBe(200_000)
    expect(tabel.subtotalItem).toBe(200_000)
    expect(tabel.nominalDiskon).toBe(20_000)
    expect(tabel.totalAkhir).toBe(180_000)
  })

  it('jatuh ke subtotal dikurangi diskon bila total tersimpan tidak ada', () => {
    const tabel = susunTabelTransaksiPenjualan({
      id: 'sale-fallback',
      soldAt: '2026-12-20T02:30:00.000Z',
      items: [
        {
          id: 'i-1',
          bookId: null,
          quantity: 1,
          actualSellingPrice: 80_000,
          snapshotTitle: 'Buku Dihapus',
        },
      ],
      nominalDiskonTransaksi: 5_000,
    })

    expect(tabel.baris[0].dihapus).toBe(true)
    expect(tabel.totalAkhir).toBe(75_000)
  })
})

describe('KartuTransaksiPenjualan', () => {
  it('menampilkan header ringkas, tabel item, diskon, dan total akhir', () => {
    const html = renderToStaticMarkup(
      <KartuTransaksiPenjualan
        sale={transaksiContoh}
        bisaLihatKeuangan
        bolehEdit
      />
    )

    expect(html).toContain('Offline')
    expect(html).toContain('Ani (ani@example.com)')
    expect(html).toContain('Laba historis')
    expect(html).toContain('>Edit</span>')
    expect(html).toContain('Buku Pertama')
    expect(html).toContain('Buku Manual')
    expect(html).toContain('Diskon transaksi')
    expect(html).toContain('Total (3 eksemplar)')
    expect(html).toContain('Manual')
  })

  it('menyembunyikan laba historis dan tombol Edit sesuai izin', () => {
    const html = renderToStaticMarkup(
      <KartuTransaksiPenjualan
        sale={{ ...transaksiContoh, saluran: 'ONLINE' }}
        bisaLihatKeuangan={false}
        bolehEdit={false}
      />
    )

    expect(html).toContain('Online')
    expect(html).not.toContain('Laba historis')
    expect(html).not.toContain('>Edit</span>')
  })

  it('tidak menampilkan baris diskon bila transaksi tanpa diskon', () => {
    const html = renderToStaticMarkup(
      <KartuTransaksiPenjualan
        sale={{
          ...transaksiContoh,
          nominalDiskonTransaksi: 0,
          diskonTipe: null,
          diskonNilai: 0,
          totalAkhir: 130_000,
          pendapatan: 130_000,
        }}
      />
    )

    expect(html).not.toContain('Diskon transaksi')
    expect(html).toContain('Total (3 eksemplar)')
  })
})
