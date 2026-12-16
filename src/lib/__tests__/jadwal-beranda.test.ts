import { describe, expect, it } from 'vitest'
import {
  STATUS_JADWAL_DISETUJUI,
  TEKS_BOOTH_CFD,
  labelTanggalMinggu,
  pilihJadwalPengambilanAktif,
} from '../jadwalBeranda'

// Waktu acuan tetap agar hasil tidak bergantung jam mesin.
const SEKARANG = new Date('2026-12-15T03:00:00.000Z') // Selasa, 15 Des 2026 10.00 WIB

const pesanan = (over: Record<string, unknown> = {}) => ({
  id: 'order-1',
  orderStatus: 'MENUNGGU_DIAMBIL',
  pickupStatus: STATUS_JADWAL_DISETUJUI,
  pickupSundayDate: '2026-12-20T02:00:00.000Z', // Minggu, 20 Des 2026 09.00 WIB
  ...over,
})

describe('kartu Jadwal Pengambilan beranda', () => {
  it('memakai teks Booth CFD Klaten dengan batas pukul 09.00 WIB', () => {
    expect(TEKS_BOOTH_CFD).toBe('Booth CFD Klaten · tutup 09.00 WIB')
  })

  it('mengembalikan null tanpa pesanan', () => {
    expect(pilihJadwalPengambilanAktif(undefined, SEKARANG)).toBeNull()
    expect(pilihJadwalPengambilanAktif([], SEKARANG)).toBeNull()
  })

  it('mengabaikan pesanan yang jadwalnya belum disetujui', () => {
    const hasil = pilihJadwalPengambilanAktif(
      [pesanan({ pickupStatus: 'MENUNGGU_KONFIRMASI' })],
      SEKARANG
    )
    expect(hasil).toBeNull()
  })

  it('memilih jadwal disetujui milik pesanan yang masih berjalan', () => {
    const hasil = pilihJadwalPengambilanAktif([pesanan()], SEKARANG)
    expect(hasil).toEqual({
      orderId: 'order-1',
      tanggal: '2026-12-20T02:00:00.000Z',
    })
  })

  it('memilih tanggal Minggu terdekat bila ada beberapa pesanan', () => {
    const hasil = pilihJadwalPengambilanAktif(
      [
        pesanan({ id: 'jauh', pickupSundayDate: '2027-01-10T02:00:00.000Z' }),
        pesanan({ id: 'dekat', pickupSundayDate: '2026-12-20T02:00:00.000Z' }),
      ],
      SEKARANG
    )
    expect(hasil?.orderId).toBe('dekat')
  })

  it('mengabaikan pesanan yang sudah selesai atau dibatalkan', () => {
    expect(
      pilihJadwalPengambilanAktif([pesanan({ orderStatus: 'SELESAI' })], SEKARANG)
    ).toBeNull()
    expect(
      pilihJadwalPengambilanAktif([pesanan({ orderStatus: 'DIBATALKAN' })], SEKARANG)
    ).toBeNull()
  })

  it('mengabaikan jadwal yang sudah lewat lebih dari sehari', () => {
    const hasil = pilihJadwalPengambilanAktif(
      // Minggu, 6 Des 2026 — sudah jauh lewat dari 15 Des 2026.
      [pesanan({ pickupSundayDate: '2026-12-06T02:00:00.000Z' })],
      SEKARANG
    )
    expect(hasil).toBeNull()
  })

  it('mengabaikan nilai tanggal yang tidak valid atau kosong', () => {
    expect(
      pilihJadwalPengambilanAktif([pesanan({ pickupSundayDate: null })], SEKARANG)
    ).toBeNull()
    expect(
      pilihJadwalPengambilanAktif([pesanan({ pickupSundayDate: 'bukan-tanggal' })], SEKARANG)
    ).toBeNull()
  })

  it('memberi label tanggal berbahasa Indonesia', () => {
    expect(labelTanggalMinggu('2026-12-20T02:00:00.000Z')).toBe('Minggu, 20 Desember 2026')
    expect(labelTanggalMinggu(null)).toBe('')
    expect(labelTanggalMinggu('bukan-tanggal')).toBe('')
  })
})
