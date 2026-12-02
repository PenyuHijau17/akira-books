// src/lib/keputusanAdminPesanan.ts
// Aturan alur keputusan admin pada halaman /admin/pesanan.
// Murni (tanpa database/React) agar dapat diuji. 100% Bahasa Indonesia pada
// teks yang ditampilkan; GR-03: tidak memuat modal/laba.

import { pembayaranSudahFinal } from '@/lib/pembayaran'
import { validasiAlasanTeks } from '@/lib/pembatalan'

export type PeranAdminPesanan = 'ADMIN_BIASA' | 'ADMIN_UTAMA'
export type JenisKeputusan = 'DIKONFIRMASI' | 'DITOLAK'
export type StatusKeputusan =
  | 'MENUNGGU'
  | 'MENUNGGU_PIHAK_LAIN'
  | 'MENUNGGU_BUKTI'
  | 'TIDAK_AKTIF'
  | 'TERSIMPAN'

export type KeputusanTersimpan = {
  tersimpan: boolean
  jenis: JenisKeputusan | null
  alasan: string | null
}

const TIDAK_TERSIMPAN: KeputusanTersimpan = {
  tersimpan: false,
  jenis: null,
  alasan: null,
}

function teks(nilai: unknown): string {
  return typeof nilai === 'string' ? nilai.trim() : ''
}

function teksPertama(...nilai: unknown[]): string | null {
  for (const item of nilai) {
    const hasil = teks(item)
    if (hasil) return hasil
  }
  return null
}

/** Tampilan badge sesuai permintaan: "Keputusan sudah disimpan — ...". */
export function labelKeputusanTersimpan(keputusan: KeputusanTersimpan): string | null {
  if (!keputusan.tersimpan || !keputusan.jenis) return null
  if (keputusan.jenis === 'DIKONFIRMASI') {
    return 'Keputusan sudah disimpan — Dikonfirmasi'
  }
  return `Keputusan sudah disimpan — Ditolak: ${keputusan.alasan || 'Alasan tidak tercatat'}`
}

// ==========================================
// Verifikasi pembayaran (tetap 2 tahap, BR-014)
// ==========================================

export type PembayaranUntukKeputusan = {
  orderStatus?: string | null
  paymentProofStatus?: string | null
  paymentReviewStatus?: string | null
  paidAt?: unknown
  paymentRejectReason?: string | null
  proofRequestReason?: string | null
}

export function alasanKeputusanPembayaran(order: PembayaranUntukKeputusan): string | null {
  return teksPertama(order.paymentRejectReason, order.proofRequestReason)
}

/**
 * Keputusan dianggap tersimpan untuk peran yang sedang bertindak:
 * - lunas/terverifikasi → dikonfirmasi final;
 * - bukti perlu diganti → ditolak, dengan alasan yang tercatat;
 * - Admin Biasa sudah meneruskan → dikonfirmasi pada tahapnya.
 * Status "dikembalikan ke pemeriksa" sengaja tidak mengunci Admin Biasa,
 * karena kasus memang harus diperiksa ulang.
 */
export function keputusanPembayaranTersimpan(
  order: PembayaranUntukKeputusan,
  peran: PeranAdminPesanan
): KeputusanTersimpan {
  if (pembayaranSudahFinal(order as any)) {
    return { tersimpan: true, jenis: 'DIKONFIRMASI', alasan: null }
  }
  if (teks(order.paymentProofStatus) === 'PERLU_BUKTI_BARU') {
    return {
      tersimpan: true,
      jenis: 'DITOLAK',
      alasan: alasanKeputusanPembayaran(order),
    }
  }
  if (
    peran === 'ADMIN_BIASA' &&
    teks(order.paymentReviewStatus) === 'MENUNGGU_PUTUSAN_UTAMA'
  ) {
    return { tersimpan: true, jenis: 'DIKONFIRMASI', alasan: null }
  }
  return TIDAK_TERSIMPAN
}

/** Status alur sebelum tombol Konfirmasi/Tolak ditampilkan. */
export function statusKeputusanPembayaran(
  order: PembayaranUntukKeputusan,
  peran: PeranAdminPesanan,
  adaBukti: boolean
): StatusKeputusan {
  if (keputusanPembayaranTersimpan(order, peran).tersimpan) return 'TERSIMPAN'
  if (!adaBukti) return 'MENUNGGU_BUKTI'

  const proof = teks(order.paymentProofStatus)
  const review = teks(order.paymentReviewStatus)
  if (peran === 'ADMIN_BIASA') {
    return proof === 'MENUNGGU_VERIFIKASI' &&
      ['BELUM_DIPERIKSA', 'DIKEMBALIKAN_KE_PEMERIKSA'].includes(review)
      ? 'MENUNGGU'
      : 'MENUNGGU_PIHAK_LAIN'
  }
  return ['MENUNGGU_PUTUSAN_UTAMA', 'DIAMBIL_ALIH_UTAMA'].includes(review)
    ? 'MENUNGGU'
    : 'MENUNGGU_PIHAK_LAIN'
}

/** Dua tombol disetujui memakai aksi API yang berbeda sesuai tahap/peran. */
export function aksiKeputusanPembayaran(
  peran: PeranAdminPesanan,
  jenis: 'DIKONFIRMASI' | 'DITOLAK'
): { action: 'PERIKSA_AWAL' | 'PUTUS_FINAL'; keputusan: 'DITERUSKAN' | 'DISETUJUI' | 'DITOLAK' } {
  if (peran === 'ADMIN_BIASA') {
    return {
      action: 'PERIKSA_AWAL',
      keputusan: jenis === 'DIKONFIRMASI' ? 'DITERUSKAN' : 'DITOLAK',
    }
  }
  return {
    action: 'PUTUS_FINAL',
    keputusan: jenis === 'DIKONFIRMASI' ? 'DISETUJUI' : 'DITOLAK',
  }
}

// ==========================================
// Jadwal pengambilan Minggu (BR-006, BR-018, OD-01)
// ==========================================

type RiwayatKeputusan = {
  domain?: unknown
  status?: unknown
  oldStatus?: unknown
  newStatus?: unknown
  alasanKeputusan?: unknown
  reason?: unknown
}

export type JadwalUntukKeputusan = {
  orderStatus?: string | null
  pickupStatus?: string | null
  pickupSundayDate?: unknown
  riwayat?: RiwayatKeputusan[]
  usulanTertunda?: { jenis?: unknown; status?: unknown } | null
}

export function alasanPenolakanJadwal(riwayat: RiwayatKeputusan[] = []): string | null {
  const ditolak = riwayat.find(
    (item) => teks(item.status) === 'DITOLAK' || teks(item.newStatus) === 'DITOLAK'
  )
  return ditolak ? teksPertama(ditolak.alasanKeputusan, ditolak.reason) : null
}

export function keputusanJadwalTersimpan(detail: JadwalUntukKeputusan): KeputusanTersimpan {
  const status = teks(detail.pickupStatus)
  if (status === 'DISETUJUI') {
    return { tersimpan: true, jenis: 'DIKONFIRMASI', alasan: null }
  }
  if (status === 'PERLU_TANGGAL_BARU') {
    return {
      tersimpan: true,
      jenis: 'DITOLAK',
      alasan: alasanPenolakanJadwal(detail.riwayat || []),
    }
  }
  return TIDAK_TERSIMPAN
}

export function adaPengajuanJadwalPembeli(detail: JadwalUntukKeputusan): boolean {
  if (teks(detail.pickupStatus) === 'PERUBAHAN_MENUNGGU_PERSETUJUAN') {
    return teks(detail.usulanTertunda?.jenis) === 'PENGAJUAN_CUSTOMER'
  }
  return Boolean(teks(detail.pickupSundayDate))
}

export function statusKeputusanJadwal(detail: JadwalUntukKeputusan): StatusKeputusan {
  if (keputusanJadwalTersimpan(detail).tersimpan) return 'TERSIMPAN'
  const status = teks(detail.pickupStatus)
  if (
    (status === 'MENUNGGU_KONFIRMASI' || status === 'PERUBAHAN_MENUNGGU_PERSETUJUAN') &&
    adaPengajuanJadwalPembeli(detail)
  ) {
    return 'MENUNGGU'
  }
  if (['TIDAK_HADIR', 'PERUBAHAN_MENUNGGU_PERSETUJUAN'].includes(status)) {
    return 'MENUNGGU_PIHAK_LAIN'
  }
  return 'TIDAK_AKTIF'
}

export function aksiKeputusanJadwal(
  pickupStatus: string,
  jenis: 'DIKONFIRMASI' | 'DITOLAK'
): { action: 'SETUJU_TANGGAL' | 'TOLAK_TANGGAL' | 'SETUJU_PERUBAHAN' | 'TOLAK_PERUBAHAN' } {
  if (pickupStatus === 'PERUBAHAN_MENUNGGU_PERSETUJUAN') {
    return {
      action: jenis === 'DIKONFIRMASI' ? 'SETUJU_PERUBAHAN' : 'TOLAK_PERUBAHAN',
    } as { action: 'SETUJU_PERUBAHAN' | 'TOLAK_PERUBAHAN' }
  }
  return {
    action: jenis === 'DIKONFIRMASI' ? 'SETUJU_TANGGAL' : 'TOLAK_TANGGAL',
  } as { action: 'SETUJU_TANGGAL' | 'TOLAK_TANGGAL' }
}

// ==========================================
// Pembatalan pesanan (BR-007, BR-020, GR-06)
// ==========================================

export type PembatalanUntukKeputusan = {
  orderStatus?: string | null
  cancelledAt?: unknown
  cancelReason?: string | null
  riwayat?: RiwayatKeputusan[]
}

export function keputusanPembatalanTersimpan(
  detail: PembatalanUntukKeputusan
): KeputusanTersimpan {
  if (teks(detail.orderStatus) === 'DIBATALKAN' && detail.cancelledAt) {
    return { tersimpan: true, jenis: 'DIKONFIRMASI', alasan: teks(detail.cancelReason) || null }
  }
  const penolakan = (detail.riwayat || []).find(
    (item) =>
      teks(item.domain) === 'PEMBATALAN' &&
      (teks(item.status) === 'DITOLAK' || teks(item.newStatus) === 'DITOLAK')
  )
  if (penolakan) {
    return {
      tersimpan: true,
      jenis: 'DITOLAK',
      alasan: teksPertama(penolakan.alasanKeputusan, penolakan.reason),
    }
  }
  return TIDAK_TERSIMPAN
}

export function statusKeputusanPembatalan(
  detail: PembatalanUntukKeputusan,
  bisaBatalkan: boolean
): StatusKeputusan {
  if (keputusanPembatalanTersimpan(detail).tersimpan) return 'TERSIMPAN'
  if (['SELESAI', 'DIBATALKAN'].includes(teks(detail.orderStatus))) return 'TIDAK_AKTIF'
  return bisaBatalkan ? 'MENUNGGU' : 'MENUNGGU_PIHAK_LAIN'
}

/**
 * Bagian pembatalan baru tampil setelah keputusan utama tersimpan, atau saat
 * memang ada pengajuan pembatalan yang masuk setelahnya.
 */
export function bolehTampilkanPembatalan(args: {
  pembayaran: PembayaranUntukKeputusan
  peran: PeranAdminPesanan
  jadwal: JadwalUntukKeputusan
  pembatalan: PembatalanUntukKeputusan
  adaPengajuanPembatalan: boolean
}): boolean {
  if (args.adaPengajuanPembatalan) return true
  if (keputusanPembatalanTersimpan(args.pembatalan).tersimpan) return true
  if (['DIBATALKAN', 'SELESAI'].includes(teks(args.pembatalan.orderStatus))) return true
  if (keputusanPembayaranTersimpan(args.pembayaran, args.peran).tersimpan) return true
  return keputusanJadwalTersimpan(args.jadwal).tersimpan
}

/** Alasan penolakan pembatalan wajib minimal 3 karakter (sumber tunggal BR-007). */
export function validasiAlasanPenolakanPembatalan(alasan: unknown) {
  return validasiAlasanTeks(alasan)
}

// ==========================================
// Draft formulir & penyimpanan sekaligus (satu tombol Simpan Keputusan)
// ==========================================

export type DraftFormulirKeputusan = {
  jenis: JenisKeputusan | null
  alasan: string
}

export type DraftPembayaranKirim = {
  action: 'PERIKSA_AWAL' | 'PUTUS_FINAL'
  keputusan: 'DITERUSKAN' | 'DISETUJUI' | 'DITOLAK'
  alasan: string
}

export type DraftJadwalKirim = {
  action: 'SETUJU_TANGGAL' | 'TOLAK_TANGGAL' | 'SETUJU_PERUBAHAN' | 'TOLAK_PERUBAHAN'
  alasan: string
}

/** Draft yang dikirim panel ke induk halaman. */
export type DraftPanelKeputusan = {
  menunggu: boolean
  lengkap: boolean
  pembayaran?: DraftPembayaranKirim | null
  jadwal?: DraftJadwalKirim | null
}

/**
 * Draft lengkap bila pilihan sudah ditentukan dan penolakan memuat alasan.
 * Konfirmasi tidak memerlukan alasan.
 */
export function draftKeputusanLengkap(draft: DraftFormulirKeputusan): boolean {
  if (!draft.jenis) return false
  return draft.jenis === 'DIKONFIRMASI' || teks(draft.alasan).length >= 3
}

const AKSI_PEMBAYARAN_DIIZINKAN = new Set(['PERIKSA_AWAL', 'PUTUS_FINAL'])
const AKSI_JADWAL_DIIZINKAN = new Set([
  'SETUJU_TANGGAL',
  'TOLAK_TANGGAL',
  'SETUJU_PERUBAHAN',
  'TOLAK_PERUBAHAN',
])

/**
 * Susun satu permintaan penyimpanan keputusan utama. Hanya aksi Konfirmasi/Tolak
 * yang boleh masuk ke penyimpanan sekaligus; penanganan lanjutan tetap memakai
 * endpoint masing-masing. Melempar pesan Bahasa Indonesia bila draft belum sah.
 */
export function susunKeputusanBatch(args: {
  pembayaran?: DraftPembayaranKirim | null
  jadwal?: DraftJadwalKirim | null
}): { keputusan: { pembayaran?: DraftPembayaranKirim; jadwal?: DraftJadwalKirim } } {
  const keputusan: { pembayaran?: DraftPembayaranKirim; jadwal?: DraftJadwalKirim } = {}

  if (args.pembayaran) {
    const draft = args.pembayaran
    if (!AKSI_PEMBAYARAN_DIIZINKAN.has(draft.action)) {
      throw new Error('Aksi keputusan pembayaran tidak dikenali')
    }
    if (!['DITERUSKAN', 'DISETUJUI', 'DITOLAK'].includes(draft.keputusan)) {
      throw new Error('Nilai keputusan pembayaran tidak valid')
    }
    if (draft.keputusan === 'DITOLAK' && teks(draft.alasan).length < 3) {
      throw new Error('Alasan Menolak pembayaran wajib diisi minimal 3 karakter')
    }
    keputusan.pembayaran = {
      action: draft.action,
      keputusan: draft.keputusan,
      alasan: teks(draft.alasan),
    }
  }

  if (args.jadwal) {
    const draft = args.jadwal
    if (!AKSI_JADWAL_DIIZINKAN.has(draft.action)) {
      throw new Error('Aksi keputusan jadwal tidak dikenali')
    }
    if (draft.action.startsWith('TOLAK_') && teks(draft.alasan).length < 3) {
      throw new Error('Alasan Menolak jadwal wajib diisi minimal 3 karakter')
    }
    keputusan.jadwal = { action: draft.action, alasan: teks(draft.alasan) }
  }

  if (Object.keys(keputusan).length === 0) {
    throw new Error('Belum ada keputusan yang dipilih untuk disimpan')
  }
  return { keputusan }
}

/** Penanda ringkas bahwa semua bagian yang menunggu sudah diisi lengkap. */
export function semuaDraftSiapDisimpan(drafts: Array<DraftPanelKeputusan | null>): boolean {
  const aktif = drafts.filter((draft): draft is DraftPanelKeputusan => Boolean(draft?.menunggu))
  return aktif.length > 0 && aktif.every((draft) => draft.lengkap)
}
