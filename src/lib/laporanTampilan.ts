// src/lib/laporanTampilan.ts
// Penyaringan payload laporan untuk halaman /admin/laporan.
// Sesuai penyederhanaan tampilan: hanya pemasukan, penjualan, transaksi, buku
// terjual, dan pembatalan yang dikirim ke komponen halaman. Rincian laba,
// modal, dan refund sengaja dibuang sebelum masuk state React.
// Hak akses tetap diverifikasi server: ADMIN_UTAMA saja (GR-02/GR-03).

export type RingkasanTampilan = {
  pembayaranTerverifikasi: number
  penjualanOnline: number
  penjualanOffline: number
  totalUnit: number
  jumlahOrderSelesai: number
  jumlahPenjualanOffline: number
  pembatalan: number
  nominalPembatalan: number
}

export type EntriRiwayatTampilan = {
  jenis: string
  referensi: string
  waktu: string
  nominal: number
}

export type LaporanTampilan = {
  periode: {
    jenis: string
    label: string
    mulai: string
    sampai: string
    zonaWaktu: string
  }
  ringkasan: RingkasanTampilan
  riwayat: EntriRiwayatTampilan[]
}

/** Label ringkasan yang benar-benar tampil di halaman laporan. */
export const LABEL_RINGKASAN_TAMPILAN = [
  'Total Pemasukan',
  'Penjualan Online',
  'Penjualan Offline',
  'Total Buku Terjual',
  'Jumlah Transaksi Online',
  'Jumlah Transaksi Offline',
  'Pesanan Dibatalkan',
  'Nominal Pembatalan',
] as const

const INFO_RIWAYAT: Record<string, { label: string; kanal: 'Online' | 'Offline' }> = {
  PEMBAYARAN_TERVERIFIKASI: { label: 'Pembayaran Diterima', kanal: 'Online' },
  PENJUALAN_ONLINE: { label: 'Penjualan Selesai', kanal: 'Online' },
  PENJUALAN_OFFLINE: { label: 'Penjualan Langsung', kanal: 'Offline' },
  PEMBATALAN: { label: 'Pesanan Dibatalkan', kanal: 'Online' },
}

/** Kanal dan label pendek untuk riwayat. Jenis di luar daftar tidak ditampilkan. */
export function infoKanalRiwayat(jenis: string): { label: string; kanal: 'Online' | 'Offline' } {
  return INFO_RIWAYAT[String(jenis)] ?? { label: 'Transaksi', kanal: 'Online' }
}

/**
 * Buang entri refund dan jenis yang tidak dikenal dari riwayat.
 * Riwayat refund tetap dikelola di menu Refund, bukan di laporan ringkas.
 */
export function saringRiwayatTampilan(entri: unknown): EntriRiwayatTampilan[] {
  if (!Array.isArray(entri)) return []
  return entri
    .filter((item: any) => item && Object.prototype.hasOwnProperty.call(INFO_RIWAYAT, String(item.jenis)))
    .map((item: any) => ({
      jenis: String(item.jenis),
      referensi: String(item.referensi ?? '-'),
      waktu: String(item.waktu ?? ''),
      nominal: Number(item.nominal ?? 0),
    }))
    .filter((item) => item.waktu.length > 0)
}

/** Ambil hanya field yang diperlukan halaman laporan dari respons endpoint. */
export function saringLaporanUntukTampilan(laporan: any): LaporanTampilan {
  const periode = laporan?.periode ?? {}
  const ringkasan = laporan?.ringkasan ?? {}
  return {
    periode: {
      jenis: String(periode.jenis ?? 'harian'),
      label: String(periode.label ?? ''),
      mulai: String(periode.mulai ?? ''),
      sampai: String(periode.sampai ?? ''),
      zonaWaktu: String(periode.zonaWaktu ?? 'Asia/Jakarta'),
    },
    ringkasan: {
      pembayaranTerverifikasi: Number(ringkasan.pembayaranTerverifikasi ?? 0),
      penjualanOnline: Number(ringkasan.penjualanOnline ?? 0),
      penjualanOffline: Number(ringkasan.penjualanOffline ?? 0),
      totalUnit: Number(ringkasan.totalUnit ?? 0),
      jumlahOrderSelesai: Number(ringkasan.jumlahOrderSelesai ?? 0),
      jumlahPenjualanOffline: Number(ringkasan.jumlahPenjualanOffline ?? 0),
      pembatalan: Number(ringkasan.pembatalan ?? 0),
      nominalPembatalan: Number(ringkasan.nominalPembatalan ?? 0),
    },
    riwayat: saringRiwayatTampilan(laporan?.riwayat),
  }
}
