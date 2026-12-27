// src/app/api/admin/buku/[id]/route.ts
// Ubah/nonaktifkan/hapus permanen buku. GR-02: otorisasi di server.
// GR-03: costPrice hanya boleh diubah Admin Utama dan tidak pernah muncul di DTO Admin Biasa.

import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSessionUser } from '@/lib/auth'
import { boleLihatModalLaba, butuhAksesAdmin } from '@/lib/rbac'
import { catatAudit } from '@/lib/pembayaranServer'
import {
  dtoBuku,
  normalisasiCostPriceOpsional,
  normalisasiDaftarIdKategori,
  normalisasiPenerbit,
  normalisasiTahunTerbit,
  tahunTerbitTidakValid,
} from '@/lib/buku'
import { statusBukuOtomatis } from '@/lib/bukuTampilan'
import { samakanNamaBuku } from '@/lib/normalisasiNama'
import { pastikanNamaMasterTerdaftar } from '@/lib/masterDataServer'
import { susunDataDiskon } from '@/lib/diskon'

function gagal(pesan: string, status: number) {
  return NextResponse.json({ error: pesan }, { status })
}

// GET /api/admin/buku/[id] — detail buku untuk melengkapi formulir edit.
// GR-03: memakai dtoBuku sehingga costPrice hanya muncul untuk Admin Utama.
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Sesi tidak valid. Silakan masuk kembali.', 401)
    if (!butuhAksesAdmin(user.role)) return gagal('Hanya admin yang dapat melihat buku', 403)

    const { id } = await context.params
    const buku = await prisma().book.findUnique({ where: { id } })
    if (!buku) return gagal('Buku tidak ditemukan', 404)
    const relasi = await prisma().bookCategory.findMany({
      where: { bookId: id },
      select: { categoryId: true },
    })
    const categoryIds = normalisasiDaftarIdKategori(
      (relasi as Array<{ categoryId: string }>).map((item) => item.categoryId),
      buku.categoryId
    )

    return NextResponse.json({
      book: {
        ...dtoBuku(buku, user.role, categoryIds),
        status: statusBukuOtomatis(buku.status, buku.stockTotal),
      },
    })
  } catch (error) {
    console.error('Gagal mengambil detail buku:', error)
    return gagal('Gagal mengambil detail buku', 500)
  }
}

// PUT /api/admin/buku/[id] — ubah data buku / nonaktifkan.
export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Sesi tidak valid. Silakan masuk kembali.', 401)
    if (!butuhAksesAdmin(user.role)) return gagal('Hanya admin yang dapat mengubah buku', 403)

    const { id } = await context.params
    const body = await request.json().catch(() => null)
    const bukuLama = await prisma().book.findUnique({ where: { id } })
    if (!bukuLama) return gagal('Buku tidak ditemukan', 404)

    const relasiLama = await prisma().bookCategory.findMany({
      where: { bookId: id },
      select: { categoryId: true },
    })
    const kategoriLama = normalisasiDaftarIdKategori(
      (relasiLama as Array<{ categoryId: string }>).map((item) => item.categoryId),
      bukuLama.categoryId
    )

    const bolehModal = boleLihatModalLaba(user.role)
    const hanyaNonaktifkan = Boolean(body?.hanyaNonaktifkan)
    const statusBaru = hanyaNonaktifkan ? 'NONAKTIF' : String(body?.status || bukuLama.status)

    if (!hanyaNonaktifkan && tahunTerbitTidakValid(body?.publishYear)) {
      return gagal('Tahun terbit tidak valid', 400)
    }

    const authorBaru = hanyaNonaktifkan
      ? bukuLama.author
      : String(body?.author ?? bukuLama.author)
    const penerbitMentah = hanyaNonaktifkan
      ? bukuLama.publisher
      : body?.publisher !== undefined
        ? normalisasiPenerbit(body.publisher)
        : bukuLama.publisher

    // Pencegahan typo saat ubah buku: spasi dirapikan dan ejaan Penulis/Penerbit
    // disamakan dengan data yang sudah ada (case-insensitive).
    const namaRapi = hanyaNonaktifkan
      ? { author: bukuLama.author, publisher: bukuLama.publisher }
      : await samakanNamaBuku(authorBaru, penerbitMentah)

    const stockBaru = hanyaNonaktifkan
      ? Number(bukuLama.stockTotal)
      : Number(body?.stockTotal ?? bukuLama.stockTotal)

    const adaInputKategori =
      !hanyaNonaktifkan &&
      (body?.categoryIds !== undefined || body?.categoryId !== undefined)
    const categoryIds = hanyaNonaktifkan
      ? kategoriLama
      : adaInputKategori
        ? normalisasiDaftarIdKategori(
            body?.categoryIds,
            body?.categoryId ?? bukuLama.categoryId
          )
        : kategoriLama

    const data: any = {
      // Kode buku bersifat permanen (dibuat otomatis saat pembuatan).
      code: bukuLama.code,
      title: hanyaNonaktifkan ? bukuLama.title : String(body?.title ?? bukuLama.title),
      author: namaRapi.author,
      publisher: hanyaNonaktifkan ? bukuLama.publisher : namaRapi.publisher || null,
      publishYear: hanyaNonaktifkan
        ? bukuLama.publishYear
        : body?.publishYear !== undefined
          ? normalisasiTahunTerbit(body.publishYear)
          : bukuLama.publishYear,
      imageUrl: hanyaNonaktifkan ? bukuLama.imageUrl : String(body?.imageUrl ?? bukuLama.imageUrl),
      description: hanyaNonaktifkan ? bukuLama.description : String(body?.description ?? bukuLama.description),
      categoryId: categoryIds[0] || '',
      sellingPrice: hanyaNonaktifkan ? bukuLama.sellingPrice : Number(body?.sellingPrice ?? bukuLama.sellingPrice),
      stockTotal: stockBaru,
      // Stok 0 otomatis NONAKTIF; NONAKTIF tetap dipertahankan oleh helper
      // walaupun stok diisi ulang (aktivasi kembali dilakukan manual).
      status: statusBukuOtomatis(statusBaru, stockBaru),
    }
    // Admin Biasa tidak boleh menyentuh modal; nilai lama tetap dipertahankan.
    // Bila field tidak dikirim (form UI tidak lagi memuatnya), nilai lama aman.
    if (bolehModal && body?.costPrice !== undefined && !hanyaNonaktifkan) {
      const cekModal = normalisasiCostPriceOpsional(body.costPrice)
      if (!cekModal.valid) return gagal('Harga modal tidak valid', 400)
      data.costPrice = cekModal.nilai ?? null
    }
    if (Number(data.stockTotal) < 0) return gagal('Stok tidak boleh negatif', 400)

    if (!hanyaNonaktifkan) {
      const diskon = susunDataDiskon({
        hargaNormal: Number(data.sellingPrice),
        tipe: body?.discountType !== undefined ? body.discountType : bukuLama.discountType,
        nilai: body?.discountValue !== undefined ? body.discountValue : bukuLama.discountValue,
        mulai: body?.discountStartAt !== undefined ? body.discountStartAt : bukuLama.discountStartAt,
        akhir: body?.discountEndAt !== undefined ? body.discountEndAt : bukuLama.discountEndAt,
      })
      if (!diskon.valid) return gagal(diskon.alasan || 'Diskon produk tidak valid', 400)
      Object.assign(data, diskon.data)
    }

    const sinkronKategori =
      adaInputKategori || (kategoriLama.length === 0 && categoryIds.length > 0)

    const bukuBaru = await prisma().$transaction(async (tx: any) => {
      const diperbarui = await tx.book.update({ where: { id }, data })
      if (sinkronKategori) {
        await tx.bookCategory.deleteMany({ where: { bookId: id } })
        if (categoryIds.length > 0) {
          await tx.bookCategory.createMany({
            data: categoryIds.map((idKategori) => ({
              bookId: id,
              categoryId: idKategori,
            })),
            skipDuplicates: true,
          })
        }
      }
      if (!hanyaNonaktifkan) {
        await pastikanNamaMasterTerdaftar(tx, namaRapi.author, namaRapi.publisher)
      }
      if (
        bolehModal &&
        data.costPrice !== undefined &&
        data.costPrice !== bukuLama.costPrice
      ) {
        await tx.bookCostHistory.create({
          data: {
            bookId: id,
            oldCostPrice: bukuLama.costPrice,
            newCostPrice: data.costPrice,
            reason: String(body?.alasanModal || 'Koreksi modal oleh Admin Utama'),
            changedById: user.id,
          },
        })
      }
      return diperbarui
    })

    await catatAudit({
      actorId: user.id,
      actorRole: user.role,
      action: hanyaNonaktifkan ? 'NONAKTIFKAN_BUKU' : 'UBAH_BUKU',
      targetEntity: 'Book',
      targetId: id,
      oldValue: dtoBuku(bukuLama, user.role, kategoriLama),
      newValue: dtoBuku(bukuBaru, user.role, categoryIds),
      reason: String(body?.alasan || (hanyaNonaktifkan ? 'Buku dinonaktifkan' : 'Data buku diperbarui')),
    })

    return NextResponse.json({
      success: true,
      book: dtoBuku(bukuBaru, user.role, categoryIds),
    })
  } catch (error) {
    console.error('Gagal mengubah buku:', error)
    return gagal('Gagal mengubah buku', 500)
  }
}

// PATCH /api/admin/buku/[id] — pembaruan sebagian; memakai logika PUT yang sama
// (termasuk normalisasi Penulis/Penerbit dan perlindungan GR-03).
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return PUT(request, context)
}

// DELETE /api/admin/buku/[id] — hapus permanen, HANYA Admin Utama.
// Riwayat penjualan/pesanan dipertahankan: referensi buku dilepas (null) dan
// judul/harga/modal snapshot tetap utuh agar laporan tidak berubah.
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Sesi tidak valid. Silakan masuk kembali.', 401)
    if (user.role !== 'ADMIN_UTAMA') {
      return gagal('Hanya Admin Utama yang dapat menghapus buku permanen', 403)
    }

    const { id } = await context.params
    const buku = await prisma().book.findUnique({ where: { id } })
    if (!buku) return gagal('Buku tidak ditemukan', 404)
    if (buku.stockReserved > 0) {
      return gagal('Buku masih memiliki stok tertahan pesanan dan tidak dapat dihapus', 400)
    }

    const relasiKategori = await prisma().bookCategory.findMany({
      where: { bookId: id },
      select: { categoryId: true },
    })
    const categoryIds = normalisasiDaftarIdKategori(
      (relasiKategori as Array<{ categoryId: string }>).map((item) => item.categoryId),
      buku.categoryId
    )

    await prisma().$transaction(async (tx: any) => {
      // Lepaskan referensi buku pada riwayat transaksi tanpa menghapus barisnya.
      // Sebagian baris lama hanya mengisi kolom relasi `bookBookId`.
      await tx.orderItem.updateMany({
        where: { OR: [{ bookId: id }, { bookBookId: id }] },
        data: { bookId: null, bookBookId: null },
      })
      await tx.offlineSaleItem.updateMany({
        where: { OR: [{ bookId: id }, { bookBookId: id }] },
        data: { bookId: null, bookBookId: null },
      })

      // Data turunan non-transaksi dibersihkan agar tidak menjadi baris yatim.
      await tx.bookCategory.deleteMany({ where: { bookId: id } })
      await tx.cartItem.deleteMany({
        where: { OR: [{ bookId: id }, { bookBookId: id }] },
      })
      await tx.wishlistItem.deleteMany({ where: { bookId: id } })
      await tx.stockMovement.deleteMany({ where: { bookId: id } })
      await tx.bookCostHistory.deleteMany({ where: { bookId: id } })
      await tx.book.delete({ where: { id } })
    })

    await catatAudit({
      actorId: user.id,
      actorRole: 'ADMIN_UTAMA',
      action: 'HAPUS_BUKU_PERMANEN',
      targetEntity: 'Book',
      targetId: id,
      oldValue: dtoBuku(buku, user.role, categoryIds),
      newValue: {},
      reason:
        'Penghapusan permanen buku oleh Admin Utama; riwayat transaksi dipertahankan',
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Gagal menghapus buku:', error)
    return gagal('Gagal menghapus buku', 500)
  }
}
