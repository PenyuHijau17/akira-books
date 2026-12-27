import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import BannerCarousel, { AUTOPLAY_MS } from '@/components/BannerCarousel'
import {
  BANNER_UTAMA_BAWAAN,
  DESKRIPSI_BANNER_UTAMA,
  FOOTNOTE_BANNER_UTAMA,
  ID_BANNER_UTAMA,
  KICKER_BANNER_UTAMA,
  adalahBannerUtama,
  adalahGambarBannerUtama,
  pecahJudulBannerUtama,
} from '@/lib/bannerUtama'

function render(props: Parameters<typeof BannerCarousel>[0] = {}) {
  const konsolError = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    return renderToStaticMarkup(<BannerCarousel {...props} />)
  } finally {
    konsolError.mockRestore()
  }
}

describe('BannerCarousel — Banner Utama sebagai hero default', () => {
  it('mempercepat autoplay banner menjadi 3–4 detik', () => {
    expect(AUTOPLAY_MS).toBe(3500)
    expect(AUTOPLAY_MS).toBeGreaterThanOrEqual(3000)
    expect(AUTOPLAY_MS).toBeLessThanOrEqual(4000)
  })

  it('merender konten hero lama sebagai Banner ke-1 tanpa tombol Jelajahi Katalog Buku', () => {
    const html = render()

    expect(html).toContain('aria-label="Banner promosi"')
    expect(html).toContain(KICKER_BANNER_UTAMA)
    expect(html).toContain('Buku pilihan untuk dibawa pulang')
    expect(html).toContain('Minggu pagi.')
    expect(html).toContain('text-[var(--accent-soft)]')
    expect(html).toContain(DESKRIPSI_BANNER_UTAMA)
    expect(html).toContain(FOOTNOTE_BANNER_UTAMA)
    expect(html).not.toContain('Jelajahi Katalog Buku')
    // Latar gradien bawaan, bukan tag <img> sentinel default:hero.
    expect(html).not.toContain('src="default:hero"')
    expect(html).toContain('radial-gradient')
    // Gradasi overlay memakai inline style agar konsisten di build production.
    expect(html).toContain('linear-gradient(')
    expect(html).not.toContain('bg-gradient-to-r')
    expect(html).not.toContain('bg-gradient-to-t')
  })

  it('menampilkan tombol Kelola Banner saat handler diberikan (admin)', () => {
    const html = render({ onKelolaBanner: () => {} })
    expect(html).toContain('Kelola Banner')
  })
})

describe('Helper Banner Utama', () => {
  it('mengenali id & sentinel gambar Banner Utama', () => {
    expect(adalahBannerUtama({ id: ID_BANNER_UTAMA })).toBe(true)
    expect(adalahBannerUtama({ id: 'banner-lain' })).toBe(false)
    expect(adalahBannerUtama(null)).toBe(false)
    expect(adalahGambarBannerUtama('default:hero')).toBe(true)
    expect(adalahGambarBannerUtama(' https://contoh.id/a.jpg ')).toBe(false)
    expect(BANNER_UTAMA_BAWAAN.id).toBe(ID_BANNER_UTAMA)
    expect(BANNER_UTAMA_BAWAAN.description).toBe(DESKRIPSI_BANNER_UTAMA)
  })

  it('memisahkan frasa "Minggu pagi." untuk aksen warna dan mempertahankan judul kustom utuh', () => {
    expect(
      pecahJudulBannerUtama('Buku pilihan untuk dibawa pulang, Minggu pagi.')
    ).toEqual({
      awal: 'Buku pilihan untuk dibawa pulang, ',
      aksen: 'Minggu pagi.',
    })
    expect(pecahJudulBannerUtama('Judul kustom admin')).toEqual({
      awal: 'Judul kustom admin',
      aksen: '',
    })
  })
})
