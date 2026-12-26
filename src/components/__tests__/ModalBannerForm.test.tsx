import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ModalBannerForm } from '@/components/admin/ModalBannerForm'
import type { BannerAdmin } from '@/components/admin/KartuBanner'

function render(props: Parameters<typeof ModalBannerForm>[0]) {
  const konsolError = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    return renderToStaticMarkup(<ModalBannerForm {...props} />)
  } finally {
    konsolError.mockRestore()
  }
}

const bannerContoh: BannerAdmin = {
  id: 'b1',
  title: 'Promo Akhir Tahun',
  description: 'Diskon buku pilihan.',
  imageUrl: 'https://contoh.id/banner.jpg',
  url: 'https://contoh.id/promo',
  sortOrder: 1,
  status: 'PENDING',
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

  it('mode edit menampilkan data banner terisi dan tombol Simpan Perubahan', () => {
    const html = render({
      terbuka: true,
      onTutup: () => {},
      peran: 'ADMIN_UTAMA',
      bannerAwal: bannerContoh,
    })

    expect(html).toContain('Edit Banner')
    expect(html).toContain('Simpan Perubahan')
    expect(html).toContain('Promo Akhir Tahun')
    expect(html).toContain('Diskon buku pilihan.')
    expect(html).toContain('https://contoh.id/banner.jpg')
    expect(html).toContain('https://contoh.id/promo')
  })

  it('mode edit banner ACTIVE menampilkan peringatan nonaktifkan terlebih dahulu', () => {
    const html = render({
      terbuka: true,
      onTutup: () => {},
      peran: 'ADMIN_UTAMA',
      bannerAwal: { ...bannerContoh, status: 'ACTIVE' },
    })

    expect(html).toContain('Nonaktifkan terlebih')
    expect(html).toContain('disabled')
  })

  it('mode edit Banner Utama (ACTIVE) tetap dapat diedit dan memakai pratinjau gradien bawaan', () => {
    const html = render({
      terbuka: true,
      onTutup: () => {},
      peran: 'ADMIN_UTAMA',
      bannerAwal: {
        ...bannerContoh,
        id: 'banner-hero-utama',
        imageUrl: 'default:hero',
        status: 'ACTIVE',
      },
    })

    expect(html).not.toContain('Nonaktifkan terlebih')
    expect(html).toContain('Banner Utama')
    expect(html).toContain('Latar gradien bawaan')
    expect(html).toContain('Simpan Perubahan')
    // Input tidak dinonaktifkan sehingga konten hero dapat diubah.
    expect(html).not.toContain('disabled=""')
    expect(html).toContain('Banner Utama adalah hero default Beranda')
  })
})
