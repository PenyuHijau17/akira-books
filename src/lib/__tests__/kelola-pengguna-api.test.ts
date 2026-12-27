import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Tahap 15 — API Kelola Pengguna. Handler diuji langsung dengan sesi & Prisma
 * yang dimock: otorisasi Admin Utama (GR-02), DTO tanpa data sensitif (GR-03),
 * verifikasi Kata Sandi Admin Utama untuk tindakan sensitif, dan audit
 * append-only (GR-06).
 */
const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  hashPassword: vi.fn(() => 'salt:hash-aman'),
  verifyPassword: vi.fn((password: string) => password === 'sandi-utama'),
  catatAudit: vi.fn(async () => undefined),
  userFindMany: vi.fn(async () => [] as unknown[]),
  userFindUnique: vi.fn(),
  userCount: vi.fn(async () => 0),
  userGroupBy: vi.fn(async () => [] as unknown[]),
  orderGroupBy: vi.fn(async () => [] as unknown[]),
  offlineSaleFindMany: vi.fn(async () => [] as unknown[]),
  offlineSaleItemGroupBy: vi.fn(async () => [] as unknown[]),
  userCreate: vi.fn(),
  userUpdate: vi.fn(),
  sessionDeleteMany: vi.fn(async () => ({ count: 0 })),
  transaction: vi.fn(),
}))

const client: any = {
  $transaction: (...args: any[]) => mocks.transaction(...args),
  user: {
    findMany: mocks.userFindMany,
    findUnique: mocks.userFindUnique,
    count: mocks.userCount,
    groupBy: mocks.userGroupBy,
    create: mocks.userCreate,
    update: mocks.userUpdate,
  },
  order: { groupBy: mocks.orderGroupBy },
  offlineSale: { findMany: mocks.offlineSaleFindMany },
  offlineSaleItem: { groupBy: mocks.offlineSaleItemGroupBy },
  session: { deleteMany: mocks.sessionDeleteMany },
}

vi.mock('@/lib/auth', () => ({
  getSessionUser: mocks.getSessionUser,
  hashPassword: mocks.hashPassword,
  verifyPassword: mocks.verifyPassword,
}))
vi.mock('@/lib/prisma', () => ({ default: () => client }))
vi.mock('@/lib/pembayaranServer', () => ({ catatAudit: mocks.catatAudit }))

import { GET, POST } from '@/app/api/admin/pengguna/route'
import { PATCH } from '@/app/api/admin/pengguna/[id]/route'

const permintaanGet = (query = '') =>
  new Request(`http://localhost/api/admin/pengguna${query}`)
const permintaanPost = (body: unknown) =>
  new Request('http://localhost/api/admin/pengguna', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
const permintaanPatch = (id: string, body: unknown) =>
  new Request(`http://localhost/api/admin/pengguna/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
const konteks = (id: string) => ({ params: Promise.resolve({ id }) })

const adminTersimpan = {
  id: 'utama-1',
  role: 'ADMIN_UTAMA',
  isActive: true,
  passwordHash: 'hash:utama',
}

const akunPelanggan = {
  id: 'pelanggan-1',
  name: 'Ana',
  email: 'ana@example.test',
  whatsapp: null,
  avatarUrl: null,
  role: 'CUSTOMER',
  isActive: true,
  createdAt: new Date('2026-11-28T01:00:00.000Z'),
}

function sesi(role: string | null) {
  mocks.getSessionUser.mockResolvedValue(
    role
      ? { id: 'utama-1', email: 'utama@example.test', name: 'Admin Utama', role, isActive: true }
      : null
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.userCount.mockReset()
  mocks.userCount.mockResolvedValue(0)
  mocks.verifyPassword.mockReset()
  mocks.verifyPassword.mockImplementation((password: string) => password === 'sandi-utama')
  mocks.userFindUnique.mockReset()
  mocks.userFindUnique.mockImplementation(async (args: any) => {
    if (args?.where?.email) return null
    if (args?.where?.id === 'utama-1') return adminTersimpan
    return akunPelanggan
  })
  mocks.transaction.mockImplementation(async (fn: any) => fn(client))
  mocks.userUpdate.mockImplementation(async (args: any) => ({
    ...akunPelanggan,
    role: args?.data?.role ?? akunPelanggan.role,
    isActive: args?.data?.isActive ?? akunPelanggan.isActive,
  }))
  mocks.userCreate.mockResolvedValue({
    id: 'akun-baru',
    name: 'Admin Baru',
    email: 'baru@example.test',
    whatsapp: null,
    avatarUrl: null,
    role: 'ADMIN_BIASA',
    isActive: true,
    createdAt: new Date('2026-11-28T02:00:00.000Z'),
  })
})

describe('API Kelola Pengguna — otorisasi dan DTO', () => {
  it('menolak semua aksi untuk Pengunjung, Customer, dan Admin Biasa', async () => {
    for (const peran of ['CUSTOMER', 'ADMIN_BIASA'] as const) {
      sesi(peran)
      expect((await GET(permintaanGet())).status).toBe(403)
      expect((await POST(permintaanPost({}))).status).toBe(403)
      expect(
        (
          await PATCH(
            permintaanPatch('pelanggan-1', {
              isActive: true,
              adminPassword: 'sandi-utama',
            }),
            konteks('pelanggan-1')
          )
        ).status
      ).toBe(403)
    }
    sesi(null)
    expect((await GET(permintaanGet())).status).toBe(401)
    expect(mocks.userFindMany).not.toHaveBeenCalled()
  })

  it('mengembalikan daftar akun tanpa passwordHash dan menyertakan jumlah pesanan', async () => {
    sesi('ADMIN_UTAMA')
    mocks.userFindMany.mockResolvedValue([
      {
        ...akunPelanggan,
        whatsapp: '08123',
        passwordHash: 'jangan-keluar',
        deactivationReason: 'jangan-keluar',
      },
    ])
    mocks.orderGroupBy.mockResolvedValue([
      { customerId: 'pelanggan-1', _count: { _all: 2 } },
    ])
    mocks.offlineSaleFindMany.mockResolvedValueOnce([
      {
        id: 'sale-1',
        buyerUserId: 'pelanggan-1',
        totalAkhir: 120000,
        totalSebelumDiskon: 130000,
        nominalDiskonTransaksi: 10000,
      },
    ])
    mocks.offlineSaleItemGroupBy.mockResolvedValueOnce([
      { offlineSaleId: 'sale-1', _sum: { subtotal: 130000 } },
    ])
    mocks.userGroupBy.mockResolvedValue([
      { role: 'CUSTOMER', _count: { _all: 1 } },
      { role: 'ADMIN_UTAMA', _count: { _all: 1 } },
    ])

    const respons = await GET(permintaanGet('?cari=ana&peran=CUSTOMER'))
    expect(respons.status).toBe(200)
    const hasil = await respons.json()
    expect(hasil.akun).toHaveLength(1)
    expect(hasil.akun[0].jumlahPesanan).toBe(2)
    expect(hasil.akun[0].totalPengeluaran).toBe(120000)
    expect(mocks.offlineSaleFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { buyerUserId: { in: ['pelanggan-1'] }, status: 'SELESAI' },
      })
    )
    expect(hasil.ringkasan).toEqual({
      CUSTOMER: 1,
      ADMIN_BIASA: 0,
      total: 1,
    })
    expect(JSON.stringify(hasil)).not.toContain('jangan-keluar')
    expect(mocks.userFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ role: 'CUSTOMER' }),
      })
    )
  })

  it('menyembunyikan Admin Utama dari daftar dan ringkasan akun terkelola', async () => {
    sesi('ADMIN_UTAMA')
    const baris = {
      whatsapp: null,
      avatarUrl: null,
      isActive: true,
      createdAt: new Date('2026-11-28T01:00:00.000Z'),
    }
    mocks.userFindMany.mockResolvedValue([
      { ...baris, id: 'utama-1', name: 'Pemilik', email: 'utama@example.test', role: 'ADMIN_UTAMA' },
      { ...baris, id: 'admin-1', name: 'Admin', email: 'admin@example.test', role: 'ADMIN_BIASA' },
    ])
    mocks.userGroupBy.mockResolvedValue([
      { role: 'ADMIN_UTAMA', _count: { _all: 1 } },
      { role: 'ADMIN_BIASA', _count: { _all: 1 } },
    ])

    const respons = await GET(permintaanGet())
    expect(respons.status).toBe(200)
    const hasil = await respons.json()
    expect(hasil.akun.map((akun: { id: string }) => akun.id)).toEqual(['admin-1'])
    expect(hasil.ringkasan).toEqual({
      CUSTOMER: 0,
      ADMIN_BIASA: 1,
      total: 1,
    })
    expect(mocks.userFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ role: { not: 'ADMIN_UTAMA' } }),
      })
    )
    expect(mocks.userGroupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ role: { not: 'ADMIN_UTAMA' } }),
      })
    )

    const responsFilterUtama = await GET(permintaanGet('?peran=ADMIN_UTAMA'))
    const hasilFilterUtama = await responsFilterUtama.json()
    expect(hasilFilterUtama.akun.map((akun: { id: string }) => akun.id)).toEqual(['admin-1'])
  })

  it('memuat daftar akun per halaman (skip/take) dan mengembalikan metadata pagination', async () => {
    sesi('ADMIN_UTAMA')
    mocks.userCount.mockResolvedValueOnce(25)
    mocks.userFindMany.mockResolvedValueOnce([akunPelanggan])
    mocks.orderGroupBy.mockResolvedValueOnce([])
    mocks.userGroupBy.mockResolvedValueOnce([{ role: 'CUSTOMER', _count: { _all: 25 } }])

    const respons = await GET(permintaanGet('?peran=CUSTOMER&halaman=2&limit=10'))
    expect(respons.status).toBe(200)
    const hasil = await respons.json()
    expect(hasil.total).toBe(25)
    expect(hasil.halaman).toBe(2)
    expect(hasil.limit).toBe(10)
    expect(hasil.totalHalaman).toBe(3)
    expect(hasil.akun).toHaveLength(1)
    expect(mocks.userFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
        where: expect.objectContaining({ role: 'CUSTOMER' }),
      })
    )
  })

  it('menjepit nomor halaman ke halaman terakhir yang valid', async () => {
    sesi('ADMIN_UTAMA')
    mocks.userCount.mockResolvedValueOnce(5)
    mocks.userFindMany.mockResolvedValueOnce([akunPelanggan])
    mocks.orderGroupBy.mockResolvedValueOnce([])
    mocks.userGroupBy.mockResolvedValueOnce([{ role: 'CUSTOMER', _count: { _all: 5 } }])

    const respons = await GET(permintaanGet('?peran=CUSTOMER&halaman=9&limit=10'))
    const hasil = await respons.json()
    expect(hasil.total).toBe(5)
    expect(hasil.halaman).toBe(1)
    expect(hasil.totalHalaman).toBe(1)
    expect(mocks.userFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 10 })
    )
  })
})

describe('API Kelola Pengguna — pembuatan akun', () => {
  const dasar = {
    nama: 'Admin Baru',
    email: 'baru@example.test',
    password: 'rahasia123',
    peran: 'ADMIN_BIASA',
    adminPassword: 'sandi-utama',
  }

  it('memvalidasi email, kata sandi akun, peran, dan Kata Sandi Admin Utama', async () => {
    sesi('ADMIN_UTAMA')
    expect((await POST(permintaanPost({ ...dasar, adminPassword: '' }))).status).toBe(400)
    expect((await POST(permintaanPost({ ...dasar, email: 'salah' }))).status).toBe(400)
    expect((await POST(permintaanPost({ ...dasar, password: 'pendek' }))).status).toBe(400)
    expect((await POST(permintaanPost({ ...dasar, peran: 'ADMIN_UTAMA' }))).status).toBe(400)

    // OTP tidak lagi diterima sebagai pengganti Kata Sandi Admin Utama.
    expect(
      (await POST(permintaanPost({ ...dasar, otp: '123456', adminPassword: undefined }))).status
    ).toBe(400)
    expect(mocks.verifyPassword).not.toHaveBeenCalled()
  })

  it('menolak email duplikat hanya setelah kata sandi Admin Utama sah', async () => {
    sesi('ADMIN_UTAMA')
    mocks.userFindUnique
      .mockResolvedValueOnce(adminTersimpan)
      .mockResolvedValueOnce({ id: 'sudah-ada' })

    expect((await POST(permintaanPost(dasar))).status).toBe(409)
    expect(mocks.verifyPassword).toHaveBeenCalledWith('sandi-utama', 'hash:utama')
    expect(mocks.userCreate).not.toHaveBeenCalled()
  })

  it('membuat akun dengan hash aman, verifikasi kata sandi Admin Utama, dan audit', async () => {
    sesi('ADMIN_UTAMA')
    const respons = await POST(permintaanPost({ ...dasar, whatsapp: '08123' }))
    expect(respons.status).toBe(200)
    expect(mocks.verifyPassword).toHaveBeenCalledWith('sandi-utama', 'hash:utama')
    expect(mocks.userFindUnique).toHaveBeenCalledWith({
      where: { id: 'utama-1' },
      select: { role: true, isActive: true, passwordHash: true },
    })
    expect(mocks.hashPassword).toHaveBeenCalledWith('rahasia123')
    expect(mocks.catatAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'BUAT_ADMIN', targetEntity: 'User' })
    )
    const hasil = await respons.json()
    expect(JSON.stringify(hasil)).not.toContain('rahasia123')
    expect(JSON.stringify(hasil)).not.toContain('sandi-utama')
    expect(JSON.stringify(hasil)).not.toContain('hash:utama')
  })

  it('menolak kata sandi Admin Utama yang salah tanpa membuat akun', async () => {
    sesi('ADMIN_UTAMA')
    mocks.verifyPassword.mockReturnValueOnce(false)
    expect((await POST(permintaanPost(dasar))).status).toBe(401)
    expect(mocks.userCreate).not.toHaveBeenCalled()
  })
})

describe('API Kelola Pengguna — perubahan peran dan status', () => {
  it('menolak Kata Sandi Admin Utama yang salah tanpa mengubah akun', async () => {
    sesi('ADMIN_UTAMA')
    mocks.verifyPassword.mockReturnValueOnce(false)
    const respons = await PATCH(
      permintaanPatch('pelanggan-1', {
        role: 'ADMIN_BIASA',
        adminPassword: 'salah',
      }),
      konteks('pelanggan-1')
    )
    expect(respons.status).toBe(401)
    expect(mocks.userUpdate).not.toHaveBeenCalled()
  })

  it('mengubah peran dengan kata sandi Admin Utama dan mencatat audit', async () => {
    sesi('ADMIN_UTAMA')
    const respons = await PATCH(
      permintaanPatch('pelanggan-1', {
        role: 'ADMIN_BIASA',
        adminPassword: 'sandi-utama',
      }),
      konteks('pelanggan-1')
    )
    expect(respons.status).toBe(200)
    expect(mocks.verifyPassword).toHaveBeenCalledWith('sandi-utama', 'hash:utama')
    expect(mocks.userUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ role: 'ADMIN_BIASA' }) })
    )
    expect(mocks.catatAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'UBAH_PERAN', targetEntity: 'User' })
    )
  })

  it('mewajibkan alasan dan Kata Sandi Admin Utama saat menonaktifkan akun', async () => {
    sesi('ADMIN_UTAMA')
    expect(
      (
        await PATCH(
          permintaanPatch('pelanggan-1', {
            isActive: false,
            alasan: 'Melanggar aturan',
          }),
          konteks('pelanggan-1')
        )
      ).status
    ).toBe(400)
    expect(
      (
        await PATCH(
          permintaanPatch('pelanggan-1', {
            isActive: false,
            adminPassword: 'sandi-utama',
          }),
          konteks('pelanggan-1')
        )
      ).status
    ).toBe(400)

    const respons = await PATCH(
      permintaanPatch('pelanggan-1', {
        isActive: false,
        alasan: 'Melanggar aturan',
        adminPassword: 'sandi-utama',
      }),
      konteks('pelanggan-1')
    )
    expect(respons.status).toBe(200)
    expect(mocks.verifyPassword).toHaveBeenCalledWith('sandi-utama', 'hash:utama')
    expect(mocks.sessionDeleteMany).toHaveBeenCalledWith({ where: { userId: 'pelanggan-1' } })
    expect(mocks.catatAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'NONAKTIFKAN_AKUN', reason: 'Melanggar aturan' })
    )
  })

  it('mewajibkan Kata Sandi Admin Utama juga saat mengaktifkan kembali akun', async () => {
    sesi('ADMIN_UTAMA')
    mocks.userFindUnique.mockImplementationOnce(async () => ({
      ...akunPelanggan,
      isActive: false,
    }))
    expect(
      (
        await PATCH(
          permintaanPatch('pelanggan-1', { isActive: true }),
          konteks('pelanggan-1')
        )
      ).status
    ).toBe(400)

    mocks.userFindUnique.mockImplementationOnce(async () => ({
      ...akunPelanggan,
      isActive: false,
    }))
    const respons = await PATCH(
      permintaanPatch('pelanggan-1', { isActive: true, adminPassword: 'sandi-utama' }),
      konteks('pelanggan-1')
    )
    expect(respons.status).toBe(200)
    expect(mocks.catatAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'AKUN_DIAKTIFKAN' })
    )
  })

  it('melindungi akun sendiri dan akun Admin Utama lain sebelum verifikasi kata sandi', async () => {
    sesi('ADMIN_UTAMA')
    mocks.userFindUnique.mockResolvedValueOnce({
      id: 'utama-1',
      role: 'ADMIN_UTAMA',
      isActive: true,
    })
    expect(
      (
        await PATCH(
          permintaanPatch('utama-1', {
            isActive: false,
            alasan: 'x',
            adminPassword: 'sandi-utama',
          }),
          konteks('utama-1')
        )
      ).status
    ).toBe(403)
    mocks.userFindUnique.mockResolvedValueOnce({
      id: 'utama-2',
      role: 'ADMIN_UTAMA',
      isActive: true,
    })
    expect(
      (
        await PATCH(
          permintaanPatch('utama-2', {
            role: 'ADMIN_BIASA',
            adminPassword: 'sandi-utama',
          }),
          konteks('utama-2')
        )
      ).status
    ).toBe(403)
    expect(mocks.verifyPassword).not.toHaveBeenCalled()
    expect(mocks.userUpdate).not.toHaveBeenCalled()
  })
})
