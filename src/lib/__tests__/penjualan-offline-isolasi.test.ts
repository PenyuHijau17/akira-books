import { describe, expect, it, vi } from 'vitest'

const sesi = vi.hoisted(() => ({
  id: 'uji-session',
  role: 'ADMIN_BIASA' as string,
}))

const laporanServer = vi.hoisted(() => ({
  ringkasanLaporanKeuangan: vi.fn(),
}))

vi.mock('@/lib/auth', () => ({
  getSessionUser: async () => ({
    id: sesi.id,
    email: 'uji@example.test',
    name: 'Uji',
    whatsapp: null,
    role: sesi.role,
    isActive: true,
  }),
}))

vi.mock('@/lib/penjualanServer', () => ({
  ringkasanLaporanKeuangan: laporanServer.ringkasanLaporanKeuangan,
}))

import { GET } from '@/app/api/admin/laporan/route'

describe('Tahap 11 — isolasi endpoint laporan keuangan (GR-03, BR-002)', () => {
  it('mengembalikan 403 untuk Admin Biasa tanpa menjalankan query laporan', async () => {
    sesi.role = 'ADMIN_BIASA'
    const respons = await GET(new Request('http://localhost/api/admin/laporan?jenis=harian'))
    expect(respons.status).toBe(403)
    const isi = await respons.json()
    expect(isi.error).toContain('Admin Utama')
  })

  it('mengembalikan 403 untuk Customer', async () => {
    sesi.role = 'CUSTOMER'
    const respons = await GET(new Request('http://localhost/api/admin/laporan?jenis=bulanan'))
    expect(respons.status).toBe(403)
  })

  it('menolak periode Harian yang tidak dikenali dengan 400', async () => {
    sesi.role = 'ADMIN_UTAMA'
    const harian = await GET(new Request('http://localhost/api/admin/laporan?jenis=harian'))
    expect(harian.status).toBe(400)
    expect((await harian.json()).error).toMatch(/mingguan, bulanan, atau tahunan/i)
  })

  it('menerima periode Tahunan dengan pemilih tahun YYYY', async () => {
    sesi.role = 'ADMIN_UTAMA'
    laporanServer.ringkasanLaporanKeuangan.mockResolvedValueOnce({
      periode: { jenis: 'tahunan', label: '2026' },
      ringkasan: {},
      statistik: { titik: [] },
      riwayat: [],
    })

    const respons = await GET(
      new Request('http://localhost/api/admin/laporan?jenis=tahunan&tanggal=2026')
    )
    expect(respons.status).toBe(200)
    const panggilan = laporanServer.ringkasanLaporanKeuangan.mock.calls.at(-1)
    expect(panggilan?.[1]).toMatchObject({ jenis: 'tahunan', label: '2026' })
  })
})
