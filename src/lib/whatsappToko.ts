// src/lib/whatsappToko.ts
// Helper murni tombol Tanya/Pesan via WhatsApp pada detail buku.
// 100% Bahasa Indonesia, tanpa data modal/laba (GR-03).

import { normalisasiNomorWhatsapp } from '@/lib/statusToko'

/** Format harga rupiah deterministik untuk pesan WhatsApp: 70000 → "Rp 70.000". */
export function formatHargaWhatsapp(nilai: number | string | null | undefined): string {
  const angka = Math.max(0, Math.round(Number(nilai) || 0))
  const denganPemisah = String(angka).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `Rp ${denganPemisah}`
}

/**
 * Template pesan otomatis:
 * - Sudah login: "Mas, saya ({email}) lihat di web Akira Books ada buku
 *   {Judul Buku} dengan harga Rp {Harga} yang menarik minat saya. Apakah masih
 *   tersedia?"
 * - Belum login: "Mas, saya lihat di web Akira Books ada buku {Judul Buku}
 *   dengan harga Rp {Harga} yang menarik minat saya. Apakah masih tersedia?"
 */
export function pesanWhatsappBuku(args: {
  judul: string
  harga: number | string | null | undefined
  /** Email akun yang sedang login; diabaikan bila kosong/tidak login. */
  email?: string | null
}): string {
  const judul = String(args.judul ?? '').trim()
  const harga = formatHargaWhatsapp(args.harga)
  const email = String(args.email ?? '').trim()
  const pengenal = email ? ` (${email})` : ''
  return `Mas, saya${pengenal} lihat di web Akira Books ada buku ${judul} dengan harga ${harga} yang menarik minat saya. Apakah masih tersedia?`
}

/**
 * Susun tautan wa.me lengkap dengan pesan terenkode.
 * Mengembalikan null bila nomor toko kosong/tidak valid agar tombol disembunyikan.
 */
export function tautanWhatsappBuku(args: {
  nomor: string | null | undefined
  judul: string
  harga: number | string | null | undefined
  /** Email akun yang sedang login; disisipkan ke pesan bila diisi. */
  email?: string | null
}): string | null {
  const nomor = normalisasiNomorWhatsapp(args.nomor)
  if (!nomor) return null
  const pesan = pesanWhatsappBuku({
    judul: args.judul,
    harga: args.harga,
    email: args.email,
  })
  return `https://wa.me/${nomor}?text=${encodeURIComponent(pesan)}`
}
