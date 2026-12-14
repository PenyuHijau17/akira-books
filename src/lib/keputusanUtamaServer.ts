// src/lib/keputusanUtamaServer.ts
// Pelaksana keputusan utama (pembayaran & jadwal) yang dipakai baik oleh endpoint
// lama maupun oleh penyimpanan sekaligus di /api/admin/pesanan/[orderId].
// Satu transaksi yang sama dapat memanggil kedua fungsi ini sehingga semua
// keputusan tersimpan atomik. Otorisasi/state machine tetap divalidasi di sini
// (GR-02), dan setiap keputusan masuk AdminAuditLog append-only (GR-06).

import {
  ajukanPemeriksaanAwal,
  putuskanFinal,
  type StateVerifikasi,
} from '@/lib/pembayaran'
import {
  buatNotifikasi,
  buatReminder,
  catatAudit,
  catatRiwayatStatus,
  notifikasiAdmins,
  selesaikanReminder,
} from '@/lib/pembayaranServer'
import {
  statusPesananSetelahJadwalDisetujui,
  statusSetelahSetujuAdmin,
  statusSetelahTolakAdmin,
  validasiAlasan,
  validasiTanggalPengambilan,
} from '@/lib/jadwal'
import {
  notifikasiJadwal,
  selesaikanPengingatJadwal,
} from '@/lib/jadwalServer'
import { gabungkanPesananSatuBukti } from '@/lib/penggabunganPesananServer'

type AktorKeputusan = { id: string; role: 'ADMIN_BIASA' | 'ADMIN_UTAMA' }

export type ArgumenKeputusanPembayaran = {
  tx: any
  orderId: string
  order: any
  bukti: any | null
  state: StateVerifikasi
  actor: AktorKeputusan
  aksi: 'PERIKSA_AWAL' | 'PUTUS_FINAL'
  keputusan: 'DITERUSKAN' | 'DISETUJUI' | 'DITOLAK'
  alasan: string
  sekarang: Date
}

/**
 * Jalankan Konfirmasi/Tolak pembayaran (BR-014, OD-01). Tidak membuka transaksi
 * sendiri — pemanggil yang mengunci Order dan mengelola transaction.
 */
export async function jalankanKeputusanPembayaranUtama(
  args: ArgumenKeputusanPembayaran
): Promise<Record<string, unknown>> {
  const { tx, orderId, order, bukti, state, actor, aksi, alasan, sekarang } = args
  let ringkasan: Record<string, unknown> = {}

  if (order?.mergedIntoOrderId) {
    throw new Error('Pesanan ini sudah dilebur ke pesanan utama pembayaran gabungan')
  }

  if (aksi === 'PERIKSA_AWAL') {
    const keputusan = args.keputusan
    if (keputusan !== 'DITERUSKAN' && keputusan !== 'DITOLAK') {
      throw new Error('Keputusan pemeriksaan tidak valid')
    }
    const hasil = ajukanPemeriksaanAwal(state, actor, keputusan, alasan)
    if (!hasil.boleh) throw new Error(hasil.alasan || 'Ditolak')

    const statusBukti = hasil.statusBuktiAkhir
    await tx.order.update({
      where: { id: orderId },
      data: {
        paymentReviewStatus: hasil.state.paymentReviewStatus,
        paymentReviewerId: hasil.state.paymentReviewerId,
        paymentProofStatus: statusBukti,
        paymentRejectReason: keputusan === 'DITOLAK' ? alasan : null,
      },
    })
    if (bukti) {
      await tx.paymentEvidence.update({
        where: { id: bukti.id },
        data: {
          status: statusBukti,
          initialCheckedById: actor.id,
          initialCheckedAt: sekarang,
          rejectionReason: keputusan === 'DITOLAK' ? alasan : null,
        },
      })
    }
    await tx.paymentVerificationRecord.create({
      data: {
        orderId,
        evidenceId: bukti?.id || '',
        stage: 'PEMERIKSAAN_AWAL',
        decision: keputusan,
        actorId: actor.id,
        actorRole: actor.role,
        reason: alasan || null,
      },
    })
    await catatRiwayatStatus({
      orderId,
      domain: 'PAYMENT',
      oldStatus: order.paymentProofStatus,
      newStatus: statusBukti,
      reason:
        keputusan === 'DITERUSKAN'
          ? 'Pemeriksaan awal diteruskan ke Admin Utama'
          : `Pemeriksaan awal menolak bukti: ${alasan}`,
      actorId: actor.id,
      actorRole: actor.role,
      client: tx,
    })

    if (keputusan === 'DITERUSKAN') {
      await selesaikanReminder({ orderId, types: ['PENGINGAT_BUKTI'], client: tx })
      await buatReminder({ orderId, type: 'PENGINGAT_PUTUSAN', client: tx })
      await notifikasiAdmins({
        groupKey: `putusan:menunggu:${orderId}:${sekarang.getTime()}`,
        message: `Bukti pesanan ${order.orderNumber} menunggu putusan final Admin Utama.`,
        client: tx,
      })
    } else {
      await selesaikanReminder({
        orderId,
        types: ['PENGINGAT_BUKTI', 'PENGINGAT_PUTUSAN'],
        client: tx,
      })
      await buatNotifikasi({
        userId: order.customerId,
        groupKey: `bukti:ditolak-awal:${orderId}:${sekarang.getTime()}`,
        message: `Bukti pesanan ${order.orderNumber} perlu diganti. Alasan: ${alasan}`,
        client: tx,
      })
    }

    await catatAudit({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'PERIKSA_AWAL_PEMBAYARAN',
      targetEntity: 'PaymentEvidence',
      targetId: bukti?.id || orderId,
      oldValue: { status: order.paymentProofStatus },
      newValue: { status: statusBukti, keputusan },
      reason: alasan || 'Pemeriksaan awal diteruskan',
      client: tx,
    })
    ringkasan = {
      keputusan,
      statusBukti,
      statusReview: hasil.state.paymentReviewStatus,
    }
    return ringkasan
  }

  const keputusan = args.keputusan
  if (keputusan !== 'DISETUJUI' && keputusan !== 'DITOLAK') {
    throw new Error('Keputusan final tidak valid')
  }
  const hasil = putuskanFinal(state, actor, keputusan, alasan, order.pickupStatus)
  if (!hasil.boleh) throw new Error(hasil.alasan || 'Ditolak')

  const statusBuktiAkhir = hasil.statusBuktiAkhir
  const statusOrder = hasil.state.orderStatus
  await tx.order.update({
    where: { id: orderId },
    data: {
      orderStatus: statusOrder,
      paymentProofStatus: statusBuktiAkhir,
      paymentReviewStatus: hasil.state.paymentReviewStatus,
      paymentRejectedCount: hasil.state.paymentRejectedCount,
      paymentRejectReason: keputusan === 'DITOLAK' ? alasan : null,
      paidAt: keputusan === 'DISETUJUI' ? sekarang : null,
    },
  })
  if (bukti) {
    await tx.paymentEvidence.update({
      where: { id: bukti.id },
      data: {
        status: statusBuktiAkhir,
        rejectionCount: hasil.state.paymentRejectedCount,
        rejectionReason: keputusan === 'DITOLAK' ? alasan : null,
        finalApprovedById: keputusan === 'DISETUJUI' ? actor.id : null,
        finalDecisionAt: sekarang,
      },
    })
  }
  await tx.paymentVerificationRecord.create({
    data: {
      orderId,
      evidenceId: bukti?.id || '',
      stage: 'KEPUTUSAN_FINAL',
      decision: keputusan,
      actorId: actor.id,
      actorRole: actor.role,
      reason: alasan || null,
    },
  })
  await catatRiwayatStatus({
    orderId,
    domain: 'PAYMENT',
    oldStatus: order.paymentProofStatus,
    newStatus: statusBuktiAkhir,
    reason: `Putusan final Admin Utama: ${keputusan}`,
    actorId: actor.id,
    actorRole: actor.role,
    client: tx,
  })
  if (statusOrder !== order.orderStatus) {
    await catatRiwayatStatus({
      orderId,
      domain: 'ORDER',
      oldStatus: order.orderStatus,
      newStatus: statusOrder,
      reason: 'Pembayaran disetujui final Admin Utama (OD-01)',
      actorId: actor.id,
      actorRole: actor.role,
      client: tx,
    })
  }
  await selesaikanReminder({
    orderId,
    types: ['PENGINGAT_BUKTI', 'PENGINGAT_PUTUSAN'],
    client: tx,
  })
  await buatNotifikasi({
    userId: order.customerId,
    groupKey: `pembayaran:putusan:${orderId}:${sekarang.getTime()}`,
    message:
      keputusan === 'DISETUJUI'
        ? `Pembayaran pesanan ${order.orderNumber} disetujui.`
        : `Pembayaran pesanan ${order.orderNumber} ditolak. Alasan: ${alasan}`,
    client: tx,
  })
  await catatAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: 'PUTUS_FINAL_PEMBAYARAN',
    targetEntity: 'Order',
    targetId: orderId,
    oldValue: { orderStatus: order.orderStatus, statusBukti: order.paymentProofStatus },
    newValue: { orderStatus: statusOrder, statusBukti: statusBuktiAkhir },
    reason: alasan || 'Persetujuan final Admin Utama',
    client: tx,
  })

  // Satu bukti dapat mencakup beberapa pesanan (OD-03). Setelah pembayaran final
  // disetujui, seluruh item & nominal pesanan pendukung dilebur ke pesanan ini
  // agar hanya tersisa satu data pesanan yang menyatu di semua daftar.
  let pesananDilebur: Array<{ id: string; orderNumber: string; totalAmount: number }> = []
  if (keputusan === 'DISETUJUI' && bukti?.id) {
    const gabungan = await gabungkanPesananSatuBukti({
      tx,
      utama: {
        id: orderId,
        orderNumber: order.orderNumber,
        customerId: order.customerId,
        totalAmount: Number(order.totalAmount || 0),
      },
      buktiId: bukti.id,
      actor,
      sekarang,
    })
    pesananDilebur = gabungan.dilebur
  }

  return {
    keputusan,
    statusOrder,
    statusBukti: statusBuktiAkhir,
    jumlahPenolakan: hasil.state.paymentRejectedCount,
    pesananDilebur,
  }
}

export type ArgumenKeputusanJadwal = {
  tx: any
  orderId: string
  order: any
  usulan: any | null
  actor: AktorKeputusan
  aksi: 'SETUJU_TANGGAL' | 'SETUJU_PERUBAHAN' | 'TOLAK_TANGGAL' | 'TOLAK_PERUBAHAN'
  alasan: string
  sekarang: Date
}

/** Jalankan Konfirmasi/Tolak jadwal Minggu (BR-006, BR-018, OD-01). */
export async function jalankanKeputusanJadwalUtama(
  args: ArgumenKeputusanJadwal
): Promise<Record<string, unknown>> {
  const { tx, orderId, order, usulan, actor, aksi, alasan, sekarang } = args

  if (aksi === 'SETUJU_TANGGAL' || aksi === 'SETUJU_PERUBAHAN') {
    const statusBaru = statusSetelahSetujuAdmin(order.pickupStatus)
    if (!statusBaru) throw new Error('Tidak ada pengajuan jadwal yang menunggu keputusan')
    let tanggalAktif = order.pickupSundayDate
    if (order.pickupStatus === 'PERUBAHAN_MENUNGGU_PERSETUJUAN') {
      if (!usulan || usulan.jenis !== 'PENGAJUAN_CUSTOMER') {
        throw new Error('Usulan customer tidak ditemukan')
      }
      tanggalAktif = usulan.tanggalBaru
      await tx.jadwalPerubahan.update({
        where: { id: usulan.id },
        data: {
          status: 'DISETUJUI',
          diputuskanOleh: actor.id,
          diputuskanPeran: actor.role,
          alasanKeputusan: alasan || null,
          diputuskanPada: sekarang,
        },
      })
    }
    const cek = validasiTanggalPengambilan(tanggalAktif.toISOString(), sekarang)
    if (!cek.valid || !cek.tanggal) throw new Error(cek.alasan || 'Tanggal tidak sah')

    const statusOrder = statusPesananSetelahJadwalDisetujui({
      orderStatus: order.orderStatus,
      paymentProofStatus: order.paymentProofStatus,
      paymentReviewStatus: order.paymentReviewStatus,
    })
    await tx.order.update({
      where: { id: orderId },
      data: {
        pickupStatus: statusBaru,
        pickupSundayDate: cek.tanggal,
        noShowHoldDeadline: null,
        noShowReason: null,
        ...(statusOrder ? { orderStatus: statusOrder } : {}),
      },
    })
    if (statusOrder && statusOrder !== order.orderStatus) {
      await catatRiwayatStatus({
        orderId,
        domain: 'ORDER',
        oldStatus: order.orderStatus,
        newStatus: statusOrder,
        reason: 'OD-01: pembayaran final lebih dulu; jadwal kini disetujui',
        actorId: actor.id,
        actorRole: actor.role,
        client: tx,
      })
    }
    await catatRiwayatStatus({
      orderId,
      domain: 'PICKUP',
      oldStatus: order.pickupStatus,
      newStatus: statusBaru,
      reason: `Admin menyetujui jadwal ${cek.tanggal.toISOString()}`,
      actorId: actor.id,
      actorRole: actor.role,
      client: tx,
    })
    await selesaikanPengingatJadwal(tx, orderId)
    await catatAudit({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'SETUJU_JADWAL',
      targetEntity: 'Order',
      targetId: orderId,
      oldValue: { pickupStatus: order.pickupStatus, pickupSundayDate: order.pickupSundayDate },
      newValue: { pickupStatus: statusBaru, pickupSundayDate: cek.tanggal },
      reason: alasan || 'Persetujuan jadwal oleh admin',
      client: tx,
    })
    await notifikasiJadwal(
      tx,
      order.customerId,
      `jadwal:disetujui:${orderId}:${sekarang.getTime()}`,
      `Jadwal pesanan ${order.orderNumber} disetujui untuk ${cek.tanggal.toISOString()}.`
    )
    return {
      pickupStatus: statusBaru,
      pickupSundayDate: cek.tanggal,
      orderStatus: statusOrder || order.orderStatus,
    }
  }

  const cekAlasan = validasiAlasan(alasan)
  if (!cekAlasan.valid) throw new Error(cekAlasan.alasan || 'Alasan penolakan wajib diisi')
  const statusBaru = statusSetelahTolakAdmin(order.pickupStatus)
  if (!statusBaru) throw new Error('Tidak ada pengajuan jadwal yang menunggu keputusan')
  if (usulan && usulan.status === 'MENUNGGU_PERSETUJUAN') {
    await tx.jadwalPerubahan.update({
      where: { id: usulan.id },
      data: {
        status: 'DITOLAK',
        diputuskanOleh: actor.id,
        diputuskanPeran: actor.role,
        alasanKeputusan: alasan,
        diputuskanPada: sekarang,
      },
    })
  }
  await tx.order.update({ where: { id: orderId }, data: { pickupStatus: statusBaru } })
  await catatRiwayatStatus({
    orderId,
    domain: 'PICKUP',
    oldStatus: order.pickupStatus,
    newStatus: statusBaru,
    reason: `Admin menolak jadwal: ${alasan}`,
    actorId: actor.id,
    actorRole: actor.role,
    client: tx,
  })
  await selesaikanPengingatJadwal(tx, orderId)
  await catatAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: 'TOLAK_JADWAL',
    targetEntity: 'Order',
    targetId: orderId,
    oldValue: { pickupStatus: order.pickupStatus, pickupSundayDate: order.pickupSundayDate },
    newValue: { pickupStatus: statusBaru },
    reason: alasan,
    client: tx,
  })
  await notifikasiJadwal(
    tx,
    order.customerId,
    `jadwal:ditolak:${orderId}:${sekarang.getTime()}`,
    `Jadwal pesanan ${order.orderNumber} ditolak. Alasan: ${alasan}. Silakan pilih tanggal baru.`
  )
  return { pickupStatus: statusBaru }
}
