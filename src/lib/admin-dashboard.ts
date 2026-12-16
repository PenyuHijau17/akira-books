// src/lib/admin-dashboard.ts
// Logika murni Dashboard Admin (/admin) — tanpa akses database agar mudah diuji.
// Referensi: FR-ACC-001, GR-02 (otorisasi server), GR-03 (isolasi modal/laba).

import { filterForRole } from '@/lib/isolasi'
import {
  jadwalMenungguKonfirmasi,
  pembatalanMenungguKeputusan,
  pembayaranMenungguVerifikasi,
  pesananSiapDiambil,
} from '@/lib/adminPesananTerpadu'

export type RoleDashboard = 'PENGUNGGUNG' | 'CUSTOMER' | 'ADMIN_BIASA' | 'ADMIN_UTAMA'

// Rekomendasi teknis (bukan keputusan bisnis): batas stok menipis pada kartu ringkasan.
// Nilai ini hanya dipakai untuk penandaan UI, bukan untuk aturan transaksi.
export const AMBANG_STOK_MENIPIS = 5

/** Tujuan setelah login: kedua peran admin masuk ke Dashboard Utama. */
export function tentukanTujuanSetelahLogin(role: unknown): string {
  return role === 'ADMIN_UTAMA' || role === 'ADMIN_BIASA' ? '/admin' : '/katalog'
}

/** Hanya field stok/status yang dibutuhkan dashboard: sengaja TANPA costPrice/laba (GR-03). */
export type BukuRingkasDashboard = {
  status: string
  stockTotal: number
  stockReserved: number
  mergedIntoBookId?: string | null
}

export type RingkasanBukuDashboard = {
  judulTersedia: number
  stokMenipis: number
}

/**
 * Hitung jumlah judul tersedia dan judul dengan stok menipis.
 * Stok tersedia = stockTotal - stockReserved (BR-010). Buku hasil merge duplikat tidak dihitung ulang.
 */
export function hitungRingkasanBuku(buku: BukuRingkasDashboard[]): RingkasanBukuDashboard {
  let judulTersedia = 0
  let stokMenipis = 0

  for (const item of buku) {
    if (item.status !== 'TERSEDIA' || item.mergedIntoBookId) continue
    const sisa = Number(item.stockTotal) - Number(item.stockReserved)
    if (!Number.isFinite(sisa) || sisa <= 0) continue
    judulTersedia += 1
    if (sisa <= AMBANG_STOK_MENIPIS) stokMenipis += 1
  }

  return { judulTersedia, stokMenipis }
}

export type RingkasanDashboard = {
  pembayaranMenungguVerifikasi: number
  jadwalMingguTerdekat: number
  tanggalMingguTerdekat: string | null
  pembatalanRefundAktif: number
  judulTersedia: number
  stokMenipis: number
  /** Empat angka inti Dashboard Admin: antrean kerja, serah terima, uang masuk, stok. */
  perluTindakan: number
  siapDiambil: number
  pemasukanHariIni: number
  tokoBuka: boolean
  alasanLibur: string | null
}

/**
 * Whitelist payload dashboard. Filter GR-03 dipakai sebagai pertahanan berlapis:
 * field modal/laba yang mungkin tersisip tidak boleh sampai ke Admin Biasa.
 * Angka pemasukan bukan modal/laba sehingga aman, tetapi rinciannya tetap
 * hanya dibuka untuk Admin Utama lewat halaman Laporan.
 */
export function saringRingkasanDashboardUntukPeran(
  ringkasan: RingkasanDashboard & Record<string, unknown>,
  role: RoleDashboard
): RingkasanDashboard {
  const aman = filterForRole({ ...ringkasan }, role) as Record<string, unknown>

  return {
    pembayaranMenungguVerifikasi: Number(aman.pembayaranMenungguVerifikasi) || 0,
    jadwalMingguTerdekat: Number(aman.jadwalMingguTerdekat) || 0,
    tanggalMingguTerdekat:
      typeof aman.tanggalMingguTerdekat === 'string' ? aman.tanggalMingguTerdekat : null,
    pembatalanRefundAktif: Number(aman.pembatalanRefundAktif) || 0,
    judulTersedia: Number(aman.judulTersedia) || 0,
    stokMenipis: Number(aman.stokMenipis) || 0,
    perluTindakan: Number(aman.perluTindakan) || 0,
    siapDiambil: Number(aman.siapDiambil) || 0,
    pemasukanHariIni: Number(aman.pemasukanHariIni) || 0,
    tokoBuka: Boolean(aman.tokoBuka),
    alasanLibur: typeof aman.alasanLibur === 'string' ? aman.alasanLibur : null,
  }
}

// ==========================================
// Pratinjau antrean & stok untuk Dashboard Admin
// ==========================================

/** Batas baris pratinjau agar dashboard tetap satu layar (rekomendasi teknis). */
export const BATAS_PRATINJAU_DASHBOARD = 5

export type RingkasanPesananDashboard = {
  id: string
  orderNumber: string
  orderStatus?: string | null
  paymentProofStatus?: string | null
  paymentReviewStatus?: string | null
  paidAt?: string | null
  pickupStatus?: string | null
  pickupSundayDate?: string | null
  cancelReason?: string | null
  cancelledAt?: string | null
  totalAmount?: number | null
  pembeliNama?: string | null
  ringkasanBuku?: string | null
  createdAt?: string | null
}

export type PesananPratinjauDashboard = {
  id: string
  orderNumber: string
  orderStatus: string
  pembeliNama: string | null
  totalAmount: number
  ringkasanBuku: string | null
  pickupSundayDate: string | null
  createdAt: string | null
  perluBayar: boolean
  perluJadwal: boolean
  perluPembatalan: boolean
}

/** Pesanan dianggap perlu tindakan bila bayar, jadwal, atau pembatalannya menunggu admin. */
export function perluTindakanPesanan(item: RingkasanPesananDashboard): boolean {
  return (
    pembayaranMenungguVerifikasi(item) ||
    jadwalMenungguKonfirmasi(item) ||
    pembatalanMenungguKeputusan(item)
  )
}

/** Label aksi ringkas pada baris pratinjau antrean. */
export function labelAksiPerluTindakan(item: {
  perluBayar: boolean
  perluJadwal: boolean
  perluPembatalan: boolean
}): string {
  if (item.perluPembatalan) return 'Keputusan Batal'
  if (item.perluBayar) return 'Verifikasi Bayar'
  if (item.perluJadwal) return 'Konfirmasi Jadwal'
  return 'Perlu Tindakan'
}

/**
 * Pratinjau antrean "Perlu Tindakan": hanya pesanan yang benar-benar
 * menunggu keputusan admin, diurutkan dari yang terbaru, dibatasi 5 baris.
 */
export function susunPratinjauPerluTindakan(
  daftar: RingkasanPesananDashboard[],
  batas: number = BATAS_PRATINJAU_DASHBOARD
): PesananPratinjauDashboard[] {
  const hasil: PesananPratinjauDashboard[] = []
  for (const item of daftar) {
    if (!perluTindakanPesanan(item)) continue
    hasil.push({
      id: item.id,
      orderNumber: item.orderNumber,
      orderStatus: item.orderStatus || '',
      pembeliNama: item.pembeliNama || null,
      totalAmount: Number(item.totalAmount) || 0,
      ringkasanBuku: item.ringkasanBuku || null,
      pickupSundayDate: item.pickupSundayDate || null,
      createdAt: item.createdAt || null,
      perluBayar: pembayaranMenungguVerifikasi(item),
      perluJadwal: jadwalMenungguKonfirmasi(item),
      perluPembatalan: pembatalanMenungguKeputusan(item),
    })
  }

  return hasil
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, Math.max(0, batas))
}

export function hitungJumlahPerluTindakan(daftar: RingkasanPesananDashboard[]): number {
  return daftar.reduce((jumlah, item) => jumlah + (perluTindakanPesanan(item) ? 1 : 0), 0)
}

export function hitungJumlahSiapDiambil(daftar: RingkasanPesananDashboard[]): number {
  return daftar.reduce((jumlah, item) => jumlah + (pesananSiapDiambil(item) ? 1 : 0), 0)
}

/**
 * Format tanggal pengambilan pada pratinjau antrean.
 *
 * API mengirim `pickupSundayDate` sebagai ISO lengkap (mis.
 * `2026-12-20T02:00:00.000Z`), sedangkan data uji/legacy bisa berupa tanggal
 * polos `YYYY-MM-DD`. Keduanya harus terbaca; nilai kosong/tidak valid
 * dikembalikan sebagai '-' agar UI tidak pernah menampilkan "Invalid Date".
 */
export function formatJadwalPengambilanWIB(nilai: string | null | undefined): string {
  const teks = String(nilai ?? '').trim()
  if (!teks) return '-'

  const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(teks)
    ? new Date(`${teks}T02:00:00.000Z`)
    : new Date(teks)
  if (Number.isNaN(tanggal.getTime())) return '-'

  return tanggal.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export type BukuStokMenipisRingkas = {
  id: string
  code: string
  title: string
  sisa: number
}

/** Buku dengan judul/kode untuk daftar stok menipis (tetap tanpa modal, GR-03). */
export type BukuDashboard = BukuRingkasDashboard & {
  id: string
  code?: string | null
  title?: string | null
}

/** Daftar judul berstok paling sedikit, urut dari yang paling menipis. */
export function susunDaftarStokMenipis(
  buku: BukuDashboard[],
  batas: number = BATAS_PRATINJAU_DASHBOARD
): BukuStokMenipisRingkas[] {
  const hasil: BukuStokMenipisRingkas[] = []
  for (const item of buku) {
    if (item.status !== 'TERSEDIA' || item.mergedIntoBookId) continue
    const sisa = Number(item.stockTotal) - Number(item.stockReserved)
    if (!Number.isFinite(sisa) || sisa <= 0 || sisa > AMBANG_STOK_MENIPIS) continue
    hasil.push({
      id: item.id,
      code: item.code || '',
      title: item.title || 'Judul tanpa nama',
      sisa,
    })
  }

  return hasil
    .sort((a, b) => a.sisa - b.sisa || a.title.localeCompare(b.title, 'id'))
    .slice(0, Math.max(0, batas))
}

// ==========================================
// Kartu KPI inti (tiga angka)
// ==========================================

export type KunciKpiDashboard = 'perlu-tindakan' | 'siap-diambil' | 'pemasukan-hari-ini'

export type VarianKpiDashboard = 'warning' | 'info' | 'success' | 'danger'

export type KartuKpiDashboard = {
  kunci: KunciKpiDashboard
  label: string
  keterangan: string
  nilai: number
  satuan: 'pesanan' | 'rupiah' | 'judul'
  href: string | null
  varian: VarianKpiDashboard
}

/**
 * Tiga KPI inti dashboard: antrean kerja, serah terima, dan uang masuk.
 * Rincian pemasukan hanya dibuka untuk Admin Utama (halaman Laporan dijaga
 * GR-02), sedangkan Admin Biasa tetap melihat angkanya tanpa tautan.
 * Kartu stok menipis sengaja tidak ditampilkan karena koleksi buku bekas
 * memang wajar memiliki 1–3 eksemplar per judul.
 */
export function susunKartuKpiDashboard(
  ringkasan: RingkasanDashboard,
  role: RoleDashboard
): KartuKpiDashboard[] {
  return [
    {
      kunci: 'perlu-tindakan',
      label: 'Perlu Tindakan',
      keterangan: 'Bayar, jadwal, atau pembatalan menunggu keputusan',
      nilai: ringkasan.perluTindakan,
      satuan: 'pesanan',
      href: '/admin/pesanan?tab=perlu-tindakan',
      varian: 'warning',
    },
    {
      kunci: 'siap-diambil',
      label: 'Siap Diambil',
      keterangan: 'Sudah dibayar dan siap diserahkan di booth CFD',
      nilai: ringkasan.siapDiambil,
      satuan: 'pesanan',
      href: '/admin/pesanan?tab=siap-diambil',
      varian: 'info',
    },
    {
      kunci: 'pemasukan-hari-ini',
      label: 'Pemasukan Hari Ini',
      keterangan:
        role === 'ADMIN_UTAMA'
          ? 'Pembayaran terverifikasi hari ini (WIB)'
          : 'Pembayaran terverifikasi hari ini · rincian hanya Admin Utama',
      nilai: ringkasan.pemasukanHariIni,
      satuan: 'rupiah',
      href: role === 'ADMIN_UTAMA' ? '/admin/laporan' : null,
      varian: 'success',
    },
  ]
}

/**
 * Rentang "hari ini" menurut WIB (UTC+7), dikembalikan sebagai instan UTC
 * agar bisa dipakai langsung pada filter tanggal database.
 */
export function rentangHariIniWIB(sekarang: Date = new Date()): { mulai: Date; sampai: Date } {
  const OFFSET_WIB_MS = 7 * 60 * 60 * 1000
  const geser = new Date(sekarang.getTime() + OFFSET_WIB_MS)
  const awalHariUtc = Date.UTC(
    geser.getUTCFullYear(),
    geser.getUTCMonth(),
    geser.getUTCDate()
  )
  return {
    mulai: new Date(awalHariUtc - OFFSET_WIB_MS),
    sampai: new Date(awalHariUtc - OFFSET_WIB_MS + 86400000),
  }
}

export type PintasanAdmin = {
  href: string
  label: string
  deskripsi: string
}

const PINTASAN_BERSAMA: PintasanAdmin[] = [
  { href: '/katalog', label: 'Kelola Buku', deskripsi: 'Judul, stok, dan katalog toko' },
  { href: '/admin/pesanan', label: 'Proses Pesanan', deskripsi: 'Bayar, jadwal, batal, dan refund' },
  { href: '/admin/penjualan-offline', label: 'Penjualan Offline', deskripsi: 'Penjualan langsung di booth CFD' },
  { href: '/admin/banner', label: 'Banner Promo', deskripsi: 'Pengajuan dan pengelolaan banner' },
  { href: '/admin/qris', label: 'QRIS Toko', deskripsi: 'Gambar QRIS aktif dan riwayatnya' },
]

const PINTASAN_ADMIN_UTAMA: PintasanAdmin[] = [
  { href: '/admin/laporan', label: 'Laporan Keuangan', deskripsi: 'Ringkasan penjualan dan transaksi (Admin Utama)' },
  { href: '/admin/backup', label: 'Backup & Pemulihan', deskripsi: 'Arsip terenkripsi dan uji pulihkan data' },
  { href: '/admin/pengguna', label: 'Kelola Pengguna', deskripsi: 'Akun, peran, dan status seluruh pengguna' },
]

/** Pintasan quick actions; laporan & backup hanya untuk Admin Utama. */
export function daftarPintasanAdmin(role: RoleDashboard): PintasanAdmin[] {
  if (role !== 'ADMIN_BIASA' && role !== 'ADMIN_UTAMA') return []
  return [
    { href: '/admin', label: 'Dashboard Admin', deskripsi: 'Ringkasan operasional toko' },
    ...PINTASAN_BERSAMA,
    ...(role === 'ADMIN_UTAMA' ? PINTASAN_ADMIN_UTAMA : []),
  ]
}
