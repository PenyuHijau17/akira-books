import { describe, expect, it } from 'vitest'
import {
  hitungPenyesuaianStokEdit,
  tanggalPembelianWIB,
  validasiEditPenjualan,
  validasiTanggalPembelian,
} from '@/lib/penjualanOffline'

describe('Validasi Edit Transaksi penjualan (khusus Admin Utama)', () => {
  it('menerima input lengkap OFFLINE dan mengembalikan nilai ternormalisasi', () => {
    const hasil = validasiEditPenjualan({
      saluran: 'offline',
      quantity: '3',
      actualSellingPrice: '80000',
      diskonTipe: 'nominal',
      diskonNilai: '10000',
      catatan: '  Koreksi nota lapak  ',
    })
    expect(hasil).toEqual({
      valid: true,
      saluran: 'OFFLINE',
      quantity: 3,
      actualSellingPrice: 80000,
      diskonTipe: 'NOMINAL',
      diskonNilai: 10000,
      catatan: 'Koreksi nota lapak',
      soldAt: null,
      buyerUserId: null,
    })
  })

  it('menerima saluran ONLINE dan pembeli terdaftar opsional', () => {
    const hasil = validasiEditPenjualan({
      saluran: 'ONLINE',
      quantity: 1,
      actualSellingPrice: 70000,
      diskonTipe: 'NOMINAL',
      diskonNilai: 5000,
      buyerUserId: '  user-pembeli-1  ',
      catatan: '',
    })
    expect(hasil.valid).toBe(true)
    expect(hasil.saluran).toBe('ONLINE')
    expect(hasil.diskonTipe).toBe('NOMINAL')
    expect(hasil.diskonNilai).toBe(5000)
    expect(hasil.buyerUserId).toBe('user-pembeli-1')
    expect(hasil.catatan).toBeNull()
  })

  it('menolak diskon persen pada input baru', () => {
    const hasil = validasiEditPenjualan({
      saluran: 'ONLINE',
      quantity: 1,
      actualSellingPrice: 70000,
      diskonTipe: 'persen',
      diskonNilai: 10,
    })
    expect(hasil.valid).toBe(false)
    expect(hasil.alasan).toContain('Diskon persen sudah tidak didukung')
  })

  it('menolak ID pembeli yang terlalu panjang', () => {
    const hasil = validasiEditPenjualan({
      saluran: 'OFFLINE',
      quantity: 1,
      actualSellingPrice: 50000,
      buyerUserId: 'x'.repeat(101),
    })
    expect(hasil.valid).toBe(false)
    expect(hasil.alasan).toContain('pembeli')
  })

  it('menganggap saluran kosong sebagai OFFLINE dan tanpa diskon', () => {
    const hasil = validasiEditPenjualan({
      saluran: '',
      quantity: 2,
      actualSellingPrice: 50000,
    })
    expect(hasil.valid).toBe(true)
    expect(hasil.saluran).toBe('OFFLINE')
    expect(hasil.diskonTipe).toBeNull()
    expect(hasil.diskonNilai).toBe(0)
  })

  it('menolak saluran tidak dikenal', () => {
    const hasil = validasiEditPenjualan({
      saluran: 'TOKO_FISIK',
      quantity: 1,
      actualSellingPrice: 50000,
    })
    expect(hasil.valid).toBe(false)
    expect(hasil.alasan).toContain('Saluran')
  })

  it('menolak kuantitas nol, negatif, atau desimal', () => {
    for (const quantity of [0, -1, 1.5, 'abc']) {
      const hasil = validasiEditPenjualan({
        saluran: 'OFFLINE',
        quantity,
        actualSellingPrice: 50000,
      })
      expect(hasil.valid).toBe(false)
      expect(hasil.alasan).toContain('Kuantitas')
    }
  })

  it('menolak harga jual nol, negatif, atau desimal', () => {
    for (const actualSellingPrice of [0, -500, 1000.5]) {
      const hasil = validasiEditPenjualan({
        saluran: 'OFFLINE',
        quantity: 1,
        actualSellingPrice,
      })
      expect(hasil.valid).toBe(false)
      expect(hasil.alasan).toContain('Harga')
    }
  })

  it('menolak diskon tidak valid (tipe asing, nilai nol/negatif, persen ditolak)', () => {
    expect(
      validasiEditPenjualan({
        saluran: 'OFFLINE',
        quantity: 1,
        actualSellingPrice: 50000,
        diskonTipe: 'GRATIS',
        diskonNilai: 10,
      }).valid
    ).toBe(false)

    expect(
      validasiEditPenjualan({
        saluran: 'OFFLINE',
        quantity: 1,
        actualSellingPrice: 50000,
        diskonTipe: 'NOMINAL',
        diskonNilai: 0,
      }).valid
    ).toBe(false)

    expect(
      validasiEditPenjualan({
        saluran: 'OFFLINE',
        quantity: 1,
        actualSellingPrice: 50000,
        diskonTipe: 'PERSEN',
        diskonNilai: 10,
      }).valid
    ).toBe(false)
  })

  it('memotong catatan maksimal 500 karakter', () => {
    const hasil = validasiEditPenjualan({
      saluran: 'OFFLINE',
      quantity: 1,
      actualSellingPrice: 50000,
      catatan: 'a'.repeat(600),
    })
    expect(hasil.valid).toBe(true)
    expect(hasil.catatan).toHaveLength(500)
  })

  it('menerima bentuk multi-item dan mengembalikan daftar item ternormalisasi', () => {
    const hasil = validasiEditPenjualan({
      saluran: 'offline',
      items: [
        {
          itemId: 'item-1',
          bookId: 'buku-1',
          quantity: '2',
          actualSellingPrice: '65000',
        },
        {
          bookId: '',
          manualTitle: '  Buku Catatan Komunitas  ',
          quantity: 1,
          actualSellingPrice: 25000,
        },
      ],
      diskonTipe: 'nominal',
      diskonNilai: 5000,
    })
    expect(hasil.valid).toBe(true)
    expect(hasil.items).toEqual([
      {
        itemId: 'item-1',
        bookId: 'buku-1',
        manualTitle: '',
        quantity: 2,
        actualSellingPrice: 65000,
      },
      {
        itemId: null,
        bookId: '',
        manualTitle: 'Buku Catatan Komunitas',
        quantity: 1,
        actualSellingPrice: 25000,
      },
    ])
    expect(hasil.quantity).toBe(2)
    expect(hasil.actualSellingPrice).toBe(65000)
    expect(hasil.diskonTipe).toBe('NOMINAL')
  })

  it('menolak daftar item kosong, duplikat item/buku, dan judul manual pendek', () => {
    const dasar = { saluran: 'OFFLINE' }

    expect(validasiEditPenjualan({ ...dasar, items: [] }).valid).toBe(false)
    expect(
      validasiEditPenjualan({
        ...dasar,
        items: [
          { itemId: 'a', bookId: 'b1', quantity: 1, actualSellingPrice: 1000 },
          { itemId: 'a', bookId: 'b2', quantity: 1, actualSellingPrice: 1000 },
        ],
      }).alasan
    ).toContain('duplikat')
    expect(
      validasiEditPenjualan({
        ...dasar,
        items: [
          { bookId: 'b1', quantity: 1, actualSellingPrice: 1000 },
          { bookId: 'b1', quantity: 2, actualSellingPrice: 1000 },
        ],
      }).alasan
    ).toContain('tidak boleh dimasukkan dua kali')
    expect(
      validasiEditPenjualan({
        ...dasar,
        items: [{ bookId: '', manualTitle: 'A', quantity: 1, actualSellingPrice: 1000 }],
      }).alasan
    ).toContain('minimal 2 karakter')
    expect(
      validasiEditPenjualan({
        ...dasar,
        items: [{ bookId: 'b1', quantity: 0, actualSellingPrice: 1000 }],
      }).alasan
    ).toContain('Item #1')
    expect(
      validasiEditPenjualan({
        ...dasar,
        items: [{ bookId: 'b1', quantity: 1, actualSellingPrice: 1000 }],
        diskonTipe: 'PERSEN',
        diskonNilai: 10,
      }).alasan
    ).toContain('Diskon persen')
  })

  it('menolak lebih dari 20 item dalam satu transaksi', () => {
    const items = Array.from({ length: 21 }, (_, i) => ({
      bookId: `b-${i}`,
      quantity: 1,
      actualSellingPrice: 10000,
    }))
    const hasil = validasiEditPenjualan({ saluran: 'OFFLINE', items })
    expect(hasil.valid).toBe(false)
    expect(hasil.alasan).toContain('Maksimal 20 item')
  })

  it('menerima Tanggal Pembelian lampau dan menolak tanggal tidak valid/masa depan', () => {
    const valid = validasiEditPenjualan({
      saluran: 'OFFLINE',
      quantity: 1,
      actualSellingPrice: 50000,
      soldAt: '2020-01-15',
    })
    expect(valid.valid).toBe(true)
    expect(valid.soldAt).toBeInstanceOf(Date)
    expect(tanggalPembelianWIB(valid.soldAt as Date)).toBe('2020-01-15')

    for (const soldAt of ['2999-12-31', '2020-02-31', '15-01-2020', 'bukan-tanggal']) {
      const hasil = validasiEditPenjualan({
        saluran: 'OFFLINE',
        quantity: 1,
        actualSellingPrice: 50000,
        soldAt,
      })
      expect(hasil.valid).toBe(false)
      expect(hasil.alasan).toContain('Tanggal pembelian')
    }
  })
})

describe('Tanggal Pembelian WIB', () => {
  it('memformat tanggal hari ini menurut WIB (bukan UTC)', () => {
    // 2026-12-23T17:30Z = 2026-12-24 00:30 WIB.
    const sekarang = new Date('2026-12-23T17:30:00.000Z')
    expect(tanggalPembelianWIB(sekarang)).toBe('2026-12-24')
  })

  it('memvalidasi format, tanggal kalender nyata, dan batas hari ini WIB', () => {
    const sekarang = new Date('2026-12-23T17:30:00.000Z') // 2026-12-24 00:30 WIB

    expect(validasiTanggalPembelian(undefined, sekarang)).toEqual({
      valid: true,
      tanggal: null,
    })
    expect(validasiTanggalPembelian('', sekarang)).toEqual({
      valid: true,
      tanggal: null,
    })

    const hariIni = validasiTanggalPembelian('2026-12-24', sekarang)
    expect(hariIni.valid).toBe(true)
    expect(tanggalPembelianWIB(hariIni.tanggal as Date)).toBe('2026-12-24')

    const kemarin = validasiTanggalPembelian('2026-12-23', sekarang)
    expect(kemarin.valid).toBe(true)
    expect(tanggalPembelianWIB(kemarin.tanggal as Date)).toBe('2026-12-23')

    for (const nilai of ['2026-12-25', '2026-02-30', '24-12-2026', 'abc']) {
      const hasil = validasiTanggalPembelian(nilai, sekarang)
      expect(hasil.valid).toBe(false)
      expect(hasil.tanggal).toBeNull()
    }
  })
})

describe('Penyesuaian stok saat edit kuantitas transaksi', () => {
  it('kuantitas naik mengurangi stok sebesar selisih bila tersedia cukup', () => {
    const hasil = hitungPenyesuaianStokEdit({
      stokTotal: 5,
      stokReserved: 1,
      kuantitasLama: 2,
      kuantitasBaru: 4,
    })
    expect(hasil).toEqual({ valid: true, selisih: 2, stokTotalBaru: 3 })
  })

  it('kuantitas naik ditolak bila stok tersedia (total - reserved) kurang', () => {
    const hasil = hitungPenyesuaianStokEdit({
      stokTotal: 3,
      stokReserved: 1,
      kuantitasLama: 1,
      kuantitasBaru: 4,
      judul: 'Buku Langka',
    })
    expect(hasil.valid).toBe(false)
    expect(hasil.alasan).toContain('Buku Langka')
    expect(hasil.alasan).toContain('tersedia 2')
    expect(hasil.alasan).toContain('tambahan diminta 3')
    expect(hasil.stokTotalBaru).toBe(3)
  })

  it('kuantitas turun mengembalikan selisih ke stok total', () => {
    const hasil = hitungPenyesuaianStokEdit({
      stokTotal: 2,
      stokReserved: 0,
      kuantitasLama: 3,
      kuantitasBaru: 1,
    })
    expect(hasil).toEqual({ valid: true, selisih: -2, stokTotalBaru: 4 })
  })

  it('kuantitas tetap tidak mengubah stok', () => {
    const hasil = hitungPenyesuaianStokEdit({
      stokTotal: 7,
      stokReserved: 2,
      kuantitasLama: 2,
      kuantitasBaru: 2,
    })
    expect(hasil).toEqual({ valid: true, selisih: 0, stokTotalBaru: 7 })
  })
})
