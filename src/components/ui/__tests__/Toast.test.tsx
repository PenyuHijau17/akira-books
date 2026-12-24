import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { KELAS_TOAST_MENGAMBANG, Toast } from '@/components/ui/Toast'

describe('Toast mengambang', () => {
  it('menempel fixed di bawah navbar agar tidak menggeser tata letak', () => {
    expect(KELAS_TOAST_MENGAMBANG).toContain('fixed')
    expect(KELAS_TOAST_MENGAMBANG).toContain('top-[4.5rem]')
    expect(KELAS_TOAST_MENGAMBANG).toContain('pointer-events-none')
    // Harus berada di atas layer modal (z-[60]) agar toast tetap terlihat.
    expect(KELAS_TOAST_MENGAMBANG).toMatch(/z-\[(7|8|9|1\d)\d\]/)
  })

  it('merender pesan status dengan token tema', () => {
    const konsolError = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      const html = renderToStaticMarkup(
        <Toast variant="success" onClose={() => {}}>
          Buku ditambahkan ke keranjang.
        </Toast>
      )

      expect(html).toContain('role="status"')
      expect(html).toContain('aria-live="polite"')
      expect(html).toContain('--status-success-bg')
      expect(html).toContain('Buku ditambahkan ke keranjang.')
      expect(html).toContain('Tutup pemberitahuan')
      expect(konsolError.mock.calls.flat().join(' ')).toBe('')
    } finally {
      konsolError.mockRestore()
    }
  })

  it('tidak merender apa pun saat tertutup atau tanpa isi', () => {
    expect(renderToStaticMarkup(<Toast open={false}>Pesan</Toast>)).toBe('')
    expect(renderToStaticMarkup(<Toast>{null}</Toast>)).toBe('')
  })

  it('memakai live region assertive untuk galat', () => {
    const html = renderToStaticMarkup(
      <Toast variant="error">Gagal menambah buku ke keranjang.</Toast>
    )
    expect(html).toContain('aria-live="assertive"')
    expect(html).toContain('--status-danger-bg')
  })
})
