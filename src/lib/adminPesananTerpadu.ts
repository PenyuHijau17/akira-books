// src/lib/adminPesananTerpadu.ts
// Logika murni halaman pemrosesan pesanan terpadu (/admin/pesanan).
// Dipakai oleh UI, tautan notifikasi, dan unit test. GR-03: tidak memuat
// field modal/laba; semua data yang masuk sudah disaring di API server.
//
// Rombakan Tahap 14: alur kerja admin dipadatkan menjadi TIGA tab tanpa
// duplikasi. Setiap pesanan berada tepat di satu tab:
//   1. perlu-tindakan  — butuh verifikasi bayar / konfirmasi jadwal / keputusan
//      pembatalan, atau masih menunggu langkah pelanggan.
//   2. siap-diambil    — sudah dibayar & jadwal disetujui, siap diserahkan.
//   3. riwayat-selesai — sudah diambil (SELESAI) atau dibatalkan.

import {
  labelStatusBukti,
  labelStatusJadwal,
  labelStatusPesanan,
  labelStatusRefund,
} from '@/lib/pesanan'

export type TabProsesPesanan = 'perlu-tindakan' | 'siap-diambil' | 'riwayat-selesai'

export type TabPesananTampil = {
  value: TabProsesPesanan
  label: string
  deskripsi: string
}

export const TAB_PROSES_PESANAN: TabPesananTampil[] = [
  {
    value: 'perlu-tindakan',
    label: 'Perlu Tindakan',
    deskripsi: 'Verifikasi bayar, konfirmasi jadwal, atau keputusan pembatalan.',
  },
  {
    value: 'siap-diambil',
    label: 'Siap Diambil',
    deskripsi: 'Sudah dibayar & siap diserahkan di booth CFD.',
  },
  {
    value: 'riwayat-selesai',
    label: 'Riwayat / Selesai',
    deskripsi: 'Pesanan sudah diambil atau dibatalkan.',
  },
]

const DAFTAR_TAB = new Set<string>(TAB_PROSES_PESANAN.map((item) => item.value))

/** Nilai tab lama tetap diterima agar tautan lama/notifikasi tidak rusak. */
const TAB_LEGACY: Record<string, TabProsesPesanan> = {
  semua: 'perlu-tindakan',
  'verifikasi-bayar': 'perlu-tindakan',
  'konfirmasi-jadwal': 'perlu-tindakan',
  'pembatalan-refund': 'perlu-tindakan',
  'siap-diambil-selesai': 'siap-diambil',
}

export function tabDariQuery(nilai: string | null | undefined): TabProsesPesanan {
  const bersih = String(nilai || '')
  if (DAFTAR_TAB.has(bersih)) return bersih as TabProsesPesanan
  return TAB_LEGACY[bersih] ?? 'perlu-tindakan'
}

export function labelTab(tab: TabProsesPesanan): string {
  return TAB_PROSES_PESANAN.find((item) => item.value === tab)?.label || 'Perlu Tindakan'
}

export function tautanProsesPesanan(tab: TabProsesPesanan, orderId?: string | null): string {
  const dasar = `/admin/pesanan?tab=${encodeURIComponent(tab)}`
  return orderId ? `${dasar}&order=${encodeURIComponent(orderId)}` : dasar
}

/** Aksi utama pada kartu notifikasi sesuai tab tujuan. */
export function labelAksiNotifikasi(tab: TabProsesPesanan, jenis?: string | null): string {
  const nilai = String(jenis || '').toUpperCase()
  switch (tab) {
    case 'perlu-tindakan':
      if (nilai.startsWith('PEMBATALAN') || nilai.startsWith('REFUND')) {
        return 'Tinjau Pembatalan'
      }
      if (nilai.startsWith('JADWAL') || nilai.startsWith('PENGINGAT_JADWAL')) {
        return 'Proses Jadwal'
      }
      if (nilai.startsWith('BUKTI') || nilai.startsWith('PEMBAYARAN')) {
        return 'Proses Pembayaran'
      }
      return 'Proses Pesanan'
    case 'siap-diambil':
      return 'Lihat Pesanan Siap Diambil'
    case 'riwayat-selesai':
      return 'Lihat Pesanan Selesai'
    default:
      return 'Buka Proses Pesanan'
  }
}

/**
 * Jenis notifikasi dipetakan ke tab tujuan. Tindakan bayar, jadwal, dan
 * pembatalan semuanya berkumpul di antrean "Perlu Tindakan".
 */
export function tabDariJenisNotifikasi(
  jenis: string | null | undefined,
  kategori: string | null | undefined = null
): TabProsesPesanan {
  const nilai = String(jenis || '').toUpperCase()
  if (nilai.startsWith('PEMBATALAN') || nilai.startsWith('REFUND')) {
    return 'perlu-tindakan'
  }
  if (nilai.startsWith('JADWAL') || nilai.startsWith('PENGINGAT_JADWAL')) {
    return 'perlu-tindakan'
  }
  if (
    nilai.startsWith('BUKTI') ||
    nilai.startsWith('PEMBAYARAN') ||
    nilai.startsWith('PUTUSAN') ||
    nilai.startsWith('METODE') ||
    nilai.startsWith('TENGGAT') ||
    nilai.startsWith('QRIS') ||
    nilai.startsWith('PENGINGAT_BUKTI') ||
    nilai.startsWith('PENGINGAT_PUTUSAN') ||
    String(kategori || '').toUpperCase() === 'PEMBAYARAN'
  ) {
    return 'perlu-tindakan'
  }
  return 'perlu-tindakan'
}

export type ItemPesananTerpadu = {
  id: string
  orderNumber: string
  orderStatus: string
  paymentProofStatus: string
  paymentReviewStatus: string | null
  paidAt: string | null
  paymentMethod: string | null
  totalAmount: number
  pickupStatus: string | null
  pickupSundayDate: string | null
  refundStatus: string | null
  cancelReason: string | null
  cancelledAt: string | null
  pembeliNama: string | null
  ringkasanBuku: string | null
  jumlahItem: number
  perluBayar: boolean
  perluJadwal: boolean
  perluPembatalan: boolean
  siapDiambil: boolean
}

export type SumberDaftarTerpadu = {
  semua?: unknown[]
  pembayaran?: unknown[]
  jadwal?: unknown[]
  pembatalan?: unknown[]
}

function teks(nilai: unknown): string {
  return typeof nilai === 'string' ? nilai : ''
}

function angka(nilai: unknown): number {
  const hasil = Number(nilai)
  return Number.isFinite(hasil) ? hasil : 0
}

const STATUS_ORDER_TUTUP = new Set(['SELESAI', 'DIBATALKAN'])
const STATUS_REVIEW_MENUNGGU = new Set([
  'MENUNGGU_PUTUSAN_UTAMA',
  'DIKEMBALIKAN_KE_PEMERIKSA',
  'DIAMBIL_ALIH_UTAMA',
])

/** Perlu bayar hanya untuk pembayaran yang belum lunas dan masih menunggu tindakan. */
export function pembayaranMenungguVerifikasi(item: {
  orderStatus?: string | null
  paymentProofStatus?: string | null
  paymentReviewStatus?: string | null
  paidAt?: string | null
}): boolean {
  const statusOrder = teks(item.orderStatus)
  if (STATUS_ORDER_TUTUP.has(statusOrder)) return false
  if (
    Boolean(teks(item.paidAt)) ||
    teks(item.paymentProofStatus) === 'TERVERIFIKASI' ||
    teks(item.paymentReviewStatus) === 'DISETUJUI'
  ) {
    return false
  }
  return (
    teks(item.paymentProofStatus) === 'MENUNGGU_VERIFIKASI' ||
    teks(item.paymentProofStatus) === 'PERLU_BUKTI_BARU' ||
    STATUS_REVIEW_MENUNGGU.has(teks(item.paymentReviewStatus)) ||
    statusOrder === 'MENUNGGU_PEMBAYARAN'
  )
}

/** Penanda jadwal hanya untuk MENUNGGU_KONFIRMASI. */
export function jadwalMenungguKonfirmasi(item: {
  orderStatus?: string | null
  pickupStatus?: string | null
}): boolean {
  return (
    teks(item.pickupStatus) === 'MENUNGGU_KONFIRMASI' &&
    !STATUS_ORDER_TUTUP.has(teks(item.orderStatus))
  )
}

/**
 * Pembatalan bersifat final. "Perlu pembatalan" hanya muncul bila alasan
 * pembatalan sudah tercatat tetapi status/waktu finalisasi belum ada.
 */
export function pembatalanMenungguKeputusan(item: {
  orderStatus?: string | null
  cancelReason?: string | null
  cancelledAt?: string | null
}): boolean {
  if (!teks(item.cancelReason).trim()) return false
  return teks(item.orderStatus) !== 'DIBATALKAN' || !teks(item.cancelledAt)
}

/** Pesanan sudah dibayar (uang riil diterima) dan belum ditutup. */
export function pesananSudahDibayar(item: {
  orderStatus?: string | null
  paymentProofStatus?: string | null
  paymentReviewStatus?: string | null
  paidAt?: string | null
}): boolean {
  const statusOrder = teks(item.orderStatus)
  if (STATUS_ORDER_TUTUP.has(statusOrder)) return false
  return (
    Boolean(teks(item.paidAt)) ||
    teks(item.paymentProofStatus) === 'TERVERIFIKASI' ||
    teks(item.paymentReviewStatus) === 'DISETUJUI' ||
    statusOrder === 'SUDAH_DIBAYAR' ||
    statusOrder === 'MENUNGGU_DIAMBIL'
  )
}

/** Sudah dibayar & jadwal pengambilan disetujui → siap diserahkan. */
export function pesananSiapDiambil(item: {
  orderStatus?: string | null
  paymentProofStatus?: string | null
  paymentReviewStatus?: string | null
  paidAt?: string | null
  pickupStatus?: string | null
}): boolean {
  if (!pesananSudahDibayar(item)) return false
  return teks(item.orderStatus) === 'MENUNGGU_DIAMBIL' || teks(item.pickupStatus) === 'DISETUJUI'
}

/**
 * Syarat tombol "Selesaikan Pesanan (Buku Diserahkan)" — sengaja identik dengan
 * `validasiSelesai` di server agar UI tidak menawarkan aksi yang pasti ditolak.
 */
export function bolehSerahTerimaPesanan(item: {
  orderStatus?: string | null
  paymentProofStatus?: string | null
}): boolean {
  if (!['MENUNGGU_DIAMBIL', 'SUDAH_DIBAYAR'].includes(teks(item.orderStatus))) return false
  return teks(item.paymentProofStatus) === 'TERVERIFIKASI'
}

/** Status ringkas saat tidak ada tindakan yang tertunda. */
export function statusRingkasPesanan(item: ItemPesananTerpadu): string | null {
  const statusOrder = teks(item.orderStatus)
  if (statusOrder === 'SELESAI') return 'Selesai'
  if (statusOrder === 'DIBATALKAN') return 'Dibatalkan'
  if (item.siapDiambil) return 'Siap Diambil'
  if (teks(item.paymentProofStatus) === 'TERVERIFIKASI') return 'Sudah Dibayar'
  return null
}

/** Kategori alur tunggal — setiap pesanan berada tepat di satu tab. */
export type KategoriAlur = TabProsesPesanan

export function kategoriAlurPesanan(item: ItemPesananTerpadu): KategoriAlur {
  const statusOrder = teks(item.orderStatus)
  if (STATUS_ORDER_TUTUP.has(statusOrder)) return 'riwayat-selesai'
  if (item.perluBayar || item.perluJadwal || item.perluPembatalan) return 'perlu-tindakan'
  if (item.siapDiambil) return 'siap-diambil'
  // Sisa pesanan aktif (mis. menunggu pelanggan memilih jadwal) tetap
  // ditampilkan agar tidak ada pesanan yang "hilang" dari antrean admin.
  return 'perlu-tindakan'
}

export type VarianPenandaStatus = 'success' | 'warning' | 'danger' | 'info' | 'neutral'
export type PenandaStatusPesanan = { label: string; variant: VarianPenandaStatus }

/** Badge ringkas di kolom kiri: hanya aksi tertunda, atau status akhir. */
export function penandaStatusPesanan(item: ItemPesananTerpadu): PenandaStatusPesanan[] {
  const hasil: PenandaStatusPesanan[] = []
  if (item.perluBayar) hasil.push({ label: 'Perlu bayar', variant: 'warning' })
  if (item.perluJadwal) hasil.push({ label: 'Perlu jadwal', variant: 'info' })
  if (item.perluPembatalan) hasil.push({ label: 'Perlu pembatalan', variant: 'danger' })
  if (hasil.length === 0) {
    const ringkas = statusRingkasPesanan(item)
    if (ringkas) hasil.push({ label: ringkas, variant: 'success' })
  }
  return hasil
}

/** Label aksi utama pada kartu antrean. */
export function labelAksiKartu(item: ItemPesananTerpadu): string {
  if (item.perluPembatalan) return 'Pengajuan Batal'
  if (item.perluBayar) return 'Verifikasi Bayar'
  if (item.perluJadwal) return 'Konfirmasi Jadwal'
  const statusOrder = teks(item.orderStatus)
  if (STATUS_ORDER_TUTUP.has(statusOrder)) {
    return statusOrder === 'SELESAI' ? 'Selesai' : 'Dibatalkan'
  }
  if (item.siapDiambil) return 'Siap Diambil'
  return 'Menunggu Pelanggan'
}

/**
 * Gabungkan tiga antrean menjadi satu daftar. Penanda dihitung ulang dari
 * status akhir hasil penggabungan — bukan dari asal antrean — agar badge tidak
 * bertahan setelah pembayaran/jadwal disetujui.
 */
export function gabungkanDaftarPesanan(sumber: SumberDaftarTerpadu): ItemPesananTerpadu[] {
  const hasil = new Map<string, ItemPesananTerpadu>()

  function masukkan(nilai: unknown) {
    if (!nilai || typeof nilai !== 'object') return
    const item = nilai as Record<string, unknown>
    const id = teks(item.id)
    if (!id) return
    const ada = hasil.get(id)
    const dasar: ItemPesananTerpadu = {
      id,
      orderNumber: teks(item.orderNumber),
      orderStatus: teks(item.orderStatus),
      paymentProofStatus: teks(item.paymentProofStatus),
      paymentReviewStatus: teks(item.paymentReviewStatus) || null,
      paidAt: teks(item.paidAt) || null,
      paymentMethod: teks(item.paymentMethod) || null,
      totalAmount: angka(item.totalAmount),
      pickupStatus: teks(item.pickupStatus) || null,
      pickupSundayDate: teks(item.pickupSundayDate) || null,
      refundStatus: teks(item.refundStatus) || null,
      cancelReason: teks(item.cancelReason) || null,
      cancelledAt: teks(item.cancelledAt) || null,
      pembeliNama: teks(item.pembeliNama) || null,
      ringkasanBuku: teks(item.ringkasanBuku) || null,
      jumlahItem: angka(item.jumlahItem),
      perluBayar: false,
      perluJadwal: false,
      perluPembatalan: false,
      siapDiambil: false,
    }

    hasil.set(
      id,
      ada
        ? {
            ...ada,
            orderNumber: ada.orderNumber || dasar.orderNumber,
            orderStatus: ada.orderStatus || dasar.orderStatus,
            paymentProofStatus: dasar.paymentProofStatus || ada.paymentProofStatus,
            paymentReviewStatus: dasar.paymentReviewStatus || ada.paymentReviewStatus,
            paidAt: dasar.paidAt || ada.paidAt,
            paymentMethod: dasar.paymentMethod || ada.paymentMethod,
            pickupStatus: dasar.pickupStatus || ada.pickupStatus,
            pickupSundayDate: dasar.pickupSundayDate || ada.pickupSundayDate,
            refundStatus: dasar.refundStatus || ada.refundStatus,
            cancelReason: dasar.cancelReason || ada.cancelReason,
            cancelledAt: dasar.cancelledAt || ada.cancelledAt,
            totalAmount: ada.totalAmount || dasar.totalAmount,
            pembeliNama: ada.pembeliNama || dasar.pembeliNama,
            ringkasanBuku: ada.ringkasanBuku || dasar.ringkasanBuku,
            jumlahItem: ada.jumlahItem || dasar.jumlahItem,
          }
        : dasar
    )
  }

  for (const item of sumber.semua || []) masukkan(item)
  for (const item of sumber.pembayaran || []) masukkan(item)
  for (const item of sumber.jadwal || []) masukkan(item)
  for (const item of sumber.pembatalan || []) masukkan(item)

  return [...hasil.values()]
    .map((item) => ({
      ...item,
      perluBayar: pembayaranMenungguVerifikasi(item),
      perluJadwal: jadwalMenungguKonfirmasi(item),
      perluPembatalan: pembatalanMenungguKeputusan(item),
      siapDiambil: pesananSiapDiambil(item),
    }))
    .sort((a, b) => a.orderNumber.localeCompare(b.orderNumber))
}

export function saringDaftarPesanan(
  daftar: ItemPesananTerpadu[],
  tab: TabProsesPesanan
): ItemPesananTerpadu[] {
  return daftar.filter((item) => kategoriAlurPesanan(item) === tab)
}

/** Jumlah pesanan per tab untuk badge angka. */
export function hitungJumlahTab(
  daftar: ItemPesananTerpadu[]
): Record<TabProsesPesanan, number> {
  const jumlah: Record<TabProsesPesanan, number> = {
    'perlu-tindakan': 0,
    'siap-diambil': 0,
    'riwayat-selesai': 0,
  }
  for (const item of daftar) jumlah[kategoriAlurPesanan(item)] += 1
  return jumlah
}

// ==========================================
// Riwayat status dalam bahasa alami (modal pesanan)
// ==========================================

export type EntriRiwayatStatus = {
  id?: string
  domain: string
  oldStatus: string
  newStatus: string
  reason?: string | null
  actorRole?: string | null
  createdAt?: string | null
}

const PETA_LABEL_DOMAIN: Record<string, (status: string) => string> = {
  ORDER: labelStatusPesanan,
  PAYMENT: labelStatusBukti,
  PICKUP: labelStatusJadwal,
  REFUND: labelStatusRefund,
}

const AWALAN_DOMAIN: Record<string, string> = {
  ORDER: 'Status pesanan',
  PAYMENT: 'Pembayaran',
  PICKUP: 'Jadwal pengambilan',
  REFUND: 'Pengembalian dana',
  PEMBATALAN: 'Pembatalan',
}

/** Ubah status teknis (MENUNGGU_DIAMBIL) menjadi frasa yang mudah dibaca. */
function labelRamah(status: string): string {
  const nilai = String(status || '').trim()
  if (!nilai) return 'status awal'
  const hasil = nilai.replace(/_/g, ' ').toLowerCase()
  return hasil.charAt(0).toUpperCase() + hasil.slice(1)
}

function labelDomain(domain: string, status: string): string {
  const peta = PETA_LABEL_DOMAIN[String(domain || '').toUpperCase()]
  return peta ? peta(status) : labelRamah(status)
}

function labelPelaku(actorRole: string | null | undefined): string | null {
  switch (String(actorRole || '').toUpperCase()) {
    case 'ADMIN_UTAMA':
      return 'Admin Utama'
    case 'ADMIN_BIASA':
      return 'Admin'
    case 'CUSTOMER':
      return 'Pembeli'
    case 'SISTEM':
    case 'SYSTEM':
      return 'Sistem'
    default:
      return null
  }
}

const formatTanggalRiwayat = (nilai: string | null | undefined) => {
  if (!nilai) return null
  const tanggal = new Date(nilai)
  if (Number.isNaN(tanggal.getTime())) return null
  return tanggal.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/**
 * Ringkas log status teknis menjadi maksimal `maks` kalimat alami terbaru.
 * Dipakai modal pesanan agar admin membaca kejadian penting, bukan kode status.
 */
export function ringkasRiwayatStatus(
  riwayat: EntriRiwayatStatus[],
  maks: number = 3
): string[] {
  const kalimat: string[] = []

  for (const entri of riwayat || []) {
    const domain = String(entri.domain || '').toUpperCase()
    const awal = labelDomain(domain, entri.oldStatus)
    const akhir = labelDomain(domain, entri.newStatus)
    const awalan = AWALAN_DOMAIN[domain] || `Status ${labelRamah(domain)}`

    let teks =
      awal && akhir && awal !== akhir
        ? `${awalan}: ${awal} → ${akhir}.`
        : `${awalan}: ${akhir || awal}.`

    const pelaku = labelPelaku(entri.actorRole)
    if (pelaku) teks += ` oleh ${pelaku}.`

    const alasan = String(entri.reason || '').trim()
    if (alasan) teks += ` Alasan: ${alasan}.`

    const tanggal = formatTanggalRiwayat(entri.createdAt)
    if (tanggal) teks += ` (${tanggal})`

    if (!kalimat.includes(teks)) kalimat.push(teks)
    if (kalimat.length >= Math.max(0, maks)) break
  }

  return kalimat
}
