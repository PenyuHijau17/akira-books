import { describe, expect, it } from 'vitest'
import {
  JENIS_MASTER,
  LABEL_JENIS_MASTER,
  cariNamaMasterSama,
  dataMasterKosong,
  pesanDuplikatMaster,
  rapikanNamaMaster,
  validasiNamaMaster,
} from '@/lib/masterData'

describe('Validasi Data Master Kategori/Penulis/Penerbit', () => {
  it('mengenali tiga jenis data master dengan labelnya', () => {
    expect(JENIS_MASTER).toEqual(['kategori', 'penulis', 'penerbit'])
    expect(LABEL_JENIS_MASTER).toEqual({
      kategori: 'Kategori',
      penulis: 'Penulis',
      penerbit: 'Penerbit',
    })
    expect(dataMasterKosong()).toEqual({ kategori: [], penulis: [], penerbit: [] })
  })

  it('merapikan spasi berlebih sebelum validasi', () => {
    expect(rapikanNamaMaster('  Sastra   Indonesia \t')).toBe('Sastra Indonesia')
    expect(rapikanNamaMaster(null)).toBe('')
  })

  it('menolak nama kosong dan nama lebih dari 80 karakter', () => {
    expect(validasiNamaMaster('   ')).toMatchObject({ valid: false })
    expect(validasiNamaMaster('a'.repeat(81))).toMatchObject({
      valid: false,
      alasan: 'Nama maksimal 80 karakter.',
    })
    expect(validasiNamaMaster('  Fiksi  ')).toEqual({ valid: true, nama: 'Fiksi' })
  })

  it('mendeteksi duplikat case-insensitive setelah trim & rapat spasi', () => {
    const daftar = [
      { id: 'k1', name: 'Sastra' },
      { id: 'k2', name: 'Pengembangan Diri' },
    ]
    expect(cariNamaMasterSama(daftar, '  sastra  ')).toEqual(daftar[0])
    expect(cariNamaMasterSama(daftar, 'pengembangan   diri')).toEqual(daftar[1])
    expect(cariNamaMasterSama(daftar, 'Sastra', 'k1')).toBeNull()
    expect(cariNamaMasterSama(daftar, 'Sejarah')).toBeNull()
  })

  it('menyusun pesan duplikat yang menyebut jenis dan nama baku', () => {
    expect(pesanDuplikatMaster('kategori', '  sastra ')).toBe(
      'Kategori "sastra" sudah ada.'
    )
    expect(pesanDuplikatMaster('penulis', 'Tere   Liye')).toBe(
      'Penulis "Tere Liye" sudah ada.'
    )
  })
})
