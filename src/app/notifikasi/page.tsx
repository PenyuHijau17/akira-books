// src/app/notifikasi/page.tsx
// Inbox notifikasi hanya untuk Admin (Admin Biasa & Admin Utama).
// Pelanggan dialihkan ke /pesanan tempat riwayat notifikasi digabung dengan
// daftar pesanan, sehingga tidak ada dua inbox terpisah untuk satu akun.
// Otorisasi dilakukan di server (GR-02), bukan sekadar menyembunyikan menu.

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/auth'
import NotifikasiInboxKlien from './NotifikasiInboxKlien'

// Next.js 16 Cache Components: halaman ini membaca cookie sesi saat runtime.
export const instant = false

export default async function HalamanNotifikasi() {
  const cookieStore = await cookies()
  const cookie = cookieStore
    .getAll()
    .map((item) => `${item.name}=${encodeURIComponent(item.value)}`)
    .join('; ')
  const permintaan = new Request('http://localhost/notifikasi', {
    headers: cookie ? { cookie } : {},
  })
  const pengguna = await getSessionUser(permintaan)

  if (!pengguna) redirect('/login?redirect=/notifikasi')
  if (pengguna.role === 'CUSTOMER') redirect('/pesanan#notifikasi')
  if (pengguna.role !== 'ADMIN_BIASA' && pengguna.role !== 'ADMIN_UTAMA') {
    redirect('/katalog')
  }

  return <NotifikasiInboxKlien />
}
