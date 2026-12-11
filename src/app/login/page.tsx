// src/app/login/page.tsx
// Rute lama /login kini hanya pengalihan: beranda dibuka dengan modal auth
// pada tab Masuk (?auth=masuk).
//
// Parameter `redirect` dari middleware tetap dibawa, sehingga setelah berhasil
// masuk pengguna kembali ke halaman yang tadi ingin dibuka (mis. /keranjang).
// Validasi jalur internal dilakukan oleh validasiTujuanRedirect (anti open redirect).

import { redirect } from 'next/navigation'
import { validasiTujuanRedirect } from '@/lib/authKlien'

// Next.js 16 Cache Components: halaman ini membaca searchParams saat runtime.
export const instant = false

export default async function HalamanLogin({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>
}) {
  const { redirect: tujuan } = await searchParams
  const aman = validasiTujuanRedirect(tujuan)

  redirect(
    aman
      ? `/?auth=masuk&redirect=${encodeURIComponent(aman)}`
      : '/?auth=masuk'
  )
}
