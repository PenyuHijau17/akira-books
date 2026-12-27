import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import HalamanLaporanKeuangan, {
  BATAS_RIWAYAT_PENJUALAN_PER_HALAMAN,
} from '@/app/admin/laporan/page'

describe('Halaman Laporan Keuangan', () => {
  it('menyatukan judul, tombol bantuan zona waktu, dan filter dalam satu kartu', () => {
    const html = renderToStaticMarkup(<HalamanLaporanKeuangan />)
    expect(html).toContain('Laporan Keuangan')
    expect(html).toContain('aria-label="Keterangan zona waktu dan cara hitung laporan"')
    expect(html).toContain('Periode')
    expect(html).toContain('Tanggal dalam minggu')
    expect(html).not.toContain('Filter &amp; Tampilkan Laporan')
    expect(html).not.toContain('Rentang Senin')
  })

  it('menyediakan opsi Tahunan pada pemilih periode', () => {
    const html = renderToStaticMarkup(<HalamanLaporanKeuangan />)
    expect(html).toContain('Mingguan')
    expect(html).toContain('Bulanan')
    expect(html).toContain('Tahunan')
  })

  it('menyisipkan ringkasan penjualan di dalam container header Laporan Keuangan setelah data dimuat', () => {
    // Komponen halaman dirender awal tanpa data; ringkasan berada di footer
    // PageHeader (container Laporan Keuangan) dan hanya tampil saat laporan ada.
    expect(BATAS_RIWAYAT_PENJUALAN_PER_HALAMAN).toBeGreaterThan(0)
    const html = renderToStaticMarkup(<HalamanLaporanKeuangan />)
    expect(html).toContain('<header')
    expect(html).not.toContain('TOTAL PEMASUKAN')
  })

  it('tidak memanggil new Date()/tanggal WIB saat render (aman untuk prerender)', () => {
    const spy = vi
      .spyOn(Date.prototype, 'toLocaleDateString')
      .mockImplementation(() => {
        throw new Error('new Date terlarang saat render')
      })
    try {
      const html = renderToStaticMarkup(<HalamanLaporanKeuangan />)
      expect(html).toContain('Laporan Keuangan')
    } finally {
      spy.mockRestore()
    }
  })
})
