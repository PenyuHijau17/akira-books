// src/lib/kelolaPengguna.ts
// Logika murni panel Kelola Pengguna (/admin/pengguna) — khusus Admin Utama.
// GR-02: pembatasan peran divalidasi ulang di API. GR-03: DTO memakai daftar
// putih field, sehingga passwordHash dan data sensitif lain tidak pernah keluar.

/** Jumlah akun per halaman daftar Kelola Pengguna (server-side pagination). */
export const BATAS_PENGGUNA_PER_HALAMAN = 10

export type PeranKelola = 'CUSTOMER' | 'ADMIN_BIASA' | 'ADMIN_UTAMA'
export type PeranYangBolehDiubah = Extract<PeranKelola, 'CUSTOMER' | 'ADMIN_BIASA'>

export type AkunPengguna = {
  id: string
  nama: string
  email: string
  whatsapp: string | null
  avatarUrl: string | null
  peran: PeranKelola
  isActive: boolean
  tanggalDaftar: string | null
  jumlahPesanan: number
  /** Total nominal belanja selesai (penjualan offline berstatus SELESAI). */
  totalPengeluaran: number
}

export type RingkasanPeran = {
  CUSTOMER: number
  ADMIN_BIASA: number
  total: number
}

/** Baris database yang dibutuhkan DTO. Field lain sengaja tidak didefinisikan. */
export type BarisAkunMentah = {
  id: string
  name: string | null
  email: string
  whatsapp: string | null
  avatarUrl: string | null
  role: string
  isActive: boolean
  createdAt: Date | string
}

const PERAN_VALID: PeranKelola[] = ['CUSTOMER', 'ADMIN_BIASA', 'ADMIN_UTAMA']

export function adalahPeranKelola(nilai: unknown): nilai is PeranKelola {
  return typeof nilai === 'string' && PERAN_VALID.includes(nilai as PeranKelola)
}

export function adalahPeranYangBolehDiubah(
  nilai: unknown
): nilai is PeranYangBolehDiubah {
  return nilai === 'CUSTOMER' || nilai === 'ADMIN_BIASA'
}

/** DTO daftar putih: tidak ada passwordHash, session FK, alasan nonaktif, dll. */
export function dtoAkunPengguna(
  baris: BarisAkunMentah,
  jumlahPesanan: number = 0,
  totalPengeluaran: number = 0
): AkunPengguna {
  const tanggal = baris.createdAt instanceof Date ? baris.createdAt : new Date(baris.createdAt)
  const angka = (nilai: unknown) => {
    const hasil = Number(nilai)
    return Number.isFinite(hasil) ? Math.max(0, hasil) : 0
  }
  return {
    id: String(baris.id),
    nama: String(baris.name ?? '').trim() || 'Tanpa nama',
    email: String(baris.email ?? '').trim(),
    whatsapp: baris.whatsapp ? String(baris.whatsapp) : null,
    avatarUrl: baris.avatarUrl ? String(baris.avatarUrl) : null,
    peran: adalahPeranKelola(baris.role) ? baris.role : 'CUSTOMER',
    isActive: Boolean(baris.isActive),
    tanggalDaftar: Number.isNaN(tanggal.getTime()) ? null : tanggal.toISOString(),
    jumlahPesanan: angka(jumlahPesanan),
    totalPengeluaran: angka(totalPengeluaran),
  }
}

/** Label UI: enum backend tetap ADMIN_BIASA, teks tampilannya cukup "Admin". */
export function labelPeranKelola(peran: PeranKelola): string {
  if (peran === 'ADMIN_BIASA') return 'Admin'
  if (peran === 'ADMIN_UTAMA') return 'Admin Utama'
  return 'Pelanggan'
}

/**
 * Filter ringan untuk tampilan; API juga memfilter server-side (GR-02).
 * Admin Utama sengaja dikecualikan: akun pemilik toko bukan akun yang dikelola.
 */
export function saringAkunPengguna(
  daftar: AkunPengguna[],
  cari: string,
  peran: string
): AkunPengguna[] {
  const kata = String(cari ?? '').trim().toLocaleLowerCase('id-ID')
  const peranDiminta = adalahPeranYangBolehDiubah(peran) ? peran : null
  return daftar.filter((akun) => {
    if (akun.peran === 'ADMIN_UTAMA') return false
    if (peranDiminta && akun.peran !== peranDiminta) return false
    if (!kata) return true
    return (
      akun.nama.toLocaleLowerCase('id-ID').includes(kata) ||
      akun.email.toLocaleLowerCase('id-ID').includes(kata)
    )
  })
}

/** Admin Utama tidak boleh menonaktifkan atau menurunkan peran akunnya sendiri. */
export function bolehUbahAkun(
  actorId: string,
  targetId: string,
  targetRole: string
): boolean {
  return String(actorId) !== String(targetId) && targetRole !== 'ADMIN_UTAMA'
}

/** Hitung ringkasan akun terkelola (Admin + Pelanggan), tanpa Admin Utama. */
export function ringkasanPeran(daftar: AkunPengguna[]): RingkasanPeran {
  const hasil: RingkasanPeran = {
    CUSTOMER: 0,
    ADMIN_BIASA: 0,
    total: 0,
  }
  for (const akun of daftar) {
    if (akun.peran === 'CUSTOMER' || akun.peran === 'ADMIN_BIASA') {
      hasil[akun.peran] += 1
      hasil.total += 1
    }
  }
  return hasil
}

export type StatistikHeaderPengguna = {
  kunci: 'total' | 'admin' | 'pelanggan'
  label: string
  nilai: number
}

/**
 * Tiga angka ringkas untuk bagian bawah kartu header "Kelola Pengguna".
 * Urutannya tetap: total akun terkelola, Admin, lalu Pelanggan.
 */
export function statistikHeaderPengguna(
  ringkasan: RingkasanPeran
): StatistikHeaderPengguna[] {
  const angka = (nilai: number) => (Number.isFinite(nilai) ? Math.max(0, nilai) : 0)
  return [
    { kunci: 'total', label: 'Total Akun Terkelola', nilai: angka(ringkasan.total) },
    { kunci: 'admin', label: 'Admin', nilai: angka(ringkasan.ADMIN_BIASA) },
    { kunci: 'pelanggan', label: 'Pelanggan', nilai: angka(ringkasan.CUSTOMER) },
  ]
}
