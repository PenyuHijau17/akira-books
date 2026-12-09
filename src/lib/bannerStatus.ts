// src/lib/bannerStatus.ts
// Logika murni penerbitan Banner Promosi berdasarkan peran (FR-BNR).
// - Admin Utama langsung menerbitkan banner sebagai ACTIVE (tanpa antrean Menunggu).
// - Admin Biasa mengajukan banner sebagai PENDING dengan kuota maksimal 3 pengajuan.
// Tidak mengakses database agar mudah diuji unit (GR-10), tanpa data modal/laba (GR-03).

export const BATAS_PENGAJUAN_BANNER = 3
export const BATAS_BANNER_AKTIF = 7

export type PeranBanner = 'ADMIN_BIASA' | 'ADMIN_UTAMA' | string | null | undefined

/**
 * Status awal banner saat dibuat:
 * - Admin Utama: langsung ACTIVE (terbit & tampil di Beranda/Katalog).
 * - Selain itu: PENDING (menunggu persetujuan Admin Utama).
 */
export function statusPenerbitanBanner(peran: PeranBanner): 'ACTIVE' | 'PENDING' {
  return peran === 'ADMIN_UTAMA' ? 'ACTIVE' : 'PENDING'
}

/**
 * Kuota pengajuan berstatus Menunggu.
 * Admin Utama tidak memiliki batas pengajuan (null) karena langsung menerbitkan.
 */
export function batasPengajuanMenunggu(peran: PeranBanner): number | null {
  return peran === 'ADMIN_UTAMA' ? null : BATAS_PENGAJUAN_BANNER
}

/** Apakah banner boleh langsung diterbitkan (melewati antrean Menunggu). */
export function bolehTerbitLangsung(peran: PeranBanner): boolean {
  return peran === 'ADMIN_UTAMA'
}

/** Pesan notifikasi in-app kembali ke Admin Biasa pengaju saat banner ditolak. */
export function pesanBannerDitolak(
  judul: string | null | undefined,
  alasan: string | null | undefined
): string {
  const nama = (judul && String(judul).trim()) || 'Tanpa judul'
  const sebab = (alasan && String(alasan).trim()) || 'Tidak ada alasan'
  return (
    `Pengajuan banner "${nama}" ditolak Admin Utama. ` +
    `Alasan: ${sebab}. Silakan perbaiki lalu ajukan ulang.`
  )
}
