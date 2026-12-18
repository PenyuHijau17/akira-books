// src/app/api/store-status/route.ts
// Status Toko Libur / Tutup Toko — otorisasi server-side (GR-02),
// alasan wajib dari Admin Utama, riwayat dengan actor asli, dan audit
// append-only (GR-06). 100% Bahasa Indonesia.

import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSessionUser } from '@/lib/auth'
import { catatAudit } from '@/lib/pembayaranServer'
import {
  pesanHasilStatusToko,
  validasiAlasanTutup,
  validasiNomorWhatsapp,
} from '@/lib/statusToko'
import { verifikasiPasswordAdminUtama } from '@/lib/verifikasiPasswordAdmin'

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
      whatsappNumber: status.whatsappNumber ?? null,
      lastUpdated: status.updatedAt,
    })
  } catch (error) {
    console.error('Error fetching store status:', error)
    return gagal('Gagal mengambil status toko', 500)
  }
}

// POST /api/store-status — buka/tutup toko (hanya Admin Utama).
// Perubahan nomor WhatsApp tidak dilayani di sini agar selalu melewati
// verifikasi Kata Sandi Admin Utama pada PATCH.
export async function POST(request: Request) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Sesi tidak valid. Silakan masuk kembali.', 401)
    if (user.role !== 'ADMIN_UTAMA') {
      return gagal('Hanya Admin Utama yang dapat mengubah status toko', 403)
    }

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return gagal('Data pengaturan toko tidak valid', 400)
    }

    if (Object.prototype.hasOwnProperty.call(body, 'whatsappNumber')) {
      return gagal(
        'Perubahan nomor WhatsApp harus melalui PATCH dengan Kata Sandi Admin Utama',
        400
      )
    }

    if (!Object.prototype.hasOwnProperty.call(body, 'isOpen')) {
      return gagal('Parameter isOpen wajib diisi', 400)
    }
    if (typeof body.isOpen !== 'boolean') {
      return gagal('Parameter isOpen wajib diisi', 400)
    }

    const isOpen = body.isOpen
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
      const alasanBaru = isOpen ? null : alasan

      const nilaiBaru = {
        isOpen,
        activeClosureReason: alasanBaru,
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
          whatsappNumber: sebelumnya?.whatsappNumber ?? null,
        },
        newValue: {
          isOpen,
          activeClosureReason: alasanBaru,
          whatsappNumber: sebelumnya?.whatsappNumber ?? null,
        },
        reason: !isOpen ? alasan : null,
      })

      return status
    })

    return NextResponse.json({
      success: true,
      data: tersimpan,
      message: pesanHasilStatusToko(isOpen),
    })
  } catch (error: unknown) {
    console.error('Error updating store status:', error)
    return gagal(
      error instanceof Error ? error.message : 'Gagal memperbarui status toko',
      500
    )
  }
}

// PATCH /api/store-status — ubah nomor WhatsApp toko (hanya Admin Utama).
// Wajib Kata Sandi Admin Utama yang dicocokkan dengan hash di database;
// kata sandi tidak pernah disimpan di audit maupun dikembalikan ke klien.
export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Sesi tidak valid. Silakan masuk kembali.', 401)
    if (user.role !== 'ADMIN_UTAMA') {
      return gagal('Hanya Admin Utama yang dapat mengubah nomor WhatsApp toko', 403)
    }

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return gagal('Data pengaturan toko tidak valid', 400)
    }
    if (!Object.prototype.hasOwnProperty.call(body, 'whatsappNumber')) {
      return gagal('Parameter whatsappNumber wajib diisi', 400)
    }

    const adminPassword = body?.adminPassword
    if (!adminPassword) {
      return gagal('Kata Sandi Admin Utama wajib diisi', 400)
    }
    const sah = await verifikasiPasswordAdminUtama(user.id, adminPassword)
    if (!sah) {
      return gagal('Kata Sandi Admin Utama tidak valid', 401)
    }

    const cekNomor = validasiNomorWhatsapp(body.whatsappNumber)
    if (!cekNomor.valid) {
      return gagal(cekNomor.pesan ?? 'Nomor WhatsApp tidak valid', 400)
    }
    // String kosong menghapus nomor agar tombol WhatsApp disembunyikan.
    const nomorBaru = cekNomor.nomor || null

    const client = prisma()
    const tersimpan = await client.$transaction(async (tx: any) => {
      const sebelumnya = await tx.storeStatus.findFirst({
        orderBy: { updatedAt: 'desc' },
      })
      const nilaiBaru = {
        whatsappNumber: nomorBaru,
        updatedAt: new Date(),
      }
      const status = sebelumnya
        ? await tx.storeStatus.update({
            where: { id: sebelumnya.id },
            data: nilaiBaru,
          })
        : await tx.storeStatus.create({
            data: { id: '1', isOpen: true, ...nilaiBaru },
          })

      await catatAudit({
        client: tx,
        actorId: user.id,
        actorRole: 'ADMIN_UTAMA',
        action: 'UBAH_NOMOR_WHATSAPP_TOKO',
        targetEntity: 'STORE_STATUS',
        targetId: status.id,
        oldValue: { whatsappNumber: sebelumnya?.whatsappNumber ?? null },
        newValue: { whatsappNumber: nomorBaru },
        reason: null,
      })

      return status
    })

    return NextResponse.json({
      success: true,
      data: tersimpan,
      message: nomorBaru
        ? 'Nomor WhatsApp toko berhasil disimpan'
        : 'Nomor WhatsApp toko dinonaktifkan',
    })
  } catch (error: unknown) {
    console.error('Error updating store WhatsApp number:', error)
    return gagal(
      error instanceof Error ? error.message : 'Gagal menyimpan nomor WhatsApp',
      500
    )
  }
}
