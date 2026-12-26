import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  ModalKelolaBanner,
  PANDUAN_ATURAN_BANNER,
} from '@/components/admin/ModalKelolaBanner'

function render(props: Parameters<typeof ModalKelolaBanner>[0]) {
  const konsolError = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    return renderToStaticMarkup(<ModalKelolaBanner {...props} />)
  } finally {
    konsolError.mockRestore()
  }
}

describe('ModalKelolaBanner — modal pop-up Kelola Banner', () => {
  it('tidak merender apa pun saat tertutup', () => {
    expect(
      render({ terbuka: false, onTutup: () => {}, peran: 'ADMIN_UTAMA' })
    ).toBe('')
  })

  it('Admin Utama melihat tab sticky, panduan "?", dan footer Tambah Banner', () => {
    const html = render({ terbuka: true, onTutup: () => {}, peran: 'ADMIN_UTAMA' })

    expect(html).toContain('role="dialog"')
    expect(html).toContain('Kelola Banner')
    expect(html).toContain('role="tablist"')
    expect(html).toContain('Menunggu')
    expect(html).toContain('Aktif')
    expect(html).toContain('Nonaktif')
    expect(html).toContain('sticky top-0')
    expect(html).toContain('z-20')
    expect(html).toContain('bg-[var(--bg-surface)]')
    expect(html).toContain('border-b')
    // Area isi modal tanpa padding agar baris tab menempel tepat ke header.
    expect(html).toContain('px-0 py-0')
    expect(html).not.toContain('-mt-4')
    expect(html).toContain('sticky bottom-0')
    expect(html).toContain('aria-label="Panduan aturan banner"')
    expect(html).toContain(PANDUAN_ATURAN_BANNER)
    expect(html).toContain('Tambah Banner')
    expect(html).not.toContain('Buka form pop-up untuk mengisi URL gambar')
    expect(html).not.toMatch(/>\s*Tutup\s*</)
  })

  it('Admin Biasa melihat tombol Ajukan Banner', () => {
    const html = render({ terbuka: true, onTutup: () => {}, peran: 'ADMIN_BIASA' })

    expect(html).toContain('Ajukan Banner')
    expect(html).not.toContain('Tambah Banner')
  })

  it('peran non-admin tidak melihat tab maupun tombol tambah', () => {
    const html = render({ terbuka: true, onTutup: () => {}, peran: 'CUSTOMER' })

    expect(html).toContain('role="dialog"')
    expect(html).not.toContain('role="tablist"')
    expect(html).not.toContain('Tambah Banner')
    expect(html).not.toContain('Ajukan Banner')
  })
})
