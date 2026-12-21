import { describe, expect, it } from 'vitest'
import {
  butuhLogin,
  cookiePunyaSesi,
  halamanAutentikasi,
  tujuanSetelahLoginDariCookie,
} from '@/middleware'
import { tujuanPengalihanHalamanOnline } from '@/lib/fiturOnline'

// Unit test aturan redirect middleware auth (Tahap 14 — pembaruan UI).
// Memastikan pengguna yang sudah login tidak bisa membuka rute/modal auth,
// dan diarahkan ke beranda sesuai peran (GR-02).

describe('Middleware — halaman autentikasi', () => {
  it('mengenali seluruh rute auth publik', () => {
    expect(halamanAutentikasi('/login')).toBe(true)
    expect(halamanAutentikasi('/register')).toBe(true)
    expect(halamanAutentikasi('/forgot-password')).toBe(true)
    expect(halamanAutentikasi('/reset-password')).toBe(true)
    expect(halamanAutentikasi('/login/lama')).toBe(true)
  })

  it('tidak menandai halaman biasa sebagai rute auth', () => {
    expect(halamanAutentikasi('/katalog')).toBe(false)
    expect(halamanAutentikasi('/admin')).toBe(false)
    expect(halamanAutentikasi('/login-helper')).toBe(false)
  })

  it('tetap mewajibkan login pada halaman privat', () => {
    expect(butuhLogin('/keranjang')).toBe(true)
    expect(butuhLogin('/pesanan/123')).toBe(true)
    expect(butuhLogin('/admin/laporan')).toBe(true)
    expect(butuhLogin('/notifikasi')).toBe(false)
    expect(butuhLogin('/katalog')).toBe(false)
  })
})

describe('Middleware — tujuan setelah login', () => {
  it('mengarahkan admin ke /admin', () => {
    expect(tujuanSetelahLoginDariCookie('akira_session=x; userRole=ADMIN_UTAMA')).toBe('/admin')
    expect(tujuanSetelahLoginDariCookie('userRole=ADMIN_BIASA')).toBe('/admin')
  })

  it('mengarahkan pelanggan dan pengunjung ke /katalog', () => {
    expect(tujuanSetelahLoginDariCookie('akira_session=x; userRole=CUSTOMER')).toBe('/katalog')
    expect(tujuanSetelahLoginDariCookie('userRole=PENGUNGGUNG')).toBe('/katalog')
    expect(tujuanSetelahLoginDariCookie('')).toBe('/katalog')
  })
})

describe('Middleware — deteksi sesi', () => {
  it('hanya mendeteksi cookie sesi yang benar', () => {
    expect(cookiePunyaSesi('akira_session=token')).toBe(true)
    expect(cookiePunyaSesi('a=1; akira_session=token; b=2')).toBe(true)
    expect(cookiePunyaSesi('bukan_akira_session=token')).toBe(false)
    expect(cookiePunyaSesi('')).toBe(false)
  })
})

describe('Middleware — pengalihan halaman saat alur online nonaktif', () => {
  it('mengalihkan halaman pelanggan ke beranda', () => {
    expect(tujuanPengalihanHalamanOnline('/keranjang')).toBe('/')
    expect(tujuanPengalihanHalamanOnline('/checkout')).toBe('/')
    expect(tujuanPengalihanHalamanOnline('/pesanan')).toBe('/')
    expect(tujuanPengalihanHalamanOnline('/pesanan/order-1')).toBe('/')
  })

  it('mengalihkan halaman admin pesanan/QRIS ke dashboard admin', () => {
    expect(tujuanPengalihanHalamanOnline('/admin/pesanan')).toBe('/admin')
    expect(tujuanPengalihanHalamanOnline('/admin/qris')).toBe('/admin')
    expect(tujuanPengalihanHalamanOnline('/admin/refund')).toBe('/admin')
    expect(tujuanPengalihanHalamanOnline('/admin/jadwal')).toBe('/admin')
  })

  it('tidak mengalihkan halaman yang masih aktif', () => {
    expect(tujuanPengalihanHalamanOnline('/')).toBeNull()
    expect(tujuanPengalihanHalamanOnline('/katalog')).toBeNull()
    expect(tujuanPengalihanHalamanOnline('/katalog/buku-1')).toBeNull()
    expect(tujuanPengalihanHalamanOnline('/admin')).toBeNull()
    expect(tujuanPengalihanHalamanOnline('/admin/buku')).toBeNull()
    expect(tujuanPengalihanHalamanOnline('/admin/penjualan-offline')).toBeNull()
    expect(tujuanPengalihanHalamanOnline('/admin/laporan')).toBeNull()
  })
})
