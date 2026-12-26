import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { BookFormModal, saringKategori } from '@/components/admin/BookFormModal'

const bukuContoh = {
  id: 'buku-1',
  code: 'BK-0001',
  title: 'Janji di Ujung Senja',
  author: 'Nadia Rahma',
  publisher: 'Pustaka Akira',
  publishYear: 2023,
  imageUrl: '/api/media/sampul/contoh.jpg',
  description: 'Novel tentang janji yang ditepati.',
  sellingPrice: 89000,
  costPrice: 55000,
  stockTotal: 4,
  categoryId: 'kat-1',
}

describe('BookFormModal', () => {
  it('mode tambah menampilkan judul modal dan kode otomatis', () => {
    const html = renderToStaticMarkup(
      <BookFormModal
        open
        mode="tambah"
        peran="ADMIN_UTAMA"
        onClose={() => {}}
      />
    )

    expect(html).toContain('Tambah Buku Baru')
    expect(html).toContain('Dibuat otomatis oleh sistem.')
    expect(html).toContain('max-w-3xl')
  })

  it('mode edit mengisi formulir dengan data buku yang dipilih', () => {
    const html = renderToStaticMarkup(
      <BookFormModal
        open
        mode="edit"
        peran="ADMIN_UTAMA"
        buku={bukuContoh}
        kategoriAwal={[{ id: 'kat-1', name: 'Novel' }]}
        penulisAwal={['Nadia Rahma']}
        penerbitAwal={['Pustaka Akira']}
        onClose={() => {}}
      />
    )

    expect(html).toContain('Edit Buku')
    expect(html).toContain('BK-0001')
    expect(html).toContain('Janji di Ujung Senja')
    expect(html).toContain('Nadia Rahma')
    expect(html).toContain('Pustaka Akira')
    expect(html).toContain('Novel')
    expect(html).toContain('value="89000"')
    expect(html).toContain('value="4"')
  })

  it('tidak menampilkan input Harga Modal untuk Admin Biasa maupun Admin Utama', () => {
    for (const peran of ['ADMIN_BIASA', 'ADMIN_UTAMA']) {
      const html = renderToStaticMarkup(
        <BookFormModal
          open
          mode="edit"
          peran={peran}
          buku={bukuContoh}
          onClose={() => {}}
        />
      )

      expect(html).not.toContain('Harga Modal')
      expect(html).not.toContain('55000')
    }
  })

  it('menyediakan checkbox Aktifkan Diskon; field diskon tersembunyi secara default', () => {
    const html = renderToStaticMarkup(
      <BookFormModal
        open
        mode="tambah"
        peran="ADMIN_UTAMA"
        onClose={() => {}}
      />
    )

    expect(html).toContain('Aktifkan Diskon')
    expect(html).toContain('type="checkbox"')
    expect(html).toContain('aria-label="Aktifkan Diskon"')
    expect(html).not.toContain('Jenis Diskon')
    expect(html).not.toContain('Nilai Diskon (Rp)')
    expect(html).not.toContain('Berlaku Mulai')
    expect(html).not.toContain('Berlaku Sampai')
  })

  it('menampilkan field diskon hanya saat checkbox diskon aktif (data lama)', () => {
    const html = renderToStaticMarkup(
      <BookFormModal
        open
        mode="edit"
        peran="ADMIN_UTAMA"
        buku={{ ...bukuContoh, discountType: 'NOMINAL', discountValue: 10000 }}
        onClose={() => {}}
      />
    )

    expect(html).toContain('aria-label="Aktifkan Diskon"')
    expect(html).toMatch(/<input[^>]*type="checkbox"[^>]*checked=""/)
    expect(html).toContain('Jenis Diskon')
    expect(html).toContain('Nilai Diskon (Rp)')
    expect(html).toContain('Berlaku Mulai (opsional)')
    expect(html).toContain('Berlaku Sampai (opsional)')
    expect(html).toContain('value="10000"')
  })

  it('memakai input angka ramah ponsel (type number + inputmode numeric)', () => {
    const html = renderToStaticMarkup(
      <BookFormModal
        open
        mode="tambah"
        peran="ADMIN_UTAMA"
        onClose={() => {}}
      />
    )

    expect(html).toContain('type="number"')
    expect(html).toContain('inputMode="numeric"')
    expect(html).toContain('min="1900"')
    expect(html).toContain('min="0"')
  })

  it('menyediakan tombol Batal dan tidak merender apa pun saat tertutup', () => {
    const tertutup = renderToStaticMarkup(
      <BookFormModal open={false} mode="tambah" onClose={() => {}} />
    )
    expect(tertutup).toBe('')

    const terbuka = renderToStaticMarkup(
      <BookFormModal open mode="tambah" onClose={() => {}} />
    )
    expect(terbuka).toContain('Batal')
    expect(terbuka).toContain('Simpan Buku')
  })

  it('menempelkan footer aksi (Batal & Simpan Buku) di dasar modal (sticky footer)', () => {
    const html = renderToStaticMarkup(
      <BookFormModal open mode="tambah" peran="ADMIN_UTAMA" onClose={() => {}} />
    )

    expect(html).toContain('sticky bottom-0')
    expect(html).toContain('id="form-buku-modal"')
    expect(html).toContain('form="form-buku-modal"')
    expect(html).toContain('type="submit"')
  })

  it('menandai Tahun Terbit & Penerbit sebagai field opsional', () => {
    const html = renderToStaticMarkup(
      <BookFormModal open mode="tambah" peran="ADMIN_UTAMA" onClose={() => {}} />
    )

    expect(html).toContain('Tahun Terbit (opsional)')
    expect(html).toContain('Penerbit (opsional)')
  })

  it('mendukung multi-pilih kategori dengan chip aria-pressed', () => {
    const html = renderToStaticMarkup(
      <BookFormModal
        open
        mode="edit"
        peran="ADMIN_UTAMA"
        buku={{ ...bukuContoh, categoryId: 'kat-1', categoryIds: ['kat-1', 'kat-2'] }}
        kategoriAwal={[
          { id: 'kat-1', name: 'Novel' },
          { id: 'kat-2', name: 'Fiksi' },
        ]}
        onClose={() => {}}
      />
    )

    expect(html).toContain('role="group"')
    expect(html).toContain('aria-label="Pilih kategori buku"')
    expect(html).toContain('boleh lebih dari satu')
    expect(html.match(/aria-pressed="true"/g)?.length).toBe(2)
    expect(html).toContain('>Novel</button>')
    expect(html).toContain('>Fiksi</button>')
  })

  it('mode tambah menampilkan peringatan "Data buku ada" untuk judul persis sama', () => {
    const html = renderToStaticMarkup(
      <BookFormModal
        open
        mode="tambah"
        peran="ADMIN_UTAMA"
        buku={{ title: 'janji di ujung senja!' }}
        daftarBukuAwal={[
          {
            id: 'buku-1',
            code: 'BK-0001',
            title: 'Janji di Ujung Senja',
            author: 'Nadia Rahma',
          },
        ]}
        onClose={() => {}}
      />
    )

    expect(html).toContain('Data buku ada')
    expect(html).toContain('BK-0001')
    expect(html).toContain('Nadia Rahma')
    expect(html).not.toContain('Judul serupa')
  })

  it('mode tambah menampilkan peringatan "Judul serupa" untuk judul mirip', () => {
    const html = renderToStaticMarkup(
      <BookFormModal
        open
        mode="tambah"
        peran="ADMIN_UTAMA"
        buku={{ title: 'Janji di Ujung Senj' }}
        daftarBukuAwal={[
          {
            id: 'buku-1',
            code: 'BK-0001',
            title: 'Janji di Ujung Senja',
            author: 'Nadia Rahma',
          },
        ]}
        onClose={() => {}}
      />
    )

    expect(html).toContain('Judul serupa')
    expect(html).toContain('Janji di Ujung Senja')
    expect(html).toContain('BK-0001')
    expect(html).not.toContain('Data buku ada')
  })

  it('mode edit tidak menampilkan peringatan duplikat judul', () => {
    const html = renderToStaticMarkup(
      <BookFormModal
        open
        mode="edit"
        peran="ADMIN_UTAMA"
        buku={bukuContoh}
        daftarBukuAwal={[
          { id: 'buku-1', code: 'BK-0001', title: 'Janji di Ujung Senja' },
        ]}
        onClose={() => {}}
      />
    )

    expect(html).not.toContain('Data buku ada')
    expect(html).not.toContain('Judul serupa')
  })

  it('menempatkan Kode Buku di area header (sebelum form) dan chip kategori dapat digulir', () => {
    const html = renderToStaticMarkup(
      <BookFormModal
        open
        mode="edit"
        peran="ADMIN_UTAMA"
        buku={bukuContoh}
        kategoriAwal={[
          { id: 'kat-1', name: 'Novel' },
          { id: 'kat-2', name: 'Fiksi' },
        ]}
        onClose={() => {}}
      />
    )

    expect(html.indexOf('Kode Buku')).toBeGreaterThanOrEqual(0)
    expect(html.indexOf('Kode Buku')).toBeLessThan(html.indexOf('id="form-buku-modal"'))
    expect(html.indexOf('Kode Buku')).toBeLessThan(html.indexOf('Judul *'))
    expect(html).toContain('BK-0001')
    // Baris kategori menempel sticky tepat di bawah header modal (tanpa celah padding body) dan digeser horizontal.
    expect(html).toContain('sticky top-0 z-20')
    expect(html).toContain('flex-1 overflow-y-auto px-0 py-0')
    expect(html).not.toContain('-mt-4')
    expect(html).toContain('overflow-x-auto')
    // Latar solid + pemisah agar chip tidak menabrak input Kategori baru dan konten tidak tembus.
    expect(html).toContain('bg-[var(--bg-surface)]')
    expect(html).toContain('border-l border-[var(--border-subtle)]')
    expect(html.indexOf('aria-label="Pilih kategori buku"')).toBeLessThan(
      html.indexOf('Judul *')
    )
  })

  it('menyaring daftar kategori secara langsung dari input Kategori baru (case-insensitive)', () => {
    const daftar = [
      { id: 'kat-1', name: 'Novel' },
      { id: 'kat-2', name: 'Fiksi' },
      { id: 'kat-3', name: 'Komik' },
    ]

    expect(saringKategori(daftar, '')).toHaveLength(3)
    expect(saringKategori(daftar, '   ')).toHaveLength(3)
    expect(saringKategori(daftar, 'NOV')).toEqual([{ id: 'kat-1', name: 'Novel' }])
    expect(saringKategori(daftar, ' fi ')).toEqual([{ id: 'kat-2', name: 'Fiksi' }])
    expect(saringKategori(daftar, 'tidak-ada')).toEqual([])
  })

  it('menempatkan Pratinjau Harga di footer sticky bersama tombol Batal/Simpan Buku', () => {
    const html = renderToStaticMarkup(
      <BookFormModal
        open
        mode="edit"
        peran="ADMIN_UTAMA"
        buku={{
          ...bukuContoh,
          discountType: 'NOMINAL',
          discountValue: 10000,
        }}
        onClose={() => {}}
      />
    )

    const indeksForm = html.indexOf('id="form-buku-modal"')
    const indeksPratinjau = html.indexOf('Pratinjau Harga')
    const indeksBatal = html.indexOf('Batal')
    const indeksSimpan = html.indexOf('Simpan Buku')

    expect(indeksPratinjau).toBeGreaterThan(indeksForm)
    expect(indeksBatal).toBeGreaterThan(indeksPratinjau)
    expect(indeksSimpan).toBeGreaterThan(indeksBatal)
    expect(html).toContain('sticky bottom-0')
    expect(html).toContain('form="form-buku-modal"')
  })
})
