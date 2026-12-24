"use client"

// src/app/ditandai/page.tsx
// Halaman Buku Ditandai (wishlist) untuk Customer.
// 100% Bahasa Indonesia. Otorisasi tetap diverifikasi API/server (GR-02).

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { TandaiBukuProvider, useTandaiBuku } from '@/components/TandaiBukuContext'
import { BookCard, type BukuKartu } from '@/components/BookCard'
import { BatasanPelanggan } from '@/components/BatasanPelanggan'
import { ModalDetailBuku } from '@/components/ModalDetailBuku'
import { Button, Card, NoticeBox, Page, PageHeader, Section, BookGrid, Toast } from '@/components/ui'
import { bukaModalAuth } from '@/lib/authKlien'

type BukuDitandai = {
  id: string
  code: string
  slug: string
  title: string
  author: string
  publisher: string | null
  publishYear?: number | null
  imageUrl: string | null
  sellingPrice: number
  stockTotal: number
  status: string
  kategori: string
  kategoriList?: string[] | null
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
  const [detailBuku, setDetailBuku] = useState<BukuKartu | null>(null)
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
        subtitle={`${daftarTampil.length} buku tersimpan. Cek ketersediaannya saat berkunjung ke booth CFD Klaten.`}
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
                return (
                  <BookCard
                    key={book.id}
                    buku={book}
                    href="/katalog"
                    bolehAksiBelanja
                    terditandai
                    onTandai={() => toggleTandai(book.id, book.title)}
                    sedangMenandai={sedangMenandaiId === book.id}
                    onLihatDetail={(buku) => setDetailBuku(buku)}
                  />
                )
              })}
            </BookGrid>
          </Section>
        )}

        <ModalDetailBuku
          buku={detailBuku}
          terbuka={Boolean(detailBuku)}
          onTutup={() => setDetailBuku(null)}
        />
    </Page>
  )
}
