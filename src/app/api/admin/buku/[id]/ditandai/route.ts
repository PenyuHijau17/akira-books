// src/app/api/admin/buku/[id]/ditandai/route.ts
// Daftar akun yang menandai (wishlist) sebuah buku — khusus Admin
// (Biasa/Utama). GR-02: otorisasi server-side. GR-03: DTO daftar putih tanpa
// passwordHash maupun data modal/laba.

import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { butuhAksesAdmin } from '@/lib/rbac'

function gagal(pesan: string, status: number) {
  return NextResponse.json({ error: pesan }, { status })
}

type BarisPenandai = {
  id: string
  name: string | null
  email: string
  whatsapp: string | null
  avatarUrl: string | null
  role: string
  isActive: boolean
  createdAt: Date | string
}

function isoAtauNull(nilai: Date | string | null | undefined): string | null {
  if (!nilai) return null
  const tanggal = nilai instanceof Date ? nilai : new Date(nilai)
  return Number.isNaN(tanggal.getTime()) ? null : tanggal.toISOString()
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Sesi tidak valid. Silakan masuk kembali.', 401)
    if (!butuhAksesAdmin(user.role)) {
      return gagal('Hanya admin yang dapat melihat daftar penandai buku', 403)
    }

    const { id } = await context.params
    const db = prisma()

    const buku = await db.book.findUnique({
      where: { id },
      select: { id: true, title: true },
    })
    if (!buku) return gagal('Buku tidak ditemukan', 404)

    const tandaan = await db.wishlistItem.findMany({
      where: { bookId: id },
      orderBy: { createdAt: 'desc' },
      select: { userId: true, createdAt: true },
    })

    const daftarTandaan = tandaan as Array<{ userId: string; createdAt: Date }>
    const idPengguna = Array.from(
      new Set(daftarTandaan.map((item) => String(item.userId)))
    )

    const pengguna = idPengguna.length
      ? ((await db.user.findMany({
          where: { id: { in: idPengguna } },
          select: {
            id: true,
            name: true,
            email: true,
            whatsapp: true,
            avatarUrl: true,
            role: true,
            isActive: true,
            createdAt: true,
          },
        })) as BarisPenandai[])
      : []

    const petaPengguna = new Map(
      pengguna.map((baris) => [String(baris.id), baris])
    )

    const penandai = daftarTandaan
      .map((item) => {
        const akun = petaPengguna.get(String(item.userId))
        if (!akun) return null
        return {
          id: String(akun.id),
          nama: String(akun.name ?? '').trim() || 'Tanpa nama',
          email: String(akun.email ?? '').trim(),
          whatsapp: akun.whatsapp ? String(akun.whatsapp) : null,
          avatarUrl: akun.avatarUrl ? String(akun.avatarUrl) : null,
          peran: String(akun.role || 'CUSTOMER'),
          isActive: Boolean(akun.isActive),
          tanggalDaftar: isoAtauNull(akun.createdAt),
          ditandaiPada: isoAtauNull(item.createdAt),
        }
      })
      .filter((baris): baris is NonNullable<typeof baris> => Boolean(baris))

    return NextResponse.json({
      buku: { id: String(buku.id), title: String(buku.title ?? '') },
      penandai,
      total: penandai.length,
    })
  } catch (error) {
    console.error('API GET /api/admin/buku/[id]/ditandai error:', error)
    return gagal('Gagal mengambil daftar penandai buku', 500)
  }
}
