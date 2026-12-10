import { describe, expect, it } from 'vitest'
import { daftarPeranAkunTerlihat } from '@/lib/notifikasiServer'

/**
 * Panel notifikasi Admin menampilkan kartu per akun. Admin Utama hanya perlu
 * memantau pelanggan + Sistem Toko, sedangkan notifikasi akun admin lain tetap
 * berada di akun masing-masing agar tidak tampil ganda (GR-02).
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
