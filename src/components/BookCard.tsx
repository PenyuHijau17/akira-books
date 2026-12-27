"use client"

// src/components/BookCard.tsx
// Kartu buku lebar (landscape) dengan sampul sebagai latar belakang di sisi
// kanan yang memudar mulus ke arah kiri. Warna dominan sampul diekstrak lewat
// kanvas kecil saat gambar dimuat, lalu digelapkan secukupnya agar teks tetap
// tajam terbaca; tanpa sampul dipakai gradien gelap netral. Konten teks &
// tombol berada di lapisan z-10 di sisi kiri.
// Untuk akun admin, tombol "Edit" membuka BookFormModal langsung di halaman
// (tanpa pindah rute) dan kartu diperbarui setelah simpan.
// 100% Bahasa Indonesia, tanpa data modal/laba (GR-03).

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { Badge, Toast } from '@/components/ui'
import { Bookmark, EyeOff, Pencil, Power, Trash2 } from 'lucide-react'
import { ModalPenandaiBuku } from '@/components/admin/ModalPenandaiBuku'
import type { BukuModalData } from '@/components/admin/BookFormModal'
import { formatRupiah } from '@/lib/timezone'
import { hitungDiskonSatuan, labelPersenDiskon } from '@/lib/diskon'
import { tautanWhatsappBuku } from '@/lib/whatsappToko'
import { useKontakToko } from '@/lib/useKontakToko'
import { aturanHubungiToko } from '@/lib/aksesBelanja'
import {
  GRADIEN_TANPA_SAMPUL,
  WARNA_KARTU_NETRAL,
  gelapkanHinggaKontras,
  gradienSampul,
  harmonkanWarnaSampul,
  rgbKeHex,
  warnaDominanDariPiksel,
  warnaFallbackDariTeks,
  type WarnaRgb,
} from '@/lib/warnabuku'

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
  publishYear?: number | null
  kategori?: string | null
  kategoriList?: string[] | null
  imageUrl?: string | null
  sellingPrice: number
  stockTotal: number
  status: string
  discountType?: string | null
  discountValue?: number | null
  discountStartAt?: string | Date | null
  discountEndAt?: string | Date | null
}

type Props = {
  buku: BukuKartu
  /** Tautan fallback bila kartu dirender tanpa handler modal detail. */
  href?: string
  /** Tampilkan aksi tandai (wishlist) untuk pengunjung/Customer. */
  bolehAksiBelanja?: boolean
  /** Buku sudah ditandai (bookmark) atau belum. */
  terditandai?: boolean
  /** Tampilkan tombol Edit (kelola buku) untuk akun admin, bukan aksi belanja. */
  admin?: boolean
  /**
   * Sembunyikan seluruh aksi admin (Edit/Nonaktifkan/Hapus) dan modal form,
   * mis. saat kartu katalog dipakai sebagai tampilan statistik baca-saja.
   */
  tanpaAksiAdmin?: boolean
  /** Peran pengguna; dipakai modal untuk menampilkan harga modal (GR-03). */
  peran?: string | null
  /** Dipanggil setelah status/hapus buku berubah agar halaman induk memuat ulang. */
  onBukuBerubah?: () => void
  /**
   * Bila diisi, klik judul / "Lihat Detail" membuka modal detail di halaman
   * (tanpa pindah rute). Tanpa handler ini dipakai tautan fallback href.
   */
  onLihatDetail?: (buku: BukuKartu) => void
  /** Handler toggle tandaan (wishlist). Wajib agar tombol ikon aktif. */
  onTandai?: () => void | Promise<void>
  /** Request tandaan sedang diproses untuk buku ini. */
  sedangMenandai?: boolean
  /** Nomor WhatsApp toko; bila dikirim, dipakai untuk tombol Hubungi Toko. */
  nomorWhatsapp?: string | null
  /** Status buka/tutup toko; bila dikirim, menggantikan data status dari API. */
  tokoBuka?: boolean | null
  /** Email pengguna login untuk template pesan WhatsApp; bila dikirim, menggantikan data sesi. */
  emailPengguna?: string | null
  pesan?: string | null
  className?: string
}

const labelStatus: Record<string, string> = {
  TERSEDIA: 'Tersedia',
  SEDANG_DIPESAN: 'Sedang Dipesan',
  NONAKTIF: 'Nonaktif',
}

// Ukuran sampel kecil: cukup untuk membaca warna dominan tanpa membebani
// perangkat saat banyak kartu tampil sekaligus.
const UKURAN_SAMPEL_WARNA = 32

/**
 * Ekstrak warna dominan dari elemen gambar yang sudah dimuat memakai kanvas
 * kecil. Gambar lintas asal yang membuat kanvas "ternoda" akan melempar galat;
 * pemanggil memakai warna netral sebagai cadangan.
 */
function ekstrakWarnaDominan(gambar: HTMLImageElement): WarnaRgb | null {
  try {
    const kanvas = document.createElement('canvas')
    kanvas.width = UKURAN_SAMPEL_WARNA
    kanvas.height = UKURAN_SAMPEL_WARNA
    const konteks = kanvas.getContext('2d', { willReadFrequently: true })
    if (!konteks) return null
    konteks.drawImage(gambar, 0, 0, UKURAN_SAMPEL_WARNA, UKURAN_SAMPEL_WARNA)
    const data = konteks.getImageData(0, 0, UKURAN_SAMPEL_WARNA, UKURAN_SAMPEL_WARNA).data
    return warnaDominanDariPiksel(data)
  } catch {
    return null
  }
}

function varianStatus(status: string): 'success' | 'warning' | 'danger' | 'neutral' {
  if (status === 'TERSEDIA') return 'success'
  if (status === 'SEDANG_DIPESAN') return 'warning'
  if (status === 'NONAKTIF') return 'danger'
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
  href = '/',
  bolehAksiBelanja = false,
  terditandai = false,
  admin = false,
  tanpaAksiAdmin = false,
  peran = null,
  onBukuBerubah,
  onLihatDetail,
  onTandai,
  sedangMenandai = false,
  nomorWhatsapp,
  tokoBuka,
  emailPengguna,
  pesan,
  className = '',
}: Props) {
  // Salinan lokal agar kartu bisa diperbarui langsung setelah simpan dari
  // modal admin, tanpa menunggu pemuatan ulang daftar oleh halaman induk.
  const [dataBuku, setDataBuku] = useState<BukuKartu>(buku)
  const [modalTerbuka, setModalTerbuka] = useState(false)
  const [modalPenandaiTerbuka, setModalPenandaiTerbuka] = useState(false)
  const [pesanSunting, setPesanSunting] = useState<string | null>(null)
  const [sedangAksi, setSedangAksi] = useState(false)
  const [warnaSampul, setWarnaSampul] = useState<WarnaRgb | null>(null)
  // Sampul lintas asal dicoba dengan crossOrigin="anonymous" agar kanvas bisa
  // dibaca. Bila host gambar tidak mengirim header CORS, gambar dimuat ulang
  // tanpa crossOrigin supaya tetap tampil (warna memakai cadangan hangat).
  const [pakaiCors, setPakaiCors] = useState(true)
  const gambarRef = useRef<HTMLImageElement | null>(null)
  const [pesanPropTertutup, setPesanPropTertutup] = useState(false)
  // Waktu acuan diskon dibuat deterministik saat pratinjau/prerender, lalu
  // diperbarui sekali di klien agar Next.js Cache Components tidak menganggap
  // nilai ini tidak stabil.
  const [waktuDiskon, setWaktuDiskon] = useState<Date>(() => new Date(0))
  const kontakToko = useKontakToko()

  useEffect(() => {
    setWaktuDiskon(new Date())
  }, [])

  useEffect(() => {
    setDataBuku(buku)
  }, [buku])

  // Warna sampul lama tidak boleh dipakai untuk gambar baru.
  useEffect(() => {
    setWarnaSampul(null)
    setPakaiCors(true)
  }, [dataBuku.imageUrl])

  // Pesan baru dari halaman induk selalu ditampilkan lagi setelah ditutup.
  useEffect(() => {
    setPesanPropTertutup(false)
  }, [pesan])

  // Warna dominan digelapkan sebelum dipakai agar teks putih tetap kontras.
  const warnaDasar = useMemo(
    () =>
      warnaSampul
        ? gelapkanHinggaKontras(harmonkanWarnaSampul(warnaSampul))
        : null,
    [warnaSampul]
  )
  const warnaKartu = warnaDasar ? rgbKeHex(warnaDasar) : WARNA_KARTU_NETRAL

  const status = String(dataBuku.status || '')
  const stok = Number(dataBuku.stockTotal || 0)
  const label = labelStatus[status] ?? (status || 'Tidak diketahui')
  const tampilStok = status === 'TERSEDIA' || stok > 0
  const imageUrl =
    typeof dataBuku.imageUrl === 'string' ? dataBuku.imageUrl.trim() : ''
  const hasImage = imageUrl.length > 0
  const pesanTampil = pesanSunting ?? (pesanPropTertutup ? null : pesan)
  const pesanSukses = Boolean(pesanTampil && pesanTampil.startsWith('Berhasil'))
  const bolehAksiAdmin = admin && !tanpaAksiAdmin
  // Penghapusan permanen hanya tersedia untuk Admin Utama (sama dengan API).
  const bolehHapus = bolehAksiAdmin && peran === 'ADMIN_UTAMA'

  // Tombol tandai di pojok kanan atas: pelanggan/pengunjung menambah/menghapus
  // tandaan; Admin melihat pop-up daftar akun yang menandai buku ini.
  const tampilTandaiPelanggan = bolehAksiBelanja
  const tampilTandaiAdmin = bolehAksiAdmin
  const tombolTandaiAktif = terditandai ? (
    <Bookmark className="h-4 w-4 fill-current" aria-hidden="true" />
  ) : (
    <Bookmark className="h-4 w-4" aria-hidden="true" />
  )

  // Badge kategori: utamakan daftar multi-kategori, fallback ke kategori tunggal.
  const daftarKategoriKartu = useMemo(() => {
    const hasil: string[] = []
    const tambah = (nilai: unknown) => {
      const nama = String(nilai ?? '').trim()
      if (nama && !hasil.includes(nama)) hasil.push(nama)
    }
    if (Array.isArray(dataBuku.kategoriList)) dataBuku.kategoriList.forEach(tambah)
    tambah(dataBuku.kategori)
    return hasil
  }, [dataBuku.kategori, dataBuku.kategoriList])

  // Diskon produk aktif (bila ada) untuk harga coret + harga final.
  const hargaTampil = useMemo(
    () =>
      hitungDiskonSatuan(
        Number(dataBuku.sellingPrice || 0),
        {
          discountType: dataBuku.discountType,
          discountValue: dataBuku.discountValue,
          discountStartAt: dataBuku.discountStartAt,
          discountEndAt: dataBuku.discountEndAt,
        },
        waktuDiskon
      ),
    [
      dataBuku.sellingPrice,
      dataBuku.discountType,
      dataBuku.discountValue,
      dataBuku.discountStartAt,
      dataBuku.discountEndAt,
      waktuDiskon,
    ]
  )

  const nomorWaAktif =
    nomorWhatsapp !== undefined ? nomorWhatsapp : kontakToko.nomorWhatsapp
  const emailAktif =
    emailPengguna !== undefined ? emailPengguna : kontakToko.emailPengguna
  const tokoBukaAktif =
    tokoBuka !== undefined ? tokoBuka : kontakToko.tokoBuka
  const aturanKontak = aturanHubungiToko(peran, tokoBukaAktif)

  // Tautan WhatsApp toko untuk tombol "Hubungi Toko" di kartu.
  const tautanWhatsapp = useMemo(
    () =>
      tautanWhatsappBuku({
        nomor: nomorWaAktif,
        judul: dataBuku.title,
        harga: hargaTampil.hargaFinal,
        email: emailAktif,
      }),
    [nomorWaAktif, emailAktif, dataBuku.title, hargaTampil.hargaFinal]
  )

  /**
   * Baca warna dominan begitu sampul selesai dimuat. Bila kanvas tidak dapat
   * dibaca (sampul lintas asal tanpa CORS), pakai warna hangat deterministik
   * dari judul/kode agar kartu tidak pernah jatuh ke abu-abu polos.
   */
  const bacaWarnaSampul = useCallback(
    (gambar: HTMLImageElement | null) => {
      if (!gambar || !gambar.complete || gambar.naturalWidth === 0) return
      const warna = ekstrakWarnaDominan(gambar)
      if (warna) {
        // Pemanggil (gradien/warna kartu) yang menghaluskan warna dominan.
        setWarnaSampul(warna)
      } else {
        setWarnaSampul(
          warnaFallbackDariTeks(
            `${dataBuku.title || ''}|${dataBuku.code || dataBuku.id || ''}`
          )
        )
      }
    },
    [dataBuku.title, dataBuku.code, dataBuku.id]
  )

  /**
   * Gambar dari cache browser bisa sudah selesai dimuat sebelum onLoad
   * terpasang (img.complete === true). Ref callback memeriksanya ulang agar
   * ekstraksi warna tidak "kadang hidup kadang tidak".
   */
  const pasangRefGambar = useCallback(
    (el: HTMLImageElement | null) => {
      gambarRef.current = el
      if (el && el.complete && el.naturalWidth > 0) {
        queueMicrotask(() => {
          if (gambarRef.current === el) bacaWarnaSampul(el)
        })
      }
    },
    [bacaWarnaSampul]
  )

  const pesanGalat = (error: unknown, cadangan: string) =>
    error instanceof Error && error.message ? error.message : cadangan

  /**
   * Buka modal detail tanpa pindah halaman. Modifier (Ctrl/Cmd/Shift) atau
   * klik tengah hanya relevan pada tautan fallback dan dibiarkan default.
   */
  function tanganiKlikDetail(e: MouseEvent<HTMLElement>) {
    if (!onLihatDetail) return
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    onLihatDetail(dataBuku)
  }

  /**
   * Klik area kartu (selain tautan/tombol) juga membuka modal detail. Klik pada
   * tombol aksi admin, wishlist, atau tautan dibiarkan ditangani elemennya sendiri.
   */
  function tanganiKlikKartu(e: MouseEvent<HTMLElement>) {
    if (!onLihatDetail) return
    const sasaran = e.target as HTMLElement | null
    if (sasaran?.closest('a, button, input, select, textarea, label')) return
    if (typeof window !== 'undefined' && window.getSelection()?.toString()) return
    onLihatDetail(dataBuku)
  }

  /** Nonaktifkan buku (tetap tersimpan) atau aktifkan kembali jika sedang nonaktif. */
  async function ubahStatusBuku() {
    const aktifkan = status === 'NONAKTIF'
    const konfirmasi = aktifkan
      ? `Aktifkan kembali buku "${dataBuku.title}" agar tampil di katalog?`
      : `Nonaktifkan buku "${dataBuku.title}"? Buku tetap tersimpan dan dapat diaktifkan kembali.`
    if (!window.confirm(konfirmasi)) return

    setSedangAksi(true)
    setPesanSunting(null)
    try {
      const res = await fetch(`/api/admin/buku/${dataBuku.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          aktifkan
            ? { status: 'TERSEDIA' }
            : { hanyaNonaktifkan: true, alasan: 'Dinonaktifkan dari katalog oleh admin' }
        ),
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil?.error || 'Gagal mengubah status buku')
      const statusBaru = String(hasil?.book?.status || (aktifkan ? 'TERSEDIA' : 'NONAKTIF'))
      setDataBuku((sebelum) => ({ ...sebelum, status: statusBaru }))
      setPesanSunting(
        aktifkan ? 'Berhasil mengaktifkan kembali buku.' : 'Berhasil menonaktifkan buku.'
      )
      onBukuBerubah?.()
    } catch (error) {
      setPesanSunting(pesanGalat(error, 'Gagal mengubah status buku'))
    } finally {
      setSedangAksi(false)
    }
  }

  /** Hapus permanen (Admin Utama). Server menolak bila buku punya riwayat transaksi. */
  async function hapusBuku() {
    if (
      !window.confirm(
        `Hapus permanen buku "${dataBuku.title}"? Tindakan ini tidak dapat dibatalkan. ` +
          'Buku yang memiliki riwayat transaksi tidak dapat dihapus; nonaktifkan saja.'
      )
    ) {
      return
    }

    setSedangAksi(true)
    setPesanSunting(null)
    try {
      const res = await fetch(`/api/admin/buku/${dataBuku.id}`, { method: 'DELETE' })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil?.error || 'Gagal menghapus buku')
      setPesanSunting('Berhasil menghapus buku permanen.')
      onBukuBerubah?.()
    } catch (error) {
      setPesanSunting(pesanGalat(error, 'Gagal menghapus buku'))
    } finally {
      setSedangAksi(false)
    }
  }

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
      ...(tersimpan.discountType !== undefined ? { discountType: tersimpan.discountType } : {}),
      ...(tersimpan.discountValue !== undefined ? { discountValue: tersimpan.discountValue } : {}),
      ...(tersimpan.discountStartAt !== undefined
        ? { discountStartAt: tersimpan.discountStartAt }
        : {}),
      ...(tersimpan.discountEndAt !== undefined
        ? { discountEndAt: tersimpan.discountEndAt }
        : {}),
    }))
    setPesanSunting('Berhasil memperbarui data buku.')
  }

  return (
    <article
      onClick={tanganiKlikKartu}
      className={[
        'group relative flex h-full w-full min-w-0 flex-col break-inside-avoid overflow-hidden rounded-[14px]',
        'border border-stone-700 text-stone-100 shadow-sm',
        'transition-[background-color,box-shadow] duration-500 hover:shadow-[var(--shadow-card)]',
        onLihatDetail ? 'cursor-pointer' : '',
        className,
      ].filter(Boolean).join(' ')}
      style={{ backgroundColor: warnaKartu }}
    >
      {/* ===== Lapisan latar (z-0) ===== */}
      {hasImage ? (
        <>
          {/* Sampul tajam di sisi kanan kartu */}
          <img
            key={`${imageUrl}|${pakaiCors ? 'cors' : 'plain'}`}
            ref={pasangRefGambar}
            src={imageUrl}
            alt={`Sampul ${dataBuku.title}`}
            loading="lazy"
            decoding="async"
            crossOrigin={pakaiCors ? 'anonymous' : undefined}
            onLoad={(event) => bacaWarnaSampul(event.currentTarget)}
            onError={(event) => {
              if (pakaiCors) {
                setPakaiCors(false)
                return
              }
              setWarnaSampul(
                warnaFallbackDariTeks(
                  `${dataBuku.title || ''}|${dataBuku.code || dataBuku.id || ''}`
                )
              )
              event.currentTarget.style.visibility = 'hidden'
            }}
            className="pointer-events-none absolute inset-y-0 right-0 z-0 h-full w-3/5 object-cover object-center sm:w-2/3"
          />

          {/* Gradien horizontal dari warna dominan sampul: solid di kiri ->
              transparan di kanan, agar sampul memudar mulus ke arah kiri.
              Ditulis sebagai inline style (linear-gradient) agar tidak pernah
              hilang/terpotong akibat purge utility class Tailwind saat build. */}
          <div
            aria-hidden="true"
            data-slot="gradasi-kartu"
            className="pointer-events-none absolute inset-0 z-0 transition-colors duration-500"
            style={{
              backgroundImage: gradienSampul(warnaDasar),
              backgroundRepeat: 'no-repeat',
              backgroundSize: '100% 100%',
            }}
          />
        </>
      ) : (
        /* Tanpa sampul: gradien gelap-hangat netral, tanpa gambar/label teks. */
        <div
          aria-hidden="true"
          data-slot="gradasi-kartu"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            backgroundImage: GRADIEN_TANPA_SAMPUL,
            backgroundRepeat: 'no-repeat',
            backgroundSize: '100% 100%',
          }}
        />
      )}

      {/* ===== Grup pojok kanan atas (z-20) =====
          Urut kiri -> kanan: badge status (khusus Admin), kotak Stok persegi,
          lalu tombol tandai (bookmark). Publik/pelanggan tidak melihat badge
          status; Admin membuka pop-up daftar akun penanda buku. */}
      <div className="absolute right-3 top-3 z-20 flex items-center gap-1.5">
        {admin && (
          <Badge variant={varianStatus(status)} className="rounded-full px-2 py-0.5 text-[10px]">
            {label}
          </Badge>
        )}

        {tampilStok && (
          <span
            data-slot="badge-stok"
            className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-none border border-stone-300/60 bg-stone-950/75 px-1.5 py-0.5 text-[10px] font-bold leading-tight text-stone-100 shadow-sm backdrop-blur-sm"
          >
            Stok {stok}
          </span>
        )}

        {tampilTandaiAdmin && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              setModalPenandaiTerbuka(true)
            }}
            aria-haspopup="dialog"
            aria-label={`Lihat akun yang menandai buku ${dataBuku.title}`}
            title="Lihat akun yang menandai buku ini"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-stone-600 bg-stone-950/75 text-stone-100 shadow-sm backdrop-blur-sm transition hover:border-stone-400 hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-300"
          >
            {tombolTandaiAktif}
          </button>
        )}

        {tampilTandaiPelanggan && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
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
              "inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border transition",
              terditandai
                ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)] hover:bg-[var(--accent-primary-hover)]"
                : "border-stone-300/60 bg-stone-950/75 text-stone-100 shadow-sm backdrop-blur-sm hover:border-stone-300 hover:bg-stone-800",
              "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-300",
              "disabled:cursor-not-allowed disabled:opacity-60",
            ].join(" ")}
          >
            {tombolTandaiAktif}
          </button>
        )}
      </div>

      {/* ===== Konten (z-10), sisi kiri ===== */}
      <div className="relative z-10 flex flex-1 flex-col justify-between p-5 text-white">
        <div>
          <div className="mb-1 flex min-h-5 flex-wrap items-center gap-2">
            {admin && dataBuku.code && (
              <Badge
                variant="neutral"
                className="rounded-full px-2 py-0.5 font-mono text-[10px] tracking-wide"
              >
                {dataBuku.code}
              </Badge>
            )}
          </div>

          {daftarKategoriKartu.length > 0 && (
            <div
              aria-label="Kategori buku"
              title={daftarKategoriKartu.join(', ')}
              className="mb-1 flex max-h-5 w-full min-w-0 max-w-full flex-nowrap items-center gap-1.5 overflow-hidden"
            >
              {daftarKategoriKartu.map((nama) => (
                <Badge
                  key={nama}
                  variant="info"
                  className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px]"
                >
                  {nama}
                </Badge>
              ))}
            </div>
          )}

          <h3
            className="line-clamp-2 break-words text-sm font-bold leading-snug text-white transition group-hover:text-stone-200 title"
            title={dataBuku.title}
          >
            {onLihatDetail ? (
              <button
                type="button"
                onClick={tanganiKlikDetail}
                aria-label={`Lihat detail ${dataBuku.title}`}
                className="cursor-pointer text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-300"
                style={{ color: 'inherit', font: 'inherit' }}
              >
                {dataBuku.title}
              </button>
            ) : (
              <Link
                href={href}
                className="block"
                aria-label={`Lihat detail ${dataBuku.title}`}
              >
                {dataBuku.title}
              </Link>
            )}
          </h3>

          {dataBuku.author && (
            <p className="mt-0.5 line-clamp-1 text-xs text-stone-300">
              {dataBuku.author}
            </p>
          )}
        </div>

        {/* Baris bawah: harga di kiri, aksi admin (ikon) + Hubungi Toko di kanan */}
        <div className="relative z-10 mt-4 flex flex-wrap items-end justify-between gap-2">
          {/* Info harga di kiri bawah; bila diskon, harga normal dicoret di atas */}
          <div className="min-w-0">
            {hargaTampil.nominalDiskon > 0 && (
              <p className="m-0 text-[11px] leading-tight text-stone-400 line-through">
                {formatRupiah(hargaTampil.hargaNormal)}
              </p>
            )}
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="text-lg font-bold leading-tight text-stone-100">
                {formatRupiah(hargaTampil.hargaFinal)}
              </span>
              {hargaTampil.nominalDiskon > 0 && (
                <Badge variant="danger" className="rounded-full px-2 py-0.5 text-[10px]">
                  {labelPersenDiskon({
                    hargaNormal: hargaTampil.hargaNormal,
                    nominalDiskon: hargaTampil.nominalDiskon,
                  }) ?? 'Diskon'}
                </Badge>
              )}
            </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
            {/* Tombol Hubungi Toko di pojok kanan bawah kartu */}
            {aturanKontak.tampilkan &&
              (aturanKontak.nonaktif ? (
                <button
                  type="button"
                  onClick={(e) => e.stopPropagation()}
                  disabled
                  title={aturanKontak.alasan ?? 'Nomor WhatsApp toko belum diatur'}
                  aria-label={`Hubungi toko untuk buku ${dataBuku.title} via WhatsApp`}
                  className="inline-flex cursor-not-allowed items-center rounded-md border border-stone-600 bg-stone-800 px-2.5 py-1.5 text-[11px] font-semibold text-stone-300 opacity-60"
                >
                  Hubungi Toko
                </button>
              ) : tautanWhatsapp ? (
                <a
                  href={tautanWhatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`Hubungi toko untuk buku ${dataBuku.title} via WhatsApp`}
                  className="inline-flex cursor-pointer items-center rounded-md border border-emerald-500/50 bg-[var(--status-success-text)] px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-300"
                >
                  Hubungi Toko
                </a>
              ) : (
                <button
                  type="button"
                  onClick={(e) => e.stopPropagation()}
                  disabled
                  title="Nomor WhatsApp toko belum diatur"
                  aria-label={`Hubungi toko untuk buku ${dataBuku.title} via WhatsApp`}
                  className="inline-flex cursor-not-allowed items-center rounded-md border border-stone-600 bg-stone-800 px-2.5 py-1.5 text-[11px] font-semibold text-stone-300 opacity-60"
                >
                  Hubungi Toko
                </button>
              ))}

            {/* Aksi admin berupa ikon sejajar harga, urut kiri -> kanan:
                Hapus, Nonaktifkan/Aktifkan, Edit. */}
            {bolehAksiAdmin && (
              <div className="flex items-center gap-1.5">
                {bolehHapus && (
                  <button
                    type="button"
                    onClick={() => {
                      void hapusBuku()
                    }}
                    disabled={sedangAksi}
                    title="Hapus permanen"
                    aria-label={`Hapus buku ${dataBuku.title}`}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-red-500/50 bg-red-500/10 text-red-200 transition hover:bg-red-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
                {(status !== 'NONAKTIF' || stok > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      void ubahStatusBuku()
                    }}
                    disabled={sedangAksi}
                    title={status === 'NONAKTIF' ? 'Aktifkan buku' : 'Nonaktifkan buku'}
                    aria-label={
                      status === 'NONAKTIF'
                        ? `Aktifkan buku ${dataBuku.title}`
                        : `Nonaktifkan buku ${dataBuku.title}`
                    }
                    className={[
                      'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border transition',
                      'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-400',
                      'disabled:cursor-not-allowed disabled:opacity-60',
                      status === 'NONAKTIF'
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                        : 'border-amber-500/50 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20',
                    ].join(' ')}
                  >
                    {status === 'NONAKTIF' ? (
                      <Power className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPesanSunting(null)
                    setModalTerbuka(true)
                  }}
                  disabled={sedangAksi}
                  title="Edit buku"
                  aria-label={`Edit buku ${dataBuku.title}`}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-stone-600 bg-stone-800 text-stone-300 transition hover:border-stone-400 hover:bg-stone-700 hover:text-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <Toast
        open={Boolean(pesanTampil)}
        variant={pesanSukses ? 'success' : 'error'}
        autoDismissMs={pesanSukses ? 4000 : 6000}
        onClose={() => {
          setPesanSunting(null)
          setPesanPropTertutup(true)
        }}
      >
        {pesanTampil}
      </Toast>

      {bolehAksiAdmin && (
        <BookFormModal
          open={modalTerbuka}
          mode="edit"
          peran={peran}
          buku={dataBuku}
          onClose={() => setModalTerbuka(false)}
          onSaved={setelahSimpan}
        />
      )}

      {tampilTandaiAdmin && (
        <ModalPenandaiBuku
          terbuka={modalPenandaiTerbuka}
          bukuId={dataBuku.id ? String(dataBuku.id) : null}
          judulBuku={dataBuku.title}
          onTutup={() => setModalPenandaiTerbuka(false)}
        />
      )}
    </article>
  )
}

export default BookCard
