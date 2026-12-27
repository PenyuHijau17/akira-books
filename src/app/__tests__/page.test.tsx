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
    // Urutan kotak sorotan: Judul Tersedia paling kiri, lalu Status Toko, lalu Jadwal Booth.
    const posisiJudul = html.indexOf('Judul Tersedia')
    const posisiStatus = html.indexOf('Status Toko')
    const posisiBooth = html.indexOf('Jadwal Booth')
    expect(posisiJudul).toBeGreaterThan(-1)
    expect(posisiStatus).toBeGreaterThan(posisiJudul)
    expect(posisiBooth).toBeGreaterThan(posisiStatus)
    // Kotak Judul Tersedia dapat diklik semua pengguna untuk menggulir ke katalog.
    expect(html).toContain('title="Lihat Katalog"')
    expect(html).toContain('aria-label="Lihat Katalog"')
    // Teks/tautan instruksi di dalam kotak sorotan sudah dihapus.
    expect(html).not.toContain('Lihat Katalog <span')
    expect(html).not.toContain('Ubah status toko <span')
    expect(html).not.toContain('underline decoration-[var(--accent-primary)]/40 underline-offset-4')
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

  it('menyambungkan banner dan kotak ringkasan toko tanpa sudut melengkung di pertemuan', () => {
    const html = renderToStaticMarkup(<Beranda />)
    expect(html).toContain(
      'class="grid grid-cols-1 divide-y divide-[var(--border-subtle)] overflow-hidden rounded-b-2xl rounded-t-none'
    )
    expect(html).not.toContain('mt-4 grid grid-cols-1 divide-y')
    // Banner bagian bawah dan container STATUS TOKO bagian atas dibuat siku.
    expect(html).toContain('rounded-t-lg rounded-b-none')
  })
})
