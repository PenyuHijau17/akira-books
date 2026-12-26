import { describe, expect, it } from 'vitest'
import { EVENT_BUKU_BERUBAH, beritahuBukuBerubah } from '@/lib/modalBukuKlien'

describe('Event perubahan buku', () => {
  it('memakai nama event konsisten dan aman dipanggil tanpa window', () => {
    expect(EVENT_BUKU_BERUBAH).toBe('akira:buku:berubah')
    expect(() => beritahuBukuBerubah()).not.toThrow()
  })
})
