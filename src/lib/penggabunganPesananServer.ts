// src/lib/penggabunganPesananServer.ts
// Peleburan pesanan saat satu bukti pembayaran QRIS gabungan disetujui final oleh
// Admin Utama. Semua langkah berjalan di dalam transaksi pemanggil yang sudah
// mengunci pesanan utama (GR-02). Item & nominal dipindahkan ke pesanan utama;
// pesanan pendukung ditandai DIBATALKAN dengan rujukan mergedIntoOrderId agar di
// Pesanan Saya dan antrean Admin hanya tampil satu pesanan menyatu.
// Stok tertahan TIDAK dilepas: reservation-nya berpindah bersama item ke pesanan
// utama, sehingga tetap konsisten sampai buku diserahkan atau pesanan utama batal.

import {
  buatNotifikasi,
  catatAudit,
  catatRiwayatStatus,
  selesaikanReminder,
} from '@/lib/pembayaranServer'
import { selesaikanPengingatJadwal } from '@/lib/jadwalServer'
import {
  labelPesananDilebur,
  rencanaPenggabungan,
  type PesananRingkasGabungan,
} from '@/lib/penggabunganPesanan'

type AktorGabungan = { id: string; role: string }

export type HasilPenggabungan = {
  dilebur: Array<{ id: string; orderNumber: string; totalAmount: number }>
  totalTambahan: number
}

/** Ambil pesanan pendukung dari satu bukti, lalu lebur ke pesanan utama. */
export async function gabungkanPesananSatuBukti(args: {
  tx: any
  utama: {
    id: string
    orderNumber: string
    customerId: string
    totalAmount: number
  }
  buktiId: string | null
  actor: AktorGabungan
  sekarang: Date
}): Promise<HasilPenggabungan> {
  const kosong: HasilPenggabungan = { dilebur: [], totalTambahan: 0 }
  const { tx, utama, buktiId, actor, sekarang } = args
  if (!buktiId) return kosong

  const alokasi = await tx.orderPaymentAllocation.findMany({
    where: { paymentEvidenceId: buktiId },
    select: { orderId: true, allocatedAmount: true },
  })
  const nominalAlokasi = new Map<string, number>()
  for (const baris of alokasi as Array<{ orderId: string; allocatedAmount: number }>) {
    nominalAlokasi.set(
      baris.orderId,
      (nominalAlokasi.get(baris.orderId) || 0) + Number(baris.allocatedAmount || 0)
    )
  }
  const idPendukung = [...nominalAlokasi.keys()].filter((id) => id !== utama.id)
  if (idPendukung.length === 0) return kosong

  const daftar: PesananRingkasGabungan[] = await tx.order.findMany({
    where: { id: { in: idPendukung } },
    select: {
      id: true,
      orderNumber: true,
      customerId: true,
      orderStatus: true,
      totalAmount: true,
      mergedIntoOrderId: true,
      createdAt: true,
    },
  })

  const rencana = rencanaPenggabungan({ utama, lain: daftar })
  if (!rencana.boleh) return kosong

  // Kunci berurutan agar tidak ada proses lain yang menyentuh pesanan pendukung.
  const idTerurut = rencana.dilebur.map((p) => p.id).sort()
  for (const id of idTerurut) {
    const terkunci = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "Order" WHERE id = ${id} FOR UPDATE
    `
    if (terkunci.length === 0) {
      throw new Error('Pesanan pendukung tidak ditemukan')
    }
  }

  const dilebur: HasilPenggabungan['dilebur'] = []
  let totalTambahan = 0

  for (const kandidat of rencana.dilebur) {
    const pesanan = await tx.order.findUnique({ where: { id: kandidat.id } })
    if (!pesanan) continue
    if (pesanan.orderStatus !== 'MENUNGGU_PEMBAYARAN') continue
    if (pesanan.mergedIntoOrderId) continue
    if (pesanan.customerId !== utama.customerId) continue

    // 1. Pindahkan seluruh item buku ke pesanan utama (snapshot tetap utuh).
    await tx.orderItem.updateMany({
      where: { orderId: pesanan.id },
      data: { orderId: utama.id, orderOrderId: utama.id },
    })

    // 2. Alokasi bukti ini ikut pindah nominalnya ke pesanan utama.
    const nominal = Number(nominalAlokasi.get(pesanan.id) || 0)
    await tx.orderPaymentAllocation.deleteMany({
      where: { orderId: pesanan.id, paymentEvidenceId: buktiId },
    })
    if (nominal > 0) {
      const diperbarui = await tx.orderPaymentAllocation.updateMany({
        where: { orderId: utama.id, paymentEvidenceId: buktiId },
        data: { allocatedAmount: { increment: nominal } },
      })
      if (diperbarui.count === 0) {
        await tx.orderPaymentAllocation.create({
          data: {
            orderId: utama.id,
            orderOrderId: utama.id,
            paymentEvidenceId: buktiId,
            paymentEvidenceUserId: pesanan.customerUserId || utama.customerId,
            allocatedAmount: nominal,
          },
        })
      }
    }

    // 3. Tandai pesanan pendukung: dilebur, bukan dibatalkan biasa.
    //    Status bukti ikut TERVERIFIKASI agar pesanan ini tidak lagi muncul di
    //    antrean verifikasi pembayaran admin (list sudah difilter tambahan).
    await tx.order.update({
      where: { id: pesanan.id },
      data: {
        orderStatus: 'DIBATALKAN',
        mergedIntoOrderId: utama.id,
        paymentProofStatus: 'TERVERIFIKASI',
        paymentReviewStatus: 'DISETUJUI',
        cancelledAt: sekarang,
        cancelledById: actor.id,
        cancelledByRole: actor.role,
        cancelReason: `Dilebur ke pesanan ${utama.orderNumber} karena satu bukti pembayaran gabungan.`,
        // Reservation tidak dilepas; item sudah berpindah ke pesanan utama.
        stockReleased: true,
        stockReleasedAt: sekarang,
        stockReleasedById: actor.id,
        methodChangeStatus: 'TIDAK_ADA',
        pausedAt: null,
        pausedRemainingSeconds: null,
      },
    })

    await catatRiwayatStatus({
      orderId: pesanan.id,
      domain: 'ORDER',
      oldStatus: pesanan.orderStatus,
      newStatus: 'DIBATALKAN',
      reason: `Dilebur ke pesanan ${utama.orderNumber} (satu bukti pembayaran gabungan)`,
      actorId: actor.id,
      actorRole: actor.role,
      client: tx,
    })
    await selesaikanReminder({
      orderId: pesanan.id,
      types: ['PENGINGAT_BUKTI', 'PENGINGAT_PUTUSAN'],
      client: tx,
    })
    await selesaikanPengingatJadwal(tx, pesanan.id)

    totalTambahan += Number(pesanan.totalAmount || 0)
    dilebur.push({
      id: pesanan.id,
      orderNumber: pesanan.orderNumber,
      totalAmount: Number(pesanan.totalAmount || 0),
    })
  }

  if (dilebur.length === 0) return kosong

  // 4. Nominal pesanan utama bertambah sesuai total pesanan yang dilebur.
  await tx.order.update({
    where: { id: utama.id },
    data: { totalAmount: { increment: totalTambahan } },
  })

  const pesanGabungan = labelPesananDilebur(utama, dilebur)
  await buatNotifikasi({
    userId: utama.customerId,
    groupKey: `pesanan:gabung:${utama.id}:${sekarang.getTime()}`,
    message: pesanGabungan,
    client: tx,
  })
  await catatAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: 'GABUNG_PESANAN_BUKTI_GABUNGAN',
    targetEntity: 'Order',
    targetId: utama.id,
    oldValue: {
      pesananUtama: utama.orderNumber,
      totalAmount: utama.totalAmount,
      dilebur: dilebur.map((p) => p.orderNumber),
    },
    newValue: {
      pesananUtama: utama.orderNumber,
      totalAmount: utama.totalAmount + totalTambahan,
      dilebur: dilebur.map((p) => p.orderNumber),
    },
    reason: 'Bukti pembayaran gabungan disetujui final; item & nominal dilebur ke pesanan utama',
    client: tx,
  })

  return { dilebur, totalTambahan }
}
