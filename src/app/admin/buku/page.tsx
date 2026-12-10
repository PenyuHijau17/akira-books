// src/app/admin/buku/page.tsx
// Pengelolaan buku dipindahkan ke /katalog: tombol "+ Tambah Buku Baru" dan
// aksi Edit/Nonaktifkan/Hapus ada langsung di kartu katalog admin.
// Rute lama tetap dipertahankan sebagai pengalihan agar tautan lama tidak 404.
// Next.js 16 Cache Components: pengalihan bergantung pada sesi saat runtime.

import { redirect } from 'next/navigation'

export const instant = false

export default function HalamanAdminBuku() {
  redirect('/katalog')
}
