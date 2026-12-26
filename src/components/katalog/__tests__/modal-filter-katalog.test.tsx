import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  FILTER_KATALOG_BAWAAN,
  ModalFilterKatalog,
  hitungFilterAktif,
  type FacetsKatalog,
} from '@/components/katalog/ModalFilterKatalog'

const facets: FacetsKatalog = {
  kategori: [{ value: 'fiksi', label: 'Fiksi' }],
  penulis: ['Penulis A'],
  penerbit: ['Penerbit A'],
}

describe('ModalFilterKatalog', () => {
  it('tidak merender apa pun saat tertutup', () => {
    const html = renderToStaticMarkup(
      <ModalFilterKatalog
        terbuka={false}
        onTutup={() => {}}
        nilai={FILTER_KATALOG_BAWAAN}
        onUbah={() => {}}
        facets={facets}
        admin={false}
        tampilkanTandai={false}
      />
    )
    expect(html).toBe('')
  })

  it('menampilkan kelima filter dan tombol Bersihkan di dalam pop-up', () => {
    const html = renderToStaticMarkup(
      <ModalFilterKatalog
        terbuka
        onTutup={() => {}}
        nilai={FILTER_KATALOG_BAWAAN}
        onUbah={() => {}}
        facets={facets}
        admin={false}
        tampilkanTandai={false}
      />
    )

    expect(html).toContain('role="dialog"')
    expect(html).toContain('Filter Katalog')
    expect(html).toContain('aria-label="Filter kategori"')
    expect(html).toContain('Semua Kategori')
    expect(html).toContain('aria-label="Filter penulis"')
    expect(html).toContain('Semua Penulis')
    expect(html).toContain('aria-label="Filter penerbit"')
    expect(html).toContain('Semua Penerbit')
    // Dropdown status hanya ditampilkan untuk Admin.
    expect(html).not.toContain('aria-label="Filter status"')
    expect(html).not.toContain('>Tersedia<')
    expect(html).not.toContain('>Aktif<')
    expect(html).toContain('aria-label="Urutkan buku"')
    expect(html).toContain('>Terbaru<')
    expect(html).toContain('>Bersihkan<')
    expect(html).toContain('>Terapkan<')
    expect(html).not.toContain('>Nonaktif<')
    expect(html).not.toContain('Hanya Buku Ditandai')
    // Default status kosong (Semua).
    expect(FILTER_KATALOG_BAWAAN.status).toBe('')
  })

  it('menyertakan tiga opsi status untuk Admin (Semua/Tersedia/Aktif) dan Hanya Buku Ditandai untuk Customer', () => {
    const html = renderToStaticMarkup(
      <ModalFilterKatalog
        terbuka
        onTutup={() => {}}
        nilai={FILTER_KATALOG_BAWAAN}
        onUbah={() => {}}
        facets={facets}
        admin
        tampilkanTandai
      />
    )
    expect(html).toContain('aria-label="Filter status"')
    expect(html).toContain('<option value="" selected="">Semua</option>')
    expect(html).toContain('<option value="TERSEDIA">Tersedia</option>')
    expect(html).toContain('<option value="AKTIF">Aktif</option>')
    expect(html).not.toContain('>Nonaktif<')
    expect(html).not.toContain('>Terjual<')
    expect(html).not.toContain('>Sedang Dipesan<')
    expect(html).toContain('Hanya Buku Ditandai')
  })
})

describe('hitungFilterAktif', () => {
  it('bernilai 0 untuk filter bawaan', () => {
    expect(hitungFilterAktif(FILTER_KATALOG_BAWAAN)).toBe(0)
  })

  it('menghitung setiap filter yang menyimpang dari bawaan', () => {
    expect(
      hitungFilterAktif({
        kategori: 'fiksi',
        penulis: 'Penulis A',
        penerbit: 'Penerbit A',
        status: 'AKTIF',
        sort: 'harga_rendah',
        hanyaTandai: true,
      })
    ).toBe(6)
  })

  it('status Tersedia juga dihitung sebagai filter aktif', () => {
    expect(
      hitungFilterAktif({ ...FILTER_KATALOG_BAWAAN, status: 'TERSEDIA' })
    ).toBe(1)
  })
})
