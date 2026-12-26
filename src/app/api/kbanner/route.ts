import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { BANNER_UTAMA_BAWAAN, ID_BANNER_UTAMA } from '@/lib/bannerUtama'

// GET /api/kbanner - Carousel banner aktif untuk publik
// Hanya mengembalikan field yang aman ditampilkan (tanpa data internal/audit).
export async function GET() {
  try {
    const rows = await prisma().banner.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { sortOrder: 'asc' },
      select: {
        id: true,
        title: true,
        description: true,
        imageUrl: true,
        url: true,
        sortOrder: true,
      },
    })

    const daftar = rows as Array<{
      id: string
      title: string | null
      description: string | null
      imageUrl: string
      url: string | null
      sortOrder: number
    }>
    const adaUtama = daftar.some((b) => b.id === ID_BANNER_UTAMA)
    // Banner Utama (hero default) selalu menjadi Banner ke-1.
    const banners = adaUtama
      ? [
          ...daftar.filter((b) => b.id === ID_BANNER_UTAMA),
          ...daftar.filter((b) => b.id !== ID_BANNER_UTAMA),
        ]
      : [BANNER_UTAMA_BAWAAN, ...daftar]

    return NextResponse.json({ banners })
  } catch (error: unknown) {
    console.error('Error fetching public banners:', error)
    return NextResponse.json(
      { error: 'Gagal mengambil data banner' },
      { status: 500 }
    )
  }
}
