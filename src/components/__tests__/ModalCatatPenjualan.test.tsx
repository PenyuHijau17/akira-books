import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ModalCatatPenjualan } from '@/components/admin/ModalCatatPenjualan'

function render(props: Parameters<typeof ModalCatatPenjualan>[0]) {
  const konsolError = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    return renderToStaticMarkup(<ModalCatatPenjualan {...props} />)
  } finally {
    konsolError.mockRestore()
  }
}

describe('ModalCatatPenjualan — modal form Catat Penjualan tanpa riwayat', () => {
  it('tidak merender apa pun saat tertutup', () => {
    expect(render({ terbuka: false, onTutup: () => {} })).toBe('')
  })

  it('menampilkan form saluran, buku, kuantitas, harga terkunci, diskon, dan tanggal pembelian', () => {
    const html = render({ terbuka: true, onTutup: () => {} })

    expect(html).toContain('role="dialog"')
    expect(html).toContain('Catat Penjualan')
    expect(html).toContain('Saluran')
    expect(html).toContain('Offline (Booth CFD Klaten)')
    expect(html).toContain('Online')
    expect(html).toContain('Buku Katalog')
    expect(html).toContain('Judul Manual (non-katalog)')
    expect(html).toContain('Kuantitas')
    expect(html).toContain('Harga jual aktual per unit')
    expect(html).toContain('Terisi otomatis dari harga katalog; tidak dapat diubah.')
    expect(html).toContain('readOnly=""')
    expect(html).not.toContain('boleh diubah')
    expect(html).toContain('Berikan diskon transaksi')
    expect(html).not.toContain('Nilai Diskon (Rp)')
    expect(html).not.toContain('Persen (%)')
    expect(html).toContain('Pembeli (opsional)')
    expect(html).toContain('Tanggal Pembelian')
    expect(html).toContain('type="date"')
    expect(html).not.toContain('Catatan (opsional)')
    expect(html).toContain('Simpan Penjualan')
  })

  it('tidak memuat tabel Riwayat Penjualan (riwayat ada di Laporan Keuangan)', () => {
    const html = render({ terbuka: true, onTutup: () => {} })

    expect(html).not.toContain('Riwayat Penjualan')
  })

  it('menampilkan ringkasan Subtotal & Total dibayar di footer sticky bersama tombol', () => {
    const html = render({ terbuka: true, onTutup: () => {} })

    expect(html).toContain('Subtotal')
    expect(html).toContain('Total dibayar')
    expect(html).toContain('Tutup')
    expect(html).toContain('Simpan Penjualan')
    // Ringkasan ada di footer (di luar area isi yang dapat digulir).
    const posisiSubtotal = html.indexOf('Subtotal')
    const posisiTutup = html.indexOf('Tutup')
    expect(posisiSubtotal).toBeGreaterThan(-1)
    expect(posisiTutup).toBeGreaterThan(-1)
    expect(html).toContain('sticky bottom-0')
  })

  it('mendukung multi-item: baris Item #1 dan tombol + Tambah Buku', () => {
    const html = render({ terbuka: true, onTutup: () => {} })

    expect(html).toContain('Item #1')
    expect(html).toContain('+ Tambah Buku')
    expect(html).toContain('max-w-3xl')
  })
})
