// src/app/api/admin/pesanan/[orderId]/route.ts
// Penyimpanan semua keputusan utama pesanan dalam SATU transaksi: verifikasi
// pembayaran dan keputusan jadwal Pengambilan Minggu. Dipakai oleh tombol
// "Simpan Keputusan" pada halaman /admin/pesanan. Aturan state machine, audit
// append-only, dan notifikasi memakai helper yang sama dengan endpoint lama.
// GR-02: sesi & peran divalidasi di server. GR-03: tidak mengembalikan modal/laba.

import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { susunKeputusanBatch } from '@/lib/keputusanAdminPesanan'
import {
  jalankanKeputusanJadwalUtama,
  jalankanKeputusanPembayaranUtama,
} from '@/lib/keputusanUtamaServer'
import {
  pembayaranSudahFinal,
  penilaianAksiPembayaran,
  type StateVerifikasi,
} from '@/lib/pembayaran'
import { ambilBuktiTerkini } from '@/lib/pembayaranServer'
import { ambilUsulanTertunda } from '@/lib/jadwalServer'
import { saringFieldModal } from '@/lib/pesanan'

function gagal(pesan: string, status: number) {
  return NextResponse.json({ error: pesan }, { status })
}

const PILIHAN_RINGKAS = {
  id: true,
  orderNumber: true,
  orderStatus: true,
  paymentProofStatus: true,
  paymentReviewStatus: true,
  paidAt: true,
  pickupStatus: true,
  pickupSundayDate: true,
  refundStatus: true,
  cancelReason: true,
  cancelledAt: true,
  totalAmount: true,
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Silakan masuk terlebih dahulu', 401)
    if (user.role !== 'ADMIN_BIASA' && user.role !== 'ADMIN_UTAMA') {
      return gagal('Akses ditolak', 403)
    }

    const { orderId } = await params
    const body = await request.json().catch(() => null)
    const permintaan = body?.keputusan || {}
    const { keputusan } = susunKeputusanBatch({
      pembayaran: permintaan.pembayaran || null,
      jadwal: permintaan.jadwal || null,
    })
    const actor = { id: user.id, role: user.role }
    const sekarang = new Date()

    const hasil = await prisma().$transaction(
      async (tx: any) => {
        const terkunci = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "Order" WHERE id = ${orderId} FOR UPDATE
        `
        if (terkunci.length === 0) throw new Error('Pesanan tidak ditemukan')

        const ringkasan: Record<string, unknown> = {}

        if (keputusan.pembayaran) {
          const order = await tx.order.findUnique({ where: { id: orderId } })
          if (!order) throw new Error('Pesanan tidak ditemukan')
          const bukti = await ambilBuktiTerkini(orderId, tx)
          const penilaian = penilaianAksiPembayaran(keputusan.pembayaran.action, {
            sudahFinal: pembayaranSudahFinal(order),
            adaBukti: Boolean(bukti),
            paymentProofStatus: order.paymentProofStatus,
            paymentReviewStatus: order.paymentReviewStatus,
          })
          if (!penilaian.boleh) {
            throw new Error(penilaian.alasan || 'Aksi pembayaran tidak tersedia')
          }
          const state: StateVerifikasi = {
            orderStatus: order.orderStatus,
            paymentProofStatus: order.paymentProofStatus,
            paymentReviewStatus: order.paymentReviewStatus,
            paymentReviewerId: order.paymentReviewerId,
            paymentRejectedCount: order.paymentRejectedCount,
          }
          ringkasan.pembayaran = await jalankanKeputusanPembayaranUtama({
            tx,
            orderId,
            order,
            bukti,
            state,
            actor,
            aksi: keputusan.pembayaran.action,
            keputusan: keputusan.pembayaran.keputusan,
            alasan: keputusan.pembayaran.alasan,
            sekarang,
          })
        }

        if (keputusan.jadwal) {
          // Baca ulang setelah pembayaran diubah dalam transaksi yang sama agar
          // OD-01 (status pesanan mengikuti pembayaran final + jadwal) tetap benar.
          const order = await tx.order.findUnique({ where: { id: orderId } })
          if (!order) throw new Error('Pesanan tidak ditemukan')
          const usulan = await ambilUsulanTertunda(tx, orderId)
          ringkasan.jadwal = await jalankanKeputusanJadwalUtama({
            tx,
            orderId,
            order,
            usulan,
            actor,
            aksi: keputusan.jadwal.action,
            alasan: keputusan.jadwal.alasan,
            sekarang,
          })
        }

        const pesanan = await tx.order.findUnique({
          where: { id: orderId },
          select: PILIHAN_RINGKAS,
        })
        return { ringkasan, pesanan }
      },
      { maxWait: 20000, timeout: 30000, isolationLevel: 'Serializable' }
    )

    return NextResponse.json({
      success: true,
      pesan: 'Semua keputusan berhasil disimpan.',
      ...saringFieldModal(hasil),
    })
  } catch (error: any) {
    console.error('API POST /api/admin/pesanan/[orderId] error:', error)
    return gagal(error?.message || 'Gagal menyimpan keputusan', 409)
  }
}
