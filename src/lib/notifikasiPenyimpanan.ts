// src/lib/notifikasiPenyimpanan.ts
// Satu titik tulis notifikasi: menimpa baris lama dengan kunci kanonik yang sama.
// Untuk pesanan, semua notifikasi lama penerima+pesanan yang sama dihapus agar
// hanya satu pesan terbaru yang tersisa. GR-02/GR-03: userId berasal dari server;
// tidak ada data modal/laba.

import prisma from '@/lib/prisma'
import {
  bersihkanPesanNotifikasi,
  kunciBakuNotifikasi,
  kunciPesananNotifikasi,
} from '@/lib/notifikasiKunci'

type Klien = any

export type SimpanNotifikasiArgs = {
  userId: string
  groupKey: string
  message: string
  kategori?: string | null
  entitasId?: string | null
  metadata?: any
  kanal?: string | null
  client?: Klien
}

type BarisNotifikasi = {
  id: string
  userId: string
  groupKey: string
  kategori: string
  entitasId: string | null
  message: string
  createdAt?: Date
}

function kunciPesananDariBaris(baris: BarisNotifikasi): string | null {
  return kunciPesananNotifikasi({
    groupKey: baris.groupKey,
    kategori: baris.kategori,
    entitasId: baris.entitasId,
    message: baris.message,
    userId: baris.userId,
  })
}

/**
 * Simpan notifikasi terbaru untuk satu jenis & konteks. Baris lama (termasuk
 * duplikat yang sudah terlanjur ada) dihapus, sehingga hanya satu baris yang
 * tersisa. Kunci unik (userId, groupKey) di database tetap dipakai.
 */
export async function simpanNotifikasiBaku(args: SimpanNotifikasiArgs) {
  const client = args.client ?? prisma()
  const baku = kunciBakuNotifikasi({
    groupKey: args.groupKey,
    kategori: args.kategori,
    entitasId: args.entitasId,
    message: args.message,
    userId: args.userId,
    kanal: args.kanal,
  })
  const pesan = bersihkanPesanNotifikasi(args.message)
  if (!pesan) return null

  const data: Record<string, unknown> = {
    userId: args.userId,
    userUserId: args.userId,
    groupKey: baku.groupKey,
    kategori: baku.kategori,
    entitasId: args.entitasId || (baku.konteks !== '-' ? baku.konteks : null),
    message: pesan,
    metadata: args.metadata ?? null,
    isRead: false,
    readAt: null,
    retryCount: 0,
  }

  const kunciPesanan = kunciPesananNotifikasi({
    groupKey: args.groupKey,
    kategori: args.kategori,
    entitasId: args.entitasId,
    message: args.message,
    userId: args.userId,
    kanal: args.kanal,
  })

  if (kunciPesanan) {
    // Satu penerima + satu pesanan = satu notifikasi terbaru. Baris lama
    // dihapus physically, bukan ditandai baca, agar tidak menumpuk.
    const lama: BarisNotifikasi[] = await client.notification.findMany({
      where: { userId: args.userId },
      select: {
        id: true,
        userId: true,
        groupKey: true,
        kategori: true,
        entitasId: true,
        message: true,
      },
    })
    const idLama = lama
      .filter((baris) => kunciPesananDariBaris(baris) === kunciPesanan)
      .map((baris) => baris.id)
    if (idLama.length) {
      await client.notification.deleteMany({ where: { id: { in: idLama } } })
    }
    return client.notification.create({ data })
  }

  const lama: BarisNotifikasi[] = await client.notification.findMany({
    where: { userId: args.userId, groupKey: baku.groupKey },
    select: {
      id: true,
      userId: true,
      groupKey: true,
      kategori: true,
      entitasId: true,
      message: true,
    },
    orderBy: { createdAt: 'asc' },
  })

  if (lama.length > 1) {
    await client.notification.deleteMany({
      where: { id: { in: lama.slice(1).map((baris) => baris.id) } },
    })
  }

  if (lama.length > 0) {
    return client.notification.update({
      where: { id: lama[0].id },
      data: { ...data, createdAt: new Date() },
    })
  }

  return client.notification.create({ data })
}

/**
 * Pembersihan data lama: gabungkan semua baris dengan jenis & konteks sama,
 * simpan yang terbaru, dan normalkan groupKey-nya. Notifikasi pesanan
 * direduksi menjadi satu baris terbaru per penerima+pesanan. Aman diulang.
 */
export async function bersihkanDuplikatNotifikasi(args: {
  client?: Klien
  userId?: string
} = {}): Promise<{ diperiksa: number; dihapus: number; dinormalkan: number }> {
  const client = args.client ?? prisma()
  const baris: BarisNotifikasi[] = await client.notification.findMany({
    where: args.userId ? { userId: args.userId } : undefined,
    select: {
      id: true,
      userId: true,
      groupKey: true,
      kategori: true,
      entitasId: true,
      message: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'asc' },
  })

  const kelompok = new Map<string, Array<{ baris: BarisNotifikasi; baku: ReturnType<typeof kunciBakuNotifikasi>; kunciPesanan: string | null }>>()
  for (const item of baris) {
    const baku = kunciBakuNotifikasi({
      groupKey: item.groupKey,
      kategori: item.kategori,
      entitasId: item.entitasId,
      message: item.message,
      userId: item.userId,
    })
    const kunciPesanan = kunciPesananDariBaris(item)
    const kunci = kunciPesanan
      ? `${item.userId}|pesanan:${kunciPesanan}`
      : `${item.userId}|${baku.groupKey}`
    const daftar = kelompok.get(kunci) || []
    daftar.push({ baris: item, baku, kunciPesanan })
    kelompok.set(kunci, daftar)
  }

  let dihapus = 0
  let dinormalkan = 0
  for (const daftar of kelompok.values()) {
    if (daftar.length === 0) continue
    const terbaru = daftar[daftar.length - 1]
    const lama = daftar.slice(0, -1)
    if (lama.length > 0) {
      await client.notification.deleteMany({
        where: { id: { in: lama.map((item) => item.baris.id) } },
      })
      dihapus += lama.length
    }

    const pesanBersih = bersihkanPesanNotifikasi(terbaru.baris.message)
    const perluUbah =
      terbaru.baris.groupKey !== terbaru.baku.groupKey ||
      terbaru.baris.message !== pesanBersih ||
      terbaru.baris.kategori !== terbaru.baku.kategori
    if (perluUbah) {
      await client.notification.update({
        where: { id: terbaru.baris.id },
        data: {
          groupKey: terbaru.baku.groupKey,
          kategori: terbaru.baku.kategori,
          message: pesanBersih || terbaru.baris.message,
          entitasId:
            terbaru.baris.entitasId ||
            (terbaru.baku.konteks !== '-' ? terbaru.baku.konteks : null),
        },
      })
      dinormalkan += 1
    }
  }

  return { diperiksa: baris.length, dihapus, dinormalkan }
}
