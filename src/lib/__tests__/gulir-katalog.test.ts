import { describe, expect, it, vi } from 'vitest'
import { ID_BAGIAN_KATALOG, gulirKeBagian } from '@/lib/gulirKatalog'

describe('gulirKeBagian', () => {
  it('memanggil scrollIntoView dengan perilaku mulus pada elemen katalog', () => {
    const scrollIntoView = vi.fn()
    const dokumen = {
      getElementById: (id: string) =>
        id === ID_BAGIAN_KATALOG ? { scrollIntoView } : null,
    }

    expect(gulirKeBagian(ID_BAGIAN_KATALOG, dokumen)).toBe(true)
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'start',
    })
  })

  it('mengembalikan false bila elemen tidak ditemukan', () => {
    const dokumen = { getElementById: () => null }
    expect(gulirKeBagian(ID_BAGIAN_KATALOG, dokumen)).toBe(false)
  })
})
