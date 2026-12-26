import { describe, expect, it } from 'vitest'
import {
  RUTE_BELANJA_PELANGGAN,
  adminDilarangBelanja,
  adalahRuteBelanjaPelanggan,
  aturanHubungiToko,
  bolehTampilAksiBelanja,
  tautanNavigasiUntukPeran,
} from '@/lib/aksesBelanja'

const peranAdmin = ['ADMIN_UTAMA', 'ADMIN_BIASA']

describe('Akses belanja pelanggan — peran', () => {
  it.each(peranAdmin)('%s dilarang memakai fitur belanja', (peran) => {
    expect(adminDilarangBelanja(peran)).toBe(true)
  })

  it.each(['CUSTOMER', 'PENGUNGGUNG', null, undefined])(
    '%s tidak dikenai pembatasan belanja',
    (peran) => {
      expect(adminDilarangBelanja(peran)).toBe(false)
    }
  )
})

describe('Navigasi Header', () => {
  it.each(peranAdmin)('%s hanya melihat Akun tanpa tombol Katalog', (peran) => {
    const menu = tautanNavigasiUntukPeran(peran)
    expect(menu.map((tautan) => tautan.label)).toEqual(['Akun'])
    expect(menu.some((tautan) => tautan.label === 'Katalog')).toBe(false)
    expect(menu.some((tautan) => tautan.href === '/keranjang')).toBe(false)
    expect(menu.some((tautan) => tautan.href === '/pesanan')).toBe(false)
    expect(menu.some((tautan) => tautan.href === '/ditandai')).toBe(false)
  })

  it('menyembunyikan tautan belanja saat sesi masih dimuat', () => {
    const menu = tautanNavigasiUntukPeran(undefined, true)
    expect(menu.map((tautan) => tautan.label)).toEqual(['Akun'])
  })

  it('Customer hanya melihat Akun pada mode katalog publik', () => {
    const label = tautanNavigasiUntukPeran('CUSTOMER').map((tautan) => tautan.label)
    expect(label).toEqual(['Akun'])
    expect(label).not.toContain('Katalog')
    expect(label).not.toContain('Keranjang')
    expect(label).not.toContain('Pesanan')
  })

  it('Pengunjung melihat jumlah tautan yang sama tanpa alur online', () => {
    expect(tautanNavigasiUntukPeran(null)).toHaveLength(1)
  })

  it('tidak ada tautan Katalog di navbar karena katalog menyatu di beranda (/)', () => {
    const menu = tautanNavigasiUntukPeran(null)
    expect(menu.find((tautan) => tautan.label === 'Katalog')).toBeUndefined()
  })

  it('Daftar navigasi tidak mengandung data sensitif (GR-03)', () => {
    const teks = JSON.stringify(tautanNavigasiUntukPeran('ADMIN_BIASA')).toLowerCase()
    expect(teks).not.toContain('modal')
    expect(teks).not.toContain('laba')
    expect(teks).not.toContain('costprice')
  })
})

describe('Tombol aksi di katalog dan detail buku', () => {
  it('tidak tampil untuk admin', () => {
    expect(bolehTampilAksiBelanja('ADMIN_UTAMA', false)).toBe(false)
    expect(bolehTampilAksiBelanja('ADMIN_BIASA', false)).toBe(false)
  })

  it('tidak tampil selama sesi masih dimuat', () => {
    expect(bolehTampilAksiBelanja('CUSTOMER', true)).toBe(false)
    expect(bolehTampilAksiBelanja(null, true)).toBe(false)
  })

  it('tampil untuk Customer dan Pengunjung setelah sesi diketahui', () => {
    expect(bolehTampilAksiBelanja('CUSTOMER', false)).toBe(true)
    expect(bolehTampilAksiBelanja(null, false)).toBe(true)
  })
})

describe('Aturan tombol Hubungi Toko', () => {
  it('Admin Utama tidak melihat tombol', () => {
    expect(aturanHubungiToko('ADMIN_UTAMA', true)).toEqual({
      tampilkan: false,
      nonaktif: true,
      alasan: null,
    })
    expect(aturanHubungiToko('ADMIN_UTAMA', false).tampilkan).toBe(false)
  })

  it('nonaktif saat toko tutup untuk pengunjung/pelanggan/Admin Biasa', () => {
    for (const peran of ['CUSTOMER', 'PENGUNGGUNG', 'ADMIN_BIASA', null, undefined]) {
      const aturan = aturanHubungiToko(peran, false)
      expect(aturan.tampilkan).toBe(true)
      expect(aturan.nonaktif).toBe(true)
      expect(aturan.alasan).toBe('Toko sedang tutup')
    }
  })

  it('aktif saat toko buka atau status belum diketahui', () => {
    expect(aturanHubungiToko('CUSTOMER', true)).toEqual({
      tampilkan: true,
      nonaktif: false,
      alasan: null,
    })
    expect(aturanHubungiToko(null, null).nonaktif).toBe(false)
    expect(aturanHubungiToko(null, undefined).nonaktif).toBe(false)
  })
})

describe('Rute belanja yang dialihkan', () => {
  it.each([...RUTE_BELANJA_PELANGGAN])('mengenali %s', (rute) => {
    expect(adalahRuteBelanjaPelanggan(rute)).toBe(true)
  })

  it('mengenali sub-halaman dan trailing slash', () => {
    expect(adalahRuteBelanjaPelanggan('/pesanan/order-1')).toBe(true)
    expect(adalahRuteBelanjaPelanggan('/keranjang/')).toBe(true)
  })

  it('tidak mengalahkan rute admin dan katalog', () => {
    expect(adalahRuteBelanjaPelanggan('/admin')).toBe(false)
    expect(adalahRuteBelanjaPelanggan('/admin/pesanan')).toBe(false)
    expect(adalahRuteBelanjaPelanggan('/katalog')).toBe(false)
    expect(adalahRuteBelanjaPelanggan('/')).toBe(false)
  })
})
