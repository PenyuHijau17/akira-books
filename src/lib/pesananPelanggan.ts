// src/lib/pesananPelanggan.ts
// Logika murni halaman Pesanan Saya: tab utama, filter status cepat, dan lencana
// notifikasi. Tanpa akses database dan tanpa field modal/laba (GR-03).

export type TabPesananPelanggan = 'daftar' | 'notifikasi'
export type FilterPesananPelanggan = 'semua' | 'aktif' | 'selesai' | 'dibatalkan'

export type PilihanTabPelanggan = {
  value: TabPesananPelanggan
  label: string
}

export type PilihanFilterPelanggan = {
  value: FilterPesananPelanggan
  label: string
  keterangan: string
}

export const TAB_PESANAN_PELANGGAN: PilihanTabPelanggan[] = [
  { value: 'daftar', label: 'Daftar Pesanan Saya' },
  { value: 'notifikasi', label: 'Notifikasi Pesanan' },
]

export const FILTER_PESANAN_PELANGGAN: PilihanFilterPelanggan[] = [
  {
    value: 'semua',
    label: 'Semua',
    keterangan: 'Seluruh pesanan Anda.',
  },
  {
    value: 'aktif',
    label: 'Aktif / Perlu Tindakan',
    keterangan: 'Pesanan yang belum selesai atau masih perlu ditindaklanjuti.',
  },
  {
    value: 'selesai',
    label: 'Selesai',
    keterangan: 'Pesanan yang bukunya sudah diserahkan.',
  },
  {
    value: 'dibatalkan',
    label: 'Dibatalkan',
    keterangan: 'Pesanan yang dibatalkan dan tidak diproses lagi.',
  },
]

const STATUS_AKTIF = new Set([
  'MENUNGGU_PEMBAYARAN',
  'SUDAH_DIBAYAR',
  'MENUNGGU_DIAMBIL',
])

/** Filter status cepat; status tak dikenal tetap tampil pada "Semua". */
export function filterPesananPelanggan<T extends { orderStatus: string }>(
  daftar: T[],
  filter: FilterPesananPelanggan
): T[] {
  if (filter === 'semua') return daftar
  if (filter === 'selesai') return daftar.filter((p) => p.orderStatus === 'SELESAI')
  if (filter === 'dibatalkan') return daftar.filter((p) => p.orderStatus === 'DIBATALKAN')
  return daftar.filter((p) => STATUS_AKTIF.has(p.orderStatus))
}

/** Jumlah pesanan per filter, dipakai untuk keterangan kecil pada tombol filter. */
export function hitungPerFilter<T extends { orderStatus: string }>(
  daftar: T[]
): Record<FilterPesananPelanggan, number> {
  return {
    semua: daftar.length,
    aktif: filterPesananPelanggan(daftar, 'aktif').length,
    selesai: filterPesananPelanggan(daftar, 'selesai').length,
    dibatalkan: filterPesananPelanggan(daftar, 'dibatalkan').length,
  }
}

/** Pesanan dianggap perlu tindakan bila masih menunggu pembayaran/jadwal. */
export function pesananPerluTindakan(pesanan: {
  orderStatus: string
  paymentProofStatus?: string | null
  pickupStatus?: string | null
}): boolean {
  if (pesanan.orderStatus === 'MENUNGGU_PEMBAYARAN') return true
  if (pesanan.paymentProofStatus === 'PERLU_BUKTI_BARU') return true
  if (pesanan.orderStatus === 'SUDAH_DIBAYAR' && pesanan.pickupStatus === 'PERLU_TANGGAL_BARU') {
    return true
  }
  return false
}

/** Lencana tab notifikasi: angka dibatasi 99+ agar tidak merusak tata letak. */
export function labelLencanaNotifikasi(jumlah: number): string | null {
  const nilai = Math.max(0, Math.trunc(Number(jumlah) || 0))
  if (nilai <= 0) return null
  return nilai > 99 ? '99+' : String(nilai)
}
