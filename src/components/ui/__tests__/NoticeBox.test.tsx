import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { NoticeBox } from '@/components/ui/NoticeBox'

describe('NoticeBox', () => {
  it('merender catatan dengan bingkai semantik, ikon i, dan konten cetak tebal', () => {
    const konsolError = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      const html = renderToStaticMarkup(
        <NoticeBox aria-label="Contoh catatan">
          Periksa <strong>seluruh buku</strong> sebelum checkout.
        </NoticeBox>
      )

      expect(html).toContain('role="note"')
      expect(html).toContain('aria-label="Contoh catatan"')
      expect(html).toContain('rounded-[10px]')
      expect(html).toContain('border-[var(--border-subtle)]')
      expect(html).toContain('bg-[var(--bg-surface-muted)]')
      expect(html).toContain('>i</span>')
      expect(html).toContain('<strong>seluruh buku</strong>')
      expect(html).not.toContain('variant=')
      expect(konsolError.mock.calls.flat().join(' ')).toBe('')
    } finally {
      konsolError.mockRestore()
    }
  })

  it('mendukung varian warning/muted dan menggabungkan kelas serta gaya kustom', () => {
    const html = renderToStaticMarkup(
      <NoticeBox variant="muted" className="catatan-kustom" style={{ marginTop: 12 }}>
        Catatan tambahan
      </NoticeBox>
    )

    expect(html).toContain('catatan-kustom')
    expect(html).toContain('margin-top:12px')
    expect(html).not.toContain('variant=')
  })
})
