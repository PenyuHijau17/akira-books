// src/lib/penggabunganPesanan.ts
// Logika murni penggabungan pesanan ketika satu bukti pembayaran QRIS gabungan
// disetujui Admin Utama. Tanpa akses database dan tanpa field modal/laba (GR-03).
// Dipakai UI Customer (batas checklist 3 pesanan) dan server transaksi peleburan.

/** Maksimal pesanan yang boleh dibayar dengan satu bukti transfer. */
export const BATAS_PESANAN_PER_BUKTI = 3
/** Maksimal pesanan lain yang boleh dicentang dari halaman detail (selain pesanan ini). */
export const BATAS_PESANAN_LAIN = BATAS_PESANAN_PER_BUKTI - 1

export type PesananRingkasGabungan = {
  id: string
  orderNumber: string
  customerId?: string | null
  orderStatus?: string | null
  totalAmount?: number | null
  mergedIntoOrderId?: string | null
  createdAt?: string | Date | null
}

/** Waktu pembuatan dalam milidetik; data tanpa tanggal dianggap paling lama. */
function waktuDibuat(pesanan: PesananRingkasGabungan): number {
  if (!pesanan.createdAt) return 0
  const nilai =
    pesanan.createdAt instanceof Date
      ? pesanan.createdAt.getTime()
      : new Date(pesanan.createdAt).getTime()
  return Number.isFinite(nilai) ? nilai : 0
}

/** Urutkan pesanan dari yang paling baru dibuat. */
export function urutkanPesananTerbaru<T extends PesananRingkasGabungan>(daftar: T[]): T[] {
  return [...daftar].sort((a, b) => {
    const selisih = waktuDibuat(b) - waktuDibuat(a)
    if (selisih !== 0) return selisih
    return String(a.orderNumber || a.id).localeCompare(String(b.orderNumber || b.id))
  })
}

/**
 * Pilih maksimal 2 pesanan lain yang paling baru untuk dicentang pada satu bukti.
 * Pesanan utama selalu dihitung sebagai salah satu dari 3 pesanan.
 */
export function batasiPesananLainGabungan<T extends PesananRingkasGabungan>(args: {
  utamaId: string
  daftar: T[]
  maksimal?: number
}): T[] {
  const maksimal = args.maksimal ?? BATAS_PESANAN_LAIN
  return urutkanPesananTerbaru(
    args.daftar.filter((pesanan) => pesanan.id !== args.utamaId)
  ).slice(0, Math.max(0, maksimal))
}

export type RencanaPenggabungan = {
  boleh: boolean
  alasan: string | null
  utamaId: string
  dilebur: PesananRingkasGabungan[]
}

/**
 * Susun rencana peleburan pesanan pendukung ke pesanan utama yang sedang diputuskan.
 * Hanya pesanan milik customer yang sama, masih menunggu pembayaran, belum pernah
 * dilebur, dan bernominal positif yang boleh dilebur.
 */
export function rencanaPenggabungan(args: {
  utama: PesananRingkasGabungan
  lain: PesananRingkasGabungan[]
  maksimal?: number
}): RencanaPenggabungan {
  const maksimal = Math.max(1, args.maksimal ?? BATAS_PESANAN_PER_BUKTI)
  const utama = args.utama
  const dilebur: PesananRingkasGabungan[] = []
  const dilihat = new Set<string>([utama.id])

  for (const kandidat of urutkanPesananTerbaru(args.lain)) {
    if (dilebur.length >= maksimal - 1) break
    if (dilihat.has(kandidat.id)) continue
    dilihat.add(kandidat.id)
    if (kandidat.mergedIntoOrderId) continue
    if (kandidat.orderStatus !== 'MENUNGGU_PEMBAYARAN') continue
    if (utama.customerId && kandidat.customerId && utama.customerId !== kandidat.customerId) {
      continue
    }
    if (!Number.isFinite(Number(kandidat.totalAmount)) || Number(kandidat.totalAmount) <= 0) {
      continue
    }
    dilebur.push(kandidat)
  }

  return {
    boleh: dilebur.length > 0,
    alasan: dilebur.length > 0 ? null : 'Tidak ada pesanan pendukung yang dapat dilebur',
    utamaId: utama.id,
    dilebur,
  }
}

/** Teks ringkas untuk notifikasi/riwayat peleburan. */
export function labelPesananDilebur(
  utama: Pick<PesananRingkasGabungan, 'orderNumber'>,
  dilebur: Array<Pick<PesananRingkasGabungan, 'orderNumber'>>
): string {
  const daftar = dilebur
    .map((pesanan) => pesanan.orderNumber)
    .filter((kode) => kode && kode !== utama.orderNumber)
  if (daftar.length === 0) {
    return `Pesanan ${utama.orderNumber} menjadi pesanan utama pembayaran gabungan.`
  }
  return `Pesanan ${daftar.join(', ')} dilebur ke pesanan utama ${utama.orderNumber} karena satu bukti pembayaran.`
}
