"use client"

// src/components/BookCard.tsx
// Kartu buku lebar (landscape) dengan latar belakang gelap-hangat eksplisit
// dan konten teks di lapisan z-10 agar selalu terbaca jelas di Mode Gelap
// maupun Mode Cerah. Tidak bergantung pada token tema CSS yang mungkin kosong.
// 100% Bahasa Indonesia, tanpa data modal/laba (GR-03).

import Link from 'next/link'
import { Badge } from '@/components/ui'
import { Bookmark } from 'lucide-react'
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
  /** Buku sudah ditandai (bookmark) atau belum. */
  terditandai?: boolean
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

function SampulKosongMini() {
  return (
    <div className="flex flex-col items-center justify-center gap-1 text-center p-4" role="img" aria-label="Sampul buku belum tersedia">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-8 w-8 text-stone-400"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5H6.5A2.5 2.5 0 0 0 4 21V5.5Zm0 0v15.5M8 7h8M8 10.5h6"
        />
      </svg>
      <span className="text-[10px] font-medium text-stone-400 uppercase tracking-wide">
        Tanpa Sampul
      </span>
    </div>
  )
}

/**
 * BookCard — kartu lebar dengan latar belakang gelap-hangat eksplisit.
 * Semua teks dan tombol berada di lapisan z-10 (text-white) di atas
 * lapisan gambar dan gradien gelap (z-0), sehingga tidak pernah
 * ketutup atau menyatu dengan background.
 */
export function BookCard({
  buku,
  href,
  bolehAksiBelanja = false,
  bolehTambahKeranjang = false,
  terditandai = false,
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
  const hasImage = Boolean(buku.imageUrl)

  return (
    <article
      className={[
        'group relative break-inside-avoid overflow-hidden rounded-[14px] mb-6',
        'border border-stone-700 bg-stone-900 text-stone-100 shadow-sm',
        'transition duration-300 hover:shadow-[var(--shadow-card)]',
        className,
      ].filter(Boolean).join(' ')}
      style={{ background: 'linear-gradient(160deg, #2a211b 0%, #181310 100%)' }}
    >
      {/* Sampul sebagai latar belakang penuh kartu (z-0, di bawah konten) */}
      <div className="relative w-full overflow-hidden rounded-[12px]">
        {buku.imageUrl ? (
          <img
            src={buku.imageUrl}
            alt={`Sampul ${buku.title}`}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover opacity-45 z-0 pointer-events-none"
          />
        ) : (
          <div className="absolute inset-0 h-full w-full z-0 pointer-events-none bg-gradient-to-br from-stone-800/40 via-stone-900/60 to-stone-950/80">
            <SampulKosongMini />
          </div>
        )}

        {/* Lapisan gradien gelap di atas gambar (z-0) agar teks kontras */}
        <div className="absolute inset-0 h-full w-full z-0 pointer-events-none bg-gradient-to-t from-black/90 via-black/55 to-black/30" />
      </div>

      {/* Konten utama: semua teks & tombol di lapisan z-10 (text-white) */}
      <div className="relative z-10 flex flex-col justify-between p-5 text-white">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-2 mb-1">
            <Badge variant={varianStatus(status)} className="rounded-full px-2 py-0.5 text-[10px]">
              {label}
            </Badge>
            {tampilStok && (
              <span className="text-[10px] font-semibold text-stone-300">
                Stok {stok}
              </span>
            )}
          </div>

          <Link
            href={href}
            className="block"
            aria-label={`Lihat detail ${buku.title}`}
          >
            <h3
              className="line-clamp-2 break-words text-sm font-bold leading-snug text-white group-hover:text-stone-200 transition title"
              title={buku.title}
            >
              {buku.title}
            </h3>
          </Link>

          {buku.author && (
            <p className="mt-0.5 line-clamp-1 text-xs text-stone-300">
              {buku.author}
            </p>
          )}

          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-sm font-semibold text-stone-200">
              {formatRupiah(Number(buku.sellingPrice || 0))}
            </span>
          </div>
        </div>

        {/* Tombol aksi di kanan bawah (z-10) */}
        <div className="mt-4 flex flex-wrap items-end justify-end gap-1.5">
          <Link
            href={href}
            className="inline-flex items-center rounded-md border border-stone-600 bg-stone-800 px-2.5 py-1.5 text-[11px] font-semibold text-stone-100 transition hover:bg-stone-700 hover:text-stone-50 hover:border-stone-500"
            aria-label={`Lihat detail ${buku.title}`}
          >
            Lihat Detail
          </Link>

          {bolehTambahKeranjang && onTambahKeranjang && (
            <button
              type="button"
              onClick={onTambahKeranjang}
              disabled={sedangMenambah}
              className="inline-flex cursor-pointer items-center rounded-md bg-stone-600 px-2.5 py-1.5 text-[11px] font-semibold text-stone-100 transition hover:bg-stone-500 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-400"
            >
              {sedangMenambah ? '...' : '+ Keranjang'}
            </button>
          )}

          {bolehAksiBelanja && (
            <button
              type="button"
              onClick={() => {}}
              aria-label={
                terditandai
                  ? "Hapus dari daftar ditandai"
                  : "Tambah ke daftar ditandai"
              }
              className={[
                "inline-flex cursor-pointer items-center rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition",
                terditandai
                  ? "bg-[var(--accent-primary)] text-[var(--accent-text)] hover:bg-[var(--accent-primary-hover)]"
                  : "bg-stone-800 border border-stone-600 text-stone-300 hover:bg-stone-700 hover:text-stone-100 hover:border-stone-500",
                "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-400",
              ].join(" ")}
            >
              {terditandai ? (
                <Bookmark className="h-5 w-5 fill-current" />
              ) : (
                <Bookmark className="h-5 w-5" />
              )}
            </button>
          )}

          {admin && (
            <Link
              href="/admin/buku"
              className="inline-flex items-center rounded-md border border-stone-600 bg-stone-800 px-2.5 py-1.5 text-[11px] font-semibold text-stone-300 transition hover:bg-stone-700 hover:text-stone-100 hover:border-stone-400"
            >
              Kelola Buku
            </Link>
          )}
        </div>
      </div>

      {pesan && (
        <p
          role="status"
          className={`mt-2 text-[11px] ${
            pesan.startsWith('Berhasil') ? 'text-stone-300' : 'text-red-400'
          }`}
        >
          {pesan}
        </p>
      )}
    </article>
  )
}

export default BookCard
