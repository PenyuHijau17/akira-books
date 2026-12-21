import { describe, expect, it } from 'vitest'
import prisma from '@/lib/prisma'
import { ringkasanLaporanKeuangan } from '@/lib/penjualanServer'
import { parsePeriodeLaporan } from '@/lib/penjualanOffline'

/**
 * Integrasi database nyata: agregasi SQL Top Pembeli laporan keuangan.
 * - Hanya OfflineSale SELESAI ber-buyerUserId (pembeli umum/walk-in diabaikan).
 * - Dua urutan: Berdasarkan Jumlah (transaksi/unit) dan Berdasarkan Nominal.
 * - Mengikuti batas periode laporan WIB.
 */
describe('Top Pembeli laporan keuangan (database nyata)', () => {
  it('mengabaikan walk-in, menghitung periode, dan mengurutkan dua metrik', async () => {
    const db = prisma()
    const unik = Date.now().toString(36)
    const soldAt = new Date('2024-03-11T03:00:00.000Z') // 10:00 WIB
    const periode = parsePeriodeLaporan('harian', '2024-03-11', new Date('2024-03-11T05:00:00.000Z'))
    const saleIds: string[] = []

    const admin = await db.user.create({
      data: {
        email: `top11-admin-${unik}@example.test`,
        passwordHash: 'x',
        name: 'Admin Top Pembeli',
        role: 'ADMIN_UTAMA',
      },
    })
    const pembeliA = await db.user.create({
      data: {
        email: `top11-ani-${unik}@example.test`,
        passwordHash: 'x',
        name: 'Ani Top',
        role: 'CUSTOMER',
      },
    })
    const pembeliB = await db.user.create({
      data: {
        email: `top11-budi-${unik}@example.test`,
        passwordHash: 'x',
        name: 'Budi Top',
        role: 'CUSTOMER',
      },
    })
    const kategori = await db.category.create({ data: { name: `Top11-${unik}` } })
    const buku = await db.book.create({
      data: {
        code: `TOP11-${unik}`,
        title: 'Buku Top Pembeli',
        author: 'Uji',
        publisher: 'Uji',
        publishYear: 2026,
        sellingPrice: 50000,
        costPrice: 30000,
        stockTotal: 50,
        stockReserved: 0,
        status: 'TERSEDIA',
        categoryId: kategori.id,
      },
    })

    async function catatSale(args: {
      buyerUserId: string | null
      saluran: 'OFFLINE' | 'ONLINE'
      nominal: number
      quantity: number
      waktu?: Date
    }) {
      const waktu = args.waktu ?? soldAt
      const hargaSatuan = Math.floor(args.nominal / args.quantity)
      const sale = await db.offlineSale.create({
        data: {
          recordedById: admin.id,
          userUserId: admin.id,
          soldAt: waktu,
          status: 'SELESAI',
          saluran: args.saluran,
          buyerUserId: args.buyerUserId,
          idempotencyKey: `top11-${unik}-${saleIds.length + 1}`,
          totalSebelumDiskon: args.nominal,
          nominalDiskonTransaksi: 0,
          totalAkhir: args.nominal,
        },
      })
      saleIds.push(sale.id)
      await db.offlineSaleItem.create({
        data: {
          offlineSaleId: sale.id,
          offlineSaleOfflineSaleId: sale.id,
          bookId: buku.id,
          bookBookId: buku.id,
          quantity: args.quantity,
          actualSellingPrice: hargaSatuan,
          costPrice: 30000,
          snapshotTitle: 'Buku Top Pembeli',
          subtotal: args.nominal,
        },
      })
    }

    try {
      // Pembeli A: 3 transaksi, 4 unit, total Rp150.000 (campuran Offline & Online).
      await catatSale({ buyerUserId: pembeliA.id, saluran: 'OFFLINE', nominal: 50_000, quantity: 1 })
      await catatSale({ buyerUserId: pembeliA.id, saluran: 'ONLINE', nominal: 40_000, quantity: 1 })
      await catatSale({ buyerUserId: pembeliA.id, saluran: 'OFFLINE', nominal: 60_000, quantity: 2 })
      // Pembeli B: 2 transaksi, 2 unit, total Rp500.000.
      await catatSale({ buyerUserId: pembeliB.id, saluran: 'OFFLINE', nominal: 250_000, quantity: 1 })
      await catatSale({ buyerUserId: pembeliB.id, saluran: 'ONLINE', nominal: 250_000, quantity: 1 })
      // Pembeli umum / walk-in: nominal besar tetapi wajib diabaikan.
      for (let i = 0; i < 4; i += 1) {
        await catatSale({ buyerUserId: null, saluran: 'OFFLINE', nominal: 900_000, quantity: 1 })
      }
      await catatSale({ buyerUserId: '   ', saluran: 'OFFLINE', nominal: 900_000, quantity: 1 })
      // Di luar periode: tidak boleh menambah hitungan pembeli A.
      await catatSale({
        buyerUserId: pembeliA.id,
        saluran: 'OFFLINE',
        nominal: 999_000,
        quantity: 1,
        waktu: new Date('2024-03-12T03:00:00.000Z'),
      })

      const laporan = await ringkasanLaporanKeuangan(db, periode)
      const { berdasarkanJumlah, berdasarkanNominal } = laporan.statistik.topPembeli

      const jumlahA = berdasarkanJumlah.find((p) => p.pembeliId === pembeliA.id)
      const jumlahB = berdasarkanJumlah.find((p) => p.pembeliId === pembeliB.id)
      expect(jumlahA).toEqual({
        pembeliId: pembeliA.id,
        nama: 'Ani Top',
        email: pembeliA.email,
        jumlahTransaksi: 3,
        totalUnit: 4,
        totalNominal: 150_000,
      })
      expect(jumlahB).toEqual({
        pembeliId: pembeliB.id,
        nama: 'Budi Top',
        email: pembeliB.email,
        jumlahTransaksi: 2,
        totalUnit: 2,
        totalNominal: 500_000,
      })
      // Berdasarkan Jumlah: A (3 transaksi) mendahului B (2 transaksi).
      expect(berdasarkanJumlah.findIndex((p) => p.pembeliId === pembeliA.id)).toBeLessThan(
        berdasarkanJumlah.findIndex((p) => p.pembeliId === pembeliB.id)
      )

      // Berdasarkan Nominal: B (Rp500.000) mendahului A (Rp150.000).
      const nominalA = berdasarkanNominal.find((p) => p.pembeliId === pembeliA.id)
      const nominalB = berdasarkanNominal.find((p) => p.pembeliId === pembeliB.id)
      expect(nominalA?.totalNominal).toBe(150_000)
      expect(nominalB?.totalNominal).toBe(500_000)
      expect(berdasarkanNominal.findIndex((p) => p.pembeliId === pembeliB.id)).toBeLessThan(
        berdasarkanNominal.findIndex((p) => p.pembeliId === pembeliA.id)
      )

      // Walk-in tidak pernah muncul di kedua daftar dan payload bebas field sensitif.
      for (const baris of [...berdasarkanJumlah, ...berdasarkanNominal]) {
        expect(['', '   ', null]).not.toContain(baris.pembeliId as unknown)
      }
      const payload = JSON.stringify(laporan.statistik.topPembeli)
      expect(payload).not.toContain('costPrice')
      expect(payload).not.toContain('laba')
      expect(berdasarkanJumlah.length).toBeLessThanOrEqual(5)
      expect(berdasarkanNominal.length).toBeLessThanOrEqual(5)
    } finally {
      if (saleIds.length > 0) {
        await db.offlineSaleItem.deleteMany({ where: { offlineSaleId: { in: saleIds } } })
        await db.offlineSale.deleteMany({ where: { id: { in: saleIds } } })
      }
      await db.book.delete({ where: { id: buku.id } }).catch(() => undefined)
      await db.category.delete({ where: { id: kategori.id } }).catch(() => undefined)
      await db.user.deleteMany({
        where: { id: { in: [admin.id, pembeliA.id, pembeliB.id] } },
      })
    }
  }, 60000)
})
