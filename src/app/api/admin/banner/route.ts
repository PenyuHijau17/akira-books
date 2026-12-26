import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSessionUser, type SessionUser } from '@/lib/auth'
import { catatAudit } from '@/lib/pembayaranServer'
import {
  BATAS_BANNER_AKTIF,
  batasPengajuanMenunggu,
  statusPenerbitanBanner,
} from '@/lib/bannerStatus'
import { ID_BANNER_UTAMA } from '@/lib/bannerUtama'
import { pastikanBannerUtama } from '@/lib/bannerUtamaServer'

// Tipe minimal banner yang dikembalikan ke klien
type BannerRecord = {
  id: string
  title: string | null
  description: string | null
  imageUrl: string
  url: string | null
  sortOrder: number
  status: string
  submittedById: string
  rejectedById: string | null
  rejectedAt: Date | null
  rejectReason: string | null
  createdAt: Date
}

/**
 * Sembunyikan data sensitif dari Admin Biasa (GR-03):
 * - rejectReason hanya untuk Admin Utama
 * - identitas penolak (rejectedById) tidak pernah dikirim ke Admin Biasa
 */
function sanitizeBanner(banner: BannerRecord, role: SessionUser['role']) {
  const base = {
    id: banner.id,
    title: banner.title,
    description: banner.description,
    imageUrl: banner.imageUrl,
    url: banner.url,
    sortOrder: banner.sortOrder,
    status: banner.status,
    createdAt: banner.createdAt,
    submittedById: banner.submittedById,
  }

  if (role === 'ADMIN_UTAMA') {
    return {
      ...base,
      rejectedById: banner.rejectedById,
      rejectedAt: banner.rejectedAt,
      rejectReason: banner.rejectReason,
    }
  }

  return base
}

// POST /api/admin/banner - Admin mengajukan banner baru (status PENDING)
// Kuota: maksimal 3 PENDING per Admin Biasa
export async function POST(request: Request) {
  try {
    const user = await getSessionUser(request)
    if (!user) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu' }, { status: 401 })
    }

    if (user.role !== 'ADMIN_BIASA' && user.role !== 'ADMIN_UTAMA') {
      return NextResponse.json(
        { error: 'Hanya admin yang boleh mengajukan banner' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const { title, description, imageUrl, url } = body

    if (!imageUrl || String(imageUrl).trim().length === 0) {
      return NextResponse.json({ error: 'Gambar banner wajib diunggah' }, { status: 400 })
    }

    const client = prisma()

    // Status awal ditentukan peran: Admin Utama langsung terbit (ACTIVE),
    // Admin Biasa tetap mengajukan (PENDING).
    const statusAwal = statusPenerbitanBanner(user.role)

    // Kuota 3 PENDING hanya berlaku untuk Admin Biasa. Admin Utama tidak dibatasi.
    const batasMenunggu = batasPengajuanMenunggu(user.role)
    if (batasMenunggu !== null) {
      const pendingCount = await client.banner.count({
        where: { submittedById: user.id, status: 'PENDING' },
      })

      if (pendingCount >= batasMenunggu) {
        return NextResponse.json(
          { error: `Kuota pengajuan banner PENDING maksimal ${batasMenunggu} sudah tercapai` },
          { status: 403 }
        )
      }
    }

    // Penerbitan langsung oleh Admin Utama tetap menghormati kuota banner aktif.
    if (statusAwal === 'ACTIVE') {
      const activeCount = await client.banner.count({ where: { status: 'ACTIVE' } })
      if (activeCount >= BATAS_BANNER_AKTIF) {
        return NextResponse.json(
          { error: `Kuota banner AKTIF maksimal ${BATAS_BANNER_AKTIF} sudah tercapai` },
          { status: 403 }
        )
      }
    }

    const banner = await client.banner.create({
      data: {
        title: title ? String(title) : null,
        description: description ? String(description) : null,
        imageUrl: String(imageUrl).trim(),
        url: url ? String(url).trim() : null,
        status: statusAwal,
        submittedById: user.id,
      },
    })

    // Penerbitan langsung adalah tindakan administratif: catat audit append-only.
    if (statusAwal === 'ACTIVE') {
      await catatAudit({
        actorId: user.id,
        actorRole: user.role,
        action: 'terbitkan_banner',
        targetEntity: 'Banner',
        targetId: banner.id,
        oldValue: {},
        newValue: {
          status: banner.status,
          title: banner.title,
          imageUrl: banner.imageUrl,
          url: banner.url,
        },
        reason: 'Admin Utama menerbitkan banner langsung',
        client,
      })
    }

    return NextResponse.json(
      {
        success: true,
        banner: sanitizeBanner(banner as BannerRecord, user.role),
        message:
          statusAwal === 'ACTIVE'
            ? 'Banner berhasil diterbitkan dan langsung tampil di Beranda & Katalog'
            : 'Banner berhasil diajukan, menunggu persetujuan Admin Utama',
      },
      { status: 201 }
    )
  } catch (error: unknown) {
    console.error('Error creating banner:', error)
    return NextResponse.json({ error: 'Gagal membuat banner' }, { status: 500 })
  }
}

// GET /api/admin/banner - Daftar banner sesuai peran
export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request)
    if (!user) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu' }, { status: 401 })
    }

    if (user.role !== 'ADMIN_BIASA' && user.role !== 'ADMIN_UTAMA') {
      return NextResponse.json(
        { error: 'Hanya admin yang boleh melihat daftar banner' },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const statusFilter = searchParams.get('status') || ''

    // Pastikan Banner Utama (hero default) tersedia saat tab Aktif dibuka.
    if (!statusFilter || statusFilter === 'ACTIVE') {
      await pastikanBannerUtama(prisma())
    }

    const where: {
      status?: string
      OR?: Array<{ submittedById?: string; id?: string }>
      submittedById?: string
    } = {}

    // Admin Biasa hanya melihat banner miliknya sendiri, ditambah Banner Utama
    // (read-only bagi Admin Biasa; pengeditan tetap khusus Admin Utama).
    if (user.role === 'ADMIN_BIASA') {
      where.OR = [{ submittedById: user.id }, { id: ID_BANNER_UTAMA }]
    }
    if (statusFilter) {
      where.status = statusFilter
    }

    const banners = await prisma().banner.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({
      banners: (banners as BannerRecord[]).map((b) => sanitizeBanner(b, user.role)),
    })
  } catch (error: unknown) {
    console.error('Error fetching banners:', error)
    return NextResponse.json({ error: 'Gagal mengambil data banner' }, { status: 500 })
  }
}
