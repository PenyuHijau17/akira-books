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
  it('pelanggan memakai halaman Pesanan, tanpa menu Notifikasi terpisah', () => {
    expect(pelangganMemakaiInboxPesanan('CUSTOMER')).toBe(true)
    expect(bolehTampilMenuNotifikasi('CUSTOMER')).toBe(false)
    expect(hrefLencanaNotifikasi('CUSTOMER')).toBe(HREF_INBOX_PESANAN)
  })

  it.each(['ADMIN_BIASA', 'ADMIN_UTAMA'])(
    '%s tetap memakai inbox notifikasi terpisah',
    (peran) => {
      expect(bolehTampilMenuNotifikasi(peran)).toBe(true)
      expect(hrefLencanaNotifikasi(peran)).toBe(HREF_INBOX_NOTIFIKASI)
    }
  )

  it('pengunjung tidak memiliki inbox notifikasi', () => {
    expect(bolehTampilMenuNotifikasi(null)).toBe(false)
    expect(hrefLencanaNotifikasi(undefined)).toBeNull()
    expect(lencanaNotifikasiUntukHref(null, HREF_INBOX_PESANAN, 3)).toBe('')
  })

  it('lencana pelanggan hanya menempel pada Pesanan', () => {
    expect(lencanaNotifikasiUntukHref('CUSTOMER', HREF_INBOX_PESANAN, 3)).toBe('3')
    expect(lencanaNotifikasiUntukHref('CUSTOMER', HREF_INBOX_NOTIFIKASI, 3)).toBe('')
    expect(lencanaNotifikasiUntukHref('CUSTOMER', '/keranjang', 3)).toBe('')
  })

  it('lencana admin hanya menempel pada Notifikasi dan dibatasi 99+', () => {
    expect(lencanaNotifikasiUntukHref('ADMIN_UTAMA', HREF_INBOX_NOTIFIKASI, 120)).toBe('99+')
    expect(lencanaNotifikasiUntukHref('ADMIN_BIASA', HREF_INBOX_PESANAN, 4)).toBe('')
  })

  it('tidak menampilkan angka untuk nol atau nilai tidak valid', () => {
    expect(lencanaNotifikasiUntukHref('CUSTOMER', HREF_INBOX_PESANAN, 0)).toBe('')
    expect(lencanaNotifikasiUntukHref('CUSTOMER', HREF_INBOX_PESANAN, Number.NaN)).toBe('')
  })
})
