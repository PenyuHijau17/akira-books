// src/lib/adminPesananTerpadu.ts
// Logika murni halaman pemrosesan pesanan terpadu (/admin/pesanan).
// Dipakai oleh UI, tautan notifikasi, dan unit test. GR-03: tidak memuat
// field modal/laba; semua data yang masuk sudah disaring di API server.

export type TabProsesPesanan =
  | 'semua'
  | 'verifikasi-bayar'
  | 'konfirmasi-jadwal'
  | 'pembatalan-refund'
  | 'siap-diambil-selesai'

export type TabPesananTampil = {
  value: TabProsesPesanan
  label: string
  deskripsi: string
}

export const TAB_PROSES_PESANAN: TabPesananTampil[] = [
  {
    value: 'semua',
    label: 'Semua',
    deskripsi: 'Seluruh pesanan yang perlu diproses.',
  },
  {
    value: 'verifikasi-bayar',
    label: 'Perlu Verifikasi Bayar',
    deskripsi: 'Bukti pembayaran menunggu pemeriksaan atau putusan.',
  },
  {
    value: 'konfirmasi-jadwal',
    label: 'Perlu Konfirmasi Jadwal',
    deskripsi: 'Jadwal Minggu menunggu keputusan atau perubahan.',
  },
  {
    value: 'pembatalan-refund',
    label: 'Pembatalan',
    deskripsi: 'Tinjauan pengajuan pembatalan yang belum diputuskan.',
  },
  {
    value: 'siap-diambil-selesai',
    label: 'Siap Diambil / Selesai',
    deskripsi: 'Pesanan siap diserahkan atau sudah selesai.',
  },
]

const DAFTAR_TAB = new Set<string>(TAB_PROSES_PESANAN.map((item) => item.value))

export function tabDariQuery(nilai: string | null | undefined): TabProsesPesanan {
  return DAFTAR_TAB.has(String(nilai || '')) ? (String(nilai) as TabProsesPesanan) : 'semua'
}

export function labelTab(tab: TabProsesPesanan): string {
  return TAB_PROSES_PESANAN.find((item) => item.value === tab)?.label || 'Semua'
}

export function tautanProsesPesanan(tab: TabProsesPesanan, orderId?: string | null): string {
  const dasar = `/admin/pesanan?tab=${encodeURIComponent(tab)}`
  return orderId ? `${dasar}&order=${encodeURIComponent(orderId)}` : dasar
}

/** Aksi utama pada kartu notifikasi sesuai tab tujuan. */
export function labelAksiNotifikasi(tab: TabProsesPesanan, jenis?: string | null): string {
  switch (tab) {
    case 'verifikasi-bayar':
      return 'Proses Pembayaran'
    case 'konfirmasi-jadwal':
      return 'Proses Jadwal'
    case 'pembatalan-refund':
      // Pengembalian dana kini diurus langsung oleh pembeli melalui Admin Utama.
      return 'Tinjau Pembatalan'
    case 'siap-diambil-selesai':
      return 'Lihat Pesanan Selesai'
    default:
      return 'Buka Proses Pesanan'
  }
}

/** Jenis notifikasi lama dipetakan ke tab yang benar di halaman terpadu. */
export function tabDariJenisNotifikasi(
  jenis: string | null | undefined,
  kategori: string | null | undefined = null
): TabProsesPesanan {
  const nilai = String(jenis || '').toUpperCase()
  if (nilai.startsWith('PEMBATALAN')) return 'pembatalan-refund'
  if (nilai.startsWith('REFUND')) return 'pembatalan-refund'
  if (nilai.startsWith('JADWAL') || nilai.startsWith('PENGINGAT_JADWAL')) {
    return 'konfirmasi-jadwal'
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
    return 'verifikasi-bayar'
  }
  return 'semua'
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
  perluBayar: boolean
  perluJadwal: boolean
  perluPembatalan: boolean
  siapAtauSelesai: boolean
}

export type SumberDaftarTerpadu = {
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

const STATUS_JADWAL_SIAP = new Set(['DISETUJUI', 'TIDAK_HADIR', 'PERLU_TANGGAL_BARU'])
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

/** Sesuai permintaan: penanda jadwal hanya untuk MENUNGGU_KONFIRMASI. */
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
 * Pembatalan di sistem ini bersifat final. "Perlu pembatalan" hanya muncul bila
 * alasan pembatalan sudah tercatat tetapi status/waktu finalisasi belum ada.
 * Refund tidak lagi dihitung di sini: pembeli mengurusnya langsung ke Admin Utama.
 */
export function pembatalanMenungguKeputusan(item: {
  orderStatus?: string | null
  cancelReason?: string | null
  cancelledAt?: string | null
}): boolean {
  if (!teks(item.cancelReason).trim()) return false
  return teks(item.orderStatus) !== 'DIBATALKAN' || !teks(item.cancelledAt)
}

/** Status ringkas saat tidak ada tindakan yang tertunda. */
export function statusRingkasPesanan(item: ItemPesananTerpadu): string | null {
  const statusOrder = teks(item.orderStatus)
  if (statusOrder === 'SELESAI') return 'Selesai'
  if (statusOrder === 'DIBATALKAN') return 'Dibatalkan'
  if (
    teks(item.pickupStatus) === 'DISETUJUI' &&
    ['MENUNGGU_DIAMBIL', 'SUDAH_DIBAYAR'].includes(statusOrder)
  ) {
    return 'Siap Diambil'
  }
  if (teks(item.paymentProofStatus) === 'TERVERIFIKASI') return 'Sudah Dibayar'
  return null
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

/**
 * Gabungkan tiga antrean menjadi satu daftar. Penanda dihitung ulang dari status
 * akhir hasil penggabungan — bukan dari asal antrean — agar badge tidak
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
      perluBayar: false,
      perluJadwal: false,
      perluPembatalan: false,
      siapAtauSelesai: false,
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
          }
        : dasar
    )
  }

  for (const item of sumber.pembayaran || []) masukkan(item)
  for (const item of sumber.jadwal || []) masukkan(item)
  for (const item of sumber.pembatalan || []) masukkan(item)

  return [...hasil.values()]
    .map((item) => ({
      ...item,
      perluBayar: pembayaranMenungguVerifikasi(item),
      perluJadwal: jadwalMenungguKonfirmasi(item),
      perluPembatalan: pembatalanMenungguKeputusan(item),
      siapAtauSelesai:
        item.orderStatus === 'SELESAI' ||
        (item.pickupStatus !== null && STATUS_JADWAL_SIAP.has(item.pickupStatus)),
    }))
    .sort((a, b) => a.orderNumber.localeCompare(b.orderNumber))
}

export function saringDaftarPesanan(
  daftar: ItemPesananTerpadu[],
  tab: TabProsesPesanan
): ItemPesananTerpadu[] {
  switch (tab) {
    case 'verifikasi-bayar':
      return daftar.filter((item) => item.perluBayar)
    case 'konfirmasi-jadwal':
      return daftar.filter((item) => item.perluJadwal)
    case 'pembatalan-refund':
      return daftar.filter((item) => item.perluPembatalan)
    case 'siap-diambil-selesai':
      return daftar.filter((item) => item.siapAtauSelesai)
    default:
      return daftar
  }
}
