import { describe, expect, it } from 'vitest'
import { KELAS_TITIK_BANNER, kelasTitikBanner } from '@/lib/carouselBanner'

/**
 * Titik indikator carousel memakai animasi halus; titik aktif membesar menjadi
 * pil penanda slide. Panah navigasi sudah dihapus sehingga titik + geser
 * (swipe) menjadi satu-satunya kontrol manual.
 */
describe('Indikator titik carousel banner', () => {
  it('memakai transisi halus untuk semua titik', () => {
    expect(KELAS_TITIK_BANNER).toContain('transition-all')
    expect(KELAS_TITIK_BANNER).toContain('duration-300')
    expect(KELAS_TITIK_BANNER).toContain('rounded-full')
    expect(KELAS_TITIK_BANNER).toContain('h-2.5')
  })

  it('memanjangkan titik aktif menjadi pil penanda', () => {
    const aktif = kelasTitikBanner(true)
    expect(aktif).toContain('w-7')
    expect(aktif).toContain('bg-[var(--accent-soft)]')
    expect(aktif).not.toContain('w-2.5')
  })

  it('menampilkan titik tidak aktif lebih kecil dan redup', () => {
    const nonAktif = kelasTitikBanner(false)
    expect(nonAktif).toContain('w-2.5')
    expect(nonAktif).toContain('bg-[var(--accent-soft)]/50')
  })
})
