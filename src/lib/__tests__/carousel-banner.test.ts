import { describe, expect, it } from 'vitest'
import {
  KELAS_TITIK_BANNER,
  kelasTitikBanner,
  tujuanTautanBanner,
} from '@/lib/carouselBanner'

/**
 * Titik indikator carousel memakai animasi halus; titik aktif membesar menjadi
 * pil putih dengan kontras tegas di atas pill gelap. Panah navigasi sudah
 * dihapus sehingga titik + geser (swipe) menjadi satu-satunya kontrol manual.
 */
describe('Indikator titik carousel banner', () => {
  it('memakai transisi halus untuk semua titik', () => {
    expect(KELAS_TITIK_BANNER).toContain('transition-all')
    expect(KELAS_TITIK_BANNER).toContain('duration-300')
    expect(KELAS_TITIK_BANNER).toContain('rounded-full')
    expect(KELAS_TITIK_BANNER).toContain('h-2.5')
  })

  it('memanjangkan titik aktif menjadi pil putih penanda', () => {
    const aktif = kelasTitikBanner(true)
    expect(aktif).toContain('w-7')
    expect(aktif).toContain('bg-white')
    expect(aktif).not.toContain('w-2.5')
  })

  it('menampilkan titik tidak aktif lebih kecil dan redup', () => {
    const nonAktif = kelasTitikBanner(false)
    expect(nonAktif).toContain('w-2.5')
    expect(nonAktif).toContain('bg-white/45')
  })
})

describe('Tujuan tautan banner', () => {
  it('menandai URL http/https sebagai eksternal (buka tab baru)', () => {
    expect(tujuanTautanBanner('https://contoh.id/promo')).toEqual({
      href: 'https://contoh.id/promo',
      eksternal: true,
    })
    expect(tujuanTautanBanner('http://contoh.id/promo')?.eksternal).toBe(true)
  })

  it('menandai path lokal dan anchor sebagai tautan internal', () => {
    expect(tujuanTautanBanner('/katalog')).toEqual({
      href: '/katalog',
      eksternal: false,
    })
    expect(tujuanTautanBanner('#promo')).toEqual({
      href: '#promo',
      eksternal: false,
    })
  })

  it('menolak nilai kosong atau skema tidak aman', () => {
    expect(tujuanTautanBanner('')).toBeNull()
    expect(tujuanTautanBanner(null)).toBeNull()
    expect(tujuanTautanBanner('javascript:alert(1)')).toBeNull()
    expect(tujuanTautanBanner('//contoh.id')).toBeNull()
  })
})
