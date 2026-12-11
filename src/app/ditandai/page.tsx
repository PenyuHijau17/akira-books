"use client"

// src/app/ditandai/page.tsx
// Halaman Buku Ditandai (wishlist) untuk Customer.
// 100% Bahasa Indonesia. Otorisasi tetap diverifikasi API/server (GR-02).

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { TandaiBukuProvider, useTandaiBuku } from '@/components/TandaiBukuContext'
import { BookCard } from '@/components/BookCard'
import { BatasanPelanggan } from '@/components/BatasanPelanggan'
import { Button, Card, NoticeBox, Page, PageHeader, Section, BookGrid, Toast } from '@/components/ui'
import { slugBuku } from '@/lib/slugBuku'
import { bukaModalAuth } from '@/lib/authKlien'
import { beritahuKeranjangBerubah } from '@/lib/keranjangKlien'

type BukuDitandai = {
  id: string
  code: string
  slug: string
  title: string
  author: string
  publisher: string
  imageUrl: string | null
  sellingPrice: number
  stockTotal: number
  status: string
  kategori: string
}

export default function DitandaiPage() {
  return (
    <BatasanPelanggan>
      <TandaiBukuProvider>
        <DaftarBukuDitandai />
      </TandaiBukuProvider>
    </BatasanPelanggan>
  )
}

function DaftarBukuDitandai() {
  const {
    pengguna,
    bookIds,
    sedangMuat: sedangMuatSesi,
    pesan: pesanTandai,
    toggle: toggleTandai,
    sedangMengubah: sedangMenandaiId,
  } = useTandaiBuku()
  const [books, setBooks] = useState<BukuDitandai[]>([])
  const [sedangMuat, setSedangMuat] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [menambahId, setMenambahId] = useState<string | null>(null)
  // Satu slot umpan balik aksi: tampil sebagai toast mengambang di bawah navbar.
  const [pesanAksi, setPesanAksi] = useState<{
    jenis: 'success' | 'error' | 'info'
    teks: string
  } | null>(null)

  // Pesan tandaan dari context ikut tampil lewat slot toast yang sama.
  useEffect(() => {
    if (pesanTandai) {
      setPesanAksi({
        jenis: pesanTandai.toLowerCase().includes('berhasil') ? 'success' : 'info',
        teks: pesanTandai,
      })
    }
  }, [pesanTandai])

  useEffect(() => {
    if (sedangMuatSesi) return

    if (pengguna?.role !== 'CUSTOMER') {
      setSedangMuat(false)
      return
    }

    let aktif = true
    setSedangMuat(true)
    setError(null)

    fetch('/api/tandai-buku?detail=1', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Gagal mengambil buku ditandai')
        return res.json()
      })
      .then((data) => {
        if (aktif) setBooks(Array.isArray(data?.books) ? data.books : [])
      })
      .catch((e: any) => {
        if (aktif) setError(e?.message || 'Terjadi kesalahan')
      })
      .finally(() => {
        if (aktif) setSedangMuat(false)
      })

    return () => {
      aktif = false
    }
  }, [pengguna, sedangMuatSesi])

  async function tambahKeKeranjang(book: BukuDitandai) {
    setMenambahId(book.id)
    setPesanAksi(null)
    try {
      const res = await fetch('/api/keranjang', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookId: book.id, quantity: 1 }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || 'Gagal menambah buku ke keranjang')
      beritahuKeranjangBerubah()
      setPesanAksi({ jenis: 'success', teks: 'Buku berhasil ditambahkan ke keranjang.' })
    } catch (e: any) {
      setPesanAksi({
        jenis: 'error',
        teks: e?.message || 'Gagal menambah buku ke keranjang.',
      })
    } finally {
      setMenambahId(null)
    }
  }

  // Ikut berubah seketika saat tandaan dihapus dari halaman ini.
  const daftarTampil = books.filter((book) => bookIds.has(book.id))

  if (sedangMuatSesi || sedangMuat) {
    return (
      <div className="min-h-screen p-8 text-center text-[var(--text-secondary)]">
        Memuat buku ditandai...
      </div>
    )
  }

  if (pengguna?.role !== 'CUSTOMER') {
    return (
      <Page>
        <PageHeader
          title="Buku Ditandai"
          notice="Silakan masuk sebagai pelanggan untuk menyimpan dan melihat buku yang Anda incar."
          noticeVariant="info"
          actions={
            <Button onClick={() => bukaModalAuth('masuk')}>Masuk Sekarang</Button>
          }
        />
      </Page>
    )
  }

  return (
    <Page>
      <PageHeader
        title="Buku Ditandai"
        subtitle={`${daftarTampil.length} buku tersimpan. Kini lebih mudah ditemukan saat hendak dibeli.`}
        badge={
          <nav
            aria-label="Lokasi halaman"
            className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-secondary)]"
          >
            <Link
              href="/katalog"
              className="font-medium text-[var(--accent-primary)] underline decoration-[var(--accent-primary)]/40 underline-offset-4 hover:text-[var(--text-primary)]"
            >
              Katalog
            </Link>
            <span aria-hidden="true">›</span>
            <span>Buku Ditandai</span>
          </nav>
        }
        actions={
            <Link
              href="/katalog"
              className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
            >
              Jelajahi Katalog
            </Link>
          }
        />

        {error && (
          <Section>
            <NoticeBox variant="warning" className="mb-4 text-sm">
              {error}
            </NoticeBox>
          </Section>
        )}
        {pesanAksi && (
          <Toast
            open={Boolean(pesanAksi)}
            variant={pesanAksi.jenis}
            autoDismissMs={pesanAksi.jenis === 'error' ? undefined : 4000}
            onClose={() => setPesanAksi(null)}
          >
            {pesanAksi.teks}
          </Toast>
        )}

        {daftarTampil.length === 0 ? (
          <Section title="Belum Ada Buku Ditandai">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-[var(--text-secondary)]">
              <p className="font-medium">Belum ada buku yang ditandai.</p>
              <NoticeBox variant="muted" className="mx-auto mt-3 max-w-md text-left text-sm">
                Tekan tombol Tandai pada buku di katalog untuk menyimpannya di sini.
              </NoticeBox>
            </div>
          </Section>
        ) : (
          <Section>
            <BookGrid>
              {daftarTampil.map((book) => {
                const slug = encodeURIComponent(
                  book.slug || slugBuku(book.title, book.code) || book.code || book.id
                )
                const bisaBeli = book.status === 'TERSEDIA' && Number(book.stockTotal) > 0

                return (
                  <BookCard
                    key={book.id}
                    buku={book}
                    href={`/katalog/${slug}`}
                    bolehAksiBelanja
                    bolehTambahKeranjang={bisaBeli}
                    terditandai
                    onTandai={() => toggleTandai(book.id, book.title)}
                    sedangMenandai={sedangMenandaiId === book.id}
                    sedangMenambah={menambahId === book.id}
                    onTambahKeranjang={() => tambahKeKeranjang(book)}
                  />
                )
              })
              }
            </BookGrid>
          </Section>
        )}
    </Page>
  )
}
