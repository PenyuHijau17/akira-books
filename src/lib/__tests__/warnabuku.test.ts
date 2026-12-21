import { describe, expect, it } from 'vitest'
import {
  BATAS_LUMINANSI_TEKS,
  GRADIEN_TANPA_SAMPUL,
  WARNA_KARTU_NETRAL,
  gelapkanHinggaKontras,
  gradienSampul,
  harmonkanWarnaSampul,
  kontrasTerhadapPutih,
  luminansiRelatif,
  rgbKeHex,
  rgba,
  warnaDominanDariPiksel,
  warnaFallbackDariTeks,
} from '@/lib/warnabuku'

/** Bangun data piksel RGBA dari daftar warna. */
function piksel(...warna: Array<[number, number, number, number?]>): number[] {
  return warna.flatMap(([r, g, b, a = 255]) => [r, g, b, a])
}

describe('Warna dominan sampul buku', () => {
  it('memilih warna yang paling banyak muncul', () => {
    const data = piksel(
      [200, 30, 40],
      [205, 32, 38],
      [198, 28, 42],
      [20, 40, 200]
    )
    const dominan = warnaDominanDariPiksel(data)
    expect(dominan).not.toBeNull()
    expect(dominan!.r).toBeGreaterThan(150)
    expect(dominan!.b).toBeLessThan(100)
  })

  it('mengabaikan piksel transparan', () => {
    expect(
      warnaDominanDariPiksel(piksel([10, 20, 30, 0], [40, 50, 60, 40]))
    ).toBeNull()
  })

  it('mengembalikan null untuk data kosong', () => {
    expect(warnaDominanDariPiksel([])).toBeNull()
    expect(warnaDominanDariPiksel(new Uint8Array(0))).toBeNull()
  })

  it('tidak menganggap piksel nyaris hitam/putih sebagai warna dominan', () => {
    const hampirHitam = piksel(...Array.from({ length: 6 }, () => [8, 8, 8] as [number, number, number]))
    const hampirPutih = piksel(...Array.from({ length: 6 }, () => [250, 250, 250] as [number, number, number]))
    const ungu = piksel(...Array.from({ length: 2 }, () => [120, 40, 160] as [number, number, number]))
    const dominan = warnaDominanDariPiksel([...hampirHitam, ...hampirPutih, ...ungu])
    expect(dominan).not.toBeNull()
    expect(dominan!.r).toBeGreaterThan(80)
    expect(dominan!.b).toBeGreaterThan(100)
  })

  it('menggelapkan warna terang sampai teks putih aman dibaca', () => {
    const putih = gelapkanHinggaKontras({ r: 255, g: 255, b: 255 })
    expect(luminansiRelatif(putih)).toBeLessThanOrEqual(BATAS_LUMINANSI_TEKS)
    expect(kontrasTerhadapPutih(putih)).toBeGreaterThanOrEqual(4.5)
  })

  it('mempertahankan warna yang sudah gelap', () => {
    const gelap = { r: 30, g: 20, b: 12 }
    expect(gelapkanHinggaKontras(gelap)).toEqual(gelap)
  })

  it('menulis hex dan rgba dengan format tetap', () => {
    expect(rgbKeHex({ r: 10, g: 20, b: 30 })).toBe('#0a141e')
    expect(rgba({ r: 36, g: 27, b: 22 }, 0.85)).toBe('rgba(36, 27, 22, 0.85)')
    expect(rgba({ r: 36, g: 27, b: 22 }, 7)).toBe('rgba(36, 27, 22, 1)')
  })

  it('membangun gradien horizontal dari warna dominan', () => {
    const gradien = gradienSampul({ r: 140, g: 40, b: 60 })
    expect(gradien.startsWith('linear-gradient(to right,')).toBe(true)
    expect(gradien).toContain('rgba(')
    expect(gradien).toContain('0) 100%')
  })

  it('memakai warna netral saat sampul tidak tersedia', () => {
    expect(gradienSampul(null)).toContain(WARNA_KARTU_NETRAL)
    expect(GRADIEN_TANPA_SAMPUL).toContain('#241b16')
  })

  it('menghangatkan sampul dominan putih/abu-abu agar gradien tidak pucat', () => {
    const putih = harmonkanWarnaSampul({ r: 250, g: 250, b: 250 })
    expect(putih.r - putih.b).toBeGreaterThan(20)
    const abu = harmonkanWarnaSampul({ r: 128, g: 128, b: 128 })
    expect(abu.r - abu.b).toBeGreaterThan(15)
    // Warna berwarna (merah) dipertahankan apa adanya.
    expect(harmonkanWarnaSampul({ r: 200, g: 30, b: 40 })).toEqual({
      r: 200,
      g: 30,
      b: 40,
    })
  })

  it('memberi warna cadangan hangat deterministik saat sampul gagal dibaca', () => {
    const a = warnaFallbackDariTeks('Bumi Manusia|BK-1')
    const b = warnaFallbackDariTeks('Bumi Manusia|BK-1')
    expect(a).toEqual(b)
    const c = warnaFallbackDariTeks('Laskar Pelangi|BK-2')
    expect(a.r + a.g + a.b).toBeGreaterThan(0)
    expect(c.r + c.g + c.b).toBeGreaterThan(0)
    // Bukan abu-abu polos (ada selisih kanal).
    expect(Math.max(a.r, a.g, a.b) - Math.min(a.r, a.g, a.b)).toBeGreaterThan(15)
  })
})
