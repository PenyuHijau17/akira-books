import { describe, expect, it } from 'vitest'
import {
  KUNCI_TEMA,
  SKRIP_INISIALISASI_TEMA,
  TEMA_DEFAULT,
  adalahTemaValid,
  labelTombolTema,
  temaBerikutnya,
} from '@/lib/tema'

describe('tema aplikasi', () => {
  it('memakai mode gelap hangat sebagai default dan hanya menerima light/dark', () => {
    expect(TEMA_DEFAULT).toBe('dark')
    expect(adalahTemaValid('dark')).toBe(true)
    expect(adalahTemaValid('light')).toBe(true)
    expect(adalahTemaValid('system')).toBe(false)
    expect(adalahTemaValid(null)).toBe(false)
  })

  it('membalik tema dan memberi label tombol berbahasa Indonesia', () => {
    expect(temaBerikutnya('dark')).toBe('light')
    expect(temaBerikutnya('light')).toBe('dark')
    expect(labelTombolTema('dark')).toContain('Mode Cerah')
    expect(labelTombolTema('light')).toContain('Mode Gelap')
  })

  it('menyiapkan skrip anti-flash yang membaca kunci penyimpanan dan atribut data-theme', () => {
    expect(KUNCI_TEMA).toBe('akira-books-theme')
    expect(SKRIP_INISIALISASI_TEMA).toContain(KUNCI_TEMA)
    expect(SKRIP_INISIALISASI_TEMA).toContain("setAttribute('data-theme'")
    expect(SKRIP_INISIALISASI_TEMA).toContain("'light'")
    expect(SKRIP_INISIALISASI_TEMA).toContain("'dark'")
    // Aman ditempel di <script> inline: tidak boleh mengandung tag penutup.
    expect(SKRIP_INISIALISASI_TEMA).not.toContain('</script')
  })
})
