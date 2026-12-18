import { describe, expect, it } from 'vitest'
import {
  AMBANG_STOK_MENIPIS,
  BATAS_PRATINJAU_DASHBOARD,
  daftarPintasanAdmin,
  formatJadwalPengambilanWIB,
  hitungJumlahPerluTindakan,
  hitungJumlahSiapDiambil,
  hitungRingkasanBuku,
  labelAksiPerluTindakan,
  perluTindakanPesanan,
  rentangHariIniWIB,
  saringRingkasanDashboardUntukPeran,
  susunDaftarStokMenipis,
  susunKartuKpiDashboard,
  susunPratinjauPerluTindakan,
  tentukanTujuanSetelahLogin,
  type RingkasanDashboard,
} from '../admin-dashboard'

const ringkasanLengkap: RingkasanDashboard & Record<string, unknown> = {
  pembayaranMenungguVerifikasi: 3,
  jadwalMingguTerdekat: 4,
  tanggalMingguTerdekat: '2026-11-29',
  pembatalanRefundAktif: 2,
  judulTersedia: 40,
  stokMenipis: 6,
  perluTindakan: 5,
  siapDiambil: 7,
  penjualanHariIni: 4,
  pemasukanHariIni: 450000,
  totalJudulBuku: 42,
  tokoBuka: false,
  alasanLibur: 'Libur mingguan',
  // Field sensitif disisipkan sengaja untuk membuktikan penyaringan GR-03.
  costPrice: 99000,
  labaKotor: 125000,
  modalAktual: 88000,
}

describe('Dashboard Admin — redirect login (FR-ACC-001)', () => {
  it('mengarahkan Admin Biasa dan Admin Utama ke /admin', () => {
    expect(tentukanTujuanSetelahLogin('ADMIN_BIASA')).toBe('/admin')
    expect(tentukanTujuanSetelahLogin('ADMIN_UTAMA')).toBe('/admin')
  })

  it('mengarahkan Customer dan Pengunjung ke /katalog', () => {
    expect(tentukanTujuanSetelahLogin('CUSTOMER')).toBe('/katalog')
    expect(tentukanTujuanSetelahLogin('PENGUNGGUNG')).toBe('/katalog')
    expect(tentukanTujuanSetelahLogin(undefined)).toBe('/katalog')
  })
})

describe('Dashboard Admin — ringkasan buku', () => {
  it('menghitung judul tersedia dan stok menipis dari stok agregat', () => {
    const hasil = hitungRingkasanBuku([
      { status: 'TERSEDIA', stockTotal: 10, stockReserved: 2 },
      { status: 'TERSEDIA', stockTotal: 6, stockReserved: 2 }, // sisa 4 → menipis
      { status: 'TERSEDIA', stockTotal: 12, stockReserved: 2 }, // sisa 10 → aman
      { status: 'NONAKTIF', stockTotal: 1, stockReserved: 0 },
      { status: 'TERSEDIA', stockTotal: 3, stockReserved: 3 }, // habis ditahan
    ])
    expect(hasil).toEqual({ judulTersedia: 3, stokMenipis: 1 })
  })

  it('tidak menghitung ulang buku duplikat hasil merge (OD-02)', () => {
    const hasil = hitungRingkasanBuku([
      { status: 'TERSEDIA', stockTotal: 2, stockReserved: 0 },
      { status: 'TERSEDIA', stockTotal: 2, stockReserved: 0, mergedIntoBookId: 'buku-utama' },
    ])
    expect(hasil).toEqual({ judulTersedia: 1, stokMenipis: 1 })
    expect(AMBANG_STOK_MENIPIS).toBe(5)
  })
})

describe('Dashboard Admin — isolasi modal & laba (GR-03)', () => {
  it('membuang costPrice, laba, dan modal untuk Admin Biasa', () => {
    const hasil = saringRingkasanDashboardUntukPeran(ringkasanLengkap, 'ADMIN_BIASA')
    expect(hasil).toEqual({
      pembayaranMenungguVerifikasi: 3,
      jadwalMingguTerdekat: 4,
      tanggalMingguTerdekat: '2026-11-29',
      pembatalanRefundAktif: 2,
      judulTersedia: 40,
      stokMenipis: 6,
      perluTindakan: 5,
      siapDiambil: 7,
      penjualanHariIni: 4,
      pemasukanHariIni: 450000,
      totalJudulBuku: 42,
      tokoBuka: false,
      alasanLibur: 'Libur mingguan',
    })
    const payload = JSON.stringify(hasil)
    expect(payload).not.toContain('costPrice')
    expect(payload).not.toContain('laba')
    expect(payload).not.toContain('modal')
    expect(payload).not.toContain('99000')
    expect(payload).not.toContain('125000')
  })

  it('tetap menyaring field sensitif untuk Customer dan Pengunjung', () => {
    for (const peran of ['CUSTOMER', 'PENGUNGGUNG'] as const) {
      const payload = JSON.stringify(saringRingkasanDashboardUntukPeran(ringkasanLengkap, peran))
      expect(payload).not.toContain('costPrice')
      expect(payload).not.toContain('labaKotor')
    }
  })

  it('tidak menyertakan angka modal maupun laba walaupun untuk Admin Utama', () => {
    const hasil = saringRingkasanDashboardUntukPeran(ringkasanLengkap, 'ADMIN_UTAMA')
    expect(Object.keys(hasil)).not.toContain('costPrice')
    expect(Object.keys(hasil)).not.toContain('labaKotor')
    expect(hasil.tokoBuka).toBe(false)
  })
})

describe('Dashboard Admin — pintasan cepat', () => {
  it('menawarkan Catat Penjualan dan Kelola Buku untuk kedua peran admin', () => {
    for (const peran of ['ADMIN_BIASA', 'ADMIN_UTAMA'] as const) {
      const pintasan = daftarPintasanAdmin(peran)
      expect(pintasan.map((item) => item.href)).toEqual(
        expect.arrayContaining(['/admin/penjualan-offline', '/admin/buku'])
      )
      expect(pintasan.find((item) => item.href === '/admin/penjualan-offline')?.label).toBe(
        'Catat Penjualan'
      )
      // Modul alur online tidak lagi ditawarkan (mode Katalog + Penjualan Offline).
      expect(pintasan.map((item) => item.href)).not.toContain('/admin/pesanan')
      expect(pintasan.map((item) => item.href)).not.toContain('/admin/qris')
      expect(JSON.stringify(pintasan)).not.toContain('laba')
    }
  })

  it('hanya menampilkan laporan keuangan untuk Admin Utama', () => {
    const biasa = daftarPintasanAdmin('ADMIN_BIASA').map((item) => item.href)
    const utama = daftarPintasanAdmin('ADMIN_UTAMA').map((item) => item.href)
    expect(biasa).toEqual(['/admin/penjualan-offline', '/admin/buku'])
    expect(utama).toEqual(['/admin/penjualan-offline', '/admin/buku', '/admin/laporan'])
  })

  it('tidak memberi pintasan admin kepada Customer dan Pengunjung', () => {
    expect(daftarPintasanAdmin('CUSTOMER')).toEqual([])
    expect(daftarPintasanAdmin('PENGUNGGUNG')).toEqual([])
  })
})

describe('Dashboard Admin — tiga KPI inti', () => {
  it('menyusun tiga kartu pencatatan: penjualan, pemasukan, total judul', () => {
    const kartu = susunKartuKpiDashboard(ringkasanLengkap, 'ADMIN_UTAMA')
    expect(kartu.map((item) => item.kunci)).toEqual([
      'penjualan-hari-ini',
      'pemasukan-hari-ini',
      'total-judul-buku',
    ])
    expect(kartu.map((item) => item.nilai)).toEqual([4, 450000, 42])
    expect(kartu[0].href).toBe('/admin/penjualan-offline')
    expect(kartu[1].href).toBe('/admin/laporan')
    expect(kartu[2].href).toBe('/admin/buku')
    expect(kartu.some((item) => item.label.toLowerCase().includes('stok'))).toBe(false)
    expect(JSON.stringify(kartu)).not.toContain('laba')
    expect(JSON.stringify(kartu)).not.toContain('modal')
  })

  it('tidak menautkan Admin Biasa ke laporan Admin Utama (GR-02)', () => {
    const kartu = susunKartuKpiDashboard(ringkasanLengkap, 'ADMIN_BIASA')
    const pemasukan = kartu.find((item) => item.kunci === 'pemasukan-hari-ini')
    expect(pemasukan?.href).toBeNull()
    expect(pemasukan?.nilai).toBe(450000)
    expect(pemasukan?.keterangan).toContain('rincian hanya Admin Utama')
  })
})

describe('Dashboard Admin — pratinjau antrean perlu tindakan', () => {
  const dasar = {
    id: 'order-1',
    orderNumber: 'AKR-001',
    orderStatus: 'MENUNGGU_PEMBAYARAN',
    paymentProofStatus: 'BELUM_DIUNGGAH',
    paymentReviewStatus: null,
    paidAt: null,
    pickupStatus: 'MENUNGGU_KONFIRMASI',
    pickupSundayDate: '2026-12-06T00:00:00.000Z',
    cancelReason: null,
    cancelledAt: null,
    totalAmount: 120000,
    pembeliNama: 'Sari',
    ringkasanBuku: 'Buku A ×1',
    createdAt: '2026-12-01T03:00:00.000Z',
  }

  it('hanya memuat pesanan yang benar-benar menunggu keputusan admin', () => {
    expect(perluTindakanPesanan(dasar)).toBe(true)
    expect(
      perluTindakanPesanan({
        ...dasar,
        orderStatus: 'MENUNGGU_DIAMBIL',
        paymentProofStatus: 'TERVERIFIKASI',
        pickupStatus: 'DISETUJUI',
      })
    ).toBe(false)
    expect(
      perluTindakanPesanan({ ...dasar, orderStatus: 'SELESAI', pickupStatus: 'DISETUJUI' })
    ).toBe(false)
  })

  it('mengurutkan dari yang terbaru dan membatasi lima baris', () => {
    const daftar = Array.from({ length: 8 }, (_, i) => ({
      ...dasar,
      id: `order-${i + 1}`,
      orderNumber: `AKR-00${i + 1}`,
      createdAt: `2026-12-0${i + 1}T03:00:00.000Z`,
    }))
    const pratinjau = susunPratinjauPerluTindakan(daftar)
    expect(pratinjau).toHaveLength(BATAS_PRATINJAU_DASHBOARD)
    expect(pratinjau[0].id).toBe('order-8')
    expect(pratinjau[4].id).toBe('order-4')
    expect(hitungJumlahPerluTindakan(daftar)).toBe(8)
  })

  it('memberi label aksi sesuai keputusan yang paling mendesak', () => {
    expect(
      labelAksiPerluTindakan({ perluBayar: true, perluJadwal: true, perluPembatalan: true })
    ).toBe('Keputusan Batal')
    expect(labelAksiPerluTindakan({ perluBayar: true, perluJadwal: false, perluPembatalan: false })).toBe(
      'Verifikasi Bayar'
    )
    expect(labelAksiPerluTindakan({ perluBayar: false, perluJadwal: true, perluPembatalan: false })).toBe(
      'Konfirmasi Jadwal'
    )
  })

  it('menghitung pesanan siap diambil dari status bayar dan jadwal', () => {
    expect(
      hitungJumlahSiapDiambil([
        {
          ...dasar,
          orderStatus: 'MENUNGGU_DIAMBIL',
          paymentProofStatus: 'TERVERIFIKASI',
          pickupStatus: 'DISETUJUI',
        },
        { ...dasar, id: 'order-2' },
      ])
    ).toBe(1)
  })

  it('memakai rentang hari WIB (UTC+7) untuk pemasukan hari ini', () => {
    const { mulai, sampai } = rentangHariIniWIB(new Date('2026-12-14T18:30:00.000Z'))
    // 18.30 UTC = 01.30 WIB tanggal 15 → hari berjalan 15 Desember WIB.
    expect(mulai.toISOString()).toBe('2026-12-14T17:00:00.000Z')
    expect(sampai.toISOString()).toBe('2026-12-15T17:00:00.000Z')
  })
})

describe('Dashboard Admin — format jadwal ambil', () => {
  it('membaca ISO lengkap dari API tanpa Invalid Date', () => {
    const hasil = formatJadwalPengambilanWIB('2026-12-20T02:00:00.000Z')
    expect(hasil).toContain('Minggu')
    expect(hasil).toContain('20')
    expect(hasil).toContain('Desember')
    expect(hasil).toContain('2026')
    expect(hasil).not.toContain('Invalid')
  })

  it('menerima tanggal polos YYYY-MM-DD', () => {
    expect(formatJadwalPengambilanWIB('2026-12-20')).toContain('20 Desember 2026')
  })

  it('mengembalikan - untuk jadwal kosong atau tidak valid', () => {
    expect(formatJadwalPengambilanWIB(null)).toBe('-')
    expect(formatJadwalPengambilanWIB(undefined)).toBe('-')
    expect(formatJadwalPengambilanWIB('')).toBe('-')
    expect(formatJadwalPengambilanWIB('bukan-tanggal')).toBe('-')
  })
})

describe('Dashboard Admin — daftar stok menipis', () => {
  it('menyaring judul berstok ≤ ambang lalu mengurutkan dari paling sedikit', () => {
    const daftar = susunDaftarStokMenipis([
      { id: 'b1', code: 'BK-1', title: 'Buku Satu', status: 'TERSEDIA', stockTotal: 9, stockReserved: 5 },
      { id: 'b2', code: 'BK-2', title: 'Buku Dua', status: 'TERSEDIA', stockTotal: 1, stockReserved: 0 },
      { id: 'b3', code: 'BK-3', title: 'Buku Habis', status: 'TERSEDIA', stockTotal: 2, stockReserved: 2 },
      { id: 'b4', code: 'BK-4', title: 'Buku Aman', status: 'TERSEDIA', stockTotal: 20, stockReserved: 1 },
      { id: 'b5', code: 'BK-5', title: 'Buku Nonaktif', status: 'NONAKTIF', stockTotal: 1, stockReserved: 0 },
    ])
    expect(daftar.map((buku) => buku.id)).toEqual(['b2', 'b1'])
    expect(daftar[1].sisa).toBe(4)
    expect(JSON.stringify(daftar)).not.toContain('costPrice')
  })

  it('membatasi pratinjau stok menjadi lima judul', () => {
    const daftar = Array.from({ length: 7 }, (_, i) => ({
      id: `b${i}`,
      code: `BK-${i}`,
      title: `Buku ${i}`,
      status: 'TERSEDIA',
      stockTotal: i + 1,
      stockReserved: 0,
    }))
    expect(susunDaftarStokMenipis(daftar)).toHaveLength(BATAS_PRATINJAU_DASHBOARD)
  })
})
