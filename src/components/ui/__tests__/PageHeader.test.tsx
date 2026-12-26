import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { PageHeader } from '@/components/ui/PageHeader'

describe('PageHeader', () => {
  it('merender judul, subjudul, catatan, badge, dan aksi tanpa prop bocor ke DOM', () => {
    const konsolError = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      const html = renderToStaticMarkup(
        <PageHeader
          title="Pesanan Saya"
          subtitle="Pantau status pesanan Anda."
          notice="Selesaikan pembayaran sebelum tenggat."
          badge={<span>Badge Uji</span>}
          actions={<button type="button">Muat Ulang</button>}
          footer={<span>Filter Uji</span>}
          aria-label="Judul halaman pesanan"
        >
          <span>Konten tambahan</span>
        </PageHeader>
      )

      expect(html).toContain('<header')
      expect(html).toContain('border-[var(--border-subtle)]')
      expect(html).toContain('var(--bg-surface)')
      expect(html).toContain('var(--bg-surface-muted)')
      expect(html).toContain('text-[var(--text-primary)]')
      expect(html).toContain('<h1')
      expect(html).toContain('Pesanan Saya')
      expect(html).toContain('Pantau status pesanan Anda.')
      expect(html).toContain('role="note"')
      expect(html).toContain('Selesaikan pembayaran sebelum tenggat.')
      expect(html).toContain('Badge Uji')
      expect(html).toContain('Muat Ulang')
      expect(html).toContain('Konten tambahan')
      expect(html).toContain('Filter Uji')
      expect(html).not.toContain('subtitle=')
      expect(html).not.toContain('noticeVariant=')
      expect(html).not.toContain('footer=')
      expect(konsolError.mock.calls.flat().join(' ')).toBe('')
    } finally {
      konsolError.mockRestore()
    }
  })
})
