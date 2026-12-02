import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Alur transaksi pelanggan tetap ditutup di server meski admin menyembunyikan
 * tombol di antarmuka (GR-02). Endpoint keranjang diuji langsung.
 */
const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  muatKeranjang: vi.fn(async () => ({ items: [], total: 0 })),
  ringkasKeranjang: vi.fn(async () => ({ jumlahItem: 2, totalEksemplar: 3 })),
  ambilAtauBuatKeranjang: vi.fn(),
  setujuiKeranjang: vi.fn(),
}))

vi.mock('@/lib/auth', () => ({ getSessionUser: mocks.getSessionUser }))
vi.mock('@/lib/prisma', () => ({ default: () => ({}) }))
vi.mock('@/lib/keranjangServer', () => ({
  muatKeranjang: mocks.muatKeranjang,
  ringkasKeranjang: mocks.ringkasKeranjang,
  ambilAtauBuatKeranjang: mocks.ambilAtauBuatKeranjang,
  setujuiKeranjang: mocks.setujuiKeranjang,
}))

import { GET, POST } from '@/app/api/keranjang/route'

const permintaanGet = () => new Request('http://localhost/api/keranjang')
const permintaanGetRingkas = () =>
  new Request('http://localhost/api/keranjang?ringkas=1')
const permintaanPost = () =>
  new Request('http://localhost/api/keranjang', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookId: 'buku-1', quantity: 1 }),
  })

const sesi = (role: string) => ({
  id: 'akun-1',
  email: 'akun@akira.test',
  name: 'Akun',
  whatsapp: null,
  role,
  isActive: true,
})

describe('API keranjang menolak akun admin', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each(['ADMIN_UTAMA', 'ADMIN_BIASA'])('GET ditolak untuk %s', async (role) => {
    mocks.getSessionUser.mockResolvedValue(sesi(role))
    const respons = await GET(permintaanGet())
    expect(respons.status).toBe(401)
    expect(mocks.muatKeranjang).not.toHaveBeenCalled()
  })

  it.each(['ADMIN_UTAMA', 'ADMIN_BIASA'])('POST ditolak untuk %s', async (role) => {
    mocks.getSessionUser.mockResolvedValue(sesi(role))
    const respons = await POST(permintaanPost())
    expect(respons.status).toBe(401)
    expect(mocks.ambilAtauBuatKeranjang).not.toHaveBeenCalled()
  })

  it('Customer tetap dapat memuat keranjang', async () => {
    mocks.getSessionUser.mockResolvedValue(sesi('CUSTOMER'))
    const respons = await GET(permintaanGet())
    expect(respons.status).toBe(200)
    expect(mocks.muatKeranjang).toHaveBeenCalledWith('akun-1')
  })

  it('Customer dapat memuat ringkasan keranjang untuk badge navbar', async () => {
    mocks.getSessionUser.mockResolvedValue(sesi('CUSTOMER'))
    const respons = await GET(permintaanGetRingkas())
    expect(respons.status).toBe(200)
    expect(mocks.ringkasKeranjang).toHaveBeenCalledWith('akun-1')
    expect(mocks.muatKeranjang).not.toHaveBeenCalled()
    await expect(respons.json()).resolves.toEqual({ jumlahItem: 2, totalEksemplar: 3 })
  })

  it('ringkasan keranjang juga ditolak untuk admin', async () => {
    mocks.getSessionUser.mockResolvedValue(sesi('ADMIN_BIASA'))
    const respons = await GET(permintaanGetRingkas())
    expect(respons.status).toBe(401)
    expect(mocks.ringkasKeranjang).not.toHaveBeenCalled()
  })
})
