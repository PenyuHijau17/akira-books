import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}))

import Header from '@/components/Header'

describe('Header navbar', () => {
  it('tidak menampilkan tombol atau ikon Katalog karena katalog sudah di beranda', () => {
    const html = renderToStaticMarkup(<Header />)

    expect(html).not.toContain('aria-label="Katalog"')
    expect(html).not.toContain('title="Katalog"')
    expect(html).not.toContain('lucide-book-open')
  })
})
