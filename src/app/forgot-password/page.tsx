// src/app/forgot-password/page.tsx
// Rute lama /forgot-password kini hanya pengalihan: beranda dibuka dengan modal
// auth pada tampilan Lupa Kata Sandi (?auth=lupa), sehingga tidak ada lagi
// halaman pemulihan terpisah.
//
// Pengguna yang sudah login dialihkan lebih dulu oleh middleware ke /katalog
// atau /admin, jadi modal ini hanya muncul untuk tamu.

import { redirect } from 'next/navigation'

// Next.js 16 Cache Components: pengalihan ini dievaluasi saat permintaan.
export const instant = false

export default function HalamanLupaSandi() {
  redirect('/?auth=lupa')
}
