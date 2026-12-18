import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ModalDetailBuku, type BukuDetailModal } from '@/components/ModalDetailBuku'

function render(props: Parameters<typeof ModalDetailBuku>[0]) {
  const konsolError = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    return renderToStaticMarkup(<ModalDetailBuku {...props} />)
  } finally {
    konsolError.mockRestore()
  }
}

const bukuUji: BukuDetailModal = {
  id: 'buku-1',
  code: 'AKB-001',
  title: 'Janji di Ujung Senja',
  author: 'Siti Rahma',
  publisher: 'Penerbit Nusantara',
  publishYear: 2025,
  description: 'Novel tentang perjalanan pulang.',
  sellingPrice: 90000,
  stockTotal: 4,
  status: 'TERSEDIA',
  kategori: 'Fiksi',
}

describe('ModalDetailBuku — pop-up detail buku dari Beranda/Katalog', () => {
  it('tidak merender apa pun saat tertutup', () => {
    expect(render({ buku: bukuUji, terbuka: false, onTutup: () => {} })).toBe('')
  })

  it('menampilkan informasi inti buku, harga, dan stok tanpa tautan Buka halaman detail', () => {
    const html = render({ buku: bukuUji, terbuka: true, onTutup: () => {} })

    expect(html).toContain('role="dialog"')
    expect(html).toContain('Janji di Ujung Senja')
    expect(html).toContain('Siti Rahma')
    expect(html).toContain('Penerbit Nusantara')
    expect(html).toContain('2025')
    expect(html).toContain('Fiksi')
    expect(html).toContain('Kondisi: Original')
    expect(html).toContain('Novel tentang perjalanan pulang.')
    expect(html).toMatch(/Rp[\s\u00a0]90\.000/)
    expect(html).toContain('4 eksemplar')
    // Tautan fallback ke halaman detail dihapus dari modal; route tetap ada.
    expect(html).not.toContain('Buka halaman detail')
    // Tanpa nomor WhatsApp toko, tombol WA disembunyikan.
    expect(html).not.toContain('Tanya / Pesan via WhatsApp')
  })

  it('menampilkan tombol Tanya / Pesan via WhatsApp untuk pengunjung bila nomor toko diatur', () => {
    const html = render({
      buku: bukuUji,
      terbuka: true,
      onTutup: () => {},
      nomorWhatsapp: '0812-3456-7890',
    })

    expect(html).toContain('Tanya / Pesan via WhatsApp')
    expect(html).toContain('https://wa.me/6281234567890?text=')
    expect(html).toContain('Janji%20di%20Ujung%20Senja')
  })

  it('menyertakan email akun login pada tautan WhatsApp modal detail', () => {
    const html = render({
      buku: bukuUji,
      terbuka: true,
      onTutup: () => {},
      nomorWhatsapp: '6281234567890',
      emailPengguna: 'budi@example.com',
    })

    expect(html).toContain('https://wa.me/6281234567890?text=')
    expect(html).toContain('budi%40example.com')
    expect(decodeURIComponent(html)).toContain('Mas, saya (budi@example.com) lihat')
  })

  it('untuk Admin menyembunyikan tombol WhatsApp dan menampilkan Kelola di Katalog', () => {
    const html = render({
      buku: bukuUji,
      terbuka: true,
      onTutup: () => {},
      admin: true,
      nomorWhatsapp: '6281234567890',
      onKelola: () => {},
    })

    expect(html).not.toContain('Tanya / Pesan via WhatsApp')
    expect(html).not.toContain('wa.me/')
    expect(html).toContain('Kelola di Katalog')
  })
})
