// src/app/api/admin/pembeli/route.ts
// Pencarian ringan akun pembeli terdaftar untuk kolom pembeli opsional pada
// Modal Catat Penjualan & Edit Transaksi. Hanya Admin (Biasa/Utama) yang boleh
// mengakses (GR-02). DTO daftar putih: id, nama, email — tanpa data sensitif (GR-03).

import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { normalisasiPembeliRingkas } from '@/lib/penjualanOffline'

function gagal(pesan: string, status: number) {
  return NextResponse.json({ error: pesan }, { status })
}

export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Silakan masuk terlebih dahulu', 401)
    if (user.role !== 'ADMIN_BIASA' && user.role !== 'ADMIN_UTAMA') {
      return gagal('Akses ditolak', 403)
    }

    const { searchParams } = new URL(request.url)
    const cari = String(searchParams.get('cari') || '').trim().slice(0, 100)

    const rows = await prisma().user.findMany({
      where: {
        isActive: true,
        role: { not: 'ADMIN_UTAMA' },
        ...(cari
          ? {
              OR: [
                { name: { contains: cari, mode: 'insensitive' as const } },
                { email: { contains: cari, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
      orderBy: { name: 'asc' },
      take: 20,
      select: { id: true, name: true, email: true },
    })

    return NextResponse.json({
      daftar: (rows as Array<any>)
        .map((row) => normalisasiPembeliRingkas(row))
        .filter((row): row is NonNullable<typeof row> => Boolean(row)),
    })
  } catch (error: any) {
    console.error('API GET /api/admin/pembeli error:', error)
    return gagal('Gagal mencari data pembeli', 500)
  }
}
