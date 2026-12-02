import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * API Status Toko — otorisasi Admin Utama (GR-02), alasan tutup wajib,
 * actor riwayat, dan audit append-only (GR-06).
 */
const mocks = vi.hoisted(() => {
  const state = {
    getSessionUser: vi.fn(),
    catatAudit: vi.fn(async () => undefined),
    findFirst: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
    closureCreate: vi.fn(),
  }

  const client: any = {
    storeStatus: {
      findFirst: (...args: any[]) => state.findFirst(...args),
      update: (...args: any[]) => state.update(...args),
      create: (...args: any[]) => state.create(...args),
    },
    storeClosureHistory: {
      create: (...args: any[]) => state.closureCreate(...args),
    },
    $transaction: (fn: (tx: any) => any) => fn(client),
  }

  return { ...state, client }
})

vi.mock('@/lib/auth', () => ({ getSessionUser: mocks.getSessionUser }))
vi.mock('@/lib/prisma', () => ({ default: () => mocks.client }))
vi.mock('@/lib/pembayaranServer', () => ({ catatAudit: mocks.catatAudit }))

import { GET, POST } from '@/app/api/store-status/route'

const permintaanPost = (body: unknown) =>
  new Request('http://localhost/api/store-status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

const adminUtama = {
  id: 'utama-1',
  email: 'utama@akira.test',
  name: 'Admin Utama',
  role: 'ADMIN_UTAMA',
  isActive: true,
}

const adminBiasa = {
  ...adminUtama,
  id: 'admin-2',
  name: 'Admin Biasa',
  role: 'ADMIN_BIASA',
}

describe('GET /api/store-status', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('mengembalikan status dan alasan tanpa riwayat penutupan', async () => {
    mocks.findFirst.mockResolvedValue({
      id: 'st-1',
      isOpen: false,
      activeClosureReason: 'Lapak CFD diliburkan karena hujan',
      updatedAt: new Date('2026-11-30T01:00:00.000Z'),
    })

    const respons = await GET()
    const data = await respons.json()

    expect(respons.status).toBe(200)
    expect(data.isOpen).toBe(false)
    expect(data.activeClosureReason).toBe('Lapak CFD diliburkan karena hujan')
    expect(data).not.toHaveProperty('recentClosures')
  })
})

describe('POST /api/store-status', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.findFirst.mockResolvedValue({
      id: 'st-1',
      isOpen: true,
      activeClosureReason: null,
    })
    mocks.update.mockImplementation(async (_args: any) => ({ id: 'st-1' }))
  })

  it('menolak tanpa sesi (GR-02)', async () => {
    mocks.getSessionUser.mockResolvedValue(null)
    const respons = await POST(permintaanPost({ isOpen: false, reason: 'Hujan' }))
    expect(respons.status).toBe(401)
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('menolak Admin Biasa (GR-02)', async () => {
    mocks.getSessionUser.mockResolvedValue(adminBiasa)
    const respons = await POST(permintaanPost({ isOpen: false, reason: 'Hujan' }))
    expect(respons.status).toBe(403)
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('menolak isOpen bukan boolean', async () => {
    mocks.getSessionUser.mockResolvedValue(adminUtama)
    const respons = await POST(permintaanPost({ isOpen: 'false', reason: 'Hujan' }))
    expect(respons.status).toBe(400)
  })

  it('menolak alasan tutup kosong atau hanya spasi', async () => {
    mocks.getSessionUser.mockResolvedValue(adminUtama)
    for (const reason of ['', '   ']) {
      const respons = await POST(permintaanPost({ isOpen: false, reason }))
      expect(respons.status).toBe(400)
    }
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.closureCreate).not.toHaveBeenCalled()
  })

  it('menyimpan alasan, riwayat actor asli, dan audit saat menutup toko', async () => {
    mocks.getSessionUser.mockResolvedValue(adminUtama)
    const alasan = '  Lapak CFD diliburkan karena hujan / acara kota  '

    const respons = await POST(permintaanPost({ isOpen: false, reason: alasan }))
    const data = await respons.json()

    expect(respons.status).toBe(200)
    expect(data.message).toBe('Toko ditutup')
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'st-1' },
        data: expect.objectContaining({
          isOpen: false,
          activeClosureReason: 'Lapak CFD diliburkan karena hujan / acara kota',
        }),
      })
    )
    expect(mocks.closureCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorUserId: 'utama-1',
          actorNameSnapshot: 'Admin Utama',
          actorRoleSnapshot: 'ADMIN_UTAMA',
          lastReason: 'Lapak CFD diliburkan karena hujan / acara kota',
        }),
      })
    )
    expect(mocks.catatAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: 'utama-1',
        action: 'TUTUP_TOKO',
        targetEntity: 'STORE_STATUS',
        reason: 'Lapak CFD diliburkan karena hujan / acara kota',
      })
    )
  })

  it('menghapus alasan dan tidak menulis riwayat penutupan saat membuka toko', async () => {
    mocks.getSessionUser.mockResolvedValue(adminUtama)
    mocks.findFirst.mockResolvedValue({
      id: 'st-1',
      isOpen: false,
      activeClosureReason: 'Alasan lama',
    })

    const respons = await POST(permintaanPost({ isOpen: true }))
    const data = await respons.json()

    expect(respons.status).toBe(200)
    expect(data.message).toBe('Toko dibuka kembali')
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          isOpen: true,
          activeClosureReason: null,
        }),
      })
    )
    expect(mocks.closureCreate).not.toHaveBeenCalled()
    expect(mocks.catatAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'BUKA_TOKO' })
    )
  })
})
