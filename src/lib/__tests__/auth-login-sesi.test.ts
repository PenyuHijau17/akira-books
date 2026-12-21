import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
  sessionCreate: vi.fn(),
  sessionDeleteMany: vi.fn(),
  verifyPassword: vi.fn(),
  generateSessionToken: vi.fn(() => 'token-sesi-baru'),
  hashToken: vi.fn((token: string) => `hash:${token}`),
  tentukanTujuanSetelahLogin: vi.fn(() => '/admin'),
}))

vi.mock('@/lib/prisma', () => ({
  default: () => ({
    user: { findUnique: mocks.userFindUnique },
    session: { create: mocks.sessionCreate, deleteMany: mocks.sessionDeleteMany },
  }),
}))
vi.mock('@/lib/auth', () => ({
  SESSION_COOKIE: 'akira_session',
  hashPassword: vi.fn(),
  verifyPassword: mocks.verifyPassword,
  generateSessionToken: mocks.generateSessionToken,
  hashToken: mocks.hashToken,
  parseSessionToken: vi.fn(() => null),
  getSessionUser: vi.fn(async () => null),
}))
vi.mock('@/lib/otp', () => ({ kirimKodeOtp: vi.fn() }))
vi.mock('@/lib/admin-dashboard', () => ({
  tentukanTujuanSetelahLogin: mocks.tentukanTujuanSetelahLogin,
}))

import { POST } from '@/app/api/auth/route'

const ADMIN = {
  id: 'admin-1',
  email: 'admin@example.test',
  name: 'Admin Uji',
  passwordHash: 'hash-admin',
  avatarUrl: null,
  avatarCropZoom: null,
  avatarCropX: null,
  avatarCropY: null,
  role: 'ADMIN_UTAMA',
  isActive: true,
}

function permintaanLogin(email: string, password: string) {
  return new Request('http://localhost/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'login', email, password }),
  })
}

describe('Login tidak mencabut sesi aktif lain (perbaikan 401 riwayat)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.sessionCreate.mockResolvedValue({})
    mocks.sessionDeleteMany.mockResolvedValue({ count: 0 })
    mocks.verifyPassword.mockReturnValue(true)
    mocks.generateSessionToken.mockReturnValue('token-sesi-baru')
  })

  it('membuat sesi baru dan hanya membersihkan sesi kedaluwarsa milik user', async () => {
    mocks.userFindUnique.mockResolvedValue(ADMIN)
    const res = await POST(permintaanLogin('login-sesi-1@example.test', 'rahasia-123'))
    expect(res.status).toBe(200)

    const cookie = res.headers.get('set-cookie') || ''
    expect(cookie).toContain('akira_session=token-sesi-baru')
    expect(cookie).toContain('HttpOnly')

    expect(mocks.sessionCreate).toHaveBeenCalledTimes(1)
    expect(mocks.sessionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: ADMIN.id,
        tokenHash: 'hash:token-sesi-baru',
        expiresAt: expect.any(Date),
      }),
    })

    // Sesi aktif lain (perangkat/tab lain) tidak boleh ikut dihapus.
    expect(mocks.sessionDeleteMany).toHaveBeenCalledWith({
      where: { userId: ADMIN.id, expiresAt: { lte: expect.any(Date) } },
    })
    const panggilanMentah = mocks.sessionDeleteMany.mock.calls.map((call) => call[0])
    expect(
      panggilanMentah.some(
        (arg) =>
          arg?.where?.userId === ADMIN.id &&
          Object.keys(arg.where).length === 1
      )
    ).toBe(false)
  })

  it('menolak kata sandi salah tanpa membuat atau menghapus sesi', async () => {
    mocks.userFindUnique.mockResolvedValue(ADMIN)
    mocks.verifyPassword.mockReturnValue(false)

    const res = await POST(permintaanLogin('login-sesi-2@example.test', 'salah'))
    expect(res.status).toBe(401)
    expect(mocks.sessionCreate).not.toHaveBeenCalled()
    expect(mocks.sessionDeleteMany).not.toHaveBeenCalled()
  })

  it('menolak akun nonaktif tanpa menerbitkan sesi', async () => {
    mocks.userFindUnique.mockResolvedValue({ ...ADMIN, isActive: false })

    const res = await POST(permintaanLogin('login-sesi-3@example.test', 'rahasia-123'))
    expect(res.status).toBe(401)
    expect(mocks.sessionCreate).not.toHaveBeenCalled()
    expect(mocks.sessionDeleteMany).not.toHaveBeenCalled()
  })
})
