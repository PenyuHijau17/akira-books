import { describe, expect, it } from 'vitest'
import { daftarPeranAkunTerlihat } from '@/lib/notifikasiServer'

/**
 * Helper kompatibilitas daftar peran akun; panel notifikasi kini hanya
 * menampilkan kelompok Sistem Toko sehingga daftar akun tidak digunakan lagi.
 */
describe('Filter akun notifikasi per peran', () => {
  it('Admin Utama hanya melihat akun pelanggan', () => {
    const peran = daftarPeranAkunTerlihat('ADMIN_UTAMA')
    expect(peran).toEqual(['CUSTOMER'])
    expect(peran).not.toContain('ADMIN_BIASA')
    expect(peran).not.toContain('ADMIN_UTAMA')
  })

  it('Admin Biasa tetap melihat seluruh akun', () => {
    expect(daftarPeranAkunTerlihat('ADMIN_BIASA')).toEqual([
      'CUSTOMER',
      'ADMIN_BIASA',
      'ADMIN_UTAMA',
    ])
  })
})
