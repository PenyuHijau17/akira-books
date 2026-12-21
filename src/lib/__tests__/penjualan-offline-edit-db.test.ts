import { afterAll, describe, expect, it, vi } from 'vitest'

const sesi = vi.hoisted(() => ({
  id: '',
  role: 'ADMIN_UTAMA' as string,
}))

vi.mock('@/lib/auth', async (importOriginal) => {
  const asli = await importOriginal<typeof import('@/lib/auth')>()
  return {
    ...asli,
    getSessionUser: async () =>
      sesi.id
        ? {
            id: sesi.id,
            email: 'uji-edit@example.test',
            name: 'Uji Edit Penjualan',
            whatsapp: null,
            role: sesi.role,
            isActive: true,
          }
        : null,
  }
})

vi.mock('@/lib/verifikasiPasswordAdmin', () => ({
  verifikasiPasswordAdminUtama: async (_adminId: string, adminPassword: unknown) =>
    String(adminPassword) === 'SandiUtama!23',
}))

import prisma from '@/lib/prisma'
import {
  catatPenjualanOffline,
  ringkasanLaporanKeuangan,
  ringkasanPemasukanPenjualan,
} from '@/lib/penjualanServer'
import { parsePeriodeLaporan } from '@/lib/penjualanOffline'
import { GET, PATCH } from '@/app/api/admin/penjualan-offline/[saleId]/route'

const SANDI_BENAR = 'SandiUtama!23'

function param(saleId: string) {
  return { params: Promise.resolve({ saleId }) }
}

async function kirimPatch(
  saleId: string,
  body: Record<string, unknown>,
  opsi: { peran?: string; userId?: string } = {}
) {
  sesi.role = opsi.peran ?? 'ADMIN_UTAMA'
  sesi.id = opsi.userId ?? ''
  const respons = await PATCH(
    new Request(`http://localhost/api/admin/penjualan-offline/${saleId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
    param(saleId)
  )
  return { status: respons.status, isi: await respons.json() }
}

async function kirimGet(saleId: string, peran: string, userId: string) {
  sesi.role = peran
  sesi.id = userId
  const respons = await GET(
    new Request(`http://localhost/api/admin/penjualan-offline/${saleId}`),
    param(saleId)
  )
  return { status: respons.status, isi: await respons.json() }
}

describe('Edit Transaksi penjualan — khusus Admin Utama + konfirmasi kata sandi (database nyata)', () => {
  const unik = Date.now().toString(36)
  const userIds: string[] = []
  const saleIds: string[] = []
  const bookIds: string[] = []
  const categoryIds: string[] = []

  afterAll(async () => {
    const db = prisma()
    if (saleIds.length > 0) {
      await db.stockMovement
        .deleteMany({ where: { reason: { contains: saleIds[0] } } })
        .catch(() => undefined)
      await db.stockMovement
        .deleteMany({ where: { bookId: { in: bookIds } } })
        .catch(() => undefined)
      await db.offlineSaleItem
        .deleteMany({ where: { offlineSaleId: { in: saleIds } } })
        .catch(() => undefined)
      await db.offlinePriceCorrection
        .deleteMany({ where: { offlineSaleId: { in: saleIds } } })
        .catch(() => undefined)
      await db.offlineSale
        .deleteMany({ where: { id: { in: saleIds } } })
        .catch(() => undefined)
    }
    // AdminAuditLog sengaja tidak dihapus: GR-06 append-only.
    await db.book.deleteMany({ where: { id: { in: bookIds } } }).catch(() => undefined)
    await db.category
      .deleteMany({ where: { id: { in: categoryIds } } })
      .catch(() => undefined)
    await db.user.deleteMany({ where: { id: { in: userIds } } }).catch(() => undefined)
  })

  it('menolak non-Admin Utama/sandi salah, menyesuaikan stok atomik, audit append-only, dan laporan ikut berubah', async () => {
    const db = prisma()
    const adminBiasa = await db.user.create({
      data: {
        email: `biasa-edit12-${unik}@example.test`,
        passwordHash: 'x',
        name: 'Admin Biasa Edit',
        role: 'ADMIN_BIASA',
      },
    })
    const adminUtama = await db.user.create({
      data: {
        email: `utama-edit12-${unik}@example.test`,
        passwordHash: 'x',
        name: 'Admin Utama Edit',
        role: 'ADMIN_UTAMA',
      },
    })
    userIds.push(adminBiasa.id, adminUtama.id)
    const kategori = await db.category.create({ data: { name: `Edit12-${unik}` } })
    categoryIds.push(kategori.id)
    const buku = await db.book.create({
      data: {
        code: `EDT12-${unik}`,
        title: 'Buku Uji Edit Transaksi',
        author: 'Uji',
        publisher: 'Uji',
        publishYear: 2026,
        sellingPrice: 70000,
        costPrice: 30000,
        stockTotal: 5,
        stockReserved: 0,
        status: 'TERSEDIA',
        categoryId: kategori.id,
      },
    })
    bookIds.push(buku.id)

    const sekarang = new Date()
    const hariWIB = sekarang.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })

    const awal = await db.$transaction(
      async (tx: any) =>
        catatPenjualanOffline({
          client: tx,
          user: { id: adminBiasa.id, role: 'ADMIN_BIASA' },
          items: [{ bookId: buku.id, quantity: 2, actualSellingPrice: 70000 }],
          saluran: 'OFFLINE',
          catatan: 'Catatan awal',
          sekarang,
        }),
      { maxWait: 20000, timeout: 30000, isolationLevel: 'Serializable' }
    )
    const saleId = awal.penjualan.id
    const itemId = awal.items[0].id
    saleIds.push(saleId)

    expect((await db.book.findUnique({ where: { id: buku.id } }))?.stockTotal).toBe(3)

    const periode = parsePeriodeLaporan('harian', hariWIB, sekarang)
    const laporanAwal = await ringkasanLaporanKeuangan(db, periode)
    const pemasukanAwal = await ringkasanPemasukanPenjualan(db)

    const bodyDasar = {
      adminPassword: SANDI_BENAR,
      saluran: 'ONLINE',
      itemId,
      quantity: 3,
      actualSellingPrice: 65000,
      diskonTipe: 'NOMINAL',
      diskonNilai: 10000,
      catatan: 'Koreksi nota lapak',
    }

    // 1) Tanpa sesi → 401.
    const tanpaSesi = await kirimPatch(saleId, bodyDasar, {
      peran: 'ADMIN_UTAMA',
      userId: '',
    })
    expect(tanpaSesi.status).toBe(401)

    // 2) Admin Biasa ditolak 403 (GR-02), termasuk saat kata sandi benar.
    const adminBiasaDitolak = await kirimPatch(saleId, bodyDasar, {
      peran: 'ADMIN_BIASA',
      userId: adminBiasa.id,
    })
    expect(adminBiasaDitolak.status).toBe(403)
    expect(adminBiasaDitolak.isi.error).toContain('Admin Utama')
    expect(adminBiasaDitolak.isi.penjualan).toBeUndefined()

    // 3) Admin Utama dengan kata sandi salah ditolak 403.
    const sandiSalah = await kirimPatch(
      saleId,
      { ...bodyDasar, adminPassword: 'sandi-keliru' },
      { peran: 'ADMIN_UTAMA', userId: adminUtama.id }
    )
    expect(sandiSalah.status).toBe(403)
    expect(sandiSalah.isi.error).toContain('Kata Sandi Admin Utama salah')

    // 4) Kata sandi wajib diisi → 400.
    const sandiKosong = await kirimPatch(
      saleId,
      { ...bodyDasar, adminPassword: '' },
      { peran: 'ADMIN_UTAMA', userId: adminUtama.id }
    )
    expect(sandiKosong.status).toBe(400)
    expect(sandiKosong.isi.error).toContain('Kata Sandi Admin Utama wajib diisi')

    // 5) Validasi input → 400.
    const kuantitasNol = await kirimPatch(
      saleId,
      { ...bodyDasar, quantity: 0 },
      { peran: 'ADMIN_UTAMA', userId: adminUtama.id }
    )
    expect(kuantitasNol.status).toBe(400)

    // 6) Stok tidak mencukupi untuk kenaikan kuantitas → 409, data tidak berubah.
    const stokKurang = await kirimPatch(
      saleId,
      { ...bodyDasar, quantity: 50 },
      { peran: 'ADMIN_UTAMA', userId: adminUtama.id }
    )
    expect(stokKurang.status).toBe(409)
    expect(stokKurang.isi.error).toContain('tidak mencukupi')
    expect((await db.book.findUnique({ where: { id: buku.id } }))?.stockTotal).toBe(3)
    const itemSebelumSukses = await db.offlineSaleItem.findUnique({ where: { id: itemId } })
    expect(itemSebelumSukses?.quantity).toBe(2)
    const saleSebelumSukses = await db.offlineSale.findUnique({ where: { id: saleId } })
    expect(saleSebelumSukses?.saluran).toBe('OFFLINE')

    // 7) Penjualan tak dikenal → 404.
    const tidakAda = await kirimPatch(
      '00000000-0000-4000-8000-000000000000',
      bodyDasar,
      { peran: 'ADMIN_UTAMA', userId: adminUtama.id }
    )
    expect(tidakAda.status).toBe(404)

    // 7b) Admin Utama tidak dapat dipilih sebagai pembeli transaksi.
    const pembeliAdminUtama = await kirimPatch(
      saleId,
      { ...bodyDasar, buyerUserId: adminUtama.id },
      { peran: 'ADMIN_UTAMA', userId: adminUtama.id }
    )
    expect(pembeliAdminUtama.status).toBe(400)
    expect(pembeliAdminUtama.isi.error).toContain('bukan akun pembeli')
    expect(
      (await db.offlineSale.findUnique({ where: { id: saleId } }))?.buyerUserId
    ).toBeNull()

    // 8) GR-03: detail untuk Admin Biasa tidak memuat laba/modal.
    const detailBiasa = await kirimGet(saleId, 'ADMIN_BIASA', adminBiasa.id)
    expect(detailBiasa.status).toBe(200)
    const teksBiasa = JSON.stringify(detailBiasa.isi)
    expect(teksBiasa).not.toContain('labaHistoris')
    expect(teksBiasa).not.toContain('costPrice')

    // 9) Edit sukses oleh Admin Utama dengan kata sandi benar.
    const sukses = await kirimPatch(saleId, bodyDasar, {
      peran: 'ADMIN_UTAMA',
      userId: adminUtama.id,
    })
    expect(sukses.status).toBe(200)
    expect(sukses.isi.success).toBe(true)
    expect(sukses.isi.penjualan).toMatchObject({
      id: saleId,
      saluran: 'ONLINE',
      catatan: 'Koreksi nota lapak',
      diskonTipe: 'NOMINAL',
      diskonNilai: 10000,
      totalSebelumDiskon: 195000,
      nominalDiskonTransaksi: 10000,
      totalAkhir: 185000,
    })
    expect(sukses.isi.items[0]).toMatchObject({
      id: itemId,
      quantity: 3,
      actualSellingPrice: 65000,
      hargaNormal: 70000,
      nominalDiskon: 5000,
      hargaFinal: 65000,
      costPrice: 30000,
      subtotal: 195000,
    })
    expect(sukses.isi.penyesuaianStok).toMatchObject({
      bookId: buku.id,
      selisih: 1,
      stokSebelum: 3,
      stokSesudah: 2,
    })

    // Stok katalog berkurang 1 (kuantitas 2 → 3) dalam transaksi yang sama.
    const bukuSetelahNaik = await db.book.findUnique({ where: { id: buku.id } })
    expect(bukuSetelahNaik?.stockTotal).toBe(2)
    expect(bukuSetelahNaik?.status).toBe('TERSEDIA')
    const movementNaik = await db.stockMovement.findFirst({
      where: { bookId: buku.id, reason: { contains: `Edit penjualan ${saleId}` } },
    })
    expect(movementNaik).toMatchObject({ type: 'KELUAR', quantity: 1, createdBy: adminUtama.id })

    // Audit append-only (GR-06) dan tidak pernah menyimpan kata sandi.
    const auditEdit = await db.adminAuditLog.findMany({
      where: { targetId: saleId },
    })
    expect(auditEdit).toHaveLength(1)
    expect(auditEdit[0]).toMatchObject({
      action: 'EDIT_PENJUALAN_ONLINE',
      actorId: adminUtama.id,
      actorRoleSnapshot: 'ADMIN_UTAMA',
      targetEntity: 'OfflineSale',
    })
    expect(JSON.stringify(auditEdit[0])).not.toContain(SANDI_BENAR)
    expect(auditEdit[0].oldValue).toMatchObject({
      saluran: 'OFFLINE',
      quantity: 2,
      totalAkhir: 140000,
    })
    expect(auditEdit[0].newValue).toMatchObject({
      saluran: 'ONLINE',
      quantity: 3,
      actualSellingPrice: 65000,
      totalAkhir: 185000,
      stokBerubah: 1,
    })

    // Laporan keuangan & ringkasan pemasukan ikut terbarui dari DB.
    const laporanSetelah = await ringkasanLaporanKeuangan(db, periode)
    expect(laporanSetelah.ringkasan.penjualanOffline).toBe(
      laporanAwal.ringkasan.penjualanOffline - 140000
    )
    expect(laporanSetelah.ringkasan.penjualanOnline).toBe(
      laporanAwal.ringkasan.penjualanOnline + 185000
    )
    expect(laporanSetelah.laba.historisOffline).toBe(laporanAwal.laba.historisOffline - 80000)
    expect(laporanSetelah.laba.historisOnline).toBe(laporanAwal.laba.historisOnline + 95000)
    expect(laporanSetelah.ringkasan.unitOffline).toBe(laporanAwal.ringkasan.unitOffline - 2)
    expect(laporanSetelah.ringkasan.unitOnline).toBe(laporanAwal.ringkasan.unitOnline + 3)

    const pemasukanSetelah = await ringkasanPemasukanPenjualan(db)
    expect(pemasukanSetelah.offline).toBe(pemasukanAwal.offline - 140000)
    expect(pemasukanSetelah.online).toBe(pemasukanAwal.online + 185000)
    expect(pemasukanSetelah.semua).toBe(pemasukanAwal.semua + 45000)

    // 10) Kuantitas turun mengembalikan stok dan menghapus diskon transaksi.
    const turun = await kirimPatch(
      saleId,
      {
        adminPassword: SANDI_BENAR,
        saluran: 'OFFLINE',
        itemId,
        quantity: 1,
        actualSellingPrice: 65000,
        diskonTipe: null,
        diskonNilai: 0,
        catatan: 'Hanya 1 eksemplar terjual',
      },
      { peran: 'ADMIN_UTAMA', userId: adminUtama.id }
    )
    expect(turun.status).toBe(200)
    expect(turun.isi.penjualan).toMatchObject({
      saluran: 'OFFLINE',
      diskonTipe: null,
      diskonNilai: 0,
      nominalDiskonTransaksi: 0,
      totalSebelumDiskon: 65000,
      totalAkhir: 65000,
    })
    expect(turun.isi.items[0]).toMatchObject({ quantity: 1, subtotal: 65000 })
    expect(turun.isi.penyesuaianStok).toMatchObject({
      bookId: buku.id,
      selisih: -2,
      stokSebelum: 2,
      stokSesudah: 4,
    })
    const bukuSetelahTurun = await db.book.findUnique({ where: { id: buku.id } })
    expect(bukuSetelahTurun?.stockTotal).toBe(4)
    const movements = await db.stockMovement.findMany({
      where: { bookId: buku.id, reason: { contains: saleId } },
      orderBy: { createdAt: 'asc' },
    })
    expect(movements.map((m) => [m.type, m.quantity])).toEqual(
      expect.arrayContaining([
        ['KELUAR', 1],
        ['MASUK', 2],
      ])
    )
    expect(await db.adminAuditLog.count({ where: { targetId: saleId } })).toBe(2)
  }, 90000)

  it('item manual non-katalog dapat diedit tanpa menyentuh stok dan tanpa modal', async () => {
    const db = prisma()
    const adminUtama = await db.user.create({
      data: {
        email: `utama-manual12-${unik}@example.test`,
        passwordHash: 'x',
        name: 'Admin Utama Edit Manual',
        role: 'ADMIN_UTAMA',
      },
    })
    userIds.push(adminUtama.id)

    const manual = await db.$transaction(
      async (tx: any) =>
        catatPenjualanOffline({
          client: tx,
          user: { id: adminUtama.id, role: 'ADMIN_UTAMA' },
          items: [
            {
              bookId: '',
              manualTitle: 'Buku Catatan Komunitas',
              quantity: 1,
              actualSellingPrice: 25000,
            },
          ],
          saluran: 'OFFLINE',
          sekarang: new Date(),
        }),
      { maxWait: 20000, timeout: 30000, isolationLevel: 'Serializable' }
    )
    const saleId = manual.penjualan.id
    const itemId = manual.items[0].id
    saleIds.push(saleId)

    const hasil = await kirimPatch(
      saleId,
      {
        adminPassword: SANDI_BENAR,
        saluran: 'ONLINE',
        itemId,
        quantity: 3,
        actualSellingPrice: 30000,
        diskonTipe: 'NOMINAL',
        diskonNilai: 5000,
        catatan: 'Edit item manual',
      },
      { peran: 'ADMIN_UTAMA', userId: adminUtama.id }
    )
    expect(hasil.status).toBe(200)
    expect(hasil.isi.penyesuaianStok).toBeNull()
    expect(hasil.isi.items[0]).toMatchObject({
      bookId: '',
      snapshotTitle: 'Buku Catatan Komunitas',
      quantity: 3,
      actualSellingPrice: 30000,
      hargaNormal: 30000,
      nominalDiskon: 0,
      hargaFinal: 30000,
      costPrice: 0,
      subtotal: 90000,
    })
    expect(hasil.isi.penjualan).toMatchObject({
      saluran: 'ONLINE',
      totalSebelumDiskon: 90000,
      nominalDiskonTransaksi: 5000,
      totalAkhir: 85000,
    })
    // Tidak ada StockMovement untuk item manual.
    expect(
      await db.stockMovement.count({ where: { reason: { contains: saleId } } })
    ).toBe(0)
  }, 60000)
})
