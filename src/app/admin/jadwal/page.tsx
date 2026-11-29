// src/app/admin/jadwal/page.tsx
// Alias lama: jadwal pengambilan kini berada di /admin/pesanan.

import { redirect } from 'next/navigation'

// Next.js 16 Cache Components: alias ini membaca searchParams saat runtime.
export const instant = false

export default async function HalamanJadwalAdmin({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>
}) {
  const { order } = await searchParams
  redirect(
    order
      ? `/admin/pesanan?tab=konfirmasi-jadwal&order=${encodeURIComponent(order)}`
      : '/admin/pesanan?tab=konfirmasi-jadwal'
  )
}
