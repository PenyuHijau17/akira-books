import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ModalBannerForm } from '@/components/admin/ModalBannerForm'

function render(props: Parameters<typeof ModalBannerForm>[0]) {
  const konsolError = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    return renderToStaticMarkup(<ModalBannerForm {...props} />)
  } finally {
    konsolError.mockRestore()
  }
}

describe('ModalBannerForm — modal Tambah Banner dengan live preview', () => {
  it('tidak merender apa pun saat tertutup', () => {
    expect(
      render({ terbuka: false, onTutup: () => {}, peran: 'ADMIN_UTAMA' })
    ).toBe('')
  })

  it('Admin Utama melihat form penerbitan banner + pratinjau', () => {
    const html = render({ terbuka: true, onTutup: () => {}, peran: 'ADMIN_UTAMA' })

    expect(html).toContain('role="dialog"')
    expect(html).toContain('Tambah Banner Baru')
    expect(html).toContain('Terbitkan Banner')
    expect(html).toContain('URL Gambar')
    expect(html).toContain('Judul (opsional)')
    expect(html).toContain('Deskripsi (opsional)')
    expect(html).toContain('URL Tujuan (opsional)')
    expect(html).toContain('Pratinjau Banner')
    expect(html).toContain('Pratinjau banner')
  })

  it('Admin Biasa melihat form pengajuan banner', () => {
    const html = render({ terbuka: true, onTutup: () => {}, peran: 'ADMIN_BIASA' })

    expect(html).toContain('Ajukan Banner Baru')
    expect(html).toContain('Ajukan Banner')
    expect(html).not.toContain('Terbitkan Banner')
  })
})
