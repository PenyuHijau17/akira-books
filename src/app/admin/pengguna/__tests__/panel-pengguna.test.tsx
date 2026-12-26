import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import PanelPengguna from '@/app/admin/pengguna/PanelPengguna'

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
})
