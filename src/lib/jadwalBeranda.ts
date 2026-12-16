// src/lib/jadwalBeranda.ts
// Helper murni untuk kartu "Jadwal Pengambilan" di beranda.
//
// Aturan:
// - Kartu beranda hanya menampilkan satu jadwal aktif milik Customer yang
//   sedang login, yaitu pesanan dengan status jadwal DISETUJUI.
// - Bila ada beberapa pesanan, pilih tanggal Minggu terdekat yang belum lewat.
// - Tanpa data modal/laba (GR-03); hanya id pesanan + tanggal pengambilan.

/** Status jadwal yang dianggap "sudah disetujui" untuk tampilan beranda. */
export const STATUS_JADWAL_DISETUJUI = 'DISETUJUI'

/** Lokasi dan jam pengambilan yang ditampilkan di beranda. */
export const TEKS_BOOTH_CFD = 'Booth CFD Klaten · tutup 09.00 WIB'

export type PesananBerjadwal = {
  id: string
  orderStatus?: string | null
  pickupStatus?: string | null
  pickupSundayDate?: string | Date | null
}

export type JadwalPengambilanAktif = {
  orderId: string
  /** Tanggal pengambilan dalam format ISO agar aman dikirim ke komponen klien. */
  tanggal: string
}

function keTanggal(nilai: string | Date | null | undefined): Date | null {
  if (!nilai) return null
  const tanggal = nilai instanceof Date ? nilai : new Date(nilai)
  return Number.isNaN(tanggal.getTime()) ? null : tanggal
}

/**
 * Pilih satu jadwal pengambilan aktif dari daftar pesanan Customer.
 * Mengembalikan null bila tidak ada jadwal yang disetujui.
 */
export function pilihJadwalPengambilanAktif(
  pesanan: unknown,
  sekarang: Date = new Date()
): JadwalPengambilanAktif | null {
  if (!Array.isArray(pesanan)) return null

  const kandidat = pesanan
    .filter((item): item is PesananBerjadwal => Boolean(item) && typeof item === 'object')
    .filter((item) => item.pickupStatus === STATUS_JADWAL_DISETUJUI)
    .filter((item) => item.orderStatus !== 'SELESAI' && item.orderStatus !== 'DIBATALKAN')
    .map((item) => ({ item, tanggal: keTanggal(item.pickupSundayDate) }))
    .filter(
      (baris): baris is { item: PesananBerjadwal; tanggal: Date } => baris.tanggal !== null
    )
    // Jadwal yang sudah lewat tidak lagi ditampilkan sebagai jadwal aktif.
    .filter((baris) => baris.tanggal.getTime() >= sekarang.getTime() - 24 * 60 * 60 * 1000)
    .sort((a, b) => a.tanggal.getTime() - b.tanggal.getTime())

  const terpilih = kandidat[0]
  if (!terpilih) return null

  return { orderId: terpilih.item.id, tanggal: terpilih.tanggal.toISOString() }
}

/** Label tanggal pengambilan berbahasa Indonesia dalam zona WIB. */
export function labelTanggalMinggu(nilai: string | Date | null | undefined): string {
  const tanggal = keTanggal(nilai)
  if (!tanggal) return ''
  return tanggal.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}
