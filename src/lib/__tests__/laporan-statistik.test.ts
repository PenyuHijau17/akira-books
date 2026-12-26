import { describe, expect, it } from 'vitest'
import { buatBucketStatistik } from '@/lib/laporanStatistik'
import { parsePeriodeLaporan } from '@/lib/penjualanOffline'

/**
 * Titik grafik laporan harus sejajar dengan kunci hasil `date_trunc` SQL
 * (timestamp WIB). Uji bentuk bucket untuk keempat periode.
 */
describe('Tahap 14 — bucket grafik tren laporan', () => {
  const sekarang = new Date('2026-11-25T18:30:00.000Z') // 26 Nov 2026 01.30 WIB (Kamis)

  it('harian menghasilkan 24 jam dengan kunci YYYY-MM-DD HH24', () => {
    const bucket = buatBucketStatistik(parsePeriodeLaporan('harian', '2026-11-26', sekarang))
    expect(bucket).toHaveLength(24)
    expect(bucket[0].kunci).toBe('2026-11-26 00')
    expect(bucket[0].label).toBe('00.00')
    expect(bucket[23].kunci).toBe('2026-11-26 23')
  })

  it('mingguan menghasilkan 7 hari Senin–Minggu', () => {
    const bucket = buatBucketStatistik(parsePeriodeLaporan('mingguan', '2026-11-26', sekarang))
    expect(bucket).toHaveLength(7)
    expect(bucket.map((b) => b.kunci)).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
    ])
    expect(bucket[0].label).toContain('23')
  })

  it('bulanan menghasilkan satu titik per hari dalam bulan itu', () => {
    const februari = buatBucketStatistik(parsePeriodeLaporan('bulanan', '2026-02', sekarang))
    expect(februari).toHaveLength(28)
    expect(februari[0]).toMatchObject({ kunci: '2026-02-01', label: '01' })
    expect(februari[27].kunci).toBe('2026-02-28')

    const november = buatBucketStatistik(parsePeriodeLaporan('bulanan', '2026-11', sekarang))
    expect(november).toHaveLength(30)
  })

  it('tahunan menghasilkan 12 bulan Januari–Desember dengan kunci YYYY-MM', () => {
    const bucket = buatBucketStatistik(parsePeriodeLaporan('tahunan', '2026', sekarang))
    expect(bucket).toHaveLength(12)
    expect(bucket[0].kunci).toBe('2026-01')
    expect(bucket[11].kunci).toBe('2026-12')
    expect(bucket.map((b) => b.label)).toEqual([
      'Januari',
      'Februari',
      'Maret',
      'April',
      'Mei',
      'Juni',
      'Juli',
      'Agustus',
      'September',
      'Oktober',
      'November',
      'Desember',
    ])
  })
})
