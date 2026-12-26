// src/lib/bannerUtamaServer.ts
// Helper server untuk memastikan baris Banner Utama (hero default) tersedia
// di database. Dipanggil dari endpoint admin agar Kelola Banner selalu dapat
// menampilkan & mengedit Banner ke-1 meskipun migrasi belum terpasang.

import {
  DESKRIPSI_BANNER_UTAMA,
  GAMBAR_BANNER_UTAMA,
  ID_BANNER_UTAMA,
  JUDUL_BANNER_UTAMA,
} from '@/lib/bannerUtama'

type KlienBanner = {
  banner: {
    findUnique: (args: Record<string, unknown>) => Promise<unknown>
    create: (args: Record<string, unknown>) => Promise<unknown>
  }
  user: {
    findFirst: (args: Record<string, unknown>) => Promise<{ id: string } | null>
  }
}

/**
 * Pastikan Banner Utama ada. Bila belum ada, buat dengan pengaju Admin Utama
 * pertama. Kegagalan tidak boleh menggagalkan permintaan utama.
 */
export async function pastikanBannerUtama(client: unknown): Promise<void> {
  const db = client as KlienBanner
  try {
    const ada = await db.banner.findUnique({
      where: { id: ID_BANNER_UTAMA },
      select: { id: true },
    })
    if (ada) return

    const adminUtama = await db.user.findFirst({
      where: { role: 'ADMIN_UTAMA' },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    })
    if (!adminUtama) return

    await db.banner.create({
      data: {
        id: ID_BANNER_UTAMA,
        title: JUDUL_BANNER_UTAMA,
        description: DESKRIPSI_BANNER_UTAMA,
        imageUrl: GAMBAR_BANNER_UTAMA,
        url: null,
        sortOrder: -1,
        status: 'ACTIVE',
        submittedById: adminUtama.id,
      },
    })
  } catch (error) {
    console.error('Gagal memastikan Banner Utama:', error)
  }
}
