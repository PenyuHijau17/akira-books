import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ModalDetailBuku, type BukuDetailModal } from '@/components/ModalDetailBuku'

function render(props: Parameters<typeof ModalDetailBuku>[0]) {
  const konsolError = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    return renderToStaticMarkup(<ModalDetailBuku {...props} />)
  } finally {
    konsolError.mockRestore()
  }
}

const bukuUji: BukuDetailModal = {
  id: 'buku-1',
  code: 'AKB-001',
  title: 'Janji di Ujung Senja',
  author: 'Siti Rahma',
  publisher: 'Penerbit Nusantara',
  publishYear: 2025,
  description: 'Novel tentang perjalanan pulang.',
  sellingPrice: 90000,
  stockTotal: 4,
  status: 'TERSEDIA',
  kategori: 'Fiksi',
}

describe('ModalDetailBuku — pop-up detail buku dari Beranda/Katalog', () => {
  it('tidak merender apa pun saat tertutup', () => {
    expect(render({ buku: bukuUji, terbuka: false, onTutup: () => {} })).toBe('')
  })

  it('menampilkan informasi inti buku, harga, dan stok tanpa tautan Buka halaman detail', () => {
    const html = render({ buku: bukuUji, terbuka: true, onTutup: () => {} })

    expect(html).toContain('role="dialog"')
    expect(html).toContain('Janji di Ujung Senja')
    expect(html).toContain('Siti Rahma')
    expect(html).toContain('Penerbit Nusantara')
    expect(html).toContain('2025')
    expect(html).toContain('Fiksi')
    // Badge Kondisi dihapus dari modal detail buku.
    expect(html).not.toContain('Kondisi: Original')
    expect(html).not.toContain('Kondisi:')
    expect(html).toContain('Novel tentang perjalanan pulang.')
    expect(html).toMatch(/Rp[\s\u00a0]90\.000/)
    expect(html).toContain('4 eksemplar')
    expect(html).toContain('Harga Jual')
    // Judul header dibuat rata tengah dan tombol Tutup footer dihapus.
    expect(html).toContain('text-center')
    expect(html).not.toMatch(/>\s*Tutup\s*</)
    // Tautan fallback ke halaman detail dihapus dari modal; route tetap ada.
    expect(html).not.toContain('Buka halaman detail')
    // Tanpa nomor WhatsApp toko, tombol WA disembunyikan.
    expect(html).not.toContain('Hubungi Toko')
  })

  it('menampilkan tombol Hubungi Toko untuk pengunjung bila nomor toko diatur', () => {
    const html = render({
      buku: bukuUji,
      terbuka: true,
      onTutup: () => {},
      nomorWhatsapp: '0812-3456-7890',
    })

    expect(html).toContain('Hubungi Toko')
    expect(html).toContain('https://wa.me/6281234567890?text=')
    expect(html).toContain('Janji%20di%20Ujung%20Senja')
  })

  it('menyertakan email akun login pada tautan WhatsApp modal detail', () => {
    const html = render({
      buku: bukuUji,
      terbuka: true,
      onTutup: () => {},
      nomorWhatsapp: '6281234567890',
      emailPengguna: 'budi@example.com',
    })

    expect(html).toContain('https://wa.me/6281234567890?text=')
    expect(html).toContain('budi%40example.com')
    expect(decodeURIComponent(html)).toContain('Mas, saya (budi@example.com) lihat')
  })

  it('menampilkan tombol Tandai Buku untuk non-Admin Utama dan menyembunyikannya untuk Admin Utama', () => {
    const pengunjung = render({
      buku: bukuUji,
      terbuka: true,
      onTutup: () => {},
      peran: 'CUSTOMER',
      onTandai: () => {},
    })
    expect(pengunjung).toContain('Tandai Buku')

    const adminUtama = render({
      buku: bukuUji,
      terbuka: true,
      onTutup: () => {},
      admin: true,
      peran: 'ADMIN_UTAMA',
    })
    expect(adminUtama).not.toContain('Tandai Buku')
  })

  it('untuk Admin menyembunyikan tombol WhatsApp dan menampilkan Edit, Nonaktifkan, serta Hapus khusus Admin Utama', () => {
    const html = render({
      buku: bukuUji,
      terbuka: true,
      onTutup: () => {},
      admin: true,
      nomorWhatsapp: '6281234567890',
      onKelola: () => {},
    })

    expect(html).not.toContain('Hubungi Toko')
    expect(html).not.toContain('wa.me/')
    expect(html).not.toContain('Kelola di Katalog')
    expect(html).toContain('>Edit</button>')
    expect(html).toContain('>Nonaktifkan</button>')
    // Admin Biasa tidak melihat tombol Hapus permanen.
    expect(html).not.toContain('>Hapus</button>')

    const adminUtama = render({
      buku: bukuUji,
      terbuka: true,
      onTutup: () => {},
      admin: true,
      peran: 'ADMIN_UTAMA',
      nomorWhatsapp: '6281234567890',
      onKelola: () => {},
    })
    expect(adminUtama).toContain('>Edit</button>')
    expect(adminUtama).toContain('>Nonaktifkan</button>')
    expect(adminUtama).toContain('>Hapus</button>')
    // Urutan aksi Admin kiri -> kanan: Hapus, Nonaktifkan, Edit.
    const posisiHapus = adminUtama.indexOf('>Hapus</button>')
    const posisiNonaktif = adminUtama.indexOf('>Nonaktifkan</button>')
    const posisiEdit = adminUtama.indexOf('>Edit</button>')
    expect(posisiHapus).toBeGreaterThan(-1)
    expect(posisiNonaktif).toBeGreaterThan(posisiHapus)
    expect(posisiEdit).toBeGreaterThan(posisiNonaktif)
  })

  it('menyembunyikan tombol Aktifkan di modal untuk buku Nonaktif berstok 0', () => {
    const html = render({
      buku: { ...bukuUji, status: 'NONAKTIF', stockTotal: 0 },
      terbuka: true,
      onTutup: () => {},
      admin: true,
      peran: 'ADMIN_UTAMA',
    })

    expect(html).not.toContain('>Aktifkan</button>')
    expect(html).not.toContain('>Nonaktifkan</button>')
    expect(html).toContain('>Hapus</button>')
    expect(html).toMatch(/>Edit<\/(button|a)>/)
  })

  it('menonaktifkan buku dapat diaktifkan kembali dari modal (label Aktifkan)', () => {
    const html = render({
      buku: { ...bukuUji, status: 'NONAKTIF' },
      terbuka: true,
      onTutup: () => {},
      admin: true,
      peran: 'ADMIN_UTAMA',
    })

    expect(html).toContain('>Aktifkan</button>')
    expect(html).toContain('>Hapus</button>')
  })

  it('menyembunyikan Hubungi Toko untuk Admin Utama meskipun nomor toko diatur', () => {
    const html = render({
      buku: bukuUji,
      terbuka: true,
      onTutup: () => {},
      peran: 'ADMIN_UTAMA',
      nomorWhatsapp: '6281234567890',
      tokoBuka: true,
    })

    expect(html).not.toContain('Hubungi Toko')
    expect(html).not.toContain('wa.me/')
  })

  it('menonaktifkan Hubungi Toko saat toko tutup', () => {
    const html = render({
      buku: bukuUji,
      terbuka: true,
      onTutup: () => {},
      peran: 'CUSTOMER',
      nomorWhatsapp: '6281234567890',
      tokoBuka: false,
    })

    expect(html).toContain('Hubungi Toko')
    expect(html).toContain('disabled')
    expect(html).toContain('Toko sedang tutup')
    expect(html).not.toContain('wa.me/')
  })
})
