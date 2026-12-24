import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  catatAudit: vi.fn(async () => undefined),
  tambahMaster: vi.fn(),
  ubahNamaMaster: vi.fn(),
  hapusMaster: vi.fn(),
  daftarMasterLengkap: vi.fn(),
  findUniqueCategory: vi.fn(),
  findUniqueAuthor: vi.fn(),
  findUniquePublisher: vi.fn(),
}))

vi.mock('@/lib/auth', () => ({
  getSessionUser: mocks.getSessionUser,
}))

vi.mock('@/lib/pembayaranServer', () => ({
  catatAudit: mocks.catatAudit,
}))

vi.mock('@/lib/prisma', () => ({
  default: () => ({
    category: { findUnique: mocks.findUniqueCategory },
    author: { findUnique: mocks.findUniqueAuthor },
    publisher: { findUnique: mocks.findUniquePublisher },
  }),
}))

vi.mock('@/lib/masterDataServer', async (importOriginal) => {
  const asli = await importOriginal<typeof import('@/lib/masterDataServer')>()
  return {
    ...asli,
    tambahMaster: mocks.tambahMaster,
    ubahNamaMaster: mocks.ubahNamaMaster,
    hapusMaster: mocks.hapusMaster,
    daftarMasterLengkap: mocks.daftarMasterLengkap,
  }
})

import { GET as daftarMaster } from '@/app/api/admin/master/route'
import {
  DELETE as hapusMasterRoute,
  PATCH as ubahMasterRoute,
  POST as tambahMasterRoute,
} from '@/app/api/admin/master/[jenis]/route'
import { KesalahanMaster } from '@/lib/masterDataServer'

function konteks(jenis: string) {
  return { params: Promise.resolve({ jenis }) }
}

function permintaan(
  url: string,
  method: string,
  body?: unknown
): Request {
  return new Request(`http://localhost${url}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

const adminBiasa = {
  id: 'admin-1',
  email: 'admin@example.test',
  name: 'Admin',
  role: 'ADMIN_BIASA',
}

describe('API Data Master — RBAC & status respons (GR-02, GR-06)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('menolak pengunjung tanpa sesi dengan 401 pada semua operasi', async () => {
    mocks.getSessionUser.mockResolvedValue(null)

    const get = await daftarMaster(permintaan('/api/admin/master', 'GET'))
    expect(get.status).toBe(401)

    const post = await tambahMasterRoute(
      permintaan('/api/admin/master/kategori', 'POST', { name: 'Sastra' }),
      konteks('kategori')
    )
    expect(post.status).toBe(401)

    const patch = await ubahMasterRoute(
      permintaan('/api/admin/master/kategori', 'PATCH', { id: 'k1', name: 'Sastra' }),
      konteks('kategori')
    )
    expect(patch.status).toBe(401)

    const hapus = await hapusMasterRoute(
      permintaan('/api/admin/master/kategori?id=k1', 'DELETE'),
      konteks('kategori')
    )
    expect(hapus.status).toBe(401)

    expect(mocks.tambahMaster).not.toHaveBeenCalled()
    expect(mocks.ubahNamaMaster).not.toHaveBeenCalled()
    expect(mocks.hapusMaster).not.toHaveBeenCalled()
    expect(mocks.daftarMasterLengkap).not.toHaveBeenCalled()
  })

  it('menolak CUSTOMER dengan 403 tanpa menyentuh operasi data master', async () => {
    mocks.getSessionUser.mockResolvedValue({ ...adminBiasa, role: 'CUSTOMER' })

    const get = await daftarMaster(permintaan('/api/admin/master', 'GET'))
    expect(get.status).toBe(403)

    const post = await tambahMasterRoute(
      permintaan('/api/admin/master/kategori', 'POST', { name: 'Sastra' }),
      konteks('kategori')
    )
    expect(post.status).toBe(403)

    const patch = await ubahMasterRoute(
      permintaan('/api/admin/master/kategori', 'PATCH', { id: 'k1', name: 'Sastra' }),
      konteks('kategori')
    )
    expect(patch.status).toBe(403)

    const hapus = await hapusMasterRoute(
      permintaan('/api/admin/master/kategori?id=k1', 'DELETE'),
      konteks('kategori')
    )
    expect(hapus.status).toBe(403)

    expect(mocks.tambahMaster).not.toHaveBeenCalled()
    expect(mocks.ubahNamaMaster).not.toHaveBeenCalled()
    expect(mocks.hapusMaster).not.toHaveBeenCalled()
    expect(mocks.daftarMasterLengkap).not.toHaveBeenCalled()
  })

  it('mengizinkan Admin Biasa membaca daftar lengkap data master', async () => {
    mocks.getSessionUser.mockResolvedValue(adminBiasa)
    mocks.daftarMasterLengkap.mockResolvedValue({
      kategori: [{ id: 'k1', name: 'Sastra', jumlahBuku: 2 }],
      penulis: [{ id: 'p1', name: 'Nadia Rahma', jumlahBuku: 1 }],
      penerbit: [{ id: 'r1', name: 'Pustaka Akira', jumlahBuku: 1 }],
    })

    const res = await daftarMaster(permintaan('/api/admin/master', 'GET'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      kategori: [{ id: 'k1', name: 'Sastra', jumlahBuku: 2 }],
      penulis: [{ id: 'p1', name: 'Nadia Rahma', jumlahBuku: 1 }],
      penerbit: [{ id: 'r1', name: 'Pustaka Akira', jumlahBuku: 1 }],
    })
  })

  it('menolak jenis data master yang tidak dikenal dengan 400', async () => {
    mocks.getSessionUser.mockResolvedValue(adminBiasa)

    const res = await tambahMasterRoute(
      permintaan('/api/admin/master/lainnya', 'POST', { name: 'X' }),
      konteks('lainnya')
    )
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Jenis data master tidak valid' })
    expect(mocks.tambahMaster).not.toHaveBeenCalled()
  })

  it('POST Admin membuat data master baru dan mencatat audit append-only', async () => {
    mocks.getSessionUser.mockResolvedValue(adminBiasa)
    mocks.tambahMaster.mockResolvedValue({
      status: 'dibuat',
      item: { id: 'k1', name: 'Sastra', jumlahBuku: 0 },
    })

    const res = await tambahMasterRoute(
      permintaan('/api/admin/master/kategori', 'POST', { name: '  sastra  ' }),
      konteks('kategori')
    )
    expect(res.status).toBe(201)
    expect(mocks.tambahMaster).toHaveBeenCalledWith(expect.anything(), 'kategori', '  sastra  ')
    expect(await res.json()).toMatchObject({
      success: true,
      item: { id: 'k1', name: 'Sastra' },
      message: 'Kategori berhasil ditambahkan',
    })
    expect(mocks.catatAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: adminBiasa.id,
        actorRole: 'ADMIN_BIASA',
        action: 'BUAT_KATEGORI',
        targetEntity: 'Kategori',
        targetId: 'k1',
        newValue: { id: 'k1', name: 'Sastra' },
      })
    )
  })

  it('POST mengembalikan 409 saat nama sudah ada (case-insensitive)', async () => {
    mocks.getSessionUser.mockResolvedValue(adminBiasa)
    mocks.tambahMaster.mockResolvedValue({
      status: 'sudah_ada',
      item: { id: 'k1', name: 'Sastra', jumlahBuku: 3 },
    })

    const res = await tambahMasterRoute(
      permintaan('/api/admin/master/kategori', 'POST', { name: 'sastra' }),
      konteks('kategori')
    )
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: 'Kategori "Sastra" sudah ada.' })
    expect(mocks.catatAudit).not.toHaveBeenCalled()
  })

  it('PATCH mengubah nama, mencatat nilai lama/baru, dan memetakan kesalahan 409', async () => {
    mocks.getSessionUser.mockResolvedValue(adminBiasa)
    mocks.findUniqueCategory.mockResolvedValue({ id: 'k1', name: 'Sastra' })
    mocks.ubahNamaMaster.mockResolvedValue({ id: 'k1', name: 'Sastra Indonesia', jumlahBuku: 2 })

    const res = await ubahMasterRoute(
      permintaan('/api/admin/master/kategori', 'PATCH', { id: 'k1', name: 'Sastra Indonesia' }),
      konteks('kategori')
    )
    expect(res.status).toBe(200)
    expect(mocks.catatAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'UBAH_KATEGORI',
        oldValue: { id: 'k1', name: 'Sastra' },
        newValue: { id: 'k1', name: 'Sastra Indonesia' },
      })
    )

    mocks.ubahNamaMaster.mockRejectedValueOnce(
      new KesalahanMaster('Kategori "Fiksi" sudah ada.', 409)
    )
    const bentrok = await ubahMasterRoute(
      permintaan('/api/admin/master/kategori', 'PATCH', { id: 'k1', name: 'Fiksi' }),
      konteks('kategori')
    )
    expect(bentrok.status).toBe(409)
    expect(await bentrok.json()).toEqual({ error: 'Kategori "Fiksi" sudah ada.' })
  })

  it('PATCH menolak ID kosong dengan 400 tanpa menulis audit', async () => {
    mocks.getSessionUser.mockResolvedValue(adminBiasa)

    const res = await ubahMasterRoute(
      permintaan('/api/admin/master/penulis', 'PATCH', { name: 'Nadia' }),
      konteks('penulis')
    )
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'ID data master wajib diisi' })
    expect(mocks.ubahNamaMaster).not.toHaveBeenCalled()
    expect(mocks.catatAudit).not.toHaveBeenCalled()
  })

  it('DELETE menolak data yang masih dipakai dengan 409 dan mencatat audit saat berhasil', async () => {
    mocks.getSessionUser.mockResolvedValue(adminBiasa)
    mocks.hapusMaster.mockRejectedValueOnce(
      new KesalahanMaster('Penerbit "Pustaka Akira" masih digunakan oleh 2 buku.', 409)
    )
    const gagal = await hapusMasterRoute(
      permintaan('/api/admin/master/penerbit?id=r1', 'DELETE'),
      konteks('penerbit')
    )
    expect(gagal.status).toBe(409)
    expect(await gagal.json()).toMatchObject({
      error: expect.stringContaining('masih digunakan oleh 2 buku'),
    })
    expect(mocks.catatAudit).not.toHaveBeenCalled()

    mocks.hapusMaster.mockResolvedValueOnce({ id: 'r2', name: 'Penerbit Bebas' })
    const berhasil = await hapusMasterRoute(
      permintaan('/api/admin/master/penerbit?id=r2', 'DELETE'),
      konteks('penerbit')
    )
    expect(berhasil.status).toBe(200)
    expect(mocks.hapusMaster).toHaveBeenLastCalledWith(expect.anything(), 'penerbit', 'r2')
    expect(mocks.catatAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'HAPUS_PENERBIT',
        targetId: 'r2',
        oldValue: { id: 'r2', name: 'Penerbit Bebas' },
      })
    )
  })
})
