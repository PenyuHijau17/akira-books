// src/app/admin/pesanan/page.tsx
// Mode Katalog Publik + Pencatatan Penjualan Offline.
//
// Pemrosesan pesanan online dinonaktifkan sementara (lihat
// src/lib/fiturOnline.ts), sehingga rute ini dialihkan ke Dashboard Admin.
// Middleware tetap mewajibkan sesi untuk /admin (GR-02). Komponen tampilan
// lama (PesananTerpaduKlien, ModalDetailPesanan, PanelJadwal, PanelPembayaran,
// PanelPembatalan) sengaja tidak dihapus agar mudah diaktifkan kembali.

import { redirect } from 'next/navigation'

export const instant = false

export default function HalamanAdminPesanan() {
  redirect('/admin')
}
