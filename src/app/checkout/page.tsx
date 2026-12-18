// src/app/checkout/page.tsx
// Mode Katalog Publik + Pencatatan Penjualan Offline.
//
// Checkout adalah bagian alur pemesanan online yang dinonaktifkan sementara
// (lihat src/lib/fiturOnline.ts). Rute ini dialihkan ke Beranda. Tampilan
// lama tidak dihapus dari riwayat git agar mudah dipulihkan.

import { redirect } from 'next/navigation'

export const instant = false

export default function HalamanCheckout() {
  redirect('/')
}
