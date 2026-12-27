import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { BookCardSkeleton } from '@/components/BookCardSkeleton'

describe('BookCardSkeleton', () => {
  it('meniru struktur kartu buku asli (sampul kanan, konten kiri, pulse)', () => {
    const html = renderToStaticMarkup(<BookCardSkeleton />)

    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('data-slot="book-card-skeleton"')
    // Proporsi & sudut kartu sama dengan BookCard asli.
    expect(html).toContain('rounded-[14px]')
    expect(html).toContain('h-full')
    expect(html).toContain('w-full')
    expect(html).toContain('w-3/5')
    expect(html).toContain('sm:w-2/3')
    expect(html).toContain('p-5')
    // Beberapa elemen pulse untuk sampul, badge, judul, penulis, harga, tombol.
    expect(html.match(/animate-pulse/g)?.length ?? 0).toBeGreaterThanOrEqual(6)
    expect(html).not.toMatch(/>[^<]*Memuat[^<]*</)
    // Gradasi overlay ditulis inline agar tidak ter-purge saat build production.
    expect(html).toContain('data-slot="gradasi-kartu"')
    expect(html).toContain('linear-gradient(')
    expect(html).not.toContain('bg-gradient-to-r')
  })

  it('menerima className tambahan', () => {
    const html = renderToStaticMarkup(<BookCardSkeleton className="mb-4" />)
    expect(html).toContain('mb-4')
  })
})
