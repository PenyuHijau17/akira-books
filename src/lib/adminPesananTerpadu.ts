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
    label: 'Pembatalan & Refund',
    deskripsi: 'Tinjauan pembatalan dan pengembalian dana.',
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
      return String(jenis || '').toUpperCase().startsWith('REFUND')
        ? 'Proses Refund'
        : 'Tinjau Pembatalan'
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
  totalAmount: number
  pickupStatus: string | null
  pickupSundayDate: string | null
  refundStatus: string | null
  cancelReason: string | null
  perluBayar: boolean
  perluJadwal: boolean
  perluPembatalanRefund: boolean
  siapAtauSelesai: boolean
}

export type SumberDaftarTerpadu = {
  pembayaran?: unknown[]
  jadwal?: unknown[]
  pembatalan?: unknown[]
  refund?: unknown[]
}

function teks(nilai: unknown): string {
  return typeof nilai === 'string' ? nilai : ''
}

function angka(nilai: unknown): number {
  const hasil = Number(nilai)
  return Number.isFinite(hasil) ? hasil : 0
}

const STATUS_JADWAL_SIAP = new Set(['DISETUJUI', 'TIDAK_HADIR', 'PERLU_TANGGAL_BARU'])

/**
 * Gabungkan empat antrean lama menjadi satu daftar. Pesanan yang muncul di
 * beberapa antrean tetap satu baris, dengan semua penanda tab disatukan.
 */
export function gabungkanDaftarPesanan(sumber: SumberDaftarTerpadu): ItemPesananTerpadu[] {
  const hasil = new Map<string, ItemPesananTerpadu>()

  function masukkan(nilai: unknown, penanda: Partial<Pick<ItemPesananTerpadu, 'perluBayar' | 'perluJadwal' | 'perluPembatalanRefund'>>) {
    if (!nilai || typeof nilai !== 'object') return
    const item = nilai as Record<string, unknown>
    const id = teks(item.id)
    if (!id) return
    const ada = hasil.get(id)
    const orderStatus = teks(item.orderStatus)
    const pickupStatus = teks(item.pickupStatus) || null
    const siapAtauSelesai =
      orderStatus === 'SELESAI' || (pickupStatus !== null && STATUS_JADWAL_SIAP.has(pickupStatus))

    const dasar: ItemPesananTerpadu = {
      id,
      orderNumber: teks(item.orderNumber),
      orderStatus,
      paymentProofStatus: teks(item.paymentProofStatus),
      paymentReviewStatus: teks(item.paymentReviewStatus) || null,
      totalAmount: angka(item.totalAmount),
      pickupStatus,
      pickupSundayDate: teks(item.pickupSundayDate) || null,
      refundStatus: teks(item.refundStatus) || null,
      cancelReason: teks(item.cancelReason) || null,
      perluBayar: Boolean(penanda.perluBayar),
      perluJadwal: Boolean(penanda.perluJadwal),
      perluPembatalanRefund: Boolean(penanda.perluPembatalanRefund),
      siapAtauSelesai,
    }

    hasil.set(
      id,
      ada
        ? {
            ...ada,
            paymentProofStatus: dasar.paymentProofStatus || ada.paymentProofStatus,
            paymentReviewStatus: dasar.paymentReviewStatus || ada.paymentReviewStatus,
            pickupStatus: dasar.pickupStatus || ada.pickupStatus,
            pickupSundayDate: dasar.pickupSundayDate || ada.pickupSundayDate,
            refundStatus: dasar.refundStatus || ada.refundStatus,
            cancelReason: dasar.cancelReason || ada.cancelReason,
            totalAmount: ada.totalAmount || dasar.totalAmount,
            perluBayar: ada.perluBayar || dasar.perluBayar,
            perluJadwal: ada.perluJadwal || dasar.perluJadwal,
            perluPembatalanRefund: ada.perluPembatalanRefund || dasar.perluPembatalanRefund,
            siapAtauSelesai: ada.siapAtauSelesai || dasar.siapAtauSelesai,
          }
        : dasar
    )
  }

  for (const item of sumber.pembayaran || []) masukkan(item, { perluBayar: true })
  for (const item of sumber.jadwal || []) masukkan(item, { perluJadwal: true })
  for (const item of sumber.pembatalan || []) masukkan(item, { perluPembatalanRefund: true })
  for (const item of sumber.refund || []) masukkan(item, { perluPembatalanRefund: true })

  return [...hasil.values()].sort((a, b) => a.orderNumber.localeCompare(b.orderNumber))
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
      return daftar.filter((item) => item.perluPembatalanRefund)
    case 'siap-diambil-selesai':
      return daftar.filter((item) => item.siapAtauSelesai)
    default:
      return daftar
  }
}
