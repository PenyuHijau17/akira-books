import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { BookFormModal } from '@/components/admin/BookFormModal'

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

  it('menyembunyikan Harga Modal untuk Admin Biasa (GR-03)', () => {
    const html = renderToStaticMarkup(
      <BookFormModal
        open
        mode="edit"
        peran="ADMIN_BIASA"
        buku={bukuContoh}
        onClose={() => {}}
      />
    )

    expect(html).not.toContain('Harga Modal')
    expect(html).not.toContain('55000')
  })

  it('menampilkan Harga Modal hanya untuk Admin Utama (GR-03)', () => {
    const html = renderToStaticMarkup(
      <BookFormModal
        open
        mode="edit"
        peran="ADMIN_UTAMA"
        buku={bukuContoh}
        onClose={() => {}}
      />
    )

    expect(html).toContain('Harga Modal')
    expect(html).toContain('value="55000"')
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
    expect(html).toContain('max-h-40')
    expect(html).toContain('overflow-y-auto')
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
