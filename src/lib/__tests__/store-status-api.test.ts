import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * API Status Toko — otorisasi Admin Utama (GR-02), alasan tutup wajib,
 * actor riwayat, dan audit append-only (GR-06).
 */
const mocks = vi.hoisted(() => {
  const state = {
    getSessionUser: vi.fn(),
    verifikasi: vi.fn(),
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
vi.mock('@/lib/verifikasiPasswordAdmin', () => ({
  verifikasiPasswordAdminUtama: mocks.verifikasi,
}))

import { GET, PATCH, POST } from '@/app/api/store-status/route'

const permintaanPost = (body: unknown) =>
  new Request('http://localhost/api/store-status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

const permintaanPatch = (body: unknown) =>
  new Request('http://localhost/api/store-status', {
    method: 'PATCH',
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

  it('mengembalikan status, alasan, dan nomor WhatsApp toko tanpa riwayat penutupan', async () => {
    mocks.findFirst.mockResolvedValue({
      id: 'st-1',
      isOpen: false,
      activeClosureReason: 'Lapak CFD diliburkan karena hujan',
      whatsappNumber: '6281234567890',
      updatedAt: new Date('2026-11-30T01:00:00.000Z'),
    })

    const respons = await GET()
    const data = await respons.json()

    expect(respons.status).toBe(200)
    expect(data.isOpen).toBe(false)
    expect(data.activeClosureReason).toBe('Lapak CFD diliburkan karena hujan')
    expect(data.whatsappNumber).toBe('6281234567890')
    expect(data).not.toHaveProperty('recentClosures')
  })

  it('mengembalikan whatsappNumber null bila belum diatur', async () => {
    mocks.findFirst.mockResolvedValue({
      id: 'st-1',
      isOpen: true,
      activeClosureReason: null,
      whatsappNumber: null,
      updatedAt: new Date('2026-11-30T01:00:00.000Z'),
    })

    const respons = await GET()
    const data = await respons.json()
    expect(respons.status).toBe(200)
    expect(data.whatsappNumber).toBeNull()
  })
})

describe('POST /api/store-status', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.findFirst.mockResolvedValue({
      id: 'st-1',
      isOpen: true,
      activeClosureReason: null,
      whatsappNumber: null,
    })
    mocks.update.mockImplementation(async (args: any) => ({
      id: 'st-1',
      isOpen: true,
      activeClosureReason: null,
      whatsappNumber: args?.data?.whatsappNumber ?? null,
    }))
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

  it('menolak perubahan nomor WhatsApp lewat POST agar sandi tidak bisa dilewati', async () => {
    mocks.getSessionUser.mockResolvedValue(adminUtama)

    const respons = await POST(permintaanPost({ whatsappNumber: '0812-3456-7890' }))
    const data = await respons.json()

    expect(respons.status).toBe(400)
    expect(data.error).toContain('PATCH')
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.catatAudit).not.toHaveBeenCalled()
  })

  it('menolak Admin Biasa menyimpan nomor WhatsApp toko (403, GR-02)', async () => {
    mocks.getSessionUser.mockResolvedValue(adminBiasa)
    const respons = await POST(permintaanPost({ whatsappNumber: '081234567890' }))
    expect(respons.status).toBe(403)
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.catatAudit).not.toHaveBeenCalled()
  })

  it('menolak body tanpa isOpen maupun whatsappNumber (400)', async () => {
    mocks.getSessionUser.mockResolvedValue(adminUtama)
    const respons = await POST(permintaanPost({ reason: 'Hujan' }))
    expect(respons.status).toBe(400)
    expect(mocks.update).not.toHaveBeenCalled()
  })
})

describe('PATCH /api/store-status — nomor WhatsApp wajib Kata Sandi Admin Utama', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.findFirst.mockResolvedValue({
      id: 'st-1',
      isOpen: true,
      activeClosureReason: null,
      whatsappNumber: null,
    })
    mocks.update.mockImplementation(async (args: any) => ({
      id: 'st-1',
      isOpen: true,
      activeClosureReason: null,
      whatsappNumber: args?.data?.whatsappNumber ?? null,
    }))
    mocks.verifikasi.mockResolvedValue(true)
  })

  it('menolak tanpa sesi (401)', async () => {
    mocks.getSessionUser.mockResolvedValue(null)
    const respons = await PATCH(
      permintaanPatch({ whatsappNumber: '081234567890', adminPassword: 'sandi-utama' })
    )
    expect(respons.status).toBe(401)
    expect(mocks.verifikasi).not.toHaveBeenCalled()
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('menolak Admin Biasa (403, GR-02)', async () => {
    mocks.getSessionUser.mockResolvedValue(adminBiasa)
    const respons = await PATCH(
      permintaanPatch({ whatsappNumber: '081234567890', adminPassword: 'sandi-utama' })
    )
    expect(respons.status).toBe(403)
    expect(mocks.verifikasi).not.toHaveBeenCalled()
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.catatAudit).not.toHaveBeenCalled()
  })

  it('menolak tanpa Kata Sandi Admin Utama (400) dan tidak menyimpan', async () => {
    mocks.getSessionUser.mockResolvedValue(adminUtama)
    const respons = await PATCH(permintaanPatch({ whatsappNumber: '081234567890' }))
    expect(respons.status).toBe(400)
    expect(mocks.verifikasi).not.toHaveBeenCalled()
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.catatAudit).not.toHaveBeenCalled()
  })

  it('menolak Kata Sandi Admin Utama salah (401) dengan pesan jelas', async () => {
    mocks.getSessionUser.mockResolvedValue(adminUtama)
    mocks.verifikasi.mockResolvedValue(false)

    const respons = await PATCH(
      permintaanPatch({ whatsappNumber: '081234567890', adminPassword: 'sandi-salah' })
    )
    const data = await respons.json()

    expect(respons.status).toBe(401)
    expect(data.error).toContain('Kata Sandi Admin Utama')
    expect(mocks.verifikasi).toHaveBeenCalledWith('utama-1', 'sandi-salah')
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.catatAudit).not.toHaveBeenCalled()
  })

  it('menyimpan nomor ternormalisasi setelah sandi cocok + audit tanpa sandi', async () => {
    mocks.getSessionUser.mockResolvedValue(adminUtama)

    const respons = await PATCH(
      permintaanPatch({ whatsappNumber: '0812-3456-7890', adminPassword: 'sandi-utama' })
    )
    const data = await respons.json()

    expect(respons.status).toBe(200)
    expect(data.message).toBe('Nomor WhatsApp toko berhasil disimpan')
    expect(data.data.whatsappNumber).toBe('6281234567890')
    expect(mocks.verifikasi).toHaveBeenCalledWith('utama-1', 'sandi-utama')
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'st-1' },
        data: expect.objectContaining({
          whatsappNumber: '6281234567890',
        }),
      })
    )
    expect(mocks.catatAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: 'utama-1',
        action: 'UBAH_NOMOR_WHATSAPP_TOKO',
        targetEntity: 'STORE_STATUS',
        oldValue: { whatsappNumber: null },
        newValue: { whatsappNumber: '6281234567890' },
      })
    )
    const argAudit = JSON.stringify(mocks.catatAudit.mock.calls)
    expect(argAudit).not.toContain('sandi-utama')
  })

  it('menghapus nomor WhatsApp saat dikirim string kosong (200)', async () => {
    mocks.getSessionUser.mockResolvedValue(adminUtama)
    mocks.findFirst.mockResolvedValue({
      id: 'st-1',
      isOpen: true,
      activeClosureReason: null,
      whatsappNumber: '6281234567890',
    })

    const respons = await PATCH(
      permintaanPatch({ whatsappNumber: '   ', adminPassword: 'sandi-utama' })
    )
    const data = await respons.json()

    expect(respons.status).toBe(200)
    expect(data.data.whatsappNumber).toBeNull()
    expect(data.message).toBe('Nomor WhatsApp toko dinonaktifkan')
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ whatsappNumber: null }),
      })
    )
  })

  it('menolak nomor WhatsApp tidak valid (400) meski sandi benar', async () => {
    mocks.getSessionUser.mockResolvedValue(adminUtama)
    for (const nomor of ['abc', '12345', '62812']) {
      const respons = await PATCH(
        permintaanPatch({ whatsappNumber: nomor, adminPassword: 'sandi-utama' })
      )
      expect(respons.status).toBe(400)
    }
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.catatAudit).not.toHaveBeenCalled()
  })

  it('menolak body tanpa whatsappNumber (400)', async () => {
    mocks.getSessionUser.mockResolvedValue(adminUtama)
    const respons = await PATCH(permintaanPatch({ adminPassword: 'sandi-utama' }))
    expect(respons.status).toBe(400)
    expect(mocks.update).not.toHaveBeenCalled()
  })
})
