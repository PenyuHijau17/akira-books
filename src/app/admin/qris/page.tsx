// src/app/admin/qris/page.tsx
// Mode Katalog Publik + Pencatatan Penjualan Offline.
//
// QRIS adalah bagian alur pembayaran online yang dinonaktifkan sementara
// (lihat src/lib/fiturOnline.ts), sehingga rute ini dialihkan ke Dashboard
// Admin. ModalKelolaQris dan API /api/admin/qris sengaja tidak dihapus agar
// mudah diaktifkan kembali.

import { redirect } from 'next/navigation'

export const instant = false

export default function HalamanAdminQris() {
  redirect('/admin')
}
