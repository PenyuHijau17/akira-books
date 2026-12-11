// src/app/checkout/page.tsx
// Checkout kini berupa modal di atas halaman keranjang.
// Rute lama /checkout dialihkan ke /keranjang?checkout=1 agar tidak ada
// dua tampilan checkout yang berbeda. Halaman ini hanya penjalan pengalihan.

import { redirect } from 'next/navigation'

export const instant = false

export default function HalamanCheckout() {
  redirect('/keranjang?checkout=1')
}
