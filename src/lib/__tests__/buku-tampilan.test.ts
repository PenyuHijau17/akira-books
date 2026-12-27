import { describe, expect, it } from 'vitest'
import {
  KOLOM_TABEL_BUKU_ADMIN,
  TEKS_TANPA_SAMPUL,
  labelStatusBuku,
  sumberSampulBuku,
  statusBukuOtomatis,
  varianStatusBuku,
} from '../bukuTampilan'

describe('Status turunan buku — stok 0 otomatis Nonaktif', () => {
  it('menetapkan NONAKTIF saat stok habis', () => {
    expect(statusBukuOtomatis('TERSEDIA', 0)).toBe('NONAKTIF')
    expect(statusBukuOtomatis('SEDANG_DIPESAN', 0)).toBe('NONAKTIF')
    expect(statusBukuOtomatis('NONAKTIF', 0)).toBe('NONAKTIF')
    expect(labelStatusBuku('TERSEDIA', 0)).toBe('Nonaktif')
    expect(varianStatusBuku('TERSEDIA', 0)).toBe('danger')
  })

  it('tidak lagi mengenal status TERJUAL; data lama disanitasi dari stok', () => {
    expect(statusBukuOtomatis('TERJUAL', 0)).toBe('NONAKTIF')
    expect(statusBukuOtomatis('TERJUAL', 5)).toBe('TERSEDIA')
    expect(labelStatusBuku('TERJUAL', 5)).toBe('Tersedia')
  })

  it('mempertahankan NONAKTIF walaupun stok diisi kembali', () => {
    expect(statusBukuOtomatis('NONAKTIF', 0)).toBe('NONAKTIF')
    expect(statusBukuOtomatis('NONAKTIF', 7)).toBe('NONAKTIF')
    expect(labelStatusBuku('NONAKTIF', 7)).toBe('Nonaktif')
  })

  it('tidak mengubah SEDANG_DIPESAN selama stok total masih ada', () => {
    expect(statusBukuOtomatis('SEDANG_DIPESAN', 4)).toBe('SEDANG_DIPESAN')
    expect(labelStatusBuku('SEDANG_DIPESAN', 4)).toBe('Sedang Dipesan')
    expect(varianStatusBuku('SEDANG_DIPESAN', 4)).toBe('warning')
  })

  it('aman untuk status tidak dikenal dan stok bukan angka', () => {
    expect(statusBukuOtomatis(undefined, 2)).toBe('TERSEDIA')
    expect(statusBukuOtomatis('TERSEDIA', undefined)).toBe('NONAKTIF')
    expect(statusBukuOtomatis('TERSEDIA', 'bukan-angka')).toBe('NONAKTIF')
  })

  it('varian badge mengikuti status otomatis', () => {
    expect(varianStatusBuku('TERSEDIA', 0)).toBe('danger')
    expect(varianStatusBuku('TERSEDIA', 3)).toBe('success')
  })
})

describe('Tampilan tabel daftar buku admin', () => {
  it('memakai kolom Judul & Penulis, bukan Judul saja', () => {
    expect(KOLOM_TABEL_BUKU_ADMIN).toContain('Judul & Penulis')
    expect(KOLOM_TABEL_BUKU_ADMIN).not.toContain('Judul')
  })

  it('memilih sampul tersimpan dan menerima coverUrl sebagai cadangan', () => {
    expect(sumberSampulBuku({ imageUrl: '/api/media/sampul/a.jpg' })).toBe('/api/media/sampul/a.jpg')
    expect(sumberSampulBuku({ imageUrl: '', coverUrl: '/cover-b.jpg' })).toBe('/cover-b.jpg')
    expect(sumberSampulBuku(null)).toBe('')
  })

  it('menyediakan teks fallback saat sampul kosong', () => {
    expect(TEKS_TANPA_SAMPUL).toBe('Belum ada sampul')
    expect(sumberSampulBuku({ imageUrl: '   ', coverUrl: null })).toBe('')
  })

  it('tidak pernah memuat data modal atau laba (GR-03)', () => {
    const payload = JSON.stringify({
      kolom: KOLOM_TABEL_BUKU_ADMIN,
      status: statusBukuOtomatis('TERSEDIA', 0),
      label: labelStatusBuku('TERSEDIA', 0),
      varian: varianStatusBuku('TERSEDIA', 0),
      sampul: sumberSampulBuku({ imageUrl: '/cover.jpg' }),
    })
    expect(payload).not.toContain('costPrice')
    expect(payload).not.toContain('modal')
    expect(payload).not.toContain('laba')
  })
})
