import { describe, expect, it } from 'vitest'
import { kondisiBukuTampilan } from '@/lib/kondisiBuku'

describe('Label kondisi buku pada detail katalog (BR-026)', () => {
  it('menandai buku bekas dari judul maupun deskripsi', () => {
    expect(kondisiBukuTampilan({ title: 'Buku Bekas', description: '' })).toBe('Bekas')
    expect(kondisiBukuTampilan({ title: 'Preloved Novel', description: '' })).toBe('Bekas')
    expect(kondisiBukuTampilan({ title: 'Novel', description: 'Kondisi second' })).toBe('Bekas')
  })

  it('memakai Original untuk data tanpa penanda bekas dan aman untuk nilai kosong', () => {
    expect(kondisiBukuTampilan({ title: 'Novel Baru', description: 'Cetakan pertama' })).toBe('Original')
    expect(kondisiBukuTampilan({})).toBe('Original')
    expect(kondisiBukuTampilan({ title: null, description: null })).toBe('Original')
  })
})
