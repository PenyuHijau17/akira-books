// src/lib/otp.ts
// Lupa Kata Sandi via OTP email (6 digit) untuk seluruh peran.
//
// Alasan desain:
// - Kode OTP tidak pernah disimpan sebagai teks biasa; yang disimpan hanya
//   hash SHA-256 (tabel `OtpCode`), sehingga bocornya isi tabel tidak langsung
//   membocorkan kode yang masih berlaku.
// - Masa berlaku 5 menit, jeda kirim ulang 60 detik, dan maksimal 5 percobaan
//   salah mencegah brute force 6 digit.
// - Respons pengiriman selalu generik agar keberadaan akun tidak bocor
//   (anti-enumerasi email).
// - Pengiriman memakai Nodemailer dengan Gmail SMTP (`service: "gmail"`,
//   kredensial `GMAIL_USER` + `GMAIL_APP_PASSWORD`) sesuai keputusan pemilik
//   proyek (OD-05). Bila salah satu variabel kosong (mis. pengembangan lokal),
//   kode ditulis ke terminal server memakai abstraksi email yang sudah ada.
// - Reset kata sandi mencabut seluruh sesi aktif dan dicatat pada audit
//   append-only (GR-06). Tidak ada data modal/laba yang disentuh (GR-03).

import crypto from 'crypto'
import * as nodemailer from 'nodemailer'
import type { Prisma, PrismaClient } from '@/generated/prisma/client'
import prisma from '@/lib/prisma'
import { hashPassword, kirimEmailKeTerminal } from '@/lib/auth'
import { catatAudit } from '@/lib/pembayaranServer'

/** Panjang kode OTP (digit). */
export const PANJANG_OTP = 6

/** Kode OTP berlaku 5 menit. */
export const MASA_BERLAKU_OTP_MS = 5 * 60 * 1000

/** Jeda minimal antar permintaan kode untuk email yang sama. */
export const JEDA_KIRIM_OTP_MS = 60 * 1000

/** Maksimal percobaan salah sebelum kode dianggap hangus. */
export const MAKS_PERCOBAAN_OTP = 5

/** Nama tampilan pengirim email OTP (alamat diambil dari GMAIL_USER). */
export const NAMA_PENGIRIM_OTP = 'Akira Books'

/** Aksi audit untuk reset kata sandi mandiri. */
export const AKSI_AUDIT_RESET_SANDI = 'RESET_KATA_SANDI'

const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const POLA_OTP = /^\d{6}$/

type KlienOtp = PrismaClient | Prisma.TransactionClient

type OpsiKirimOtp = {
  client?: KlienOtp
  sekarang?: Date
  /** Pengiriman email dapat diganti saat pengujian. */
  kirimEmail?: (email: string, kode: string) => Promise<void>
}

type OpsiResetOtp = {
  client?: PrismaClient
  sekarang?: Date
}

export type HasilKirimOtp =
  | { status: 'email-tidak-valid' }
  | { status: 'terlalu-cepat'; sisaDetik: number }
  | { status: 'gagal-kirim' }
  | { status: 'terkirim' }

export type StatusResetSandi =
  | 'input-tidak-valid'
  | 'sandi-lemah'
  | 'otp-tidak-ditemukan'
  | 'otp-kedaluwarsa'
  | 'terlalu-banyak-percobaan'
  | 'otp-salah'
  | 'akun-tidak-aktif'
  | 'sukses'

export type HasilResetSandi =
  | { status: Exclude<StatusResetSandi, 'otp-salah'> }
  | { status: 'otp-salah'; sisaPercobaan: number }

/**
 * Hasil verifikasi kode OTP tanpa mengganti kata sandi.
 *
 * Dipakai tahap 2 alur Lupa Kata Sandi: kode harus lolos verifikasi server
 * sebelum formulir kata sandi baru ditampilkan. Kode tidak dihapus pada tahap
 * ini agar reset pada tahap 3 dapat memverifikasi ulang kode yang sama
 * (pertahanan berlapis).
 */
export type HasilVerifikasiOtp =
  | {
      status:
        | 'valid'
        | 'input-tidak-valid'
        | 'otp-tidak-ditemukan'
        | 'otp-kedaluwarsa'
        | 'terlalu-banyak-percobaan'
        | 'akun-tidak-aktif'
    }
  | { status: 'otp-salah'; sisaPercobaan: number }

type HasilCekRekamanOtp =
  | { status: 'valid' }
  | { status: 'otp-tidak-ditemukan' }
  | { status: 'otp-kedaluwarsa' }
  | { status: 'terlalu-banyak-percobaan' }
  | { status: 'otp-salah'; sisaPercobaan: number }

/** Rapikan email: buang spasi tepi dan samakan ke huruf kecil. */
export function normalisasiEmail(nilai: unknown): string {
  return String(nilai ?? '')
    .trim()
    .toLowerCase()
}

/** Validasi format email sederhana yang sama dengan pendaftaran akun. */
export function validasiFormatEmail(email: string): boolean {
  return POLA_EMAIL.test(email)
}

/** Validasi kode OTP: tepat 6 digit angka. */
export function validasiFormatOtp(otp: string): boolean {
  return POLA_OTP.test(otp)
}

/** Hash SHA-256 atas kode OTP (deterministik, cukup untuk verifikasi). */
export function hashOtp(otp: string): string {
  return crypto.createHash('sha256').update(otp).digest('hex')
}

/**
 * Buat kode OTP 6 digit dengan sumber acak kriptografis beserta hash dan
 * waktu kedaluwarsanya.
 */
export function buatKodeOtp(sekarang: Date = new Date()): {
  kode: string
  codeHash: string
  expiresAt: Date
} {
  const kode = crypto.randomInt(100000, 1000000).toString()
  return {
    kode,
    codeHash: hashOtp(kode),
    expiresAt: new Date(sekarang.getTime() + MASA_BERLAKU_OTP_MS),
  }
}

/** Sisa detik sebelum email yang sama boleh meminta kode baru (0 = boleh). */
export function sisaDetikCooldown(
  dibuatPada: Date,
  sekarang: Date = new Date()
): number {
  const lewat = sekarang.getTime() - dibuatPada.getTime()
  if (lewat >= JEDA_KIRIM_OTP_MS) return 0
  return Math.max(0, Math.ceil((JEDA_KIRIM_OTP_MS - lewat) / 1000))
}

let transporterGmail: nodemailer.Transporter | null = null

/**
 * Transporter Gmail dari kredensial lingkungan. Mengembalikan null bila
 * `GMAIL_USER` atau `GMAIL_APP_PASSWORD` belum diisi.
 */
function ambilTransporterGmail(): {
  transporter: nodemailer.Transporter
  pengguna: string
} | null {
  const pengguna = process.env.GMAIL_USER
  const sandi = process.env.GMAIL_APP_PASSWORD
  if (!pengguna || !sandi) return null

  if (!transporterGmail) {
    transporterGmail = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: pengguna, pass: sandi },
    })
  }

  return { transporter: transporterGmail, pengguna }
}

/**
 * Kirim kode OTP ke email tujuan. Tanpa `GMAIL_USER` + `GMAIL_APP_PASSWORD`,
 * kode hanya ditulis ke terminal server agar pengembangan tetap bisa diuji.
 */
export async function kirimEmailOtp(email: string, kode: string): Promise<void> {
  const subjek = 'Kode OTP Reset Kata Sandi Akira Books'
  const teks = [
    `Kode OTP Anda: ${kode}`,
    '',
    'Kode berlaku 5 menit dan hanya dapat dipakai satu kali.',
    'Abaikan email ini bila Anda tidak meminta pengaturan ulang kata sandi.',
  ].join('\n')

  const smtp = ambilTransporterGmail()
  if (!smtp) {
    kirimEmailKeTerminal(email, subjek, teks)
    return
  }

  await smtp.transporter.sendMail({
    from: `${NAMA_PENGIRIM_OTP} <${smtp.pengguna}>`,
    to: email,
    subject: subjek,
    text: teks,
  })
}

/**
 * Kirim kode OTP baru untuk lupa kata sandi.
 *
 * Hasil `terkirim` dikembalikan untuk email tidak terdaftar/nonaktif juga,
 * sehingga pemanggil tidak bisa membedakan keberadaan akun.
 */
export async function kirimKodeOtp(
  emailMentah: unknown,
  opsi: OpsiKirimOtp = {}
): Promise<HasilKirimOtp> {
  const email = normalisasiEmail(emailMentah)
  if (!validasiFormatEmail(email)) return { status: 'email-tidak-valid' }

  const client = opsi.client ?? prisma()
  const sekarang = opsi.sekarang ?? new Date()

  const terakhir = await client.otpCode.findFirst({
    where: { email },
    orderBy: { createdAt: 'desc' },
  })

  const sisaDetik = terakhir
    ? sisaDetikCooldown(terakhir.createdAt, sekarang)
    : 0
  if (sisaDetik > 0) return { status: 'terlalu-cepat', sisaDetik }

  const user = await client.user.findUnique({ where: { email } })
  if (!user || !user.isActive) return { status: 'terkirim' }

  const { kode, codeHash, expiresAt } = buatKodeOtp(sekarang)

  // Kode lama dihapus agar hanya kode terbaru yang berlaku.
  await client.otpCode.deleteMany({ where: { email } })
  await client.otpCode.create({ data: { email, codeHash, expiresAt } })

  try {
    await (opsi.kirimEmail ?? kirimEmailOtp)(email, kode)
  } catch (error) {
    // Jangan tinggalkan kode yang tidak pernah sampai ke pengguna.
    await client.otpCode.deleteMany({ where: { email } }).catch(() => undefined)
    console.error('Gagal mengirim OTP lupa kata sandi:', error)
    return { status: 'gagal-kirim' }
  }

  return { status: 'terkirim' }
}

/**
 * Periksa rekaman OTP terbaru untuk sebuah email. Percobaan salah menambah
 * `attempts` agar batas 5 kali tetap berlaku lintas tahap (verifikasi & reset).
 */
async function periksaRekamanOtp(
  client: KlienOtp,
  email: string,
  otp: string,
  sekarang: Date
): Promise<HasilCekRekamanOtp> {
  const rekaman = await client.otpCode.findFirst({
    where: { email },
    orderBy: { createdAt: 'desc' },
  })
  if (!rekaman) return { status: 'otp-tidak-ditemukan' }
  if (rekaman.attempts >= MAKS_PERCOBAAN_OTP) {
    return { status: 'terlalu-banyak-percobaan' }
  }
  if (rekaman.expiresAt.getTime() <= sekarang.getTime()) {
    return { status: 'otp-kedaluwarsa' }
  }

  if (hashOtp(otp) !== rekaman.codeHash) {
    const diperbarui = await client.otpCode.update({
      where: { id: rekaman.id },
      data: { attempts: { increment: 1 } },
    })
    const sisaPercobaan = Math.max(
      0,
      MAKS_PERCOBAAN_OTP - (diperbarui.attempts ?? rekaman.attempts + 1)
    )
    return { status: 'otp-salah', sisaPercobaan }
  }

  return { status: 'valid' }
}

/**
 * Verifikasi kode OTP untuk tahap 2 Lupa Kata Sandi. Kode yang valid tidak
 * dihapus (sekali pakai baru terjadi saat reset), sehingga reset tahap 3 tetap
 * memverifikasi kode yang sama sebelum mengganti kata sandi.
 */
export async function verifikasiKodeOtp(
  params: { email: unknown; otp: unknown },
  opsi: OpsiResetOtp = {}
): Promise<HasilVerifikasiOtp> {
  const email = normalisasiEmail(params.email)
  const otp = String(params.otp ?? '').trim()

  if (!validasiFormatEmail(email) || !validasiFormatOtp(otp)) {
    return { status: 'input-tidak-valid' }
  }

  const client = opsi.client ?? prisma()
  const sekarang = opsi.sekarang ?? new Date()

  const hasil = await periksaRekamanOtp(client, email, otp, sekarang)
  if (hasil.status !== 'valid') return hasil

  const pengguna = await client.user.findUnique({ where: { email } })
  if (!pengguna || !pengguna.isActive) {
    return { status: 'akun-tidak-aktif' }
  }

  return { status: 'valid' }
}

/**
 * Verifikasi OTP lalu ganti kata sandi, cabut sesi aktif, dan catat audit
 * dalam satu transaksi. Percobaan salah tetap menambah `attempts`.
 */
export async function resetKataSandiDenganOtp(
  params: { email: unknown; otp: unknown; kataSandiBaru: unknown },
  opsi: OpsiResetOtp = {}
): Promise<HasilResetSandi> {
  const email = normalisasiEmail(params.email)
  const otp = String(params.otp ?? '').trim()
  const kataSandiBaru = String(params.kataSandiBaru ?? '')

  if (!validasiFormatEmail(email) || !validasiFormatOtp(otp)) {
    return { status: 'input-tidak-valid' }
  }
  if (kataSandiBaru.length < 8) {
    return { status: 'sandi-lemah' }
  }

  const client = opsi.client ?? prisma()
  const sekarang = opsi.sekarang ?? new Date()

  const hasilCek = await periksaRekamanOtp(client, email, otp, sekarang)
  if (hasilCek.status !== 'valid') return hasilCek

  const passwordHash = hashPassword(kataSandiBaru)

  return client.$transaction(async (tx): Promise<HasilResetSandi> => {
    const pengguna = await tx.user.findUnique({ where: { email } })
    if (!pengguna || !pengguna.isActive) {
      return { status: 'akun-tidak-aktif' }
    }

    await tx.user.update({
      where: { id: pengguna.id },
      data: { passwordHash },
    })

    // Kode sekali pakai: hapus setelah berhasil dipakai.
    await tx.otpCode.deleteMany({ where: { email } })

    // Cabut seluruh sesi aktif agar sesi lama tidak lagi berlaku.
    await tx.session.deleteMany({ where: { userId: pengguna.id } })

    // Audit append-only tanpa menyimpan kata sandi/hash (GR-06, keamanan).
    await catatAudit({
      actorId: pengguna.id,
      actorRole: String(pengguna.role),
      action: AKSI_AUDIT_RESET_SANDI,
      targetEntity: 'User',
      targetId: pengguna.id,
      oldValue: {},
      newValue: { metode: 'OTP_EMAIL' },
      reason: 'Reset kata sandi mandiri melalui OTP email',
      client: tx,
    })

    return { status: 'sukses' }
  })
}
