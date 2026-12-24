"use client"

import { useState, useEffect } from 'react'
import dynamic from 'next/dynamic'
import BannerCarousel from '@/components/BannerCarousel'
import { BookCard, type BukuKartu } from '@/components/BookCard'
import { ModalDetailBuku } from '@/components/ModalDetailBuku'
import type { BukuModalData } from '@/components/admin/BookFormModal'
import { TandaiBukuProvider, useTandaiBuku } from '@/components/TandaiBukuContext'
import {
  BookGrid,
  Button,
  Card,
  CardContent,
  NoticeBox,
  Page,
  PageHeader,
  Section,
  Toast,
} from '@/components/ui'
import { filterBukuTandaan } from '@/lib/tandaiBuku'
import { adminDilarangBelanja, bolehTampilAksiBelanja } from '@/lib/aksesBelanja'

// Formulir tambah buku dimuat saat dibutuhkan (hanya dipakai admin) agar
// pengunjung/Customer tidak mengunduh bundel pengelolaan buku.
const BookFormModal = dynamic(
  () => import('@/components/admin/BookFormModal').then((mod) => mod.BookFormModal),
  { ssr: false }
)

const ModalMasterData = dynamic(
  () => import('@/components/admin/ModalMasterData').then((mod) => mod.ModalMasterData),
  { ssr: false }
)

type Facets = {
  kategori: Array<{ value: string; label: string }>
  penulis: string[]
  penerbit: string[]
}

const facetsKosong: Facets = { kategori: [], penulis: [], penerbit: [] }

// Helper ambil query dari URL
function useQueryParams() {
  const [q, setQ] = useState<string>('')
  const [kategori, setKategori] = useState<string>('')
  const [penulis, setPenulis] = useState<string>('')
  const [penerbit, setPenerbit] = useState<string>('')
  const [status, setStatus] = useState<string>('TERSEDIA')
  const [sort, setSort] = useState<'terbaru' | 'harga_rendah' | 'harga_tinggi'>('terbaru')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setQ(params.get('q') || '')
    setKategori(params.get('kategori') || '')
    setPenulis(params.get('penulis') || '')
    setPenerbit(params.get('penerbit') || '')
    setStatus(params.get('status') || 'TERSEDIA')
    setSort(params.get('sort') as any || 'terbaru')
  }, [])

  return {
    q, setQ, kategori, setKategori, penulis, setPenulis,
    penerbit, setPenerbit, status, setStatus, sort, setSort,
  }
}

export default function KatalogPage() {
  return (
    <TandaiBukuProvider>
      <KatalogKonten />
    </TandaiBukuProvider>
  )
}

function KatalogKonten() {
  const {
    q, setQ, kategori, setKategori, penulis, setPenulis,
    penerbit, setPenerbit, status, setStatus, sort, setSort,
  } = useQueryParams()
  const [books, setBooks] = useState<any[]>([])
  const [facets, setFacets] = useState<Facets>(facetsKosong)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [hanyaTandai, setHanyaTandai] = useState(false)

  // Sesi pembeli & daftar tandaan dibaca sekali oleh context. Tombol "Tandai"
  // tidak ditampilkan untuk Admin Utama/Admin Biasa; otorisasi akhir tetap
  // diverifikasi server (GR-02). Mode Katalog Publik: tombol keranjang dihapus
  // karena pembelian dilakukan langsung di booth CFD Klaten.
  const {
    pengguna,
    bookIds,
    sedangMuat: sedangMuatSesi,
    pesan: pesanTandai,
    toggle: toggleTandai,
    sedangMengubah: sedangMenandaiId,
  } = useTandaiBuku()
  const admin = adminDilarangBelanja(pengguna?.role)
  const bolehAksiBelanja = bolehTampilAksiBelanja(pengguna?.role, sedangMuatSesi)
  // Penanda muat ulang untuk perubahan buku oleh admin (tambah/ubah/hapus).
  const [versiData, setVersiData] = useState(0)
  const [modalTambah, setModalTambah] = useState(false)
  const [modalMaster, setModalMaster] = useState(false)
  // Modal pop-up detail buku: dibuka dari kartu tanpa pindah halaman sehingga
  // filter & posisi scroll tetap terjaga.
  const [detailBuku, setDetailBuku] = useState<BukuKartu | null>(null)
  const [bukuKelola, setBukuKelola] = useState<BukuModalData | null>(null)
  // Satu slot umpan balik aksi: tampil sebagai toast mengambang di bawah
  // navbar sehingga tidak menggeser tata letak halaman.
  const [pesanAksi, setPesanAksi] = useState<{
    jenis: 'success' | 'error' | 'info'
    teks: string
  } | null>(null)

  // Pesan tandaan berasal dari context; teruskan ke slot toast yang sama.
  useEffect(() => {
    if (pesanTandai) {
      setPesanAksi({
        jenis: pesanTandai.toLowerCase().includes('berhasil') ? 'success' : 'info',
        teks: pesanTandai,
      })
    }
  }, [pesanTandai])

  // Fetch hanya bergantung pada nilai primitif filter. Fungsi fetch dibuat
  // di dalam effect (bukan fungsi non-memoized di dependency), dan status
  // loading selalu dimatikan di finally meskipun request gagal.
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
        })
        if (hanyaTandai) params.set('tandai', '1')
        const res = await fetch(`/api/katalog?${params.toString()}`, {
          cache: 'no-store',
        })
        if (!res.ok) throw new Error('Gagal mengambil data')
        const data = await res.json()
        if (!aktif) return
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
  }, [q, kategori, penulis, penerbit, status, sort, hanyaTandai, versiData])

  // Tautan langsung /katalog?tambah=1 membuka formulir tambah buku untuk admin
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

  const pilihFilter = 'w-full min-w-0 max-w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-transparent'

  return (
    <Page>
      <PageHeader
        title="Katalog Buku"
        subtitle="Cari dan filter koleksi buku Akira Books. Pembelian langsung di booth CFD Klaten setiap Minggu pagi."
        actions={
          admin ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setPesanAksi(null)
                  setModalMaster(true)
                }}
                disabled={sedangMuatSesi}
              >
                Kelola Data Master
              </Button>
              <Button
                onClick={() => {
                  setPesanAksi(null)
                  setModalTambah(true)
                }}
                disabled={sedangMuatSesi}
              >
                + Tambah Buku Baru
              </Button>
            </div>
          ) : undefined
        }
      />

      <Toast
        open={Boolean(pesanAksi)}
        variant={pesanAksi?.jenis ?? 'info'}
        autoDismissMs={pesanAksi && pesanAksi.jenis !== 'error' ? 4000 : undefined}
        onClose={() => setPesanAksi(null)}
      >
        {pesanAksi?.teks}
      </Toast>

      {/* Banner Promosi */}
      <Section>
        <BannerCarousel />
      </Section>

      {/* Pencarian & Filter — kotak pencarian tampil langsung tanpa header ganda */}
      <Section>
        <div id="pencarian" className="scroll-mt-28 border-b border-[var(--border-subtle)] pb-4 pt-1 sm:pt-2">
          <Card>
            <CardContent className="p-4 sm:p-6">
              <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {/* Pencarian + Bersihkan: satu sel penuh di HP, satu kolom di desktop */}
                <div className="flex w-full min-w-0 max-w-full flex-col gap-2 sm:col-span-2 sm:flex-row lg:col-span-1">
                  <input
                    type="text"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Cari judul, penulis, atau kode buku..."
                    className="w-full min-w-0 max-w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-transparent sm:flex-1"
                    aria-label="Cari judul, penulis, atau kode buku"
                  />
                  <button
                    type="button"
                    onClick={() => setQ('')}
                    className="w-full min-w-0 max-w-full rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-primary-hover)] sm:w-auto sm:shrink-0"
                    aria-label="Bersihkan pencarian"
                  >
                    Bersihkan
                  </button>
                </div>

                {/* Filter responsif: 1 kolom di HP, 2 di tablet, 3 di desktop */}
                <select
                  value={kategori}
                  onChange={(e) => {
                    setKategori(e.target.value)
                    setQ('')
                  }}
                  className={pilihFilter}
                  aria-label="Filter kategori"
                >
                  <option value="">Semua Kategori</option>
                  {facets.kategori.map((item) => (
                    <option key={item.value} value={item.value}>{item.label}</option>
                  ))}
                </select>

                <select
                  value={penulis}
                  onChange={(e) => setPenulis(e.target.value)}
                  className={pilihFilter}
                  aria-label="Filter penulis"
                >
                  <option value="">Semua Penulis</option>
                  {facets.penulis.map((nama) => (
                    <option key={nama} value={nama}>{nama}</option>
                  ))}
                </select>

                <select
                  value={penerbit}
                  onChange={(e) => setPenerbit(e.target.value)}
                  className={pilihFilter}
                  aria-label="Filter penerbit"
                >
                  <option value="">Semua Penerbit</option>
                  {facets.penerbit.map((nama) => (
                    <option key={nama} value={nama}>{nama}</option>
                  ))}
                </select>

                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className={pilihFilter}
                  aria-label="Filter status"
                >
                  <option value="TERSEDIA">Tersedia</option>
                  <option value="SEDANG_DIPESAN">Sedang Dipesan</option>
                  <option value="TERJUAL">Terjual</option>
                  {admin && <option value="NONAKTIF">Nonaktif</option>}
                </select>

                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as any)}
                  className={pilihFilter}
                  aria-label="Urutkan buku"
                >
                  <option value="terbaru">Terbaru</option>
                  <option value="harga_rendah">Harga Rendah</option>
                  <option value="harga_tinggi">Harga Tinggi</option>
                </select>

                {pengguna?.role === 'CUSTOMER' && (
                  <label className="inline-flex w-full min-w-0 max-w-full cursor-pointer items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={hanyaTandai}
                      onChange={(e) => setHanyaTandai(e.target.checked)}
                      aria-label="Hanya Buku Ditandai"
                      className="h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
                    />
                    <span className="min-w-0">Hanya Buku Ditandai</span>
                  </label>
                )}
              </div>
              {error && (
                <NoticeBox variant="warning" className="mt-2">
                  {error}
                </NoticeBox>
              )}
            </CardContent>
          </Card>
        </div>
      </Section>

      {/* Buku Grid */}
      <Section>
        <div>
          {loading && (
            <div className="text-center py-8">
              <span className="animate-spin inline-block mr-2"></span>
              <span>Memuat...</span>
            </div>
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
              {daftarTampil.map((book) => {
                return (
                  <BookCard
                    key={book.id}
                    buku={book}
                    href="/katalog"
                    bolehAksiBelanja={bolehAksiBelanja}
                    admin={admin}
                    peran={pengguna?.role ?? null}
                    terditandai={bookIds.has(book.id)}
                    onTandai={() => toggleTandai(book.id, book.title)}
                    sedangMenandai={sedangMenandaiId === book.id}
                    onBukuBerubah={() => setVersiData((nilai) => nilai + 1)}
                    onLihatDetail={(buku) => setDetailBuku(buku)}
                  />
                )
              })}
            </BookGrid>
          )}
        </div>
      </Section>

      <ModalDetailBuku
        buku={detailBuku}
        terbuka={Boolean(detailBuku)}
        onTutup={() => setDetailBuku(null)}
        admin={admin}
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
          peran={pengguna?.role ?? null}
          onClose={() => setModalTambah(false)}
          onSaved={async () => {
            setModalTambah(false)
            setPesanAksi({ jenis: 'success', teks: 'Buku baru berhasil ditambahkan.' })
            setVersiData((nilai) => nilai + 1)
          }}
        />
      )}

      {admin && (
        <ModalMasterData
          open={modalMaster}
          onClose={() => setModalMaster(false)}
          onBerubah={() => setVersiData((nilai) => nilai + 1)}
        />
      )}

      {admin && bukuKelola && (
        <BookFormModal
          open
          mode="edit"
          peran={pengguna?.role ?? null}
          buku={bukuKelola}
          onClose={() => setBukuKelola(null)}
          onSaved={async () => {
            setBukuKelola(null)
            setPesanAksi({ jenis: 'success', teks: 'Berhasil memperbarui data buku.' })
            setVersiData((nilai) => nilai + 1)
          }}
        />
      )}
    </Page>
  )
}
