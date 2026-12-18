// src/app/api/admin/dashboard/route.ts
// Ringkasan operasional Dashboard Admin (/admin) — mode Katalog Publik +
// Pencatatan Penjualan Offline.
//
// Alur pemesanan online dinonaktifkan (src/lib/fiturOnline.ts), sehingga angka
// dashboard dihitung dari data yang benar-benar dipakai toko sekarang:
//   1. Penjualan Hari Ini  → jumlah transaksi booth hari ini (WIB).
//   2. Pemasukan Hari Ini  → uang riil dari penjualan booth hari ini (WIB).
//   3. Total Judul Buku    → jumlah judul aktif di katalog.
//
// GR-02: sesi & peran divalidasi di server.
// GR-03: tidak ada field modal/laba pada payload apa pun.

import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import prisma from '@/lib/prisma'
import {
  daftarPintasanAdmin,
  hitungRingkasanBuku,
  rentangHariIniWIB,
  saringRingkasanDashboardUntukPeran,
  susunKartuKpiDashboard,
} from '@/lib/admin-dashboard'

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
    const hariIni = rentangHariIniWIB()

    const [buku, statusToko, penjualanHariIni, pemasukan] = await Promise.all([
      // Select sengaja tanpa costPrice / snapshotCostPrice (GR-03).
      db.book.findMany({
        select: {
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
      db.offlineSale.count({
        where: {
          status: 'SELESAI',
          soldAt: { gte: hariIni.mulai, lt: hariIni.sampai },
        },
      }),
      // Pemasukan hari ini memakai rumus pendapatan riil yang sama dengan
      // Laporan Keuangan: totalAkhir otoritatif bila transaksi ditulis oleh
      // fitur diskon, baris lama memakai jumlah subtotal item.
      db.$queryRaw<Array<{ nominal: number }>>`
        SELECT COALESCE(SUM(
          CASE
            WHEN s."totalSebelumDiskon" > 0 OR s."nominalDiskonTransaksi" > 0 OR s."totalAkhir" > 0
              THEN s."totalAkhir"
            ELSE COALESCE((SELECT SUM(COALESCE(NULLIF(si.subtotal, 0), si.quantity * si."actualSellingPrice"))
                           FROM "OfflineSaleItem" si WHERE si."offlineSaleId" = s.id), 0)
          END), 0)::int AS nominal
        FROM "OfflineSale" s
        WHERE s.status = 'SELESAI' AND s."soldAt" >= ${hariIni.mulai} AND s."soldAt" < ${hariIni.sampai}
      `,
    ])

    const ringkasanBuku = hitungRingkasanBuku(buku)
    const totalJudulBuku = buku.filter(
      (item) =>
        !item.mergedIntoBookId && ['TERSEDIA', 'SEDANG_DIPESAN'].includes(String(item.status))
    ).length
    const angkaPemasukan = Number((pemasukan as Array<{ nominal: number }>)[0]?.nominal) || 0

    const ringkasan = saringRingkasanDashboardUntukPeran(
      {
        ...ringkasanBuku,
        // Angka alur online sengaja dinolkan: fitur pemesanan online nonaktif.
        pembayaranMenungguVerifikasi: 0,
        jadwalMingguTerdekat: 0,
        tanggalMingguTerdekat: null,
        pembatalanRefundAktif: 0,
        perluTindakan: 0,
        siapDiambil: 0,
        penjualanHariIni,
        pemasukanHariIni: angkaPemasukan,
        totalJudulBuku,
        tokoBuka: statusToko?.isOpen ?? true,
        alasanLibur: statusToko?.isOpen === false ? statusToko.activeClosureReason ?? null : null,
      },
      pengguna.role
    )

    return NextResponse.json({
      ringkasan,
      kartuKpi: susunKartuKpiDashboard(ringkasan, pengguna.role),
      pintasan: daftarPintasanAdmin(pengguna.role),
    })
  } catch (error: unknown) {
    console.error('API GET /api/admin/dashboard error:', error)
    return gagal('Gagal memuat ringkasan dashboard', 500)
  }
}
