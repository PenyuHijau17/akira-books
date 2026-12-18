import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * API Notifikasi khusus Admin (GR-02): pelanggan/pengunjung ditolak, dan
 * Admin hanya menerima notifikasi sistem — parameter userId pelanggan
 * diabaikan agar notifikasi akun pembeli/pesanan online lama tidak bocor.
 */
const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  daftarNotifikasiPengguna: vi.fn(),
  daftarUserIdNotifikasiYatim: vi.fn(),
  tandaiNotifikasiDibaca: vi.fn(),
}))

vi.mock('@/lib/auth', () => ({ getSessionUser: mocks.getSessionUser }))
vi.mock('@/lib/notifikasiServer', () => ({
  daftarNotifikasiPengguna: mocks.daftarNotifikasiPengguna,
  daftarUserIdNotifikasiYatim: mocks.daftarUserIdNotifikasiYatim,
  tandaiNotifikasiDibaca: mocks.tandaiNotifikasiDibaca,
}))

import { GET, POST } from '@/app/api/notifikasi/route'

const adminUtama = {
  id: 'admin-utama-1',
  email: 'utama@akira.test',
  name: 'Admin Utama',
  role: 'ADMIN_UTAMA',
  isActive: true,
}
const pelanggan = {
  id: 'pelanggan-1',
  email: 'pelanggan@akira.test',
  name: 'Pelanggan',
  role: 'CUSTOMER',
  isActive: true,
}

const permintaanGet = (query = '') =>
  new Request(`http://localhost/api/notifikasi${query}`)

const permintaanPost = (body: unknown) =>
  new Request('http://localhost/api/notifikasi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

describe('GET /api/notifikasi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.daftarUserIdNotifikasiYatim.mockResolvedValue(['yatim-1'])
    mocks.daftarNotifikasiPengguna.mockResolvedValue({
      belumDibaca: 2,
      daftar: [],
      kartu: [],
    })
  })

  it('menolak pengunjung tanpa sesi dengan 401', async () => {
    mocks.getSessionUser.mockResolvedValue(null)
    const respons = await GET(permintaanGet())
    expect(respons.status).toBe(401)
    expect(mocks.daftarNotifikasiPengguna).not.toHaveBeenCalled()
  })

  it('menolak Customer dengan 403 tanpa memanggil daftar notifikasi', async () => {
    mocks.getSessionUser.mockResolvedValue(pelanggan)
    const respons = await GET(permintaanGet('?userId=pelanggan-lain'))
    expect(respons.status).toBe(403)
    expect(mocks.daftarNotifikasiPengguna).not.toHaveBeenCalled()
  })

  it('Admin hanya menerima notifikasi sistem; userId pelanggan diabaikan', async () => {
    mocks.getSessionUser.mockResolvedValue(adminUtama)
    const respons = await GET(permintaanGet('?userId=pelanggan-1&limit=50'))
    expect(respons.status).toBe(200)
    expect(mocks.daftarNotifikasiPengguna).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: adminUtama.id,
        peran: 'ADMIN_UTAMA',
        limit: 50,
        sistemSaja: true,
        sistemUserIds: ['yatim-1'],
      })
    )
    const argumen = mocks.daftarNotifikasiPengguna.mock.calls[0][0]
    expect(argumen.userId).not.toBe('pelanggan-1')
  })

  it('mode ringkas menghitung belum dibaca notifikasi sistem Admin', async () => {
    mocks.getSessionUser.mockResolvedValue(adminUtama)
    const respons = await GET(permintaanGet('?ringkas=1'))
    const data = await respons.json()
    expect(respons.status).toBe(200)
    expect(data).toEqual({ belumDibaca: 2 })
    expect(mocks.daftarNotifikasiPengguna).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: adminUtama.id,
        limit: 1,
        tanpaKonteks: true,
        sistemSaja: true,
        sistemUserIds: ['yatim-1'],
      })
    )
  })
})

describe('POST /api/notifikasi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.daftarUserIdNotifikasiYatim.mockResolvedValue(['yatim-1'])
    mocks.tandaiNotifikasiDibaca.mockResolvedValue(1)
    mocks.daftarNotifikasiPengguna.mockResolvedValue({
      belumDibaca: 2,
      daftar: [],
      kartu: [],
    })
  })

  it('menolak Customer dengan 403 tanpa mengubah notifikasi', async () => {
    mocks.getSessionUser.mockResolvedValue(pelanggan)
    const respons = await POST(
      permintaanPost({ action: 'tandai-dibaca', ids: ['n1'] })
    )
    expect(respons.status).toBe(403)
    expect(mocks.tandaiNotifikasiDibaca).not.toHaveBeenCalled()
  })

  it('Admin hanya menandai notifikasi sistem; userId pelanggan diabaikan', async () => {
    mocks.getSessionUser.mockResolvedValue(adminUtama)
    const respons = await POST(
      permintaanPost({
        action: 'tandai-dibaca',
        ids: ['n1'],
        userId: 'pelanggan-1',
      })
    )
    const data = await respons.json()
    expect(respons.status).toBe(200)
    expect(data).toEqual({ berubah: 1, belumDibaca: 2 })
    expect(mocks.tandaiNotifikasiDibaca).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: adminUtama.id,
        ids: ['n1'],
        semua: false,
        sistemSaja: true,
        sistemUserIds: ['yatim-1'],
      })
    )
  })

  it('menolak permintaan tanpa ids saat tidak menandai semua', async () => {
    mocks.getSessionUser.mockResolvedValue(adminUtama)
    const respons = await POST(
      permintaanPost({ action: 'tandai-dibaca', ids: [] })
    )
    expect(respons.status).toBe(400)
    expect(mocks.tandaiNotifikasiDibaca).not.toHaveBeenCalled()
  })
})
