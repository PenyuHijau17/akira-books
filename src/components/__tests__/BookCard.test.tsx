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
    expect(html).toContain('Lihat Detail')
  })

  it('menyembunyikan aksi admin dan modal saat tanpaAksiAdmin', () => {
    const html = renderToStaticMarkup(
      <BookCard
        buku={bukuContoh}
        href="/katalog/janji-di-ujung-senja-bk-0001"
        admin
        tanpaAksiAdmin
        peran="ADMIN_UTAMA"
      />
    )

    expect(html).toContain('Janji di Ujung Senja')
    expect(html).toContain('BK-0001')
    expect(html).toContain('Novel')
    expect(html).toContain('Lihat Detail')
    expect(html).not.toContain('>Edit</button>')
    expect(html).not.toContain('Nonaktifkan')
    expect(html).not.toContain('>Hapus</button>')
  })
})
