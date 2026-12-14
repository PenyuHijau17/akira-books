// src/lib/keranjangServer.ts
// Helper server-side Keranjang: akses database + sinkronisasi stok (BR-012).
// Semua akses DB WAJIB lewat prisma() dari src/lib/prisma.ts.

import prisma from '@/lib/prisma'
import { simpanNotifikasiBaku } from '@/lib/notifikasiPenyimpanan'
import { hitungDiskonSatuan } from '@/lib/diskon'
import {
  hitungJumlahKeranjang,
  hitungPenyesuaianKeranjang,
  hitungStokTersedia,
  pesanPenyesuaianKeranjang,
  type BukuUntukKeranjang,
  type PenyesuaianKeranjang,
  type RingkasanJumlahKeranjang,
} from '@/lib/keranjang'

export type ItemKeranjangTampil = {
  id: string
  bookId: string
  quantity: number
  stokTersedia: number
  subtotal: number
  hargaNormal: number
  nominalDiskon: number
  hargaFinal: number
  book: {
    id: string
    code: string
    title: string
    author: string
    imageUrl: string | null
    sellingPrice: number
    status: string
    discountType?: string | null
    discountValue?: number | null
    discountStartAt?: string | Date | null
    discountEndAt?: string | Date | null
  } | null
}

export type PayloadKeranjang = {
  cartId: string
  versi: number
  versiDisetujui: number
  perluTinjauUlang: boolean
  alasanTinjau: string | null
  items: ItemKeranjangTampil[]
  total: number
  penyesuaian: PenyesuaianKeranjang[]
}

type KlienPrisma = ReturnType<typeof prisma>

/** Ambil keranjang milik user, buat bila belum ada. */
export async function ambilAtauBuatKeranjang(userId: string) {
  const client = prisma()

  const keranjang = await client.cart.findUnique({ where: { userId } })
  if (keranjang) return keranjang

  return client.cart.create({
    data: {
      userId,
      userUserId: userId,
      version: 0,
      approvedVersion: 0,
      needsReview: false,
    },
  })
}

/**
 * Ringkasan ringan untuk badge navbar: tidak membuat keranjang baru dan tidak
 * menjalankan sinkronisasi stok. Hanya membaca jumlah baris dan eksemplar.
 */
export async function ringkasKeranjang(userId: string): Promise<RingkasanJumlahKeranjang> {
  const client = prisma()
  const keranjang = await client.cart.findUnique({
    where: { userId },
    select: { id: true },
  })
  if (!keranjang) return { jumlahItem: 0, totalEksemplar: 0 }

  const items = await client.cartItem.findMany({
    where: { cartId: keranjang.id },
    select: { quantity: true },
  })
  return hitungJumlahKeranjang(items)
}

function bentukPayload(
  keranjang: {
    id: string
    version: number
    approvedVersion: number
    needsReview: boolean
    reviewReason: string | null
  },
  items: Array<{ id: string; bookId: string; quantity: number }>,
  bukuMap: Record<string, BukuUntukKeranjang | null | undefined>,
  penyesuaian: PenyesuaianKeranjang[]
): PayloadKeranjang {
  const itemTampil: ItemKeranjangTampil[] = items.map((item) => {
    const buku = bukuMap[item.bookId]
    const harga = buku?.sellingPrice ?? 0
    const diskon = hitungDiskonSatuan(harga, {
      discountType: buku?.discountType,
      discountValue: buku?.discountValue,
      discountStartAt: buku?.discountStartAt,
      discountEndAt: buku?.discountEndAt,
    })

    return {
      id: item.id,
      bookId: item.bookId,
      quantity: item.quantity,
      stokTersedia: hitungStokTersedia(buku),
      subtotal: diskon.hargaFinal * item.quantity,
      hargaNormal: diskon.hargaNormal,
      nominalDiskon: diskon.nominalDiskon,
      hargaFinal: diskon.hargaFinal,
      book: buku
        ? {
            id: buku.id,
            code: buku.code ?? '',
            title: buku.title ?? '',
            author: (buku as BukuUntukKeranjang & { author?: string }).author ?? '',
            imageUrl:
              (buku as BukuUntukKeranjang & { imageUrl?: string | null }).imageUrl ?? null,
            sellingPrice: harga,
            status: buku.status ?? 'TERSEDIA',
            discountType: buku.discountType ?? null,
            discountValue: buku.discountValue ?? null,
            discountStartAt: buku.discountStartAt ?? null,
            discountEndAt: buku.discountEndAt ?? null,
          }
        : null,
    }
  })

  return {
    cartId: keranjang.id,
    versi: keranjang.version,
    versiDisetujui: keranjang.approvedVersion,
    perluTinjauUlang: keranjang.needsReview,
    alasanTinjau: keranjang.reviewReason,
    items: itemTampil,
    total: itemTampil.reduce((jumlah, item) => jumlah + item.subtotal, 0),
    penyesuaian,
  }
}

/**
 * Muat keranjang sekaligus menyinkronkan stok (BR-012).
 * Jika stok berkurang/habis, item otomatis dihapus/disesuaikan,
 * versi keranjang naik, Customer wajib meninjau ulang, dan notifikasi dibuat.
 */
export async function muatKeranjang(userId: string): Promise<PayloadKeranjang> {
  const client: KlienPrisma = prisma()
  let keranjang = await ambilAtauBuatKeranjang(userId)

  let items = await client.cartItem.findMany({
    where: { cartId: keranjang.id },
    orderBy: { createdAt: 'asc' },
  })

  const bukuMap = await muatBukuMap(
    client,
    items.map((item) => item.bookId)
  )

  const penyesuaian = hitungPenyesuaianKeranjang(
    items.map((item) => ({ id: item.id, bookId: item.bookId, quantity: item.quantity })),
    bukuMap
  )

  if (penyesuaian.length > 0) {
    const judulMap: Record<string, string | null | undefined> = {}
    for (const [id, buku] of Object.entries(bukuMap)) {
      judulMap[id] = buku?.title
    }

    const pesan = pesanPenyesuaianKeranjang(penyesuaian, judulMap)

    keranjang = await client.$transaction(async (tx) => {
      for (const p of penyesuaian) {
        if (p.jenis === 'DIHAPUS') {
          await tx.cartItem.delete({ where: { id: p.itemId } })
        } else {
          await tx.cartItem.update({
            where: { id: p.itemId },
            data: { quantity: p.kuantitasBaru },
          })
        }
      }

      const diperbarui = await tx.cart.update({
        where: { id: keranjang.id },
        data: {
          version: { increment: 1 },
          needsReview: true,
          reviewReason: pesan,
        },
      })

      await simpanNotifikasiBaku({
        userId,
        groupKey: `keranjang:${keranjang.id}:${diperbarui.version}`,
        message: pesan,
        kategori: 'PESANAN',
        entitasId: keranjang.id,
        client: tx,
      })

      return diperbarui
    })

    items = await client.cartItem.findMany({
      where: { cartId: keranjang.id },
      orderBy: { createdAt: 'asc' },
    })
  }

  const bukuMapTerbaru = await muatBukuMap(
    client,
    items.map((item) => item.bookId)
  )

  return bentukPayload(keranjang, items, bukuMapTerbaru, penyesuaian)
}

/** Muat data buku yang dibutuhkan logika keranjang (termasuk modal untuk snapshot, internal). */
export async function muatBukuMap(
  client: KlienPrisma,
  bookIds: string[]
): Promise<Record<string, BukuUntukKeranjang | null | undefined>> {
  if (bookIds.length === 0) return {}

  const buku = await client.book.findMany({
    where: { id: { in: bookIds } },
  })

  const map: Record<string, BukuUntukKeranjang | null | undefined> = {}
  for (const b of buku) {
    map[b.id] = {
      id: b.id,
      code: b.code,
      title: b.title,
      sellingPrice: b.sellingPrice,
      stockTotal: b.stockTotal,
      stockReserved: b.stockReserved,
      status: b.status,
      mergedIntoBookId: b.mergedIntoBookId,
      discountType: b.discountType,
      discountValue: b.discountValue,
      discountStartAt: b.discountStartAt,
      discountEndAt: b.discountEndAt,
      ...({ costPrice: b.costPrice } as object),
      ...({ author: b.author, imageUrl: b.imageUrl } as object),
    }
  }
  return map
}

/** Setujui ulang isi keranjang setelah penyesuaian stok (BR-012). */
export async function setujuiKeranjang(userId: string): Promise<PayloadKeranjang> {
  const client: KlienPrisma = prisma()
  const keranjang = await ambilAtauBuatKeranjang(userId)

  await client.cart.update({
    where: { id: keranjang.id },
    data: {
      approvedVersion: keranjang.version,
      needsReview: false,
      reviewReason: null,
    },
  })

  return muatKeranjang(userId)
}
