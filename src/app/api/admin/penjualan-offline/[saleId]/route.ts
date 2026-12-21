// src/app/api/admin/penjualan-offline/[saleId]/route.ts
// Detail penjualan offline & alur usul/persetujuan koreksi harga (FR-OFF-001).
// Harga lama tetap aktif sampai Admin Utama menyetujui; keputusan dicatat di audit append-only (GR-06).

import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import prisma from '@/lib/prisma'
import {
  hitungPenyesuaianStokEdit,
  penilaianPersetujuanKoreksi,
  penilaianUsulKoreksiHarga,
  validasiEditPenjualan,
} from '@/lib/penjualanOffline'
import {
  auditPenjualan,
  saringPenjualanUntukPeran,
} from '@/lib/penjualanServer'
import { notifikasiAdminBiasa, notifikasiAdmins } from '@/lib/pembayaranServer'
import { verifikasiPasswordAdminUtama } from '@/lib/verifikasiPasswordAdmin'
import { statusBukuOtomatis } from '@/lib/bukuTampilan'
import { hitungDiskonTransaksi } from '@/lib/diskon'

function gagal(pesan: string, status: number) {
  return NextResponse.json({ error: pesan }, { status })
}

function galat(pesan: string, status: number) {
  const error = new Error(pesan) as Error & { status: number }
  error.status = status
  return error
}

async function izinAdmin(request: Request) {
  const user = await getSessionUser(request)
  if (!user) return { user: null, respons: gagal('Silakan masuk terlebih dahulu', 401) }
  if (user.role !== 'ADMIN_BIASA' && user.role !== 'ADMIN_UTAMA') {
    return { user: null, respons: gagal('Akses ditolak', 403) }
  }
  return { user, respons: null }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ saleId: string }> }
) {
  try {
    const { user, respons } = await izinAdmin(request)
    if (respons || !user) return respons
    const { saleId } = await params
    const db = prisma()

    const sale = await db.offlineSale.findUnique({ where: { id: saleId } })
    if (!sale) return gagal('Penjualan tidak ditemukan', 404)

    const [items, koreksi, pembeli] = await Promise.all([
      db.offlineSaleItem.findMany({
        where: { offlineSaleId: saleId },
        orderBy: { id: 'asc' },
      }),
      db.offlinePriceCorrection.findMany({
        where: { offlineSaleId: saleId },
        orderBy: { createdAt: 'desc' },
      }),
      sale.buyerUserId
        ? db.user.findUnique({
            where: { id: String(sale.buyerUserId) },
            select: { id: true, name: true, email: true },
          })
        : Promise.resolve(null),
    ])

    return NextResponse.json(
      saringPenjualanUntukPeran(
        {
          penjualan: {
            ...sale,
            soldAt: new Date(sale.soldAt).toISOString(),
            pembeli: pembeli
              ? {
                  id: String(pembeli.id),
                  name: String(pembeli.name ?? '').trim() || 'Tanpa nama',
                  email: String(pembeli.email ?? '').trim(),
                }
              : null,
          },
          items,
          koreksi,
          hakAkses: {
            bisaMengusulkan: true,
            bisaMemutuskan: user.role === 'ADMIN_UTAMA',
          },
        },
        user.role
      )
    )
  } catch (error: any) {
    console.error('API GET /api/admin/penjualan-offline/[saleId] error:', error)
    return gagal(error?.message || 'Gagal memuat detail penjualan', 500)
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ saleId: string }> }
) {
  try {
    const { user, respons } = await izinAdmin(request)
    if (respons || !user) return respons
    const { saleId } = await params
    const body = await request.json().catch(() => null)
    if (!body) return gagal('Data koreksi tidak valid', 400)

    const aksi = String(body.action || '').toUpperCase()
    if (!['USUL_KOREKSI', 'SETUJUI_KOREKSI', 'TOLAK_KOREKSI'].includes(aksi)) {
      return gagal('Aksi koreksi tidak dikenali', 400)
    }

    const itemId = String(body.itemId || '').trim()
    const koreksiId = String(body.koreksiId || '').trim()
    const hargaBaru = Number(body.hargaBaru)
    const alasan = String(body.alasan || '').trim()
    const sekarang = new Date()

    const hasil = await prisma().$transaction(
      async (tx: any) => {
        const terkunci = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "OfflineSale" WHERE id = ${saleId} FOR UPDATE
        `
        if (terkunci.length === 0) throw new Error('Penjualan tidak ditemukan')

        const sale = await tx.offlineSale.findUnique({ where: { id: saleId } })
        if (!sale || sale.status !== 'SELESAI') {
          throw new Error('Penjualan tidak dapat dikoreksi')
        }

        if (aksi === 'USUL_KOREKSI') {
          const item = await tx.offlineSaleItem.findFirst({
            where: { id: itemId, offlineSaleId: saleId },
          })
          if (!item) throw new Error('Item penjualan tidak ditemukan')

          const tertunda = await tx.offlinePriceCorrection.findFirst({
            where: { offlineSaleItemId: item.id, status: 'MENUNGGU_PERSETUJUAN' },
          })
          if (tertunda) {
            throw new Error('Masih ada usul koreksi yang menunggu persetujuan')
          }

          const cek = penilaianUsulKoreksiHarga({
            peran: user.role,
            alasan,
            hargaLama: Number(item.actualSellingPrice),
            hargaBaru,
          })
          if (!cek.valid) throw new Error(cek.alasan || 'Usul koreksi ditolak')

          const dibuat = await tx.offlinePriceCorrection.create({
            data: {
              offlineSaleId: saleId,
              offlineSaleItemId: item.id,
              pengajuId: user.id,
              peranPengaju: user.role,
              hargaLama: Number(item.actualSellingPrice),
              hargaBaru,
              alasan,
              status: 'MENUNGGU_PERSETUJUAN',
            },
          })
          await auditPenjualan({
            client: tx,
            user,
            action: 'USUL_KOREKSI_HARGA_OFFLINE',
            targetId: dibuat.id,
            oldValue: { actualSellingPrice: Number(item.actualSellingPrice), status: 'SELESAI' },
            newValue: { hargaBaru, status: 'MENUNGGU_PERSETUJUAN' },
            reason: alasan,
          })
          await notifikasiAdmins({
            groupKey: `koreksi-offline:usul:${dibuat.id}`,
            message: `Usul koreksi harga penjualan offline menunggu persetujuan Admin Utama (${item.snapshotTitle || 'Buku'}): ${dibuat.hargaLama} → ${dibuat.hargaBaru}. Alasan: ${alasan}`,
            client: tx,
          })
          return { status: 'MENUNGGU_PERSETUJUAN', koreksiId: dibuat.id, hargaBerlaku: dibuat.hargaLama }
        }

        const koreksi = await tx.offlinePriceCorrection.findFirst({
          where: { id: koreksiId || undefined, offlineSaleId: saleId },
          orderBy: { createdAt: 'desc' },
        })
        if (!koreksi) throw new Error('Usul koreksi tidak ditemukan')

        const cek = penilaianPersetujuanKoreksi({
          peran: user.role,
          status: koreksi.status,
          aksi: aksi as 'SETUJUI_KOREKSI' | 'TOLAK_KOREKSI',
          alasan,
        })
        if (!cek.valid) throw new Error(cek.alasan || 'Koreksi tidak dapat diputuskan')

        const item = await tx.offlineSaleItem.findFirst({
          where: { id: koreksi.offlineSaleItemId, offlineSaleId: saleId },
        })
        if (!item) throw new Error('Item penjualan tidak ditemukan')

        const disetujui = aksi === 'SETUJUI_KOREKSI'
        const hargaBerlaku = disetujui ? Number(koreksi.hargaBaru) : Number(koreksi.hargaLama)

        if (disetujui) {
          await tx.offlineSaleItem.update({
            where: { id: item.id },
            data: {
              actualSellingPrice: Number(koreksi.hargaBaru),
              subtotal: Number(item.quantity) * Number(koreksi.hargaBaru),
            },
          })
        }
        await tx.offlinePriceCorrection.update({
          where: { id: koreksi.id },
          data: {
            status: disetujui ? 'DISETUJUI' : 'DITOLAK',
            disetujuiOlehId: user.id,
            disetujuiPada: sekarang,
            alasanKeputusan: disetujui ? alasan || null : alasan,
          },
        })

        await auditPenjualan({
          client: tx,
          user,
          action: disetujui ? 'SETUJUI_KOREKSI_HARGA_OFFLINE' : 'TOLAK_KOREKSI_HARGA_OFFLINE',
          targetId: koreksi.id,
          oldValue: {
            status: koreksi.status,
            actualSellingPrice: Number(item.actualSellingPrice),
          },
          newValue: {
            status: disetujui ? 'DISETUJUI' : 'DITOLAK',
            hargaBerlaku,
            disetujuiPada: sekarang,
          },
          reason: alasan || null,
        })
        // Hasil keputusan hanya untuk Admin Biasa (pengusul/operasional).
        // Admin Utama tidak menerima notifikasi hasil atas tindakannya sendiri.
        await notifikasiAdminBiasa({
          groupKey: `koreksi-offline:keputusan:${koreksi.id}:${sekarang.getTime()}`,
          message: `Koreksi harga penjualan offline ${disetujui ? 'disetujui' : 'ditolak'} Admin Utama. Harga yang berlaku: ${hargaBerlaku}.${alasan ? ` Alasan: ${alasan}` : ''}`,
          pengajuId: koreksi.pengajuId,
          client: tx,
        })

        return {
          status: disetujui ? 'DISETUJUI' : 'DITOLAK',
          koreksiId: koreksi.id,
          hargaBerlaku,
        }
      },
      { maxWait: 20000, timeout: 30000, isolationLevel: 'Serializable' }
    )

    const payload = saringPenjualanUntukPeran({ hasil }, user.role)

    return NextResponse.json({
      success: true,
      pesan:
        hasil.status === 'MENUNGGU_PERSETUJUAN'
          ? 'Usul koreksi dikirim dan menunggu persetujuan Admin Utama. Harga lama tetap berlaku.'
          : hasil.status === 'DISETUJUI'
            ? 'Koreksi harga disetujui dan berlaku sekarang.'
            : 'Usul koreksi ditolak. Harga lama tetap berlaku.',
      ...payload,
    })
  } catch (error: any) {
    console.error('API POST /api/admin/penjualan-offline/[saleId] error:', error)
    return gagal(error?.message || 'Gagal memproses koreksi harga', 409)
  }
}

/**
 * PATCH /api/admin/penjualan-offline/[saleId]
 * Edit transaksi penjualan — khusus Admin Utama dengan konfirmasi Kata Sandi Admin Utama.
 * Mengubah saluran, kuantitas, harga jual aktual per unit, diskon transaksi, dan catatan.
 * Bila item berasal dari buku katalog dan kuantitas berubah, stok disesuaikan atomik di
 * transaksi yang sama; audit append-only tanpa menyimpan kata sandi (GR-02/GR-06/GR-03).
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ saleId: string }> }
) {
  try {
    const user = await getSessionUser(request)
    if (!user) return gagal('Silakan masuk terlebih dahulu', 401)
    if (user.role !== 'ADMIN_UTAMA') {
      return gagal('Hanya Admin Utama yang dapat mengedit transaksi penjualan', 403)
    }

    const { saleId } = await params
    const body = await request.json().catch(() => null)
    if (!body) return gagal('Data edit penjualan tidak valid', 400)

    const adminPassword = body?.adminPassword
    if (!adminPassword) return gagal('Kata Sandi Admin Utama wajib diisi', 400)
    const sah = await verifikasiPasswordAdminUtama(user.id, adminPassword)
    if (!sah) return gagal('Kata Sandi Admin Utama salah', 403)

    const cek = validasiEditPenjualan({
      saluran: body.saluran,
      quantity: body.quantity,
      actualSellingPrice: body.actualSellingPrice,
      diskonTipe: body.diskonTipe,
      diskonNilai: body.diskonNilai,
      catatan: body.catatan,
      buyerUserId: body.buyerUserId,
    })
    if (!cek.valid) return gagal(cek.alasan || 'Data edit penjualan tidak valid', 400)
    const data = cek
    const itemId = String(body.itemId || '').trim()

    const hasil = await prisma().$transaction(
      async (tx: any) => {
        const terkunci = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "OfflineSale" WHERE id = ${saleId} FOR UPDATE
        `
        if (terkunci.length === 0) throw galat('Penjualan tidak ditemukan', 404)

        const sale = await tx.offlineSale.findUnique({ where: { id: saleId } })
        if (!sale) throw galat('Penjualan tidak ditemukan', 404)
        if (sale.status !== 'SELESAI') {
          throw galat('Penjualan tidak dapat diedit', 409)
        }

        const item = itemId
          ? await tx.offlineSaleItem.findFirst({
              where: { id: itemId, offlineSaleId: saleId },
            })
          : await tx.offlineSaleItem.findFirst({
              where: { offlineSaleId: saleId },
              orderBy: { id: 'asc' },
            })
        if (!item) throw galat('Item penjualan tidak ditemukan', 404)

        if (data.buyerUserId) {
          const pembeli = await tx.user.findFirst({
            where: { id: data.buyerUserId, isActive: true, role: { not: 'ADMIN_UTAMA' } },
            select: { id: true },
          })
          if (!pembeli) {
            throw galat(
              'Pembeli terdaftar tidak ditemukan, tidak aktif, atau bukan akun pembeli',
              400
            )
          }
        }

        const bookId = String(item.bookId || '').trim()
        const quantityLama = Number(item.quantity)
        let hargaNormal = Math.max(0, Number(item.hargaNormal || 0))
        let costPrice = Number(item.costPrice || 0)
        let penyesuaianStok: {
          bookId: string
          selisih: number
          stokSebelum: number
          stokSesudah: number
        } | null = null

        if (bookId) {
          const bukuTerkunci = await tx.$queryRaw<Array<{ id: string }>>`
            SELECT id FROM "Book" WHERE id = ${bookId} FOR UPDATE
          `
          if (bukuTerkunci.length === 0) {
            throw galat('Buku terkait penjualan tidak ditemukan', 409)
          }
          const buku = await tx.book.findUnique({ where: { id: bookId } })
          if (!buku) throw galat('Buku terkait penjualan tidak ditemukan', 409)

          const cekStok = hitungPenyesuaianStokEdit({
            stokTotal: Number(buku.stockTotal),
            stokReserved: Number(buku.stockReserved),
            kuantitasLama: quantityLama,
            kuantitasBaru: data.quantity,
            judul: buku.title,
          })
          if (!cekStok.valid) {
            throw galat(cekStok.alasan || 'Stok buku tidak mencukupi', 409)
          }

          if (cekStok.selisih !== 0) {
            await tx.book.update({
              where: { id: bookId },
              data: {
                stockTotal: cekStok.stokTotalBaru,
                status: statusBukuOtomatis(buku.status, cekStok.stokTotalBaru),
              },
            })
            await tx.stockMovement.create({
              data: {
                bookId,
                type: cekStok.selisih > 0 ? 'KELUAR' : 'MASUK',
                quantity: Math.abs(cekStok.selisih),
                reason: `Edit penjualan ${saleId} (kuantitas ${quantityLama} → ${data.quantity})`,
                createdBy: user.id,
              },
            })
            penyesuaianStok = {
              bookId,
              selisih: cekStok.selisih,
              stokSebelum: Number(buku.stockTotal),
              stokSesudah: cekStok.stokTotalBaru,
            }
          }

          hargaNormal =
            hargaNormal > 0 ? hargaNormal : Math.max(0, Number(buku.sellingPrice || 0))
          costPrice = costPrice > 0 ? costPrice : Number(buku.costPrice || 0)
        } else {
          // Item manual non-katalog: tidak menyentuh stok dan tanpa modal.
          hargaNormal = data.actualSellingPrice
          costPrice = 0
        }

        const nominalDiskon = Math.max(0, hargaNormal - data.actualSellingPrice)
        const hargaFinal = data.actualSellingPrice
        const subtotal = data.quantity * hargaFinal

        await tx.offlineSaleItem.update({
          where: { id: item.id },
          data: {
            quantity: data.quantity,
            actualSellingPrice: data.actualSellingPrice,
            hargaNormal,
            nominalDiskon,
            hargaFinal,
            costPrice,
            subtotal,
          },
        })

        const semuaItem = await tx.offlineSaleItem.findMany({
          where: { offlineSaleId: saleId },
        })
        const totalSebelumDiskon = semuaItem.reduce(
          (jumlah: number, i: any) =>
            jumlah +
            Number(i.quantity) * Number(i.hargaFinal || i.actualSellingPrice),
          0
        )
        const diskonTransaksi = hitungDiskonTransaksi(
          totalSebelumDiskon,
          data.diskonTipe,
          data.diskonNilai
        )

        const saleBaru = await tx.offlineSale.update({
          where: { id: saleId },
          data: {
            saluran: data.saluran,
            buyerUserId: data.buyerUserId,
            catatan: data.catatan,
            diskonTipe: diskonTransaksi.tipe,
            diskonNilai: diskonTransaksi.nilai,
            nominalDiskonTransaksi: diskonTransaksi.nominalDiskon,
            totalSebelumDiskon,
            totalAkhir: diskonTransaksi.totalAkhir,
          },
        })

        await auditPenjualan({
          client: tx,
          user,
          action:
            data.saluran === 'ONLINE' ? 'EDIT_PENJUALAN_ONLINE' : 'EDIT_PENJUALAN_OFFLINE',
          targetId: saleId,
          oldValue: {
            saluran: sale.saluran,
            buyerUserId: sale.buyerUserId ?? null,
            catatan: sale.catatan,
            itemId: item.id,
            quantity: quantityLama,
            actualSellingPrice: Number(item.actualSellingPrice),
            diskonTipe: sale.diskonTipe,
            diskonNilai: sale.diskonNilai,
            totalAkhir: sale.totalAkhir,
          },
          newValue: {
            saluran: data.saluran,
            buyerUserId: data.buyerUserId,
            catatan: data.catatan,
            itemId: item.id,
            quantity: data.quantity,
            actualSellingPrice: data.actualSellingPrice,
            diskonTipe: diskonTransaksi.tipe,
            diskonNilai: diskonTransaksi.nilai,
            totalAkhir: diskonTransaksi.totalAkhir,
            stokBerubah: penyesuaianStok?.selisih ?? 0,
          },
          reason: data.catatan || 'Edit transaksi oleh Admin Utama',
        })

        return { saleBaru, semuaItem, penyesuaianStok }
      },
      { maxWait: 20000, timeout: 30000, isolationLevel: 'Serializable' }
    )

    const payload = saringPenjualanUntukPeran(
      {
        penjualan: {
          ...hasil.saleBaru,
          soldAt: new Date(hasil.saleBaru.soldAt).toISOString(),
        },
        items: hasil.semuaItem,
        penyesuaianStok: hasil.penyesuaianStok,
      },
      user.role
    )

    return NextResponse.json({
      success: true,
      pesan: 'Transaksi penjualan berhasil diperbarui.',
      ...payload,
    })
  } catch (error: any) {
    console.error('API PATCH /api/admin/penjualan-offline/[saleId] error:', error)
    return gagal(error?.message || 'Gagal mengedit penjualan', Number(error?.status) || 409)
  }
}
