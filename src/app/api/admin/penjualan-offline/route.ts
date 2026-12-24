// src/app/api/admin/penjualan-offline/route.ts
// Pencatatan penjualan gabungan: booth CFD (Offline) maupun Online (Tahap 11, FR-OFF-001, BR-012).
// Admin Biasa & Admin Utama boleh mencatat; modal/laba tidak pernah dikirim ke Admin Biasa (GR-03).

import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/auth'
import prisma from '@/lib/prisma'
import {
  auditPenjualan,
  catatPenjualanOffline,
  daftarBukuPenjualan,
  ringkasanPemasukanPenjualan,
  saringPenjualanUntukPeran,
} from '@/lib/penjualanServer'
import {
  bolehLihatModalLaba,
  normalisasiFilterSaluran,
  pendapatanPenjualanOffline,
  validasiSaluranPenjualan,
  validasiTanggalPembelian,
} from '@/lib/penjualanOffline'

function gagal(pesan: string, status: number) {
  return NextResponse.json({ error: pesan }, { status })
}

async function izinAdmin(request: Request) {
  const user = await getSessionUser(request)
  if (!user) return { user: null, respons: gagal('Silakan masuk terlebih dahulu', 401) }
  if (user.role !== 'ADMIN_BIASA' && user.role !== 'ADMIN_UTAMA') {
    return { user: null, respons: gagal('Akses ditolak', 403) }
  }
  return { user, respons: null }
}

const PILIHAN_SALE = {
  id: true,
  soldAt: true,
  status: true,
  saluran: true,
  catatan: true,
  recordedById: true,
  buyerUserId: true,
  idempotencyKey: true,
  diskonTipe: true,
  diskonNilai: true,
  totalSebelumDiskon: true,
  nominalDiskonTransaksi: true,
  totalAkhir: true,
}

const PILIHAN_ITEM = {
  id: true,
  offlineSaleId: true,
  bookId: true,
  quantity: true,
  actualSellingPrice: true,
  costPrice: true,
  snapshotTitle: true,
  snapshotCode: true,
  subtotal: true,
  hargaNormal: true,
  nominalDiskon: true,
  hargaFinal: true,
}

export async function GET(request: Request) {
  try {
    const { user, respons } = await izinAdmin(request)
    if (respons || !user) return respons
    const db = prisma()
    const filterSaluran = normalisasiFilterSaluran(
      new URL(request.url).searchParams.get('saluran')
    )

    const [sales, koreksi, daftarBuku, ringkasanPemasukan] = await Promise.all([
      db.offlineSale.findMany({
        where: filterSaluran === 'SEMUA' ? undefined : { saluran: filterSaluran },
        orderBy: { soldAt: 'desc' },
        take: 50,
        select: PILIHAN_SALE,
      }),
      db.offlinePriceCorrection.findMany({
        where: { status: 'MENUNGGU_PERSETUJUAN' },
        orderBy: { createdAt: 'asc' },
        take: 50,
        select: {
          id: true,
          offlineSaleId: true,
          offlineSaleItemId: true,
          pengajuId: true,
          peranPengaju: true,
          hargaLama: true,
          hargaBaru: true,
          alasan: true,
          status: true,
          createdAt: true,
        },
      }),
      daftarBukuPenjualan(db),
      ringkasanPemasukanPenjualan(db),
    ])

    const saleIds = (sales as Array<any>).map((s) => s.id)
    const items = saleIds.length
      ? await db.offlineSaleItem.findMany({
          where: { offlineSaleId: { in: saleIds } },
          select: PILIHAN_ITEM,
        })
      : []

    const buyerIds = [
      ...new Set(
        (sales as Array<any>)
          .map((s) => String(s.buyerUserId || '').trim())
          .filter((id) => id !== '')
      ),
    ]
    const pembeliRows = buyerIds.length
      ? await db.user.findMany({
          where: { id: { in: buyerIds } },
          select: { id: true, name: true, email: true },
        })
      : []
    const petaPembeli = new Map<string, { id: string; name: string; email: string }>(
      (pembeliRows as Array<any>).map((u) => [
        String(u.id),
        {
          id: String(u.id),
          name: String(u.name ?? '').trim() || 'Tanpa nama',
          email: String(u.email ?? '').trim(),
        },
      ])
    )

    const daftar = (sales as Array<any>).map((s) => {
      const itemSale = (items as Array<any>).filter((i) => i.offlineSaleId === s.id)
      const pendapatan = pendapatanPenjualanOffline(
        s,
        itemSale.reduce(
          (jumlah, i) => jumlah + Number(i.subtotal || i.quantity * i.actualSellingPrice),
          0
        )
      )
      // Item katalog atau item buku yang sudah dihapus (bookId null, modal snapshot
      // tetap tersimpan) ikut dihitung laba; item manual (bookId '') tidak.
      const itemKatalog = itemSale.filter(
        (i) => i.bookId === null || i.bookId === undefined || String(i.bookId) !== ''
      )
      const labaHistoris =
        itemKatalog.length > 0
          ? itemKatalog.reduce(
              (jumlah, i) =>
                jumlah +
                Number(i.quantity) * (Number(i.actualSellingPrice) - Number(i.costPrice)),
              0
            ) - Number(s.nominalDiskonTransaksi || 0)
          : 0
      return {
        ...s,
        soldAt: new Date(s.soldAt).toISOString(),
        pembeli: s.buyerUserId ? petaPembeli.get(String(s.buyerUserId)) ?? null : null,
        items: itemSale,
        pendapatan,
        unit: itemSale.reduce((jumlah, i) => jumlah + Number(i.quantity), 0),
        labaHistoris,
      }
    })

    return NextResponse.json(
      saringPenjualanUntukPeran(
        {
          daftar,
          koreksiMenunggu: koreksi.map((k: any) => ({
            ...k,
            createdAt: new Date(k.createdAt).toISOString(),
          })),
          daftarBuku,
          filterSaluran,
          ringkasanPemasukan,
          hakAkses: {
            bisaMencatat: true,
            bisaLihatKeuangan: bolehLihatModalLaba(user.role),
          },
        },
        user.role
      )
    )
  } catch (error: any) {
    console.error('API GET /api/admin/penjualan-offline error:', error)
    return gagal(error?.message || 'Gagal memuat penjualan', 500)
  }
}

export async function POST(request: Request) {
  let peranPengguna: string | null = null
  try {
    const { user, respons } = await izinAdmin(request)
    if (respons || !user) return respons
    peranPengguna = user.role

    const body = await request.json().catch(() => null)
    if (!body) return gagal('Data penjualan tidak valid', 400)

    const cekSaluran = validasiSaluranPenjualan(body.saluran)
    if (!cekSaluran.valid) {
      return gagal(cekSaluran.pesan || 'Saluran penjualan tidak valid', 400)
    }
    const saluran = cekSaluran.saluran

    const items = Array.isArray(body.items) ? body.items : []
    if (items.length === 0) return gagal('Minimal satu buku atau judul manual harus dicatat', 400)
    if (items.length > 20) return gagal('Maksimal 20 judul per transaksi', 400)

    const catatan = String(body.catatan || '').trim().slice(0, 500) || null
    const cekTanggal = validasiTanggalPembelian(body.soldAt)
    if (!cekTanggal.valid) {
      return gagal(cekTanggal.alasan || 'Tanggal pembelian tidak valid', 400)
    }
    const soldAt = cekTanggal.tanggal ?? new Date()
    const diskonTipeMentah = String(body.diskonTipe || '').trim().toUpperCase()
    if (diskonTipeMentah === 'PERSEN') {
      return gagal('Diskon persen sudah tidak didukung. Gunakan diskon nominal (Rp).', 400)
    }
    if (diskonTipeMentah && diskonTipeMentah !== 'NOMINAL') {
      return gagal('Jenis diskon transaksi tidak valid', 400)
    }
    const diskonTipe = diskonTipeMentah || null
    const diskonNilai = Number(body.diskonNilai || 0)
    if (diskonTipe && (!Number.isFinite(diskonNilai) || diskonNilai <= 0)) {
      return gagal('Nilai diskon transaksi harus lebih dari 0', 400)
    }
    if (diskonTipe && !Number.isInteger(diskonNilai)) {
      return gagal('Nilai diskon transaksi harus bilangan bulat', 400)
    }
    const buyerMentah = typeof body.buyerUserId === 'string' ? body.buyerUserId.trim() : ''
    if (buyerMentah.length > 100) return gagal('Data pembeli tidak valid', 400)
    const buyerUserId = buyerMentah || null
    if (buyerUserId) {
      const pembeli = await prisma().user.findFirst({
        where: { id: buyerUserId, isActive: true, role: { not: 'ADMIN_UTAMA' } },
        select: { id: true },
      })
      if (!pembeli) {
        return gagal('Pembeli terdaftar tidak ditemukan, tidak aktif, atau bukan akun pembeli', 400)
      }
    }
    const idempotencyKey = String(body.idempotencyKey || '').trim()
    if (idempotencyKey.length < 8 || idempotencyKey.length > 100) {
      return gagal('Kunci idempotensi wajib diisi (minimal 8 karakter)', 400)
    }

    const itemsBersih = items.map((item: any) => ({
      bookId: String(item.bookId || '').trim(),
      manualTitle: String(item.manualTitle || '').trim().slice(0, 200) || null,
      quantity: Number(item.quantity),
      actualSellingPrice: Number(item.actualSellingPrice),
    }))

    const judulManualKurang = itemsBersih.some(
      (item: { bookId: string; manualTitle: string | null }) =>
        item.bookId === '' && String(item.manualTitle || '').length < 2
    )
    if (judulManualKurang) {
      return gagal('Judul buku manual wajib diisi minimal 2 karakter', 400)
    }

    const hasil = await prisma().$transaction(
      async (tx: any) => {
        const ditulis = await catatPenjualanOffline({
          client: tx,
          user,
          items: itemsBersih,
          saluran,
          catatan,
          diskonTipe,
          diskonNilai,
          buyerUserId,
          idempotencyKey,
          sekarang: soldAt,
        })

        if (!ditulis.sudahAda) {
          const nominal = ditulis.items.reduce(
            (jumlah: number, i: any) => jumlah + Number(i.subtotal || 0),
            0
          )
          await auditPenjualan({
            client: tx,
            user,
            action:
              saluran === 'ONLINE' ? 'CATAT_PENJUALAN_ONLINE' : 'CATAT_PENJUALAN_OFFLINE',
            targetId: ditulis.penjualan.id,
            oldValue: {},
            newValue: {
              status: 'SELESAI',
              saluran,
              buyerUserId,
              nominal,
              unit: ditulis.items.reduce(
                (jumlah: number, i: any) => jumlah + Number(i.quantity || 0),
                0
              ),
              soldAt: soldAt.toISOString(),
              jumlahKeranjangTerdampak: ditulis.penyesuaian.length,
            },
            reason: catatan,
          })
        }
        return ditulis
      },
      { maxWait: 20000, timeout: 30000, isolationLevel: 'Serializable' }
    )

    const payload = saringPenjualanUntukPeran(
      {
        penjualan: {
          ...hasil.penjualan,
          soldAt: new Date(hasil.penjualan.soldAt).toISOString(),
        },
        items: hasil.items,
        penyesuaianKeranjang: hasil.penyesuaian,
      },
      user.role
    )

    return NextResponse.json(
      {
        success: true,
        pesan: hasil.sudahAda
          ? 'Transaksi ini sudah dicatat sebelumnya. Data yang sama dikembalikan.'
          : hasil.penyesuaian.length > 0
            ? `Penjualan berhasil dicatat. ${hasil.penyesuaian.length} item keranjang disesuaikan dan perlu tinjau ulang Customer.`
            : 'Penjualan berhasil dicatat.',
        ...payload,
      },
      { status: hasil.sudahAda ? 200 : 201 }
    )
  } catch (error: any) {
    if (error?.code === 'P2002') {
      try {
        const body = await request.json().catch(() => null)
        const kunci = String(body?.idempotencyKey || '').trim()
        const lama = kunci
          ? await prisma().offlineSale.findUnique({ where: { idempotencyKey: kunci } })
          : null
        if (lama) {
          const itemLama = await prisma().offlineSaleItem.findMany({
            where: { offlineSaleId: lama.id },
          })
          return NextResponse.json(
            saringPenjualanUntukPeran(
              {
                success: true,
                pesan: 'Transaksi ini sudah dicatat sebelumnya. Data yang sama dikembalikan.',
                penjualan: {
                  ...lama,
                  soldAt: new Date(lama.soldAt).toISOString(),
                },
                items: itemLama,
                penyesuaianKeranjang: [],
              },
              peranPengguna
            )
          )
        }
      } catch {
        // jatuh ke respons gagal umum
      }
    }
    console.error('API POST /api/admin/penjualan-offline error:', error)
    return gagal(error?.message || 'Gagal mencatat penjualan', 409)
  }
}
