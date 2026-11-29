// src/app/admin/refund/page.tsx
// Alias lama: refund kini berada di /admin/pesanan.

import { redirect } from 'next/navigation'

// Next.js 16 Cache Components: alias ini membaca searchParams saat runtime.
export const instant = false

export default async function HalamanRefundAdmin({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>
}) {
  const { order } = await searchParams
  redirect(
    order
      ? `/admin/pesanan?tab=pembatalan-refund&order=${encodeURIComponent(order)}`
      : '/admin/pesanan?tab=pembatalan-refund'
  )
}
