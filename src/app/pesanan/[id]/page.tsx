// src/app/pesanan/[id]/page.tsx
// Mode Katalog Publik + Pencatatan Penjualan Offline.
//
// Detail pesanan adalah bagian alur pemesanan online yang dinonaktifkan
// sementara (lihat src/lib/fiturOnline.ts), sehingga rute ini dialihkan ke
// Beranda. Kode tampilan lama dipertahankan di riwayat git agar mudah
// dipulihkan saat fitur online diaktifkan kembali.

import { redirect } from 'next/navigation'

export const instant = false

export default function HalamanDetailPesanan() {
  redirect('/')
}
