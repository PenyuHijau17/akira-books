import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Mode Katalog Publik + Pencatatan Penjualan Offline: seluruh endpoint alur
 * pemesanan online ditutup di server dengan 410 (Gone), bukan sekadar
 * disembunyikan di antarmuka (GR-02). Endpoint keranjang diuji langsung.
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

describe('API keranjang dinonaktifkan pada mode katalog publik', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each(['ADMIN_UTAMA', 'ADMIN_BIASA', 'CUSTOMER'])(
    'GET mengembalikan 410 untuk %s tanpa membaca keranjang',
    async (role) => {
      mocks.getSessionUser.mockResolvedValue(sesi(role))
      const respons = await GET(permintaanGet())
      expect(respons.status).toBe(410)
      expect(mocks.muatKeranjang).not.toHaveBeenCalled()
      expect(mocks.getSessionUser).not.toHaveBeenCalled()
    }
  )

  it('GET ringkas ikut dinonaktifkan', async () => {
    mocks.getSessionUser.mockResolvedValue(sesi('CUSTOMER'))
    const respons = await GET(permintaanGetRingkas())
    expect(respons.status).toBe(410)
    expect(mocks.ringkasKeranjang).not.toHaveBeenCalled()
  })

  it.each(['ADMIN_UTAMA', 'ADMIN_BIASA', 'CUSTOMER'])(
    'POST mengembalikan 410 untuk %s tanpa menyentuh keranjang',
    async (role) => {
      mocks.getSessionUser.mockResolvedValue(sesi(role))
      const respons = await POST(permintaanPost())
      expect(respons.status).toBe(410)
      expect(mocks.ambilAtauBuatKeranjang).not.toHaveBeenCalled()
      expect(mocks.setujuiKeranjang).not.toHaveBeenCalled()
    }
  )

  it('respons 410 memakai pesan nonaktif yang ramah', async () => {
    const respons = await GET(permintaanGet())
    const data = await respons.json()
    expect(String(data?.error || '')).toMatch(/tidak tersedia|nonaktif|booth/i)
  })
})
