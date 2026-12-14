// src/app/api/admin/buku/[id]/route.ts
// Ubah/nonaktifkan/hapus permanen buku. GR-02: otorisasi di server.
// GR-03: costPrice hanya boleh diubah Admin Utama dan tidak pernah muncul di DTO Admin Biasa.

import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getSessionUser } from '@/lib/auth'
import { boleLihatModalLaba, butuhAksesAdmin } from '@/lib/rbac'
import { catatAudit } from '@/lib/pembayaranServer'
import { dtoBuku } from '@/lib/buku'
import { statusBukuOtomatis } from '@/lib/bukuTampilan'
import { samakanNamaBuku } from '@/lib/normalisasiNama'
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

    return NextResponse.json({
      book: {
        ...dtoBuku(buku, user.role),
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

    const bolehModal = boleLihatModalLaba(user.role)
    const hanyaNonaktifkan = Boolean(body?.hanyaNonaktifkan)
    const statusBaru = hanyaNonaktifkan ? 'NONAKTIF' : String(body?.status || bukuLama.status)

    // Pencegahan typo saat ubah buku: spasi dirapikan dan ejaan Penulis/Penerbit
    // disamakan dengan data yang sudah ada (case-insensitive).
    const namaRapi = hanyaNonaktifkan
      ? { author: bukuLama.author, publisher: bukuLama.publisher }
      : await samakanNamaBuku(
          body?.author ?? bukuLama.author,
          body?.publisher ?? bukuLama.publisher
        )

    const stockBaru = hanyaNonaktifkan
      ? Number(bukuLama.stockTotal)
      : Number(body?.stockTotal ?? bukuLama.stockTotal)

    const data: any = {
      // Kode buku bersifat permanen (dibuat otomatis saat pembuatan).
      code: bukuLama.code,
      title: hanyaNonaktifkan ? bukuLama.title : String(body?.title ?? bukuLama.title),
      author: namaRapi.author,
      publisher: namaRapi.publisher,
      publishYear: hanyaNonaktifkan ? bukuLama.publishYear : Number(body?.publishYear ?? bukuLama.publishYear),
      imageUrl: hanyaNonaktifkan ? bukuLama.imageUrl : String(body?.imageUrl ?? bukuLama.imageUrl),
      description: hanyaNonaktifkan ? bukuLama.description : String(body?.description ?? bukuLama.description),
      categoryId: hanyaNonaktifkan ? bukuLama.categoryId : String(body?.categoryId ?? bukuLama.categoryId),
      sellingPrice: hanyaNonaktifkan ? bukuLama.sellingPrice : Number(body?.sellingPrice ?? bukuLama.sellingPrice),
      stockTotal: stockBaru,
      // Stok 0 otomatis TERJUAL; pengisian ulang stok mengembalikan ke TERSEDIA.
      // NONAKTIF tetap dipertahankan oleh helper.
      status: statusBukuOtomatis(statusBaru, stockBaru),
    }
    // Admin Biasa tidak boleh menyentuh modal; nilai lama tetap dipertahankan.
    if (bolehModal && body?.costPrice !== undefined && !hanyaNonaktifkan) {
      data.costPrice = Number(body.costPrice)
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

    const bukuBaru = await prisma().book.update({ where: { id }, data })

    if (bolehModal && data.costPrice !== undefined && data.costPrice !== bukuLama.costPrice) {
      await prisma().bookCostHistory.create({
        data: {
          bookId: id,
          oldCostPrice: bukuLama.costPrice,
          newCostPrice: data.costPrice,
          reason: String(body?.alasanModal || 'Koreksi modal oleh Admin Utama'),
          changedById: user.id,
        },
      })
    }

    await catatAudit({
      actorId: user.id,
      actorRole: user.role,
      action: hanyaNonaktifkan ? 'NONAKTIFKAN_BUKU' : 'UBAH_BUKU',
      targetEntity: 'Book',
      targetId: id,
      oldValue: dtoBuku(bukuLama, user.role),
      newValue: dtoBuku(bukuBaru, user.role),
      reason: String(body?.alasan || (hanyaNonaktifkan ? 'Buku dinonaktifkan' : 'Data buku diperbarui')),
    })

    return NextResponse.json({ success: true, book: dtoBuku(bukuBaru, user.role) })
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

    // Perlindungan data transaksi historis (BR-011, BR-021): buku yang pernah
    // masuk pesanan atau penjualan offline tidak boleh dihapus permanen.
    const hasil = await prisma().$transaction(async (tx: any) => {
      // Sebagian baris lama hanya mengisi kolom relasi `bookBookId`; keduanya
      // dihitung agar perlindungan riwayat transaksi tidak bisa dilewati.
      const [pesananTerkait, penjualanTerkait] = await Promise.all([
        tx.orderItem.count({ where: { OR: [{ bookId: id }, { bookBookId: id }] } }),
        tx.offlineSaleItem.count({
          where: { OR: [{ bookId: id }, { bookBookId: id }] },
        }),
      ])
      if (pesananTerkait > 0 || penjualanTerkait > 0) {
        return { terlarang: true as const }
      }

      // Data turunan non-transaksi dibersihkan agar tidak menjadi baris yatim.
      await tx.cartItem.deleteMany({
        where: { OR: [{ bookId: id }, { bookBookId: id }] },
      })
      await tx.wishlistItem.deleteMany({ where: { bookId: id } })
      await tx.stockMovement.deleteMany({ where: { bookId: id } })
      await tx.bookCostHistory.deleteMany({ where: { bookId: id } })
      await tx.book.delete({ where: { id } })
      return { terlarang: false as const }
    })

    if (hasil.terlarang) {
      return gagal(
        'Buku ini memiliki riwayat transaksi sehingga tidak dapat dihapus permanen. Nonaktifkan buku sebagai gantinya.',
        409
      )
    }

    await catatAudit({
      actorId: user.id,
      actorRole: 'ADMIN_UTAMA',
      action: 'HAPUS_BUKU_PERMANEN',
      targetEntity: 'Book',
      targetId: id,
      oldValue: dtoBuku(buku, user.role),
      newValue: {},
      reason: 'Penghapusan permanen buku oleh Admin Utama',
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Gagal menghapus buku:', error)
    return gagal('Gagal menghapus buku', 500)
  }
}
