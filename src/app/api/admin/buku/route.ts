// src/app/api/admin/buku/route.ts
// Pengelolaan master buku — otorisasi server-side (GR-02) & isolasi modal/laba (GR-03).
// Admin Biasa TIDAK pernah menerima costPrice / riwayat modal, baik di DTO maupun error.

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
import { kodeBukuBerikutnya } from '@/lib/kodeBuku'
import { susunDataDiskon } from '@/lib/diskon'
import { samakanNamaBuku } from '@/lib/normalisasiNama'
import { daftarNamaMasterBuku, pastikanNamaMasterTerdaftar } from '@/lib/masterDataServer'
import { PATCH as patchBukuId } from './[id]/route'

function gagal(pesan: string, status: number) {
  return NextResponse.json({ error: pesan }, { status })
}

// PATCH /api/admin/buku — alias pembaruan buku dengan `id` di body.
// Logika normalisasi Penulis/Penerbit dan GR-03 memakai handler yang sama dengan
// /api/admin/buku/[id].
export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null)
  const id = String(body?.id ?? '')
  if (!id) return gagal('ID buku wajib diisi', 400)

  const requestBaru = new Request(request.url, {
    method: 'PATCH',
    headers: request.headers,
    body: JSON.stringify(body),
  })
  return patchBukuId(requestBaru, { params: Promise.resolve({ id }) })
}

// GET /api/admin/buku — daftar buku untuk admin.
export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Sesi tidak valid. Silakan masuk kembali.', 401)
    if (!butuhAksesAdmin(user.role)) return gagal('Hanya admin yang dapat mengelola buku', 403)

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || ''
    const kategori = searchParams.get('kategori') || ''
    const where: any = {}
    if (status) where.status = status
    if (kategori) {
      const relasi = await prisma().bookCategory.findMany({
        where: { categoryId: kategori },
        select: { bookId: true },
      })
      const idKategori = (relasi as Array<{ bookId: string }>).map((item) => item.bookId)
      where.AND = [
        {
          OR: [
            { categoryId: kategori },
            ...(idKategori.length ? [{ id: { in: idKategori } }] : []),
          ],
        },
      ]
    }

    // Daftar Penulis/Penerbit unik diambil dari seluruh buku (tanpa filter)
    // agar dropdown selalu berisi pilihan yang pernah tersimpan.
    const [books, relasiKategori, masterNama] = await Promise.all([
      prisma().book.findMany({ where, orderBy: { title: 'asc' } }),
      prisma().bookCategory.findMany({ select: { bookId: true, categoryId: true } }),
      daftarNamaMasterBuku(prisma()),
    ])

    const petaKategoriBuku = new Map<string, string[]>()
    for (const relasi of relasiKategori as Array<{ bookId: string; categoryId: string }>) {
      const daftar = petaKategoriBuku.get(relasi.bookId) || []
      if (!daftar.includes(relasi.categoryId)) daftar.push(relasi.categoryId)
      petaKategoriBuku.set(relasi.bookId, daftar)
    }

    return NextResponse.json({
      // Status turunan ikut disanitasi saat dibaca agar data lama dengan stok 0
      // tetap terbaca "Nonaktif" walaupun belum pernah disimpan ulang.
      books: books.map((book: any) => ({
        ...dtoBuku(book, user.role, petaKategoriBuku.get(book.id)),
        status: statusBukuOtomatis(book.status, book.stockTotal),
      })),
      penulis: masterNama.penulis,
      penerbit: masterNama.penerbit,
    })
  } catch (error) {
    console.error('Error fetching admin buku:', error)
    return gagal('Gagal mengambil data buku', 500)
  }
}

// POST /api/admin/buku — tambah buku baru.
export async function POST(request: Request) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Sesi tidak valid. Silakan masuk kembali.', 401)
    if (!butuhAksesAdmin(user.role)) return gagal('Hanya admin yang dapat menambah buku', 403)

    const body = await request.json().catch(() => null)
    const {
      title, author, publisher, publishYear, categoryId, imageUrl, description,
      sellingPrice, costPrice, stockTotal,
    } = body || {}

    // Kode buku selalu dibuat server-side (BK-0001, BK-0002, ...).
    // Nilai `code` dari klien sengaja diabaikan.
    if (!title || !author || sellingPrice === undefined) {
      return gagal('Judul, penulis, dan harga jual wajib diisi', 400)
    }
    if (Number(stockTotal || 0) < 0) return gagal('Stok tidak boleh negatif', 400)
    if (tahunTerbitTidakValid(publishYear)) {
      return gagal('Tahun terbit tidak valid', 400)
    }

    // Diskon produk: validasi harga & masa berlaku sebelum menyimpan.
    const diskon = susunDataDiskon({
      hargaNormal: Number(sellingPrice),
      tipe: body?.discountType,
      nilai: body?.discountValue,
      mulai: body?.discountStartAt,
      akhir: body?.discountEndAt,
    })
    if (!diskon.valid) return gagal(diskon.alasan || 'Diskon produk tidak valid', 400)

    // Pencegahan typo lapis 1 & 2: rapikan spasi lalu samakan ejaan dengan
    // nama Penulis/Penerbit yang sudah ada (abaikan huruf besar/kecil).
    const penerbitRapi = normalisasiPenerbit(publisher)
    const namaRapi = await samakanNamaBuku(author, penerbitRapi)
    const tahunTerbit = normalisasiTahunTerbit(publishYear)
    const categoryIds = normalisasiDaftarIdKategori(body?.categoryIds, categoryId)

    // GR-03: hanya Admin Utama yang boleh menetapkan modal per unit.
    // Field ini opsional (form UI tidak lagi menampilkannya); kosong -> null.
    const cekModal = boleLihatModalLaba(user.role)
      ? normalisasiCostPriceOpsional(costPrice)
      : { valid: true, nilai: null }
    if (!cekModal.valid) return gagal('Harga modal tidak valid', 400)
    const modal: number | null = cekModal.nilai ?? null

    // Buat dengan retry saat bentrok kode unik (dua admin menambah buku bersamaan).
    let book: any = null
    let kodeDipakai = ''
    for (let percobaan = 0; percobaan < 5; percobaan++) {
      kodeDipakai = await kodeBukuBerikutnya()
      try {
        book = await prisma().$transaction(async (tx: any) => {
          const dibuat = await tx.book.create({
            data: {
              code: kodeDipakai,
              title: String(title),
              author: namaRapi.author,
              publisher: namaRapi.publisher || null,
              publishYear: tahunTerbit,
              imageUrl: String(imageUrl || ''),
              description: String(description || ''),
              sellingPrice: Number(sellingPrice),
              costPrice: modal,
              stockTotal: Number(stockTotal || 0),
              stockReserved: 0,
              status: statusBukuOtomatis('TERSEDIA', stockTotal),
              categoryId: categoryIds[0] || '',
              ...diskon.data,
            },
          })
          if (categoryIds.length > 0) {
            await tx.bookCategory.createMany({
              data: categoryIds.map((idKategori) => ({
                bookId: dibuat.id,
                categoryId: idKategori,
              })),
              skipDuplicates: true,
            })
          }
          await pastikanNamaMasterTerdaftar(tx, namaRapi.author, namaRapi.publisher)
          if (Number(stockTotal || 0) > 0) {
            await tx.stockMovement.create({
              data: {
                bookId: dibuat.id,
                type: 'MASUK',
                quantity: Number(stockTotal),
                reason: 'Stok awal saat pembuatan buku',
                createdBy: user.id,
              },
            })
          }
          return dibuat
        })
        break
      } catch (error: any) {
        const bentrok =
          error?.code === 'P2002' ||
          String(error?.message || '').includes('Unique constraint')
        if (!bentrok || percobaan === 4) throw error
      }
    }

    await catatAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'BUAT_BUKU',
      targetEntity: 'Book',
      targetId: book.id,
      oldValue: {},
      newValue: dtoBuku(book, user.role, categoryIds),
      reason: 'Penambahan buku baru',
    })

    return NextResponse.json({
      success: true,
      book: dtoBuku(book, user.role, categoryIds),
      message: `Buku berhasil ditambahkan dengan kode ${kodeDipakai}`,
    })
  } catch (error: any) {
    console.error('Error creating book:', error)
    if (error?.code === 'P2002' || String(error?.message || '').includes('Unique constraint')) {
      return gagal('Kode buku otomatis masih bentrok. Silakan coba lagi.', 409)
    }
    return gagal('Gagal menambah buku', 500)
  }
}
