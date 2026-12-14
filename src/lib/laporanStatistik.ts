// src/lib/laporanStatistik.ts
// Pembentukan titik grafik tren pemasukan Online vs Offline untuk laporan keuangan.
// Fungsi murni (tanpa database) agar mudah diuji; agregasi nilainya dilakukan
// lewat SQL di src/lib/penjualanServer.ts (GR-10).

import type { PeriodeLaporan } from '@/lib/penjualanOffline'

export type BucketStatistik = {
  /** Kunci yang sama dengan hasil to_char(date_trunc(...)) dari SQL. */
  kunci: string
  label: string
}

const HARI_MS = 86400000
const OFFSET_WIB_MS = 7 * 60 * 60 * 1000

function duaDigit(angka: number): string {
  return String(angka).padStart(2, '0')
}

function tanggalSipilWIB(instan: Date): { tahun: number; bulan: number; hari: number } {
  const geser = new Date(instan.getTime() + OFFSET_WIB_MS)
  return {
    tahun: geser.getUTCFullYear(),
    bulan: geser.getUTCMonth() + 1,
    hari: geser.getUTCDate(),
  }
}

const formatTanggal = (tanggal: Date) =>
  new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  }).format(tanggal)

const formatBulan = (tanggal: Date) =>
  new Intl.DateTimeFormat('id-ID', {
    month: 'short',
    timeZone: 'UTC',
  }).format(tanggal)

/**
 * Titik grafik sesuai periode aktif:
 * - Harian: 24 jam (komposisi saluran per jam).
 * - Mingguan: 7 hari (Senin–Minggu).
 * - Bulanan: satu titik per hari.
 * - Tahunan: 12 bulan.
 */
export function buatBucketStatistik(periode: PeriodeLaporan): BucketStatistik[] {
  const { tahun, bulan, hari } = tanggalSipilWIB(periode.mulai)

  if (periode.jenis === 'harian') {
    return Array.from({ length: 24 }, (_, jam) => ({
      kunci: `${tahun}-${duaDigit(bulan)}-${duaDigit(hari)} ${duaDigit(jam)}`,
      label: `${duaDigit(jam)}.00`,
    }))
  }

  if (periode.jenis === 'mingguan') {
    return Array.from({ length: 7 }, (_, indeks) => {
      const tanggal = new Date(Date.UTC(tahun, bulan - 1, hari + indeks))
      return {
        kunci: `${tanggal.getUTCFullYear()}-${duaDigit(tanggal.getUTCMonth() + 1)}-${duaDigit(
          tanggal.getUTCDate()
        )}`,
        label: formatTanggal(tanggal),
      }
    })
  }

  if (periode.jenis === 'bulanan') {
    const jumlahHari = Math.max(
      1,
      Math.round((periode.sampai.getTime() - periode.mulai.getTime()) / HARI_MS)
    )
    return Array.from({ length: jumlahHari }, (_, indeks) => {
      const tanggal = new Date(Date.UTC(tahun, bulan - 1, hari + indeks))
      return {
        kunci: `${tanggal.getUTCFullYear()}-${duaDigit(tanggal.getUTCMonth() + 1)}-${duaDigit(
          tanggal.getUTCDate()
        )}`,
        label: duaDigit(tanggal.getUTCDate()),
      }
    })
  }

  return Array.from({ length: 12 }, (_, indeks) => {
    const tanggal = new Date(Date.UTC(tahun, indeks, 1))
    return {
      kunci: `${tahun}-${duaDigit(indeks + 1)}`,
      label: formatBulan(tanggal),
    }
  })
}
