import { describe, expect, it } from 'vitest'
import {
  KELAS_KEPALA_TABEL_MENEMPEL,
  KELAS_WADAH_TABEL_GULIR,
} from '@/lib/tabelAdmin'
import {
  KepalaTabel,
  SelKepala,
  SelTabel,
  Tabel,
  TabelGulir,
} from '@/components/ui/base'

/**
 * Kelas tabel admin dipakai bersama di beberapa halaman. Uji ini menjaga agar
 * kepala tabel tetap menempel (sticky), berada di atas sel isi, dan memakai
 * latar dari variabel tema sehingga Mode Cerah maupun Mode Gelap tetap terbaca.
 */
describe('Kelas tabel admin', () => {
  it('membatasi tinggi wadah dan menggulir sendiri', () => {
    expect(KELAS_WADAH_TABEL_GULIR).toContain('max-h-[72vh]')
    expect(KELAS_WADAH_TABEL_GULIR).toContain('overflow-auto')
  })

  it('menempelkan kepala tabel dengan tumpukan z-20 dan latar tema', () => {
    expect(KELAS_KEPALA_TABEL_MENEMPEL).toContain('sticky top-0')
    expect(KELAS_KEPALA_TABEL_MENEMPEL).toContain('z-20')
    expect(KELAS_KEPALA_TABEL_MENEMPEL).toContain('bg-[var(--bg-surface-muted)]')
    expect(KELAS_KEPALA_TABEL_MENEMPEL).not.toMatch(/bg-(white|black|gray-)/)
  })

  it('mengekspor komponen tabel terpusat dari base.tsx', () => {
    for (const komponen of [TabelGulir, Tabel, KepalaTabel, SelKepala, SelTabel]) {
      expect(komponen).toBeTruthy()
    }
  })
})
