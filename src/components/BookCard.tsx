"use client"

// src/components/BookCard.tsx
// Kartu buku horizontal ringkas untuk katalog, beranda, dan buku ditandai.
// Tema baca gelap hangat, 100% Bahasa Indonesia, tanpa data modal/laba (GR-03).

import Link from 'next/link'
import { Badge } from '@/components/ui'
import { TombolTandaiBuku } from '@/components/TombolTandaiBuku'
import { formatRupiah } from '@/lib/timezone'

export type BukuKartu = {
  id: string
  code?: string | null
  slug?: string | null
  title: string
  author?: string | null
  publisher?: string | null
  imageUrl?: string | null
  sellingPrice: number
  stockTotal: number
  status: string
}

type Props = {
  buku: BukuKartu
  href: string
  /** Tampilkan aksi belanja (tandai & tambah keranjang) untuk pengunjung/Customer. */
  bolehAksiBelanja?: boolean
  /** Tombol + Keranjang hanya untuk Customer saat stok tersedia. */
  bolehTambahKeranjang?: boolean
  /** Tampilkan pintasan kelola untuk akun admin, bukan aksi belanja. */
  admin?: boolean
  sedangMenambah?: boolean
  onTambahKeranjang?: () => void
  pesan?: string | null
  className?: string
}

const labelStatus: Record<string, string> = {
  TERSEDIA: 'Tersedia',
  SEDANG_DIPESAN: 'Sedang Dipesan',
  TERJUAL: 'Terjual',
  NONAKTIF: 'Nonaktif',
}

function varianStatus(status: string): 'success' | 'warning' | 'danger' | 'neutral' {
  if (status === 'TERSEDIA') return 'success'
  if (status === 'SEDANG_DIPESAN') return 'warning'
  if (status === 'TERJUAL') return 'danger'
  return 'neutral'
}

function SampulKosong({ judul }: { judul: string }) {
  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-2 text-center"
      role="img"
      aria-label={`Sampul buku ${judul} belum tersedia`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-7 w-7 text-[var(--accent-primary)]/75"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5H6.5A2.5 2.5 0 0 0 4 21V5.5Zm0 0v15.5M8 7h8M8 10.5h6"
        />
      </svg>
      <span className="text-[10px] leading-4 text-[var(--text-muted)]">Tanpa Sampul</span>
    </div>
  )
}

/**
 * BookCard — judul, penulis, harga, status, dan aksi ringkas di sisi kiri;
 * sampul buku di sisi kanan. Dipakai pada grid 2 kolom desktop / 1 kolom HP.
 */
export function BookCard({
  buku,
  href,
  bolehAksiBelanja = false,
  bolehTambahKeranjang = false,
  admin = false,
  sedangMenambah = false,
  onTambahKeranjang,
  pesan,
  className = '',
}: Props) {
  const status = String(buku.status || '')
  const stok = Number(buku.stockTotal || 0)
  const label = labelStatus[status] ?? (status || 'Tidak diketahui')
  const tampilStok = status === 'TERSEDIA' || stok > 0

  return (
    <article
      className={`group flex h-full items-stretch justify-between gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 transition duration-200 hover:border-[var(--accent-primary)]/60 hover:bg-[var(--bg-elevated)] sm:gap-4 sm:p-4 ${className}`}
    >
      {/* Sisi kiri: informasi utama dan aksi cepat */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={varianStatus(status)} className="rounded-full px-2 py-0.5 text-[10px]">
            {label}
          </Badge>
          {tampilStok && (
            <span className="text-[10px] text-[var(--text-muted)]">Stok {stok}</span>
          )}
        </div>

        <Link
          href={href}
          className="mt-2 block rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          aria-label={`Lihat detail ${buku.title}`}
        >
          <h3
            className="line-clamp-2 text-sm font-bold leading-5 text-[var(--text-primary)] transition group-hover:text-[var(--accent-soft)] sm:text-[15px] sm:leading-6"
            title={buku.title}
          >
            {buku.title}
          </h3>
        </Link>

        {buku.author && (
          <p className="mt-1 line-clamp-1 text-xs text-[var(--text-secondary)]">{buku.author}</p>
        )}

        <p className="mt-2 text-sm font-semibold text-[var(--accent-soft)]">
          {formatRupiah(Number(buku.sellingPrice || 0))}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
          <Link
            href={href}
            className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            Lihat Detail
          </Link>

          {bolehAksiBelanja && (
            <TombolTandaiBuku
              bookId={buku.id}
              judul={buku.title}
              ringkas
              className="!rounded-md !px-2"
            />
          )}

          {bolehTambahKeranjang && onTambahKeranjang && (
            <button
              type="button"
              onClick={onTambahKeranjang}
              disabled={sedangMenambah}
              className="inline-flex items-center rounded-md bg-[var(--accent-primary)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent-text)] transition hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              {sedangMenambah ? 'Menambah...' : '+ Keranjang'}
            </button>
          )}

          {admin && (
            <Link
              href="/admin/buku"
              className="inline-flex items-center rounded-md border border-[var(--border-subtle)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              Kelola Buku
            </Link>
          )}
        </div>

        {pesan && (
          <p
            role="status"
            className={`mt-2 text-[11px] ${
              pesan.startsWith('Berhasil') ? 'text-[var(--status-success-text)]' : 'text-[var(--status-danger-text)]'
            }`}
          >
            {pesan}
          </p>
        )}
      </div>

      {/* Sisi kanan: sampul buku dengan sudut membulat lembut */}
      <Link
        href={href}
        aria-label={`Lihat sampul ${buku.title}`}
        className="relative block w-[84px] shrink-0 self-start overflow-hidden rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] transition group-hover:border-[var(--accent-primary)]/50 sm:w-[104px]"
      >
        <div className="aspect-[3/4] w-full">
          {buku.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={buku.imageUrl}
              alt={`Sampul ${buku.title}`}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <SampulKosong judul={buku.title} />
          )}
        </div>
      </Link>
    </article>
  )
}

export default BookCard
