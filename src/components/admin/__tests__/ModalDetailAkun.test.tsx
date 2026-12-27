import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ModalDetailAkun } from '@/components/admin/ModalDetailAkun'

const akunContoh = {
  id: 'u-1',
  nama: 'Ani Lestari',
  email: 'ani@example.com',
  avatarUrl: null,
  whatsapp: '081234567890',
  peran: 'CUSTOMER' as const,
  isActive: true,
  tanggalDaftar: '2026-01-02T03:00:00.000Z',
  jumlahPesanan: 3,
  totalPengeluaran: 350_000,
}

describe('ModalDetailAkun', () => {
  it('tidak merender dialog saat terbuka=false', () => {
    const html = renderToStaticMarkup(
      <ModalDetailAkun terbuka={false} akun={akunContoh} onTutup={() => {}} />
    )
    expect(html).toBe('')
  })

  it('menampilkan identitas, kotak ringkasan, detail akun, dan tombol kelola', () => {
    const html = renderToStaticMarkup(
      <ModalDetailAkun
        terbuka
        akun={akunContoh}
        onTutup={() => {}}
        kataSandi="rahasia"
      />
    )

    expect(html).toContain('role="dialog"')
    expect(html).toContain('aria-label="Detail Akun — Ani Lestari"')
    // Identitas di header.
    expect(html).toContain('Ani Lestari')
    expect(html).toContain('ani@example.com')
    expect(html).toContain('Pelanggan')
    expect(html).toContain('Aktif')
    // Kotak model informasi.
    expect(html).toContain('Transaksi')
    expect(html).toContain('Unit')
    expect(html).toContain('Total Pembelian')
    expect(html).toContain('350.000')
    // Detail akun dari Kelola Pengguna.
    expect(html).toContain('Nama Lengkap')
    expect(html).toContain('Nomor WhatsApp')
    expect(html).toContain('081234567890')
    expect(html).toContain('Peran')
    expect(html).toContain('Status Akun')
    expect(html).toContain('Tanggal Daftar')
    // Tombol pengelolaan di footer.
    expect(html).toContain('Ubah Peran')
    expect(html).toContain('Nonaktifkan')
    // Kata sandi terkontrol dari halaman induk tidak dirender ulang sebagai input.
    expect(html).not.toContain('Kata Sandi Admin Utama</label>')
  })

  it('menampilkan input kata sandi sendiri saat kataSandi tidak dikontrol induk', () => {
    const html = renderToStaticMarkup(
      <ModalDetailAkun terbuka akun={akunContoh} onTutup={() => {}} />
    )
    expect(html).toContain('Kata Sandi Admin Utama')
    expect(html).toContain('Wajib untuk mengubah peran atau status akun.')
  })

  it('menampilkan tombol Aktifkan untuk akun nonaktif dan menyembunyikan kelola untuk Admin Utama', () => {
    const htmlNonaktif = renderToStaticMarkup(
      <ModalDetailAkun
        terbuka
        akun={{ ...akunContoh, isActive: false }}
        onTutup={() => {}}
        kataSandi="x"
      />
    )
    expect(htmlNonaktif).toContain('aria-label="Aktifkan akun Ani Lestari"')
    expect(htmlNonaktif).toContain('>Aktifkan<')
    expect(htmlNonaktif).toContain('Nonaktif')

    const htmlAdminUtama = renderToStaticMarkup(
      <ModalDetailAkun
        terbuka
        akun={{ ...akunContoh, peran: 'ADMIN_UTAMA' }}
        onTutup={() => {}}
        kataSandi="x"
      />
    )
    expect(htmlAdminUtama).not.toContain('Ubah Peran')
    expect(htmlAdminUtama).toContain('>Tutup<')
  })
})
