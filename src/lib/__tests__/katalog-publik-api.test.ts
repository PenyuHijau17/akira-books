import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * API katalog & penanda buku:
 * - Buku NONAKTIF disembunyikan dari publik/pelanggan (hanya tampil untuk Admin).
 * - Endpoint daftar penanda buku khusus Admin (GR-02) dengan DTO daftar putih (GR-03).
 */
const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  bookFindMany: vi.fn(async (_args?: any) => [] as any[]),
  bookCount: vi.fn(async (_args?: any) => 0),
  bookFindFirst: vi.fn(async (_args?: any) => null as any),
  bookFindUnique: vi.fn(async (_args?: any) => null as any),
  bookCategoryFindMany: vi.fn(async (_args?: any) => [] as any[]),
  categoryFindMany: vi.fn(async (_args?: any) => [] as any[]),
  categoryFindUnique: vi.fn(async (_args?: any) => null as any),
  authorFindMany: vi.fn(async (_args?: any) => [] as any[]),
  publisherFindMany: vi.fn(async (_args?: any) => [] as any[]),
  wishlistFindMany: vi.fn(async (_args?: any) => [] as any[]),
  userFindMany: vi.fn(async (_args?: any) => [] as any[]),
}))

const client: any = {
  book: {
    findMany: mocks.bookFindMany,
    count: mocks.bookCount,
    findFirst: mocks.bookFindFirst,
    findUnique: mocks.bookFindUnique,
  },
  bookCategory: { findMany: mocks.bookCategoryFindMany },
  category: {
    findMany: mocks.categoryFindMany,
    findUnique: mocks.categoryFindUnique,
  },
  author: { findMany: mocks.authorFindMany },
  publisher: { findMany: mocks.publisherFindMany },
  wishlistItem: { findMany: mocks.wishlistFindMany },
  user: { findMany: mocks.userFindMany },
}

vi.mock('@/lib/auth', () => ({ getSessionUser: mocks.getSessionUser }))
vi.mock('@/lib/prisma', () => ({ default: () => client }))

import { GET as GET_KATALOG } from '@/app/api/katalog/route'
import { GET as GET_KATALOG_SLUG } from '@/app/api/katalog/[slug]/route'
import { GET as GET_PENANDAI } from '@/app/api/admin/buku/[id]/ditandai/route'

const sesi = (role: string | null) =>
  mocks.getSessionUser.mockResolvedValue(
    role
      ? { id: 'u-sesi', email: 'sesi@example.test', name: 'Sesi', role, isActive: true }
      : null
  )

const bukuNonaktif = {
  id: 'b-nonaktif',
  code: 'BK-099',
  title: 'Buku Tersembunyi',
  author: 'Anon',
  publisher: null,
  publishYear: null,
  imageUrl: null,
  description: null,
  sellingPrice: 50000,
  stockTotal: 2,
  status: 'NONAKTIF',
  categoryId: 'kat-1',
  discountType: null,
  discountValue: null,
  discountStartAt: null,
  discountEndAt: null,
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getSessionUser.mockResolvedValue(null)
  mocks.bookFindMany.mockResolvedValue([])
  mocks.bookCount.mockResolvedValue(0)
  mocks.bookFindFirst.mockResolvedValue(null)
  mocks.bookFindUnique.mockResolvedValue(null)
  mocks.bookCategoryFindMany.mockResolvedValue([])
  mocks.categoryFindMany.mockResolvedValue([])
  mocks.categoryFindUnique.mockResolvedValue(null)
  mocks.authorFindMany.mockResolvedValue([])
  mocks.publisherFindMany.mockResolvedValue([])
  mocks.wishlistFindMany.mockResolvedValue([])
  mocks.userFindMany.mockResolvedValue([])
})

describe('GET /api/katalog — visibilitas NONAKTIF', () => {
  it('pengunjung/pelanggan: query buku mengecualikan status NONAKTIF', async () => {
    sesi(null)
    const res = await GET_KATALOG(new Request('http://localhost/api/katalog'))
    expect(res.status).toBe(200)
    const argPertama = mocks.bookFindMany.mock.calls[0]?.[0] as any
    expect(argPertama.where).toEqual({ status: { not: 'NONAKTIF' } })
    expect(mocks.bookCount).toHaveBeenCalledWith({
      where: { status: { not: 'NONAKTIF' } },
    })
  })

  it('pelanggan yang meminta filter NONAKTIF mendapat hasil kosong', async () => {
    sesi('CUSTOMER')
    const res = await GET_KATALOG(
      new Request('http://localhost/api/katalog?status=NONAKTIF')
    )
    expect(res.status).toBe(200)
    const argPertama = mocks.bookFindMany.mock.calls[0]?.[0] as any
    expect(argPertama.where).toEqual({ status: { in: [] } })
  })

  it('admin tetap dapat melihat buku NONAKTIF', async () => {
    sesi('ADMIN_BIASA')
    const res = await GET_KATALOG(
      new Request('http://localhost/api/katalog?status=NONAKTIF')
    )
    expect(res.status).toBe(200)
    const argPertama = mocks.bookFindMany.mock.calls[0]?.[0] as any
    expect(argPertama.where).toEqual({ status: 'NONAKTIF' })
  })
})

describe('GET /api/katalog/[slug] — visibilitas NONAKTIF', () => {
  it('publik mendapat daftar kosong untuk buku NONAKTIF', async () => {
    sesi(null)
    mocks.bookFindFirst.mockResolvedValue(bukuNonaktif)
    const res = await GET_KATALOG_SLUG(
      new Request('http://localhost/api/katalog/bk-099'),
      { params: Promise.resolve({ slug: 'bk-099' }) }
    )
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ books: [], total: 0 })
  })

  it('admin tetap mendapat detail buku NONAKTIF', async () => {
    sesi('ADMIN_UTAMA')
    mocks.bookFindFirst.mockResolvedValue(bukuNonaktif)
    mocks.categoryFindUnique.mockResolvedValue({ name: 'Fiksi' })
    const res = await GET_KATALOG_SLUG(
      new Request('http://localhost/api/katalog/bk-099'),
      { params: Promise.resolve({ slug: 'bk-099' }) }
    )
    const isi = await res.json()
    expect(res.status).toBe(200)
    expect(isi.total).toBe(1)
    expect(isi.books[0].code).toBe('BK-099')
  })
})

describe('GET /api/admin/buku/[id]/ditandai — daftar penanda buku', () => {
  const konteks = (id = 'b-1') => ({ params: Promise.resolve({ id }) })
  const permintaan = () => new Request('http://localhost/api/admin/buku/b-1/ditandai')

  it('menolak pengunjung (401) dan non-admin (403)', async () => {
    sesi(null)
    expect((await GET_PENANDAI(permintaan(), konteks())).status).toBe(401)

    sesi('CUSTOMER')
    expect((await GET_PENANDAI(permintaan(), konteks())).status).toBe(403)
  })

  it('mengembalikan daftar akun penanda dengan DTO aman tanpa passwordHash', async () => {
    sesi('ADMIN_BIASA')
    mocks.bookFindUnique.mockResolvedValue({ id: 'b-1', title: 'Buku Uji' })
    mocks.wishlistFindMany.mockResolvedValue([
      { userId: 'u-1', createdAt: new Date('2026-12-20T02:00:00.000Z') },
      { userId: 'u-2', createdAt: new Date('2026-12-19T02:00:00.000Z') },
    ])
    mocks.userFindMany.mockResolvedValue([
      {
        id: 'u-1',
        name: 'Ani Lestari',
        email: 'ani@example.test',
        whatsapp: '081234567890',
        avatarUrl: null,
        role: 'CUSTOMER',
        isActive: true,
        createdAt: new Date('2026-01-02T03:00:00.000Z'),
        passwordHash: 'rahasia-tidak-boleh-bocor',
      },
      {
        id: 'u-2',
        name: '',
        email: 'budi@example.test',
        whatsapp: null,
        avatarUrl: null,
        role: 'CUSTOMER',
        isActive: false,
        createdAt: new Date('2026-02-02T03:00:00.000Z'),
        passwordHash: 'rahasia-tidak-boleh-bocor',
      },
    ])

    const res = await GET_PENANDAI(permintaan(), konteks())
    expect(res.status).toBe(200)
    const isi = await res.json()
    expect(isi.total).toBe(2)
    expect(isi.penandai[0]).toMatchObject({
      id: 'u-1',
      nama: 'Ani Lestari',
      email: 'ani@example.test',
      peran: 'CUSTOMER',
    })
    expect(isi.penandai[1].nama).toBe('Tanpa nama')
    expect(JSON.stringify(isi)).not.toContain('passwordHash')
    expect(JSON.stringify(isi)).not.toContain('rahasia-tidak-boleh-bocor')
  })

  it('mengembalikan 404 jika buku tidak ditemukan', async () => {
    sesi('ADMIN_UTAMA')
    mocks.bookFindUnique.mockResolvedValue(null)
    const res = await GET_PENANDAI(permintaan(), konteks('b-hilang'))
    expect(res.status).toBe(404)
  })
})
