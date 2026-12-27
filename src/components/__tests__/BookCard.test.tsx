import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { BookCard, type BukuKartu } from '@/components/BookCard'

const bukuContoh: BukuKartu = {
  id: 'b-1',
  code: 'BK-0001',
  title: 'Janji di Ujung Senja',
  author: 'Nadia Rahma',
  sellingPrice: 89_000,
  stockTotal: 4,
  status: 'TERSEDIA',
  kategoriList: ['Novel'],
}

describe('BookCard', () => {
  it('merender gradasi overlay kartu sebagai inline style yang konsisten di production', () => {
    const tanpaSampul = renderToStaticMarkup(
      <BookCard buku={{ ...bukuContoh, imageUrl: null }} href="/" />
    )
    expect(tanpaSampul).toContain('data-slot="gradasi-kartu"')
    expect(tanpaSampul).toContain('linear-gradient(')
    expect(tanpaSampul).not.toContain('bg-gradient-to-')

    const denganSampul = renderToStaticMarkup(
      <BookCard
        buku={{ ...bukuContoh, imageUrl: 'https://contoh.id/sampul.jpg' }}
        href="/"
      />
    )
    expect(denganSampul).toContain('data-slot="gradasi-kartu"')
    expect(denganSampul).toContain('linear-gradient(')
    expect(denganSampul).not.toContain('bg-gradient-to-')
  })

  it('membatasi badge kategori ke satu baris di kartu', () => {
    const html = renderToStaticMarkup(
      <BookCard
        buku={{
          ...bukuContoh,
          kategoriList: ['Novel', 'Fiksi', 'Sejarah', 'Sastra'],
        }}
        href="/"
      />
    )

    expect(html).toContain('aria-label="Kategori buku"')
    expect(html).toContain('flex-nowrap')
    expect(html).toContain('overflow-hidden')
    expect(html).toContain('max-h-5')
    expect(html).toContain('Novel')
  })

  it('menampilkan tombol aksi admin secara bawaan', () => {
    const html = renderToStaticMarkup(
      <BookCard buku={bukuContoh} href="/katalog/janji-di-ujung-senja-bk-0001" admin />
    )

    expect(html).toContain('BK-0001')
    expect(html).toContain('aria-label="Edit buku Janji di Ujung Senja"')
    expect(html).toContain('aria-label="Nonaktifkan buku Janji di Ujung Senja"')
    expect(html).toContain('Hubungi Toko')
    expect(html).not.toContain('Lihat Detail</button>')
    // Tombol aksi admin berupa ikon saja tanpa teks terlihat.
    expect(html).not.toContain('>Edit<')
    expect(html).not.toContain('>Nonaktifkan<')
  })

  it('menyembunyikan aksi admin dan modal saat tanpaAksiAdmin', () => {
    const html = renderToStaticMarkup(
      <BookCard
        buku={bukuContoh}
        href="#katalog"
        admin
        tanpaAksiAdmin
        peran="ADMIN_UTAMA"
      />
    )

    expect(html).toContain('Janji di Ujung Senja')
    expect(html).toContain('BK-0001')
    expect(html).toContain('Novel')
    expect(html).not.toContain('aria-label="Edit buku Janji di Ujung Senja"')
    expect(html).not.toContain('aria-label="Nonaktifkan buku Janji di Ujung Senja"')
    expect(html).not.toContain('aria-label="Hapus buku Janji di Ujung Senja"')
  })

  it('menyembunyikan Hubungi Toko untuk Admin Utama', () => {
    const html = renderToStaticMarkup(
      <BookCard
        buku={bukuContoh}
        href="#katalog"
        admin
        peran="ADMIN_UTAMA"
        nomorWhatsapp="0812-3456-7890"
      />
    )

    expect(html).not.toContain('Hubungi Toko')
    expect(html).not.toContain('wa.me/')
  })

  it('menonaktifkan Hubungi Toko saat toko tutup untuk pengunjung/pelanggan', () => {
    const html = renderToStaticMarkup(
      <BookCard
        buku={bukuContoh}
        href="#katalog"
        peran="CUSTOMER"
        tokoBuka={false}
        nomorWhatsapp="0812-3456-7890"
      />
    )

    expect(html).toContain('Hubungi Toko')
    expect(html).toContain('disabled')
    expect(html).toContain('Toko sedang tutup')
    expect(html).not.toContain('wa.me/')
  })

  it('menyembunyikan tombol Aktifkan untuk buku Nonaktif berstok 0, sisakan Edit dan Hapus', () => {
    const html = renderToStaticMarkup(
      <BookCard
        buku={{ ...bukuContoh, status: 'NONAKTIF', stockTotal: 0 }}
        href="/"
        admin
        peran="ADMIN_UTAMA"
      />
    )

    expect(html).toContain('aria-label="Edit buku Janji di Ujung Senja"')
    expect(html).toContain('aria-label="Hapus buku Janji di Ujung Senja"')
    expect(html).not.toContain('aria-label="Aktifkan buku Janji di Ujung Senja"')
    expect(html).not.toContain('aria-label="Nonaktifkan buku Janji di Ujung Senja"')
  })

  it('menampilkan tombol Aktifkan untuk buku Nonaktif yang stoknya masih lebih dari 0', () => {
    const html = renderToStaticMarkup(
      <BookCard
        buku={{ ...bukuContoh, status: 'NONAKTIF', stockTotal: 3 }}
        href="/"
        admin
        peran="ADMIN_UTAMA"
      />
    )

    expect(html).toContain('aria-label="Aktifkan buku Janji di Ujung Senja"')
    expect(html).toContain('title="Aktifkan buku"')
    expect(html).not.toContain('>Aktifkan<')
    expect(html).toContain('Stok 3')
  })

  it('mengurutkan ikon aksi admin kiri ke kanan: Hapus, Nonaktifkan/Aktifkan, Edit di kanan bawah', () => {
    const html = renderToStaticMarkup(
      <BookCard buku={bukuContoh} href="/" admin peran="ADMIN_UTAMA" />
    )

    const posisiHapus = html.indexOf('aria-label="Hapus buku Janji di Ujung Senja"')
    const posisiStatus = html.indexOf('aria-label="Nonaktifkan buku Janji di Ujung Senja"')
    const posisiEdit = html.indexOf('aria-label="Edit buku Janji di Ujung Senja"')
    expect(posisiHapus).toBeGreaterThan(-1)
    expect(posisiStatus).toBeGreaterThan(posisiHapus)
    expect(posisiEdit).toBeGreaterThan(posisiStatus)
    expect(html).toContain('lucide-trash-2')
    expect(html).toContain('lucide-eye-off')
    expect(html).toContain('lucide-pencil')
  })

  it('menempatkan badge Stok persegi di pojok kanan atas kartu', () => {
    const html = renderToStaticMarkup(
      <BookCard buku={bukuContoh} href="/" admin peran="ADMIN_UTAMA" />
    )

    expect(html).toContain('data-slot="badge-stok"')
    expect(html).toContain('absolute right-3 top-3')
    expect(html).toContain('rounded-none')
    expect(html).toContain('Stok 4')
    // Badge stok tidak lagi berupa teks biasa di deretan badge kiri atas.
    expect(html).not.toContain('<span class="text-[10px] font-semibold text-stone-300">Stok 4</span>')
  })

  it('menyembunyikan badge status untuk publik/pelanggan dan menampilkannya khusus Admin', () => {
    const publik = renderToStaticMarkup(<BookCard buku={bukuContoh} href="/" />)
    expect(publik).not.toContain('>Tersedia</span>')

    const pelanggan = renderToStaticMarkup(
      <BookCard buku={bukuContoh} href="/" peran="CUSTOMER" />
    )
    expect(pelanggan).not.toContain('>Tersedia</span>')

    const admin = renderToStaticMarkup(
      <BookCard buku={bukuContoh} href="/" admin peran="ADMIN_UTAMA" />
    )
    expect(admin).toContain('>Tersedia</span>')
  })

  it('menyusun pojok kanan atas: badge status Admin, kotak Stok persegi, lalu tombol tandai', () => {
    const html = renderToStaticMarkup(
      <BookCard buku={bukuContoh} href="/" admin peran="ADMIN_UTAMA" />
    )

    const posisiGrup = html.indexOf('absolute right-3 top-3')
    const posisiStatus = html.indexOf('>Tersedia</span>', posisiGrup)
    const posisiStok = html.indexOf('data-slot="badge-stok"', posisiGrup)
    const posisiTandai = html.indexOf('aria-haspopup="dialog"', posisiGrup)
    expect(posisiGrup).toBeGreaterThan(-1)
    expect(posisiStatus).toBeGreaterThan(posisiGrup)
    expect(posisiStok).toBeGreaterThan(posisiStatus)
    expect(posisiTandai).toBeGreaterThan(posisiStok)
  })

  it('tombol tandai Admin membuka pop-up daftar penanda, bukan toggle tandaan', () => {
    const html = renderToStaticMarkup(
      <BookCard buku={bukuContoh} href="/" admin peran="ADMIN_UTAMA" />
    )

    expect(html).toContain('Lihat akun yang menandai buku Janji di Ujung Senja')
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).not.toContain('aria-pressed="false"')
  })

  it('tombol tandai pelanggan tetap berupa toggle tambah/hapus tandaan', () => {
    const html = renderToStaticMarkup(
      <BookCard buku={bukuContoh} href="/" peran="CUSTOMER" bolehAksiBelanja />
    )

    expect(html).toContain('aria-pressed="false"')
    expect(html).toContain('Tambah ke daftar ditandai')
    expect(html).not.toContain('Lihat akun yang menandai buku')
  })

  it('menampilkan harga diskon: harga normal dicoret di atas harga final lebih besar', () => {
    const html = renderToStaticMarkup(
      <BookCard
        buku={{
          ...bukuContoh,
          sellingPrice: 89000,
          discountType: 'NOMINAL',
          discountValue: 10000,
          discountStartAt: null,
          discountEndAt: null,
        }}
        href="/"
      />
    )

    const posisiCoret = html.indexOf('line-through')
    const posisiFinal = html.indexOf('text-lg font-bold')
    expect(posisiCoret).toBeGreaterThan(-1)
    expect(posisiFinal).toBeGreaterThan(posisiCoret)
    expect(html).toContain('Rp')
    expect(html).toContain('79.000')
  })

  it('menempatkan Hubungi Toko di sisi kanan bawah kartu', () => {
    const html = renderToStaticMarkup(
      <BookCard
        buku={bukuContoh}
        href="/"
        peran="CUSTOMER"
        nomorWhatsapp="0812-3456-7890"
        tokoBuka
      />
    )

    expect(html).toContain('justify-between')
    expect(html).toContain('ml-auto flex flex-wrap items-center justify-end gap-1.5')
  })

  it('tombol Hubungi Toko membuka WhatsApp toko di tab baru dengan rel aman', () => {
    const html = renderToStaticMarkup(
      <BookCard
        buku={bukuContoh}
        href="/"
        nomorWhatsapp="0812-3456-7890"
        tokoBuka
        emailPengguna="budi@example.com"
      />
    )

    expect(html).toContain('Hubungi Toko')
    expect(html).toContain('https://wa.me/6281234567890?text=')
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).toContain('Janji%20di%20Ujung%20Senja')
  })
})
