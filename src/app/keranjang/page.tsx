// src/app/keranjang/page.tsx
// Mode Katalog Publik + Pencatatan Penjualan Offline.
//
// Alur pemesanan online dinonaktifkan sementara (lihat src/lib/fiturOnline.ts),
// sehingga halaman Keranjang dialihkan ke Beranda. Kode tampilan lama tidak
// dihapus dari riwayat git agar mudah dipulihkan saat fitur online diaktifkan
// kembali.

import { redirect } from 'next/navigation'

export const instant = false

export default function HalamanKeranjang() {
  redirect('/')
}
