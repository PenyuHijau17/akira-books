import { describe, expect, it } from 'vitest'
import {
  jenisSumberGambar,
  pratinjauBannerSiap,
  ringkasSumberGambar,
  teksSumberGambar,
} from '../bannerPratinjau'

describe('pratinjau banner promosi', () => {
  it('mengenali kolom gambar kosong', () => {
    expect(jenisSumberGambar('')).toBe('kosong')
    expect(jenisSumberGambar('   ')).toBe('kosong')
    expect(jenisSumberGambar(null)).toBe('kosong')
    expect(ringkasSumberGambar('').label).toBe('Belum ada gambar dipilih')
    expect(pratinjauBannerSiap('')).toBe(false)
  })

  it('mengenali URL gambar biasa', () => {
    expect(jenisSumberGambar('https://contoh.id/banner.jpg')).toBe('url')
    expect(jenisSumberGambar('/uploads/banner.png')).toBe('url')
    expect(pratinjauBannerSiap('https://contoh.id/banner.jpg')).toBe(true)
    expect(pratinjauBannerSiap('/uploads/banner.png')).toBe(true)
    expect(pratinjauBannerSiap('banner.jpg')).toBe(false)
  })

  it('meringkas nama berkas dari URL panjang', () => {
    expect(ringkasSumberGambar('https://cdn.contoh.id/img/promo-akhir-tahun.webp?v=2').label).toBe(
      'promo-akhir-tahun.webp'
    )
  })

  it('memotong nama berkas yang terlalu panjang', () => {
    const nama = 'x'.repeat(80) + '.jpg'
    const label = ringkasSumberGambar(`https://contoh.id/${nama}`).label
    expect(label.length).toBeLessThanOrEqual(48)
    expect(label.endsWith('…')).toBe(true)
  })

  it('mengenali data URL base64 gambar', () => {
    const dataUrl = `data:image/png;base64,${'A'.repeat(4096)}`
    expect(jenisSumberGambar(dataUrl)).toBe('data')
    expect(pratinjauBannerSiap(dataUrl)).toBe(true)
  })

  it('menolak data URL gambar tanpa payload base64', () => {
    expect(jenisSumberGambar('data:image/png;base64,')).toBe('data')
    expect(pratinjauBannerSiap('data:image/png;base64,')).toBe(false)
  })

  it('meringkas tipe dan perkiraan ukuran data gambar', () => {
    const dataUrl = `data:image/jpeg;base64,${'A'.repeat(8192)}`
    const ringkas = ringkasSumberGambar(dataUrl)
    expect(ringkas.tipe).toBe('JPEG')
    expect(ringkas.ukuranKb).toBe(6)
    expect(ringkas.label).toBe('Gambar terunggah (JPEG) · ±6 KB')
  })

  it('menormalkan tipe JPG menjadi JPEG', () => {
    expect(ringkasSumberGambar('data:image/jpg;base64,AAAA').tipe).toBe('JPEG')
  })

  it('menyembunyikan data URL menjadi label singkat untuk kartu', () => {
    expect(teksSumberGambar('data:image/png;base64,AAAA')).toBe(
      'Gambar unggahan lokal'
    )
    expect(teksSumberGambar('https://contoh.id/banner.jpg')).toBe(
      'https://contoh.id/banner.jpg'
    )
    expect(teksSumberGambar('')).toBe('')
    expect(teksSumberGambar(null)).toBe('')
  })
})
