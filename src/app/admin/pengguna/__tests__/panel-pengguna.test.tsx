import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import PanelPengguna, {
  TEKS_BANTUAN_KELOLA_PENGGUNA,
} from '@/app/admin/pengguna/PanelPengguna'

describe('Panel Kelola Pengguna', () => {
  it('tidak merender tombol Muat Ulang dan memakai header standar', () => {
    const html = renderToStaticMarkup(<PanelPengguna />)
    expect(html).toContain('Kelola Pengguna')
    expect(html).not.toContain('Muat Ulang')
    expect(html).toContain('<header')
  })

  it('menampilkan kotak verifikasi tindakan sensitif yang mencolok', () => {
    const html = renderToStaticMarkup(<PanelPengguna />)
    expect(html).toContain('Verifikasi Tindakan Sensitif')
    expect(html).toContain('Kata Sandi Admin Utama')
    expect(html).toContain('--status-warning-border')
    expect(html).toContain('--status-warning-bg')
    expect(html).toContain('lucide-shield-alert')
  })

  it('menggabungkan pencarian, tab Admin/Pelanggan, dan daftar dalam satu kartu', () => {
    const html = renderToStaticMarkup(<PanelPengguna />)
    // Label "Cari nama atau email" dihapus dari tampilan; diganti ikon cari di dalam input.
    expect(html).not.toContain('>Cari nama atau email<')
    expect(html).toContain('placeholder="Misalnya: Ana atau @email.com"')
    expect(html).toContain('lucide-search')
    expect(html).toContain('role="tablist"')
    expect(html).toContain('id="tab-pengguna-admin"')
    expect(html).toContain('id="tab-pengguna-pelanggan"')
    expect(html).toContain('id="panel-pengguna"')
    expect(html).toContain('Daftar Admin')
    expect(html).not.toContain('Filter peran')
    expect(html).not.toContain('Pencarian dan Filter')
  })

  it('menggabungkan 3 kartu statistik dan blok verifikasi tindakan sensitif dalam satu kontainer', () => {
    const html = renderToStaticMarkup(<PanelPengguna />)
    expect(html).toContain('aria-label="Statistik dan verifikasi pengguna"')
    expect(html.match(/<section/g)?.length).toBe(2)
    const indeksStatistik = html.indexOf('Total Akun Terkelola')
    const indeksVerifikasi = html.indexOf('Verifikasi Tindakan Sensitif')
    const indeksDaftar = html.indexOf('aria-label="Daftar pengguna"')
    expect(indeksStatistik).toBeGreaterThanOrEqual(0)
    expect(indeksVerifikasi).toBeGreaterThan(indeksStatistik)
    expect(indeksDaftar).toBeGreaterThan(indeksVerifikasi)
    expect(html).toContain('Kata Sandi Admin Utama')
  })

  it('memindahkan keterangan halaman ke ikon ? di samping judul yang menampilkan teks saat diklik', () => {
    const html = renderToStaticMarkup(<PanelPengguna />)
    expect(html).toContain('aria-label="Penjelasan halaman Kelola Pengguna"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('aria-controls="bantuan-kelola-pengguna"')
    expect(html).toContain('>?</button>')
    // Teks keterangan tidak lagi tampil langsung di bawah judul sebelum ikon diklik.
    expect(html).not.toContain('Akun Admin Utama tidak ditampilkan di sini')
    expect(TEKS_BANTUAN_KELOLA_PENGGUNA).toBe(
      'Kelola akun staf dan pelanggan toko, atur peran, dan status keaktifan. Akun Admin Utama tidak ditampilkan di sini dan hanya Admin Utama yang dapat membuka halaman ini.'
    )
  })
})
