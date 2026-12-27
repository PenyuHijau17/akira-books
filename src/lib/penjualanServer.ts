// src/lib/penjualanServer.ts
// Helper server-side Tahap 11: pencatatan penjualan offline atomik, penyesuaian keranjang,
// dan agregasi laporan keuangan. Semua akses DB memakai prisma()/client transaksi (GR-03).

import prisma from '@/lib/prisma'
import { statusBukuOtomatis } from '@/lib/bukuTampilan'
import { buatNotifikasi, catatAudit } from '@/lib/pembayaranServer'
import {
  hitungPenyesuaianKeranjang,
  pesanPenyesuaianKeranjang,
} from '@/lib/keranjang'
import { saringFieldModal } from '@/lib/pesanan'
import {
  bolehLihatModalLaba,
  normalisasiIdPembeli,
  normalisasiSaluranPenjualan,
  pendapatanPenjualanOffline,
  rencanaPenjualanOffline,
  susunTopPembeli,
  type BukuPenjualan,
  type ItemPenjualanMasuk,
  type PeriodeLaporan,
  type SaluranPenjualan,
} from '@/lib/penjualanOffline'
import { buatBucketStatistik } from '@/lib/laporanStatistik'
import { hitungDiskonSatuan, hitungDiskonTransaksi } from '@/lib/diskon'
import { slugBuku } from '@/lib/slugBuku'

type Klien = any

/** Daftar buku untuk form penjualan offline (tanpa field modal, GR-03). */
export async function daftarBukuPenjualan(client?: Klien) {
  const db = client ?? prisma()
  const buku = await db.book.findMany({
    where: { status: { in: ['TERSEDIA', 'SEDANG_DIPESAN'] }, mergedIntoBookId: null },
    orderBy: { title: 'asc' },
    select: {
      id: true,
      code: true,
      title: true,
      sellingPrice: true,
      stockTotal: true,
      stockReserved: true,
      status: true,
      discountType: true,
      discountValue: true,
      discountStartAt: true,
      discountEndAt: true,
    },
  })
  return buku
    .map((b: any) => {
      const diskon = hitungDiskonSatuan(Number(b.sellingPrice || 0), {
        discountType: b.discountType,
        discountValue: b.discountValue,
        discountStartAt: b.discountStartAt,
        discountEndAt: b.discountEndAt,
      })
      return {
        id: b.id,
        code: b.code,
        title: b.title,
        sellingPrice: b.sellingPrice,
        hargaNormal: diskon.hargaNormal,
        nominalDiskon: diskon.nominalDiskon,
        hargaFinal: diskon.hargaFinal,
        status: b.status,
        stokTersedia: Math.max(0, Number(b.stockTotal) - Number(b.stockReserved)),
      }
    })
    // Buku habis tidak ditawarkan di form penjualan offline.
    .filter((b: any) => Number(b.stokTersedia) > 0 && Number(b.sellingPrice) > 0)
}

/**
 * Sesuaikan/hapus item keranjang Customer lain yang terdampak penjualan offline (BR-012).
 * Flag tinjau ulang & notifikasi dibuat di transaksi yang sama dengan pengurangan stok.
 */
export async function sesuaikanKeranjangTerdampak(args: {
  client: Klien
  bukuMap: Record<string, BukuPenjualan>
  judulMap: Record<string, string>
}): Promise<Array<{ cartId: string; itemId: string; bookId: string; jenis: string }>> {
  const { client, bukuMap, judulMap } = args
  const bookIds = Object.keys(bukuMap)
  if (bookIds.length === 0) return []

  const semuaItem = await client.cartItem.findMany({
    where: { bookId: { in: bookIds } },
    select: { id: true, cartId: true, bookId: true, quantity: true },
  })
  if (semuaItem.length === 0) return []

  const perCart = new Map<string, Array<{ id: string; bookId: string; quantity: number }>>()
  for (const item of semuaItem as Array<{
    id: string
    cartId: string
    bookId: string
    quantity: number
  }>) {
    if (!perCart.has(item.cartId)) perCart.set(item.cartId, [])
    perCart.get(item.cartId)!.push({ id: item.id, bookId: item.bookId, quantity: item.quantity })
  }

  const hasil: Array<{ cartId: string; itemId: string; bookId: string; jenis: string }> = []
  for (const [cartId, items] of perCart.entries()) {
    const penyesuaian = hitungPenyesuaianKeranjang(items, bukuMap)
    if (penyesuaian.length === 0) continue

    for (const p of penyesuaian) {
      if (p.jenis === 'DIHAPUS') {
        await client.cartItem.delete({ where: { id: p.itemId } })
      } else {
        await client.cartItem.update({
          where: { id: p.itemId },
          data: { quantity: p.kuantitasBaru },
        })
      }
      hasil.push({ cartId, itemId: p.itemId, bookId: p.bookId, jenis: p.jenis })
    }

    const keranjang = await client.cart.findUnique({ where: { id: cartId } })
    if (!keranjang) continue
    const diperbarui = await client.cart.update({
      where: { id: cartId },
      data: {
        version: { increment: 1 },
        needsReview: true,
        reviewReason: pesanPenyesuaianKeranjang(penyesuaian, judulMap),
      },
    })
    await buatNotifikasi({
      userId: keranjang.userId,
      groupKey: `keranjang:${cartId}:${diperbarui.version}`,
      message: diperbarui.reviewReason || 'Keranjang Anda disesuaikan karena penjualan offline.',
      client,
    })
  }
  return hasil
}

/**
 * Catat penjualan langsung di booth. Dipanggil di dalam $transaction dengan
 * SELECT ... FOR UPDATE pada baris Book (urutan bookId konsisten) agar tidak oversold.
 */
export async function catatPenjualanOffline(args: {
  client: Klien
  user: { id: string; role: string }
  items: ItemPenjualanMasuk[]
  /** Saluran penjualan: OFFLINE (booth CFD) atau ONLINE. Default OFFLINE. */
  saluran?: SaluranPenjualan | string | null
  catatan?: string | null
  diskonTipe?: string | null
  diskonNilai?: number | null
  /** ID pembeli terdaftar (opsional, boleh kosong untuk pembeli umum). */
  buyerUserId?: string | null
  idempotencyKey?: string | null
  sekarang?: Date
}): Promise<{
  sudahAda: boolean
  penjualan: any
  items: any[]
  penyesuaian: Array<{ cartId: string; itemId: string; bookId: string; jenis: string }>
}> {
  const {
    client,
    user,
    items,
    saluran: saluranMasuk = null,
    catatan = null,
    diskonTipe = null,
    diskonNilai = 0,
    buyerUserId: buyerUserIdMasuk = null,
    idempotencyKey = null,
    sekarang = new Date(),
  } = args
  const saluran: SaluranPenjualan = normalisasiSaluranPenjualan(saluranMasuk) ?? 'OFFLINE'
  const buyerUserId = normalisasiIdPembeli(buyerUserIdMasuk)

  if (idempotencyKey) {
    const lama = await client.offlineSale.findUnique({ where: { idempotencyKey } })
    if (lama) {
      const itemLama = await client.offlineSaleItem.findMany({
        where: { offlineSaleId: lama.id },
      })
      return { sudahAda: true, penjualan: lama, items: itemLama, penyesuaian: [] }
    }
  }

  const bookIds = [
    ...new Set<string>(
      items.map((i) => String(i.bookId || '').trim()).filter((id) => id !== '')
    ),
  ].sort()
  const adaManual = items.some((i) => String(i.bookId || '').trim() === '')
  if (bookIds.length === 0 && !adaManual) {
    throw new Error('Minimal satu buku atau judul manual harus dicatat')
  }

  for (const bookId of bookIds) {
    const terkunci = await client.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "Book" WHERE id = ${bookId} FOR UPDATE
    `
    if (terkunci.length === 0) throw new Error(`Buku tidak ditemukan: ${bookId}`)
  }

  const daftarBuku = bookIds.length
    ? await client.book.findMany({ where: { id: { in: bookIds } } })
    : []
  const petaBuku: Record<string, BukuPenjualan> = {}
  for (const b of daftarBuku as Array<any>) {
    petaBuku[b.id] = {
      id: b.id,
      code: b.code,
      title: b.title,
      sellingPrice: b.sellingPrice,
      costPrice: Number(b.costPrice || 0),
      stockTotal: Number(b.stockTotal),
      stockReserved: Number(b.stockReserved),
      status: b.status,
      mergedIntoBookId: b.mergedIntoBookId,
      discountType: b.discountType,
      discountValue: b.discountValue,
      discountStartAt: b.discountStartAt,
      discountEndAt: b.discountEndAt,
    }
  }

  const rencana = rencanaPenjualanOffline(items, petaBuku)
  if (!rencana.valid) throw new Error(rencana.alasan || 'Penjualan offline ditolak')

  const totalSebelumDiskon = rencana.rencana.reduce(
    (jumlah, r) => jumlah + r.quantity * r.hargaFinal,
    0
  )
  const diskonTransaksi = hitungDiskonTransaksi(totalSebelumDiskon, diskonTipe, diskonNilai)

  const penjualan = await client.offlineSale.create({
    data: {
      recordedById: user.id,
      userUserId: user.id,
      buyerUserId,
      soldAt: sekarang,
      status: 'SELESAI',
      saluran,
      catatan,
      idempotencyKey: idempotencyKey || null,
      diskonTipe: diskonTransaksi.tipe,
      diskonNilai: diskonTransaksi.nilai,
      nominalDiskonTransaksi: diskonTransaksi.nominalDiskon,
      totalSebelumDiskon,
      totalAkhir: diskonTransaksi.totalAkhir,
    },
  })

  const tersimpan: any[] = []
  const bukuTerdampak: Record<string, BukuPenjualan> = {}
  const judulMap: Record<string, string> = {}
  const stokBerjalan: Record<string, number> = {}

  for (const r of rencana.rencana) {
    // Input manual di luar katalog: catat sebagai penjualan, tanpa menyentuh stok
    // katalog dan tanpa modal (tidak masuk perhitungan laba).
    if (r.manual) {
      const item = await client.offlineSaleItem.create({
        data: {
          offlineSaleId: penjualan.id,
          offlineSaleOfflineSaleId: penjualan.id,
          bookId: '',
          bookBookId: '',
          quantity: r.quantity,
          actualSellingPrice: r.hargaFinal,
          hargaNormal: r.hargaNormal,
          nominalDiskon: r.nominalDiskon,
          hargaFinal: r.hargaFinal,
          costPrice: 0,
          snapshotCode: '',
          snapshotTitle: r.title,
          subtotal: r.quantity * r.hargaFinal,
        },
      })
      tersimpan.push(item)
      continue
    }

    // Hitung stok akhir sendiri agar status tetap benar bila satu judul muncul
    // lebih dari sekali dalam transaksi yang sama.
    const stokSebelum = stokBerjalan[r.bookId] ?? Number(petaBuku[r.bookId].stockTotal)
    const stokSesudah = Math.max(0, stokSebelum - r.quantity)
    stokBerjalan[r.bookId] = stokSesudah

    await client.book.update({
      where: { id: r.bookId },
      data: {
        stockTotal: { decrement: r.quantity },
        status: statusBukuOtomatis(petaBuku[r.bookId].status, stokSesudah),
      },
    })
    const item = await client.offlineSaleItem.create({
      data: {
        offlineSaleId: penjualan.id,
        offlineSaleOfflineSaleId: penjualan.id,
        bookId: r.bookId,
        bookBookId: r.bookId,
        quantity: r.quantity,
        actualSellingPrice: r.hargaFinal,
        hargaNormal: r.hargaNormal,
        nominalDiskon: r.nominalDiskon,
        hargaFinal: r.hargaFinal,
        costPrice: r.costPrice,
        snapshotCode: r.code,
        snapshotTitle: r.title,
        subtotal: r.quantity * r.hargaFinal,
      },
    })
    tersimpan.push(item)
    judulMap[r.bookId] = r.title
    bukuTerdampak[r.bookId] = { ...petaBuku[r.bookId], stockTotal: stokSesudah }
    await client.stockMovement.create({
      data: {
        bookId: r.bookId,
        type: 'KELUAR',
        quantity: r.quantity,
        reason: `Penjualan ${saluran === 'ONLINE' ? 'online' : 'offline'} ${penjualan.id}${catatan ? `: ${catatan}` : ''}`,
        createdBy: user.id,
      },
    })
  }

  const penyesuaian = await sesuaikanKeranjangTerdampak({
    client,
    bukuMap: bukuTerdampak,
    judulMap,
  })

  return { sudahAda: false, penjualan, items: tersimpan, penyesuaian }
}

/**
 * Laporan keuangan periode aktif.
 * - Kartu ringkasan, titik grafik, dan Top 5 dihitung lewat agregasi SQL.
 * - Riwayat transaksi dipaginasi 20 per halaman agar periode Bulanan
 *   tidak membebani server.
 */
export async function ringkasanLaporanKeuangan(
  client: Klien,
  periode: PeriodeLaporan,
  opsi: { halaman?: number } = {}
) {
  const perHalaman = 20
  const halamanDiminta = Math.max(1, Math.trunc(Number(opsi.halaman) || 1))
  const mulai = periode.mulai
  const sampai = periode.sampai

  const bucketSql =
    periode.jenis === 'harian'
      ? { unit: 'hour', format: 'YYYY-MM-DD HH24' }
      : periode.jenis === 'tahunan'
        ? { unit: 'month', format: 'YYYY-MM' }
        : { unit: 'day', format: 'YYYY-MM-DD' }

  // Pendapatan riil penjualan offline: totalAkhir otoritatif bila transaksi
  // ditulis oleh fitur diskon; baris lama memakai jumlah subtotal item.
  const sqlOfflineNominal = `CASE
      WHEN s."totalSebelumDiskon" > 0 OR s."nominalDiskonTransaksi" > 0 OR s."totalAkhir" > 0
        THEN s."totalAkhir"
      ELSE COALESCE((SELECT SUM(COALESCE(NULLIF(si.subtotal, 0), si.quantity * si."actualSellingPrice"))
                     FROM "OfflineSaleItem" si WHERE si."offlineSaleId" = s.id), 0)
    END`

  const sqlAgregat = `
    SELECT
      (
        (SELECT COALESCE(SUM(
            CASE WHEN o."refundNominal" > 0 THEN o."refundNominal"
                 ELSE COALESCE(NULLIF(al.alokasi, 0), NULLIF(o."allocatedAmount", 0), o."totalAmount")
            END), 0)
         FROM "Order" o
         LEFT JOIN LATERAL (
           SELECT SUM(p."allocatedAmount") AS alokasi
           FROM "OrderPaymentAllocation" p WHERE p."orderId" = o.id
         ) al ON TRUE
         WHERE o."paidAt" >= $1 AND o."paidAt" < $2 AND o."paymentProofStatus" = 'TERVERIFIKASI'
        )
        + (SELECT COALESCE(SUM(${sqlOfflineNominal}), 0) FROM "OfflineSale" s
           WHERE s.status = 'SELESAI' AND s."soldAt" >= $1 AND s."soldAt" < $2)
      )::int AS "pembayaranTerverifikasi",
      (
        (SELECT COALESCE(SUM(o."totalAmount"), 0) FROM "Order" o
         WHERE o."orderStatus" = 'SELESAI' AND o."completedAt" >= $1 AND o."completedAt" < $2)
        + (SELECT COALESCE(SUM(${sqlOfflineNominal}), 0) FROM "OfflineSale" s
           WHERE s.status = 'SELESAI' AND s.saluran = 'ONLINE'
             AND s."soldAt" >= $1 AND s."soldAt" < $2)
      )::int AS "penjualanOnline",
      (SELECT COALESCE(SUM(${sqlOfflineNominal}), 0) FROM "OfflineSale" s
       WHERE s.status = 'SELESAI' AND s.saluran = 'OFFLINE'
         AND s."soldAt" >= $1 AND s."soldAt" < $2
      )::int AS "penjualanOffline",
      (
        (SELECT COALESCE(SUM(oi.quantity), 0) FROM "OrderItem" oi
         JOIN "Order" o ON o.id = oi."orderId"
         WHERE o."orderStatus" = 'SELESAI' AND o."completedAt" >= $1 AND o."completedAt" < $2)
        + (SELECT COALESCE(SUM(si.quantity), 0) FROM "OfflineSaleItem" si
           JOIN "OfflineSale" s ON s.id = si."offlineSaleId"
           WHERE s.status = 'SELESAI' AND s.saluran = 'ONLINE'
             AND s."soldAt" >= $1 AND s."soldAt" < $2)
      )::int AS "unitOnline",
      (SELECT COALESCE(SUM(si.quantity), 0) FROM "OfflineSaleItem" si
       JOIN "OfflineSale" s ON s.id = si."offlineSaleId"
       WHERE s.status = 'SELESAI' AND s.saluran = 'OFFLINE'
         AND s."soldAt" >= $1 AND s."soldAt" < $2
      )::int AS "unitOffline",
      (
        (SELECT COUNT(*) FROM "Order" o
         WHERE o."orderStatus" = 'SELESAI' AND o."completedAt" >= $1 AND o."completedAt" < $2)
        + (SELECT COUNT(*) FROM "OfflineSale" s
           WHERE s.status = 'SELESAI' AND s.saluran = 'ONLINE'
             AND s."soldAt" >= $1 AND s."soldAt" < $2)
      )::int AS "jumlahOrderSelesai",
      (SELECT COUNT(*) FROM "OfflineSale" s
       WHERE s.status = 'SELESAI' AND s.saluran = 'OFFLINE'
         AND s."soldAt" >= $1 AND s."soldAt" < $2
      )::int AS "jumlahPenjualanOffline",
      (SELECT COUNT(*) FROM "Order" o
       WHERE o."cancelledAt" >= $1 AND o."cancelledAt" < $2
      )::int AS "pembatalan",
      (SELECT COALESCE(SUM(COALESCE(o."refundNominal", o."totalAmount")), 0) FROM "Order" o
       WHERE o."cancelledAt" >= $1 AND o."cancelledAt" < $2
      )::int AS "nominalPembatalan",
      (SELECT COUNT(*) FROM "RefundRecord" r
       WHERE r.status = 'SELESAI' AND r."approvedAt" >= $1 AND r."approvedAt" < $2
      )::int AS "refundSelesai",
      (SELECT COALESCE(SUM(r."refundAmount"), 0) FROM "RefundRecord" r
       WHERE r.status = 'SELESAI' AND r."approvedAt" >= $1 AND r."approvedAt" < $2
      )::int AS "nominalRefundSelesai",
      (SELECT COUNT(*) FROM "RefundRecord" r WHERE r.status = 'MENUNGGU_PERSETUJUAN'
      )::int AS "refundMenunggu",
      (SELECT COALESCE(SUM(r."refundAmount"), 0) FROM "RefundRecord" r
       WHERE r.status = 'MENUNGGU_PERSETUJUAN'
      )::int AS "nominalRefundMenunggu"
  `

  // Item manual (bookId kosong) tidak dihitung laba karena modalnya tidak diketahui.
  // Diskon transaksi hanya mengurangi laba pada penjualan yang memuat item katalog.
  const sqlDiskonSaluran = (saluran: 'OFFLINE' | 'ONLINE') => `COALESCE((
      SELECT SUM(s."nominalDiskonTransaksi") FROM "OfflineSale" s
      WHERE s.status = 'SELESAI' AND s.saluran = '${saluran}'
        AND s."soldAt" >= $1 AND s."soldAt" < $2
        AND EXISTS (SELECT 1 FROM "OfflineSaleItem" si2
                    WHERE si2."offlineSaleId" = s.id
                      AND (si2."bookId" IS NULL OR si2."bookId" <> ''))
    ), 0)`

  const sqlLabaOnline = `
    SELECT
      (
        COALESCE((SELECT SUM(oi.quantity * (oi."snapshotSellingPrice" - oi."snapshotCostPrice"))
          FROM "OrderItem" oi
          JOIN "Order" o ON o.id = oi."orderId"
          WHERE o."orderStatus" = 'SELESAI' AND o."completedAt" >= $1 AND o."completedAt" < $2), 0)
        + COALESCE((SELECT SUM(si.quantity * (si."actualSellingPrice" - si."costPrice"))
          FROM "OfflineSaleItem" si
          JOIN "OfflineSale" s ON s.id = si."offlineSaleId"
          WHERE s.status = 'SELESAI' AND s.saluran = 'ONLINE'
            AND s."soldAt" >= $1 AND s."soldAt" < $2
            AND (si."bookId" IS NULL OR si."bookId" <> '')), 0)
        - ${sqlDiskonSaluran('ONLINE')}
      )::int AS "historis",
      (
        COALESCE((SELECT SUM(oi.quantity * (oi."snapshotSellingPrice" - COALESCE(b."costPrice", oi."snapshotCostPrice")))
          FROM "OrderItem" oi
          JOIN "Order" o ON o.id = oi."orderId"
          LEFT JOIN "Book" b ON b.id = oi."bookId"
          WHERE o."orderStatus" = 'SELESAI' AND o."completedAt" >= $1 AND o."completedAt" < $2), 0)
        + COALESCE((SELECT SUM(si.quantity * (si."actualSellingPrice" - COALESCE(b."costPrice", si."costPrice")))
          FROM "OfflineSaleItem" si
          JOIN "OfflineSale" s ON s.id = si."offlineSaleId"
          LEFT JOIN "Book" b ON b.id = si."bookId"
          WHERE s.status = 'SELESAI' AND s.saluran = 'ONLINE'
            AND s."soldAt" >= $1 AND s."soldAt" < $2
            AND (si."bookId" IS NULL OR si."bookId" <> '')), 0)
        - ${sqlDiskonSaluran('ONLINE')}
      )::int AS "hitungUlang",
      (
        COALESCE((SELECT SUM(oi.quantity) FROM "OrderItem" oi
          JOIN "Order" o ON o.id = oi."orderId"
          WHERE o."orderStatus" = 'SELESAI' AND o."completedAt" >= $1 AND o."completedAt" < $2), 0)
        + COALESCE((SELECT SUM(si.quantity) FROM "OfflineSaleItem" si
          JOIN "OfflineSale" s ON s.id = si."offlineSaleId"
          WHERE s.status = 'SELESAI' AND s.saluran = 'ONLINE'
            AND s."soldAt" >= $1 AND s."soldAt" < $2), 0)
      )::int AS "unit"
  `

  const sqlLabaOffline = `
    SELECT
      (COALESCE(SUM(si.quantity * (si."actualSellingPrice" - si."costPrice")), 0)
        - ${sqlDiskonSaluran('OFFLINE')})::int AS "historis",
      (COALESCE(SUM(si.quantity * (si."actualSellingPrice" - COALESCE(b."costPrice", si."costPrice"))), 0)
        - ${sqlDiskonSaluran('OFFLINE')})::int AS "hitungUlang",
      COALESCE(SUM(si.quantity), 0)::int AS "unit"
    FROM "OfflineSaleItem" si
    JOIN "OfflineSale" s ON s.id = si."offlineSaleId"
    LEFT JOIN "Book" b ON b.id = si."bookId"
    WHERE s.status = 'SELESAI' AND s.saluran = 'OFFLINE'
      AND s."soldAt" >= $1 AND s."soldAt" < $2
      AND (si."bookId" IS NULL OR si."bookId" <> '')
  `

  const sqlStatistikOnline = `
    SELECT kunci, COALESCE(SUM(nilai), 0)::int AS nilai FROM (
      SELECT
        to_char(date_trunc('${bucketSql.unit}', o."completedAt" + interval '7 hours'), '${bucketSql.format}') AS kunci,
        COALESCE(SUM(o."totalAmount"), 0) AS nilai
      FROM "Order" o
      WHERE o."orderStatus" = 'SELESAI' AND o."completedAt" >= $1 AND o."completedAt" < $2
      GROUP BY 1
      UNION ALL
      SELECT
        to_char(date_trunc('${bucketSql.unit}', s."soldAt" + interval '7 hours'), '${bucketSql.format}') AS kunci,
        COALESCE(SUM(${sqlOfflineNominal}), 0) AS nilai
      FROM "OfflineSale" s
      WHERE s.status = 'SELESAI' AND s.saluran = 'ONLINE'
        AND s."soldAt" >= $1 AND s."soldAt" < $2
      GROUP BY 1
    ) gabungan
    GROUP BY kunci
  `

  const sqlStatistikOffline = `
    SELECT
      to_char(date_trunc('${bucketSql.unit}', s."soldAt" + interval '7 hours'), '${bucketSql.format}') AS kunci,
      COALESCE(SUM(${sqlOfflineNominal}), 0)::int AS nilai
    FROM "OfflineSale" s
    WHERE s.status = 'SELESAI' AND s.saluran = 'OFFLINE'
      AND s."soldAt" >= $1 AND s."soldAt" < $2
    GROUP BY 1
  `

  const sqlTopBuku = `
    WITH item AS (
      SELECT NULLIF(oi."bookId", '') AS book_id, oi."snapshotTitle" AS judul,
             oi."snapshotCode" AS kode, oi.quantity AS qty,
             oi."snapshotSellingPrice" AS harga
      FROM "OrderItem" oi
      JOIN "Order" o ON o.id = oi."orderId"
      WHERE o."orderStatus" = 'SELESAI' AND o."completedAt" >= $1 AND o."completedAt" < $2
      UNION ALL
      SELECT NULLIF(si."bookId", ''), si."snapshotTitle", si."snapshotCode", si.quantity,
             si."actualSellingPrice"
      FROM "OfflineSaleItem" si
      JOIN "OfflineSale" s ON s.id = si."offlineSaleId"
      WHERE s.status = 'SELESAI' AND s."soldAt" >= $1 AND s."soldAt" < $2
    )
    SELECT COALESCE(book_id, 'manual:' || judul) AS kunci,
           MAX(book_id) AS book_id,
           MAX(judul) AS judul,
           MAX(COALESCE(kode, '')) AS kode,
           MAX(COALESCE(harga, 0))::int AS harga,
           SUM(qty)::int AS unit
    FROM item
    WHERE judul IS NOT NULL AND judul <> ''
    GROUP BY 1
    ORDER BY unit DESC, judul ASC
    LIMIT 5
  `

  // Top Pembeli: hanya transaksi yang memiliki buyerUserId terdaftar.
  // Pembeli umum / walk-in (buyerUserId kosong) tidak ikut diklasifikasikan.
  const sqlTopPembeli = `
    SELECT
      s."buyerUserId" AS "pembeliId",
      COALESCE(u.name, '') AS nama,
      COALESCE(u.email, '') AS email,
      COUNT(*)::int AS "jumlahTransaksi",
      COALESCE(SUM(COALESCE((
        SELECT SUM(si.quantity) FROM "OfflineSaleItem" si
        WHERE si."offlineSaleId" = s.id
      ), 0)), 0)::int AS "totalUnit",
      COALESCE(SUM(${sqlOfflineNominal}), 0)::int AS "totalNominal"
    FROM "OfflineSale" s
    LEFT JOIN "User" u ON u.id = s."buyerUserId"
    WHERE s.status = 'SELESAI'
      AND s."soldAt" >= $1 AND s."soldAt" < $2
      AND s."buyerUserId" IS NOT NULL
      AND btrim(s."buyerUserId") <> ''
    GROUP BY s."buyerUserId", u.name, u.email
  `

  const cteRiwayat = `
    WITH entri AS (
      SELECT 'PEMBAYARAN_TERVERIFIKASI'::text AS jenis,
             o."orderNumber" AS referensi,
             o."paidAt" AS waktu,
             CASE WHEN o."refundNominal" > 0 THEN o."refundNominal"
                  ELSE COALESCE(NULLIF(al.alokasi, 0), NULLIF(o."allocatedAmount", 0), o."totalAmount")
             END AS nominal,
             'Pembayaran diterima (buku belum tentu diserahkan)'::text AS keterangan
      FROM "Order" o
      LEFT JOIN LATERAL (
        SELECT SUM(p."allocatedAmount") AS alokasi
        FROM "OrderPaymentAllocation" p WHERE p."orderId" = o.id
      ) al ON TRUE
      WHERE o."paidAt" >= $1 AND o."paidAt" < $2 AND o."paymentProofStatus" = 'TERVERIFIKASI'
      UNION ALL
      SELECT 'PENJUALAN_ONLINE', o."orderNumber", o."completedAt", o."totalAmount",
             'Pesanan selesai diserahkan'
      FROM "Order" o
      WHERE o."orderStatus" = 'SELESAI' AND o."completedAt" >= $1 AND o."completedAt" < $2
      UNION ALL
      SELECT 'PENJUALAN_ONLINE', s.id, s."soldAt", ${sqlOfflineNominal},
             COALESCE(s.catatan, 'Penjualan online')
      FROM "OfflineSale" s
      WHERE s.status = 'SELESAI' AND s.saluran = 'ONLINE'
        AND s."soldAt" >= $1 AND s."soldAt" < $2
      UNION ALL
      SELECT 'PENJUALAN_OFFLINE', s.id, s."soldAt", ${sqlOfflineNominal},
             COALESCE(s.catatan, 'Penjualan langsung di booth')
      FROM "OfflineSale" s
      WHERE s.status = 'SELESAI' AND s.saluran = 'OFFLINE'
        AND s."soldAt" >= $1 AND s."soldAt" < $2
      UNION ALL
      SELECT 'PEMBATALAN', o."orderNumber", o."cancelledAt",
             COALESCE(o."refundNominal", o."totalAmount"),
             COALESCE(o."cancelReason", 'Pesanan dibatalkan')
      FROM "Order" o
      WHERE o."cancelledAt" >= $1 AND o."cancelledAt" < $2
    )
  `

  const [
    agregatRows,
    labaOnlineRows,
    labaOfflineRows,
    statOnlineRows,
    statOfflineRows,
    topBukuRows,
    topPembeliRows,
    totalRows,
  ] = await Promise.all([
    client.$queryRawUnsafe(sqlAgregat, mulai, sampai),
    client.$queryRawUnsafe(sqlLabaOnline, mulai, sampai),
    client.$queryRawUnsafe(sqlLabaOffline, mulai, sampai),
    client.$queryRawUnsafe(sqlStatistikOnline, mulai, sampai),
    client.$queryRawUnsafe(sqlStatistikOffline, mulai, sampai),
    client.$queryRawUnsafe(sqlTopBuku, mulai, sampai),
    client.$queryRawUnsafe(sqlTopPembeli, mulai, sampai),
    client.$queryRawUnsafe(`${cteRiwayat} SELECT COUNT(*)::int AS total FROM entri`, mulai, sampai),
  ])

  const agregat = (agregatRows as Array<any>)[0] ?? {}
  const labaOnline = (labaOnlineRows as Array<any>)[0] ?? {}
  const labaOffline = (labaOfflineRows as Array<any>)[0] ?? {}

  const ringkasan = {
    pembayaranTerverifikasi: Number(agregat.pembayaranTerverifikasi || 0),
    penjualanOnline: Number(agregat.penjualanOnline || 0),
    penjualanOffline: Number(agregat.penjualanOffline || 0),
    totalPenjualanSelesai:
      Number(agregat.penjualanOnline || 0) + Number(agregat.penjualanOffline || 0),
    unitOnline: Number(agregat.unitOnline || 0),
    unitOffline: Number(agregat.unitOffline || 0),
    totalUnit: Number(agregat.unitOnline || 0) + Number(agregat.unitOffline || 0),
    jumlahOrderSelesai: Number(agregat.jumlahOrderSelesai || 0),
    jumlahPenjualanOffline: Number(agregat.jumlahPenjualanOffline || 0),
    pembatalan: Number(agregat.pembatalan || 0),
    nominalPembatalan: Number(agregat.nominalPembatalan || 0),
    refundSelesai: Number(agregat.refundSelesai || 0),
    nominalRefundSelesai: Number(agregat.nominalRefundSelesai || 0),
    refundMenunggu: Number(agregat.refundMenunggu || 0),
    nominalRefundMenunggu: Number(agregat.nominalRefundMenunggu || 0),
  }

  const onlineHistoris = Number(labaOnline.historis || 0)
  const onlineHitungUlang = Number(labaOnline.hitungUlang || 0)
  const offlineHistoris = Number(labaOffline.historis || 0)
  const offlineHitungUlang = Number(labaOffline.hitungUlang || 0)

  // Titik grafik: gabungkan hasil GROUP BY SQL ke daftar bucket periode aktif.
  const petaOnline = new Map<string, number>(
    (statOnlineRows as Array<any>).map((baris) => [String(baris.kunci), Number(baris.nilai || 0)])
  )
  const petaOffline = new Map<string, number>(
    (statOfflineRows as Array<any>).map((baris) => [String(baris.kunci), Number(baris.nilai || 0)])
  )
  const titik = buatBucketStatistik(periode).map((bucket) => ({
    label: bucket.label,
    online: petaOnline.get(bucket.kunci) || 0,
    offline: petaOffline.get(bucket.kunci) || 0,
  }))

  const barisTopBuku = topBukuRows as Array<any>
  const idBukuTop = Array.from(
    new Set(
      barisTopBuku
        .map((baris) => String(baris.book_id ?? '').trim())
        .filter((id) => id !== '')
    )
  )
  const petaBukuTop = new Map<string, any>()
  if (idBukuTop.length > 0) {
    const [bukuTopRows, relasiKategoriTop] = await Promise.all([
      client.book.findMany({
        where: { id: { in: idBukuTop } },
        select: {
          id: true,
          code: true,
          title: true,
          author: true,
          publisher: true,
          publishYear: true,
          imageUrl: true,
          sellingPrice: true,
          stockTotal: true,
          status: true,
          categoryId: true,
          discountType: true,
          discountValue: true,
          discountStartAt: true,
          discountEndAt: true,
        },
      }),
      client.bookCategory.findMany({
        where: { bookId: { in: idBukuTop } },
        select: { bookId: true, categoryId: true },
      }),
    ])
    const idKategoriTop = Array.from(
      new Set(
        [
          ...(bukuTopRows as Array<any>).map((b) => String(b.categoryId ?? '').trim()),
          ...(relasiKategoriTop as Array<any>).map((r) => String(r.categoryId ?? '').trim()),
        ].filter((id) => id !== '')
      )
    )
    const kategoriTopRows = idKategoriTop.length
      ? await client.category.findMany({
          where: { id: { in: idKategoriTop } },
          select: { id: true, name: true },
        })
      : []
    const petaNamaKategori = new Map<string, string>(
      (kategoriTopRows as Array<any>).map((k) => [String(k.id), String(k.name ?? '').trim()])
    )
    const relasiPerBuku = new Map<string, string[]>()
    for (const relasi of relasiKategoriTop as Array<any>) {
      const nama = petaNamaKategori.get(String(relasi.categoryId))
      const bookId = String(relasi.bookId ?? '')
      if (!nama || !bookId) continue
      const daftar = relasiPerBuku.get(bookId) ?? []
      if (!daftar.includes(nama)) daftar.push(nama)
      relasiPerBuku.set(bookId, daftar)
    }
    for (const buku of bukuTopRows as Array<any>) {
      const id = String(buku.id)
      const utama = petaNamaKategori.get(String(buku.categoryId ?? '')) || ''
      const kategoriList: string[] = []
      if (utama) kategoriList.push(utama)
      for (const nama of relasiPerBuku.get(id) ?? []) {
        if (!kategoriList.includes(nama)) kategoriList.push(nama)
      }
      const judul = String(buku.title ?? '').trim()
      const kode = String(buku.code ?? '').trim()
      petaBukuTop.set(id, {
        id,
        kode,
        slug: slugBuku(judul, kode),
        title: judul,
        author: String(buku.author ?? '').trim() || null,
        publisher: buku.publisher ? String(buku.publisher) : null,
        publishYear: buku.publishYear ?? null,
        kategori: utama || kategoriList[0] || '',
        kategoriList,
        imageUrl: buku.imageUrl ? String(buku.imageUrl) : null,
        sellingPrice: Number(buku.sellingPrice || 0),
        stockTotal: Number(buku.stockTotal || 0),
        status: String(buku.status || 'TERSEDIA'),
        discountType: buku.discountType ?? null,
        discountValue:
          buku.discountValue === null || buku.discountValue === undefined
            ? null
            : Number(buku.discountValue),
        discountStartAt: buku.discountStartAt
          ? new Date(buku.discountStartAt).toISOString()
          : null,
        discountEndAt: buku.discountEndAt ? new Date(buku.discountEndAt).toISOString() : null,
      })
    }
  }

  const topBuku = barisTopBuku.map((baris) => {
    const idBuku = String(baris.book_id ?? '').trim()
    const judul = String(baris.judul ?? '')
    const kode = String(baris.kode ?? '')
    const unit = Number(baris.unit || 0)
    const dariKatalog = idBuku ? petaBukuTop.get(idBuku) : null
    if (dariKatalog) {
      return {
        ...dariKatalog,
        judul: dariKatalog.title || judul,
        kode: dariKatalog.kode || kode,
        unit,
      }
    }
    return {
      id: idBuku || `manual:${judul}`,
      judul,
      kode,
      unit,
      slug: slugBuku(judul, kode),
      title: judul,
      author: null,
      publisher: null,
      publishYear: null,
      kategori: '',
      kategoriList: [] as string[],
      imageUrl: null,
      sellingPrice: Number(baris.harga || 0),
      stockTotal: 0,
      status: 'NONAKTIF',
      discountType: null,
      discountValue: null,
      discountStartAt: null,
      discountEndAt: null,
    }
  })

  const topPembeli = susunTopPembeli(topPembeliRows, 5)

  const totalRiwayat = Number((totalRows as Array<any>)[0]?.total || 0)
  const totalHalaman = Math.max(1, Math.ceil(totalRiwayat / perHalaman))
  const halaman = Math.min(halamanDiminta, totalHalaman)
  const offset = (halaman - 1) * perHalaman
  const riwayatRows: Array<any> = await client.$queryRawUnsafe(
    `${cteRiwayat}
     SELECT jenis, referensi, waktu, nominal::int AS nominal, keterangan
     FROM entri
     ORDER BY waktu DESC, referensi ASC
     LIMIT ${perHalaman} OFFSET ${offset}`,
    mulai,
    sampai
  )

  const riwayat = riwayatRows
    .filter((entri) => entri.waktu)
    .map((entri) => ({
      jenis: String(entri.jenis),
      referensi: String(entri.referensi ?? '-'),
      waktu: new Date(entri.waktu).toISOString(),
      nominal: Number(entri.nominal || 0),
      keterangan: String(entri.keterangan ?? ''),
    }))

  return {
    periode: {
      jenis: periode.jenis,
      label: periode.label,
      mulai: periode.mulai.toISOString(),
      sampai: periode.sampai.toISOString(),
      zonaWaktu: 'Asia/Jakarta',
    },
    ringkasan,
    laba: {
      historisOnline: onlineHistoris,
      historisOffline: offlineHistoris,
      historisTotal: onlineHistoris + offlineHistoris,
      hitungUlangOnline: onlineHitungUlang,
      hitungUlangOffline: offlineHitungUlang,
      hitungUlangTotal: onlineHitungUlang + offlineHitungUlang,
      selisih:
        onlineHitungUlang +
        offlineHitungUlang -
        (onlineHistoris + offlineHistoris),
    },
    statistik: {
      saluran: {
        online: ringkasan.penjualanOnline,
        offline: ringkasan.penjualanOffline,
      },
      titik,
      topBuku,
      topPembeli,
    },
    riwayat,
    riwayatHalaman: {
      halaman,
      perHalaman,
      total: totalRiwayat,
      totalHalaman,
    },
  }
}

export type RingkasanPemasukanPenjualan = {
  semua: number
  offline: number
  online: number
}

/**
 * Total pemasukan riil seluruh penjualan (semua saluran) untuk ringkasan
 * riwayat pada halaman Catat Penjualan. Hanya angka pendapatan, tanpa modal/laba.
 */
export async function ringkasanPemasukanPenjualan(
  client: Klien
): Promise<RingkasanPemasukanPenjualan> {
  const sqlNominal = `CASE
      WHEN s."totalSebelumDiskon" > 0 OR s."nominalDiskonTransaksi" > 0 OR s."totalAkhir" > 0
        THEN s."totalAkhir"
      ELSE COALESCE((SELECT SUM(COALESCE(NULLIF(si.subtotal, 0), si.quantity * si."actualSellingPrice"))
                     FROM "OfflineSaleItem" si WHERE si."offlineSaleId" = s.id), 0)
    END`
  const rows = await client.$queryRawUnsafe(`
    SELECT
      COALESCE(SUM(${sqlNominal}), 0)::int AS semua,
      COALESCE(SUM(CASE WHEN s.saluran = 'ONLINE' THEN ${sqlNominal} ELSE 0 END), 0)::int AS online,
      COALESCE(SUM(CASE WHEN s.saluran = 'ONLINE' THEN 0 ELSE ${sqlNominal} END), 0)::int AS offline
    FROM "OfflineSale" s
    WHERE s.status = 'SELESAI'
  `)
  const baris = (rows as Array<any>)[0] ?? {}
  return {
    semua: Number(baris.semua || 0),
    offline: Number(baris.offline || 0),
    online: Number(baris.online || 0),
  }
}

/**
 * GR-03: buang modal & laba sebelum payload dikirim ke Admin Biasa.
 * Admin Utama tetap menerima data lengkap, termasuk laba historis dan snapshot modal.
 */
export function saringPenjualanUntukPeran<T>(data: T, peran: string | null | undefined): T {
  if (bolehLihatModalLaba(peran)) return data
  const buang = (nilai: any): any => {
    if (Array.isArray(nilai)) return nilai.map(buang)
    if (nilai && typeof nilai === 'object' && !(nilai instanceof Date)) {
      const hasil: Record<string, unknown> = {}
      for (const [kunci, isi] of Object.entries(nilai)) {
        if (
          ['labaHistoris', 'labaHitungUlang', 'labaHistorisOnline', 'labaHistorisOffline', 'labaHistorisTotal', 'hitungUlangOnline', 'hitungUlangOffline', 'hitungUlangTotal', 'selisih'].includes(
            kunci
          )
        ) {
          continue
        }
        hasil[kunci] = buang(isi)
      }
      return hasil
    }
    return nilai
  }
  return buang(saringFieldModal(data)) as T
}

/** Audit ringkas tanpa field modal (walaupun audit hanya dibaca Admin Utama). */
export function auditPenjualan(params: {
  client: Klien
  user: { id: string; role: string }
  action: string
  targetId: string
  oldValue?: unknown
  newValue?: unknown
  reason?: string | null
}) {
  return catatAudit({
    actorId: params.user.id,
    actorRole: params.user.role,
    action: params.action,
    targetEntity: 'OfflineSale',
    targetId: params.targetId,
    oldValue: params.oldValue,
    newValue: params.newValue,
    reason: params.reason ?? null,
    client: params.client,
  })
}
