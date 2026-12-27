'use client'

// src/app/page.tsx
// Beranda Akira Books yang menggabungkan hero editorial, banner promo, status
// toko, informasi booth CFD Klaten, dan katalog buku lengkap (pencarian, filter,
// aksi admin). Tidak memuat field modal/keuntungan (GR-03).
// 100% Bahasa Indonesia.

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { Filter as IkonFilter } from 'lucide-react'
import {
  AlertBanner,
  Badge,
  BookGrid,
  Card,
  CardContent,
  NoticeBox,
  Page as BasePage,
  KELAS_KONTAINER,
  Section,
  Toast,
} from '@/components/ui'
import BannerCarousel from '@/components/BannerCarousel'
import { BookCard, type BukuKartu } from '@/components/BookCard'
import { BookCardSkeleton } from '@/components/BookCardSkeleton'
import { ModalDetailBuku } from '@/components/ModalDetailBuku'
import { TandaiBukuProvider, useTandaiBuku } from '@/components/TandaiBukuContext'
import { ModalStatusToko, type StatusTokoRingkas } from '@/components/admin/ModalStatusToko'
import { ModalKelolaBanner } from '@/components/admin/ModalKelolaBanner'
import {
  FILTER_KATALOG_BAWAAN,
  ModalFilterKatalog,
  hitungFilterAktif,
  type FilterKatalog,
  type JenisSortKatalog,
} from '@/components/katalog/ModalFilterKatalog'
import { PaginationKatalog } from '@/components/katalog/PaginationKatalog'
import type { BukuModalData } from '@/components/admin/BookFormModal'
import { toWIBString } from '@/lib/timezone'
import { bannerTokoLibur } from '@/lib/statusToko'
import { adminDilarangBelanja, bolehTampilAksiBelanja } from '@/lib/aksesBelanja'
import { adalahRoleAdmin } from '@/lib/navigasiAdmin'
import { TEKS_BOOTH_CFD } from '@/lib/jadwalBeranda'
import { filterBukuTandaan } from '@/lib/tandaiBuku'
import { ID_BAGIAN_KATALOG, gulirKeBagian } from '@/lib/gulirKatalog'
import { EVENT_BUKU_BERUBAH } from '@/lib/modalBukuKlien'
import { normalisasiNomorHalaman } from '@/lib/pagination'
import { aturTokoBukaTersimpan } from '@/lib/useKontakToko'

// Formulir tambah buku & master data dimuat saat dibutuhkan (hanya admin)
// agar pengunjung/Customer tidak mengunduh bundel pengelolaan buku.
const BookFormModal = dynamic(
  () => import('@/components/admin/BookFormModal').then((mod) => mod.BookFormModal),
  { ssr: false }
)

type Facets = {
  kategori: Array<{ value: string; label: string }>
  penulis: string[]
  penerbit: string[]
}

const facetsKosong: Facets = { kategori: [], penulis: [], penerbit: [] }

type StatusToko = {
  isOpen: boolean
  activeClosureReason?: string | null
  lastUpdated?: string | null
}

// Filter katalog dibaca dari query URL satu kali saat mount agar tautan
// pencarian lama tetap berfungsi di beranda.
function useQueryParams() {
  const [q, setQ] = useState<string>('')
  const [halaman, setHalaman] = useState<number>(1)
  const [filter, setFilter] = useState<FilterKatalog>(FILTER_KATALOG_BAWAAN)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setQ(params.get('q') || '')
    setHalaman(normalisasiNomorHalaman(params.get('page') || 1))
    const sortParam = params.get('sort')
    const sort: JenisSortKatalog =
      sortParam === 'harga_rendah' ||
      sortParam === 'harga_tinggi' ||
      sortParam === 'terbaru'
        ? sortParam
        : 'terbaru'
    setFilter({
      kategori: params.get('kategori') || '',
      penulis: params.get('penulis') || '',
      penerbit: params.get('penerbit') || '',
      status: params.get('status') || FILTER_KATALOG_BAWAAN.status,
      sort,
      hanyaTandai: params.get('tandai') === '1',
    })
  }, [])

  return { q, setQ, filter, setFilter, halaman, setHalaman }
}

export default function Page() {
  return (
    <TandaiBukuProvider>
      <BerandaKonten />
    </TandaiBukuProvider>
  )
}

function BerandaKonten() {
  const { q, setQ, filter, setFilter, halaman, setHalaman } = useQueryParams()
  const { kategori, penulis, penerbit, status, sort, hanyaTandai } = filter
  const ubahFilter = (patch: Partial<FilterKatalog>) => {
    if ('kategori' in patch) setQ('')
    setHalaman(1)
    setFilter((sebelumnya) => ({ ...sebelumnya, ...patch }))
  }

  const {
    pengguna,
    bookIds,
    sedangMuat: sedangMuatSesi,
    pesan: pesanTandai,
    toggle: toggleTandai,
    sedangMengubah: sedangMenandaiId,
  } = useTandaiBuku()

  const [statusToko, setStatusToko] = useState<StatusToko | null>(null)
  const [jumlahTersedia, setJumlahTersedia] = useState(0)
  const [memuatInfo, setMemuatInfo] = useState(true)
  const [gagalInfo, setGagalInfo] = useState(false)

  const [books, setBooks] = useState<BukuKartu[]>([])
  const [facets, setFacets] = useState<Facets>(facetsKosong)
  const [totalHalaman, setTotalHalaman] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filterTerbuka, setFilterTerbuka] = useState(false)

  // Penanda muat ulang untuk perubahan buku oleh admin (tambah/ubah/hapus).
  const [versiData, setVersiData] = useState(0)
  const [modalTambah, setModalTambah] = useState(false)
  const [modalKelolaBanner, setModalKelolaBanner] = useState(false)
  const [statusTerbuka, setStatusTerbuka] = useState(false)
  // Modal pop-up detail buku: dibuka dari kartu tanpa pindah halaman sehingga
  // filter & posisi scroll tetap terjaga.
  const [detailBuku, setDetailBuku] = useState<BukuKartu | null>(null)
  const [bukuKelola, setBukuKelola] = useState<BukuModalData | null>(null)
  const [pesanAksi, setPesanAksi] = useState<{
    jenis: 'success' | 'error' | 'info'
    teks: string
  } | null>(null)

  const peran = pengguna?.role ?? null
  const admin = adminDilarangBelanja(peran)
  const adminUtama = peran === 'ADMIN_UTAMA'
  const adalahAdmin = adalahRoleAdmin(peran)
  const bolehAksiBelanja = bolehTampilAksiBelanja(peran, sedangMuatSesi)

  // Status toko + jumlah judul tersedia untuk sorotan hero.
  useEffect(() => {
    let aktif = true

    async function muatInfoToko() {
      setMemuatInfo(true)
      setGagalInfo(false)
      try {
        const [responsToko, responsKatalog] = await Promise.all([
          fetch('/api/store-status', { cache: 'no-store' }),
          fetch('/api/katalog?status=TERSEDIA&sort=terbaru', { cache: 'no-store' }),
        ])
        if (!responsToko.ok || !responsKatalog.ok) {
          throw new Error('Gagal memuat data beranda')
        }

        const dataToko = await responsToko.json()
        const dataKatalog = await responsKatalog.json()
        if (!aktif) return

        const buka = Boolean(dataToko?.isOpen)
        setStatusToko({
          isOpen: buka,
          activeClosureReason: dataToko?.activeClosureReason ?? null,
          lastUpdated: dataToko?.lastUpdated ?? null,
        })
        aturTokoBukaTersimpan(buka)

        const daftar: BukuKartu[] = Array.isArray(dataKatalog?.books)
          ? dataKatalog.books
          : []
        // Total berasal dari server (seluruh hasil filter), bukan hanya halaman ini.
        setJumlahTersedia(
          typeof dataKatalog?.total === 'number'
            ? dataKatalog.total
            : daftar.filter(
                (buku) => buku.status === 'TERSEDIA' && Number(buku.stockTotal) > 0
              ).length
        )
      } catch {
        if (aktif) {
          setGagalInfo(true)
          setStatusToko(null)
          setJumlahTersedia(0)
        }
      } finally {
        if (aktif) setMemuatInfo(false)
      }
    }

    muatInfoToko()
    return () => {
      aktif = false
    }
  }, [versiData])

  // Fetch katalog lengkap sesuai filter. Fungsi fetch dibuat di dalam effect
  // dan status loading selalu dimatikan di finally meskipun request gagal.
  useEffect(() => {
    let aktif = true
    setLoading(true)
    setError(null)

    async function muatKatalog() {
      try {
        const params = new URLSearchParams({
          q,
          kategori,
          penulis,
          penerbit,
          status,
          sort,
          page: String(halaman),
        })
        if (hanyaTandai) params.set('tandai', '1')
        const res = await fetch(`/api/katalog?${params.toString()}`, {
          cache: 'no-store',
        })
        if (!res.ok) throw new Error('Gagal mengambil data')
        const data = await res.json()
        if (!aktif) return
        const totalHalamanServer =
          typeof data.totalPages === 'number' && data.totalPages >= 1
            ? Math.trunc(data.totalPages)
            : 1
        setTotalHalaman(totalHalamanServer)
        if (halaman > totalHalamanServer) {
          setHalaman(totalHalamanServer)
          return
        }
        setBooks(Array.isArray(data.books) ? data.books : [])
        setFacets(data.facets ?? facetsKosong)
      } catch (e: any) {
        if (aktif) setError(e?.message || 'Terjadi kesalahan')
      } finally {
        if (aktif) setLoading(false)
      }
    }

    muatKatalog()
    return () => {
      aktif = false
    }
  }, [q, kategori, penulis, penerbit, status, sort, hanyaTandai, halaman, versiData])

  // Buku ditambah/diubah dari modal global Header (mis. FAB Tambah Buku):
  // segarkan katalog & ringkasan jumlah judul tersedia.
  useEffect(() => {
    function tanganiBukuBerubah() {
      setVersiData((nilai) => nilai + 1)
    }
    window.addEventListener(EVENT_BUKU_BERUBAH, tanganiBukuBerubah)
    return () => window.removeEventListener(EVENT_BUKU_BERUBAH, tanganiBukuBerubah)
  }, [])

  // Pesan tandaan berasal dari context; teruskan ke slot toast yang sama.
  useEffect(() => {
    if (pesanTandai) {
      setPesanAksi({
        jenis: pesanTandai.toLowerCase().includes('berhasil') ? 'success' : 'info',
        teks: pesanTandai,
      })
    }
  }, [pesanTandai])

  // Tautan langsung /?tambah=1 membuka formulir tambah buku untuk admin
  // (pengganti /admin/buku). Parameter dibersihkan agar tidak membuka ulang
  // formulir saat halaman dimuat ulang atau tombol kembali ditekan.
  useEffect(() => {
    if (sedangMuatSesi || !admin) return
    const params = new URLSearchParams(window.location.search)
    if (params.get('tambah') !== '1') return
    setModalTambah(true)
    params.delete('tambah')
    const sisa = params.toString()
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${sisa ? `?${sisa}` : ''}`
    )
  }, [admin, sedangMuatSesi])

  // Saat filter tandaan aktif, daftar juga mengikuti perubahan tandaan
  // secara langsung tanpa menunggu fetch ulang.
  const daftarTampil = hanyaTandai ? filterBukuTandaan(books, bookIds) : books
  const tokoBuka = statusToko?.isOpen === true
  const bannerLibur = bannerTokoLibur(statusToko)

  const jumlahFilterAktif = hitungFilterAktif(filter)

  const bukaKatalog = () => {
    gulirKeBagian(ID_BAGIAN_KATALOG)
  }

  // Navigasi halaman katalog dipakai bersama oleh kontrol di atas dan bawah daftar.
  const pilihHalamanKatalog = (nomor: number) => {
    setHalaman(nomor)
    gulirKeBagian(ID_BAGIAN_KATALOG)
  }

  const isiKartuJudul = (
    <>
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
        Judul Tersedia
      </p>
      <p className="mt-1 font-serif text-3xl text-[var(--text-primary)]">
        {memuatInfo ? '—' : jumlahTersedia}
      </p>
      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
        judul tersedia di rak toko
      </p>
    </>
  )

  const isiKartuStatus = (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
          Status Toko
        </p>
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{
            backgroundColor:
              statusToko === null
                ? 'var(--status-warning-text)'
                : tokoBuka
                  ? 'var(--status-success-text)'
                  : 'var(--status-danger-text)',
          }}
          aria-hidden="true"
        />
      </div>
      <div className="mt-2">
        {statusToko === null ? (
          <Badge className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 px-3 py-1 text-xs font-semibold text-[var(--text-secondary)]">
            Memeriksa status…
          </Badge>
        ) : tokoBuka ? (
          <Badge className="inline-flex items-center gap-2 rounded-full border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-1 text-xs font-semibold text-[var(--status-success-text)]">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[var(--status-success-text)]"
              aria-hidden="true"
            />
            Toko Buka
          </Badge>
        ) : (
          <Badge className="inline-flex items-center gap-2 rounded-full border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-1 text-xs font-semibold text-[var(--status-danger-text)]">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[var(--status-danger-text)]"
              aria-hidden="true"
            />
            Toko Libur
          </Badge>
        )}
      </div>
      {statusToko && !tokoBuka && statusToko.activeClosureReason && (
        <p className="mt-2 line-clamp-2 text-xs leading-5 text-[var(--text-secondary)]">
          {statusToko.activeClosureReason}
        </p>
      )}
      <p className="mt-2 text-[11px] leading-5 text-[var(--text-secondary)]">
        {statusToko?.lastUpdated
          ? `Diperbarui ${toWIBString(statusToko.lastUpdated)} WIB`
          : 'Status toko diperbarui berkala.'}
      </p>
    </>
  )

  return (
    <BasePage>
      {/* ===================== PEMBERITAHUAN TOKO TUTUP ===================== */}
      {bannerLibur && (
        <div className="sticky top-[65px] z-40">
          <div className={KELAS_KONTAINER}>
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2.5 rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)]/95 px-3.5 py-2 text-[var(--status-warning-text)] shadow-[var(--shadow-soft)] backdrop-blur-sm"
            >
              <span
                aria-hidden="true"
                className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-current text-[11px] font-bold leading-none"
              >
                !
              </span>
              <p className="line-clamp-2 min-w-0 flex-1 text-xs leading-5 sm:text-[13px]">
                <span className="font-semibold">{bannerLibur.judul}</span>{' '}
                <span className="opacity-90">· {bannerLibur.deskripsi}</span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ===================== BANNER HERO + SOROTAN TOKO ===================== */}
      <Section>
        <div>
        <BannerCarousel
          onKelolaBanner={admin ? () => setModalKelolaBanner(true) : undefined}
        />

        {gagalInfo && (
          <div className="mt-4">
            <AlertBanner
              type="warning"
              title="Informasi toko belum dapat dimuat"
              description="Status toko dan jumlah judul sedang tidak tersedia. Silakan muat ulang halaman beberapa saat lagi."
            />
          </div>
        )}

        {/* Sorotan toko ringkas, kontras tinggi, menempel tepat di bawah carousel banner */}
        <div
          className={`${
            gagalInfo ? "mt-4 " : ""
          }grid grid-cols-1 divide-y divide-[var(--border-subtle)] overflow-hidden rounded-b-2xl rounded-t-none border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 shadow-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0`}
        >
          {/* Judul Tersedia — paling kiri; dapat diklik semua pengguna untuk
              menggulir ke bagian Katalog Buku. */}
          <button
            type="button"
            onClick={bukaKatalog}
            title={adalahAdmin ? "Kelola Buku" : "Lihat Katalog"}
            aria-label={adalahAdmin ? "Kelola Buku" : "Lihat Katalog"}
            className="group w-full cursor-pointer p-5 text-left transition hover:bg-[var(--bg-surface-muted)]/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[-2px] focus-visible:outline-[var(--accent-primary)] sm:p-6"
          >
            {isiKartuJudul}
          </button>

          {/* Status Toko — interaktif (modal) hanya untuk Admin Utama */}
          {adminUtama ? (
            <button
              type="button"
              onClick={() => setStatusTerbuka(true)}
              aria-haspopup="dialog"
              title="Ubah status toko"
              aria-label="Ubah status toko"
              className="group w-full cursor-pointer p-5 text-left transition hover:bg-[var(--bg-surface-muted)]/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[-2px] focus-visible:outline-[var(--accent-primary)] sm:p-6"
            >
              {isiKartuStatus}
            </button>
          ) : (
            <div className="p-5 sm:p-6">{isiKartuStatus}</div>
          )}

          {/* Jadwal Pengambilan — informasi booth CFD Klaten */}
          <div className="p-5 sm:p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
              Jadwal Booth
            </p>
            <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
              Setiap Minggu pagi
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{TEKS_BOOTH_CFD}</p>
          </div>
        </div>
        </div>
      </Section>

      {/* ===================== KATALOG BUKU LENGKAP ===================== */}
      <Section
        id={ID_BAGIAN_KATALOG}
        tabIndex={-1}
        className="scroll-mt-24 focus:outline-none"
        title="Katalog Buku"
      >
        {/* Pencarian & tombol Filter (filter lengkap ada di pop-up) */}
        <Card>
          <CardContent>
            <div className="flex w-full flex-wrap items-center gap-2">
              <form
                role="search"
                onSubmit={(event) => {
                  event.preventDefault()
                  setHalaman(1)
                  setVersiData((nilai) => nilai + 1)
                }}
                className="flex min-w-0 w-full items-center gap-2 sm:w-auto"
              >
                <input
                  type="text"
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value)
                    setHalaman(1)
                  }}
                  placeholder="Cari judul, penulis, atau kode buku..."
                  className="w-full min-w-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] sm:w-56 lg:w-64"
                  aria-label="Cari judul, penulis, atau kode buku"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-primary-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]"
                >
                  Cari
                </button>
              </form>

              <button
                type="button"
                onClick={() => setFilterTerbuka(true)}
                aria-haspopup="dialog"
                className="inline-flex shrink-0 items-center gap-2 rounded-md border border-[var(--border-strong)]/60 bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent-soft)] hover:text-[var(--accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]"
              >
                <IkonFilter className="h-4 w-4" aria-hidden="true" />
                <span>Filter</span>
                {jumlahFilterAktif > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent-primary)] px-1.5 text-[11px] font-bold text-[var(--accent-text)]">
                    {jumlahFilterAktif}
                  </span>
                )}
              </button>

              {/* Nomor halaman di sisi kanan tombol Filter. */}
              <PaginationKatalog
                halaman={halaman}
                totalHalaman={totalHalaman}
                disabled={loading}
                onPilih={pilihHalamanKatalog}
              />
            </div>
            {error && (
              <NoticeBox variant="warning" className="mt-2">
                {error}
              </NoticeBox>
            )}
          </CardContent>
        </Card>

        {/* Daftar Buku */}
        <div>
          {loading && (
            <BookGrid aria-busy="true" aria-label="Sedang memuat katalog buku">
              {Array.from({ length: 6 }).map((_, i) => (
                <BookCardSkeleton key={i} />
              ))}
            </BookGrid>
          )}

          {!loading && daftarTampil.length === 0 && (
            <div className="py-8 text-center text-[var(--text-muted)]">
              <span className="text-xl">Tidak ada buku yang sesuai</span>
              <NoticeBox variant="muted" className="mx-auto mt-2 max-w-md text-left">
                Coba filter lain atau kata kunci lain.
              </NoticeBox>
            </div>
          )}

          {!loading && daftarTampil.length > 0 && (
            <BookGrid>
              {daftarTampil.map((book) => (
                <BookCard
                  key={book.id}
                  buku={book}
                  href={`#${ID_BAGIAN_KATALOG}`}
                  bolehAksiBelanja={bolehAksiBelanja}
                  admin={admin}
                  peran={peran}
                  tokoBuka={statusToko ? statusToko.isOpen : undefined}
                  terditandai={bookIds.has(book.id)}
                  onTandai={() => toggleTandai(book.id, book.title)}
                  sedangMenandai={sedangMenandaiId === book.id}
                  onBukuBerubah={() => setVersiData((nilai) => nilai + 1)}
                  onLihatDetail={(buku) => setDetailBuku(buku)}
                />
              ))}
            </BookGrid>
          )}
        </div>

        {/* Navigasi halaman di bawah daftar buku agar mudah dijangkau setelah menggulir. */}
        {totalHalaman > 1 && (
          <div className="mt-4 flex justify-center">
            <PaginationKatalog
              halaman={halaman}
              totalHalaman={totalHalaman}
              disabled={loading}
              onPilih={pilihHalamanKatalog}
              ariaLabel="Navigasi halaman katalog bagian bawah"
            />
          </div>
        )}

        {/* Umpan balik aksi admin/tandaan */}
        <Toast
          open={Boolean(pesanAksi)}
          variant={pesanAksi?.jenis ?? 'info'}
          autoDismissMs={pesanAksi && pesanAksi.jenis !== 'error' ? 4000 : undefined}
          onClose={() => setPesanAksi(null)}
        >
          {pesanAksi?.teks}
        </Toast>
      </Section>

      {/* Pop-up filter katalog: kategori, penulis, penerbit, status, urutan. */}
      <ModalFilterKatalog
        terbuka={filterTerbuka}
        onTutup={() => setFilterTerbuka(false)}
        nilai={filter}
        onUbah={ubahFilter}
        facets={facets}
        admin={admin}
        tampilkanTandai={pengguna?.role === 'CUSTOMER'}
      />

      {/* Modal detail buku — dibuka dari kartu katalog tanpa pindah halaman. */}
      <ModalDetailBuku
        buku={detailBuku}
        terbuka={Boolean(detailBuku)}
        onTutup={() => setDetailBuku(null)}
        admin={admin}
        peran={peran}
        tokoBuka={statusToko ? statusToko.isOpen : undefined}
        terditandai={Boolean(detailBuku && bookIds.has(detailBuku.id))}
        sedangMenandai={
          Boolean(detailBuku) && sedangMenandaiId === detailBuku?.id
        }
        onBukuBerubah={() => setVersiData((nilai) => nilai + 1)}
        onTandai={(detail) => {
          const id = detail.id
          if (id) return toggleTandai(id, detail.title ?? undefined)
        }}
        onKelola={
          admin
            ? (detail) => {
                setDetailBuku(null)
                setBukuKelola({
                  id: detail.id ?? undefined,
                  code: detail.code ?? null,
                  title: detail.title ?? null,
                  author: detail.author ?? null,
                  publisher: detail.publisher ?? null,
                  publishYear: detail.publishYear ?? undefined,
                  imageUrl: detail.imageUrl ?? null,
                  description: detail.description ?? null,
                  sellingPrice: detail.sellingPrice ?? 0,
                  stockTotal: detail.stockTotal ?? 0,
                  status: detail.status ?? undefined,
                  discountType: detail.discountType ?? null,
                  discountValue: detail.discountValue ?? null,
                  discountStartAt: detail.discountStartAt ?? null,
                  discountEndAt: detail.discountEndAt ?? null,
                })
              }
            : undefined
        }
      />

      {admin && (
        <BookFormModal
          open={modalTambah}
          mode="tambah"
          peran={peran}
          onClose={() => setModalTambah(false)}
          onSaved={async () => {
            setModalTambah(false)
            setPesanAksi({ jenis: 'success', teks: 'Buku baru berhasil ditambahkan.' })
            setVersiData((nilai) => nilai + 1)
          }}
        />
      )}

      {/* Modal Kelola Banner — dibuka dari tombol "Kelola Banner" di area banner. */}
      {admin && (
        <ModalKelolaBanner
          terbuka={modalKelolaBanner}
          onTutup={() => setModalKelolaBanner(false)}
          peran={peran}
        />
      )}

      {admin && bukuKelola && (
        <BookFormModal
          open
          mode="edit"
          peran={peran}
          buku={bukuKelola}
          onClose={() => setBukuKelola(null)}
          onSaved={async () => {
            setBukuKelola(null)
            setPesanAksi({ jenis: 'success', teks: 'Berhasil memperbarui data buku.' })
            setVersiData((nilai) => nilai + 1)
          }}
        />
      )}

      {/* Modal status toko — hanya dirender untuk Admin Utama. */}
      {adminUtama && (
        <ModalStatusToko
          terbuka={statusTerbuka}
          onTutup={() => setStatusTerbuka(false)}
          statusAwal={
            statusToko
              ? {
                  isOpen: statusToko.isOpen,
                  activeClosureReason: statusToko.activeClosureReason ?? null,
                  lastUpdated: statusToko.lastUpdated ?? null,
                }
              : null
          }
          onBerhasil={(status: StatusTokoRingkas) => {
            setStatusToko({
              isOpen: status.isOpen,
              activeClosureReason: status.activeClosureReason,
              lastUpdated: status.lastUpdated,
            })
            aturTokoBukaTersimpan(status.isOpen)
          }}
        />
      )}
    </BasePage>
  )
}
