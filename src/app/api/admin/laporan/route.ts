// src/app/api/admin/laporan/route.ts
// Laporan keuangan khusus Admin Utama (FR-REP-001, GR-03).
// Melayani periode Mingguan, Bulanan, dan Tahunan (default Mingguan).
// Admin Biasa/Customer/Pengunjung wajib mendapat 403 sebelum query database dijalankan.

import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import prisma from '@/lib/prisma'
import {
  OPSI_PERIODE_LAPORAN,
  PERIODE_DEFAULT_LAPORAN,
  bolehAksesLaporanKeuangan,
  parsePeriodeLaporan,
} from '@/lib/penjualanOffline'
import { ringkasanLaporanKeuangan } from '@/lib/penjualanServer'

function gagal(pesan: string, status: number) {
  return NextResponse.json({ error: pesan }, { status })
}

export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Silakan masuk terlebih dahulu', 401)
    if (!bolehAksesLaporanKeuangan(user.role)) {
      return gagal('Akses ditolak: laporan keuangan hanya tersedia untuk Admin Utama', 403)
    }

    const { searchParams } = new URL(request.url)
    const jenisDiminta = String(searchParams.get('jenis') || '').trim().toLowerCase()
    if (
      jenisDiminta &&
      !OPSI_PERIODE_LAPORAN.some((opsi) => opsi.value === jenisDiminta)
    ) {
      return gagal(
        'Jenis periode laporan tidak dikenali. Gunakan mingguan, bulanan, atau tahunan.',
        400
      )
    }
    let periode
    try {
      periode = parsePeriodeLaporan(
        jenisDiminta || PERIODE_DEFAULT_LAPORAN,
        searchParams.get('tanggal')
      )
    } catch (error: any) {
      return gagal(error?.message || 'Periode laporan tidak valid', 400)
    }

    const halamanMentah = Number(searchParams.get('halaman') || 1)
    const halaman =
      Number.isFinite(halamanMentah) && halamanMentah >= 1 ? Math.trunc(halamanMentah) : 1

    const laporan = await ringkasanLaporanKeuangan(prisma(), periode, { halaman })
    return NextResponse.json({
      ...laporan,
      hakAkses: { bisaLihatKeuangan: true },
    })
  } catch (error: any) {
    console.error('API GET /api/admin/laporan error:', error)
    return gagal(error?.message || 'Gagal memuat laporan keuangan', 500)
  }
}
