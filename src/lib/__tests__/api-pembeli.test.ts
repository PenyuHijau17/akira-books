import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * API pembeli & riwayat pembelian akun — otorisasi server-side (GR-02),
 * DTO daftar putih tanpa modal/laba (GR-03), dan ringkasan transaksi selesai.
 */
const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  userFindMany: vi.fn(async (_args?: any) => [] as unknown[]),
  userFindUnique: vi.fn(async () => null as any),
  saleFindMany: vi.fn(async () => [] as unknown[]),
  itemFindMany: vi.fn(async () => [] as unknown[]),
}))

const client: any = {
  user: {
    findMany: mocks.userFindMany,
    findUnique: mocks.userFindUnique,
  },
  offlineSale: { findMany: mocks.saleFindMany },
  offlineSaleItem: { findMany: mocks.itemFindMany },
}

vi.mock('@/lib/auth', () => ({ getSessionUser: mocks.getSessionUser }))
vi.mock('@/lib/prisma', () => ({ default: () => client }))

import { GET as GET_PEMBELI } from '@/app/api/admin/pembeli/route'
import { GET as GET_PEMBELIAN } from '@/app/api/admin/pengguna/[id]/pembelian/route'

const sesi = (role: string | null) =>
  mocks.getSessionUser.mockResolvedValue(
    role
      ? { id: 'sesi-1', email: 'sesi@example.test', name: 'Sesi', role, isActive: true }
      : null
  )

const permintaanPembeli = (cari?: string) =>
  new Request(
    `http://localhost/api/admin/pembeli${cari ? `?cari=${encodeURIComponent(cari)}` : ''}`
  )

const permintaanPembelian = (userId: string) =>
  new Request(`http://localhost/api/admin/pengguna/${userId}/pembelian`)

const konteks = (id: string) => ({ params: Promise.resolve({ id }) })

const PENGGUNA_AKUN = {
  id: 'u-1',
  name: 'Ani Lestari',
  email: 'ani@example.test',
  whatsapp: '081234567890',
  avatarUrl: null,
  role: 'CUSTOMER',
  isActive: true,
  createdAt: new Date('2026-01-02T03:00:00.000Z'),
  passwordHash: 'hash:rahasia',
}

const PENJUALAN = [
  {
    id: 's-1',
    soldAt: new Date('2026-12-19T02:00:00.000Z'),
    status: 'SELESAI',
    saluran: 'ONLINE',
    catatan: 'Ambil di booth',
    diskonTipe: 'NOMINAL',
    diskonNilai: 5000,
    totalSebelumDiskon: 75000,
    nominalDiskonTransaksi: 5000,
    totalAkhir: 70000,
    costPrice: 30000,
    labaHistoris: 40000,
  },
  {
    id: 's-2',
    soldAt: new Date('2026-12-18T03:00:00.000Z'),
    status: 'SELESAI',
    saluran: 'OFFLINE',
    catatan: null,
    diskonTipe: null,
    diskonNilai: 0,
    totalSebelumDiskon: 50000,
    nominalDiskonTransaksi: 0,
    totalAkhir: 50000,
  },
]

const ITEM = [
  {
    id: 'i-1',
    offlineSaleId: 's-1',
    bookId: 'b-1',
    snapshotTitle: 'Buku A',
    snapshotCode: 'BK-001',
    quantity: 2,
    actualSellingPrice: 37500,
    hargaNormal: 40000,
    nominalDiskon: 2500,
    hargaFinal: 37500,
    subtotal: 75000,
    costPrice: 15000,
  },
  {
    id: 'i-2',
    offlineSaleId: 's-2',
    bookId: 'b-2',
    snapshotTitle: 'Buku B',
    snapshotCode: 'BK-002',
    quantity: 1,
    actualSellingPrice: 50000,
    hargaNormal: 50000,
    nominalDiskon: 0,
    hargaFinal: 50000,
    subtotal: 50000,
    costPrice: 20000,
  },
]

beforeEach(() => {
  vi.clearAllMocks()
  mocks.userFindMany.mockResolvedValue([])
  mocks.userFindUnique.mockResolvedValue(null)
  mocks.saleFindMany.mockResolvedValue([])
  mocks.itemFindMany.mockResolvedValue([])
})

describe('GET /api/admin/pembeli', () => {
  it('menolak Pengunjung (401) dan Customer (403) tanpa menyentuh database', async () => {
    sesi(null)
    expect((await GET_PEMBELI(permintaanPembeli())).status).toBe(401)
    sesi('CUSTOMER')
    expect((await GET_PEMBELI(permintaanPembeli('ani'))).status).toBe(403)
    expect(mocks.userFindMany).not.toHaveBeenCalled()
  })

  it('mengizinkan Admin Biasa & Admin Utama dan hanya mengembalikan DTO daftar putih', async () => {
    sesi('ADMIN_BIASA')
    mocks.userFindMany.mockResolvedValue([
      { ...PENGGUNA_AKUN, passwordHash: 'rahasia' },
      { id: 'u-2', name: 'Budi', email: 'budi@example.test' },
    ])
    const res = await GET_PEMBELI(permintaanPembeli('  ani  '))
    expect(res.status).toBe(200)
    const isi = await res.json()
    expect(isi.daftar).toEqual([
      { id: 'u-1', name: 'Ani Lestari', email: 'ani@example.test' },
      { id: 'u-2', name: 'Budi', email: 'budi@example.test' },
    ])
    const arg = mocks.userFindMany.mock.calls[0]?.[0] as any
    expect(arg.select).toEqual({ id: true, name: true, email: true })
    expect(arg.where.isActive).toBe(true)
    expect(arg.where.role).toEqual({ not: 'ADMIN_UTAMA' })
    expect(arg.where.OR).toHaveLength(2)
    expect(JSON.stringify(isi)).not.toContain('passwordHash')
    expect(JSON.stringify(isi)).not.toContain('costPrice')
  })
})

describe('GET /api/admin/pengguna/[id]/pembelian', () => {
  it('menolak Pengunjung (401) dan Customer (403) meski akun ada', async () => {
    sesi(null)
    expect((await GET_PEMBELIAN(permintaanPembelian('u-1'), konteks('u-1'))).status).toBe(401)
    sesi('CUSTOMER')
    expect((await GET_PEMBELIAN(permintaanPembelian('u-1'), konteks('u-1'))).status).toBe(403)
    expect(mocks.userFindUnique).not.toHaveBeenCalled()
    expect(mocks.saleFindMany).not.toHaveBeenCalled()
  })

  it('mengembalikan 404 untuk akun yang tidak ditemukan', async () => {
    sesi('ADMIN_BIASA')
    mocks.userFindUnique.mockResolvedValue(null)
    const res = await GET_PEMBELIAN(permintaanPembelian('hilang'), konteks('hilang'))
    expect(res.status).toBe(404)
  })

  it('meringkas transaksi selesai tanpa membocorkan modal/laba', async () => {
    sesi('ADMIN_BIASA')
    mocks.userFindUnique.mockResolvedValue(PENGGUNA_AKUN)
    mocks.saleFindMany.mockResolvedValue(PENJUALAN)
    mocks.itemFindMany.mockResolvedValue(ITEM)

    const res = await GET_PEMBELIAN(permintaanPembelian('u-1'), konteks('u-1'))
    expect(res.status).toBe(200)
    const isi = await res.json()

    expect(isi.pengguna).toEqual({
      id: 'u-1',
      nama: 'Ani Lestari',
      email: 'ani@example.test',
      whatsapp: '081234567890',
      avatarUrl: null,
      peran: 'CUSTOMER',
      isActive: true,
      tanggalDaftar: '2026-01-02T03:00:00.000Z',
    })
    expect(isi.riwayat).toHaveLength(2)
    expect(isi.riwayat[0]).toMatchObject({
      id: 's-1',
      saluran: 'ONLINE',
      pendapatan: 70000,
      unit: 2,
    })
    expect(isi.riwayat[0].items[0]).toEqual({
      id: 'i-1',
      judul: 'Buku A',
      kode: 'BK-001',
      kuantitas: 2,
      hargaNormal: 40000,
      nominalDiskon: 2500,
      hargaFinal: 37500,
      subtotal: 75000,
    })
    expect(isi.ringkasan).toEqual({
      totalTransaksi: 2,
      totalUnit: 3,
      totalPembelian: 120000,
    })
    const teks = JSON.stringify(isi)
    expect(teks).not.toContain('costPrice')
    expect(teks).not.toContain('labaHistoris')
    expect(teks).not.toContain('passwordHash')
  })

  it('tetap dapat diakses Admin Utama', async () => {
    sesi('ADMIN_UTAMA')
    mocks.userFindUnique.mockResolvedValue(PENGGUNA_AKUN)
    mocks.saleFindMany.mockResolvedValue([])
    const res = await GET_PEMBELIAN(permintaanPembelian('u-1'), konteks('u-1'))
    expect(res.status).toBe(200)
    expect((await res.json()).ringkasan).toEqual({
      totalTransaksi: 0,
      totalUnit: 0,
      totalPembelian: 0,
    })
  })
})
