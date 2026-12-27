import { describe, expect, it } from 'vitest'
import {
  BATAS_HALAMAN_KATALOG_BAWAAN,
  BATAS_HALAMAN_MAKSIMAL,
  hitungTotalHalaman,
  normalisasiBatasHalaman,
  normalisasiNomorHalaman,
  potongHalaman,
  rentangNomorHalaman,
} from '@/lib/pagination'

describe('Pagination katalog', () => {
  it('menormalkan nomor halaman: bilangan bulat >= 1, selain itu 1', () => {
    expect(normalisasiNomorHalaman('1')).toBe(1)
    expect(normalisasiNomorHalaman('3')).toBe(3)
    expect(normalisasiNomorHalaman(2)).toBe(2)
    expect(normalisasiNomorHalaman('0')).toBe(1)
    expect(normalisasiNomorHalaman('-2')).toBe(1)
    expect(normalisasiNomorHalaman('1.5')).toBe(1)
    expect(normalisasiNomorHalaman('abc')).toBe(1)
    expect(normalisasiNomorHalaman(null)).toBe(1)
  })

  it('memotong daftar per halaman dan menjepit halaman di luar rentang', () => {
    const daftar = Array.from({ length: 25 }, (_, i) => i + 1)
    expect(potongHalaman(daftar, 1, 10)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(potongHalaman(daftar, 2, 10)).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20])
    expect(potongHalaman(daftar, 9, 10)).toEqual([21, 22, 23, 24, 25])
    expect(potongHalaman(daftar, 0, 10)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(potongHalaman([], 3, 10)).toEqual([])
  })

  it('menormalkan batas per halaman dengan default & batas maksimal', () => {
    expect(normalisasiBatasHalaman(undefined)).toBe(BATAS_HALAMAN_KATALOG_BAWAAN)
    expect(normalisasiBatasHalaman('6')).toBe(6)
    expect(normalisasiBatasHalaman(0)).toBe(BATAS_HALAMAN_KATALOG_BAWAAN)
    expect(normalisasiBatasHalaman('abc')).toBe(BATAS_HALAMAN_KATALOG_BAWAAN)
    expect(normalisasiBatasHalaman('500')).toBe(BATAS_HALAMAN_MAKSIMAL)
  })

  it('menghitung total halaman minimal 1', () => {
    expect(hitungTotalHalaman(0, 12)).toBe(1)
    expect(hitungTotalHalaman(1, 12)).toBe(1)
    expect(hitungTotalHalaman(12, 12)).toBe(1)
    expect(hitungTotalHalaman(13, 12)).toBe(2)
    expect(hitungTotalHalaman(25, 12)).toBe(3)
  })

  it('menampilkan semua nomor halaman bila <= 7 halaman', () => {
    expect(rentangNomorHalaman(1, 1)).toEqual([1])
    expect(rentangNomorHalaman(2, 3)).toEqual([1, 2, 3])
    expect(rentangNomorHalaman(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('meringkas halaman dengan elipsis bila lebih dari 7 halaman', () => {
    expect(rentangNomorHalaman(1, 10)).toEqual([1, 2, '...', 10])
    expect(rentangNomorHalaman(5, 10)).toEqual([1, '...', 4, 5, 6, '...', 10])
    expect(rentangNomorHalaman(10, 10)).toEqual([1, '...', 9, 10])
  })
})
