// src/app/api/auth/forgot-password/verify-otp/route.ts
// Tahap 2 Lupa Kata Sandi: verifikasi kode OTP sebelum formulir kata sandi
// baru ditampilkan. Kode yang valid TIDAK dihapus di sini; reset tahap 3
// memverifikasi ulang kode yang sama lalu menghapusnya setelah sukses.
//
// Semua penolakan kode memakai pesan generik yang sama agar penyerang tidak
// bisa membedakan "kode tidak ada", "kedaluwarsa", atau "salah".

import { NextResponse } from 'next/server'
import { verifikasiKodeOtp } from '@/lib/otp'

const PESAN_OTP_GENERIK = 'Kode OTP salah atau sudah kedaluwarsa.'

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const hasil = await verifikasiKodeOtp({
      email: body?.email,
      otp: body?.otp,
    })

    switch (hasil.status) {
      case 'input-tidak-valid':
        return NextResponse.json(
          { error: 'Email atau kode OTP tidak valid.' },
          { status: 400 }
        )

      case 'otp-tidak-ditemukan':
      case 'otp-kedaluwarsa':
        return NextResponse.json({ error: PESAN_OTP_GENERIK }, { status: 400 })

      case 'otp-salah':
        return NextResponse.json(
          {
            error: `Kode OTP salah. Sisa percobaan: ${hasil.sisaPercobaan}.`,
            sisaPercobaan: hasil.sisaPercobaan,
          },
          { status: 400 }
        )

      case 'terlalu-banyak-percobaan':
        return NextResponse.json(
          { error: 'Terlalu banyak percobaan. Silakan minta kode OTP baru.' },
          { status: 429 }
        )

      case 'akun-tidak-aktif':
        return NextResponse.json(
          { error: 'Akun tidak aktif. Hubungi Admin Utama.' },
          { status: 403 }
        )

      case 'valid':
        return NextResponse.json({
          success: true,
          message: 'Kode OTP terverifikasi. Silakan buat kata sandi baru.',
        })
    }

    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server.' },
      { status: 500 }
    )
  } catch (error: unknown) {
    console.error('Error verifikasi OTP lupa kata sandi:', error)
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server.' },
      { status: 500 }
    )
  }
}
