// src/lib/statusToko.ts
// Helper murni untuk Status Toko Libur / Tutup Toko.
// 100% Bahasa Indonesia. Tidak memuat data modal/keuntungan (GR-03).
// Dipakai bersama oleh API, halaman kontrol, dan beranda agar label dan
// validasi alasan tutup toko konsisten.

/** Panjang maksimal alasan tutup toko yang disimpan. */
export const PANJANG_MAKSIMAL_ALASAN_TUTUP = 200

/** Contoh alasan yang ditampilkan sebagai petunjuk pada input. */
export const CONTOH_ALASAN_TUTUP =
  'Lapak CFD diliburkan karena hujan / acara kota'

export type HasilValidasiAlasanTutup = {
  valid: boolean
  alasan: string
  pesan?: string
}

/** Bersihkan alasan dari spasi berlebih. Nilai bukan string dianggap kosong. */
export function bersihkanAlasanTutup(nilai: unknown): string {
  return typeof nilai === 'string' ? nilai.trim() : ''
}

/**
 * Alasan tutup toko wajib diisi oleh Admin Utama saat menutup toko.
 * Validasi ini dipakai di server (API) dan di klien (form) dengan aturan sama.
 */
export function validasiAlasanTutup(nilai: unknown): HasilValidasiAlasanTutup {
  const alasan = bersihkanAlasanTutup(nilai)

  if (!alasan) {
    return {
      valid: false,
      alasan,
      pesan: 'Alasan tutup toko wajib diisi',
    }
  }

  if (alasan.length > PANJANG_MAKSIMAL_ALASAN_TUTUP) {
    return {
      valid: false,
      alasan,
      pesan: `Alasan tutup toko maksimal ${PANJANG_MAKSIMAL_ALASAN_TUTUP} karakter`,
    }
  }

  return { valid: true, alasan }
}

/** Label tombol aksi pada halaman kontrol status toko. */
export function labelTombolStatusToko(isOpen: boolean): string {
  return isOpen ? 'Tutup Toko' : 'Buka Toko Kembali'
}

/** Pesan hasil aksi yang dikembalikan API setelah status berubah. */
export function pesanHasilStatusToko(isOpen: boolean): string {
  return isOpen ? 'Toko dibuka kembali' : 'Toko ditutup'
}

// ---------------------------------------------------------------------------
// Nomor WhatsApp Toko (Admin Utama)
// ---------------------------------------------------------------------------

export const PANJANG_MAKSIMAL_NOMOR_WA = 20

/** Bersihkan input nomor WhatsApp dari spasi berlebih. Non-string dianggap kosong. */
export function bersihkanNomorWhatsapp(nilai: unknown): string {
  return typeof nilai === 'string' ? nilai.trim() : ''
}

/**
 * Normalisasi nomor WhatsApp Indonesia ke format internasional tanpa tanda '+':
 * `0812...` / `+62 812...` / `812...` → `62812...`.
 * Mengembalikan string kosong bila format tidak valid.
 */
export function normalisasiNomorWhatsapp(nilai: unknown): string {
  const teks = bersihkanNomorWhatsapp(nilai)
  if (!teks || teks.length > PANJANG_MAKSIMAL_NOMOR_WA + 4) return ''
  if (!/^\+?[\d\s().-]+$/.test(teks)) return ''

  const digit = teks.replace(/\D/g, '')
  if (!digit) return ''

  let nomor = digit
  if (nomor.startsWith('0')) nomor = `62${nomor.slice(1)}`
  else if (nomor.startsWith('8')) nomor = `62${nomor}`
  else if (nomor.startsWith('620')) nomor = `62${nomor.slice(3)}`

  if (!/^62\d{8,13}$/.test(nomor)) return ''
  return nomor
}

export type HasilValidasiNomorWhatsapp = {
  valid: boolean
  nomor: string
  kosong: boolean
  pesan?: string
}

/**
 * Validasi nomor WhatsApp toko. Nilai kosong diperbolehkan untuk menghapus
 * nomor (tombol WhatsApp di detail buku otomatis disembunyikan).
 */
export function validasiNomorWhatsapp(nilai: unknown): HasilValidasiNomorWhatsapp {
  const mentah = bersihkanNomorWhatsapp(nilai)
  if (!mentah) return { valid: true, nomor: '', kosong: true }

  const nomor = normalisasiNomorWhatsapp(mentah)
  if (!nomor) {
    return {
      valid: false,
      nomor: '',
      kosong: false,
      pesan: 'Nomor WhatsApp tidak valid. Gunakan format 08xxxxxxxxxx atau 628xxxxxxxxxx.',
    }
  }
  return { valid: true, nomor, kosong: false }
}

export type BannerTokoLibur = {
  judul: string
  deskripsi: string
}

/**
 * Susun banner beranda saat toko sedang tutup.
 * Mengembalikan null saat status belum dimuat atau toko buka.
 */
export function bannerTokoLibur(status: {
  isOpen: boolean
  activeClosureReason?: string | null
} | null): BannerTokoLibur | null {
  if (!status || status.isOpen) return null

  const alasan = bersihkanAlasanTutup(status.activeClosureReason)

  return {
    judul: 'Toko sedang tutup',
    deskripsi: alasan
      ? `Toko libur sementara. Alasan dari Admin Utama: ${alasan}`
      : 'Toko libur sementara. Silakan cek kembali nanti.',
  }
}
