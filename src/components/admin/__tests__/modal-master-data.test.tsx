import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ModalMasterData } from '@/components/admin/ModalMasterData'

describe('ModalMasterData', () => {
  it('menampilkan tiga tab data master dan formulir tambah', () => {
    const html = renderToStaticMarkup(
      <ModalMasterData open onClose={() => {}} />
    )

    expect(html).toContain('Kelola Data Master')
    expect(html).not.toContain('Kelola daftar Kategori')
    expect(html).toContain('role="tablist"')
    expect(html).toContain('role="tab"')
    expect(html).toContain('Kategori')
    expect(html).toContain('Penulis')
    expect(html).toContain('Penerbit')
    expect(html).toContain('Tambah Kategori baru')
    expect(html).toContain('Tambah')
    expect(html).toContain('sticky top-0')
    expect(html).toContain('sticky bottom-0')
    // Tab menempel tepat di bawah header modal dengan latar solid di atas daftar.
    expect(html).toContain('sticky top-0 z-20')
    expect(html).toContain('bg-[var(--bg-surface)] px-5 py-2.5 sm:px-6')
    expect(html).not.toContain('-mt-4')
    expect(html).not.toMatch(/>\s*Tutup\s*</)
  })

  it('menampilkan daftar dengan aksi ubah dan hapus; hapus nonaktif bila masih dipakai', () => {
    const html = renderToStaticMarkup(
      <ModalMasterData
        open
        onClose={() => {}}
        dataAwal={{
          kategori: [
            { id: 'k1', name: 'Sastra', jumlahBuku: 2 },
            { id: 'k2', name: 'Kosong', jumlahBuku: 0 },
          ],
          penulis: [],
          penerbit: [],
        }}
      />
    )

    expect(html).toContain('Sastra')
    expect(html).toContain('Dipakai 2 buku')
    expect(html).toContain('Kosong')
    expect(html).toContain('Belum dipakai buku')
    expect(html).toContain('Ubah')
    expect(html).toContain('Hapus')
    expect(html).toContain('Tidak dapat dihapus karena masih dipakai 2 buku')
  })

  it('mendukung tab awal Penulis/Penerbit', () => {
    const html = renderToStaticMarkup(
      <ModalMasterData
        open
        onClose={() => {}}
        tabAwal="penerbit"
        dataAwal={{
          kategori: [],
          penulis: [],
          penerbit: [{ id: 'p1', name: 'Pustaka Akira', jumlahBuku: 1 }],
        }}
      />
    )
    expect(html).toContain('Tambah Penerbit baru')
    expect(html).toContain('Pustaka Akira')
  })
})
