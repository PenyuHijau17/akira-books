// src/app/api/admin/pengguna/[id]/pembelian/route.ts
// Riwayat pembelian akun pengguna terkait — khusus Admin (Biasa/Utama), tidak
// pernah dapat diakses Customer/Pengunjung (GR-02). DTO daftar putih tanpa
// modal/laba (GR-03): hanya judul, kuantitas, harga jual, dan pendapatan.

import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import prisma from '@/lib/prisma'
import {
  normalisasiSaluranPenjualan,
  pendapatanPenjualanOffline,
} from '@/lib/penjualanOffline'

function gagal(pesan: string, status: number) {
  return NextResponse.json({ error: pesan }, { status })
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Silakan masuk terlebih dahulu', 401)
    if (user.role !== 'ADMIN_BIASA' && user.role !== 'ADMIN_UTAMA') {
      return gagal('Akses ditolak', 403)
    }

    const { id: userId } = await params
    const db = prisma()
    const pengguna = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        whatsapp: true,
        avatarUrl: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    })
    if (!pengguna) return gagal('Pengguna tidak ditemukan', 404)

    const sales = await db.offlineSale.findMany({
      where: { buyerUserId: userId },
      orderBy: { soldAt: 'desc' },
      take: 100,
      select: {
        id: true,
        soldAt: true,
        status: true,
        saluran: true,
        catatan: true,
        diskonTipe: true,
        diskonNilai: true,
        totalSebelumDiskon: true,
        nominalDiskonTransaksi: true,
        totalAkhir: true,
      },
    })

    const saleIds = (sales as Array<any>).map((s) => String(s.id))
    const items = saleIds.length
      ? await db.offlineSaleItem.findMany({
          where: { offlineSaleId: { in: saleIds } },
          orderBy: { id: 'asc' },
          select: {
            id: true,
            offlineSaleId: true,
            bookId: true,
            snapshotTitle: true,
            snapshotCode: true,
            quantity: true,
            actualSellingPrice: true,
            hargaNormal: true,
            nominalDiskon: true,
            hargaFinal: true,
            subtotal: true,
          },
        })
      : []

    let totalPembelian = 0
    let totalUnit = 0
    const riwayat = (sales as Array<any>).map((sale) => {
      const itemSale = (items as Array<any>).filter(
        (i) => String(i.offlineSaleId) === String(sale.id)
      )
      const pendapatan = pendapatanPenjualanOffline(
        sale,
        itemSale.reduce(
          (jumlah, i) =>
            jumlah + Number(i.subtotal || i.quantity * i.actualSellingPrice),
          0
        )
      )
      const unit = itemSale.reduce((jumlah, i) => jumlah + Number(i.quantity || 0), 0)
      if (sale.status === 'SELESAI') {
        totalPembelian += pendapatan
        totalUnit += unit
      }
      return {
        id: String(sale.id),
        soldAt: new Date(sale.soldAt).toISOString(),
        status: String(sale.status),
        saluran: normalisasiSaluranPenjualan(sale.saluran) ?? 'OFFLINE',
        catatan: sale.catatan ?? null,
        pendapatan,
        unit,
        items: itemSale.map((i) => ({
          id: String(i.id),
          judul: String(i.snapshotTitle || ''),
          kode: String(i.snapshotCode || ''),
          kuantitas: Number(i.quantity || 0),
          hargaNormal: Number(i.hargaNormal || 0),
          nominalDiskon: Number(i.nominalDiskon || 0),
          hargaFinal: Number(i.hargaFinal || i.actualSellingPrice || 0),
          subtotal: Number(i.subtotal || 0),
        })),
      }
    })

    return NextResponse.json({
      pengguna: {
        id: String(pengguna.id),
        nama: String(pengguna.name ?? '').trim() || 'Tanpa nama',
        email: String(pengguna.email ?? '').trim(),
        whatsapp: pengguna.whatsapp ? String(pengguna.whatsapp) : null,
        avatarUrl: pengguna.avatarUrl ? String(pengguna.avatarUrl) : null,
        peran: String(pengguna.role || 'CUSTOMER'),
        isActive: Boolean(pengguna.isActive),
        tanggalDaftar:
          pengguna.createdAt && !Number.isNaN(new Date(pengguna.createdAt).getTime())
            ? new Date(pengguna.createdAt).toISOString()
            : null,
      },
      riwayat,
      ringkasan: {
        totalTransaksi: riwayat.filter((r) => r.status === 'SELESAI').length,
        totalUnit,
        totalPembelian,
      },
    })
  } catch (error: any) {
    console.error('API GET /api/admin/pengguna/[userId]/pembelian error:', error)
    return gagal('Gagal memuat riwayat pembelian pengguna', 500)
  }
}
