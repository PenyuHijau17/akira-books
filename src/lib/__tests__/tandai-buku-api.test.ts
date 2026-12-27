import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * API Tandai Buku: pelanggan tidak boleh melihat/menandai buku NONAKTIF.
 */
const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  wishlistFindMany: vi.fn(async (_args?: any) => [] as any[]),
  bookFindMany: vi.fn(async (_args?: any) => [] as any[]),
  bookFindUnique: vi.fn(async (_args?: any) => null as any),
  categoryFindMany: vi.fn(async (_args?: any) => [] as any[]),
  bookCategoryFindMany: vi.fn(async (_args?: any) => [] as any[]),
}))

const client: any = {
  wishlistItem: { findMany: mocks.wishlistFindMany },
  book: { findMany: mocks.bookFindMany, findUnique: mocks.bookFindUnique },
  category: { findMany: mocks.categoryFindMany },
  bookCategory: { findMany: mocks.bookCategoryFindMany },
}

vi.mock('@/lib/auth', () => ({ getSessionUser: mocks.getSessionUser }))
vi.mock('@/lib/prisma', () => ({ default: () => client }))

import { GET, POST } from '@/app/api/tandai-buku/route'

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getSessionUser.mockResolvedValue({
    id: 'u-1',
    email: 'ani@example.test',
    name: 'Ani',
    role: 'CUSTOMER',
    isActive: true,
  })
  mocks.wishlistFindMany.mockResolvedValue([{ bookId: 'b-1' }])
  mocks.bookFindMany.mockResolvedValue([])
  mocks.bookFindUnique.mockResolvedValue(null)
  mocks.categoryFindMany.mockResolvedValue([])
  mocks.bookCategoryFindMany.mockResolvedValue([])
})

describe('API /api/tandai-buku — buku NONAKTIF', () => {
  it('GET ?detail=1 menyaring buku NONAKTIF', async () => {
    const res = await GET(
      new Request('http://localhost/api/tandai-buku?detail=1')
    )
    expect(res.status).toBe(200)
    const arg = mocks.bookFindMany.mock.calls[0]?.[0] as any
    expect(arg.where).toEqual({
      id: { in: ['b-1'] },
      status: { not: 'NONAKTIF' },
    })
  })

  it('POST menolak penandaan buku NONAKTIF', async () => {
    mocks.bookFindUnique.mockResolvedValue({
      id: 'b-1',
      title: 'Buku Tersembunyi',
      status: 'NONAKTIF',
    })
    const res = await POST(
      new Request('http://localhost/api/tandai-buku', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookId: 'b-1' }),
      })
    )
    expect(res.status).toBe(404)
  })
})
