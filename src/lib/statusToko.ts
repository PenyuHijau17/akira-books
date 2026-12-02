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
