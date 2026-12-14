import { describe, expect, it } from 'vitest'
import {
  formatRupiahPenjualan,
  hargaAwalPenjualan,
  labelBukuFormPenjualan,
  saringBukuFormPenjualan,
  teksHargaKatalog,
} from '@/lib/penjualanOffline'

const bukuValid = {
  id: 'buku-1',
  code: 'BKU-1',
  title: 'Buku Uji',
  sellingPrice: 70000,
  stokTersedia: 3,
  status: 'TERSEDIA',
  costPrice: 30000,
  modalPerUnit: 30000,
  labaKotor: 120000,
}

describe('Form penjualan offline — daftar buku yang dapat dipilih', () => {
  it('hanya menampilkan buku aktif dengan sisa stok dan harga katalog valid', () => {
    const hasil = saringBukuFormPenjualan([
      bukuValid,
      { ...bukuValid, id: 'buku-habis', stokTersedia: 0 },
      { ...bukuValid, id: 'buku-nonaktif', status: 'NONAKTIF' },
      { ...bukuValid, id: 'buku-gabung', mergedIntoBookId: 'buku-utama' },
      { ...bukuValid, id: 'buku-tanpa-harga', sellingPrice: 0 },
      null,
    ])

    expect(hasil).toHaveLength(1)
    expect(hasil[0]).toEqual({
      id: 'buku-1',
      code: 'BKU-1',
      title: 'Buku Uji',
      sellingPrice: 70000,
      hargaNormal: 70000,
      nominalDiskon: 0,
      hargaFinal: 70000,
      stokTersedia: 3,
    })
  })

  it('GR-03: membuang modal dan laba dari data yang masuk ke form', () => {
    const hasil = saringBukuFormPenjualan([bukuValid])
    const payload = JSON.stringify(hasil)

    expect(payload).not.toContain('costPrice')
    expect(payload).not.toContain('modalPerUnit')
    expect(payload).not.toContain('labaKotor')
    expect(payload).not.toContain('snapshotCostPrice')
  })

  it('aman untuk data kosong atau bukan daftar', () => {
    expect(saringBukuFormPenjualan(null)).toEqual([])
    expect(saringBukuFormPenjualan(undefined)).toEqual([])
    expect(saringBukuFormPenjualan({})).toEqual([])
  })
})

describe('Form penjualan offline — referensi harga katalog', () => {
  it('menampilkan harga katalog sebagai referensi yang jelas', () => {
    const buku = saringBukuFormPenjualan([bukuValid])[0]
    const teks = teksHargaKatalog(buku)

    expect(teks).toContain('Harga katalog')
    expect(teks).toContain('70.000')
    expect(teks).toContain('per unit')
  })

  it('mengisi harga awal dari katalog tanpa mengubah data buku', () => {
    const buku = saringBukuFormPenjualan([bukuValid])[0]

    expect(hargaAwalPenjualan(buku)).toBe('70000')
    expect(hargaAwalPenjualan(null)).toBe('')
    expect(buku.sellingPrice).toBe(70000)
  })

  it('label pilihan judul menunjukkan sisa eksemplar', () => {
    const buku = saringBukuFormPenjualan([bukuValid])[0]
    expect(labelBukuFormPenjualan(buku)).toBe('Buku Uji — sisa 3 eksemplar')
  })

  it('memformat rupiah dalam Bahasa Indonesia', () => {
    expect(formatRupiahPenjualan(70000)).toContain('70.000')
    expect(formatRupiahPenjualan(null)).toContain('0')
  })
})
