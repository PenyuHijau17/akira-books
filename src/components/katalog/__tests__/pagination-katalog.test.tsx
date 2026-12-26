import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { PaginationKatalog } from '@/components/katalog/PaginationKatalog'

describe('PaginationKatalog', () => {
  it('tidak merender navigasi bila hanya satu halaman', () => {
    const html = renderToStaticMarkup(
      <PaginationKatalog halaman={1} totalHalaman={1} onPilih={() => {}} />
    )
    expect(html).toBe('')
  })

  it('menampilkan nomor halaman & menandai halaman aktif', () => {
    const html = renderToStaticMarkup(
      <PaginationKatalog halaman={2} totalHalaman={3} onPilih={() => {}} />
    )

    expect(html).toContain('aria-label="Navigasi halaman katalog"')
    expect(html).toContain('aria-label="Halaman 1"')
    expect(html).toContain('aria-label="Halaman 2"')
    expect(html).toContain('aria-label="Halaman 3"')
    expect(html).toContain('aria-current="page"')
    expect(html).toContain('aria-label="Halaman sebelumnya"')
    expect(html).toContain('aria-label="Halaman berikutnya"')
  })

  it('menampilkan elipsis untuk banyak halaman', () => {
    const html = renderToStaticMarkup(
      <PaginationKatalog halaman={6} totalHalaman={12} onPilih={() => {}} />
    )

    expect(html).toContain('aria-label="Halaman 1"')
    expect(html).toContain('aria-label="Halaman 5"')
    expect(html).toContain('aria-label="Halaman 6"')
    expect(html).toContain('aria-label="Halaman 7"')
    expect(html).toContain('aria-label="Halaman 12"')
    expect(html).toContain('…')
  })

  it('menonaktifkan tombol sebelumnya di halaman pertama', () => {
    const html = renderToStaticMarkup(
      <PaginationKatalog halaman={1} totalHalaman={3} onPilih={() => {}} />
    )

    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Halaman sebelumnya"/)
  })
})
