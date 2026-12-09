import { describe, expect, it } from 'vitest'
import {
  BATAS_BANNER_AKTIF,
  BATAS_PENGAJUAN_BANNER,
  batasPengajuanMenunggu,
  bolehTerbitLangsung,
  pesanBannerDitolak,
  statusPenerbitanBanner,
} from '../bannerStatus'

describe('bannerStatus — penerbitan banner per peran', () => {
  it('Admin Utama langsung menerbitkan banner berstatus ACTIVE', () => {
    expect(statusPenerbitanBanner('ADMIN_UTAMA')).toBe('ACTIVE')
    expect(bolehTerbitLangsung('ADMIN_UTAMA')).toBe(true)
  })

  it('Admin Biasa tetap mengajukan banner berstatus PENDING', () => {
    expect(statusPenerbitanBanner('ADMIN_BIASA')).toBe('PENDING')
    expect(bolehTerbitLangsung('ADMIN_BIASA')).toBe(false)
  })

  it('peran tidak dikenal diperlakukan sebagai pengajuan PENDING', () => {
    expect(statusPenerbitanBanner(null)).toBe('PENDING')
    expect(statusPenerbitanBanner(undefined)).toBe('PENDING')
    expect(statusPenerbitanBanner('CUSTOMER')).toBe('PENDING')
  })

  it('kuota pengajuan Menunggu hanya berlaku untuk Admin Biasa', () => {
    expect(batasPengajuanMenunggu('ADMIN_BIASA')).toBe(BATAS_PENGAJUAN_BANNER)
    expect(BATAS_PENGAJUAN_BANNER).toBe(3)
    expect(batasPengajuanMenunggu('ADMIN_UTAMA')).toBeNull()
  })

  it('kuota banner aktif tetap 7 untuk semua peran', () => {
    expect(BATAS_BANNER_AKTIF).toBe(7)
  })
})

describe('bannerStatus — pesan penolakan', () => {
  it('memuat judul banner dan alasan penolakan', () => {
    const pesan = pesanBannerDitolak('Promo Akhir Tahun', 'Gambar buram')
    expect(pesan).toContain('Promo Akhir Tahun')
    expect(pesan).toContain('Gambar buram')
    expect(pesan).toContain('ditolak Admin Utama')
    expect(pesan).toContain('ajukan ulang')
  })

  it('memakai fallback judul dan alasan yang aman', () => {
    const pesan = pesanBannerDitolak(null, '   ')
    expect(pesan).toContain('Tanpa judul')
    expect(pesan).toContain('Tidak ada alasan')
  })

  it('memangkas spasi berlebih pada judul dan alasan', () => {
    const pesan = pesanBannerDitolak('  Judul  ', '  alasan  ')
    expect(pesan).toContain('"Judul"')
    expect(pesan).toContain('Alasan: alasan.')
  })
})
