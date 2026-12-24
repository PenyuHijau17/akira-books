// src/lib/laporanTampilan.ts
// Penyaringan payload laporan untuk halaman /admin/laporan.
// Sesuai penyederhanaan tampilan: hanya pemasukan, penjualan, transaksi, dan
// buku terjual yang dikirim ke komponen halaman. Rincian laba, modal, refund,
// dan metrik pembatalan sengaja dibuang sebelum masuk state React.
// Hak akses tetap diverifikasi server: ADMIN_UTAMA saja (GR-02/GR-03).

import { normalisasiTopPembeli } from '@/lib/penjualanOffline'

export type RingkasanTampilan = {
  pembayaranTerverifikasi: number
  penjualanOnline: number
  penjualanOffline: number
  totalUnit: number
  jumlahOrderSelesai: number
  jumlahPenjualanOffline: number
}

export type EntriRiwayatTampilan = {
  jenis: string
  referensi: string
  waktu: string
  nominal: number
}

export type TitikStatistikTampilan = {
  label: string
  online: number
  offline: number
}

export type TopBukuTampilan = {
  id: string
  judul: string
  kode: string
  unit: number
  slug: string
  author: string | null
  publisher: string | null
  publishYear: number | null
  kategori: string
  kategoriList: string[]
  imageUrl: string | null
  sellingPrice: number
  stockTotal: number
  status: string
  discountType: string | null
  discountValue: number | null
  discountStartAt: string | null
  discountEndAt: string | null
}

export type TopPembeliTampilan = {
  pembeliId: string
  nama: string
  email: string
  jumlahTransaksi: number
  totalUnit: number
  totalNominal: number
}

export type TopPembeliLaporanTampilan = {
  berdasarkanJumlah: TopPembeliTampilan[]
  berdasarkanNominal: TopPembeliTampilan[]
}

export type StatistikTampilan = {
  saluran: { online: number; offline: number }
  titik: TitikStatistikTampilan[]
  topBuku: TopBukuTampilan[]
  topPembeli: TopPembeliLaporanTampilan
}

export type RiwayatHalamanTampilan = {
  halaman: number
  perHalaman: number
  total: number
  totalHalaman: number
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
  statistik: StatistikTampilan
  riwayat: EntriRiwayatTampilan[]
  riwayatHalaman: RiwayatHalamanTampilan
}

/** Label ringkasan yang benar-benar tampil di halaman laporan. */
export const LABEL_RINGKASAN_TAMPILAN = [
  'Total Pemasukan',
  'Total Buku Terjual',
  'Penjualan Online',
  'Penjualan Offline',
  'Jumlah Transaksi Online',
  'Jumlah Transaksi Offline',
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
  const statistik = laporan?.statistik ?? {}
  const saluran = statistik?.saluran ?? {}
  const halaman = laporan?.riwayatHalaman ?? {}
  const topPembeliMentah = statistik?.topPembeli ?? {}
  const topPembeliBersih = (daftar: unknown): TopPembeliTampilan[] =>
    normalisasiTopPembeli(daftar).slice(0, 5)
  return {
    periode: {
      jenis: String(periode.jenis ?? 'mingguan'),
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
    },
    statistik: {
      saluran: {
        online: Number(saluran.online ?? ringkasan.penjualanOnline ?? 0),
        offline: Number(saluran.offline ?? ringkasan.penjualanOffline ?? 0),
      },
      titik: Array.isArray(statistik?.titik)
        ? statistik.titik.map((titik: any) => ({
            label: String(titik?.label ?? ''),
            online: Number(titik?.online ?? 0),
            offline: Number(titik?.offline ?? 0),
          }))
        : [],
      topBuku: Array.isArray(statistik?.topBuku)
        ? statistik.topBuku.slice(0, 5).map((buku: any) => {
            const judul = String(buku?.judul ?? buku?.title ?? '')
            const kode = String(buku?.kode ?? buku?.code ?? '')
            const id = String(buku?.id ?? '').trim()
            const angkaAtauNull = (nilai: unknown): number | null => {
              if (nilai === null || nilai === undefined || nilai === '') return null
              const angka = Number(nilai)
              return Number.isFinite(angka) ? angka : null
            }
            const teksAtauNull = (nilai: unknown): string | null => {
              if (typeof nilai !== 'string') return null
              const teks = nilai.trim()
              return teks ? teks : null
            }
            const kategoriList = Array.isArray(buku?.kategoriList)
              ? buku.kategoriList
                  .map((nama: unknown) => String(nama ?? '').trim())
                  .filter((nama: string) => nama.length > 0)
              : []
            return {
              id: id || `manual:${judul}`,
              judul,
              kode,
              unit: Number(buku?.unit ?? 0) || 0,
              slug: String(buku?.slug ?? ''),
              author: teksAtauNull(buku?.author),
              publisher: teksAtauNull(buku?.publisher),
              publishYear: angkaAtauNull(buku?.publishYear),
              kategori: String(buku?.kategori ?? ''),
              kategoriList,
              imageUrl: teksAtauNull(buku?.imageUrl),
              sellingPrice: Number(buku?.sellingPrice ?? 0) || 0,
              stockTotal: Number(buku?.stockTotal ?? 0) || 0,
              status: String(buku?.status ?? 'TERSEDIA') || 'TERSEDIA',
              discountType: teksAtauNull(buku?.discountType),
              discountValue: angkaAtauNull(buku?.discountValue),
              discountStartAt: teksAtauNull(buku?.discountStartAt),
              discountEndAt: teksAtauNull(buku?.discountEndAt),
            }
          })
        : [],
      topPembeli: {
        berdasarkanJumlah: topPembeliBersih(topPembeliMentah?.berdasarkanJumlah),
        berdasarkanNominal: topPembeliBersih(topPembeliMentah?.berdasarkanNominal),
      },
    },
    riwayat: saringRiwayatTampilan(laporan?.riwayat),
    riwayatHalaman: {
      halaman: Math.max(1, Number(halaman.halaman ?? 1)),
      perHalaman: Math.max(1, Number(halaman.perHalaman ?? 20)),
      total: Math.max(0, Number(halaman.total ?? 0)),
      totalHalaman: Math.max(1, Number(halaman.totalHalaman ?? 1)),
    },
  }
}
