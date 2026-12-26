import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { TumpukanFabAdmin } from '@/components/admin/TumpukanFabAdmin'
import { daftarMenuAdmin } from '@/lib/navigasiAdmin'

function render(props: Partial<Parameters<typeof TumpukanFabAdmin>[0]> = {}) {
  return renderToStaticMarkup(
    <TumpukanFabAdmin
      panelTerbuka={false}
      onTogglePanel={() => {}}
      onTutupPanel={() => {}}
      pathname="/"
      menu={daftarMenuAdmin('ADMIN_UTAMA')}
      onPilihBanner={() => {}}
      onPilihMasterData={() => {}}
      onPilihBackup={() => {}}
      onCatatPenjualan={() => {}}
      onTambahBuku={() => {}}
      {...props}
    />
  )
}

describe('TumpukanFabAdmin', () => {
  it('menyusun FAB dari bawah ke atas: Menu Admin, Tambah Buku, Catat Penjualan', () => {
    const html = render()
    const posisiCatat = html.indexOf('aria-label="Catat Penjualan"')
    const posisiTambah = html.indexOf('aria-label="Tambah Buku"')
    const posisiMenu = html.indexOf('aria-label="Buka Menu Admin"')

    expect(posisiCatat).toBeGreaterThan(-1)
    expect(posisiTambah).toBeGreaterThan(-1)
    expect(posisiMenu).toBeGreaterThan(-1)
    // Urutan DOM atas → bawah: Catat Penjualan, Tambah Buku, Menu Admin.
    // Pada kolom flex, elemen terakhir berada paling bawah.
    expect(posisiCatat).toBeLessThan(posisiTambah)
    expect(posisiTambah).toBeLessThan(posisiMenu)
  })

  it('memakai ikon tanpa teks untuk Tambah Buku dan Catat Penjualan', () => {
    const html = render()
    expect(html).toContain('lucide-book-plus')
    expect(html).toContain('lucide-notebook-pen')
    expect(html).not.toContain('lucide-shopping-cart')
    expect(html).not.toContain('+ Tambah Buku Baru')
    expect(html).not.toContain('>Catat Penjualan<')
    expect(html).not.toContain('>Tambah Buku<')
  })

  it('Menu Admin tidak lagi memuat Catat Penjualan', () => {
    const html = render({ panelTerbuka: true })
    expect(html).toContain('Menu Admin')
    expect(html).toContain('Kelola Banner')
    expect(html).toContain('Data Master')
    expect(html).toContain('Laporan Keuangan')
    expect(html).toContain('Backup &amp; Pemulihan')
    expect(html).toContain('Kelola Pengguna')
    expect(html).toContain('lucide-database')
    expect(html).not.toContain('/admin/penjualan-offline')
    expect(html).not.toContain('>Catat Penjualan<')
    // Panel menempel tepat di atas FAB × Tutup (tanpa ruang kosong bekas FAB lain).
    expect(html).toContain('bottom-20')
    expect(html).not.toContain('bottom-52')
  })

  it('Tambah Buku adalah tombol aksi (bukan tautan /?tambah=1)', () => {
    const html = render()
    expect(html).not.toContain('href="/?tambah=1"')
    expect(html).toContain('aria-label="Tambah Buku"')
    expect(html).toContain('aria-haspopup="dialog"')
  })

  it('menyembunyikan FAB Catat Penjualan dan Tambah Buku saat panel Menu Admin terbuka', () => {
    const html = render({ panelTerbuka: true })
    expect(html).not.toContain('aria-label="Catat Penjualan"')
    expect(html).not.toContain('aria-label="Tambah Buku"')
    expect(html).toContain('aria-label="Tutup Menu Admin"')
    expect(html).toContain('role="dialog"')
  })
})
