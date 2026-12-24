// src/app/katalog/[slug]/page.tsx
// Rute lama detail buku. Seluruh tautan kini membuka pop-up ModalDetailBuku
// di halaman asal (Beranda/Katalog/Buku Ditandai/Top Buku Laporan), sehingga
// rute ini dialihkan ke /katalog agar tautan lama tidak berujung 404.
// Next.js 16 Cache Components: pengalihan segmen dinamis berjalan saat runtime.

import { redirect } from 'next/navigation'

export const instant = false

export default function HalamanDetailBuku() {
  redirect('/katalog')
}
