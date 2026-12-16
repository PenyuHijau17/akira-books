import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Lupa Kata Sandi via OTP email (Nodemailer Gmail SMTP).
 *
 * Cakupan:
 * - helper murni: hash OTP, masa berlaku 5 menit, jeda kirim 60 detik;
 * - pengiriman: anti-enumerasi email, akun nonaktif, cooldown 429, dan
 *   kegagalan pengiriman email;
 * - verifikasi tahap 2: kode valid tidak dihapus, kode salah menambah attempts,
 *   kedaluwarsa, batas 5 percobaan, akun nonaktif;
 * - reset: OTP salah (attempts bertambah), kedaluwarsa, batas 5 percobaan,
 *   sukses (ganti sandi + cabut sesi + audit tanpa kata sandi);
 * - route HTTP: kode status dan pesan generik.
 */

const mocks = vi.hoisted(() => ({
  otpFindFirst: vi.fn(),
  otpDeleteMany: vi.fn(),
  otpCreate: vi.fn(),
  otpUpdate: vi.fn(),
  userFindUnique: vi.fn(),
  userUpdate: vi.fn(),
  sessionDeleteMany: vi.fn(),
  transaction: vi.fn(),
  catatAudit: vi.fn(),
  hashPassword: vi.fn((sandi: string) => `scrypt:${sandi}`),
  kirimEmailKeTerminal: vi.fn(),
  createTransport: vi.fn(),
  kirimEmailSmtp: vi.fn(),
}))

const client: any = {
  otpCode: {
    findFirst: (...args: any[]) => mocks.otpFindFirst(...args),
    deleteMany: (...args: any[]) => mocks.otpDeleteMany(...args),
    create: (...args: any[]) => mocks.otpCreate(...args),
    update: (...args: any[]) => mocks.otpUpdate(...args),
  },
  user: {
    findUnique: (...args: any[]) => mocks.userFindUnique(...args),
    update: (...args: any[]) => mocks.userUpdate(...args),
  },
  session: {
    deleteMany: (...args: any[]) => mocks.sessionDeleteMany(...args),
  },
  $transaction: (...args: any[]) => mocks.transaction(...args),
}

vi.mock('@/lib/prisma', () => ({ default: () => client }))
vi.mock('@/lib/auth', () => ({
  SESSION_COOKIE: 'akira_session',
  hashPassword: mocks.hashPassword,
  verifyPassword: vi.fn(),
  generateSessionToken: vi.fn(() => 'token-sesi'),
  hashToken: vi.fn((token: string) => `hash:${token}`),
  parseSessionToken: vi.fn(() => null),
  getSessionUser: vi.fn(async () => null),
  kirimEmailKeTerminal: mocks.kirimEmailKeTerminal,
}))
vi.mock('@/lib/pembayaranServer', () => ({ catatAudit: mocks.catatAudit }))
vi.mock('@/lib/admin-dashboard', () => ({
  tentukanTujuanSetelahLogin: vi.fn(() => '/katalog'),
}))
vi.mock('nodemailer', () => ({
  createTransport: (...args: any[]) => {
    mocks.createTransport(...args)
    return {
      sendMail: (...kirim: any[]) => mocks.kirimEmailSmtp(...kirim),
    }
  },
}))

import {
  MAKS_PERCOBAAN_OTP,
  MASA_BERLAKU_OTP_MS,
  NAMA_PENGIRIM_OTP,
  buatKodeOtp,
  hashOtp,
  kirimKodeOtp,
  resetKataSandiDenganOtp,
  sisaDetikCooldown,
  validasiFormatEmail,
  validasiFormatOtp,
  verifikasiKodeOtp,
} from '@/lib/otp'
import { POST as kirimOtpRoute } from '@/app/api/auth/forgot-password/send-otp/route'
import { POST as verifikasiOtpRoute } from '@/app/api/auth/forgot-password/verify-otp/route'
import { POST as resetRoute } from '@/app/api/auth/forgot-password/reset/route'
import { POST as authRoute } from '@/app/api/auth/route'

const penggunaAktif = {
  id: 'user-1',
  email: 'ana@example.test',
  role: 'CUSTOMER',
  isActive: true,
}

const sekarang = new Date('2026-12-14T03:00:00.000Z')

function permintaan(url: string, body: unknown) {
  return new Request(`http://localhost${url}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

function otpTersimpan(overrides: Record<string, unknown> = {}) {
  return {
    id: 'otp-1',
    email: 'ana@example.test',
    codeHash: hashOtp('123456'),
    attempts: 0,
    expiresAt: new Date(Date.now() + 4 * 60 * 1000),
    createdAt: sekarang,
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.otpDeleteMany.mockResolvedValue({ count: 1 })
  mocks.otpCreate.mockResolvedValue({})
  mocks.sessionDeleteMany.mockResolvedValue({ count: 0 })
  mocks.userUpdate.mockResolvedValue({})
  mocks.catatAudit.mockResolvedValue(undefined)
  mocks.transaction.mockImplementation((fn: any) => fn(client))
  delete process.env.GMAIL_USER
  delete process.env.GMAIL_APP_PASSWORD
})

afterEach(() => {
  delete process.env.GMAIL_USER
  delete process.env.GMAIL_APP_PASSWORD
})

describe('helper OTP', () => {
  it('membuat kode 6 digit, hash konsisten, dan masa berlaku 5 menit', () => {
    const { kode, codeHash, expiresAt } = buatKodeOtp(sekarang)

    expect(kode).toMatch(/^\d{6}$/)
    expect(codeHash).toBe(hashOtp(kode))
    expect(codeHash).not.toBe(kode)
    expect(expiresAt.getTime()).toBe(sekarang.getTime() + MASA_BERLAKU_OTP_MS)
  })

  it('memvalidasi format email dan kode OTP', () => {
    expect(validasiFormatEmail('ana@example.test')).toBe(true)
    expect(validasiFormatEmail('ana@example')).toBe(false)
    expect(validasiFormatEmail('')).toBe(false)

    expect(validasiFormatOtp('123456')).toBe(true)
    expect(validasiFormatOtp('12345')).toBe(false)
    expect(validasiFormatOtp('12345a')).toBe(false)
  })

  it('menghitung jeda kirim 60 detik', () => {
    expect(sisaDetikCooldown(sekarang, sekarang)).toBe(60)
    expect(
      sisaDetikCooldown(
        new Date(sekarang.getTime() - 30_000),
        sekarang
      )
    ).toBe(30)
    expect(
      sisaDetikCooldown(
        new Date(sekarang.getTime() - 60_000),
        sekarang
      )
    ).toBe(0)
  })
})

describe('kirimKodeOtp', () => {
  it('menolak format email tidak valid tanpa menyentuh database', async () => {
    const hasil = await kirimKodeOtp('bukan-email')

    expect(hasil).toEqual({ status: 'email-tidak-valid' })
    expect(mocks.otpFindFirst).not.toHaveBeenCalled()
    expect(mocks.otpCreate).not.toHaveBeenCalled()
  })

  it('tetap generik untuk email tidak terdaftar (anti-enumerasi)', async () => {
    mocks.otpFindFirst.mockResolvedValue(null)
    mocks.userFindUnique.mockResolvedValue(null)

    const hasil = await kirimKodeOtp('tidak-ada@example.test', { sekarang })

    expect(hasil).toEqual({ status: 'terkirim' })
    expect(mocks.otpCreate).not.toHaveBeenCalled()
    expect(mocks.kirimEmailKeTerminal).not.toHaveBeenCalled()
  })

  it('tidak mengirim OTP untuk akun nonaktif', async () => {
    mocks.otpFindFirst.mockResolvedValue(null)
    mocks.userFindUnique.mockResolvedValue({
      ...penggunaAktif,
      isActive: false,
    })

    const hasil = await kirimKodeOtp('ana@example.test', { sekarang })

    expect(hasil).toEqual({ status: 'terkirim' })
    expect(mocks.otpCreate).not.toHaveBeenCalled()
    expect(mocks.kirimEmailKeTerminal).not.toHaveBeenCalled()
  })

  it('menolak permintaan baru dalam jeda 60 detik', async () => {
    mocks.otpFindFirst.mockResolvedValue(
      otpTersimpan({ createdAt: new Date(sekarang.getTime() - 20_000) })
    )

    const hasil = await kirimKodeOtp('ana@example.test', { sekarang })

    expect(hasil).toEqual({ status: 'terlalu-cepat', sisaDetik: 40 })
    expect(mocks.otpCreate).not.toHaveBeenCalled()
    expect(mocks.userFindUnique).not.toHaveBeenCalled()
  })

  it('menyimpan hash OTP baru dan mengirim kode untuk akun aktif', async () => {
    mocks.otpFindFirst.mockResolvedValue(null)
    mocks.userFindUnique.mockResolvedValue(penggunaAktif)

    const hasil = await kirimKodeOtp(' Ana@Example.Test ', { sekarang })

    expect(hasil).toEqual({ status: 'terkirim' })
    expect(mocks.otpDeleteMany).toHaveBeenCalledWith({
      where: { email: 'ana@example.test' },
    })

    const data = mocks.otpCreate.mock.calls[0][0].data
    expect(data.email).toBe('ana@example.test')
    expect(data.expiresAt.getTime()).toBe(
      sekarang.getTime() + MASA_BERLAKU_OTP_MS
    )

    const [, , isiEmail] = mocks.kirimEmailKeTerminal.mock.calls[0]
    const kode = String(isiEmail).match(/(\d{6})/)?.[1]
    expect(kode).toBeTruthy()
    expect(data.codeHash).toBe(hashOtp(String(kode)))
  })

  it('memakai Gmail SMTP bila GMAIL_USER dan GMAIL_APP_PASSWORD tersedia', async () => {
    process.env.GMAIL_USER = 'akirabooks@gmail.com'
    process.env.GMAIL_APP_PASSWORD = 'sandi-aplikasi'
    mocks.otpFindFirst.mockResolvedValue(null)
    mocks.userFindUnique.mockResolvedValue(penggunaAktif)
    mocks.kirimEmailSmtp.mockResolvedValue({ accepted: ['ana@example.test'] })

    const hasil = await kirimKodeOtp('ana@example.test', { sekarang })

    expect(hasil).toEqual({ status: 'terkirim' })
    expect(mocks.createTransport).toHaveBeenCalledWith({
      service: 'gmail',
      auth: { user: 'akirabooks@gmail.com', pass: 'sandi-aplikasi' },
    })
    expect(mocks.kirimEmailSmtp).toHaveBeenCalledTimes(1)

    const kiriman = mocks.kirimEmailSmtp.mock.calls[0][0]
    expect(kiriman.from).toBe(
      `${NAMA_PENGIRIM_OTP} <akirabooks@gmail.com>`
    )
    expect(kiriman.to).toBe('ana@example.test')
    expect(kiriman.text).toMatch(/\d{6}/)
  })

  it('jatuh ke log terminal bila kredensial Gmail tidak lengkap', async () => {
    process.env.GMAIL_USER = 'akirabooks@gmail.com'
    mocks.otpFindFirst.mockResolvedValue(null)
    mocks.userFindUnique.mockResolvedValue(penggunaAktif)

    const hasil = await kirimKodeOtp('ana@example.test', { sekarang })

    expect(hasil).toEqual({ status: 'terkirim' })
    expect(mocks.createTransport).not.toHaveBeenCalled()
    expect(mocks.kirimEmailKeTerminal).toHaveBeenCalledTimes(1)
  })

  it('menghapus kode bila pengiriman email gagal', async () => {
    const konsolError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.otpFindFirst.mockResolvedValue(null)
    mocks.userFindUnique.mockResolvedValue(penggunaAktif)

    const hasil = await kirimKodeOtp('ana@example.test', {
      sekarang,
      kirimEmail: vi.fn().mockRejectedValue(new Error('smtp mati')),
    })

    expect(hasil).toEqual({ status: 'gagal-kirim' })
    expect(mocks.otpCreate).toHaveBeenCalledTimes(1)
    expect(mocks.otpDeleteMany).toHaveBeenCalledTimes(2)
    konsolError.mockRestore()
  })
})

describe('resetKataSandiDenganOtp', () => {
  it('menolak input yang tidak sesuai format', async () => {
    const hasil = await resetKataSandiDenganOtp({
      email: 'bukan-email',
      otp: '123456',
      kataSandiBaru: 'rahasia123',
    })

    expect(hasil).toEqual({ status: 'input-tidak-valid' })
    expect(mocks.otpFindFirst).not.toHaveBeenCalled()
  })

  it('menolak kata sandi kurang dari 8 karakter', async () => {
    const hasil = await resetKataSandiDenganOtp({
      email: 'ana@example.test',
      otp: '123456',
      kataSandiBaru: 'pendek',
    })

    expect(hasil).toEqual({ status: 'sandi-lemah' })
  })

  it('mengembalikan otp-tidak-ditemukan bila kode belum pernah diminta', async () => {
    mocks.otpFindFirst.mockResolvedValue(null)

    const hasil = await resetKataSandiDenganOtp(
      {
        email: 'ana@example.test',
        otp: '123456',
        kataSandiBaru: 'rahasia123',
      },
      { sekarang }
    )

    expect(hasil).toEqual({ status: 'otp-tidak-ditemukan' })
  })

  it('menolak kode yang sudah melewati batas 5 percobaan', async () => {
    mocks.otpFindFirst.mockResolvedValue(
      otpTersimpan({ attempts: MAKS_PERCOBAAN_OTP })
    )

    const hasil = await resetKataSandiDenganOtp(
      {
        email: 'ana@example.test',
        otp: '123456',
        kataSandiBaru: 'rahasia123',
      },
      { sekarang }
    )

    expect(hasil).toEqual({ status: 'terlalu-banyak-percobaan' })
    expect(mocks.otpUpdate).not.toHaveBeenCalled()
  })

  it('menolak kode yang sudah kedaluwarsa', async () => {
    mocks.otpFindFirst.mockResolvedValue(
      otpTersimpan({ expiresAt: new Date(sekarang.getTime() - 1000) })
    )

    const hasil = await resetKataSandiDenganOtp(
      {
        email: 'ana@example.test',
        otp: '123456',
        kataSandiBaru: 'rahasia123',
      },
      { sekarang }
    )

    expect(hasil).toEqual({ status: 'otp-kedaluwarsa' })
    expect(mocks.userUpdate).not.toHaveBeenCalled()
  })

  it('menambah attempts dan melaporkan sisa percobaan saat kode salah', async () => {
    mocks.otpFindFirst.mockResolvedValue(otpTersimpan())
    mocks.otpUpdate.mockResolvedValue({ attempts: 2 })

    const hasil = await resetKataSandiDenganOtp(
      {
        email: 'ana@example.test',
        otp: '999999',
        kataSandiBaru: 'rahasia123',
      },
      { sekarang }
    )

    expect(hasil).toEqual({ status: 'otp-salah', sisaPercobaan: 3 })
    expect(mocks.otpUpdate).toHaveBeenCalledWith({
      where: { id: 'otp-1' },
      data: { attempts: { increment: 1 } },
    })
    expect(mocks.userUpdate).not.toHaveBeenCalled()
  })

  it('menolak reset untuk akun yang sudah nonaktif', async () => {
    mocks.otpFindFirst.mockResolvedValue(otpTersimpan())
    mocks.userFindUnique.mockResolvedValue({
      ...penggunaAktif,
      isActive: false,
    })

    const hasil = await resetKataSandiDenganOtp(
      {
        email: 'ana@example.test',
        otp: '123456',
        kataSandiBaru: 'rahasia123',
      },
      { sekarang }
    )

    expect(hasil).toEqual({ status: 'akun-tidak-aktif' })
    expect(mocks.userUpdate).not.toHaveBeenCalled()
    expect(mocks.sessionDeleteMany).not.toHaveBeenCalled()
  })

  it('mengganti sandi, mencabut sesi, dan mencatat audit tanpa kata sandi', async () => {
    mocks.otpFindFirst.mockResolvedValue(otpTersimpan())
    mocks.userFindUnique.mockResolvedValue(penggunaAktif)

    const hasil = await resetKataSandiDenganOtp(
      {
        email: 'ana@example.test',
        otp: '123456',
        kataSandiBaru: 'rahasia123',
      },
      { sekarang }
    )

    expect(hasil).toEqual({ status: 'sukses' })
    expect(mocks.hashPassword).toHaveBeenCalledWith('rahasia123')
    expect(mocks.userUpdate).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { passwordHash: 'scrypt:rahasia123' },
    })
    expect(mocks.otpDeleteMany).toHaveBeenCalledWith({
      where: { email: 'ana@example.test' },
    })
    expect(mocks.sessionDeleteMany).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
    })

    expect(mocks.catatAudit).toHaveBeenCalledTimes(1)
    const audit = mocks.catatAudit.mock.calls[0][0]
    expect(audit.action).toBe('RESET_KATA_SANDI')
    expect(audit.targetId).toBe('user-1')
    expect(JSON.stringify(audit)).not.toContain('rahasia123')
    expect(JSON.stringify(audit)).not.toContain('scrypt:')
  })
})

describe('verifikasiKodeOtp (tahap 2)', () => {
  it('menolak format email/kode yang tidak valid', async () => {
    expect(
      await verifikasiKodeOtp({ email: 'bukan-email', otp: '123456' })
    ).toEqual({ status: 'input-tidak-valid' })
    expect(
      await verifikasiKodeOtp({ email: 'ana@example.test', otp: '12345' })
    ).toEqual({ status: 'input-tidak-valid' })
    expect(mocks.otpFindFirst).not.toHaveBeenCalled()
  })

  it('menyatakan valid tanpa menghapus kode agar reset tahap 3 bisa memakainya', async () => {
    mocks.otpFindFirst.mockResolvedValue(otpTersimpan())
    mocks.userFindUnique.mockResolvedValue(penggunaAktif)

    const hasil = await verifikasiKodeOtp(
      { email: 'ana@example.test', otp: '123456' },
      { sekarang }
    )

    expect(hasil).toEqual({ status: 'valid' })
    expect(mocks.otpDeleteMany).not.toHaveBeenCalled()
    expect(mocks.otpUpdate).not.toHaveBeenCalled()
    expect(mocks.userUpdate).not.toHaveBeenCalled()
  })

  it('menambah attempts dan melaporkan sisa percobaan saat kode salah', async () => {
    mocks.otpFindFirst.mockResolvedValue(otpTersimpan())
    mocks.otpUpdate.mockResolvedValue({ attempts: 2 })

    const hasil = await verifikasiKodeOtp(
      { email: 'ana@example.test', otp: '999999' },
      { sekarang }
    )

    expect(hasil).toEqual({ status: 'otp-salah', sisaPercobaan: 3 })
    expect(mocks.otpUpdate).toHaveBeenCalledWith({
      where: { id: 'otp-1' },
      data: { attempts: { increment: 1 } },
    })
    expect(mocks.userFindUnique).not.toHaveBeenCalled()
  })

  it('menolak kode kedaluwarsa, percobaan habis, dan akun nonaktif', async () => {
    mocks.otpFindFirst.mockResolvedValue(
      otpTersimpan({ expiresAt: new Date(sekarang.getTime() - 1000) })
    )
    expect(
      await verifikasiKodeOtp(
        { email: 'ana@example.test', otp: '123456' },
        { sekarang }
      )
    ).toEqual({ status: 'otp-kedaluwarsa' })

    mocks.otpFindFirst.mockResolvedValue(
      otpTersimpan({ attempts: MAKS_PERCOBAAN_OTP })
    )
    expect(
      await verifikasiKodeOtp(
        { email: 'ana@example.test', otp: '123456' },
        { sekarang }
      )
    ).toEqual({ status: 'terlalu-banyak-percobaan' })

    mocks.otpFindFirst.mockResolvedValue(otpTersimpan())
    mocks.userFindUnique.mockResolvedValue({ ...penggunaAktif, isActive: false })
    expect(
      await verifikasiKodeOtp(
        { email: 'ana@example.test', otp: '123456' },
        { sekarang }
      )
    ).toEqual({ status: 'akun-tidak-aktif' })
  })
})

describe('POST /api/auth/forgot-password/verify-otp', () => {
  it('menjawab 200 saat kode valid', async () => {
    mocks.otpFindFirst.mockResolvedValue(otpTersimpan())
    mocks.userFindUnique.mockResolvedValue(penggunaAktif)

    const respons = await verifikasiOtpRoute(
      permintaan('/api/auth/forgot-password/verify-otp', {
        email: 'ana@example.test',
        otp: '123456',
      })
    )

    expect(respons.status).toBe(200)
    await expect(respons.json()).resolves.toMatchObject({
      success: true,
      message: expect.stringContaining('terverifikasi'),
    })
  })

  it('menjawab 400 dengan sisa percobaan saat kode salah', async () => {
    mocks.otpFindFirst.mockResolvedValue(otpTersimpan())
    mocks.otpUpdate.mockResolvedValue({ attempts: 1 })

    const respons = await verifikasiOtpRoute(
      permintaan('/api/auth/forgot-password/verify-otp', {
        email: 'ana@example.test',
        otp: '999999',
      })
    )

    expect(respons.status).toBe(400)
    await expect(respons.json()).resolves.toMatchObject({ sisaPercobaan: 4 })
  })

  it('menjawab 429 saat percobaan habis dan 403 untuk akun nonaktif', async () => {
    mocks.otpFindFirst.mockResolvedValue(
      otpTersimpan({ attempts: MAKS_PERCOBAAN_OTP })
    )
    const habis = await verifikasiOtpRoute(
      permintaan('/api/auth/forgot-password/verify-otp', {
        email: 'ana@example.test',
        otp: '123456',
      })
    )
    expect(habis.status).toBe(429)

    mocks.otpFindFirst.mockResolvedValue(otpTersimpan())
    mocks.userFindUnique.mockResolvedValue({ ...penggunaAktif, isActive: false })
    const nonaktif = await verifikasiOtpRoute(
      permintaan('/api/auth/forgot-password/verify-otp', {
        email: 'ana@example.test',
        otp: '123456',
      })
    )
    expect(nonaktif.status).toBe(403)
  })

  it('menjawab 400 untuk format input yang tidak valid', async () => {
    const respons = await verifikasiOtpRoute(
      permintaan('/api/auth/forgot-password/verify-otp', {
        email: 'salah',
        otp: '12',
      })
    )

    expect(respons.status).toBe(400)
  })
})

describe('POST /api/auth/forgot-password/send-otp', () => {
  it('menjawab 400 untuk format email tidak valid', async () => {
    const respons = await kirimOtpRoute(
      permintaan('/api/auth/forgot-password/send-otp', { email: 'salah' })
    )

    expect(respons.status).toBe(400)
    await expect(respons.json()).resolves.toMatchObject({
      error: 'Format email tidak valid.',
    })
  })

  it('menjawab 200 generik untuk email tidak terdaftar', async () => {
    mocks.otpFindFirst.mockResolvedValue(null)
    mocks.userFindUnique.mockResolvedValue(null)

    const respons = await kirimOtpRoute(
      permintaan('/api/auth/forgot-password/send-otp', {
        email: 'tidak-ada@example.test',
      })
    )

    expect(respons.status).toBe(200)
    await expect(respons.json()).resolves.toMatchObject({
      success: true,
      message: expect.stringContaining('Jika email terdaftar'),
    })
  })

  it('menjawab 429 beserta sisa detik saat masih dalam jeda', async () => {
    mocks.otpFindFirst.mockResolvedValue(
      otpTersimpan({ createdAt: new Date(Date.now() - 15_000) })
    )

    const respons = await kirimOtpRoute(
      permintaan('/api/auth/forgot-password/send-otp', {
        email: 'ana@example.test',
      })
    )

    expect(respons.status).toBe(429)
    const hasil = await respons.json()
    expect(hasil.sisaDetik).toBeGreaterThan(0)
    expect(hasil.sisaDetik).toBeLessThanOrEqual(60)
  })

  it('menjawab 502 bila pengiriman email gagal', async () => {
    const konsolError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mocks.otpFindFirst.mockResolvedValue(null)
    mocks.userFindUnique.mockResolvedValue(penggunaAktif)
    mocks.kirimEmailKeTerminal.mockImplementation(() => {
      throw new Error('smtp mati')
    })

    const respons = await kirimOtpRoute(
      permintaan('/api/auth/forgot-password/send-otp', {
        email: 'ana@example.test',
      })
    )

    expect(respons.status).toBe(502)
    konsolError.mockRestore()
  })
})

describe('POST /api/auth/forgot-password/reset', () => {
  it('menjawab 400 dengan sisa percobaan saat kode salah', async () => {
    mocks.otpFindFirst.mockResolvedValue(otpTersimpan())
    mocks.otpUpdate.mockResolvedValue({ attempts: 1 })

    const respons = await resetRoute(
      permintaan('/api/auth/forgot-password/reset', {
        email: 'ana@example.test',
        otp: '999999',
        newPassword: 'rahasia123',
      })
    )

    expect(respons.status).toBe(400)
    await expect(respons.json()).resolves.toMatchObject({
      sisaPercobaan: 4,
    })
  })

  it('menjawab 429 saat percobaan sudah habis', async () => {
    mocks.otpFindFirst.mockResolvedValue(
      otpTersimpan({ attempts: MAKS_PERCOBAAN_OTP })
    )

    const respons = await resetRoute(
      permintaan('/api/auth/forgot-password/reset', {
        email: 'ana@example.test',
        otp: '123456',
        newPassword: 'rahasia123',
      })
    )

    expect(respons.status).toBe(429)
  })

  it('menjawab 400 bila kata sandi baru terlalu pendek', async () => {
    const respons = await resetRoute(
      permintaan('/api/auth/forgot-password/reset', {
        email: 'ana@example.test',
        otp: '123456',
        newPassword: 'pendek',
      })
    )

    expect(respons.status).toBe(400)
    await expect(respons.json()).resolves.toMatchObject({
      error: 'Kata sandi minimal 8 karakter.',
    })
  })

  it('menjawab 200 saat kata sandi berhasil diperbarui', async () => {
    mocks.otpFindFirst.mockResolvedValue(otpTersimpan())
    mocks.userFindUnique.mockResolvedValue(penggunaAktif)

    const respons = await resetRoute(
      permintaan('/api/auth/forgot-password/reset', {
        email: 'ana@example.test',
        otp: '123456',
        newPassword: 'rahasia123',
      })
    )

    expect(respons.status).toBe(200)
    await expect(respons.json()).resolves.toMatchObject({
      success: true,
      message: expect.stringContaining('berhasil diperbarui'),
    })
  })
})

describe('POST /api/auth action lupa-password (kompatibilitas)', () => {
  it('memakai helper OTP yang sama dan tetap generik', async () => {
    mocks.otpFindFirst.mockResolvedValue(null)
    mocks.userFindUnique.mockResolvedValue(null)

    const respons = await authRoute(
      permintaan('/api/auth', {
        action: 'lupa-password',
        email: 'tidak-ada@example.test',
      })
    )

    expect(respons.status).toBe(200)
    await expect(respons.json()).resolves.toMatchObject({
      success: true,
      message: expect.stringContaining('kode OTP'),
    })
    expect(mocks.otpCreate).not.toHaveBeenCalled()
  })
})
