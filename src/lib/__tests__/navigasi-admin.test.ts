import { describe, it, expect } from 'vitest'
import {
  MENU_ADMIN,
  MODUL_PENJUALAN,
  adalahRutePenjualan,
  badgeUntukModul,
  daftarMenuAdmin,
  daftarModulPenjualan,
  ringkasBadgeDashboard,
  statusQrisDariRespons,
  tautanSedangAktif,
} from '@/lib/navigasiAdmin'

describe('Navigasi admin ringkas (Header + hub Penjualan)', () => {
  it('menyediakan lima menu utama dan satu modul penjualan aktif', () => {
    expect(MENU_ADMIN).toHaveLength(5)
    expect(MODUL_PENJUALAN).toHaveLength(1)
    expect(MODUL_PENJUALAN.map((m) => m.href)).toEqual(['/admin/penjualan-offline'])
    expect(MODUL_PENJUALAN[0].label).toBe('Catat Penjualan')
    expect(MODUL_PENJUALAN[0].deskripsi).toMatch(/Offline.*Online/i)
    expect(MENU_ADMIN.map((m) => m.label)).toEqual([
      'Kelola Banner',
      'Data Master',
      'Laporan Keuangan',
      'Backup & Pemulihan',
      'Kelola Pengguna',
    ])
    // Menu Peringatan Notifikasi dihapus dari navigasi admin.
    expect(MENU_ADMIN.map((m) => m.href)).not.toContain('/admin/notifikasi')
    // Dashboard Admin dihapus; tautan /admin tidak lagi ada di menu.
    expect(MENU_ADMIN.map((m) => m.label)).not.toContain('Dashboard Admin')
    expect(MENU_ADMIN.map((m) => m.href)).not.toContain('/admin')
    // Pengelolaan buku dipindahkan ke katalog beranda (/); tautan lama tidak lagi di menu.
    expect(MENU_ADMIN.map((m) => m.href)).not.toContain('/admin/buku')
    // Hub Penjualan tidak lagi duplikat: sub-modulnya ada di bagian PENJUALAN.
    expect(MENU_ADMIN.map((m) => m.href)).not.toContain('/admin/penjualan')
  })

  it('menyembunyikan menu khusus Admin Utama dari Admin Biasa', () => {
    const biasa = daftarMenuAdmin('ADMIN_BIASA').map((m) => m.href)
    const utama = daftarMenuAdmin('ADMIN_UTAMA').map((m) => m.href)

    expect(biasa).toHaveLength(2)
    expect(biasa).toContain('/admin/banner')
    expect(biasa).toContain('/admin/master-data')
    expect(biasa).not.toContain('/admin/laporan')
    expect(biasa).not.toContain('/admin/backup')
    expect(biasa).not.toContain('/admin/pengguna')
    expect(utama).toHaveLength(5)
    expect(utama).toContain('/admin/master-data')
    expect(utama).toContain('/admin/laporan')
    expect(utama).toContain('/admin/backup')
    expect(utama).toContain('/admin/pengguna')

    expect(daftarModulPenjualan('ADMIN_BIASA').map((m) => m.href)).toEqual(['/admin/penjualan-offline'])
    expect(daftarModulPenjualan('ADMIN_UTAMA').map((m) => m.href)).toEqual(['/admin/penjualan-offline'])
    // Proses Pesanan dan QRIS Toko dinonaktifkan pada mode pencatatan offline.
    expect(daftarModulPenjualan('ADMIN_UTAMA').map((m) => m.href)).not.toContain('/admin/qris')
    expect(daftarModulPenjualan('ADMIN_UTAMA').map((m) => m.href)).not.toContain('/admin/pesanan')
    expect(daftarMenuAdmin('CUSTOMER')).toEqual([])
  })

  it('menyorot Penjualan pada hub dan seluruh sub-halamannya', () => {
    for (const jalur of [
      '/admin/penjualan',
      '/admin/pesanan',
      '/admin/pembayaran',
      '/admin/jadwal',
      '/admin/pembatalan',
      '/admin/refund',
      '/admin/penjualan-offline',
    ]) {
      expect(adalahRutePenjualan(jalur)).toBe(true)
      expect(tautanSedangAktif(jalur, '/admin/penjualan')).toBe(true)
      expect(tautanSedangAktif(jalur, '/admin/buku')).toBe(false)
    }

    expect(adalahRutePenjualan('/admin/qris')).toBe(false)
    expect(adalahRutePenjualan('/admin/buku')).toBe(false)
    expect(tautanSedangAktif('/admin/buku', '/admin')).toBe(false)
    expect(tautanSedangAktif('/admin', '/admin')).toBe(true)
    expect(tautanSedangAktif('/admin/buku', '/admin/buku')).toBe(true)
  })

  it('membuang modal/laba saat meringkas respons dashboard (GR-03)', () => {
    const ringkasan = ringkasBadgeDashboard({
      ringkasan: {
        pembayaranMenungguVerifikasi: 3,
        jadwalMingguTerdekat: 5,
        pembatalanRefundAktif: 2,
        costPrice: 999000,
        laba: 888000,
        daftarBuku: [{ title: 'Rahasia', costPrice: 123 }],
      },
      pintasan: [{ label: 'Laporan', costPrice: 456 }],
    })

    expect(ringkasan).toEqual({ pembayaran: 3, jadwal: 5, pembatalanRefund: 2 })
    expect(Object.keys(ringkasan).some((k) => /cost|laba/i.test(k))).toBe(false)
    expect(ringkasBadgeDashboard(null)).toEqual({
      pembayaran: 0,
      jadwal: 0,
      pembatalanRefund: 0,
    })
    expect(ringkasBadgeDashboard({ ringkasan: { pembayaranMenungguVerifikasi: -4 } }).pembayaran).toBe(0)
  })

  it('menentukan badge antrean dan status QRIS dengan aman', () => {
    const kosong = { pembayaran: 0, jadwal: 0, pembatalanRefund: 0 }
    const penuh = { pembayaran: 4, jadwal: 2, pembatalanRefund: 1 }

    expect(badgeUntukModul('/admin/pesanan', penuh, null)).toEqual({
      teks: '7 perlu diproses',
      variant: 'warning',
    })
    expect(badgeUntukModul('/admin/pesanan', kosong, null)).toEqual({
      teks: 'Antrean kosong',
      variant: 'success',
    })
    expect(badgeUntukModul('/admin/penjualan-offline', penuh, null)).toBeNull()
    expect(badgeUntukModul('/admin/pembayaran', penuh, null)).toBeNull()

    expect(statusQrisDariRespons({ aktif: { id: 'qris-1' } })).toBe('aktif')
    expect(statusQrisDariRespons({ aktif: null })).toBe('kosong')
    expect(badgeUntukModul('/admin/qris', kosong, 'terkunci')).toEqual({
      teks: 'Khusus Admin Utama',
      variant: 'neutral',
    })
    expect(badgeUntukModul('/admin/qris', kosong, 'aktif')?.variant).toBe('success')
  })
})
