'use client'

// src/app/admin/laporan/page.tsx
// Dashboard laporan keuangan khusus Admin Utama (FR-REP-001).
// GR-02/GR-03: akses divalidasi server; halaman ini tidak merender rincian laba,
// modal, atau refund. Penyaringan payload dilakukan di src/lib/laporanTampilan.ts.
// Tahap 14 lanjutan: periode Mingguan/Bulanan, panel statistik (tren Online vs Offline +
// Top 5 buku), dan riwayat transaksi dipaginasi 20 per halaman.

import { useCallback, useEffect, useState } from 'react'
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  Modal,
  NoticeBox,
  Page,
  PageHeader,
  Section,
} from '@/components/ui'
import { PilihPembeli } from '@/components/admin/PilihPembeli'
import { PilihBukuCombobox } from '@/components/PilihBukuCombobox'
import { hitungDiskonTransaksi, labelPersenDiskon } from '@/lib/diskon'
import {
  EVENT_PENJUALAN_BERUBAH,
  bukaModalCatatPenjualan,
} from '@/lib/modalPenjualanKlien'
import {
  formatRupiahPenjualan as rupiahPenjualan,
  hargaAwalPenjualan,
  labelPendekSaluranPenjualan,
  labelSaluranPenjualan,
  normalisasiFilterSaluran,
  normalisasiSaluranPenjualan,
  OPSI_PERIODE_LAPORAN,
  PERIODE_DEFAULT_LAPORAN,
  saringBukuFormPenjualan,
  saringRiwayatPenjualan,
  teksHargaKatalog,
  totalPemasukanPenjualan,
  type BukuFormPenjualan,
  type FilterSaluranRiwayat,
  type PembeliRingkas,
  type SaluranPenjualan,
} from '@/lib/penjualanOffline'
import {
  infoKanalRiwayat,
  saringLaporanUntukTampilan,
  type LaporanTampilan,
  type TitikStatistikTampilan,
} from '@/lib/laporanTampilan'
import {
  KELAS_KEPALA_TABEL_MENEMPEL,
  KELAS_WADAH_TABEL_GULIR,
} from '@/lib/tabelAdmin'

const rupiah = (nilai: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(nilai || 0)

const tanggal = (nilai: string) =>
  new Date(nilai).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  })

function tanggalWIBHariIni() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
}

function BarisRingkasan({ judul, nilai }: { judul: string; nilai: string }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: '1rem',
        borderBottom: '1px solid var(--border-subtle)',
        paddingBottom: '0.4rem',
      }}
    >
      <span>{judul}</span>
      <strong style={{ whiteSpace: 'nowrap' }}>{nilai}</strong>
    </div>
  )
}

/** Tren pemasukan Online vs Offline per titik periode (hari/bulan). */
function GrafikTren({ titik }: { titik: TitikStatistikTampilan[] }) {
  const maks = Math.max(1, ...titik.map((t) => Math.max(t.online, t.offline)))

  if (titik.length === 0) {
    return <NoticeBox variant="muted">Belum ada data untuk digambarkan.</NoticeBox>
  }

  // Tinggi batang minimal untuk nilai > 0; nilai Rp 0 tetap punya garis dasar
  // tipis (placeholder) agar kedua slot Online (kiri) & Offline (kanan) selalu ada.
  const tinggiBatang = (nilai: number) =>
    nilai > 0 ? `${Math.max(4, (nilai / maks) * 100)}%` : '2px'

  return (
    <div className="w-full min-w-0 max-w-full">
      <div className="flex items-end gap-1 overflow-x-auto pb-1">
        {titik.map((t, indeks) => {
          const total = t.online + t.offline
          return (
            <div
              key={`${t.label}-${indeks}`}
              className="flex min-w-[24px] flex-1 flex-col items-center gap-1"
              title={`${t.label} — Online ${rupiah(t.online)}, Offline ${rupiah(t.offline)}`}
            >
              <div className="flex h-36 w-full items-end justify-center gap-[3px] border-b border-[var(--border-subtle)] px-[2px]">
                <div
                  role="img"
                  aria-label={`Online ${t.label}: ${rupiah(t.online)}`}
                  data-slot="bar-online"
                  className="w-1/2 rounded-t"
                  style={{
                    height: tinggiBatang(t.online),
                    minHeight: t.online > 0 ? 3 : 2,
                    backgroundColor: '#3B82F6',
                    opacity: t.online > 0 ? 1 : 0.35,
                  }}
                />
                <div
                  role="img"
                  aria-label={`Offline ${t.label}: ${rupiah(t.offline)}`}
                  data-slot="bar-offline"
                  className="w-1/2 rounded-t"
                  style={{
                    height: tinggiBatang(t.offline),
                    minHeight: t.offline > 0 ? 3 : 2,
                    backgroundColor: '#F97316',
                    opacity: t.offline > 0 ? 1 : 0.35,
                  }}
                />
              </div>
              <span className="whitespace-nowrap text-[9px] font-medium text-[var(--text-secondary)]">
                {t.label}
              </span>
              <span className="text-[9px] text-[var(--text-muted)]">
                {rupiah(total)}
              </span>
            </div>
          )
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-[11px] font-medium text-[var(--text-primary)]">
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-3 w-3 rounded-sm"
            style={{ backgroundColor: '#3B82F6' }}
          />{' '}
          Online (kiri)
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-3 w-3 rounded-sm"
            style={{ backgroundColor: '#F97316' }}
          />{' '}
          Offline (kanan)
        </span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Riwayat Penjualan (pindahan dari halaman Catat Penjualan) — data & tipe.
// ---------------------------------------------------------------------------

type ItemPenjualan = {
  id: string
  /** null = buku sudah dihapus dari database; '' = item manual non-katalog. */
  bookId: string | null
  quantity: number
  actualSellingPrice: number
  snapshotTitle: string
  subtotal: number
  hargaNormal?: number | null
  nominalDiskon?: number | null
  hargaFinal?: number | null
}

type Penjualan = {
  id: string
  soldAt: string
  status: string
  saluran?: string | null
  catatan: string | null
  buyerUserId?: string | null
  pembeli?: PembeliRingkas | null
  pendapatan: number
  unit: number
  items: ItemPenjualan[]
  labaHistoris?: number
  diskonTipe?: string | null
  diskonNilai?: number | null
  totalSebelumDiskon?: number | null
  nominalDiskonTransaksi?: number | null
  totalAkhir?: number | null
}

type BarisEditTransaksi = {
  kunci: string
  /** null untuk item baru yang belum tersimpan. */
  itemId: string | null
  /** null = buku sudah dihapus dari database; '' = manual non-katalog. */
  bookId: string | null
  modeManual: boolean
  judul: string
  kuantitas: string
  harga: string
}

type FormEditTransaksi = {
  sale: Penjualan
  saluran: SaluranPenjualan
  items: BarisEditTransaksi[]
  diskonTipe: string
  diskonNilai: string
  catatan: string
  pembeli: PembeliRingkas | null
  kataSandi: string
}

type RingkasanPemasukan = {
  semua: number
  offline: number
  online: number
}

type Koreksi = {
  id: string
  offlineSaleId: string
  offlineSaleItemId: string
  pengajuId: string
  peranPengaju: string
  hargaLama: number
  hargaBaru: number
  alasan: string
  status: string
  createdAt: string
}

type Detail = {
  penjualan: {
    id: string
    soldAt: string
    status: string
    saluran?: string | null
    catatan: string | null
    pembeli?: PembeliRingkas | null
  }
  items: ItemPenjualan[]
  koreksi: Koreksi[]
  hakAkses: { bisaMengusulkan: boolean; bisaMemutuskan: boolean }
}

const kunciBaru = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `offline-${Date.now()}-${Math.random().toString(36).slice(2)}`

export default function HalamanLaporanKeuangan() {
  const [diizinkan, setDiizinkan] = useState<boolean | null>(null)
  const [jenis, setJenis] = useState<string>(PERIODE_DEFAULT_LAPORAN)
  const [tanggalFilter, setTanggalFilter] = useState('')
  const [halaman, setHalaman] = useState(1)
  const [laporan, setLaporan] = useState<LaporanTampilan | null>(null)
  const [pesan, setPesan] = useState<{ jenis: 'error' | 'info'; teks: string } | null>(null)
  const [sedangMemuat, setSedangMemuat] = useState(true)

  // Riwayat Penjualan gabungan Offline/Online (pindahan halaman Catat Penjualan).
  const [peran, setPeran] = useState<string | null>(null)
  const [daftarPenjualan, setDaftarPenjualan] = useState<Penjualan[]>([])
  const [daftarBukuPenjualan, setDaftarBukuPenjualan] = useState<BukuFormPenjualan[]>([])
  const [filterSaluran, setFilterSaluran] = useState<FilterSaluranRiwayat>('SEMUA')
  const [ringkasanPemasukan, setRingkasanPemasukan] = useState<RingkasanPemasukan | null>(null)
  const [riwayatTransaksiTerbuka, setRiwayatTransaksiTerbuka] = useState(false)
  const [bisaLihatKeuangan, setBisaLihatKeuangan] = useState(false)
  const [sedangMemuatRiwayat, setSedangMemuatRiwayat] = useState(true)
  const [galatRiwayat, setGalatRiwayat] = useState<string | null>(null)
  const [terpilih, setTerpilih] = useState<string | null>(null)
  const [detail, setDetail] = useState<Detail | null>(null)
  const [koreksiMenunggu, setKoreksiMenunggu] = useState<Koreksi[]>([])
  const [itemKoreksiId, setItemKoreksiId] = useState('')
  const [hargaKoreksi, setHargaKoreksi] = useState('')
  const [alasanUsul, setAlasanUsul] = useState('')
  const [alasanKeputusan, setAlasanKeputusan] = useState('')
  const [edit, setEdit] = useState<FormEditTransaksi | null>(null)
  const [galatEdit, setGalatEdit] = useState<string | null>(null)
  const [sedangMemproses, setSedangMemproses] = useState(false)
  const [sesiBerakhir, setSesiBerakhir] = useState(false)
  const [tabTopPembeli, setTabTopPembeli] = useState<'jumlah' | 'nominal'>('jumlah')

  function galatDariRespons(res: Response, isi: any, cadangan: string): string {
    if (res.status === 401) {
      setSesiBerakhir(true)
      return 'Sesi Anda telah berakhir. Silakan masuk kembali untuk melanjutkan.'
    }
    return isi?.error || cadangan
  }

  async function masukKembali() {
    try {
      await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      })
    } catch {
      // abaikan; cookie tetap dibersihkan saat pengguna masuk ulang
    }
    window.location.href = '/?auth=masuk&redirect=%2Fadmin%2Flaporan'
  }

  useEffect(() => {
    let aktif = true
    async function muat() {
      try {
        const res = await fetch('/api/auth', { cache: 'no-store' })
        const isi = await res.json()
        if (!aktif) return
        const peranPengguna = String(isi?.user?.role || '')
        setPeran(peranPengguna)
        setDiizinkan(peranPengguna === 'ADMIN_UTAMA')
        const hariIni = tanggalWIBHariIni()
        setTanggalFilter(hariIni)
      } catch {
        if (aktif) setDiizinkan(false)
      }
    }
    muat()
    return () => {
      aktif = false
    }
  }, [])

  const muatLaporan = useCallback(async () => {
    if (!diizinkan) return
    setSedangMemuat(true)
    setPesan(null)
    try {
      const parameter = new URLSearchParams({ jenis })
      if (tanggalFilter) parameter.set('tanggal', tanggalFilter)
      parameter.set('halaman', String(Math.max(1, halaman)))
      const res = await fetch(`/api/admin/laporan?${parameter.toString()}`, {
        cache: 'no-store',
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(galatDariRespons(res, isi, 'Gagal memuat laporan keuangan'))
      setSesiBerakhir(false)
      setLaporan(saringLaporanUntukTampilan(isi))
    } catch (error: any) {
      setLaporan(null)
      setPesan({ jenis: 'error', teks: error?.message || 'Gagal memuat laporan keuangan' })
    } finally {
      setSedangMemuat(false)
    }
  }, [diizinkan, jenis, tanggalFilter, halaman])

  useEffect(() => {
    if (diizinkan) void muatLaporan()
    else if (diizinkan === false) setSedangMemuat(false)
  }, [diizinkan, muatLaporan])

  // Muat seluruh riwayat penjualan (Offline + Online) untuk Admin Utama.
  const muatRiwayat = useCallback(async () => {
    if (!diizinkan) return
    setSedangMemuatRiwayat(true)
    setGalatRiwayat(null)
    try {
      const res = await fetch('/api/admin/penjualan-offline', { cache: 'no-store' })
      const isi = await res.json()
      if (!res.ok) throw new Error(galatDariRespons(res, isi, 'Gagal memuat riwayat penjualan'))
      setDaftarPenjualan(Array.isArray(isi.daftar) ? isi.daftar : [])
      setDaftarBukuPenjualan(saringBukuFormPenjualan(isi.daftarBuku))
      setKoreksiMenunggu(Array.isArray(isi.koreksiMenunggu) ? isi.koreksiMenunggu : [])
      setBisaLihatKeuangan(Boolean(isi?.hakAkses?.bisaLihatKeuangan))
      setRingkasanPemasukan(isi?.ringkasanPemasukan || null)
    } catch (error: any) {
      setDaftarPenjualan([])
      setGalatRiwayat(error?.message || 'Gagal memuat riwayat penjualan')
    } finally {
      setSedangMemuatRiwayat(false)
    }
  }, [diizinkan])

  useEffect(() => {
    if (diizinkan) void muatRiwayat()
    else if (diizinkan === false) setSedangMemuatRiwayat(false)
  }, [diizinkan, muatRiwayat])

  // Penjualan baru dari modal global atau perubahan data menyegarkan laporan.
  useEffect(() => {
    if (!diizinkan) return
    function segarkan() {
      void muatLaporan()
      void muatRiwayat()
    }
    window.addEventListener(EVENT_PENJUALAN_BERUBAH, segarkan)
    return () => window.removeEventListener(EVENT_PENJUALAN_BERUBAH, segarkan)
  }, [diizinkan, muatLaporan, muatRiwayat])

  const muatDetail = useCallback(async (id: string) => {
    setSedangMemproses(true)
    setGalatRiwayat(null)
    try {
      const res = await fetch(`/api/admin/penjualan-offline/${encodeURIComponent(id)}`, {
        cache: 'no-store',
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(galatDariRespons(res, isi, 'Gagal memuat detail penjualan'))
      setDetail(isi as Detail)
      setTerpilih(id)
      setItemKoreksiId(isi?.items?.[0]?.id || '')
      setHargaKoreksi(String(isi?.items?.[0]?.actualSellingPrice || ''))
      setAlasanUsul('')
    } catch (error: any) {
      setGalatRiwayat(error?.message || 'Gagal memuat detail penjualan')
    } finally {
      setSedangMemproses(false)
    }
  }, [])

  async function kirimKoreksi(
    action: 'USUL_KOREKSI' | 'SETUJUI_KOREKSI' | 'TOLAK_KOREKSI',
    koreksiId?: string,
    saleIdParam?: string
  ) {
    const target = saleIdParam || terpilih
    if (!target) return
    setSedangMemproses(true)
    setGalatRiwayat(null)
    try {
      const res = await fetch(`/api/admin/penjualan-offline/${encodeURIComponent(target)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          itemId: action === 'USUL_KOREKSI' ? itemKoreksiId : undefined,
          koreksiId,
          hargaBaru: action === 'USUL_KOREKSI' ? Number(hargaKoreksi) : undefined,
          alasan: action === 'USUL_KOREKSI' ? alasanUsul : alasanKeputusan,
        }),
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(galatDariRespons(res, isi, 'Koreksi gagal diproses'))
      setPesan({ jenis: 'info', teks: isi.pesan || 'Koreksi berhasil diproses.' })
      setAlasanUsul('')
      setAlasanKeputusan('')
      await Promise.all([muatRiwayat(), muatDetail(target)])
    } catch (error: any) {
      setGalatRiwayat(error?.message || 'Koreksi gagal diproses')
    } finally {
      setSedangMemproses(false)
    }
  }

  function barisEditBaru(): BarisEditTransaksi {
    return {
      kunci: kunciBaru(),
      itemId: null,
      bookId: '',
      modeManual: false,
      judul: '',
      kuantitas: '1',
      harga: '',
    }
  }

  function ubahBarisEdit(kunci: string, patch: Partial<BarisEditTransaksi>) {
    setEdit((sebelum) =>
      sebelum
        ? {
            ...sebelum,
            items: sebelum.items.map((baris) =>
              baris.kunci === kunci ? { ...baris, ...patch } : baris
            ),
          }
        : sebelum
    )
  }

  function tambahBarisEdit() {
    setEdit((sebelum) =>
      sebelum ? { ...sebelum, items: [...sebelum.items, barisEditBaru()] } : sebelum
    )
  }

  function hapusBarisEdit(kunci: string) {
    setEdit((sebelum) => {
      if (!sebelum || sebelum.items.length <= 1) return sebelum
      return { ...sebelum, items: sebelum.items.filter((baris) => baris.kunci !== kunci) }
    })
  }

  function bukaEditTransaksi(sale: Penjualan) {
    if (sale.items.length === 0) return
    setGalatEdit(null)
    // Data historis PERSEN tetap bisa diedit: dikonversi ke nominal setara.
    const diskonPersen = String(sale.diskonTipe || '').toUpperCase() === 'PERSEN'
    const nominalPersen = diskonPersen
      ? hitungDiskonTransaksi(
          Number(sale.totalSebelumDiskon ?? sale.pendapatan ?? 0),
          'PERSEN',
          Number(sale.diskonNilai || 0)
        ).nominalDiskon
      : 0
    setEdit({
      sale,
      saluran: normalisasiSaluranPenjualan(sale.saluran) ?? 'OFFLINE',
      items: sale.items.map((item) => {
        const bookId =
          item.bookId === null || item.bookId === undefined ? null : item.bookId
        return {
          kunci: kunciBaru(),
          itemId: item.id,
          bookId,
          modeManual: !bookId,
          judul: item.snapshotTitle || '',
          kuantitas: String(item.quantity),
          harga: String(item.actualSellingPrice),
        }
      }),
      diskonTipe:
        String(sale.diskonTipe || '').toUpperCase() === 'NOMINAL'
          ? 'NOMINAL'
          : diskonPersen && nominalPersen > 0
            ? 'NOMINAL'
            : '',
      diskonNilai: diskonPersen
        ? String(nominalPersen)
        : String(sale.diskonNilai ?? 0),
      catatan: sale.catatan || '',
      pembeli: sale.pembeli ?? null,
      kataSandi: '',
    })
  }

  async function simpanEditTransaksi() {
    if (!edit) return
    setGalatEdit(null)
    if (edit.items.length === 0) {
      setGalatEdit('Minimal satu item penjualan wajib diisi')
      return
    }

    const itemsPayload: Array<{
      itemId?: string
      bookId: string
      manualTitle?: string
      quantity: number
      actualSellingPrice: number
    }> = []

    for (let i = 0; i < edit.items.length; i++) {
      const baris = edit.items[i]
      const nomor = i + 1
      const kuantitas = Number(baris.kuantitas)
      const harga = Number(baris.harga)
      if (!Number.isInteger(kuantitas) || kuantitas < 1) {
        setGalatEdit(`Item #${nomor}: kuantitas harus bilangan bulat minimal 1`)
        return
      }
      if (!Number.isFinite(harga) || !Number.isInteger(harga) || harga <= 0) {
        setGalatEdit(
          `Item #${nomor}: harga jual aktual per unit harus bilangan bulat lebih dari 0`
        )
        return
      }
      if (baris.modeManual) {
        const judul = baris.judul.trim()
        if (judul.length < 2) {
          setGalatEdit(`Item #${nomor}: judul buku manual wajib diisi minimal 2 karakter`)
          return
        }
        itemsPayload.push({
          ...(baris.itemId ? { itemId: baris.itemId } : {}),
          bookId: '',
          manualTitle: judul,
          quantity: kuantitas,
          actualSellingPrice: harga,
        })
      } else {
        const bookId = String(baris.bookId || '').trim()
        if (!bookId) {
          setGalatEdit(`Item #${nomor}: pilih judul buku terlebih dahulu`)
          return
        }
        itemsPayload.push({
          ...(baris.itemId ? { itemId: baris.itemId } : {}),
          bookId,
          quantity: kuantitas,
          actualSellingPrice: harga,
        })
      }
    }

    if (!edit.kataSandi.trim()) {
      setGalatEdit('Kata Sandi Admin Utama wajib diisi')
      return
    }
    setSedangMemproses(true)
    try {
      const idSale = edit.sale.id
      const res = await fetch(`/api/admin/penjualan-offline/${encodeURIComponent(idSale)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminPassword: edit.kataSandi,
          saluran: edit.saluran,
          items: itemsPayload,
          diskonTipe: edit.diskonTipe || null,
          diskonNilai: edit.diskonTipe ? Number(edit.diskonNilai || 0) : 0,
          catatan: edit.catatan,
          buyerUserId: edit.pembeli?.id || null,
        }),
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(galatDariRespons(res, isi, 'Gagal mengedit transaksi'))
      setEdit(null)
      await Promise.all([muatRiwayat(), muatLaporan()])
      if (terpilih === idSale) await muatDetail(idSale)
      setPesan({
        jenis: 'info',
        teks: isi.pesan || 'Transaksi penjualan berhasil diperbarui.',
      })
    } catch (error: any) {
      setGalatEdit(error?.message || 'Gagal mengedit transaksi')
    } finally {
      setSedangMemproses(false)
    }
  }

  const daftarTampil = saringRiwayatPenjualan(daftarPenjualan, filterSaluran)
  const totalTampil = ringkasanPemasukan
    ? filterSaluran === 'OFFLINE'
      ? ringkasanPemasukan.offline
      : filterSaluran === 'ONLINE'
        ? ringkasanPemasukan.online
        : ringkasanPemasukan.semua
    : totalPemasukanPenjualan(daftarTampil)

  // Pratinjau total edit mengikuti seluruh item transaksi.
  const editSubtotal = edit
    ? edit.items.reduce(
        (jumlah, baris) =>
          jumlah +
          Math.max(1, Number(baris.kuantitas || 1)) * Number(baris.harga || 0),
        0
      )
    : 0
  const editPratinjauDiskon = edit
    ? hitungDiskonTransaksi(editSubtotal, edit.diskonTipe || null, Number(edit.diskonNilai || 0))
    : null

  function gantiJenis(nilai: string) {
    // Nilai tak dikenal jatuh ke default (Mingguan).
    const valid = OPSI_PERIODE_LAPORAN.some((opsi) => opsi.value === nilai)
    const terpilih = valid ? nilai : PERIODE_DEFAULT_LAPORAN
    setJenis(terpilih)
    setHalaman(1)
    const hariIni = tanggalWIBHariIni()
    if (terpilih === 'mingguan') setTanggalFilter(hariIni)
    if (terpilih === 'bulanan') setTanggalFilter(hariIni.slice(0, 7))
  }

  function terapkanFilter() {
    setHalaman(1)
    void muatLaporan()
  }

  function gantiHalaman(target: number) {
    const batas = laporan?.riwayatHalaman.totalHalaman ?? 1
    setHalaman(Math.min(Math.max(1, target), Math.max(1, batas)))
  }

  if (diizinkan === false) {
    return (
      <Page>
        <Section>
          <AlertBanner
            type="error"
            title="Akses ditolak"
            description="Laporan keuangan hanya tersedia untuk Admin Utama."
          />
        </Section>
      </Page>
    )
  }

  const daftarTopPembeli = laporan
    ? tabTopPembeli === 'jumlah'
      ? laporan.statistik.topPembeli.berdasarkanJumlah
      : laporan.statistik.topPembeli.berdasarkanNominal
    : []

  const pakaiTanggal = jenis === 'mingguan'
  const infoHalaman = laporan?.riwayatHalaman
  const petunjukPeriode =
    jenis === 'mingguan'
      ? 'Rentang Senin–Minggu dihitung dari tanggal yang dipilih.'
      : 'Ringkasan seluruh hari pada bulan yang dipilih (WIB).'

  return (
    <Page>
      <PageHeader
        title="Laporan Keuangan"
        notice="Ringkasan mingguan atau bulanan dalam zona waktu WIB (Asia/Jakarta). Pemasukan berasal dari pembayaran terverifikasi; penjualan dihitung saat buku diserahkan atau penjualan offline dicatat."
        noticeVariant="muted"
      />

      {sesiBerakhir && (
        <Section>
          <AlertBanner
            type="error"
            title="Sesi berakhir"
            description="Sesi Anda telah berakhir atau dicabut. Masuk kembali untuk melanjutkan mengelola laporan."
          />
          <div className="mt-3">
            <Button onClick={() => void masukKembali()}>Masuk Kembali</Button>
          </div>
        </Section>
      )}

      {pesan && (
        <Section>
          <AlertBanner type={pesan.jenis} title="Informasi" description={pesan.teks} />
        </Section>
      )}

      <Section title="Filter & Tampilkan Laporan">
        <Card>
          <CardContent style={{ display: 'grid', gap: '0.5rem' }}>
            {/* Grid tiga kolom dengan alignment atas yang sama. Teks bantuan
                diletakkan di slot tetap di bawah grid agar tinggi kolom tidak
                berubah saat periode diganti (tidak ada tombol naik-turun). */}
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end">
              <Input
                as="select"
                label="Periode"
                value={jenis}
                onChange={(e) => gantiJenis(e.target.value)}
                options={OPSI_PERIODE_LAPORAN.map((opsi) => ({
                  value: opsi.value,
                  label: opsi.label,
                }))}
              />
              <Input
                type={pakaiTanggal ? 'date' : 'month'}
                label={
                  jenis === 'mingguan'
                    ? 'Tanggal dalam minggu'
                    : 'Bulan'
                }
                value={tanggalFilter}
                onChange={(e) => setTanggalFilter(e.target.value)}
              />
              <Button
                onClick={terapkanFilter}
                isLoading={sedangMemuat}
                className="h-[38px] w-full md:w-auto"
              >
                Tampilkan Laporan
              </Button>
            </div>
            <p
              className="m-0 min-h-5 text-xs leading-5 text-[var(--text-secondary)]"
              aria-live="polite"
            >
              {petunjukPeriode}
            </p>
          </CardContent>
        </Card>
      </Section>

      {laporan && (
        <Section title="Ringkasan & Riwayat Transaksi">
          <>
            <div
              style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem' }}
            >
              <Badge variant="info">Periode {laporan.periode.label}</Badge>
              <Badge variant="neutral">Zona Waktu {laporan.periode.zonaWaktu}</Badge>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))',
                gap: '1rem',
              }}
            >
              <Card>
                <CardHeader>
                  <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '1.05rem' }}>
                    Ringkasan Penjualan
                  </h2>
                </CardHeader>
                <CardContent
                  style={{ display: 'grid', gap: '0.55rem', color: 'var(--text-secondary)' }}
                >
                  <BarisRingkasan
                    judul="Total Pemasukan"
                    nilai={rupiah(laporan.ringkasan.pembayaranTerverifikasi)}
                  />
                  <BarisRingkasan
                    judul="Penjualan Online"
                    nilai={rupiah(laporan.ringkasan.penjualanOnline)}
                  />
                  <BarisRingkasan
                    judul="Penjualan Offline"
                    nilai={rupiah(laporan.ringkasan.penjualanOffline)}
                  />
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setRiwayatTransaksiTerbuka(true)}
                      className="h-[36px] px-3 text-xs"
                    >
                      Lihat Riwayat Transaksi
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '1.05rem' }}>
                    Ringkasan Transaksi &amp; Buku
                  </h2>
                </CardHeader>
                <CardContent
                  style={{ display: 'grid', gap: '0.55rem', color: 'var(--text-secondary)' }}
                >
                  <BarisRingkasan
                    judul="Total Buku Terjual"
                    nilai={`${laporan.ringkasan.totalUnit} unit`}
                  />
                  <BarisRingkasan
                    judul="Jumlah Transaksi Online"
                    nilai={`${laporan.ringkasan.jumlahOrderSelesai} transaksi`}
                  />
                  <BarisRingkasan
                    judul="Jumlah Transaksi Offline"
                    nilai={`${laporan.ringkasan.jumlahPenjualanOffline} transaksi`}
                  />
                  <BarisRingkasan
                    judul="Pesanan Dibatalkan"
                    nilai={`${laporan.ringkasan.pembatalan} pesanan`}
                  />
                  <BarisRingkasan
                    judul="Nominal Pembatalan"
                    nilai={rupiah(laporan.ringkasan.nominalPembatalan)}
                  />
                </CardContent>
              </Card>
            </div>

            <div className="mt-4 grid min-w-0 gap-4">
              <Card className="min-w-0 overflow-hidden">
                <CardHeader>
                  <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                    Tren Pemasukan Online vs Offline
                  </h2>
                </CardHeader>
                <CardContent className="min-w-0">
                  <GrafikTren titik={laporan.statistik.titik} />
                  <div
                    style={{
                      display: 'flex',
                      gap: '1rem',
                      marginTop: '0.9rem',
                      fontSize: '0.85rem',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span>
                      Online: <strong>{rupiah(laporan.statistik.saluran.online)}</strong>
                    </span>
                    <span>
                      Offline: <strong>{rupiah(laporan.statistik.saluran.offline)}</strong>
                    </span>
                  </div>
                </CardContent>
              </Card>

              <div className="grid min-w-0 gap-4 lg:grid-cols-2">
              <Card className="min-w-0 overflow-hidden">
                <CardHeader>
                  <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                    Top 5 Buku Terlaris
                  </h2>
                </CardHeader>
                <CardContent style={{ display: 'grid', gap: '0.5rem' }}>
                  {laporan.statistik.topBuku.length === 0 ? (
                    <NoticeBox variant="muted">Belum ada buku terjual pada periode ini.</NoticeBox>
                  ) : (
                    laporan.statistik.topBuku.map((buku, indeks) => (
                      <div
                        key={`${buku.judul}-${indeks}`}
                        style={{
                          display: 'flex',
                          gap: '0.6rem',
                          alignItems: 'center',
                          borderBottom: '1px solid var(--border-subtle)',
                          paddingBottom: '0.45rem',
                        }}
                      >
                        <span
                          style={{
                            flexShrink: 0,
                            width: '1.4rem',
                            height: '1.4rem',
                            borderRadius: '9999px',
                            display: 'grid',
                            placeItems: 'center',
                            background: 'var(--bg-surface-muted)',
                            color: 'var(--accent-primary)',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                          }}
                        >
                          {indeks + 1}
                        </span>
                        <span style={{ minWidth: 0, flex: 1 }}>
                          <span
                            style={{
                              display: 'block',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              color: 'var(--text-primary)',
                              fontSize: '0.9rem',
                              fontWeight: 600,
                            }}
                          >
                            {buku.judul}
                          </span>
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            {buku.kode ? `${buku.kode} · ` : ''}
                            {buku.unit} unit
                          </span>
                        </span>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card className="min-w-0 overflow-hidden">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                      Top Pembeli
                    </h2>
                    <div
                      role="group"
                      aria-label="Urutan Top Pembeli"
                      className="flex flex-wrap items-center gap-1"
                    >
                      <Button
                        variant={tabTopPembeli === 'jumlah' ? 'primary' : 'secondary'}
                        aria-pressed={tabTopPembeli === 'jumlah'}
                        onClick={() => setTabTopPembeli('jumlah')}
                        className="px-2.5 py-1 text-[11px]"
                      >
                        Berdasarkan Jumlah
                      </Button>
                      <Button
                        variant={tabTopPembeli === 'nominal' ? 'primary' : 'secondary'}
                        aria-pressed={tabTopPembeli === 'nominal'}
                        onClick={() => setTabTopPembeli('nominal')}
                        className="px-2.5 py-1 text-[11px]"
                      >
                        Berdasarkan Nominal
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent style={{ display: 'grid', gap: '0.5rem' }}>
                  {daftarTopPembeli.length === 0 ? (
                    <NoticeBox variant="muted">
                      Belum ada pembelian dari pembeli terdaftar pada periode ini.
                    </NoticeBox>
                  ) : (
                    daftarTopPembeli.map((pembeli, indeks) => (
                      <div
                        key={pembeli.pembeliId}
                        style={{
                          display: 'flex',
                          gap: '0.6rem',
                          alignItems: 'center',
                          borderBottom: '1px solid var(--border-subtle)',
                          paddingBottom: '0.45rem',
                        }}
                      >
                        <span
                          style={{
                            flexShrink: 0,
                            width: '1.4rem',
                            height: '1.4rem',
                            borderRadius: '9999px',
                            display: 'grid',
                            placeItems: 'center',
                            background: 'var(--bg-surface-muted)',
                            color: 'var(--accent-primary)',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                          }}
                        >
                          {indeks + 1}
                        </span>
                        <span style={{ minWidth: 0, flex: 1 }}>
                          <span
                            style={{
                              display: 'block',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              color: 'var(--text-primary)',
                              fontSize: '0.9rem',
                              fontWeight: 600,
                            }}
                          >
                            {pembeli.nama}
                          </span>
                          <span
                            style={{
                              display: 'block',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              fontSize: '0.78rem',
                              color: 'var(--text-muted)',
                            }}
                          >
                            {pembeli.email || 'Tanpa email'}
                          </span>
                        </span>
                        <span
                          style={{
                            flexShrink: 0,
                            textAlign: 'right',
                            color: 'var(--text-primary)',
                            fontSize: '0.82rem',
                            fontWeight: 600,
                          }}
                        >
                          {tabTopPembeli === 'jumlah'
                            ? `${pembeli.jumlahTransaksi} transaksi`
                            : rupiah(pembeli.totalNominal)}
                          <span
                            style={{
                              display: 'block',
                              fontSize: '0.72rem',
                              fontWeight: 400,
                              color: 'var(--text-muted)',
                            }}
                          >
                            {tabTopPembeli === 'jumlah'
                              ? `${pembeli.totalUnit} unit · ${rupiah(pembeli.totalNominal)}`
                              : `${pembeli.jumlahTransaksi} transaksi · ${pembeli.totalUnit} unit`}
                          </span>
                        </span>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
              </div>
            </div>

          </>
        </Section>
      )}

      {/* Riwayat Penjualan gabungan Offline & Online (pindahan halaman Catat
          Penjualan). Form pencatatan dibuka lewat modal global. */}
      <Section
        title="Riwayat Penjualan"
        description="Seluruh transaksi penjualan Offline (Booth CFD Klaten) dan Online yang tercatat manual."
      >
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div
                  role="group"
                  aria-label="Filter saluran penjualan"
                  className="flex flex-wrap items-center gap-2"
                >
                  {(
                    [
                      ['SEMUA', 'Semua'],
                      ['OFFLINE', 'Offline'],
                      ['ONLINE', 'Online'],
                    ] as Array<[FilterSaluranRiwayat, string]>
                  ).map(([nilai, label]) => (
                    <Button
                      key={nilai}
                      variant={filterSaluran === nilai ? 'primary' : 'secondary'}
                      aria-pressed={filterSaluran === nilai}
                      onClick={() => setFilterSaluran(normalisasiFilterSaluran(nilai))}
                      className="h-[38px] px-3 text-xs"
                    >
                      {label}
                    </Button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => void muatRiwayat()}
                    isLoading={sedangMemuatRiwayat}
                    className="h-[38px] px-3 text-xs"
                  >
                    Muat Ulang
                  </Button>
                  <Button
                    onClick={() => bukaModalCatatPenjualan()}
                    className="h-[38px] px-3 text-xs"
                  >
                    Catat Penjualan
                  </Button>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent style={{ display: 'grid', gap: '0.6rem' }}>
            <NoticeBox variant="muted" style={{ fontSize: '0.9rem' }}>
              Total pemasukan ({filterSaluran === 'SEMUA' ? 'Semua' : labelSaluranPenjualan(filterSaluran)}):{' '}
              <strong>{rupiahPenjualan(totalTampil)}</strong> · {daftarTampil.length} transaksi
            </NoticeBox>

            {galatRiwayat && (
              <AlertBanner type="error" title="Gagal memuat riwayat" description={galatRiwayat} />
            )}

            {sedangMemuatRiwayat && daftarPenjualan.length === 0 ? (
              <p className="py-4 text-center text-sm text-[var(--text-secondary)]">
                Sedang memuat riwayat penjualan...
              </p>
            ) : daftarTampil.length === 0 ? (
              <NoticeBox variant="muted">
                Belum ada penjualan {filterSaluran === 'SEMUA' ? '' : filterSaluran.toLowerCase()}{' '}
                yang tercatat.
              </NoticeBox>
            ) : (
              daftarTampil.map((s) => {
                const saluranSale = normalisasiSaluranPenjualan(s.saluran) ?? 'OFFLINE'
                const judulBuku = s.items.map((i) => i.snapshotTitle).join(', ') || 'Penjualan'
                const adaBukuDihapus = s.items.some(
                  (i) => i.bookId === null || i.bookId === undefined
                )
                const pembeliLabel = s.pembeli
                  ? `${s.pembeli.name} (${s.pembeli.email})`
                  : 'Pembeli umum'
                return (
                  <div
                    key={s.id}
                    className={[
                      'group flex min-w-0 flex-wrap items-start justify-between gap-3 rounded-xl border p-3.5 transition',
                      terpilih === s.id
                        ? 'border-[var(--accent-soft)] bg-[var(--bg-elevated)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]',
                    ].join(' ')}
                  >
                    <button
                      type="button"
                      onClick={() => void muatDetail(s.id)}
                      className="min-w-[200px] flex-1 cursor-pointer text-left"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <div className="mb-1.5 flex flex-wrap items-center gap-2">
                        <Badge variant={saluranSale === 'ONLINE' ? 'info' : 'neutral'}>
                          {labelPendekSaluranPenjualan(saluranSale)}
                        </Badge>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {tanggal(s.soldAt)} WIB
                        </span>
                      </div>
                      <div className="line-clamp-2 font-serif text-[0.95rem] font-semibold leading-snug text-[var(--text-primary)]">
                        {judulBuku}
                      </div>
                      {adaBukuDihapus && (
                        <div className="mt-1 text-[11px] font-medium text-[var(--text-muted)]">
                          Buku sudah dihapus dari database
                        </div>
                      )}
                      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs sm:max-w-md">
                        <div className="min-w-0">
                          <span className="block text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                            Jumlah
                          </span>
                          <span className="font-medium text-[var(--text-primary)]">
                            {s.unit} eksemplar
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="block text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                            Nominal
                          </span>
                          <span className="font-semibold text-[var(--text-primary)]">
                            {rupiahPenjualan(s.pendapatan)}
                          </span>
                        </div>
                        <div className="col-span-2 min-w-0">
                          <span className="block text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                            Pembeli
                          </span>
                          <span className="block truncate text-[var(--text-secondary)]">
                            {pembeliLabel}
                          </span>
                        </div>
                        {bisaLihatKeuangan && typeof s.labaHistoris === 'number' && (
                          <div className="col-span-2 min-w-0">
                            <span className="block text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                              Laba historis
                            </span>
                            <span className="font-medium text-[var(--text-secondary)]">
                              {rupiahPenjualan(s.labaHistoris)}
                            </span>
                          </div>
                        )}
                      </div>
                      {s.catatan && (
                        <p className="mt-2 line-clamp-2 text-xs text-[var(--text-secondary)]">
                          Catatan: {s.catatan}
                        </p>
                      )}
                    </button>
                    {peran === 'ADMIN_UTAMA' && (
                      <Button
                        variant="secondary"
                        onClick={() => bukaEditTransaksi(s)}
                        className="shrink-0 px-3 py-1.5 text-xs"
                      >
                        Edit
                      </Button>
                    )}
                  </div>
                )
              })
            )}

            {detail && (
              <div className="mt-2 grid gap-3 rounded-lg border border-[var(--border-subtle)] p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm text-[var(--text-primary)]">
                    Detail Penjualan &amp; Koreksi Harga
                  </strong>
                  <Badge variant="success">{detail.penjualan.status}</Badge>
                  <Badge variant="neutral">
                    {labelSaluranPenjualan(
                      normalisasiSaluranPenjualan(detail.penjualan.saluran) ?? 'OFFLINE'
                    )}
                  </Badge>
                  <span className="text-xs text-[var(--text-secondary)]">
                    Pembeli:{' '}
                    {detail.penjualan.pembeli
                      ? `${detail.penjualan.pembeli.name} (${detail.penjualan.pembeli.email})`
                      : 'Pembeli umum'}
                  </span>
                </div>
                {detail.items.map((item) => (
                  <div key={item.id} className="text-sm text-[var(--text-secondary)]">
                    {item.snapshotTitle} · {item.quantity} eksemplar ·{' '}
                    {(item.bookId === null || item.bookId === undefined) && (
                      <Badge variant="neutral" className="mr-1 rounded-full px-1.5 py-0 text-[9px]">
                        Buku sudah dihapus dari database
                      </Badge>
                    )}
                    {Number(item.nominalDiskon || 0) > 0 && (
                      <Badge variant="danger" className="mr-1 rounded-full px-1.5 py-0 text-[9px]">
                        {labelPersenDiskon({
                          hargaNormal: item.hargaNormal || item.actualSellingPrice,
                          nominalDiskon: item.nominalDiskon || 0,
                        }) ?? 'Diskon'}
                      </Badge>
                    )}
                    {rupiahPenjualan(item.actualSellingPrice)} per unit →{' '}
                    {rupiahPenjualan(item.subtotal)}
                  </div>
                ))}

                {detail.hakAkses.bisaMengusulkan && (
                  <div className="grid gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <strong className="text-sm text-[var(--text-primary)]">
                      Usul Koreksi Harga
                    </strong>
                    <Input
                      as="select"
                      label="Item yang dikoreksi"
                      value={itemKoreksiId}
                      onChange={(e) => setItemKoreksiId(e.target.value)}
                      options={detail.items.map((i) => ({
                        value: i.id,
                        label: `${i.snapshotTitle} — ${rupiahPenjualan(i.actualSellingPrice)}${
                          i.bookId === null || i.bookId === undefined
                            ? ' (Buku sudah dihapus dari database)'
                            : ''
                        }`,
                      }))}
                    />
                    <Input
                      type="number"
                      min={1}
                      label="Harga baru per unit"
                      value={hargaKoreksi}
                      onChange={(e) => setHargaKoreksi(e.target.value)}
                    />
                    <Input
                      as="textarea"
                      rows={2}
                      label="Alasan koreksi (wajib)"
                      value={alasanUsul}
                      onChange={(e) => setAlasanUsul(e.target.value)}
                    />
                    <div>
                      <Button
                        variant="secondary"
                        onClick={() => void kirimKoreksi('USUL_KOREKSI')}
                        isLoading={sedangMemproses}
                      >
                        Kirim Usul
                      </Button>
                    </div>
                  </div>
                )}

                {koreksiMenunggu.length > 0 && (
                  <div className="grid gap-1 border-t border-[var(--border-subtle)] pt-3">
                    <strong className="text-sm text-[var(--text-primary)]">
                      Usul Menunggu Persetujuan
                    </strong>
                    {koreksiMenunggu.map((k) => (
                      <div key={k.id} className="text-xs text-[var(--text-secondary)]">
                        {rupiahPenjualan(k.hargaLama)} → {rupiahPenjualan(k.hargaBaru)} ·{' '}
                        {k.peranPengaju} · {k.alasan}
                        {detail.hakAkses.bisaMemutuskan && (
                          <span className="ml-2 inline-flex gap-1">
                            <Button
                              variant="secondary"
                              onClick={() =>
                                void kirimKoreksi('SETUJUI_KOREKSI', k.id, k.offlineSaleId)
                              }
                              className="px-2 py-0.5 text-[11px]"
                            >
                              Setujui
                            </Button>
                            <Button
                              variant="danger"
                              onClick={() =>
                                void kirimKoreksi('TOLAK_KOREKSI', k.id, k.offlineSaleId)
                              }
                              className="px-2 py-0.5 text-[11px]"
                            >
                              Tolak
                            </Button>
                          </span>
                        )}
                      </div>
                    ))}
                    {detail.hakAkses.bisaMemutuskan && (
                      <Input
                        as="textarea"
                        rows={2}
                        label="Alasan keputusan (wajib saat menolak)"
                        value={alasanKeputusan}
                        onChange={(e) => setAlasanKeputusan(e.target.value)}
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </Section>

      {/* Modal Edit Transaksi — khusus Admin Utama (verifikasi kata sandi di server). */}
      <Modal
        open={Boolean(edit)}
        onOpenChange={(buka) => {
          if (!buka) {
            setEdit(null)
            setGalatEdit(null)
          }
        }}
        title="Edit Transaksi"
        size="xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setEdit(null)
                setGalatEdit(null)
              }}
              className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated-hover)]"
            >
              Batal
            </button>
            <Button onClick={() => void simpanEditTransaksi()} isLoading={sedangMemproses}>
              Simpan Perubahan
            </Button>
          </>
        }
      >
        {edit && (
          <div className="grid gap-3">
            {galatEdit && (
              <AlertBanner type="error" title="Gagal menyimpan" description={galatEdit} />
            )}
            <Input
              as="select"
              label="Saluran"
              value={edit.saluran}
              onChange={(e) =>
                setEdit({
                  ...edit,
                  saluran: e.target.value === 'ONLINE' ? 'ONLINE' : 'OFFLINE',
                })
              }
              options={[
                { value: 'OFFLINE', label: 'Offline (Booth CFD Klaten)' },
                { value: 'ONLINE', label: 'Online' },
              ]}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                Item Penjualan
              </span>
              <Button
                type="button"
                variant="secondary"
                onClick={tambahBarisEdit}
                className="px-3 py-1.5 text-xs"
              >
                + Tambah Buku
              </Button>
            </div>

            {edit.items.map((baris, indeks) => {
              const nomor = indeks + 1
              const bukuTerpilih =
                daftarBukuPenjualan.find((buku) => buku.id === baris.bookId) ?? null
              const bukuDihapus = baris.bookId === null
              const daftarUntukBaris = daftarBukuPenjualan.filter(
                (buku) =>
                  buku.id === baris.bookId ||
                  !edit.items.some(
                    (lain) =>
                      lain.kunci !== baris.kunci &&
                      !lain.modeManual &&
                      lain.bookId === buku.id
                  )
              )
              return (
                <div
                  key={baris.kunci}
                  className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                      Item #{nomor}
                    </p>
                    {edit.items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => hapusBarisEdit(baris.kunci)}
                        aria-label={`Hapus item #${nomor}`}
                        className="rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--status-danger-text)] transition hover:opacity-90"
                      >
                        Hapus
                      </button>
                    )}
                  </div>

                  {bukuDihapus && (
                    <NoticeBox variant="muted" style={{ fontSize: '0.85rem' }}>
                      Buku sudah dihapus dari database. Judul dan harga transaksi tetap
                      dapat diubah sebagai item manual.
                    </NoticeBox>
                  )}

                  {baris.itemId === null ? (
                    <>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          aria-pressed={!baris.modeManual}
                          onClick={() =>
                            ubahBarisEdit(baris.kunci, {
                              modeManual: false,
                              bookId: '',
                              judul: '',
                            })
                          }
                          className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                            !baris.modeManual
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                          }`}
                        >
                          Buku Katalog
                        </button>
                        <button
                          type="button"
                          aria-pressed={baris.modeManual}
                          onClick={() =>
                            ubahBarisEdit(baris.kunci, {
                              modeManual: true,
                              bookId: '',
                              judul: '',
                              harga: '',
                            })
                          }
                          className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                            baris.modeManual
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                          }`}
                        >
                          Judul Manual (non-katalog)
                        </button>
                      </div>
                      {baris.modeManual ? (
                        <Input
                          type="text"
                          label="Judul buku manual"
                          placeholder="Mis. Buku catatan komunitas"
                          helperText="Tidak mengurangi stok katalog; hanya dicatat sebagai pemasukan."
                          value={baris.judul}
                          onChange={(e) =>
                            ubahBarisEdit(baris.kunci, { judul: e.target.value })
                          }
                        />
                      ) : (
                        <>
                          <PilihBukuCombobox
                            daftarBuku={daftarUntukBaris}
                            value={baris.bookId || ''}
                            onChange={(id) => {
                              const buku =
                                daftarBukuPenjualan.find((b) => b.id === id) ?? null
                              ubahBarisEdit(baris.kunci, {
                                bookId: id,
                                harga: id ? String(hargaAwalPenjualan(buku) || '') : '',
                              })
                            }}
                            helperText={
                              daftarBukuPenjualan.length
                                ? 'Ketik judul atau kode untuk menyaring daftar.'
                                : 'Tidak ada buku dengan stok tersedia. Gunakan mode judul manual.'
                            }
                          />
                          {bukuTerpilih && (
                            <NoticeBox variant="muted" style={{ fontSize: '0.85rem' }}>
                              {teksHargaKatalog(bukuTerpilih)}
                            </NoticeBox>
                          )}
                        </>
                      )}
                    </>
                  ) : baris.modeManual ? (
                    <Input
                      type="text"
                      label="Judul buku manual"
                      value={baris.judul}
                      onChange={(e) => ubahBarisEdit(baris.kunci, { judul: e.target.value })}
                    />
                  ) : (
                    <div>
                      <span className="block text-xs font-semibold text-[var(--text-secondary)]">
                        Buku katalog
                      </span>
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {baris.judul || 'Buku katalog'}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      type="number"
                      min={1}
                      label="Kuantitas"
                      value={baris.kuantitas}
                      onChange={(e) =>
                        ubahBarisEdit(baris.kunci, { kuantitas: e.target.value })
                      }
                    />
                    <Input
                      type="number"
                      min={1}
                      label="Harga jual aktual per unit"
                      value={baris.harga}
                      onChange={(e) => ubahBarisEdit(baris.kunci, { harga: e.target.value })}
                    />
                  </div>
                </div>
              )
            })}

            <div className="grid grid-cols-2 gap-3">
              <Input
                as="select"
                label="Diskon Transaksi"
                value={edit.diskonTipe}
                onChange={(e) => setEdit({ ...edit, diskonTipe: e.target.value })}
                options={[
                  { value: '', label: 'Tanpa diskon' },
                  { value: 'NOMINAL', label: 'Nominal (Rp)' },
                ]}
              />
              <Input
                type="number"
                min={0}
                label="Nilai Diskon (Rp)"
                value={edit.diskonNilai}
                onChange={(e) => setEdit({ ...edit, diskonNilai: e.target.value })}
                disabled={!edit.diskonTipe}
              />
            </div>
            <Input
              type="text"
              label="Catatan (opsional)"
              value={edit.catatan}
              onChange={(e) => setEdit({ ...edit, catatan: e.target.value })}
            />
            <PilihPembeli
              value={edit.pembeli}
              onChange={(pembeli) => setEdit({ ...edit, pembeli })}
            />
            {editPratinjauDiskon && (
              <NoticeBox variant="muted" style={{ fontSize: '0.85rem' }}>
                Subtotal: {rupiahPenjualan(editSubtotal)}
                {editPratinjauDiskon.nominalDiskon > 0 && (
                  <> · Diskon: -{rupiahPenjualan(editPratinjauDiskon.nominalDiskon)}</>
                )}
                <br />
                <strong>
                  Total dibayar: {rupiahPenjualan(editPratinjauDiskon.totalAkhir)}
                </strong>
              </NoticeBox>
            )}
            <Input
              type="password"
              label="Kata Sandi Admin Utama"
              helperText="Wajib untuk memverifikasi perubahan transaksi."
              value={edit.kataSandi}
              onChange={(e) => setEdit({ ...edit, kataSandi: e.target.value })}
            />
          </div>
        )}
      </Modal>

      {/* Modal Riwayat Transaksi — tabel ringkas Waktu/Kanal/Kode/Nominal. */}
      <Modal
        open={riwayatTransaksiTerbuka}
        onOpenChange={setRiwayatTransaksiTerbuka}
        title="Riwayat Transaksi"
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={muatLaporan} isLoading={sedangMemuat}>
              Muat Ulang
            </Button>
            {infoHalaman && (
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Halaman {infoHalaman.halaman} dari {infoHalaman.totalHalaman} ·{' '}
                {infoHalaman.total} transaksi
              </span>
            )}
            {infoHalaman && (
              <span style={{ display: 'flex', gap: '0.4rem' }}>
                <Button
                  variant="secondary"
                  onClick={() => gantiHalaman(infoHalaman.halaman - 1)}
                  disabled={infoHalaman.halaman <= 1 || sedangMemuat}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => gantiHalaman(infoHalaman.halaman + 1)}
                  disabled={infoHalaman.halaman >= infoHalaman.totalHalaman || sedangMemuat}
                >
                  Berikutnya
                </Button>
              </span>
            )}
            <Button variant="secondary" onClick={() => setRiwayatTransaksiTerbuka(false)}>
              Tutup
            </Button>
          </>
        }
      >
        {laporan && laporan.riwayat.length === 0 ? (
          <NoticeBox variant="muted">Tidak ada transaksi pada periode ini.</NoticeBox>
        ) : (
          <div className={KELAS_WADAH_TABEL_GULIR}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '0.9rem',
                color: 'var(--text-secondary)',
              }}
            >
              <thead>
                <tr>
                  <th
                    className={KELAS_KEPALA_TABEL_MENEMPEL}
                    style={{ textAlign: 'left', padding: '0.4rem' }}
                  >
                    Waktu
                  </th>
                  <th
                    className={KELAS_KEPALA_TABEL_MENEMPEL}
                    style={{ textAlign: 'left', padding: '0.4rem' }}
                  >
                    Kanal
                  </th>
                  <th
                    className={KELAS_KEPALA_TABEL_MENEMPEL}
                    style={{ textAlign: 'left', padding: '0.4rem' }}
                  >
                    Kode Transaksi / Pesanan
                  </th>
                  <th
                    className={KELAS_KEPALA_TABEL_MENEMPEL}
                    style={{ textAlign: 'right', padding: '0.4rem' }}
                  >
                    Nominal
                  </th>
                </tr>
              </thead>
              <tbody>
                {(laporan?.riwayat ?? []).map((entri, indeks) => {
                  const info = infoKanalRiwayat(entri.jenis)
                  return (
                    <tr
                      key={`${entri.jenis}-${entri.referensi}-${indeks}`}
                      style={{ borderBottom: '1px solid var(--border-subtle)' }}
                    >
                      <td style={{ padding: '0.55rem 0.4rem', whiteSpace: 'nowrap' }}>
                        {tanggal(entri.waktu)} WIB
                      </td>
                      <td style={{ padding: '0.55rem 0.4rem' }}>
                        <Badge variant={info.kanal === 'Online' ? 'info' : 'neutral'}>
                          {info.kanal}
                        </Badge>
                      </td>
                      <td style={{ padding: '0.55rem 0.4rem' }}>
                        {info.label} · {entri.referensi}
                      </td>
                      <td style={{ padding: '0.55rem 0.4rem', textAlign: 'right' }}>
                        <strong>{rupiah(entri.nominal)}</strong>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </Page>
  )
}
