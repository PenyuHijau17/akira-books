import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import PanelPengguna, {
  KELAS_GRID_PENGGUNA,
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
    // Tab default saat halaman dibuka adalah Pelanggan.
    expect(html).toContain('Daftar Pelanggan')
    expect(html).not.toContain('Daftar Admin')
    // Keterangan lama di samping judul daftar sudah dihapus.
    expect(html).not.toContain('Akun baru dibuat melalui halaman pendaftaran publik.')
    expect(html).not.toContain('Filter peran')
    expect(html).not.toContain('Pencarian dan Filter')
  })

  it('memindahkan 3 kotak statistik terpisah dan blok verifikasi ke dalam container Kelola Pengguna', () => {
    const html = renderToStaticMarkup(<PanelPengguna />)
    expect(html).toContain('aria-label="Kelola Pengguna"')
    expect(html).toContain('aria-label="Statistik dan verifikasi pengguna"')
    expect(html.match(/<section/g)?.length).toBe(1)
    const indeksStatistik = html.indexOf('Total Akun Terkelola')
    const indeksVerifikasi = html.indexOf('Verifikasi Tindakan Sensitif')
    const indeksDaftar = html.indexOf('Daftar Pelanggan')
    expect(indeksStatistik).toBeGreaterThanOrEqual(0)
    expect(indeksVerifikasi).toBeGreaterThan(indeksStatistik)
    expect(indeksDaftar).toBeGreaterThan(indeksVerifikasi)
    expect(html).toContain('Kata Sandi Admin Utama')
    // Tiga kotak statistik ringkas berjejer 3 kolom, tinggi mengikuti isi
    // (tanpa aspect-square / tinggi paksa), masing-masing berdiri sendiri.
    const blokStatistik = html.slice(
      html.indexOf('aria-label="Statistik dan verifikasi pengguna"'),
      html.indexOf('aria-label="Verifikasi tindakan sensitif"')
    )
    expect(blokStatistik.match(/<dl class="m-0">/g)?.length).toBe(3)
    expect(blokStatistik).toContain('grid-cols-3')
    expect(blokStatistik).not.toContain('aspect-square')
    expect(blokStatistik).toContain('px-3 py-2.5')
    // Kotak verifikasi berada di bawah statistik di dalam kontainer yang sama.
    expect(html).toContain('aria-label="Verifikasi tindakan sensitif"')
  })

  it('menempatkan judul Kelola Pengguna beserta ikon ? di dalam kontainer halaman', () => {
    const html = renderToStaticMarkup(<PanelPengguna />)
    const dalamSection = html.slice(html.indexOf('<section'))
    expect(dalamSection).toContain('Kelola Pengguna')
    expect(dalamSection).toContain(
      'aria-label="Penjelasan halaman Kelola Pengguna"'
    )
    // Judul berada sebelum statistik di dalam kartu yang sama.
    expect(dalamSection.indexOf('Kelola Pengguna')).toBeLessThan(
      dalamSection.indexOf('Total Akun Terkelola')
    )
    expect(html).not.toContain('max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]')
  })

  it('menampilkan daftar akun sebagai grid kartu ringkas beberapa kolom', () => {
    const html = renderToStaticMarkup(<PanelPengguna />)
    expect(KELAS_GRID_PENGGUNA).toContain('grid')
    expect(KELAS_GRID_PENGGUNA).toContain('sm:grid-cols-2')
    expect(KELAS_GRID_PENGGUNA).toContain('xl:grid-cols-3')
    // Daftar tidak lagi dibatasi satu kolom sempit.
    expect(html).not.toContain('max-w-3xl gap-1.5')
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
