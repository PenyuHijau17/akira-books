// src/app/api/admin/pesanan/route.ts
// Daftar pesanan terpadu untuk halaman /admin/pesanan (Tahap 14).
// Mengembalikan SEMUA pesanan aktif + riwayat terbaru dalam satu daftar agar
// tiga tab alur kerja (Perlu Tindakan / Siap Diambil / Riwayat) terisi lengkap
// tanpa duplikasi. GR-02: sesi & peran divalidasi di server.
// GR-03: hanya field aman — tidak ada costPrice, modal, atau laba.

import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import prisma from '@/lib/prisma'

function gagal(pesan: string, status: number) {
  return NextResponse.json({ error: pesan }, { status })
}

const BATAS_HARI_RIWAYAT = 60

export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Silakan masuk terlebih dahulu', 401)
    if (user.role !== 'ADMIN_BIASA' && user.role !== 'ADMIN_UTAMA') {
      return gagal('Akses ditolak', 403)
    }

    const db = prisma()
    const batasRiwayat = new Date()
    batasRiwayat.setDate(batasRiwayat.getDate() - BATAS_HARI_RIWAYAT)

    const order = await db.order.findMany({
      where: {
        mergedIntoOrderId: null,
        OR: [
          { orderStatus: { notIn: ['SELESAI', 'DIBATALKAN'] } },
          { completedAt: { gte: batasRiwayat } },
          { cancelledAt: { gte: batasRiwayat } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 300,
      select: {
        id: true,
        orderNumber: true,
        customerId: true,
        customerUserId: true,
        orderStatus: true,
        paymentProofStatus: true,
        paymentReviewStatus: true,
        paidAt: true,
        paymentMethod: true,
        totalAmount: true,
        pickupStatus: true,
        pickupSundayDate: true,
        refundStatus: true,
        cancelReason: true,
        cancelledAt: true,
        completedAt: true,
        createdAt: true,
      },
    })

    const ids = order.map((o) => o.id)
    const idPelanggan = [...new Set(order.map((o) => o.customerUserId || o.customerId))]

    const [items, pembeli] = await Promise.all([
      ids.length
        ? db.orderItem.findMany({
            where: { orderId: { in: ids } },
            select: {
              orderId: true,
              snapshotTitle: true,
              snapshotCode: true,
              quantity: true,
              hargaNormal: true,
              nominalDiskon: true,
              hargaFinal: true,
              snapshotSellingPrice: true,
            },
          })
        : Promise.resolve([]),
      idPelanggan.length
        ? db.user.findMany({
            where: { id: { in: idPelanggan } },
            select: { id: true, name: true, email: true },
          })
        : Promise.resolve([]),
    ])

    const petaPembeli = new Map(
      (pembeli as Array<{ id: string; name: string | null; email: string }>).map((u) => [
        u.id,
        u.name || u.email || '',
      ])
    )

    const itemPerOrder = new Map<string, Array<Record<string, unknown>>>()
    for (const it of items as Array<any>) {
      if (!itemPerOrder.has(it.orderId)) itemPerOrder.set(it.orderId, [])
      itemPerOrder.get(it.orderId)!.push({
        snapshotTitle: it.snapshotTitle,
        snapshotCode: it.snapshotCode,
        quantity: it.quantity,
        hargaNormal:
          Number(it.hargaNormal || 0) || Number(it.snapshotSellingPrice || it.hargaFinal || 0),
        nominalDiskon: Number(it.nominalDiskon || 0),
        hargaFinal:
          Number(it.hargaFinal || 0) || Number(it.snapshotSellingPrice || it.hargaNormal || 0),
      })
    }

    const daftar = order.map((o) => {
      const daftarItem = itemPerOrder.get(o.id) || []
      const ringkasanBuku = daftarItem
        .map((it: any) => `${it.snapshotTitle} ×${it.quantity}`)
        .join(', ')
      return {
        ...o,
        createdAt: new Date(o.createdAt).toISOString(),
        paidAt: o.paidAt ? new Date(o.paidAt).toISOString() : null,
        cancelledAt: o.cancelledAt ? new Date(o.cancelledAt).toISOString() : null,
        completedAt: o.completedAt ? new Date(o.completedAt).toISOString() : null,
        pickupSundayDate: o.pickupSundayDate
          ? new Date(o.pickupSundayDate).toISOString()
          : null,
        pembeliNama: petaPembeli.get(o.customerUserId || o.customerId) || '',
        ringkasanBuku,
        jumlahItem: daftarItem.reduce(
          (jumlah: number, it: any) => jumlah + Number(it.quantity || 0),
          0
        ),
        items: daftarItem,
      }
    })

    return NextResponse.json({ daftar })
  } catch (error: any) {
    console.error('API GET /api/admin/pesanan error:', error)
    return gagal(error?.message || 'Gagal memuat daftar pesanan', 500)
  }
}
