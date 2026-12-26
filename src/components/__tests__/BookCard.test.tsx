import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { BookCard, type BukuKartu } from '@/components/BookCard'

const bukuContoh: BukuKartu = {
  id: 'b-1',
  code: 'BK-0001',
  title: 'Janji di Ujung Senja',
  author: 'Nadia Rahma',
  sellingPrice: 89_000,
  stockTotal: 4,
  status: 'TERSEDIA',
  kategoriList: ['Novel'],
}

describe('BookCard', () => {
  it('menampilkan tombol aksi admin secara bawaan', () => {
    const html = renderToStaticMarkup(
      <BookCard buku={bukuContoh} href="/katalog/janji-di-ujung-senja-bk-0001" admin />
    )

    expect(html).toContain('BK-0001')
    expect(html).toContain('>Edit</button>')
    expect(html).toContain('Nonaktifkan')
    expect(html).toContain('Hubungi Toko')
    expect(html).not.toContain('Lihat Detail</button>')
  })

  it('menyembunyikan aksi admin dan modal saat tanpaAksiAdmin', () => {
    const html = renderToStaticMarkup(
      <BookCard
        buku={bukuContoh}
        href="#katalog"
        admin
        tanpaAksiAdmin
        peran="ADMIN_UTAMA"
      />
    )

    expect(html).toContain('Janji di Ujung Senja')
    expect(html).toContain('BK-0001')
    expect(html).toContain('Novel')
    expect(html).not.toContain('>Edit</button>')
    expect(html).not.toContain('Nonaktifkan')
    expect(html).not.toContain('>Hapus</button>')
  })

  it('menyembunyikan Hubungi Toko untuk Admin Utama', () => {
    const html = renderToStaticMarkup(
      <BookCard
        buku={bukuContoh}
        href="#katalog"
        admin
        peran="ADMIN_UTAMA"
        nomorWhatsapp="0812-3456-7890"
      />
    )

    expect(html).not.toContain('Hubungi Toko')
    expect(html).not.toContain('wa.me/')
  })

  it('menonaktifkan Hubungi Toko saat toko tutup untuk pengunjung/pelanggan', () => {
    const html = renderToStaticMarkup(
      <BookCard
        buku={bukuContoh}
        href="#katalog"
        peran="CUSTOMER"
        tokoBuka={false}
        nomorWhatsapp="0812-3456-7890"
      />
    )

    expect(html).toContain('Hubungi Toko')
    expect(html).toContain('disabled')
    expect(html).toContain('Toko sedang tutup')
    expect(html).not.toContain('wa.me/')
  })

  it('tombol Hubungi Toko membuka WhatsApp toko di tab baru dengan rel aman', () => {
    const html = renderToStaticMarkup(
      <BookCard
        buku={bukuContoh}
        href="/"
        nomorWhatsapp="0812-3456-7890"
        tokoBuka
        emailPengguna="budi@example.com"
      />
    )

    expect(html).toContain('Hubungi Toko')
    expect(html).toContain('https://wa.me/6281234567890?text=')
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).toContain('Janji%20di%20Ujung%20Senja')
  })
})
