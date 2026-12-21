// src/lib/diskon.ts
// Logika murni diskon produk (per judul buku) dan diskon transaksi (kasir offline).
// Dipakai oleh UI, API checkout/penjualan offline, dan unit test (GR-10).
//
// Aturan uang:
// - Semua nilai dalam Rupiah bulat (integer >= 0).
// - Diskon produk dihitung per unit: hargaFinal = hargaNormal - nominalDiskon.
// - Diskon transaksi dihitung dari total setelah diskon produk.
// - Tidak ada nilai negatif; potongan tidak boleh melebihi harga/total.

export type TipeDiskon = 'NOMINAL' | 'PERSEN'

export type AturanDiskonProduk = {
  discountType?: string | null
  discountValue?: number | null
  discountStartAt?: string | Date | null
  discountEndAt?: string | Date | null
}

export type HasilDiskonSatuan = {
  hargaNormal: number
  nominalDiskon: number
  hargaFinal: number
  /** True bila aturan diskon valid dan sedang dalam masa berlaku. */
  aktif: boolean
}

export type HasilDiskonTransaksi = {
  tipe: TipeDiskon | null
  nilai: number
  nominalDiskon: number
  totalAkhir: number
}

function keAngka(nilai: unknown): number {
  const angka = Number(nilai)
  return Number.isFinite(angka) ? angka : 0
}

function keBilanganBulatPositif(nilai: unknown): number {
  return Math.max(0, Math.trunc(keAngka(nilai)))
}

function keTanggal(nilai: string | Date | null | undefined): Date | null {
  if (!nilai) return null
  const tanggal = nilai instanceof Date ? nilai : new Date(nilai)
  return Number.isNaN(tanggal.getTime()) ? null : tanggal
}

/** Normalisasi tipe diskon; nilai tak dikenal dianggap tidak ada diskon. */
export function normalisasiTipeDiskon(tipe: unknown): TipeDiskon | null {
  const teks = String(tipe || '').toUpperCase()
  return teks === 'NOMINAL' || teks === 'PERSEN' ? (teks as TipeDiskon) : null
}

/** Hitung nominal potongan per unit untuk harga normal tertentu. */
export function hitungNominalDiskon(
  hargaNormal: number,
  tipe: string | null | undefined,
  nilai: number | null | undefined
): number {
  const harga = keBilanganBulatPositif(hargaNormal)
  if (harga <= 0) return 0
  const jenis = normalisasiTipeDiskon(tipe)
  if (!jenis) return 0
  const angka = keAngka(nilai)
  if (angka <= 0) return 0
  if (jenis === 'PERSEN') {
    const persen = Math.min(100, angka)
    return Math.min(harga, Math.round((harga * persen) / 100))
  }
  return Math.min(harga, Math.trunc(angka))
}

/** Apakah aturan diskon produk sedang berlaku pada waktu tertentu. */
export function diskonSedangBerlaku(
  aturan: AturanDiskonProduk | null | undefined,
  sekarang: Date = new Date()
): boolean {
  if (!aturan) return false
  const jenis = normalisasiTipeDiskon(aturan.discountType)
  const nilai = keAngka(aturan.discountValue)
  if (!jenis || nilai <= 0) return false
  const mulai = keTanggal(aturan.discountStartAt ?? null)
  const akhir = keTanggal(aturan.discountEndAt ?? null)
  const waktu = sekarang.getTime()
  if (mulai && waktu < mulai.getTime()) return false
  if (akhir && waktu > akhir.getTime()) return false
  return true
}

/**
 * Snapshot harga satuan setelah diskon produk.
 * Saat diskon tidak aktif, hargaFinal = hargaNormal dan nominalDiskon = 0.
 */
export function hitungDiskonSatuan(
  hargaNormal: number,
  aturan: AturanDiskonProduk | null | undefined,
  sekarang: Date = new Date()
): HasilDiskonSatuan {
  const harga = keBilanganBulatPositif(hargaNormal)
  if (!diskonSedangBerlaku(aturan, sekarang)) {
    return { hargaNormal: harga, nominalDiskon: 0, hargaFinal: harga, aktif: false }
  }
  const nominal = hitungNominalDiskon(harga, aturan?.discountType, aturan?.discountValue)
  return {
    hargaNormal: harga,
    nominalDiskon: nominal,
    hargaFinal: Math.max(0, harga - nominal),
    aktif: nominal > 0,
  }
}

/** Hitung diskon transaksi dari total setelah diskon produk. */
export function hitungDiskonTransaksi(
  totalSebelumDiskon: number,
  tipe: string | null | undefined,
  nilai: number | null | undefined
): HasilDiskonTransaksi {
  const total = keBilanganBulatPositif(totalSebelumDiskon)
  const jenis = normalisasiTipeDiskon(tipe)
  const angka = keAngka(nilai)
  if (!jenis || angka <= 0 || total <= 0) {
    return { tipe: null, nilai: 0, nominalDiskon: 0, totalAkhir: total }
  }
  const nominal =
    jenis === 'PERSEN'
      ? Math.min(total, Math.round((total * Math.min(100, angka)) / 100))
      : Math.min(total, Math.trunc(angka))
  return {
    tipe: jenis,
    nilai: jenis === 'PERSEN' ? Math.min(100, angka) : Math.trunc(angka),
    nominalDiskon: nominal,
    totalAkhir: Math.max(0, total - nominal),
  }
}

/** Validasi input formulir diskon produk (dipakai server & UI). */
export function validasiDiskonProduk(args: {
  hargaNormal: number
  tipe: string | null | undefined
  nilai: number | null | undefined
  mulai?: string | Date | null
  akhir?: string | Date | null
}): { valid: boolean; alasan?: string } {
  const jenis = normalisasiTipeDiskon(args.tipe)
  if (!jenis) {
    // Tanpa diskon: semua nilai lain diabaikan.
    return { valid: true }
  }
  if (jenis === 'PERSEN') {
    // Keputusan pemilik: input baru hanya mendukung diskon nominal (Rp).
    // Data PERSEN historis tetap dibaca untuk tampilan & perhitungan lama.
    return {
      valid: false,
      alasan: 'Diskon persen sudah tidak didukung. Gunakan diskon nominal (Rp).',
    }
  }
  const nilai = keAngka(args.nilai)
  const harga = keBilanganBulatPositif(args.hargaNormal)
  if (!Number.isInteger(nilai) || nilai <= 0) {
    return { valid: false, alasan: 'Nominal diskon harus bilangan bulat lebih dari 0' }
  }
  if (harga > 0 && nilai > harga) {
    return { valid: false, alasan: 'Nominal diskon tidak boleh melebihi harga jual' }
  }
  const mulai = keTanggal(args.mulai ?? null)
  const akhir = keTanggal(args.akhir ?? null)
  if (mulai && akhir && akhir.getTime() < mulai.getTime()) {
    return { valid: false, alasan: 'Tanggal akhir diskon tidak boleh sebelum tanggal mulai' }
  }
  return { valid: true }
}

/**
 * Susun data kolom diskon yang aman disimpan ke tabel Book.
 * Mengembalikan `valid: false` bila input tidak lolos validasi.
 */
export function susunDataDiskon(args: {
  hargaNormal: number
  tipe?: string | null
  nilai?: number | null
  mulai?: string | Date | null
  akhir?: string | Date | null
}): {
  valid: boolean
  alasan?: string
  data: {
    discountType: string | null
    discountValue: number | null
    discountStartAt: Date | null
    discountEndAt: Date | null
  }
} {
  const jenis = normalisasiTipeDiskon(args.tipe)
  if (!jenis) {
    return {
      valid: true,
      data: { discountType: null, discountValue: null, discountStartAt: null, discountEndAt: null },
    }
  }
  const cek = validasiDiskonProduk({
    hargaNormal: args.hargaNormal,
    tipe: jenis,
    nilai: args.nilai,
    mulai: args.mulai,
    akhir: args.akhir,
  })
  if (!cek.valid) {
    return {
      valid: false,
      alasan: cek.alasan,
      data: { discountType: null, discountValue: null, discountStartAt: null, discountEndAt: null },
    }
  }
  return {
    valid: true,
    data: {
      discountType: jenis,
      discountValue: jenis === 'PERSEN' ? Math.trunc(keAngka(args.nilai)) : Math.trunc(keAngka(args.nilai)),
      discountStartAt: keTanggal(args.mulai ?? null),
      discountEndAt: keTanggal(args.akhir ?? null),
    },
  }
}

/**
 * Persentase diskon untuk badge "Diskon X%" (Tahap 14 lanjutan).
 * - Diskon persen: memakai nilai persen asli.
 * - Diskon nominal: dihitung Math.round(nominal / hargaNormal * 100).
 * Selalu dibatasi 1%–99% agar badge tetap masuk akal di UI.
 * Mengembalikan null bila tidak ada diskon yang bisa ditampilkan.
 */
export function persenDiskonTampilan(args: {
  tipe?: string | null
  nilai?: number | null
  hargaNormal?: number | null
  nominalDiskon?: number | null
}): number | null {
  const batas = (angka: number) => Math.min(99, Math.max(1, Math.round(angka)))
  const jenis = normalisasiTipeDiskon(args.tipe)
  if (jenis === 'PERSEN') {
    const persen = keAngka(args.nilai)
    if (persen <= 0) return null
    return batas(persen)
  }
  const harga = keBilanganBulatPositif(args.hargaNormal ?? 0)
  const nominal = keBilanganBulatPositif(args.nominalDiskon ?? 0)
  if (harga <= 0 || nominal <= 0) return null
  return batas((nominal / harga) * 100)
}

/** Label badge diskon yang selalu berbentuk persen, mis. "Diskon 20%". */
export function labelPersenDiskon(args: {
  tipe?: string | null
  nilai?: number | null
  hargaNormal?: number | null
  nominalDiskon?: number | null
}): string | null {
  const persen = persenDiskonTampilan(args)
  return persen === null ? null : `Diskon ${persen}%`
}

/** Ringkasan singkat untuk label UI (mis. "Diskon 10%" atau "Diskon Rp 5.000"). */
export function labelDiskon(
  tipe: string | null | undefined,
  nilai: number | null | undefined
): string | null {
  const jenis = normalisasiTipeDiskon(tipe)
  const angka = keAngka(nilai)
  if (!jenis || angka <= 0) return null
  if (jenis === 'PERSEN') return `Diskon ${angka}%`
  return `Diskon ${new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(angka)}`
}
