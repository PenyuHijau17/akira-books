"use client"

// src/components/BookCard.tsx
// Kartu buku lebar (landscape) dengan sampul sebagai latar belakang di sisi
// kanan yang memudar mulus ke arah kiri, lalu menyatu dengan warna dasar kartu
// gelap-hangat (mirip kartu profil Trakteer). Konten teks & tombol berada di
// lapisan z-10 di sisi kiri agar selalu kontras dan terbaca jelas di Mode Gelap
// maupun Mode Cerah. Tidak bergantung pada token tema CSS yang mungkin kosong.
// Untuk akun admin, tombol "Edit" membuka BookFormModal langsung di halaman
// (tanpa pindah rute) dan kartu diperbarui setelah simpan.
// 100% Bahasa Indonesia, tanpa data modal/laba (GR-03).

import { useEffect, useState } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { Badge } from '@/components/ui'
import { Bookmark } from 'lucide-react'
import type { BukuModalData } from '@/components/admin/BookFormModal'
import { formatRupiah } from '@/lib/timezone'

// Modal admin dimuat saat dibutuhkan agar halaman publik (Beranda/Katalog)
// tidak ikut mengirim bundel formulir pengelolaan buku.
const BookFormModal = dynamic(
  () => import('@/components/admin/BookFormModal').then((mod) => mod.BookFormModal),
  { ssr: false }
)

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
  /** Tampilkan tombol Edit (kelola buku) untuk akun admin, bukan aksi belanja. */
  admin?: boolean
  /** Peran pengguna; dipakai modal untuk menampilkan harga modal (GR-03). */
  peran?: string | null
  sedangMenambah?: boolean
  onTambahKeranjang?: () => void
  /** Handler toggle tandaan (wishlist). Wajib agar tombol ikon aktif. */
  onTandai?: () => void | Promise<void>
  /** Request tandaan sedang diproses untuk buku ini. */
  sedangMenandai?: boolean
  pesan?: string | null
  className?: string
}

const labelStatus: Record<string, string> = {
  TERSEDIA: 'Tersedia',
  SEDANG_DIPESAN: 'Sedang Dipesan',
  TERJUAL: 'Terjual',
  NONAKTIF: 'Nonaktif',
}

// Warna dasar kartu (sisi kiri) — dipakai sama persis oleh latar kartu dan
// gradient overlay agar gambar sampul di sisi kanan menyatu tanpa garis potong.
const WARNA_DASAR_KARTU = '#241b16'

function varianStatus(status: string): 'success' | 'warning' | 'danger' | 'neutral' {
  if (status === 'TERSEDIA') return 'success'
  if (status === 'SEDANG_DIPESAN') return 'warning'
  if (status === 'TERJUAL') return 'danger'
  return 'neutral'
}

/**
 * BookCard — kartu lebar dengan sampul di sisi kanan yang memudar ke kiri.
 *
 * Lapisan:
 * - z-0: gambar sampul (jika ada) di sisi kanan + gradien horizontal warna
 *        dasar kartu -> transparan, atau gradien gelap-hangat bersih bila
 *        tidak ada sampul (tanpa elemen gambar maupun label teks).
 * - z-10: seluruh teks, badge, harga, dan tombol aksi di sisi kiri.
 */
export function BookCard({
  buku,
  href,
  bolehAksiBelanja = false,
  bolehTambahKeranjang = false,
  terditandai = false,
  admin = false,
  peran = null,
  sedangMenambah = false,
  onTambahKeranjang,
  onTandai,
  sedangMenandai = false,
  pesan,
  className = '',
}: Props) {
  // Salinan lokal agar kartu bisa diperbarui langsung setelah simpan dari
  // modal admin, tanpa menunggu pemuatan ulang daftar oleh halaman induk.
  const [dataBuku, setDataBuku] = useState<BukuKartu>(buku)
  const [modalTerbuka, setModalTerbuka] = useState(false)
  const [pesanSunting, setPesanSunting] = useState<string | null>(null)

  useEffect(() => {
    setDataBuku(buku)
  }, [buku])

  const status = String(dataBuku.status || '')
  const stok = Number(dataBuku.stockTotal || 0)
  const label = labelStatus[status] ?? (status || 'Tidak diketahui')
  const tampilStok = status === 'TERSEDIA' || stok > 0
  const imageUrl =
    typeof dataBuku.imageUrl === 'string' ? dataBuku.imageUrl.trim() : ''
  const hasImage = imageUrl.length > 0
  const pesanTampil = pesanSunting ?? pesan

  async function setelahSimpan(hasil: unknown) {
    const tersimpan = (hasil ?? {}) as Partial<BukuModalData>
    setDataBuku((sebelum) => ({
      ...sebelum,
      ...(typeof tersimpan.title === 'string' ? { title: tersimpan.title } : {}),
      ...(typeof tersimpan.author === 'string' ? { author: tersimpan.author } : {}),
      ...(typeof tersimpan.publisher === 'string' ? { publisher: tersimpan.publisher } : {}),
      ...(typeof tersimpan.imageUrl === 'string' ? { imageUrl: tersimpan.imageUrl } : {}),
      ...(typeof tersimpan.sellingPrice === 'number'
        ? { sellingPrice: tersimpan.sellingPrice }
        : {}),
      ...(typeof tersimpan.stockTotal === 'number' ? { stockTotal: tersimpan.stockTotal } : {}),
      ...(typeof tersimpan.status === 'string' ? { status: tersimpan.status } : {}),
    }))
    setPesanSunting('Berhasil memperbarui data buku.')
  }

  return (
    <article
      className={[
        'group relative flex h-full w-full min-w-0 flex-col break-inside-avoid overflow-hidden rounded-[14px]',
        'border border-stone-700 text-stone-100 shadow-sm',
        'transition duration-300 hover:shadow-[var(--shadow-card)]',
        className,
      ].filter(Boolean).join(' ')}
      style={{ backgroundColor: WARNA_DASAR_KARTU }}
    >
      {/* ===== Lapisan latar (z-0) ===== */}
      {hasImage ? (
        <>
          {/* Sampul tajam di sisi kanan kartu */}
          <img
            src={imageUrl}
            alt={`Sampul ${dataBuku.title}`}
            loading="lazy"
            className="pointer-events-none absolute inset-y-0 right-0 z-0 h-full w-3/5 object-cover object-center sm:w-2/3"
          />

          {/* Gradien horizontal: warna dasar kartu solid di kiri -> transparan
              di kanan, agar sampul memudar mulus menyatu ke arah kiri. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0"
            style={{
              background:
                'linear-gradient(to right, #241b16 0%, #241b16 30%, rgba(36, 27, 22, 0.85) 55%, rgba(36, 27, 22, 0) 100%)',
            }}
          />
        </>
      ) : (
        /* Tanpa sampul: gradien gelap-hangat bersih, tanpa gambar/label teks. */
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background:
              'linear-gradient(160deg, #2f241d 0%, #241b16 45%, #181310 100%)',
          }}
        />
      )}

      {/* ===== Konten (z-10), sisi kiri ===== */}
      <div className="relative z-10 flex flex-1 flex-col justify-between p-5 text-white">
        <div>
          <div className="mb-1 flex flex-wrap items-center gap-2">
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
            aria-label={`Lihat detail ${dataBuku.title}`}
          >
            <h3
              className="line-clamp-2 break-words text-sm font-bold leading-snug text-white transition group-hover:text-stone-200 title"
              title={dataBuku.title}
            >
              {dataBuku.title}
            </h3>
          </Link>

          {dataBuku.author && (
            <p className="mt-0.5 line-clamp-1 text-xs text-stone-300">
              {dataBuku.author}
            </p>
          )}

          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-sm font-semibold text-stone-200">
              {formatRupiah(Number(dataBuku.sellingPrice || 0))}
            </span>
          </div>
        </div>

        {/* Tombol aksi di sisi kiri (z-10) agar tetap kontras di atas gradien */}
        <div className="relative z-10 mt-4 flex flex-wrap items-end justify-start gap-1.5">
          <Link
            href={href}
            className="inline-flex items-center rounded-md border border-stone-600 bg-stone-800 px-2.5 py-1.5 text-[11px] font-semibold text-stone-100 transition hover:border-stone-500 hover:bg-stone-700 hover:text-stone-50"
            aria-label={`Lihat detail ${dataBuku.title}`}
          >
            Lihat Detail
          </Link>

          {bolehTambahKeranjang && onTambahKeranjang && (
            <button
              type="button"
              onClick={onTambahKeranjang}
              disabled={sedangMenambah}
              className="inline-flex cursor-pointer items-center rounded-md bg-stone-600 px-2.5 py-1.5 text-[11px] font-semibold text-stone-100 transition hover:bg-stone-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sedangMenambah ? '...' : '+ Keranjang'}
            </button>
          )}

          {bolehAksiBelanja && (
            <button
              type="button"
              onClick={() => {
                void onTandai?.()
              }}
              disabled={!onTandai || sedangMenandai}
              aria-pressed={terditandai}
              aria-busy={sedangMenandai}
              aria-label={
                terditandai
                  ? "Hapus dari daftar ditandai"
                  : "Tambah ke daftar ditandai"
              }
              title={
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
                "disabled:cursor-not-allowed disabled:opacity-60",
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
            <button
              type="button"
              onClick={() => {
                setPesanSunting(null)
                setModalTerbuka(true)
              }}
              className="inline-flex cursor-pointer items-center rounded-md border border-stone-600 bg-stone-800 px-2.5 py-1.5 text-[11px] font-semibold text-stone-300 transition hover:border-stone-400 hover:bg-stone-700 hover:text-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-400"
            >
              Edit
            </button>
          )}
        </div>
      </div>

      {pesanTampil && (
        <p
          role="status"
          className={`relative z-10 px-5 pb-4 text-[11px] ${
            pesanTampil.startsWith('Berhasil') ? 'text-stone-300' : 'text-red-400'
          }`}
        >
          {pesanTampil}
        </p>
      )}

      {admin && (
        <BookFormModal
          open={modalTerbuka}
          mode="edit"
          peran={peran}
          buku={dataBuku}
          onClose={() => setModalTerbuka(false)}
          onSaved={setelahSimpan}
        />
      )}
    </article>
  )
}

export default BookCard
