// src/app/api/admin/dashboard/route.ts
// Ringkasan operasional untuk Dashboard Admin (/admin).
// Tiga KPI inti + pratinjau antrean "Perlu Tindakan".
// GR-02: sesi & peran divalidasi di server. GR-03: tidak ada field modal/laba.

import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import prisma from '@/lib/prisma'
import {
  daftarPintasanAdmin,
  hitungJumlahPerluTindakan,
  hitungJumlahSiapDiambil,
  hitungRingkasanBuku,
  rentangHariIniWIB,
  saringRingkasanDashboardUntukPeran,
  susunKartuKpiDashboard,
  susunPratinjauPerluTindakan,
} from '@/lib/admin-dashboard'
import { daftarTanggalMinggu } from '@/lib/jadwal'
import { tanggalMingguKeDate } from '@/lib/pesanan'

function gagal(pesan: string, status: number) {
  return NextResponse.json({ error: pesan }, { status })
}

export async function GET(request: Request) {
  try {
    const pengguna = await getSessionUser(request)
    if (!pengguna) return gagal('Silakan masuk terlebih dahulu', 401)
    if (pengguna.role !== 'ADMIN_BIASA' && pengguna.role !== 'ADMIN_UTAMA') {
      return gagal('Akses ditolak', 403)
    }

    const db = prisma()
    const mingguTerdekat = daftarTanggalMinggu(1)[0] ?? null
    const tanggalJadwal = mingguTerdekat ? tanggalMingguKeDate(mingguTerdekat) : null
    const statusAktif = { notIn: ['SELESAI', 'DIBATALKAN'] }
    const hariIni = rentangHariIniWIB()

    const [pembayaran, jadwal, pembatalanRefund, buku, statusToko, pesananAktif, pemasukan] =
      await Promise.all([
        // Sama dengan antrean /admin/pembayaran: bukti menunggu atau sudah perlu putusan.
        db.order.count({
          where: {
            orderStatus: statusAktif,
            OR: [
              { paymentProofStatus: { in: ['MENUNGGU_VERIFIKASI', 'PERLU_BUKTI_BARU'] } },
              {
                paymentReviewStatus: {
                  in: ['MENUNGGU_PUTUSAN_UTAMA', 'DIKEMBALIKAN_KE_PEMERIKSA', 'DIAMBIL_ALIH_UTAMA'],
                },
              },
            ],
          },
        }),
        tanggalJadwal
          ? db.order.count({
              where: { orderStatus: statusAktif, pickupSundayDate: tanggalJadwal },
            })
          : Promise.resolve(0),
        // Pembatalan/refund aktif = refund belum selesai. Status refund disimpan terpisah (GR-05).
        db.order.count({
          where: {
            orderStatus: { not: 'SELESAI' },
            refundStatus: { in: ['PERLU_DIPROSES', 'DIKEMBALIKAN_SEBAGIAN'] },
          },
        }),
        // Select sengaja tanpa costPrice / snapshotCostPrice (GR-03).
        db.book.findMany({
          select: {
            id: true,
            code: true,
            title: true,
            status: true,
            stockTotal: true,
            stockReserved: true,
            mergedIntoBookId: true,
          },
        }),
        db.storeStatus.findFirst({
          orderBy: { updatedAt: 'desc' },
          select: { isOpen: true, activeClosureReason: true },
        }),
        // Antrean aktif untuk pratinjau "Perlu Tindakan" — field aman saja.
        db.order.findMany({
          where: { mergedIntoOrderId: null, orderStatus: statusAktif },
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
            createdAt: true,
          },
        }),
        // Pemasukan hari ini = pembayaran online terverifikasi hari ini (WIB),
        // memakai rumus nominal yang sama dengan Laporan Keuangan.
        db.$queryRaw<Array<{ nominal: number }>>`
          SELECT COALESCE(SUM(
            CASE WHEN o."refundNominal" > 0 THEN o."refundNominal"
                 ELSE COALESCE(NULLIF(al.alokasi, 0), NULLIF(o."allocatedAmount", 0), o."totalAmount")
            END), 0)::int AS nominal
          FROM "Order" o
          LEFT JOIN LATERAL (
            SELECT SUM(p."allocatedAmount") AS alokasi
            FROM "OrderPaymentAllocation" p WHERE p."orderId" = o.id
          ) al ON TRUE
          WHERE o."paidAt" >= ${hariIni.mulai} AND o."paidAt" < ${hariIni.sampai}
            AND o."paymentProofStatus" = 'TERVERIFIKASI'
        `,
      ])

    const idPesanan = pesananAktif.map((o) => o.id)
    const idPelanggan = [...new Set(pesananAktif.map((o) => o.customerUserId || o.customerId))]
    const [items, pembeli] = await Promise.all([
      idPesanan.length
        ? db.orderItem.findMany({
            where: { orderId: { in: idPesanan } },
            select: { orderId: true, snapshotTitle: true, quantity: true },
          })
        : Promise.resolve([] as Array<{ orderId: string; snapshotTitle: string; quantity: number }>),
      idPelanggan.length
        ? db.user.findMany({
            where: { id: { in: idPelanggan } },
            select: { id: true, name: true, email: true },
          })
        : Promise.resolve([] as Array<{ id: string; name: string | null; email: string }>),
    ])

    const petaPembeli = new Map(pembeli.map((u) => [u.id, u.name || u.email || '']))
    const itemPerOrder = new Map<string, Array<{ snapshotTitle: string; quantity: number }>>()
    for (const it of items) {
      if (!itemPerOrder.has(it.orderId)) itemPerOrder.set(it.orderId, [])
      itemPerOrder.get(it.orderId)!.push({
        snapshotTitle: it.snapshotTitle,
        quantity: Number(it.quantity) || 0,
      })
    }

    const daftarPesanan = pesananAktif.map((o) => ({
      ...o,
      totalAmount: Number(o.totalAmount) || 0,
      paidAt: o.paidAt ? new Date(o.paidAt).toISOString() : null,
      cancelledAt: o.cancelledAt ? new Date(o.cancelledAt).toISOString() : null,
      pickupSundayDate: o.pickupSundayDate ? new Date(o.pickupSundayDate).toISOString() : null,
      createdAt: o.createdAt ? new Date(o.createdAt).toISOString() : null,
      pembeliNama: petaPembeli.get(o.customerUserId || o.customerId) || null,
      ringkasanBuku:
        (itemPerOrder.get(o.id) || [])
          .map((it) => `${it.snapshotTitle} ×${it.quantity}`)
          .join(', ') || null,
    }))

    const ringkasanBuku = hitungRingkasanBuku(buku)
    const angkaPemasukan = Number((pemasukan as Array<{ nominal: number }>)[0]?.nominal) || 0

    const ringkasan = saringRingkasanDashboardUntukPeran(
      {
        ...ringkasanBuku,
        pembayaranMenungguVerifikasi: pembayaran,
        jadwalMingguTerdekat: jadwal,
        tanggalMingguTerdekat: mingguTerdekat,
        pembatalanRefundAktif: pembatalanRefund,
        perluTindakan: hitungJumlahPerluTindakan(daftarPesanan),
        siapDiambil: hitungJumlahSiapDiambil(daftarPesanan),
        pemasukanHariIni: angkaPemasukan,
        tokoBuka: statusToko?.isOpen ?? true,
        alasanLibur: statusToko?.isOpen === false ? statusToko.activeClosureReason ?? null : null,
      },
      pengguna.role
    )

    return NextResponse.json({
      ringkasan,
      kartuKpi: susunKartuKpiDashboard(ringkasan, pengguna.role),
      pratinjau: {
        perluTindakan: susunPratinjauPerluTindakan(daftarPesanan),
      },
      pintasan: daftarPintasanAdmin(pengguna.role),
    })
  } catch (error: unknown) {
    console.error('API GET /api/admin/dashboard error:', error)
    return gagal('Gagal memuat ringkasan dashboard', 500)
  }
}
