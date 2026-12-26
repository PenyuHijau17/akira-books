import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import Beranda from '@/app/page'

describe('Beranda gabungan (hero + katalog)', () => {
  it('menampilkan hero banner utama, status toko, informasi booth, tanpa tombol Jelajahi Katalog Buku', () => {
    const html = renderToStaticMarkup(<Beranda />)

    expect(html).toContain('Toko Buku Independen')
    expect(html).toContain('Buku pilihan untuk dibawa pulang')
    expect(html).toContain('Minggu pagi.')
    expect(html).toContain('Pembelian langsung di booth')
    expect(html).toContain('aria-label="Banner promosi"')
    expect(html).not.toContain('Jelajahi Katalog Buku')
    expect(html).toContain('Status Toko')
    expect(html).toContain('Jadwal Booth')
    expect(html).toContain('Setiap Minggu pagi')
    expect(html).toContain('Judul Tersedia')
    // Tombol Kelola Data Master dipindahkan ke panel Menu Admin.
    expect(html).not.toContain('Kelola Data Master')
  })

  it('menyertakan bagian katalog ringkas: pencarian dengan tombol Cari dan satu tombol Filter', () => {
    const html = renderToStaticMarkup(<Beranda />)

    expect(html).toContain('id="katalog"')
    expect(html).toContain('Katalog Buku')
    // Deskripsi panjang di bawah judul Katalog Buku sudah dihapus.
    expect(html).not.toContain('Cari dan filter koleksi buku Akira Books')
    expect(html).toContain('Cari judul, penulis, atau kode buku')
    expect(html).toContain('>Cari</button>')
    expect(html).not.toContain('>Bersihkan</button>')
    // Filter dipindahkan ke satu tombol pembuka pop-up; select tidak lagi tampil langsung.
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).toContain('>Filter</span>')
    expect(html).not.toContain('aria-label="Filter kategori"')
    expect(html).not.toContain('aria-label="Filter penulis"')
    expect(html).not.toContain('aria-label="Filter penerbit"')
    expect(html).not.toContain('aria-label="Urutkan buku"')
    // Tombol + Tambah Buku Baru dipindah menjadi FAB di Header.
    expect(html).not.toContain('+ Tambah Buku Baru')
  })

  it('menempelkan kotak ringkasan toko tepat di bawah banner tanpa jarak atas berlebih', () => {
    const html = renderToStaticMarkup(<Beranda />)
    expect(html).toContain(
      'class="grid grid-cols-1 divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl'
    )
    expect(html).not.toContain('mt-4 grid grid-cols-1 divide-y')
  })
})
