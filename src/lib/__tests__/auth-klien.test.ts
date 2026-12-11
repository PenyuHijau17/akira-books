import { describe, expect, it } from 'vitest'
import {
  bukaModalAuth,
  hapusParameterAuth,
  modeAuthDariNilai,
  modeAuthDariQuery,
  tujuanRedirectDariQuery,
  urlAuthUntukMode,
  validasiTujuanRedirect,
} from '@/lib/authKlien'

describe('Modal auth terpadu — parameter dan tab', () => {
  it('membaca tab auth dari query string', () => {
    expect(modeAuthDariQuery('?auth=masuk')).toBe('masuk')
    expect(modeAuthDariQuery('?auth=daftar&redirect=%2Fkeranjang')).toBe('daftar')
    expect(modeAuthDariQuery('auth=DAFTAR')).toBe('daftar')
    expect(modeAuthDariQuery('?auth=lupa')).toBe('lupa')
  })

  it('mengabaikan tab yang tidak dikenal', () => {
    expect(modeAuthDariQuery('')).toBeNull()
    expect(modeAuthDariQuery('?auth=admin')).toBeNull()
    expect(modeAuthDariNilai('')).toBeNull()
    expect(modeAuthDariNilai('admin')).toBeNull()
  })

  it('membuat URL rute lama /login dan /register', () => {
    expect(urlAuthUntukMode('masuk')).toBe('/?auth=masuk')
    expect(urlAuthUntukMode('daftar')).toBe('/?auth=daftar')
    expect(urlAuthUntukMode('lupa')).toBe('/?auth=lupa')
  })
})

describe('Tujuan pengalihan setelah masuk (anti open redirect)', () => {
  it('menerima jalur internal beserta query', () => {
    expect(validasiTujuanRedirect('/keranjang')).toBe('/keranjang')
    expect(validasiTujuanRedirect('/keranjang?checkout=1')).toBe('/keranjang?checkout=1')
    expect(validasiTujuanRedirect('/pesanan/abc-123')).toBe('/pesanan/abc-123')
  })

  it('menolak URL eksternal, protocol-relative, dan backslash', () => {
    expect(validasiTujuanRedirect('https://jahat.example')).toBeNull()
    expect(validasiTujuanRedirect('//jahat.example')).toBeNull()
    expect(validasiTujuanRedirect('/\\jahat.example')).toBeNull()
    expect(validasiTujuanRedirect('/redirect?to=https://jahat.example')).toBeNull()
    expect(validasiTujuanRedirect('   ')).toBeNull()
    expect(validasiTujuanRedirect(null)).toBeNull()
  })

  it('menolak rute auth agar modal tidak berputar', () => {
    expect(validasiTujuanRedirect('/login')).toBeNull()
    expect(validasiTujuanRedirect('/register?x=1')).toBeNull()
    expect(validasiTujuanRedirect('/forgot-password')).toBeNull()
    expect(validasiTujuanRedirect('/reset-password?token=abc')).toBeNull()
  })

  it('membaca redirect aman dari query string', () => {
    expect(tujuanRedirectDariQuery('?redirect=%2Fkeranjang')).toBe('/keranjang')
    expect(tujuanRedirectDariQuery('?redirect=https%3A%2F%2Fjahat.example')).toBeNull()
    expect(tujuanRedirectDariQuery('')).toBeNull()
  })
})

describe('Membersihkan parameter auth setelah modal dibuka', () => {
  it('menyisakan parameter lain seperti ?checkout=1', () => {
    expect(
      hapusParameterAuth('/keranjang', '?checkout=1&auth=masuk&redirect=%2Fkeranjang')
    ).toBe('/keranjang?checkout=1')
  })

  it('kembali ke jalur bersih bila tidak ada parameter lain', () => {
    expect(hapusParameterAuth('/', '?auth=daftar')).toBe('/')
    expect(hapusParameterAuth('/katalog', '')).toBe('/katalog')
  })
})

describe('Pembukaan modal dari komponen lain', () => {
  it('tidak melempar galat di lingkungan tanpa window (SSR/test)', () => {
    expect(() => bukaModalAuth('masuk')).not.toThrow()
    expect(() => bukaModalAuth('daftar')).not.toThrow()
    expect(() => bukaModalAuth('lupa')).not.toThrow()
  })
})
