import { afterAll, describe, expect, it, vi } from 'vitest'

const sesi = vi.hoisted(() => ({
  id: '',
  role: 'ADMIN_UTAMA' as string,
}))

vi.mock('@/lib/auth', async (importOriginal) => {
  const asli = await importOriginal<typeof import('@/lib/auth')>()
  return {
    ...asli,
    getSessionUser: async () =>
      sesi.id
        ? {
            id: sesi.id,
            email: 'uji-hapus-riwayat@example.test',
            name: 'Uji Hapus Riwayat',
            whatsapp: null,
            role: sesi.role,
            isActive: true,
          }
        : null,
  }
})

import prisma from '@/lib/prisma'
import { catatPenjualanOffline, ringkasanLaporanKeuangan } from '@/lib/penjualanServer'
import { parsePeriodeLaporan } from '@/lib/penjualanOffline'
import { DELETE as hapusBuku } from '@/app/api/admin/buku/[id]/route'
import { GET as getDaftarPenjualan } from '@/app/api/admin/penjualan-offline/route'
import { GET as getDetailPenjualan } from '@/app/api/admin/penjualan-offline/[saleId]/route'

describe('Hapus buku permanen — riwayat penjualan & laba tetap utuh', () => {
  const unik = Date.now().toString(36)
  const userIds: string[] = []
  const saleIds: string[] = []
  const bookIds: string[] = []
  const categoryIds: string[] = []

  afterAll(async () => {
    const db = prisma()
    if (saleIds.length > 0) {
      await db.stockMovement
        .deleteMany({ where: { reason: { contains: saleIds[0] } } })
        .catch(() => undefined)
      await db.stockMovement
        .deleteMany({ where: { bookId: { in: bookIds } } })
        .catch(() => undefined)
      await db.offlineSaleItem
        .deleteMany({ where: { offlineSaleId: { in: saleIds } } })
        .catch(() => undefined)
      await db.offlinePriceCorrection
        .deleteMany({ where: { offlineSaleId: { in: saleIds } } })
        .catch(() => undefined)
      await db.offlineSale
        .deleteMany({ where: { id: { in: saleIds } } })
        .catch(() => undefined)
    }
    // AdminAuditLog sengaja tidak dihapus: GR-06 append-only.
    await db.book.deleteMany({ where: { id: { in: bookIds } } }).catch(() => undefined)
    await db.category
      .deleteMany({ where: { id: { in: categoryIds } } })
      .catch(() => undefined)
    await db.user.deleteMany({ where: { id: { in: userIds } } }).catch(() => undefined)
  })

  it('melepas referensi buku pada item transaksi tanpa menghapus riwayat/laba dan menandai item', async () => {
    const db = prisma()
    const adminUtama = await db.user.create({
      data: {
        email: `utama-hapus12-${unik}@example.test`,
        passwordHash: 'x',
        name: 'Admin Utama Hapus Buku',
        role: 'ADMIN_UTAMA',
      },
    })
    userIds.push(adminUtama.id)
    const kategori = await db.category.create({ data: { name: `Hapus12-${unik}` } })
    categoryIds.push(kategori.id)
    const buku = await db.book.create({
      data: {
        code: `HPS12-${unik}`,
        title: 'Buku Uji Riwayat Hapus',
        author: 'Uji',
        publisher: 'Uji',
        publishYear: 2026,
        sellingPrice: 70000,
        costPrice: 30000,
        stockTotal: 5,
        stockReserved: 0,
        status: 'TERSEDIA',
        categoryId: kategori.id,
      },
    })
    bookIds.push(buku.id)

    const sekarang = new Date()
    const hariWIB = sekarang.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
    const periode = parsePeriodeLaporan('harian', hariWIB, sekarang)

    const awal = await db.$transaction(
      async (tx: any) =>
        catatPenjualanOffline({
          client: tx,
          user: { id: adminUtama.id, role: 'ADMIN_UTAMA' },
          items: [{ bookId: buku.id, quantity: 2, actualSellingPrice: 70000 }],
          saluran: 'OFFLINE',
          sekarang,
        }),
      { maxWait: 20000, timeout: 30000, isolationLevel: 'Serializable' }
    )
    const saleId = awal.penjualan.id
    const itemId = awal.items[0].id
    saleIds.push(saleId)

    const laporanSebelum = await ringkasanLaporanKeuangan(db, periode)

    // Hapus permanen oleh Admin Utama.
    sesi.id = adminUtama.id
    sesi.role = 'ADMIN_UTAMA'
    const responsHapus = await hapusBuku(
      new Request(`http://localhost/api/admin/buku/${buku.id}`, { method: 'DELETE' }),
      { params: Promise.resolve({ id: buku.id }) }
    )
    expect(responsHapus.status).toBe(200)

    expect(await db.book.findUnique({ where: { id: buku.id } })).toBeNull()
    const saleMasihAda = await db.offlineSale.findUnique({ where: { id: saleId } })
    expect(saleMasihAda).not.toBeNull()

    const item = await db.offlineSaleItem.findUnique({ where: { id: itemId } })
    expect(item).toMatchObject({
      bookId: null,
      bookBookId: null,
      snapshotTitle: 'Buku Uji Riwayat Hapus',
      quantity: 2,
      actualSellingPrice: 70000,
      costPrice: 30000,
      subtotal: 140000,
    })

    // Daftar riwayat untuk Admin Utama tetap memuat transaksi, judul snapshot, dan laba.
    const responsDaftar = await getDaftarPenjualan(
      new Request('http://localhost/api/admin/penjualan-offline')
    )
    expect(responsDaftar.status).toBe(200)
    const isiDaftar = await responsDaftar.json()
    const saleDaftar = isiDaftar.daftar.find((s: any) => s.id === saleId)
    expect(saleDaftar).toBeTruthy()
    expect(saleDaftar.pendapatan).toBe(140000)
    expect(saleDaftar.labaHistoris).toBe(80000)
    expect(saleDaftar.items[0]).toMatchObject({
      id: itemId,
      bookId: null,
      snapshotTitle: 'Buku Uji Riwayat Hapus',
    })

    // Detail transaksi juga tetap menyertakan item dengan bookId null.
    const responsDetail = await getDetailPenjualan(
      new Request(`http://localhost/api/admin/penjualan-offline/${saleId}`),
      { params: Promise.resolve({ saleId }) }
    )
    expect(responsDetail.status).toBe(200)
    const isiDetail = await responsDetail.json()
    expect(isiDetail.items[0]).toMatchObject({
      id: itemId,
      bookId: null,
      snapshotTitle: 'Buku Uji Riwayat Hapus',
    })

    // Laporan keuangan & laba tidak berubah setelah buku dihapus.
    const laporanSesudah = await ringkasanLaporanKeuangan(db, periode)
    expect(laporanSesudah.ringkasan.penjualanOffline).toBe(
      laporanSebelum.ringkasan.penjualanOffline
    )
    expect(laporanSesudah.ringkasan.unitOffline).toBe(laporanSebelum.ringkasan.unitOffline)
    expect(laporanSesudah.laba.historisOffline).toBe(laporanSebelum.laba.historisOffline)
    expect(laporanSesudah.laba.hitungUlangOffline).toBe(
      laporanSebelum.laba.hitungUlangOffline
    )

    const auditHapus = await db.adminAuditLog.findFirst({
      where: { targetId: buku.id, action: 'HAPUS_BUKU_PERMANEN' },
    })
    expect(auditHapus).toBeTruthy()
  }, 90000)
})
