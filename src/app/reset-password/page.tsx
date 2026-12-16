// src/app/reset-password/page.tsx
// Rute lama /reset-password kini diarahkan ke halaman mandiri Lupa Kata Sandi
// (/forgot-password), karena pemulihan memakai kode OTP email dua tahap dan
// tidak lagi memakai tautan token. Tamu diizinkan; pengguna yang sudah login
// dialihkan lebih dulu oleh middleware ke beranda sesuai peran.

import { redirect } from 'next/navigation'

// Next.js 16 Cache Components: pengalihan ini dievaluasi saat permintaan.
export const instant = false

export default function HalamanAturUlangSandi() {
  redirect('/forgot-password')
}
