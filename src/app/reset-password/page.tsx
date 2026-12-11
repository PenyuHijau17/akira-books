// src/app/reset-password/page.tsx
// Rute /reset-password belum memiliki formulir tersendiri; seluruh pemulihan
// kata sandi ditangani modal auth terpadu (tampilan Lupa Kata Sandi).
// Tamu diarahkan ke modal tersebut; pengguna yang sudah login dialihkan lebih
// dulu oleh middleware ke /katalog atau /admin.

import { redirect } from 'next/navigation'

// Next.js 16 Cache Components: pengalihan ini dievaluasi saat permintaan.
export const instant = false

export default function HalamanAturUlangSandi() {
  redirect('/?auth=lupa')
}
