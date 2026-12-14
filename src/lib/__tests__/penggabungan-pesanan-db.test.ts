import { describe, expect, it } from 'vitest'
import prisma from '@/lib/prisma'
import { gabungkanPesananSatuBukti } from '@/lib/penggabunganPesananServer'

/**
 * Uji integrasi database nyata: peleburan item & nominal pesanan pendukung ke
 * pesanan utama saat satu bukti QRIS gabungan disetujui final, tanpa melepas
 * stok tertahan dan dengan audit/notifikasi yang tercatat (GR-06, OD-03).
 */
describe('Tahap 14 — peleburan pesanan pada database nyata', () => {
  it('memindahkan item, nominal, dan menandai pesanan pendukung', async () => {
    const db = prisma()
    const unik = `smoke${Date.now().toString(36)}`
    const dibuat: { pengguna: string[]; buku?: string; kategori?: string } = { pengguna: [] }

    try {
      const admin = await db.user.create({
        data: {
          email: `${unik}-admin@example.test`,
          passwordHash: 'x',
          name: 'Admin Uji Gabung',
          role: 'ADMIN_UTAMA',
        },
      })
      const customer = await db.user.create({
        data: {
          email: `${unik}-cust@example.test`,
          passwordHash: 'x',
          name: 'Customer Uji Gabung',
          role: 'CUSTOMER',
        },
      })
      dibuat.pengguna.push(admin.id, customer.id)

      const kategori = await db.category.create({ data: { name: `Kat-${unik}` } })
      dibuat.kategori = kategori.id
      const buku = await db.book.create({
        data: {
          code: `SMK-${unik}`,
          title: 'Buku Uji Gabung',
          author: 'Uji',
          publisher: 'Uji',
          publishYear: 2026,
          sellingPrice: 25000,
          costPrice: 15000,
          stockTotal: 10,
          stockReserved: 3,
          status: 'TERSEDIA',
          categoryId: kategori.id,
        },
      })
      dibuat.buku = buku.id

      const dasarOrder = {
        customerId: customer.id,
        customerUserId: customer.id,
        orderStatus: 'MENUNGGU_PEMBAYARAN',
        paymentProofStatus: 'MENUNGGU_VERIFIKASI' as const,
        pickupStatus: 'MENUNGGU_KONFIRMASI' as const,
        refundStatus: 'TIDAK_BERLAKU' as const,
        paymentMethod: 'QRIS' as const,
        pickupSundayDate: new Date('2026-12-20T02:00:00Z'),
        paymentDeadline: new Date('2026-12-12T02:00:00Z'),
      }

      const utama = await db.order.create({
        data: {
          ...dasarOrder,
          orderNumber: `UTAMA-${unik}`,
          idempotencyKey: `utama-${unik}`,
          totalAmount: 25000,
        },
      })
      const pendukungA = await db.order.create({
        data: {
          ...dasarOrder,
          orderNumber: `DUK-A-${unik}`,
          idempotencyKey: `duk-a-${unik}`,
          totalAmount: 25000,
        },
      })
      const pendukungB = await db.order.create({
        data: {
          ...dasarOrder,
          orderNumber: `DUK-B-${unik}`,
          idempotencyKey: `duk-b-${unik}`,
          totalAmount: 25000,
        },
      })

      for (const order of [utama, pendukungA, pendukungB]) {
        await db.orderItem.create({
          data: {
            orderId: order.id,
            orderOrderId: order.id,
            bookId: buku.id,
            bookBookId: buku.id,
            quantity: 1,
            snapshotCode: buku.code,
            snapshotTitle: buku.title,
            snapshotSellingPrice: 25000,
            snapshotCostPrice: 15000,
            subtotal: 25000,
          },
        })
      }

      const bukti = await db.paymentEvidence.create({
        data: {
          imageUrl: '/api/pembayaran/bukti/uji',
          storageName: `${unik}.jpg`,
          status: 'MENUNGGU_VERIFIKASI',
          amount: 75000,
          userUserId: customer.id,
        },
      })
      for (const order of [utama, pendukungA, pendukungB]) {
        await db.orderPaymentAllocation.create({
          data: {
            orderId: order.id,
            orderOrderId: order.id,
            paymentEvidenceId: bukti.id,
            paymentEvidenceUserId: customer.id,
            allocatedAmount: 25000,
          },
        })
      }

      const sekarang = new Date()
      const hasil = await db.$transaction(async (tx: any) =>
        gabungkanPesananSatuBukti({
          tx,
          utama: {
            id: utama.id,
            orderNumber: utama.orderNumber,
            customerId: customer.id,
            totalAmount: utama.totalAmount,
          },
          buktiId: bukti.id,
          actor: { id: admin.id, role: 'ADMIN_UTAMA' },
          sekarang,
        })
      )

      expect(hasil.dilebur).toHaveLength(2)
      expect(hasil.totalTambahan).toBe(50000)

      const utamaSetelah = await db.order.findUniqueOrThrow({ where: { id: utama.id } })
      expect(utamaSetelah.totalAmount).toBe(75000)

      const itemUtama = await db.orderItem.findMany({ where: { orderId: utama.id } })
      expect(itemUtama).toHaveLength(3)

      const alokasiUtama = await db.orderPaymentAllocation.findMany({
        where: { orderId: utama.id },
      })
      expect(alokasiUtama).toHaveLength(1)
      expect(alokasiUtama[0].allocatedAmount).toBe(75000)

      for (const id of [pendukungA.id, pendukungB.id]) {
        const p = await db.order.findUniqueOrThrow({ where: { id } })
        expect(p.orderStatus).toBe('DIBATALKAN')
        expect(p.mergedIntoOrderId).toBe(utama.id)
        expect(p.paymentProofStatus).toBe('TERVERIFIKASI')
        expect(p.stockReleased).toBe(true)
        expect(await db.orderItem.count({ where: { orderId: id } })).toBe(0)
      }

      // Stok tidak berubah: reservation berpindah bersama item, bukan dilepas.
      const bukuSetelah = await db.book.findUniqueOrThrow({ where: { id: buku.id } })
      expect(bukuSetelah.stockTotal).toBe(10)
      expect(bukuSetelah.stockReserved).toBe(3)

      const audit = await db.adminAuditLog.findMany({ where: { targetId: utama.id } })
      expect(audit.some((a) => a.action === 'GABUNG_PESANAN_BUKTI_GABUNGAN')).toBe(true)

      const notif = await db.notification.findMany({ where: { userId: customer.id } })
      expect(notif.length).toBeGreaterThan(0)
    } finally {
      const idPesanan = await db.order.findMany({
        where: { customerId: { in: dibuat.pengguna } },
        select: { id: true },
      })
      const ids = idPesanan.map((o) => o.id)
      // Tabel audit/riwayat dilindungi trigger append-only; uji sementara ini
      // mematikannya hanya untuk membersihkan data ujinya sendiri.
      await db.$executeRawUnsafe('ALTER TABLE "OrderStatusHistory" DISABLE TRIGGER USER')
      await db.$executeRawUnsafe('ALTER TABLE "AdminAuditLog" DISABLE TRIGGER USER')
      await db.$executeRawUnsafe('ALTER TABLE "PaymentVerificationRecord" DISABLE TRIGGER USER')
      try {
        if (ids.length) {
          await db.orderItem.deleteMany({ where: { orderId: { in: ids } } })
          await db.orderPaymentAllocation.deleteMany({ where: { orderId: { in: ids } } })
          await db.orderStatusHistory.deleteMany({ where: { orderId: { in: ids } } })
          await db.scheduledReminder.deleteMany({ where: { orderId: { in: ids } } })
          await db.jadwalPerubahan.deleteMany({ where: { orderId: { in: ids } } })
          await db.paymentVerificationRecord.deleteMany({ where: { orderId: { in: ids } } })
          await db.adminAuditLog.deleteMany({ where: { targetId: { in: ids } } })
          await db.order.deleteMany({ where: { id: { in: ids } } })
        }
        await db.paymentEvidence.deleteMany({
          where: { userUserId: { in: dibuat.pengguna } },
        })
        await db.notification.deleteMany({ where: { userId: { in: dibuat.pengguna } } })
        if (dibuat.buku) await db.book.deleteMany({ where: { id: dibuat.buku } })
        if (dibuat.kategori) await db.category.deleteMany({ where: { id: dibuat.kategori } })
        await db.session.deleteMany({ where: { userId: { in: dibuat.pengguna } } })
        await db.user.deleteMany({ where: { id: { in: dibuat.pengguna } } })
      } finally {
        await db.$executeRawUnsafe('ALTER TABLE "OrderStatusHistory" ENABLE TRIGGER USER')
        await db.$executeRawUnsafe('ALTER TABLE "AdminAuditLog" ENABLE TRIGGER USER')
        await db.$executeRawUnsafe('ALTER TABLE "PaymentVerificationRecord" ENABLE TRIGGER USER')
      }
    }
  }, 60000)
})
