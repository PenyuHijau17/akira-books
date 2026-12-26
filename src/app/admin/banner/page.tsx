// src/app/admin/banner/page.tsx
// Route lama Banner Promosi dipertahankan sebagai fallback URL langsung.
// Pengelolaan banner kini berupa modal pop-up global yang dibuka dari Menu Admin,
// sehingga rute ini dialihkan agar tidak menampilkan halaman ganda.

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/auth'

// Next.js 16 Cache Components: halaman ini bergantung pada cookie sesi saat runtime.
export const instant = false

export default async function HalamanBanner() {
  const cookieStore = await cookies()
  const cookie = cookieStore
    .getAll()
    .map((item) => `${item.name}=${encodeURIComponent(item.value)}`)
    .join('; ')
  const permintaan = new Request('http://localhost/admin/banner', {
    headers: cookie ? { cookie } : {},
  })
  const pengguna = await getSessionUser(permintaan)

  if (!pengguna) redirect('/login?redirect=/admin/banner')
  if (pengguna.role !== 'ADMIN_BIASA' && pengguna.role !== 'ADMIN_UTAMA') {
    redirect('/')
  }
  redirect('/admin')
}
