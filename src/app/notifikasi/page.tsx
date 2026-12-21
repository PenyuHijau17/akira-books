// src/app/notifikasi/page.tsx
// Halaman /notifikasi dihentikan: ikon lonceng & lencana notifikasi di Header
// telah dihapus. Pengunjung/Customer diarahkan ke beranda, Admin ke area admin.
// Otorisasi tetap divalidasi di server (GR-02).

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/auth'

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

  if (pengguna?.role === 'ADMIN_BIASA' || pengguna?.role === 'ADMIN_UTAMA') {
    redirect('/admin')
  }
  redirect('/')
}
