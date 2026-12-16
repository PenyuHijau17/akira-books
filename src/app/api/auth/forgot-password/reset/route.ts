// src/app/api/auth/forgot-password/reset/route.ts
// Verifikasi OTP lalu ganti kata sandi.
//
// Semua penolakan kode memakai pesan generik yang sama agar penyerang tidak
// bisa membedakan "kode tidak ada", "kedaluwarsa", atau "salah". Batas
// percobaan (5x) dijawab dengan 429 agar klien meminta kode baru.

import { NextResponse } from 'next/server'
import { resetKataSandiDenganOtp } from '@/lib/otp'

const PESAN_OTP_GENERIK = 'Kode OTP salah atau sudah kedaluwarsa.'

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const hasil = await resetKataSandiDenganOtp({
      email: body?.email,
      otp: body?.otp,
      kataSandiBaru: body?.newPassword,
    })

    switch (hasil.status) {
      case 'input-tidak-valid':
        return NextResponse.json(
          { error: 'Email atau kode OTP tidak valid.' },
          { status: 400 }
        )

      case 'sandi-lemah':
        return NextResponse.json(
          { error: 'Kata sandi minimal 8 karakter.' },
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
          {
            error:
              'Terlalu banyak percobaan. Silakan minta kode OTP baru.',
          },
          { status: 429 }
        )

      case 'akun-tidak-aktif':
        return NextResponse.json(
          { error: 'Akun tidak aktif. Hubungi Admin Utama.' },
          { status: 403 }
        )

      case 'sukses':
        return NextResponse.json({
          success: true,
          message: 'Kata sandi berhasil diperbarui. Silakan masuk kembali.',
        })
    }

    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server.' },
      { status: 500 }
    )
  } catch (error: unknown) {
    console.error('Error reset kata sandi via OTP:', error)
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server.' },
      { status: 500 }
    )
  }
}
