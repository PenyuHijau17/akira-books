// src/app/api/auth/forgot-password/send-otp/route.ts
// Kirim kode OTP untuk Lupa Kata Sandi.
//
// Kontrak anti-enumerasi: email tidak terdaftar/nonaktif tetap mendapat
// HTTP 200 dengan pesan generik. Hanya format email yang salah (400) dan
// jeda kirim ulang 60 detik (429) yang dibedakan.

import { NextResponse } from 'next/server'
import { kirimKodeOtp } from '@/lib/otp'

const PESAN_GENERIK =
  'Jika email terdaftar, kode OTP telah dikirim. Periksa kotak masuk Anda.'

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const hasil = await kirimKodeOtp(body?.email)

    if (hasil.status === 'email-tidak-valid') {
      return NextResponse.json(
        { error: 'Format email tidak valid.' },
        { status: 400 }
      )
    }

    if (hasil.status === 'terlalu-cepat') {
      return NextResponse.json(
        {
          error: `Tunggu ${hasil.sisaDetik} detik sebelum meminta kode baru.`,
          sisaDetik: hasil.sisaDetik,
        },
        { status: 429 }
      )
    }

    if (hasil.status === 'gagal-kirim') {
      return NextResponse.json(
        { error: 'Kode gagal dikirim. Silakan coba lagi beberapa saat lagi.' },
        { status: 502 }
      )
    }

    return NextResponse.json({ success: true, message: PESAN_GENERIK })
  } catch (error: unknown) {
    console.error('Error kirim OTP lupa kata sandi:', error)
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server.' },
      { status: 500 }
    )
  }
}
