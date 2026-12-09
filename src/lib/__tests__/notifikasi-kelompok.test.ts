import { describe, expect, it } from 'vitest'
import {
  kelompokKartuNotifikasi,
  kelompokkanNotifikasiMenjadiKartu,
} from '@/lib/notifikasiKartu'
import type { NotifikasiItem } from '@/lib/notifikasi'
import { urutkanAkunTerbaru } from '@/lib/urutAkunNotifikasi'

const idPesanan = 'f85c0111-5bfc-42ef-b780-d9ada30cc60b'
const idPelanggan = '3f8fc77b-8479-4fe5-8512-d126cde0f313'

const pesanan = (tambahan: Record<string, unknown> = {}) => ({
  id: idPesanan,
  orderNumber: 'AKB-20261128-194725',
  customerId: idPelanggan,
  ...tambahan,
})

const item = (
  id: string,
  isRead: boolean,
  tambahan: Partial<NotifikasiItem> = {}
): NotifikasiItem => ({
  id,
  message: 'Pemberitahuan pesanan.',
  createdAt: '2026-11-28T01:00:00.000Z',
  isRead,
  ...tambahan,
})

describe('Kelompok tab Proses/Selesai', () => {
  it('selalu menaruh notifikasi belum dibaca di Proses', () => {
    expect(
      kelompokKartuNotifikasi({
        belumDibaca: true,
        jenis: 'PESANAN_DIBUAT',
        kategori: 'PESANAN',
        pesanan: pesanan({ orderStatus: 'SELESAI' }),
      })
    ).toBe('proses')
  })

  it('memindahkan pesanan tuntas ke Selesai setelah dibaca', () => {
    expect(
      kelompokKartuNotifikasi({
        belumDibaca: false,
        jenis: 'PESANAN_DIBUAT',
        kategori: 'PESANAN',
        pesanan: pesanan({ orderStatus: 'SELESAI' }),
      })
    ).toBe('selesai')
  })

  it('mempertahankan pesanan aktif dan ditahan di Proses', () => {
    for (const status of [
      'MENUNGGU_PEMBAYARAN',
      'SUDAH_DIBAYAR',
      'MENUNGGU_DIAMBIL',
    ]) {
      expect(
        kelompokKartuNotifikasi({
          belumDibaca: false,
          jenis: 'PESANAN_DIBUAT',
          kategori: 'PESANAN',
          pesanan: pesanan({ orderStatus: status }),
        })
      ).toBe('proses')
    }
    expect(
      kelompokKartuNotifikasi({
        belumDibaca: false,
        jenis: 'JADWAL_PENGAMBILAN',
        kategori: 'JADWAL',
        pesanan: pesanan({ orderStatus: 'SUDAH_DIBAYAR', pickupStatus: 'TIDAK_HADIR' }),
      })
    ).toBe('proses')
  })

  it('menahan pembatalan selama refund masih perlu diproses', () => {
    expect(
      kelompokKartuNotifikasi({
        belumDibaca: false,
        jenis: 'PEMBATALAN',
        kategori: 'PESANAN',
        pesanan: pesanan({
          orderStatus: 'DIBATALKAN',
          refundStatus: 'PERLU_DIPROSES',
        }),
      })
    ).toBe('proses')
  })

  it('membedakan jenis final tanpa konteks pesanan', () => {
    expect(
      kelompokKartuNotifikasi({
        belumDibaca: false,
        jenis: 'SISTEM_UMUM',
        kategori: 'SISTEM',
      })
    ).toBe('selesai')
    expect(
      kelompokKartuNotifikasi({
        belumDibaca: false,
        jenis: 'BUKTI_DIUNGGAH',
        kategori: 'PEMBAYARAN',
      })
    ).toBe('proses')
  })

  it('mencocokkan pesanan lewat entitas kartu saat membentuk kartu inbox', () => {
    const kartu = kelompokkanNotifikasiMenjadiKartu(
      [
        item('selesai-1', true, {
          kategori: 'PESANAN',
          entitasId: idPesanan,
          groupKey: `pesanan:${idPesanan}:dibuat`,
        }),
      ],
      {
        userId: idPelanggan,
        peran: 'CUSTOMER',
        pesanan: [pesanan({ orderStatus: 'SELESAI' })],
        pengguna: [{ id: idPelanggan, name: 'Pelanggan Uji', avatarUrl: null }],
      }
    )

    expect(kartu).toHaveLength(1)
    expect(kartu[0].kelompok).toBe('selesai')
  })
})

describe('Urutan daftar akun notifikasi', () => {
  it('menaruh akun dengan notifikasi terbaru paling atas tanpa mengubah masukan', () => {
    const masukan = [
      { id: 'lama', waktuTerbaru: '2026-11-27T01:00:00.000Z' },
      { id: 'baru', waktuTerbaru: '2026-11-29T01:00:00.000Z' },
      { id: 'kosong', waktuTerbaru: null },
      { id: 'kemarin', waktuTerbaru: '2026-11-28T01:00:00.000Z' },
    ]
    const hasil = urutkanAkunTerbaru(masukan)

    expect(hasil.map((akun) => akun.id)).toEqual(['baru', 'kemarin', 'lama', 'kosong'])
    expect(masukan.map((akun) => akun.id)).toEqual(['lama', 'baru', 'kosong', 'kemarin'])
  })
})
