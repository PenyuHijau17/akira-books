// src/app/api/store-status/route.ts
// Status Toko Libur / Tutup Toko — otorisasi server-side (GR-02),
// alasan wajib dari Admin Utama, riwayat dengan actor asli, dan audit
// append-only (GR-06). 100% Bahasa Indonesia.

import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSessionUser } from '@/lib/auth'
import { catatAudit } from '@/lib/pembayaranServer'
import { pesanHasilStatusToko, validasiAlasanTutup } from '@/lib/statusToko'

function gagal(pesan: string, status: number) {
  return NextResponse.json({ success: false, error: pesan }, { status })
}

// GET /api/store-status — status toko saat ini (publik, tanpa data sensitif).
export async function GET() {
  try {
    const client = prisma()
    // Kompatibel dengan data lama yang id-nya uuid, bukan '1'.
    const didapat = await client.storeStatus.findFirst({
      orderBy: { updatedAt: 'desc' },
    })
    const status =
      didapat ??
      (await client.storeStatus.create({
        data: { id: '1', isOpen: true },
      }))

    return NextResponse.json({
      isOpen: status.isOpen,
      activeClosureReason: status.activeClosureReason,
      lastUpdated: status.updatedAt,
    })
  } catch (error) {
    console.error('Error fetching store status:', error)
    return gagal('Gagal mengambil status toko', 500)
  }
}

// POST /api/store-status — ubah status toko (hanya Admin Utama).
export async function POST(request: Request) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Sesi tidak valid. Silakan masuk kembali.', 401)
    if (user.role !== 'ADMIN_UTAMA') {
      return gagal('Hanya Admin Utama yang dapat mengubah status toko', 403)
    }

    const body = await request.json().catch(() => null)
    const isOpen = body?.isOpen

    if (typeof isOpen !== 'boolean') {
      return gagal('Parameter isOpen wajib diisi', 400)
    }

    let alasan = ''
    if (!isOpen) {
      const hasil = validasiAlasanTutup(body?.reason)
      if (!hasil.valid) {
        return gagal(hasil.pesan ?? 'Alasan tutup toko wajib diisi', 400)
      }
      alasan = hasil.alasan
    }

    const client = prisma()
    const tersimpan = await client.$transaction(async (tx: any) => {
      const sebelumnya = await tx.storeStatus.findFirst({
        orderBy: { updatedAt: 'desc' },
      })
      const nilaiBaru = {
        isOpen,
        activeClosureReason: isOpen ? null : alasan,
        updatedAt: new Date(),
      }

      const status = sebelumnya
        ? await tx.storeStatus.update({
            where: { id: sebelumnya.id },
            data: nilaiBaru,
          })
        : await tx.storeStatus.create({
            data: { id: '1', ...nilaiBaru },
          })

      if (!isOpen) {
        await tx.storeClosureHistory.create({
          data: {
            closedAt: new Date(),
            actorNameSnapshot: user.name ?? user.email,
            actorRoleSnapshot: 'ADMIN_UTAMA',
            lastReason: alasan,
            actorUserId: user.id,
          },
        })
      }

      await catatAudit({
        client: tx,
        actorId: user.id,
        actorRole: 'ADMIN_UTAMA',
        action: isOpen ? 'BUKA_TOKO' : 'TUTUP_TOKO',
        targetEntity: 'STORE_STATUS',
        targetId: status.id,
        oldValue: {
          isOpen: sebelumnya?.isOpen ?? true,
          activeClosureReason: sebelumnya?.activeClosureReason ?? null,
        },
        newValue: {
          isOpen,
          activeClosureReason: isOpen ? null : alasan,
        },
        reason: isOpen ? null : alasan,
      })

      return status
    })

    return NextResponse.json({
      success: true,
      data: tersimpan,
      message: pesanHasilStatusToko(isOpen),
    })
  } catch (error: any) {
    console.error('Error updating store status:', error)
    return gagal(error?.message || 'Gagal memperbarui status toko', 500)
  }
}
