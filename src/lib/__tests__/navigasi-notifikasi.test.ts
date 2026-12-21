import { describe, expect, it } from 'vitest'
import {
  HREF_INBOX_NOTIFIKASI,
  HREF_INBOX_PESANAN,
  bolehTampilMenuNotifikasi,
  hrefLencanaNotifikasi,
  lencanaNotifikasiUntukHref,
  pelangganMemakaiInboxPesanan,
} from '@/lib/navigasiNotifikasi'

describe('Penempatan notifikasi di navigasi', () => {
  it('pelanggan tidak memiliki lonceng maupun lencana notifikasi', () => {
    expect(pelangganMemakaiInboxPesanan('CUSTOMER')).toBe(false)
    expect(bolehTampilMenuNotifikasi('CUSTOMER')).toBe(false)
    expect(hrefLencanaNotifikasi('CUSTOMER')).toBeNull()
  })

  it.each(['ADMIN_BIASA', 'ADMIN_UTAMA'])(
    '%s tidak lagi memiliki menu atau lencana notifikasi di Header',
    (peran) => {
      expect(bolehTampilMenuNotifikasi(peran)).toBe(false)
      expect(hrefLencanaNotifikasi(peran)).toBeNull()
    }
  )

  it('pengunjung tidak memiliki inbox notifikasi', () => {
    expect(bolehTampilMenuNotifikasi(null)).toBe(false)
    expect(hrefLencanaNotifikasi(undefined)).toBeNull()
    expect(lencanaNotifikasiUntukHref(null, HREF_INBOX_PESANAN, 3)).toBe('')
  })

  it('tidak ada lencana pada tautan mana pun untuk semua peran', () => {
    expect(lencanaNotifikasiUntukHref('CUSTOMER', HREF_INBOX_PESANAN, 3)).toBe('')
    expect(lencanaNotifikasiUntukHref('CUSTOMER', HREF_INBOX_NOTIFIKASI, 3)).toBe('')
    expect(lencanaNotifikasiUntukHref('CUSTOMER', '/katalog', 3)).toBe('')
    expect(lencanaNotifikasiUntukHref('ADMIN_UTAMA', HREF_INBOX_NOTIFIKASI, 120)).toBe('')
    expect(lencanaNotifikasiUntukHref('ADMIN_BIASA', HREF_INBOX_PESANAN, 4)).toBe('')
  })

  it('tidak menampilkan angka untuk nol atau nilai tidak valid', () => {
    expect(lencanaNotifikasiUntukHref('ADMIN_UTAMA', HREF_INBOX_NOTIFIKASI, 0)).toBe('')
    expect(lencanaNotifikasiUntukHref('ADMIN_UTAMA', HREF_INBOX_NOTIFIKASI, Number.NaN)).toBe('')
  })
})
