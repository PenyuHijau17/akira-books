import { describe, expect, it } from 'vitest'
import {
  CONTOH_ALASAN_TUTUP,
  PANJANG_MAKSIMAL_ALASAN_TUTUP,
  bannerTokoLibur,
  bersihkanAlasanTutup,
  labelTombolStatusToko,
  pesanHasilStatusToko,
  validasiAlasanTutup,
} from '@/lib/statusToko'

describe('Status Toko — alasan tutup toko wajib', () => {
  it('menolak alasan kosong', () => {
    const hasil = validasiAlasanTutup('')
    expect(hasil.valid).toBe(false)
    expect(hasil.pesan).toBe('Alasan tutup toko wajib diisi')
  })

  it('menolak alasan yang hanya berisi spasi', () => {
    const hasil = validasiAlasanTutup('   \n  ')
    expect(hasil.valid).toBe(false)
    expect(hasil.alasan).toBe('')
  })

  it('menolak nilai yang bukan string', () => {
    expect(validasiAlasanTutup(null).valid).toBe(false)
    expect(validasiAlasanTutup(undefined).valid).toBe(false)
    expect(validasiAlasanTutup(123).valid).toBe(false)
    expect(bersihkanAlasanTutup({ alasan: 'x' })).toBe('')
  })

  it('membersihkan spasi di tepi alasan', () => {
    const hasil = validasiAlasanTutup('  Lapak CFD tutup karena hujan  ')
    expect(hasil.valid).toBe(true)
    expect(hasil.alasan).toBe('Lapak CFD tutup karena hujan')
  })

  it('menerima contoh alasan yang disarankan pada form', () => {
    const hasil = validasiAlasanTutup(CONTOH_ALASAN_TUTUP)
    expect(hasil.valid).toBe(true)
    expect(hasil.alasan).toBe(CONTOH_ALASAN_TUTUP)
    expect(hasil.alasan).toContain('hujan')
  })

  it('menolak alasan melebihi batas panjang', () => {
    const hasil = validasiAlasanTutup('a'.repeat(PANJANG_MAKSIMAL_ALASAN_TUTUP + 1))
    expect(hasil.valid).toBe(false)
    expect(hasil.pesan).toContain(`${PANJANG_MAKSIMAL_ALASAN_TUTUP} karakter`)
  })

  it('menerima alasan tepat pada batas panjang', () => {
    expect(validasiAlasanTutup('a'.repeat(PANJANG_MAKSIMAL_ALASAN_TUTUP)).valid).toBe(true)
  })
})

describe('Status Toko — label aksi', () => {
  it('memakai label Tutup Toko saat toko buka', () => {
    expect(labelTombolStatusToko(true)).toBe('Tutup Toko')
    expect(labelTombolStatusToko(true)).not.toContain('Libur')
  })

  it('memakai label Buka Toko Kembali saat toko tutup', () => {
    expect(labelTombolStatusToko(false)).toBe('Buka Toko Kembali')
  })

  it('pesan hasil aksi sesuai aksi Admin Utama', () => {
    expect(pesanHasilStatusToko(false)).toBe('Toko ditutup')
    expect(pesanHasilStatusToko(true)).toBe('Toko dibuka kembali')
  })
})

describe('Status Toko — banner beranda', () => {
  it('tidak tampil saat status belum dimuat', () => {
    expect(bannerTokoLibur(null)).toBeNull()
  })

  it('tidak tampil saat toko buka meski ada alasan lama', () => {
    expect(
      bannerTokoLibur({
        isOpen: true,
        activeClosureReason: 'Alasan lama',
      })
    ).toBeNull()
  })

  it('menampilkan pemberitahuan dan alasan Admin Utama saat toko tutup', () => {
    const banner = bannerTokoLibur({
      isOpen: false,
      activeClosureReason: '  Lapak CFD diliburkan karena hujan  ',
    })

    expect(banner).not.toBeNull()
    expect(banner?.judul).toBe('Toko sedang tutup')
    expect(banner?.deskripsi).toContain('Toko libur sementara')
    expect(banner?.deskripsi).toContain('Alasan dari Admin Utama')
    expect(banner?.deskripsi).toContain('Lapak CFD diliburkan karena hujan')
    expect(banner?.deskripsi).not.toContain('  Lapak')
  })

  it('tetap memberi pemberitahuan saat alasan tidak tersedia', () => {
    const banner = bannerTokoLibur({ isOpen: false, activeClosureReason: null })
    expect(banner?.judul).toBe('Toko sedang tutup')
    expect(banner?.deskripsi).toContain('Silakan cek kembali nanti')
  })

  it('tidak membocorkan data modal/keuntungan (GR-03)', () => {
    const banner = bannerTokoLibur({
      isOpen: false,
      activeClosureReason: 'Lapak CFD diliburkan karena hujan',
    })
    const teks = JSON.stringify(banner).toLowerCase()
    expect(teks).not.toContain('modal')
    expect(teks).not.toContain('laba')
    expect(teks).not.toContain('costprice')
  })
})
