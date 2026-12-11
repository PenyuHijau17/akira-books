// src/app/register/page.tsx
// Rute lama /register kini hanya pengalihan: beranda dibuka dengan modal auth
// pada tab Daftar (?auth=daftar).

import { redirect } from 'next/navigation'

// Next.js 16 Cache Components: pengalihan ini dievaluasi saat permintaan.
export const instant = false

export default function HalamanDaftar() {
  redirect('/?auth=daftar')
}
