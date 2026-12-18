// src/lib/fiturOnline.ts
// Saklar pusat mode operasional Akira Books.
//
// Mode aktif saat ini: Katalog Publik + Pencatatan Penjualan Offline.
// Seluruh alur pemesanan online (keranjang, checkout, pembayaran QRIS,
// jadwal, pembatalan, dan verifikasi adminnya) DINONAKTIFKAN — berkasnya
// sengaja dipertahankan agar mudah diaktifkan kembali:
//   1. Ubah PESANAN_ONLINE_AKTIF menjadi true.
//   2. Hapus pengecualian API di src/middleware.ts.
//   3. Kembalikan rute halaman (keranjang/pesanan/checkout/admin) dari
//      pengalihan ke komponen aslinya melalui riwayat git.
//
// Pemisahan konstanta ini menjaga satu sumber kebenaran untuk status fitur
// (GR-01: tanpa layanan eksternal; GR-09: fokus fitur inti operasional toko).

import { NextResponse } from 'next/server'

/** Status alur pemesanan online. Dibuat bertipe boolean agar kode lama tetap reachable bagi TypeScript. */
export const PESANAN_ONLINE_AKTIF: boolean = false

/** Pesan seragam saat fitur online dipanggil. 100% Bahasa Indonesia. */
export const PESAN_NONAKTIF_ONLINE =
  'Pemesanan online sedang dinonaktifkan. Silakan beli langsung di Booth CFD Klaten setiap Minggu pagi (tutup 09.00 WIB).'

/** Awalan API yang termasuk alur pemesanan online/QRIS. */
const AWALAN_API_PEMESANAN_ONLINE = [
  '/api/keranjang',
  '/api/checkout',
  '/api/pesanan',
  '/api/pembayaran',
  '/api/jadwal',
  '/api/pembatalan',
  '/api/qris',
  '/api/admin/pembayaran',
  '/api/admin/pembatalan',
  '/api/admin/refund',
  '/api/admin/jadwal',
  '/api/admin/qris',
  '/api/admin/pesanan',
] as const

/** Cek apakah path termasuk API pemesanan online yang dinonaktifkan. */
export function adalahApiPemesananOnline(pathname: unknown): boolean {
  const jalur = String(pathname ?? '').replace(/\/+$/, '') || '/'
  return AWALAN_API_PEMESANAN_ONLINE.some(
    (awalan) => jalur === awalan || jalur.startsWith(`${awalan}/`)
  )
}

/**
 * Halaman alur pemesanan online yang dialihkan saat fitur nonaktif.
 * Tujuan mengikuti peran: halaman pelanggan → beranda publik (`/`),
 * halaman admin → dashboard admin (`/admin`, dijaga middleware GR-02).
 */
const HALAMAN_PEMESANAN_ONLINE_NONAKTIF: ReadonlyArray<{
  awalan: string
  tujuan: '/' | '/admin'
}> = [
  { awalan: '/keranjang', tujuan: '/' },
  { awalan: '/checkout', tujuan: '/' },
  { awalan: '/pesanan', tujuan: '/' },
  { awalan: '/admin/pesanan', tujuan: '/admin' },
  { awalan: '/admin/qris', tujuan: '/admin' },
  { awalan: '/admin/refund', tujuan: '/admin' },
  { awalan: '/admin/jadwal', tujuan: '/admin' },
  { awalan: '/admin/pembayaran', tujuan: '/admin' },
  { awalan: '/admin/pembatalan', tujuan: '/admin' },
]

/** Tujuan pengalihan halaman online yang dinonaktifkan, atau null bila bukan. */
export function tujuanPengalihanHalamanOnline(pathname: unknown): '/' | '/admin' | null {
  const jalur = String(pathname ?? '').replace(/\/+$/, '') || '/'
  const cocok = HALAMAN_PEMESANAN_ONLINE_NONAKTIF.find(
    (item) => jalur === item.awalan || jalur.startsWith(`${item.awalan}/`)
  )
  return cocok ? cocok.tujuan : null
}

/**
 * Respons standar untuk endpoint pemesanan online.
 * 410 Gone dipilih agar klien lama berhenti mencoba (bukan galat sementara).
 */
export function responsPemesananOnlineNonaktif() {
  return NextResponse.json({ error: PESAN_NONAKTIF_ONLINE }, { status: 410 })
}
