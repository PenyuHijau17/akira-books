// src/lib/penjualanOffline.ts
// Logika murni Tahap 11: penjualan offline, koreksi harga, laba kotor, dan periode laporan.
// Tidak mengakses database agar dapat diuji secara unit (GR-10).
// Referensi: FR-OFF-001, FR-REP-001, BR-012, BR-021, BR-022, BR-024, BR-009/NFR-06.

import { labelPersenDiskon } from '@/lib/diskon'

export type BukuPenjualan = {
  id: string
  code?: string | null
  title?: string | null
  sellingPrice?: number | null
  costPrice: number
  stockTotal: number
  stockReserved: number
  status?: string | null
  mergedIntoBookId?: string | null
  discountType?: string | null
  discountValue?: number | null
  discountStartAt?: string | Date | null
  discountEndAt?: string | Date | null
}

export type ItemPenjualanMasuk = {
  bookId: string
  /**
   * Judul manual untuk buku di luar katalog. Wajib bila `bookId` kosong.
   * Item manual tidak mengurangi stok katalog dan tidak menyimpan modal.
   */
  manualTitle?: string | null
  quantity: number
  actualSellingPrice: number
}

export type RencanaItemPenjualan = {
  bookId: string
  /** True bila item berasal dari input manual di luar katalog. */
  manual: boolean
  code: string
  title: string
  quantity: number
  actualSellingPrice: number
  hargaNormal: number
  nominalDiskon: number
  hargaFinal: number
  costPrice: number
  stokSebelum: number
  stokSesudah: number
}

export type ItemLaba = {
  bookId?: string
  quantity: number
  actualSellingPrice: number
  costPrice: number
}

/** Saluran pencatatan penjualan pada halaman Catat Penjualan. */
export type SaluranPenjualan = 'OFFLINE' | 'ONLINE'

export type FilterSaluranRiwayat = 'SEMUA' | SaluranPenjualan

/**
 * Normalisasi saluran penjualan dari input bebas. Nilai tidak dikenal → null
 * agar pemanggil dapat membedakan input kosong dari input salah.
 */
export function normalisasiSaluranPenjualan(nilai: unknown): SaluranPenjualan | null {
  const teks = typeof nilai === 'string' ? nilai.trim().toUpperCase() : ''
  if (teks === 'OFFLINE' || teks === 'ONLINE') return teks
  return null
}

/**
 * Validasi saluran transaksi baru. Nilai kosong dianggap OFFLINE (kompatibel
 * dengan pemanggil lama dan data historis booth CFD).
 */
export function validasiSaluranPenjualan(nilai: unknown): {
  valid: boolean
  saluran: SaluranPenjualan
  pesan?: string
} {
  const teks = typeof nilai === 'string' ? nilai.trim() : ''
  if (nilai === undefined || nilai === null || teks === '') {
    return { valid: true, saluran: 'OFFLINE' }
  }
  const saluran = normalisasiSaluranPenjualan(nilai)
  if (!saluran) {
    return {
      valid: false,
      saluran: 'OFFLINE',
      pesan: 'Saluran penjualan harus Offline atau Online',
    }
  }
  return { valid: true, saluran }
}

/** Label saluran untuk tampilan (badge, detail, pesan). */
export function labelSaluranPenjualan(saluran: string | null | undefined): string {
  return normalisasiSaluranPenjualan(saluran) === 'ONLINE'
    ? 'Online'
    : 'Offline (Booth CFD Klaten)'
}

/** Label pendek saluran untuk badge dan filter. */
export function labelPendekSaluranPenjualan(saluran: string | null | undefined): 'Offline' | 'Online' {
  return normalisasiSaluranPenjualan(saluran) === 'ONLINE' ? 'Online' : 'Offline'
}

/** Filter riwayat: nilai kosong/tidak dikenal berarti SEMUA. */
export function normalisasiFilterSaluran(nilai: unknown): FilterSaluranRiwayat {
  return normalisasiSaluranPenjualan(nilai) ?? 'SEMUA'
}

export type PembeliRingkas = {
  id: string
  name: string
  email: string
}

/** Normalisasi ID pembeli opsional; kosong/tidak valid menjadi null (pembeli umum). */
export function normalisasiIdPembeli(nilai: unknown): string | null {
  if (typeof nilai !== 'string') return null
  const teks = nilai.trim()
  return teks ? teks : null
}

/** DTO pembeli daftar putih: hanya id, nama, email (tanpa data sensitif, GR-03). */
export function normalisasiPembeliRingkas(baris: unknown): PembeliRingkas | null {
  if (!baris || typeof baris !== 'object') return null
  const data = baris as Record<string, unknown>
  const id = String(data.id ?? '').trim()
  if (!id) return null
  return {
    id,
    name: String(data.name ?? data.nama ?? '').trim() || 'Tanpa nama',
    email: String(data.email ?? '').trim(),
  }
}

/** Saring pilihan pembeli berdasarkan nama atau email (maks. sejumlah batas). */
export function saringPembeliPilihan(
  daftar: PembeliRingkas[],
  cari: string | null | undefined,
  batas = 20
): PembeliRingkas[] {
  const batasAman = Math.max(0, Math.trunc(Number(batas) || 0))
  const kata = String(cari ?? '').trim().toLocaleLowerCase('id-ID')
  const tersaring = !kata
    ? daftar
    : daftar.filter(
        (p) =>
          p.name.toLocaleLowerCase('id-ID').includes(kata) ||
          p.email.toLocaleLowerCase('id-ID').includes(kata)
      )
  return tersaring.slice(0, batasAman)
}

/** Daftar pembeli unik dari riwayat penjualan, urut nama untuk dropdown filter. */
export function daftarPembeliUnik(
  daftar: Array<{ buyerUserId?: string | null; pembeli?: PembeliRingkas | null }>
): PembeliRingkas[] {
  const peta = new Map<string, PembeliRingkas>()
  for (const sale of daftar) {
    const pembeli = sale?.pembeli
    if (pembeli?.id) peta.set(pembeli.id, pembeli)
  }
  return Array.from(peta.values()).sort((a, b) =>
    a.name.localeCompare(b.name, 'id-ID')
  )
}

export type OpsiFilterPembeliRiwayat = {
  /** ID pembeli yang dipilih; null/'' berarti semua pembeli. */
  pembeliId?: string | null
  /** Pencarian bebas nama atau email pembeli. */
  cariPembeli?: string | null
}

/** Saring riwayat penjualan gabungan sesuai filter saluran & pembeli aktif. */
export function saringRiwayatPenjualan<
  T extends {
    saluran?: string | null
    buyerUserId?: string | null
    pembeli?: PembeliRingkas | null
  },
>(daftar: T[], filter: FilterSaluranRiwayat, opsi: OpsiFilterPembeliRiwayat = {}): T[] {
  const berdasarkanSaluran =
    filter === 'SEMUA'
      ? daftar
      : daftar.filter(
          (sale) => (normalisasiSaluranPenjualan(sale?.saluran) ?? 'OFFLINE') === filter
        )
  const idPembeli = normalisasiIdPembeli(opsi.pembeliId)
  const kata = String(opsi.cariPembeli ?? '').trim().toLocaleLowerCase('id-ID')
  if (!idPembeli && !kata) return berdasarkanSaluran
  return berdasarkanSaluran.filter((sale) => {
    const idSale = sale.pembeli?.id || normalisasiIdPembeli(sale.buyerUserId)
    if (idPembeli && idSale !== idPembeli) return false
    if (kata) {
      const teks = `${sale.pembeli?.name ?? ''} ${sale.pembeli?.email ?? ''}`.toLocaleLowerCase(
        'id-ID'
      )
      if (!teks.includes(kata)) return false
    }
    return true
  })
}

/** Jumlahkan pendapatan riil dari daftar penjualan yang sudah difilter. */
export function totalPemasukanPenjualan<
  T extends { pendapatan?: number | string | null },
>(daftar: T[]): number {
  return daftar.reduce((jumlah, sale) => {
    const nilai = Number(sale?.pendapatan ?? 0)
    return jumlah + (Number.isFinite(nilai) ? nilai : 0)
  }, 0)
}

/**
 * DTO buku yang boleh masuk ke form penjualan offline.
 * Sengaja hanya memuat data publik: tidak ada modal/laba (GR-03).
 */
export type BukuFormPenjualan = {
  id: string
  code: string
  title: string
  sellingPrice: number
  hargaNormal: number
  nominalDiskon: number
  hargaFinal: number
  stokTersedia: number
}

export type PeriodeLaporan = {
  jenis: 'harian' | 'mingguan' | 'bulanan' | 'tahunan'
  mulai: Date
  sampai: Date
  label: string
}

/** Periode bawaan Laporan Keuangan (Mingguan). */
export const PERIODE_DEFAULT_LAPORAN = 'mingguan' as const

/** Opsi dropdown Periode: Mingguan (default), Bulanan, Tahunan. */
export const OPSI_PERIODE_LAPORAN = [
  { value: 'mingguan', label: 'Mingguan' },
  { value: 'bulanan', label: 'Bulanan' },
  { value: 'tahunan', label: 'Tahunan' },
] as const

const ROLE_ADMIN = new Set(['ADMIN_BIASA', 'ADMIN_UTAMA'])

/** GR-03/BR-004: hanya Admin Utama yang boleh melihat modal & laba. */
export function bolehLihatModalLaba(peran: string | null | undefined): boolean {
  return peran === 'ADMIN_UTAMA'
}

/** FR-REP-001: laporan keuangan khusus Admin Utama (403 di server untuk peran lain). */
export function bolehAksesLaporanKeuangan(peran: string | null | undefined): boolean {
  return peran === 'ADMIN_UTAMA'
}

/** Harga satuan harus bilangan bulat positif. */
export function validasiHargaSatuan(harga: number): { valid: boolean; alasan?: string } {
  if (!Number.isInteger(harga) || harga <= 0) {
    return { valid: false, alasan: 'Harga jual per unit harus bilangan bulat lebih dari 0' }
  }
  return { valid: true }
}

export type ItemEditPenjualan = {
  itemId: string | null
  /** Kosong untuk item manual non-katalog. */
  bookId: string
  manualTitle: string
  quantity: number
  actualSellingPrice: number
}

export type HasilValidasiEditPenjualan = {
  valid: boolean
  alasan?: string
  saluran: SaluranPenjualan
  quantity: number
  actualSellingPrice: number
  diskonTipe: 'NOMINAL' | null
  diskonNilai: number
  catatan: string | null
  /** Timestamp pembelian pada tanggal WIB yang dipilih; null = pertahankan tanggal lama. */
  soldAt: Date | null
  buyerUserId: string | null
  /** Terisi hanya bila input memakai bentuk multi-item (`items[]`). */
  items?: ItemEditPenjualan[]
}

/**
 * Validasi input Edit Transaksi penjualan (khusus Admin Utama).
 * Aturan sama dengan pencatatan baru: kuantitas bulat >= 1, harga bulat > 0,
 * diskon transaksi hanya nominal (Rp), catatan maksimal 500 karakter,
 * pembeli opsional (boleh kosong untuk pembeli umum).
 *
 * Mendukung dua bentuk:
 * - multi-item: `items: [{ itemId?, bookId, manualTitle?, quantity, actualSellingPrice }]`
 * - tunggal (kompatibilitas): `quantity`, `actualSellingPrice` (+ `itemId` di route).
 */
export function validasiEditPenjualan(input: {
  saluran?: unknown
  quantity?: unknown
  actualSellingPrice?: unknown
  diskonTipe?: unknown
  diskonNilai?: unknown
  catatan?: unknown
  soldAt?: unknown
  buyerUserId?: unknown
  items?: unknown
}): HasilValidasiEditPenjualan {
  const cekSaluran = validasiSaluranPenjualan(input?.saluran)
  const gagal = (alasan: string): HasilValidasiEditPenjualan => ({
    valid: false,
    alasan,
    saluran: cekSaluran.saluran,
    quantity: 0,
    actualSellingPrice: 0,
    diskonTipe: null,
    diskonNilai: 0,
    catatan: null,
    soldAt: null,
    buyerUserId: null,
  })

  if (!cekSaluran.valid) {
    return gagal(cekSaluran.pesan || 'Saluran penjualan tidak valid')
  }

  const pakaiMultiItem = Array.isArray(input?.items)
  let items: ItemEditPenjualan[] | undefined
  let quantity = 0
  let actualSellingPrice = 0

  if (pakaiMultiItem) {
    const mentah = input?.items as unknown[]
    if (mentah.length === 0) return gagal('Minimal satu item penjualan wajib diisi')
    if (mentah.length > 20) return gagal('Maksimal 20 item dalam satu transaksi')

    const hasilItems: ItemEditPenjualan[] = []
    const idItemTerlihat = new Set<string>()
    const bukuTerlihat = new Set<string>()

    for (let i = 0; i < mentah.length; i++) {
      const baris = (mentah[i] ?? {}) as Record<string, unknown>
      const nomor = i + 1
      const itemIdMentah = String(baris.itemId ?? '').trim()
      if (itemIdMentah) {
        if (idItemTerlihat.has(itemIdMentah)) {
          return gagal(`Item #${nomor}: item penjualan duplikat`)
        }
        idItemTerlihat.add(itemIdMentah)
      }

      const bookId = String(baris.bookId ?? '').trim()
      const manualTitle = String(baris.manualTitle ?? '').trim().slice(0, 200)
      if (!bookId && manualTitle.length < 2) {
        return gagal(`Item #${nomor}: judul buku manual wajib diisi minimal 2 karakter`)
      }
      if (bookId) {
        if (bukuTerlihat.has(bookId)) {
          return gagal('Judul buku yang sama tidak boleh dimasukkan dua kali; gabungkan kuantitasnya')
        }
        bukuTerlihat.add(bookId)
      }

      const qty = Number(baris.quantity)
      if (!Number.isInteger(qty) || qty < 1) {
        return gagal(`Item #${nomor}: kuantitas harus bilangan bulat minimal 1`)
      }
      const harga = Number(baris.actualSellingPrice)
      const cekHarga = validasiHargaSatuan(harga)
      if (!cekHarga.valid) {
        return gagal(
          `Item #${nomor}: ${cekHarga.alasan || 'harga jual per unit tidak valid'}`
        )
      }

      hasilItems.push({
        itemId: itemIdMentah || null,
        bookId,
        manualTitle: bookId ? '' : manualTitle,
        quantity: qty,
        actualSellingPrice: harga,
      })
    }

    items = hasilItems
    quantity = hasilItems[0]?.quantity ?? 0
    actualSellingPrice = hasilItems[0]?.actualSellingPrice ?? 0
  } else {
    quantity = Number(input?.quantity)
    if (!Number.isInteger(quantity) || quantity < 1) {
      return gagal('Kuantitas harus bilangan bulat minimal 1')
    }

    actualSellingPrice = Number(input?.actualSellingPrice)
    const cekHarga = validasiHargaSatuan(actualSellingPrice)
    if (!cekHarga.valid) {
      return gagal(cekHarga.alasan || 'Harga jual per unit tidak valid')
    }
  }

  const tipeMentah = String(input?.diskonTipe ?? '').trim().toUpperCase()
  if (tipeMentah === 'PERSEN') {
    return gagal('Diskon persen sudah tidak didukung. Gunakan diskon nominal (Rp).')
  }
  if (tipeMentah && tipeMentah !== 'NOMINAL') {
    return gagal('Jenis diskon transaksi tidak valid')
  }
  const diskonTipe = tipeMentah === 'NOMINAL' ? 'NOMINAL' : null

  const diskonNilai = diskonTipe ? Number(input?.diskonNilai ?? 0) : 0
  if (diskonTipe && (!Number.isFinite(diskonNilai) || diskonNilai <= 0)) {
    return gagal('Nilai diskon transaksi harus lebih dari 0')
  }
  if (diskonTipe && !Number.isInteger(diskonNilai)) {
    return gagal('Nilai diskon transaksi harus bilangan bulat')
  }

  const buyerMentah =
    typeof input?.buyerUserId === 'string' ? input.buyerUserId.trim() : ''
  if (buyerMentah.length > 100) {
    return gagal('Data pembeli tidak valid')
  }
  const buyerUserId = buyerMentah || null

  const catatan = String(input?.catatan ?? '').trim().slice(0, 500) || null

  const cekTanggal = validasiTanggalPembelian(input?.soldAt)
  if (!cekTanggal.valid) {
    return gagal(cekTanggal.alasan || 'Tanggal pembelian tidak valid')
  }

  const hasil: HasilValidasiEditPenjualan = {
    valid: true,
    saluran: cekSaluran.saluran,
    quantity,
    actualSellingPrice,
    diskonTipe,
    diskonNilai: diskonTipe ? Math.trunc(diskonNilai) : 0,
    catatan,
    soldAt: cekTanggal.tanggal,
    buyerUserId,
  }
  if (items) hasil.items = items
  return hasil
}

/**
 * Hitung penyesuaian stok katalog saat kuantitas transaksi diedit.
 * Kuantitas naik membutuhkan stok tersedia (stockTotal - stockReserved) cukup;
 * kuantitas turun mengembalikan selisih ke stockTotal. `selisih` negatif berarti
 * stok bertambah.
 */
export function hitungPenyesuaianStokEdit(args: {
  stokTotal: number
  stokReserved: number
  kuantitasLama: number
  kuantitasBaru: number
  judul?: string | null
}): { valid: boolean; alasan?: string; selisih: number; stokTotalBaru: number } {
  const stokTotal = Math.max(0, Math.trunc(Number(args.stokTotal) || 0))
  const stokReserved = Math.max(0, Math.trunc(Number(args.stokReserved) || 0))
  const lama = Math.max(0, Math.trunc(Number(args.kuantitasLama) || 0))
  const baru = Math.max(0, Math.trunc(Number(args.kuantitasBaru) || 0))
  const selisih = baru - lama

  if (selisih > 0) {
    const tersedia = Math.max(0, stokTotal - stokReserved)
    if (tersedia < selisih) {
      const nama = String(args.judul ?? '').trim()
      const label = nama ? `Stok buku "${nama}"` : 'Stok buku'
      return {
        valid: false,
        alasan: `${label} tidak mencukupi (tersedia ${tersedia}, tambahan diminta ${selisih})`,
        selisih,
        stokTotalBaru: stokTotal,
      }
    }
  }

  return { valid: true, selisih, stokTotalBaru: Math.max(0, stokTotal - selisih) }
}

/** Format rupiah untuk tampilan penjualan offline (tanpa desimal). */
export function formatRupiahPenjualan(nilai: number | string | null | undefined): string {
  const angka = Number(nilai ?? 0)
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(angka) ? angka : 0)
}

/**
 * Saring daftar buku untuk dropdown penjualan: hanya judul aktif, belum digabung,
 * dengan sisa stok dan harga katalog valid. Field modal/laba sengaja dibuang.
 */
export function saringBukuFormPenjualan(daftar: unknown): BukuFormPenjualan[] {
  if (!Array.isArray(daftar)) return []

  return daftar.flatMap((asli: any) => {
    const status = String(asli?.status ?? '')
    const boleh =
      !asli?.mergedIntoBookId &&
      (status === '' || ['TERSEDIA', 'SEDANG_DIPESAN'].includes(status)) &&
      Number(asli?.stokTersedia) > 0 &&
      Number.isFinite(Number(asli?.sellingPrice)) &&
      Number(asli?.sellingPrice) > 0 &&
      String(asli?.id ?? '') !== '' &&
      String(asli?.title ?? '').trim() !== ''
    if (!boleh) return []

    const buku: BukuFormPenjualan = {
      id: String(asli.id),
      code: String(asli.code ?? ''),
      title: String(asli.title),
      sellingPrice: Number(asli.sellingPrice),
      hargaNormal: Number(asli.hargaNormal ?? asli.sellingPrice ?? 0),
      nominalDiskon: Number(asli.nominalDiskon ?? 0),
      hargaFinal: Number(asli.hargaFinal ?? asli.sellingPrice ?? 0),
      stokTersedia: Number(asli.stokTersedia),
    }
    return [buku]
  })
}

/** Label ringkas untuk pilihan judul buku di form penjualan. */
export function labelBukuFormPenjualan(buku: BukuFormPenjualan): string {
  return `${buku.title} — sisa ${buku.stokTersedia} eksemplar`
}

/** Harga katalog dipakai sebagai referensi sekaligus harga awal yang masih bisa diubah. */
export function teksHargaKatalog(buku: BukuFormPenjualan | null | undefined): string {
  if (!buku) return ''
  if (buku.nominalDiskon > 0) {
    const badge = labelPersenDiskon({
      hargaNormal: buku.hargaNormal,
      nominalDiskon: buku.nominalDiskon,
    })
    return `Harga katalog: ${formatRupiahPenjualan(buku.hargaNormal)} → ${formatRupiahPenjualan(buku.hargaFinal)} per unit (${badge ?? 'diskon'})`
  }
  return `Harga katalog: ${formatRupiahPenjualan(buku.sellingPrice)} per unit`
}

export function hargaAwalPenjualan(buku: BukuFormPenjualan | null | undefined): string {
  if (!buku) return ''
  return String(buku.hargaFinal || buku.sellingPrice)
}

/**
 * Rencana penjualan offline: agregat per judul, urutan kunci konsisten (anti-deadlock),
 * dan jaminan (stockTotal - stockReserved) >= kuantitas sebelum transaksi (BR-012).
 */
export function rencanaPenjualanOffline(
  items: ItemPenjualanMasuk[],
  bukuMap: Record<string, BukuPenjualan | null | undefined>
): {
  valid: boolean
  alasan?: string
  rencana: RencanaItemPenjualan[]
} {
  if (!Array.isArray(items) || items.length === 0) {
    return { valid: false, alasan: 'Minimal satu buku harus dicatat', rencana: [] }
  }

  const sudah = new Set<string>()
  for (const item of items) {
    const bookId = String(item.bookId || '').trim()
    if (bookId) {
      if (sudah.has(bookId)) {
        return {
          valid: false,
          alasan: 'Judul buku yang sama tidak boleh dimasukkan dua kali; gabungkan kuantitasnya',
          rencana: [],
        }
      }
      sudah.add(bookId)
    } else if (String(item.manualTitle || '').trim().length < 2) {
      return {
        valid: false,
        alasan: 'Judul buku manual wajib diisi minimal 2 karakter',
        rencana: [],
      }
    }

    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      return { valid: false, alasan: 'Kuantitas harus bilangan bulat minimal 1', rencana: [] }
    }
    const cekHarga = validasiHargaSatuan(Number(item.actualSellingPrice))
    if (!cekHarga.valid) return { valid: false, alasan: cekHarga.alasan, rencana: [] }
  }

  const rencana: RencanaItemPenjualan[] = []
  // Urutkan bookId agar SELECT ... FOR UPDATE selalu memakai urutan yang sama.
  const itemKatalog = items
    .filter((item) => String(item.bookId || '').trim() !== '')
    .sort((a, b) => a.bookId.localeCompare(b.bookId))

  for (const item of itemKatalog) {
    const buku = bukuMap[item.bookId]
    if (!buku) {
      return {
        valid: false,
        alasan: `Buku dengan ID ${item.bookId} tidak ditemukan`,
        rencana: [],
      }
    }
    if (buku.mergedIntoBookId || (buku.status && !['TERSEDIA', 'SEDANG_DIPESAN'].includes(buku.status))) {
      return {
        valid: false,
        alasan: `Buku "${buku.title || item.bookId}" tidak dapat dijual`,
        rencana: [],
      }
    }

    const tersedia = Math.max(0, Number(buku.stockTotal) - Number(buku.stockReserved))
    if (tersedia < item.quantity) {
      return {
        valid: false,
        alasan: `Stok buku "${buku.title || item.bookId}" tidak mencukupi (tersedia ${tersedia}, diminta ${item.quantity})`,
        rencana: [],
      }
    }

    rencana.push({
      bookId: buku.id,
      manual: false,
      code: buku.code || '',
      title: buku.title || '',
      quantity: item.quantity,
      actualSellingPrice: Number(item.actualSellingPrice),
      hargaNormal: Math.max(0, Number(buku.sellingPrice || 0)),
      nominalDiskon: Math.max(
        0,
        Number(buku.sellingPrice || 0) - Number(item.actualSellingPrice)
      ),
      hargaFinal: Number(item.actualSellingPrice),
      costPrice: Number(buku.costPrice || 0),
      stokSebelum: Number(buku.stockTotal),
      stokSesudah: Number(buku.stockTotal) - item.quantity,
    })
  }

  // Input manual di luar katalog: tidak menyentuh stok, modal tidak diketahui.
  for (const item of items.filter((i) => String(i.bookId || '').trim() === '')) {
    const harga = Number(item.actualSellingPrice)
    rencana.push({
      bookId: '',
      manual: true,
      code: '',
      title: String(item.manualTitle || '').trim(),
      quantity: item.quantity,
      actualSellingPrice: harga,
      hargaNormal: harga,
      nominalDiskon: 0,
      hargaFinal: harga,
      costPrice: 0,
      stokSebelum: 0,
      stokSesudah: 0,
    })
  }

  return { valid: true, rencana }
}

/**
 * Pendapatan riil satu penjualan offline.
 * `totalAkhir` otoritatif bila transaksi ditulis oleh fitur diskon (ada snapshot
 * total sebelum diskon / nominal diskon) atau memang bernilai > 0. Baris lama
 * tanpa kedua penanda itu memakai jumlah subtotal item.
 */
export function pendapatanPenjualanOffline(
  sale: {
    totalAkhir?: number | null
    totalSebelumDiskon?: number | null
    nominalDiskonTransaksi?: number | null
  },
  subtotalItem: number
): number {
  const punyaSnapshotDiskon =
    Number(sale.totalSebelumDiskon || 0) > 0 || Number(sale.nominalDiskonTransaksi || 0) > 0
  const total = Number(sale.totalAkhir || 0)
  if (punyaSnapshotDiskon || total > 0) return total
  return Math.max(0, Number(subtotalItem || 0))
}

/** BR-021: Laba kotor = kuantitas x (harga jual aktual - modal per unit). */
export function hitungLabaKotor(item: ItemLaba): number {
  return Number(item.quantity) * (Number(item.actualSellingPrice) - Number(item.costPrice))
}

/**
 * Pisahkan laba historis (modal snapshot saat transaksi) dari hitung ulang
 * memakai modal per unit terbaru (BR-022).
 */
export function ringkasanLaba(
  items: ItemLaba[],
  costTerkini: Record<string, number> = {}
): {
  pendapatan: number
  unit: number
  labaHistoris: number
  labaHitungUlang: number
} {
  let pendapatan = 0
  let unit = 0
  let labaHistoris = 0
  let labaHitungUlang = 0

  for (const item of items) {
    const jumlah = Number(item.quantity)
    pendapatan += jumlah * Number(item.actualSellingPrice)
    unit += jumlah
    labaHistoris += hitungLabaKotor(item)
    const idBuku = item.bookId || ''
    const modalTerkini =
      typeof costTerkini[idBuku] === 'number'
        ? Number(costTerkini[idBuku])
        : Number(item.costPrice)
    labaHitungUlang += hitungLabaKotor({
      ...item,
      costPrice: modalTerkini,
    })
  }

  return { pendapatan, unit, labaHistoris, labaHitungUlang }
}

/** FR-OFF-001: semua admin boleh mengusulkan koreksi, dengan alasan wajib. */
export function penilaianUsulKoreksiHarga(args: {
  peran: string | null | undefined
  alasan: string
  hargaLama: number
  hargaBaru: number
}): { valid: boolean; alasan?: string } {
  if (!ROLE_ADMIN.has(String(args.peran))) {
    return { valid: false, alasan: 'Hanya admin yang dapat mengusulkan koreksi harga' }
  }
  if (String(args.alasan || '').trim().length < 3) {
    return { valid: false, alasan: 'Alasan koreksi wajib diisi minimal 3 karakter' }
  }
  const cekHarga = validasiHargaSatuan(Number(args.hargaBaru))
  if (!cekHarga.valid) return { valid: false, alasan: cekHarga.alasan }
  if (Number(args.hargaBaru) === Number(args.hargaLama)) {
    return { valid: false, alasan: 'Harga baru harus berbeda dengan harga lama' }
  }
  return { valid: true }
}

/** FR-OFF-001: koreksi berlaku hanya setelah disetujui Admin Utama. */
export function penilaianPersetujuanKoreksi(args: {
  peran: string | null | undefined
  status: string
  aksi: 'SETUJUI_KOREKSI' | 'TOLAK_KOREKSI'
  alasan?: string
}): { valid: boolean; alasan?: string } {
  if (args.peran !== 'ADMIN_UTAMA') {
    return { valid: false, alasan: 'Hanya Admin Utama yang dapat memutuskan koreksi harga' }
  }
  if (args.status !== 'MENUNGGU_PERSETUJUAN') {
    return { valid: false, alasan: 'Koreksi sudah diputuskan atau dibatalkan' }
  }
  if (args.aksi === 'TOLAK_KOREKSI' && String(args.alasan || '').trim().length < 3) {
    return { valid: false, alasan: 'Alasan penolakan wajib diisi minimal 3 karakter' }
  }
  return { valid: true }
}

function bagianWIB(tanggal: Date): { tahun: number; bulan: number; hari: number } {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const bagian: Record<string, string> = {}
  for (const part of formatter.formatToParts(tanggal)) {
    if (part.type !== 'literal') bagian[part.type] = part.value
  }
  return {
    tahun: Number(bagian.year),
    bulan: Number(bagian.month),
    hari: Number(bagian.day),
  }
}

/** Awal hari WIB (UTC+7) untuk tanggal lokal yang diberikan. */
function awalWIB(tahun: number, bulan: number, hari: number): Date {
  return new Date(Date.UTC(tahun, bulan - 1, hari, -7))
}

/** Tolak tanggal seperti 2026-02-31 yang dinormalisasi JavaScript. */
function tanggalValid(tahun: number, bulan: number, hari: number): boolean {
  const uji = new Date(Date.UTC(tahun, bulan - 1, hari))
  return (
    uji.getUTCFullYear() === tahun &&
    uji.getUTCMonth() === bulan - 1 &&
    uji.getUTCDate() === hari
  )
}

/** Tanggal kalender hari ini dalam WIB (format input tanggal YYYY-MM-DD). */
export function tanggalPembelianWIB(sekarang: Date = new Date()): string {
  const { tahun, bulan, hari } = bagianWIB(sekarang)
  return `${String(tahun).padStart(4, '0')}-${String(bulan).padStart(2, '0')}-${String(hari).padStart(2, '0')}`
}

/**
 * Validasi input tanggal pembelian (YYYY-MM-DD) dan ubah menjadi timestamp
 * pada tanggal tersebut dengan jam WIB saat ini. Kosong/undefined dianggap
 * valid tanpa tanggal (null) agar pemanggil dapat memakai nilai bawaan.
 * Tanggal setelah hari ini (WIB) ditolak.
 */
export function validasiTanggalPembelian(
  nilai: unknown,
  sekarang: Date = new Date()
): { valid: boolean; tanggal: Date | null; alasan?: string } {
  if (nilai === undefined || nilai === null || String(nilai).trim() === '') {
    return { valid: true, tanggal: null }
  }
  const teks = String(nilai).trim()
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(teks)
  if (!cocok) {
    return {
      valid: false,
      tanggal: null,
      alasan: 'Tanggal pembelian tidak valid (gunakan YYYY-MM-DD)',
    }
  }
  const tahun = Number(cocok[1])
  const bulan = Number(cocok[2])
  const hari = Number(cocok[3])
  if (!tanggalValid(tahun, bulan, hari)) {
    return {
      valid: false,
      tanggal: null,
      alasan: 'Tanggal pembelian tidak valid (gunakan YYYY-MM-DD)',
    }
  }
  const hariIni = bagianWIB(sekarang)
  const awalHariIni = awalWIB(hariIni.tahun, hariIni.bulan, hariIni.hari)
  const awalTanggal = awalWIB(tahun, bulan, hari)
  if (awalTanggal.getTime() > awalHariIni.getTime()) {
    return {
      valid: false,
      tanggal: null,
      alasan: 'Tanggal pembelian tidak boleh melewati hari ini (WIB)',
    }
  }
  const selisihHariIniMs = Math.max(
    0,
    Math.min(86399999, sekarang.getTime() - awalHariIni.getTime())
  )
  return {
    valid: true,
    tanggal: new Date(awalTanggal.getTime() + selisihHariIniMs),
  }
}

/**
 * Batas periode [mulai, sampai) dalam WIB. Nilai kosong memakai tanggal server
 * hari ini WIB dan periode bawaan Mingguan.
 * Format: mingguan YYYY-MM-DD, bulanan YYYY-MM, harian YYYY-MM-DD, tahunan YYYY
 * (harian hanya untuk kebutuhan internal; tahunan tersedia di laporan keuangan).
 */
export function parsePeriodeLaporan(
  jenis: string,
  nilai?: string | null,
  sekarang: Date = new Date()
): PeriodeLaporan {
  const tipe = String(jenis || PERIODE_DEFAULT_LAPORAN).toLowerCase()
  const hariIni = bagianWIB(sekarang)

  if (tipe === 'harian') {
    const teks = String(nilai || '').trim()
    const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(teks)
    const tahun = cocok ? Number(cocok[1]) : hariIni.tahun
    const bulan = cocok ? Number(cocok[2]) : hariIni.bulan
    const hari = cocok ? Number(cocok[3]) : hariIni.hari
    if (!tanggalValid(tahun, bulan, hari)) {
      throw new Error('Tanggal harian tidak valid (gunakan YYYY-MM-DD)')
    }
    const mulai = awalWIB(tahun, bulan, hari)
    const sampai = awalWIB(tahun, bulan, hari + 1)
    return {
      jenis: 'harian',
      mulai,
      sampai,
      label: `${String(hari).padStart(2, '0')}-${String(bulan).padStart(2, '0')}-${tahun}`,
    }
  }

  if (tipe === 'mingguan') {
    const teks = String(nilai || '').trim()
    const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(teks)
    if (teks !== '' && !cocok) {
      throw new Error('Tanggal mingguan tidak valid (gunakan YYYY-MM-DD)')
    }
    const tahun = cocok ? Number(cocok[1]) : hariIni.tahun
    const bulan = cocok ? Number(cocok[2]) : hariIni.bulan
    const hari = cocok ? Number(cocok[3]) : hariIni.hari
    if (!tanggalValid(tahun, bulan, hari)) {
      throw new Error('Tanggal mingguan tidak valid (gunakan YYYY-MM-DD)')
    }
    // Cari Senin pada minggu berjalan (Senin–Minggu) dari tanggal acuan WIB.
    const sipil = new Date(Date.UTC(tahun, bulan - 1, hari))
    const offsetSenin = (sipil.getUTCDay() + 6) % 7
    const senin = new Date(sipil.getTime() - offsetSenin * 86400000)
    const minggu = new Date(senin.getTime() + 6 * 86400000)
    const formatSingkat = (tanggal: Date) =>
      new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(tanggal)
    const awalSenin = {
      tahun: senin.getUTCFullYear(),
      bulan: senin.getUTCMonth() + 1,
      hari: senin.getUTCDate(),
    }
    return {
      jenis: 'mingguan',
      mulai: awalWIB(awalSenin.tahun, awalSenin.bulan, awalSenin.hari),
      sampai: awalWIB(awalSenin.tahun, awalSenin.bulan, awalSenin.hari + 7),
      label: `${formatSingkat(senin)} – ${formatSingkat(minggu)}`,
    }
  }

  if (tipe === 'bulanan') {
    const teks = String(nilai || '').trim()
    const cocok = /^(\d{4})-(\d{2})$/.exec(teks)
    const tahun = cocok ? Number(cocok[1]) : hariIni.tahun
    const bulan = cocok ? Number(cocok[2]) : hariIni.bulan
    if (bulan < 1 || bulan > 12) {
      throw new Error('Bulan tidak valid (gunakan YYYY-MM)')
    }
    return {
      jenis: 'bulanan',
      mulai: awalWIB(tahun, bulan, 1),
      sampai: awalWIB(tahun, bulan + 1, 1),
      label: `${String(bulan).padStart(2, '0')}-${tahun}`,
    }
  }

  if (tipe === 'tahunan') {
    const teks = String(nilai || '').trim()
    const cocok = /^(\d{4})$/.exec(teks)
    if (teks !== '' && !cocok) {
      throw new Error('Tahun tidak valid (gunakan YYYY)')
    }
    const tahun = cocok ? Number(cocok[1]) : hariIni.tahun
    return {
      jenis: 'tahunan',
      mulai: awalWIB(tahun, 1, 1),
      sampai: awalWIB(tahun + 1, 1, 1),
      label: String(tahun),
    }
  }

  throw new Error('Jenis periode tidak dikenali (harian/mingguan/bulanan/tahunan)')
}

// ---------------------------------------------------------------------------
// Top Pembeli Laporan Keuangan — hanya transaksi ber-buyerUserId (pembeli umum
// / walk-in diabaikan). Dua urutan: jumlah pembelian & nominal pembelian.
// ---------------------------------------------------------------------------

export type TopPembeli = {
  pembeliId: string
  nama: string
  email: string
  jumlahTransaksi: number
  totalUnit: number
  totalNominal: number
}

export type TopPembeliLaporan = {
  berdasarkanJumlah: TopPembeli[]
  berdasarkanNominal: TopPembeli[]
}

/**
 * Bersihkan baris agregat Top Pembeli menjadi DTO daftar putih.
 * Baris tanpa pembeliId (pembeli umum/walk-in) atau tanpa transaksi dibuang.
 */
export function normalisasiTopPembeli(daftar: unknown): TopPembeli[] {
  if (!Array.isArray(daftar)) return []
  const hasil: TopPembeli[] = []
  for (const baris of daftar) {
    if (!baris || typeof baris !== 'object') continue
    const data = baris as Record<string, unknown>
    const pembeliId = String(data.pembeliId ?? '').trim()
    if (!pembeliId) continue
    const jumlahTransaksi = Math.max(0, Math.trunc(Number(data.jumlahTransaksi) || 0))
    if (jumlahTransaksi <= 0) continue
    const totalUnit = Math.max(0, Math.trunc(Number(data.totalUnit) || 0))
    const totalNominal = Math.max(0, Math.trunc(Number(data.totalNominal) || 0))
    const nama = String(data.nama ?? '').trim() || 'Tanpa nama'
    const email = String(data.email ?? '').trim()
    hasil.push({ pembeliId, nama, email, jumlahTransaksi, totalUnit, totalNominal })
  }
  return hasil
}

/**
 * Susun dua peringkat Top Pembeli (maks `batas` baris) tanpa memutasi input.
 * - berdasarkanJumlah: jumlah transaksi, lalu total unit, lalu nominal, lalu nama.
 * - berdasarkanNominal: total nominal, lalu jumlah transaksi, lalu total unit, lalu nama.
 */
export function susunTopPembeli(daftar: unknown, batas = 5): TopPembeliLaporan {
  const baris = normalisasiTopPembeli(daftar)
  const jumlahBatas = Math.max(1, Math.trunc(Number(batas) || 5))

  const berdasarkanJumlah = [...baris]
    .sort(
      (a, b) =>
        b.jumlahTransaksi - a.jumlahTransaksi ||
        b.totalUnit - a.totalUnit ||
        b.totalNominal - a.totalNominal ||
        a.nama.localeCompare(b.nama, 'id') ||
        a.pembeliId.localeCompare(b.pembeliId)
    )
    .slice(0, jumlahBatas)

  const berdasarkanNominal = [...baris]
    .sort(
      (a, b) =>
        b.totalNominal - a.totalNominal ||
        b.jumlahTransaksi - a.jumlahTransaksi ||
        b.totalUnit - a.totalUnit ||
        a.nama.localeCompare(b.nama, 'id') ||
        a.pembeliId.localeCompare(b.pembeliId)
    )
    .slice(0, jumlahBatas)

  return { berdasarkanJumlah, berdasarkanNominal }
}
