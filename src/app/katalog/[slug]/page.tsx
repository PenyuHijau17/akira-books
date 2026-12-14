"use client"

// src/app/katalog/[slug]/page.tsx
// Next.js 16 + Cache Components: params dinamis berupa Promise. Nilainya
// di-resolve di dalam effect (bukan dibaca sinkron saat render), sehingga
// prerender tidak terhalang dan tidak muncul Issue "useParams outside Suspense".
// Pola ini sama dengan halaman /pesanan/[id].
//
// Tampilan detail sengaja ringan: sampul vertikal proporsional di samping
// judul, informasi utama di kolom kiri, dan kartu transaksi di kanan.
// GR-03: DTO publik tidak memuat costPrice/riwayat modal.

import { useEffect, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  NoticeBox,
  Page,
  PageHeader,
  Section,
  Toast,
} from '@/components/ui'
import { TandaiBukuProvider, useTandaiBuku } from '@/components/TandaiBukuContext'
import { TombolTandaiBuku } from '@/components/TombolTandaiBuku'
import { kondisiBukuTampilan } from '@/lib/kondisiBuku'
import { adminDilarangBelanja, bolehTampilAksiBelanja } from '@/lib/aksesBelanja'
import { beritahuKeranjangBerubah } from '@/lib/keranjangKlien'
import { hitungDiskonSatuan, labelPersenDiskon } from '@/lib/diskon'

type StatusBadgeVariant = 'success' | 'warning' | 'danger' | 'neutral'

const labelStatusBuku: Record<string, string> = {
  TERSEDIA: 'Tersedia',
  SEDANG_DIPESAN: 'Sedang Dipesan',
  TERJUAL: 'Terjual',
  NONAKTIF: 'Nonaktif',
}

function variantStatusBuku(status?: string): StatusBadgeVariant {
  switch (status) {
    case 'TERSEDIA':
      return 'success'
    case 'SEDANG_DIPESAN':
      return 'warning'
    case 'TERJUAL':
      return 'danger'
    default:
      return 'neutral'
  }
}

export default function DetailBukuPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  return (
    <TandaiBukuProvider>
      <DetailBukuKonten params={params} />
    </TandaiBukuProvider>
  )
}

function DetailBukuKonten({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  // null = params belum selesai dibaca; '' = slug tidak ada.
  const [slug, setSlug] = useState<string | null>(null)
  const [book, setBook] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Satu slot umpan balik aksi: toast mengambang di bawah navbar.
  const [pesanAksi, setPesanAksi] = useState<{
    jenis: 'success' | 'error' | 'info'
    teks: string
  } | null>(null)
  const [sedangMenambah, setSedangMenambah] = useState(false)
  // Waktu acuan diskon: deterministik saat prerender, lalu diperbarui di klien.
  const [waktuDiskon, setWaktuDiskon] = useState<Date>(() => new Date(0))
  useEffect(() => {
    setWaktuDiskon(new Date())
  }, [])
  const {
    pengguna,
    sedangMuat: sedangMuatSesi,
    pesan: pesanTandai,
  } = useTandaiBuku()

  // Pesan tandaan dari context ikut tampil lewat slot toast yang sama.
  useEffect(() => {
    if (pesanTandai) {
      setPesanAksi({
        jenis: pesanTandai.toLowerCase().includes('berhasil') ? 'success' : 'info',
        teks: pesanTandai,
      })
    }
  }, [pesanTandai])
  // Admin tidak melihat aksi belanja; cukup info stok dan pintas kelola.
  const admin = adminDilarangBelanja(pengguna?.role)
  const bolehAksiBelanja = bolehTampilAksiBelanja(pengguna?.role, sedangMuatSesi)

  // Diskon produk aktif (bila ada) untuk harga coret + harga final.
  const hargaBuku = hitungDiskonSatuan(
    Number(book?.sellingPrice || 0),
    {
      discountType: book?.discountType,
      discountValue: book?.discountValue,
      discountStartAt: book?.discountStartAt,
      discountEndAt: book?.discountEndAt,
    },
    waktuDiskon
  )

  useEffect(() => {
    let aktif = true
    params
      .then((p) => {
        if (aktif) setSlug(String(p?.slug || ''))
      })
      .catch(() => {
        if (aktif) setSlug('')
      })
    return () => {
      aktif = false
    }
  }, [params])

  async function tambahKeKeranjang() {
    if (!book?.id) return
    setSedangMenambah(true)
    setPesanAksi(null)
    try {
      const res = await fetch('/api/keranjang', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookId: book.id, quantity: 1 }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Gagal menambah ke keranjang')
      beritahuKeranjangBerubah()
      setPesanAksi({ jenis: 'success', teks: 'Buku berhasil ditambahkan ke keranjang.' })
    } catch (e: any) {
      setPesanAksi({
        jenis: 'error',
        teks: e?.message === 'Tidak diizinkan'
          ? 'Silakan masuk sebagai pelanggan untuk menambah buku ke keranjang.'
          : e?.message || 'Terjadi kesalahan saat menambah ke keranjang',
      })
    } finally {
      setSedangMenambah(false)
    }
  }

  useEffect(() => {
    // Masih menunggu params dari Next.js; jangan mengubah status loading.
    if (slug === null) return

    if (!slug) {
      setError('Buku tidak ditemukan')
      setLoading(false)
      return
    }

    let aktif = true
    setLoading(true)
    setError(null)

    async function muatDetail() {
      try {
        const res = await fetch(`/api/katalog/${encodeURIComponent(slug as string)}`, {
          cache: 'no-store',
        })
        if (!res.ok) throw new Error('Buku tidak ditemukan')
        const data = await res.json()
        const ditemukan = Array.isArray(data?.books)
          ? data.books[0]
          : data?.book ?? null
        if (!ditemukan) throw new Error('Buku tidak ditemukan')
        if (aktif) setBook(ditemukan)
      } catch (e: any) {
        if (aktif) setError(e?.message || 'Terjadi kesalahan')
      } finally {
        if (aktif) setLoading(false)
      }
    }

    muatDetail()
    return () => {
      aktif = false
    }
  }, [slug])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <span className="mr-2 inline-block animate-spin" aria-hidden="true" />
        <span>Memuat detail buku...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-4 text-center text-[var(--status-danger-text)]">
        <h3 className="font-serif text-lg font-semibold">Terjadi Kesalahan</h3>
        <NoticeBox variant="warning" className="mx-auto mt-3 max-w-lg text-left">
          {error}
        </NoticeBox>
        <a href="/katalog" className="mt-3 inline-block text-sm font-semibold text-[var(--accent-primary)] hover:text-[var(--text-primary)]">
          Kembali ke Katalog
        </a>
      </div>
    )
  }

  if (!book) return null

  // API memakai imageUrl; coverUrl juga diterima bila suatu hari dipakai.
  const sampul = String(book.imageUrl || book.coverUrl || '').trim()
  const kondisi = kondisiBukuTampilan(book)
  const statusLabel = labelStatusBuku[book.status] || String(book.status || '')

  return (
    <Page>
      <Toast
        open={Boolean(pesanAksi)}
        variant={pesanAksi?.jenis ?? 'info'}
        autoDismissMs={pesanAksi && pesanAksi.jenis !== 'error' ? 4000 : undefined}
        onClose={() => setPesanAksi(null)}
      >
        {pesanAksi?.teks}
      </Toast>

      <PageHeader
        title={book.title || 'Detail Buku'}
        subtitle={
          <span>
            <span className="font-medium text-[var(--accent-primary)]">{book.author}</span>
            {' · '}
            {book.publisher} · {book.publishYear}
          </span>
        }
        badge={
          <nav aria-label="Lokasi halaman" className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-secondary)]">
            <a href="/katalog" className="font-medium text-[var(--accent-primary)] underline decoration-[var(--accent-primary)]/40 underline-offset-4 hover:text-[var(--text-primary)]">
              Kembali ke Katalog
            </a>
            <span aria-hidden="true">›</span>
            <span className="truncate">{book.title || 'Detail Buku'}</span>
          </nav>
        }
      />

      <Section>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          {/* Kolom kiri: sampul proporsional + informasi utama */}
          <div className="grid gap-6 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-start">
            <div className="mx-auto w-32 sm:mx-0 sm:w-36">
              {sampul ? (
                <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] shadow-sm">
                  <img
                    src={sampul}
                    alt={`Sampul buku ${book.title || ''}`}
                    className="aspect-[2/3] h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div
                  role="img"
                  aria-label={`Sampul buku ${book.title || ''} belum tersedia`}
                  className="flex aspect-[2/3] w-full flex-col items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-center shadow-sm"
                >
                  <span aria-hidden="true" className="font-serif text-4xl leading-none text-[var(--accent-primary)]/45">
                    A
                  </span>
                  <span className="mt-3 px-2 text-[10px] leading-tight text-[var(--text-secondary)]">
                    Sampul belum tersedia
                  </span>
                </div>
              )}
            </div>
  
            <div className="min-w-0 space-y-4">
              <div aria-label="Kategori dan kondisi buku" className="flex flex-wrap gap-2">
                {book.kategori && <Badge variant="info">{book.kategori}</Badge>}
                <Badge variant={kondisi === 'Bekas' ? 'warning' : 'success'}>
                  Kondisi: {kondisi}
                </Badge>
                {statusLabel && (
                  <Badge variant={variantStatusBuku(book.status)}>{statusLabel}</Badge>
                )}
              </div>
  
              {book.description && (
                <Card>
                  <CardHeader>
                    <h2 className="font-serif text-base font-semibold text-[var(--text-primary)]">Deskripsi</h2>
                  </CardHeader>
                  <CardContent>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)]">
                      {book.description}
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
  
          {/* Kolom kanan: kartu transaksi ringkas */}
          <Card className="lg:sticky lg:top-24">
            <CardHeader>
              <h2 className="font-serif text-base font-semibold text-[var(--text-primary)]">
                {admin ? 'Informasi Stok & Harga' : 'Informasi Pembelian'}
              </h2>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">Harga Jual</p>
                {hargaBuku.nominalDiskon > 0 && (
                  <p className="mt-1 text-sm text-[var(--text-muted)] line-through">
                    Rp {hargaBuku.hargaNormal.toLocaleString('id-ID')}
                  </p>
                )}
                <p className="mt-1 text-3xl font-bold text-[var(--text-primary)]">
                  Rp {hargaBuku.hargaFinal.toLocaleString('id-ID')}
                </p>
                {hargaBuku.nominalDiskon > 0 && (
                  <span className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Badge variant="danger" className="rounded-full px-2 py-0.5 text-[10px]">
                      {labelPersenDiskon({
                        hargaNormal: hargaBuku.hargaNormal,
                        nominalDiskon: hargaBuku.nominalDiskon,
                      }) ?? 'Diskon'}
                    </Badge>
                    <Badge variant="neutral" className="rounded-full px-2 py-0.5 text-[10px]">
                      Hemat Rp {hargaBuku.nominalDiskon.toLocaleString('id-ID')}
                    </Badge>
                  </span>
                )}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">Stok Tersedia</p>
                <p className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
                  {Number(book.stockTotal || 0)} eksemplar
                </p>
              </div>
            </CardContent>
            <CardFooter>
              {!sedangMuatSesi && admin ? (
                <a
                  href="/katalog"
                  className="inline-flex w-full items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                >
                  Kelola di Katalog
                </a>
              ) : bolehAksiBelanja ? (
                <div className="w-full space-y-2">
                  <Button
                    onClick={tambahKeKeranjang}
                    isLoading={sedangMenambah}
                    loadingText="Menambah..."
                    disabled={!book.id || Number(book.stockTotal || 0) <= 0}
                    className="w-full"
                  >
                    Tambah ke Keranjang
                  </Button>
                  <div className="grid grid-cols-2 gap-2">
                    <TombolTandaiBuku
                      bookId={book.id || ''}
                      judul={book.title || ''}
                      className="w-full justify-center"
                    />
                    <a
                      href="/keranjang"
                      className="inline-flex items-center justify-center rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                    >
                      Lihat Keranjang
                    </a>
                  </div>
                </div>
              ) : null}
            </CardFooter>
          </Card>
        </div>
      </Section>
    </Page>
  )
}
