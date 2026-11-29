// src/app/admin/pembayaran/page.tsx
// Alias lama: verifikasi pembayaran kini berada di /admin/pesanan.

import { redirect } from 'next/navigation'

// Next.js 16 Cache Components: alias ini membaca searchParams saat runtime.
export const instant = false

export default async function HalamanPembayaranAdmin({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>
}) {
  const { order } = await searchParams
  redirect(
    order
      ? `/admin/pesanan?tab=verifikasi-bayar&order=${encodeURIComponent(order)}`
      : '/admin/pesanan?tab=verifikasi-bayar'
  )
}
