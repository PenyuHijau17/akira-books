// src/app/admin/penjualan-offline/page.tsx
// Route lama Catat Penjualan dipertahankan sebagai fallback URL langsung.
// Form pencatatan kini berupa modal pop-up global (Menu Admin / tombol pintas),
// sedangkan seluruh Riwayat Penjualan pindah ke halaman Laporan Keuangan.

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/auth'

// Next.js 16 Cache Components: halaman ini bergantung pada cookie sesi saat runtime.
export const instant = false

export default async function HalamanPenjualanOffline() {
  const cookieStore = await cookies()
  const cookie = cookieStore
    .getAll()
    .map((item) => `${item.name}=${encodeURIComponent(item.value)}`)
    .join('; ')
  const permintaan = new Request('http://localhost/admin/penjualan-offline', {
    headers: cookie ? { cookie } : {},
  })
  const pengguna = await getSessionUser(permintaan)

  if (!pengguna) redirect('/login?redirect=/admin/penjualan-offline')
  if (pengguna.role === 'ADMIN_UTAMA') redirect('/admin/laporan')
  if (pengguna.role !== 'ADMIN_BIASA') redirect('/katalog')
  redirect('/admin')
}
