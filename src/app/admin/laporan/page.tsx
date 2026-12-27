'use client'

// src/app/admin/laporan/page.tsx
// Dashboard laporan keuangan khusus Admin Utama (FR-REP-001).
// GR-02/GR-03: akses divalidasi server; halaman ini tidak merender rincian laba,
// modal, atau refund. Penyaringan payload dilakukan di src/lib/laporanTampilan.ts.
// Tahap 14 lanjutan: periode Mingguan/Bulanan/Tahunan, panel statistik (tren Online vs
// Offline + Top 5 buku + Top Pembeli), dan riwayat transaksi dipaginasi 20 per halaman.

import { useCallback, useEffect, useState } from 'react'
import { HelpCircle } from 'lucide-react'
import {
  Badge,
  BookGrid,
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
import { tampilkanToastGlobal } from '@/lib/toastGlobal'
import { BookCard, type BukuKartu } from '@/components/BookCard'
import { ModalDetailBuku } from '@/components/ModalDetailBuku'
import { PilihPembeli } from '@/components/admin/PilihPembeli'
import { PilihBukuCombobox } from '@/components/PilihBukuCombobox'
import { KartuTransaksiPenjualan } from '@/components/admin/KartuTransaksiPenjualan'
import { ModalDetailAkun } from '@/components/admin/ModalDetailAkun'
import { BarisPengguna } from '@/components/admin/BarisPengguna'
import { PaginationKatalog } from '@/components/katalog/PaginationKatalog'
import { hitungDiskonTransaksi, labelPersenDiskon } from '@/lib/diskon'
import { hitungTotalHalaman, potongHalaman } from '@/lib/pagination'
import {
  EVENT_PENJUALAN_BERUBAH,
  bukaModalCatatPenjualan,
} from '@/lib/modalPenjualanKlien'
import {
  formatRupiahPenjualan as rupiahPenjualan,
  hargaAwalPenjualan,
  labelSaluranPenjualan,
  normalisasiFilterSaluran,
  normalisasiSaluranPenjualan,
  OPSI_PERIODE_LAPORAN,
  PERIODE_DEFAULT_LAPORAN,
  saringBukuFormPenjualan,
  saringRiwayatPenjualan,
  tanggalPembelianWIB,
  teksHargaKatalog,
  totalPemasukanPenjualan,
  type BukuFormPenjualan,
  type FilterSaluranRiwayat,
  type PembeliRingkas,
  type SaluranPenjualan,
} from '@/lib/penjualanOffline'
import {
  saringLaporanUntukTampilan,
  type LaporanTampilan,
  type TitikStatistikTampilan,
  type TopBukuTampilan,
  type TopPembeliTampilan,
} from '@/lib/laporanTampilan'

const rupiah = (nilai: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(nilai || 0)

function bukuKartuDariTop(buku: TopBukuTampilan): BukuKartu {
  return {
    id: buku.id,
    code: buku.kode,
    slug: buku.slug,
    title: buku.judul,
    author: buku.author,
    publisher: buku.publisher,
    publishYear: buku.publishYear,
    kategori: buku.kategori,
    kategoriList: buku.kategoriList,
    imageUrl: buku.imageUrl,
    sellingPrice: buku.sellingPrice,
    stockTotal: buku.stockTotal,
    status: buku.status,
    discountType: buku.discountType,
    discountValue: buku.discountValue,
    discountStartAt: buku.discountStartAt,
    discountEndAt: buku.discountEndAt,
  }
}

function tanggalWIBHariIni() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
}

type PropsPetakRingkasan = {
  judul: string
  nilai: string
  utama?: boolean
  className?: string
}

function PetakRingkasan({
  judul,
  nilai,
  utama = false,
  className = '',
}: PropsPetakRingkasan) {
  return (
    <div
      className={[
        'min-w-0 rounded-lg border p-3',
        utama
          ? 'border-[var(--accent-primary)] bg-[var(--bg-surface-muted)]'
          : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]',
        className,
      ].join(' ')}
    >
      <span className="block text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
        {judul}
      </span>
      <strong
        className={
          utama
            ? 'mt-1 block break-words text-2xl font-extrabold leading-tight tracking-tight tabular-nums text-[var(--accent-primary)]'
            : 'mt-1 block break-words text-[15px] font-bold leading-snug tabular-nums text-[var(--text-primary)]'
        }
      >
        {nilai}
      </strong>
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
    <div className="w-full max-w-full overflow-x-auto min-w-0">
      <div className="flex min-w-full items-end gap-1.5 pb-1">
        {titik.map((t, indeks) => {
          const total = t.online + t.offline
          return (
            <div
              key={`${t.label}-${indeks}`}
              className="flex min-w-[72px] flex-1 flex-col items-stretch gap-1"
              title={`${t.label} — Online ${rupiah(t.online)}, Offline ${rupiah(t.offline)}`}
            >
              <div className="flex h-24 w-full items-end justify-center gap-[3px] border-b border-[var(--border-subtle)] px-1">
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
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-1 py-1 text-center leading-tight">
                <span className="block whitespace-nowrap text-[11px] font-bold text-[var(--text-primary)]">
                  {t.label}
                </span>
                <span className="block whitespace-nowrap text-[10px] tabular-nums text-[var(--text-secondary)]">
                  {rupiah(total)}
                </span>
              </div>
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
  pakaiDiskon: boolean
  diskonNilai: string
  tanggalPembelian: string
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

/** Jumlah transaksi per halaman di modal Riwayat Penjualan. */
export const BATAS_RIWAYAT_PENJUALAN_PER_HALAMAN = 10

export default function HalamanLaporanKeuangan() {
  const [diizinkan, setDiizinkan] = useState<boolean | null>(null)
  const [jenis, setJenis] = useState<string>(PERIODE_DEFAULT_LAPORAN)
  const [tanggalFilter, setTanggalFilter] = useState('')
  // Tanggal WIB diisi hanya di useEffect (client) agar render/prerender tidak
  // memanggil new Date() yang memicu error Cache Components.
  const [tanggalHariIni, setTanggalHariIni] = useState('')
  const [bantuanTerbuka, setBantuanTerbuka] = useState(false)
  const [laporan, setLaporan] = useState<LaporanTampilan | null>(null)
  const [sedangMemuat, setSedangMemuat] = useState(true)

  // Riwayat Penjualan gabungan Offline/Online (pindahan halaman Catat Penjualan).
  const [peran, setPeran] = useState<string | null>(null)
  const [daftarPenjualan, setDaftarPenjualan] = useState<Penjualan[]>([])
  const [daftarBukuPenjualan, setDaftarBukuPenjualan] = useState<BukuFormPenjualan[]>([])
  const [filterSaluran, setFilterSaluran] = useState<FilterSaluranRiwayat>('SEMUA')
  const [ringkasanPemasukan, setRingkasanPemasukan] = useState<RingkasanPemasukan | null>(null)
  const [riwayatTransaksiTerbuka, setRiwayatTransaksiTerbuka] = useState(false)
  const [halamanRiwayat, setHalamanRiwayat] = useState(1)
  const [detailTerbuka, setDetailTerbuka] = useState(false)
  const [detailBuku, setDetailBuku] = useState<BukuKartu | null>(null)
  const [bisaLihatKeuangan, setBisaLihatKeuangan] = useState(false)
  const [sedangMemuatRiwayat, setSedangMemuatRiwayat] = useState(true)
  const [terpilih, setTerpilih] = useState<string | null>(null)
  const [detail, setDetail] = useState<Detail | null>(null)
  const [koreksiMenunggu, setKoreksiMenunggu] = useState<Koreksi[]>([])
  const [itemKoreksiId, setItemKoreksiId] = useState('')
  const [hargaKoreksi, setHargaKoreksi] = useState('')
  const [alasanUsul, setAlasanUsul] = useState('')
  const [alasanKeputusan, setAlasanKeputusan] = useState('')
  const [edit, setEdit] = useState<FormEditTransaksi | null>(null)
  const [sedangMemproses, setSedangMemproses] = useState(false)
  const [sesiBerakhir, setSesiBerakhir] = useState(false)
  const [tabTopPembeli, setTabTopPembeli] = useState<'jumlah' | 'nominal'>('jumlah')
  const [pembeliTerpilih, setPembeliTerpilih] = useState<TopPembeliTampilan | null>(null)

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
        setTanggalHariIni(hariIni)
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
    try {
      const parameter = new URLSearchParams({ jenis })
      if (tanggalFilter) parameter.set('tanggal', tanggalFilter)
      const res = await fetch(`/api/admin/laporan?${parameter.toString()}`, {
        cache: 'no-store',
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(galatDariRespons(res, isi, 'Gagal memuat laporan keuangan'))
      setSesiBerakhir(false)
      setLaporan(saringLaporanUntukTampilan(isi))
    } catch (error: any) {
      setLaporan(null)
      tampilkanToastGlobal({
        variant: 'error',
        teks: error?.message || 'Gagal memuat laporan keuangan',
      })
    } finally {
      setSedangMemuat(false)
    }
  }, [diizinkan, jenis, tanggalFilter])

  useEffect(() => {
    if (diizinkan) void muatLaporan()
    else if (diizinkan === false) setSedangMemuat(false)
  }, [diizinkan, muatLaporan])

  // Muat seluruh riwayat penjualan (Offline + Online) untuk Admin Utama.
  const muatRiwayat = useCallback(async () => {
    if (!diizinkan) return
    setSedangMemuatRiwayat(true)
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
      tampilkanToastGlobal({
        variant: 'error',
        teks: error?.message || 'Gagal memuat riwayat penjualan',
      })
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

  // Setiap filter saluran berubah atau modal dibuka kembali, mulai dari halaman 1.
  useEffect(() => {
    setHalamanRiwayat(1)
  }, [filterSaluran, riwayatTransaksiTerbuka])

  const muatDetail = useCallback(async (id: string): Promise<boolean> => {
    setSedangMemproses(true)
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
      return true
    } catch (error: any) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: error?.message || 'Gagal memuat detail penjualan',
      })
      return false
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
      tampilkanToastGlobal({
        variant: 'info',
        teks: isi.pesan || 'Koreksi berhasil diproses.',
      })
      setAlasanUsul('')
      setAlasanKeputusan('')
      await Promise.all([muatRiwayat(), muatDetail(target)])
    } catch (error: any) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: error?.message || 'Koreksi gagal diproses',
      })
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
    // Data historis PERSEN tetap bisa diedit: dikonversi ke nominal setara.
    const tipeDiskon = String(sale.diskonTipe || '').toUpperCase()
    const diskonPersen = tipeDiskon === 'PERSEN'
    const nominalPersen = diskonPersen
      ? hitungDiskonTransaksi(
          Number(sale.totalSebelumDiskon ?? sale.pendapatan ?? 0),
          'PERSEN',
          Number(sale.diskonNilai || 0)
        ).nominalDiskon
      : 0
    const pakaiDiskon = tipeDiskon === 'NOMINAL' || (diskonPersen && nominalPersen > 0)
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
      pakaiDiskon,
      diskonNilai: diskonPersen
        ? String(nominalPersen)
        : String(sale.diskonNilai ?? 0),
      tanggalPembelian: sale.soldAt
        ? tanggalPembelianWIB(new Date(sale.soldAt))
        : tanggalWIBHariIni(),
      pembeli: sale.pembeli ?? null,
      kataSandi: '',
    })
  }

  async function simpanEditTransaksi() {
    if (!edit) return
    if (edit.items.length === 0) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: 'Minimal satu item penjualan wajib diisi',
      })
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
        tampilkanToastGlobal({
          variant: 'error',
          teks: `Item #${nomor}: kuantitas harus bilangan bulat minimal 1`,
        })
        return
      }
      if (!Number.isFinite(harga) || !Number.isInteger(harga) || harga <= 0) {
        tampilkanToastGlobal({
          variant: 'error',
          teks: `Item #${nomor}: harga jual aktual per unit harus bilangan bulat lebih dari 0`,
        })
        return
      }
      if (baris.modeManual) {
        const judul = baris.judul.trim()
        if (judul.length < 2) {
          tampilkanToastGlobal({
            variant: 'error',
            teks: `Item #${nomor}: judul buku manual wajib diisi minimal 2 karakter`,
          })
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
          tampilkanToastGlobal({
            variant: 'error',
            teks: `Item #${nomor}: pilih judul buku terlebih dahulu`,
          })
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

    if (!edit.tanggalPembelian) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: 'Tanggal pembelian wajib diisi',
      })
      return
    }
    if (!edit.kataSandi.trim()) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: 'Kata Sandi Admin Utama wajib diisi',
      })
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
          diskonTipe: edit.pakaiDiskon ? 'NOMINAL' : null,
          diskonNilai: edit.pakaiDiskon ? Number(edit.diskonNilai || 0) : 0,
          soldAt: edit.tanggalPembelian,
          buyerUserId: edit.pembeli?.id || null,
        }),
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(galatDariRespons(res, isi, 'Gagal mengedit transaksi'))
      setEdit(null)
      await Promise.all([muatRiwayat(), muatLaporan()])
      if (terpilih === idSale) await muatDetail(idSale)
      tampilkanToastGlobal({
        variant: 'success',
        teks: isi.pesan || 'Transaksi penjualan berhasil diperbarui.',
      })
    } catch (error: any) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: error?.message || 'Gagal mengedit transaksi',
      })
    } finally {
      setSedangMemproses(false)
    }
  }

  const daftarTampil = saringRiwayatPenjualan(daftarPenjualan, filterSaluran)
  const totalHalamanRiwayat = hitungTotalHalaman(
    daftarTampil.length,
    BATAS_RIWAYAT_PENJUALAN_PER_HALAMAN
  )
  const halamanRiwayatAktif = Math.min(
    Math.max(1, halamanRiwayat),
    totalHalamanRiwayat
  )
  const daftarTampilHalaman = potongHalaman(
    daftarTampil,
    halamanRiwayatAktif,
    BATAS_RIWAYAT_PENJUALAN_PER_HALAMAN
  )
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
    ? hitungDiskonTransaksi(
        editSubtotal,
        edit.pakaiDiskon ? 'NOMINAL' : null,
        Number(edit.diskonNilai || 0)
      )
    : null

  function gantiJenis(nilai: string) {
    // Nilai tak dikenal jatuh ke default (Mingguan).
    const valid = OPSI_PERIODE_LAPORAN.some((opsi) => opsi.value === nilai)
    const terpilih = valid ? nilai : PERIODE_DEFAULT_LAPORAN
    setJenis(terpilih)
    const hariIni = tanggalWIBHariIni()
    if (terpilih === 'mingguan') setTanggalFilter(hariIni)
    if (terpilih === 'bulanan') setTanggalFilter(hariIni.slice(0, 7))
    if (terpilih === 'tahunan') setTanggalFilter(hariIni.slice(0, 4))
  }

  function terapkanFilter() {
    void muatLaporan()
  }

  if (diizinkan === false) {
    return (
      <Page>
        <Section>
          <NoticeBox variant="warning">
            Akses ditolak. Laporan keuangan hanya tersedia untuk Admin Utama.
          </NoticeBox>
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
  const tahunIni = Number(tanggalHariIni.slice(0, 4)) || 0
  const tahunTerpilih = Number(tanggalFilter.slice(0, 4)) || tahunIni
  const opsiTahun = (
    tahunTerpilih > 0
      ? Array.from(
          new Set([tahunTerpilih, ...Array.from({ length: 6 }, (_, i) => tahunIni - i)])
        )
      : []
  )
    .filter((tahun) => tahun >= 2000)
    .sort((a, b) => b - a)

  return (
    <Page>
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>Laporan Keuangan</span>
            <span className="relative inline-flex">
              <button
                type="button"
                onClick={() => setBantuanTerbuka((terbuka) => !terbuka)}
                aria-label="Keterangan zona waktu dan cara hitung laporan"
                aria-expanded={bantuanTerbuka}
                aria-controls="bantuan-laporan-keuangan"
                className="inline-grid h-6 w-6 place-items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] align-middle text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
              >
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
              </button>
              {bantuanTerbuka && (
                <span
                  id="bantuan-laporan-keuangan"
                  role="region"
                  aria-label="Keterangan zona waktu dan cara hitung laporan"
                  className="absolute left-0 top-8 z-30 block w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs font-normal leading-relaxed text-[var(--text-secondary)] shadow-[var(--shadow-soft)]"
                >
                  Ringkasan mingguan, bulanan, atau tahunan dihitung dalam zona waktu WIB
                  (Asia/Jakarta). Pemasukan berasal dari pembayaran terverifikasi; penjualan
                  dihitung saat buku diserahkan atau penjualan offline dicatat.
                </span>
              )}
            </span>
          </span>
        }
        footer={
          <div className="grid gap-4">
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
              {jenis === 'tahunan' ? (
                <Input
                  as="select"
                  label="Tahun"
                  value={String(tahunTerpilih)}
                  onChange={(e) => setTanggalFilter(e.target.value)}
                  options={opsiTahun.map((tahun) => ({
                    value: String(tahun),
                    label: String(tahun),
                  }))}
                />
              ) : (
                <Input
                  type={pakaiTanggal ? 'date' : 'month'}
                  label={jenis === 'mingguan' ? 'Tanggal dalam minggu' : 'Bulan'}
                  value={tanggalFilter}
                  onChange={(e) => setTanggalFilter(e.target.value)}
                />
              )}
              <Button
                onClick={terapkanFilter}
                isLoading={sedangMemuat}
                className="h-[38px] w-full md:w-auto"
              >
                Tampilkan Laporan
              </Button>
            </div>

            {laporan && (
              <div
                aria-label="Ringkasan Penjualan"
                className="grid gap-3 border-t border-[var(--border-subtle)] pt-4"
              >
                <h2 className="m-0 font-serif text-base font-bold text-[var(--text-primary)]">
                  Ringkasan Penjualan
                </h2>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <PetakRingkasan
                    judul="Total Pemasukan"
                    nilai={rupiah(laporan.ringkasan.pembayaranTerverifikasi)}
                    utama
                  />
                  <PetakRingkasan
                    judul="Total Buku Terjual"
                    nilai={`${laporan.ringkasan.totalUnit} unit`}
                    utama
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                  <PetakRingkasan
                    judul="Penjualan Online"
                    nilai={rupiah(laporan.ringkasan.penjualanOnline)}
                  />
                  <PetakRingkasan
                    judul="Penjualan Offline"
                    nilai={rupiah(laporan.ringkasan.penjualanOffline)}
                  />
                  <PetakRingkasan
                    judul="Jumlah Transaksi Online"
                    nilai={`${laporan.ringkasan.jumlahOrderSelesai} transaksi`}
                  />
                  <PetakRingkasan
                    judul="Jumlah Transaksi Offline"
                    nilai={`${laporan.ringkasan.jumlahPenjualanOffline} transaksi`}
                  />
                </div>
                <div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setRiwayatTransaksiTerbuka(true)}
                    className="h-[36px] px-3 text-xs"
                  >
                    Lihat Riwayat Transaksi
                  </Button>
                </div>
              </div>
            )}
          </div>
        }
      />

      {sesiBerakhir && (
        <Section>
          <NoticeBox variant="warning">
            <strong>Sesi berakhir.</strong> Sesi Anda telah berakhir atau dicabut. Masuk kembali
            untuk melanjutkan mengelola laporan.
          </NoticeBox>
          <div className="mt-3">
            <Button onClick={() => void masukKembali()}>Masuk Kembali</Button>
          </div>
        </Section>
      )}

      {laporan && (
        <Section title="Ringkasan & Riwayat Transaksi">
          <>
            <div className="mt-4 grid min-w-0 gap-4">
              <Card style={{ minWidth: 0, overflow: 'hidden' }}>
                <CardContent className="min-w-0">
                  <div className="w-full max-w-full overflow-x-auto min-w-0">
                    <GrafikTren titik={laporan.statistik.titik} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
                    <span>
                      Online:{' '}
                      <strong className="tabular-nums text-[var(--text-primary)]">
                        {rupiah(laporan.statistik.saluran.online)}
                      </strong>
                    </span>
                    <span>
                      Offline:{' '}
                      <strong className="tabular-nums text-[var(--text-primary)]">
                        {rupiah(laporan.statistik.saluran.offline)}
                      </strong>
                    </span>
                  </div>
                </CardContent>
              </Card>

              <div className="grid min-w-0 gap-4">
                <Card style={{ minWidth: 0, overflow: 'hidden' }}>
                  <CardHeader>
                    <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                      Top 5 Buku Terlaris
                    </h2>
                  </CardHeader>
                  <CardContent className="min-w-0">
                    {laporan.statistik.topBuku.length === 0 ? (
                      <NoticeBox variant="muted">
                        Belum ada buku terjual pada periode ini.
                      </NoticeBox>
                    ) : (
                      <BookGrid>
                        {laporan.statistik.topBuku.map((buku, indeks) => {
                          const kartu = bukuKartuDariTop(buku)
                          return (
                            <div
                              key={`${buku.id}-${indeks}`}
                              className="relative h-full min-w-0"
                            >
                              <BookCard
                                buku={kartu}
                                href="/#katalog"
                                admin
                                tanpaAksiAdmin
                                peran={peran}
                                onLihatDetail={(buku) => setDetailBuku(buku)}
                              />
                              <span className="pointer-events-none absolute right-2 top-2 z-20 inline-flex items-center rounded-full border border-white/20 bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                                #{indeks + 1}
                              </span>
                              <span className="pointer-events-none absolute bottom-2 right-2 z-20 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-2 py-0.5 text-[10px] font-semibold text-[var(--text-primary)] shadow-sm">
                                {buku.unit} unit terjual
                              </span>
                            </div>
                          )
                        })}
                      </BookGrid>
                    )}
                  </CardContent>
                </Card>

                <Card style={{ minWidth: 0, overflow: 'hidden' }}>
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
                  <CardContent style={{ display: 'grid', gap: '0.375rem' }}>
                    {daftarTopPembeli.length === 0 ? (
                      <NoticeBox variant="muted">
                        Belum ada pembelian dari pembeli terdaftar pada periode ini.
                      </NoticeBox>
                    ) : (
                      daftarTopPembeli.map((pembeli, indeks) => (
                        <BarisPengguna
                          key={pembeli.pembeliId}
                          pengguna={{
                            nama: pembeli.nama,
                            email: pembeli.email || 'Tanpa email',
                          }}
                          onClick={() => setPembeliTerpilih(pembeli)}
                          ariaLabel={`Lihat akun pembeli ${pembeli.nama}`}
                          kiri={
                            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--bg-surface-muted)] text-[11px] font-bold text-[var(--accent-primary)]">
                              {indeks + 1}
                            </span>
                          }
                          kanan={
                            <span className="shrink-0 text-right text-[0.75rem] font-semibold leading-snug text-[var(--text-primary)]">
                              {tabTopPembeli === 'jumlah'
                                ? `${pembeli.jumlahTransaksi} transaksi`
                                : rupiah(pembeli.totalNominal)}
                              <span className="block text-[0.65rem] font-normal text-[var(--text-muted)]">
                                {tabTopPembeli === 'jumlah'
                                  ? `${pembeli.totalUnit} unit · ${rupiah(pembeli.totalNominal)}`
                                  : `${pembeli.jumlahTransaksi} transaksi · ${pembeli.totalUnit} unit`}
                              </span>
                            </span>
                          }
                        />
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>

          </>
        </Section>
      )}

      {/* Modal Riwayat Penjualan — daftar transaksi; filter/aksi/total berada
          di footer sticky bawah agar selalu terjangkau saat menggulir. */}
      <Modal
        open={riwayatTransaksiTerbuka}
        onOpenChange={setRiwayatTransaksiTerbuka}
        title="Riwayat Penjualan"
        size="xl"
        headerRight={
          <PaginationKatalog
            halaman={halamanRiwayatAktif}
            totalHalaman={totalHalamanRiwayat}
            onPilih={setHalamanRiwayat}
            disabled={sedangMemuatRiwayat}
            ariaLabel="Navigasi halaman riwayat penjualan"
          />
        }
        footer={
          <div className="grid w-full gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Filter saluran penjualan"
                className="flex flex-wrap items-center gap-1.5"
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
                    onClick={() => {
                      setFilterSaluran(normalisasiFilterSaluran(nilai))
                      setHalamanRiwayat(1)
                    }}
                    className="h-[32px] px-2.5 text-[11px]"
                  >
                    {label}
                  </Button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  variant="secondary"
                  onClick={() => void muatRiwayat()}
                  isLoading={sedangMemuatRiwayat}
                  className="h-[32px] px-2.5 text-[11px]"
                >
                  Muat Ulang
                </Button>
                <Button
                  onClick={() => bukaModalCatatPenjualan()}
                  className="h-[32px] px-2.5 text-[11px]"
                >
                  Catat Penjualan
                </Button>
              </div>
            </div>
            <p className="m-0 text-xs leading-5 text-[var(--text-secondary)]">
              Total pemasukan (
              {filterSaluran === 'SEMUA' ? 'Semua' : labelSaluranPenjualan(filterSaluran)}):{' '}
              <strong className="tabular-nums text-[var(--text-primary)]">
                {rupiahPenjualan(totalTampil)}
              </strong>{' '}
              · {daftarTampil.length} transaksi
            </p>
          </div>
        }
      >
        <div className="grid gap-2.5">
          {sedangMemuatRiwayat && daftarPenjualan.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--text-secondary)]">
              Sedang memuat riwayat penjualan...
            </p>
          ) : daftarTampil.length === 0 ? (
            <NoticeBox variant="muted">
              Belum ada penjualan {filterSaluran === 'SEMUA' ? '' : filterSaluran.toLowerCase()}{' '}
              yang tercatat.
            </NoticeBox>
          ) : (
            <div className="grid gap-2">
              {daftarTampilHalaman.map((s) => (
                <KartuTransaksiPenjualan
                  key={s.id}
                  sale={s}
                  terpilih={terpilih === s.id}
                  bisaLihatKeuangan={bisaLihatKeuangan}
                  bolehEdit={peran === 'ADMIN_UTAMA'}
                  onPilih={(id) => {
                    void muatDetail(id).then((berhasil) => {
                      if (berhasil) setDetailTerbuka(true)
                    })
                  }}
                  onEdit={(sale) => {
                    const asli = daftarPenjualan.find((p) => p.id === sale.id)
                    if (asli) bukaEditTransaksi(asli)
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Modal Detail Penjualan & Koreksi Harga — pop-up terpisah di atas modal
          Riwayat, sama seperti modal Edit Transaksi. */}
      <Modal
        open={detailTerbuka && Boolean(detail)}
        onOpenChange={(buka) => {
          if (!buka) setDetailTerbuka(false)
        }}
        title="Detail Penjualan & Koreksi Harga"
        size="xl"
        footer={
          <Button variant="secondary" onClick={() => setDetailTerbuka(false)}>
            Tutup
          </Button>
        }
      >
        {detail && (
          <div className="grid gap-3">
            <div className="flex flex-wrap items-center gap-2">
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

            <div className="grid gap-1.5">
              {detail.items.map((item) => (
                <div key={item.id} className="text-sm text-[var(--text-secondary)]">
                  {item.snapshotTitle} · {item.quantity} eksemplar ·{' '}
                  {(item.bookId === null || item.bookId === undefined) && (
                    <Badge
                      variant="neutral"
                      className="mr-1 rounded-full px-1.5 py-0 text-[9px]"
                    >
                      Buku sudah dihapus dari database
                    </Badge>
                  )}
                  {Number(item.nominalDiskon || 0) > 0 && (
                    <Badge
                      variant="danger"
                      className="mr-1 rounded-full px-1.5 py-0 text-[9px]"
                    >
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
            </div>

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
      </Modal>

      <ModalDetailAkun
        terbuka={Boolean(pembeliTerpilih)}
        akun={
          pembeliTerpilih
            ? {
                id: pembeliTerpilih.pembeliId,
                nama: pembeliTerpilih.nama,
                email: pembeliTerpilih.email,
              }
            : null
        }
        ringkasanAwal={
          pembeliTerpilih
            ? {
                totalTransaksi: pembeliTerpilih.jumlahTransaksi,
                totalUnit: pembeliTerpilih.totalUnit,
                totalPembelian: pembeliTerpilih.totalNominal,
              }
            : null
        }
        onTutup={() => setPembeliTerpilih(null)}
      />

      <ModalDetailBuku
        buku={detailBuku}
        terbuka={Boolean(detailBuku)}
        onTutup={() => setDetailBuku(null)}
        admin
        peran={peran}
      />

      {/* Modal Edit Transaksi — khusus Admin Utama (verifikasi kata sandi di server). */}
      <Modal
        open={Boolean(edit)}
        onOpenChange={(buka) => {
          if (!buka) setEdit(null)
        }}
        title="Edit Transaksi"
        size="xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEdit(null)}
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
                              harga: '',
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
                      helperText={
                        baris.modeManual
                          ? 'Isi harga jual aktual untuk judul manual.'
                          : 'Terisi otomatis dari harga katalog; tidak dapat diubah.'
                      }
                      value={baris.harga}
                      readOnly={!baris.modeManual}
                      onChange={(e) => ubahBarisEdit(baris.kunci, { harga: e.target.value })}
                      className={!baris.modeManual ? 'cursor-not-allowed opacity-75' : ''}
                    />
                  </div>
                </div>
              )
            })}

            <div className="grid gap-3">
              <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={edit.pakaiDiskon}
                  onChange={(e) => {
                    const aktif = e.target.checked
                    setEdit({
                      ...edit,
                      pakaiDiskon: aktif,
                      diskonNilai: aktif ? edit.diskonNilai : '0',
                    })
                  }}
                  className="h-4 w-4 cursor-pointer accent-[var(--accent-primary)]"
                />
                Berikan diskon transaksi
              </label>
              {edit.pakaiDiskon && (
                <Input
                  type="number"
                  min={0}
                  label="Nilai Diskon (Rp)"
                  value={edit.diskonNilai}
                  onChange={(e) => setEdit({ ...edit, diskonNilai: e.target.value })}
                />
              )}
            </div>
            <Input
              type="date"
              label="Tanggal Pembelian"
              max={tanggalHariIni || undefined}
              value={edit.tanggalPembelian}
              onChange={(e) =>
                setEdit({ ...edit, tanggalPembelian: e.target.value })
              }
              helperText="Default tanggal transaksi; pilih tanggal lebih awal untuk koreksi."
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

    </Page>
  )
}
