// src/app/katalog/page.tsx
// Katalog buku kini menyatu di beranda (/): hero, banner, status toko, dan
// katalog lengkap tampil dalam satu halaman. Rute lama dipertahankan sebagai
// pengalihan agar tautan lama tidak berujung 404.
// Next.js 16 Cache Components: pengalihan segmen dinamis berjalan saat runtime.

import { redirect } from 'next/navigation'

export const instant = false

export default function HalamanKatalog() {
  redirect('/')
}
