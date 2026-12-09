import { describe, expect, it } from 'vitest'
import {
  BATAS_RIWAYAT_QRIS,
  batasiRiwayatQris,
  riwayatQrisBerlebih,
  urutkanRiwayatQrisTerbaru,
} from '../riwayatQris'

const buat = (id: string, hari: number) => ({
  id,
  createdAt: new Date(Date.UTC(2026, 0, hari)).toISOString(),
  storageName: `${id}.jpg`,
})

describe('riwayat QRIS', () => {
  it('menetapkan batas riwayat 5 entri', () => {
    expect(BATAS_RIWAYAT_QRIS).toBe(5)
  })

  it('mengurutkan dari yang paling baru di atas', () => {
    const hasil = urutkanRiwayatQrisTerbaru([buat('a', 1), buat('c', 3), buat('b', 2)])
    expect(hasil.map((item) => item.id)).toEqual(['c', 'b', 'a'])
  })

  it('tidak mengubah array asli saat mengurutkan', () => {
    const asli = [buat('a', 1), buat('b', 2)]
    const salinan = [...asli]
    urutkanRiwayatQrisTerbaru(asli)
    expect(asli.map((item) => item.id)).toEqual(salinan.map((item) => item.id))
  })

  it('membatasi tampilan maksimal 5 entri terbaru', () => {
    const riwayat = [1, 2, 3, 4, 5, 6, 7].map((hari) => buat(`q${hari}`, hari))
    const hasil = batasiRiwayatQris(riwayat)
    expect(hasil).toHaveLength(5)
    expect(hasil.map((item) => item.id)).toEqual(['q7', 'q6', 'q5', 'q4', 'q3'])
  })

  it('mengembalikan entri paling lama yang melebihi batas', () => {
    const riwayat = [1, 2, 3, 4, 5, 6, 7].map((hari) => buat(`q${hari}`, hari))
    const berlebih = riwayatQrisBerlebih(riwayat)
    expect(berlebih.map((item) => item.id)).toEqual(['q2', 'q1'])
  })

  it('tidak menghapus apa pun bila belum melebihi batas', () => {
    const riwayat = [1, 2, 3].map((hari) => buat(`q${hari}`, hari))
    expect(riwayatQrisBerlebih(riwayat)).toEqual([])
  })

  it('menerima batas kustom dan batas tidak valid dengan aman', () => {
    const riwayat = [1, 2, 3].map((hari) => buat(`q${hari}`, hari))
    expect(batasiRiwayatQris(riwayat, 2).map((item) => item.id)).toEqual(['q3', 'q2'])
    expect(riwayatQrisBerlebih(riwayat, 2).map((item) => item.id)).toEqual(['q1'])
    expect(batasiRiwayatQris(riwayat, -1)).toEqual([])
    expect(riwayatQrisBerlebih(riwayat, Number.NaN)).toEqual([])
  })

  it('entri dengan tanggal tidak valid diletakkan paling bawah', () => {
    const hasil = urutkanRiwayatQrisTerbaru([
      { id: 'rusak', createdAt: 'bukan-tanggal' },
      buat('baru', 9),
      buat('lama', 1),
    ])
    expect(hasil.map((item) => item.id)).toEqual(['baru', 'lama', 'rusak'])
  })
})
