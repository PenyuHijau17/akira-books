import { describe, expect, it } from 'vitest'
import {
  aksiKeputusanJadwal,
  aksiKeputusanPembayaran,
  bolehTampilkanPembatalan,
  draftKeputusanLengkap,
  keputusanJadwalTersimpan,
  keputusanPembatalanTersimpan,
  keputusanPembayaranTersimpan,
  labelKeputusanTersimpan,
  semuaDraftSiapDisimpan,
  statusKeputusanJadwal,
  statusKeputusanPembatalan,
  statusKeputusanPembayaran,
  susunKeputusanBatch,
  validasiAlasanPenolakanPembatalan,
} from '@/lib/keputusanAdminPesanan'
import { penilaianAksiPembayaran } from '@/lib/pembayaran'

const pembayaranAwal = {
  orderStatus: 'MENUNGGU_PEMBAYARAN',
  paymentProofStatus: 'MENUNGGU_VERIFIKASI',
  paymentReviewStatus: 'BELUM_DIPERIKSA',
  paidAt: null,
  paymentRejectReason: null,
  proofRequestReason: null,
}

describe('Alur dua tombol pada halaman Proses Pesanan', () => {
  it('menampilkan badge keputusan tersimpan dalam Bahasa Indonesia', () => {
    expect(labelKeputusanTersimpan({ tersimpan: true, jenis: 'DIKONFIRMASI', alasan: null })).toBe(
      'Keputusan sudah disimpan — Dikonfirmasi'
    )
    expect(
      labelKeputusanTersimpan({
        tersimpan: true,
        jenis: 'DITOLAK',
        alasan: 'Bukti buram',
      })
    ).toBe('Keputusan sudah disimpan — Ditolak: Bukti buram')
    expect(labelKeputusanTersimpan({ tersimpan: false, jenis: null, alasan: null })).toBeNull()
  })

  it('membuka tombol hanya untuk peran yang sedang bertindak pada pembayaran', () => {
    expect(statusKeputusanPembayaran(pembayaranAwal, 'ADMIN_BIASA', true)).toBe('MENUNGGU')
    expect(statusKeputusanPembayaran(pembayaranAwal, 'ADMIN_UTAMA', true)).toBe('MENUNGGU_PIHAK_LAIN')
    expect(statusKeputusanPembayaran(pembayaranAwal, 'ADMIN_BIASA', false)).toBe('MENUNGGU_BUKTI')

    const diteruskan = { ...pembayaranAwal, paymentReviewStatus: 'MENUNGGU_PUTUSAN_UTAMA' }
    expect(keputusanPembayaranTersimpan(diteruskan, 'ADMIN_BIASA')).toMatchObject({
      tersimpan: true,
      jenis: 'DIKONFIRMASI',
    })
    expect(statusKeputusanPembayaran(diteruskan, 'ADMIN_UTAMA', true)).toBe('MENUNGGU')
  })

  it('mengunci pembayaran setelah keputusan final dan membuka lagi setelah bukti baru', () => {
    const lunas = {
      ...pembayaranAwal,
      orderStatus: 'SUDAH_DIBAYAR',
      paymentProofStatus: 'TERVERIFIKASI',
      paymentReviewStatus: 'DISETUJUI',
      paidAt: '2026-11-30T02:00:00.000Z',
    }
    expect(statusKeputusanPembayaran(lunas, 'ADMIN_UTAMA', true)).toBe('TERSIMPAN')

    const ditolak = {
      ...pembayaranAwal,
      paymentProofStatus: 'PERLU_BUKTI_BARU',
      paymentRejectReason: 'Nominal tidak sesuai',
    }
    expect(keputusanPembayaranTersimpan(ditolak, 'ADMIN_BIASA')).toEqual({
      tersimpan: true,
      jenis: 'DITOLAK',
      alasan: 'Nominal tidak sesuai',
    })
    expect(statusKeputusanPembayaran(ditolak, 'ADMIN_BIASA', true)).toBe('TERSIMPAN')

    const buktiBaru = { ...ditolak, paymentProofStatus: 'MENUNGGU_VERIFIKASI' }
    expect(statusKeputusanPembayaran(buktiBaru, 'ADMIN_BIASA', true)).toBe('MENUNGGU')
  })

  it('memetakan dua tombol pembayaran ke aksi API dua tahap', () => {
    expect(aksiKeputusanPembayaran('ADMIN_BIASA', 'DIKONFIRMASI')).toEqual({
      action: 'PERIKSA_AWAL',
      keputusan: 'DITERUSKAN',
    })
    expect(aksiKeputusanPembayaran('ADMIN_BIASA', 'DITOLAK')).toEqual({
      action: 'PERIKSA_AWAL',
      keputusan: 'DITOLAK',
    })
    expect(aksiKeputusanPembayaran('ADMIN_UTAMA', 'DIKONFIRMASI')).toEqual({
      action: 'PUTUS_FINAL',
      keputusan: 'DISETUJUI',
    })
    expect(aksiKeputusanPembayaran('ADMIN_UTAMA', 'DITOLAK')).toEqual({
      action: 'PUTUS_FINAL',
      keputusan: 'DITOLAK',
    })
  })

  it('menolak aksi pembayaran yang sudah basi walaupun dipanggil lewat API', () => {
    const penilaian = penilaianAksiPembayaran('PERIKSA_AWAL_DITERUSKAN', {
      sudahFinal: false,
      adaBukti: true,
      paymentProofStatus: 'PERLU_BUKTI_BARU',
      paymentReviewStatus: 'BELUM_DIPERIKSA',
    })
    expect(penilaian.boleh).toBe(false)

    const finalBasi = penilaianAksiPembayaran('PUTUS_FINAL_DISETUJUI', {
      sudahFinal: false,
      adaBukti: true,
      paymentProofStatus: 'MENUNGGU_VERIFIKASI',
      paymentReviewStatus: 'DIKEMBALIKAN_KE_PEMERIKSA',
    })
    expect(finalBasi.boleh).toBe(false)

    const sah = penilaianAksiPembayaran('PUTUS_FINAL_DISETUJUI', {
      sudahFinal: false,
      adaBukti: true,
      paymentProofStatus: 'MENUNGGU_VERIFIKASI',
      paymentReviewStatus: 'MENUNGGU_PUTUSAN_UTAMA',
    })
    expect(sah.boleh).toBe(true)
  })

  it('mengunci jadwal setelah disetujui atau ditolak dan menyimpan alasan penolakan', () => {
    const menunggu = {
      pickupStatus: 'MENUNGGU_KONFIRMASI',
      pickupSundayDate: '2026-12-06',
      riwayat: [],
      usulanTertunda: null,
    }
    expect(statusKeputusanJadwal(menunggu)).toBe('MENUNGGU')

    const disetujui = { ...menunggu, pickupStatus: 'DISETUJUI' }
    expect(keputusanJadwalTersimpan(disetujui)).toMatchObject({
      tersimpan: true,
      jenis: 'DIKONFIRMASI',
    })
    expect(statusKeputusanJadwal(disetujui)).toBe('TERSIMPAN')

    const ditolak = {
      ...menunggu,
      pickupStatus: 'PERLU_TANGGAL_BARU',
      riwayat: [
        {
          domain: 'PICKUP',
          status: 'DITOLAK',
          newStatus: 'DITOLAK',
          alasanKeputusan: 'Tanggal berbahaya',
        },
      ],
    }
    expect(keputusanJadwalTersimpan(ditolak)).toEqual({
      tersimpan: true,
      jenis: 'DITOLAK',
      alasan: 'Tanggal berbahaya',
    })

    const usulanAdmin = {
      ...menunggu,
      pickupStatus: 'PERUBAHAN_MENUNGGU_PERSETUJUAN',
      usulanTertunda: { jenis: 'USULAN_ADMIN' },
    }
    expect(statusKeputusanJadwal(usulanAdmin)).toBe('MENUNGGU_PIHAK_LAIN')

    expect(aksiKeputusanJadwal('MENUNGGU_KONFIRMASI', 'DIKONFIRMASI')).toEqual({
      action: 'SETUJU_TANGGAL',
    })
    expect(aksiKeputusanJadwal('PERUBAHAN_MENUNGGU_PERSETUJUAN', 'DITOLAK')).toEqual({
      action: 'TOLAK_PERUBAHAN',
    })
  })

  it('mengunci pembatalan setelah dikonfirmasi atau ditolak', () => {
    expect(
      statusKeputusanPembatalan(
        { orderStatus: 'MENUNGGU_DIAMBIL', riwayat: [] },
        true
      )
    ).toBe('MENUNGGU')
    expect(
      statusKeputusanPembatalan(
        { orderStatus: 'SELESAI', riwayat: [] },
        true
      )
    ).toBe('TIDAK_AKTIF')
    expect(
      keputusanPembatalanTersimpan({
        orderStatus: 'DIBATALKAN',
        cancelledAt: '2026-11-30T02:00:00.000Z',
        cancelReason: 'Berubah rencana',
      })
    ).toMatchObject({ tersimpan: true, jenis: 'DIKONFIRMASI' })

    const ditolak = keputusanPembatalanTersimpan({
      orderStatus: 'MENUNGGU_DIAMBIL',
      riwayat: [
        {
          domain: 'PEMBATALAN',
          oldStatus: 'MENUNGGU_DIAMBIL',
          newStatus: 'DITOLAK',
          reason: 'Stok masih tersedia',
        },
      ],
    })
    expect(ditolak).toEqual({
      tersimpan: true,
      jenis: 'DITOLAK',
      alasan: 'Stok masih tersedia',
    })
    expect(validasiAlasanPenolakanPembatalan('ma').valid).toBe(false)
    expect(validasiAlasanPenolakanPembatalan('Stok masih tersedia').valid).toBe(true)
  })

  it('menyembunyikan pembatalan sampai ada keputusan utama atau pengajuan baru', () => {
    const argumen = {
      pembayaran: { ...pembayaranAwal, paymentReviewStatus: 'MENUNGGU_PUTUSAN_UTAMA' },
      peran: 'ADMIN_BIASA' as const,
      jadwal: { pickupStatus: 'MENUNGGU_KONFIRMASI', pickupSundayDate: '2026-12-06' },
      pembatalan: { orderStatus: 'MENUNGGU_PEMBAYARAN', riwayat: [] },
      adaPengajuanPembatalan: false,
    }
    // Putusan Admin Biasa sudah tersimpan, sehingga bagian pembatalan muncul.
    expect(bolehTampilkanPembatalan(argumen)).toBe(true)
    expect(
      bolehTampilkanPembatalan({
        ...argumen,
        pembayaran: pembayaranAwal,
        jadwal: { pickupStatus: null, pickupSundayDate: null },
      })
    ).toBe(false)
    expect(
      bolehTampilkanPembatalan({
        ...argumen,
        pembayaran: pembayaranAwal,
        jadwal: { pickupStatus: null, pickupSundayDate: null },
        adaPengajuanPembatalan: true,
      })
    ).toBe(true)
  })

  it('tetap menampilkan badge setelah penolakan pembatalan tersimpan', () => {
    const pembatalanDitolak = {
      orderStatus: 'MENUNGGU_DIAMBIL',
      cancelReason: null,
      riwayat: [
        {
          domain: 'PEMBATALAN',
          oldStatus: 'MENUNGGU_DIAMBIL',
          newStatus: 'DITOLAK',
          reason: 'Stok masih tersedia',
        },
      ],
    }
    expect(
      bolehTampilkanPembatalan({
        pembayaran: pembayaranAwal,
        peran: 'ADMIN_UTAMA',
        jadwal: { pickupStatus: null, pickupSundayDate: null },
        pembatalan: pembatalanDitolak,
        adaPengajuanPembatalan: false,
      })
    ).toBe(true)
    expect(labelKeputusanTersimpan(keputusanPembatalanTersimpan(pembatalanDitolak))).toBe(
      'Keputusan sudah disimpan — Ditolak: Stok masih tersedia'
    )
    expect(statusKeputusanPembatalan(pembatalanDitolak, true)).toBe('TERSIMPAN')
  })
})

describe('Draft lokal dan penyimpanan sekaligus', () => {
  it('menganggap Konfirmasi lengkap tanpa alasan, Tolak wajib berisi alasan', () => {
    expect(draftKeputusanLengkap({ jenis: 'DIKONFIRMASI', alasan: '' })).toBe(true)
    expect(draftKeputusanLengkap({ jenis: 'DITOLAK', alasan: 'ma' })).toBe(false)
    expect(draftKeputusanLengkap({ jenis: 'DITOLAK', alasan: 'Bukti buram' })).toBe(true)
    expect(draftKeputusanLengkap({ jenis: null, alasan: 'Bukti buram' })).toBe(false)
  })

  it('tombol Simpan Keputusan aktif hanya bila semua bagian yang menunggu lengkap', () => {
    const bayar = { menunggu: true, lengkap: true }
    const jadwal = { menunggu: true, lengkap: false }
    expect(semuaDraftSiapDisimpan([bayar, jadwal])).toBe(false)
    expect(semuaDraftSiapDisimpan([bayar, { ...jadwal, lengkap: true }])).toBe(true)
    expect(semuaDraftSiapDisimpan([null, null])).toBe(false)
  })

  it('menyusun satu permintaan berisi keputusan pembayaran dan jadwal', () => {
    const hasil = susunKeputusanBatch({
      pembayaran: {
        action: 'PERIKSA_AWAL',
        keputusan: 'DITERUSKAN',
        alasan: '',
      },
      jadwal: { action: 'TOLAK_TANGGAL', alasan: 'Tanggal bertepatan dengan libur' },
    })
    expect(hasil.keputusan.pembayaran?.keputusan).toBe('DITERUSKAN')
    expect(hasil.keputusan.jadwal?.action).toBe('TOLAK_TANGGAL')
  })

  it('menolak permintaan batch tanpa keputusan atau dengan alasan penolakan kosong', () => {
    expect(() => susunKeputusanBatch({})).toThrow('Belum ada keputusan')
    expect(() =>
      susunKeputusanBatch({
        pembayaran: { action: 'PUTUS_FINAL', keputusan: 'DITOLAK', alasan: '' },
      })
    ).toThrow('Alasan Menolak pembayaran')
  })
})
