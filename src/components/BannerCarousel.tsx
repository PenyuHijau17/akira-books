"use client"

// src/components/BannerCarousel.tsx
// Carousel banner promosi di area hero Beranda.
// Banner ke-1 adalah Banner Utama (hero default) yang selalu tampil dan dapat
// diedit lewat Kelola Banner; banner lain menyusul di belakangnya.
// Aturan (BR/FR-BNR):
// - Hanya menampilkan banner berstatus ACTIVE dari /api/kbanner
// - Autoplay, berhenti saat hover / sentuh
// - Overlay gradien gelap agar teks selalu kontras di atas gambar apa pun
// - Teks & tautan tujuan banner dapat diklik (eksternal buka tab baru, lokal internal)
// - Tanpa panah: navigasi lewat titik indikator / geser
// - Titik indikator dibungkus pill gelap semi-transparan agar selalu terlihat
// - Jika hanya 1 banner: tampil statis tanpa navigasi
// - Tombol "Kelola Banner" tampil di pojok kanan atas area banner bila diminta

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Megaphone } from "lucide-react"
import { kelasTitikBanner, tujuanTautanBanner } from "@/lib/carouselBanner"
import { EVENT_BANNER_BERUBAH } from "@/lib/modalBannerKlien"
import {
  BANNER_UTAMA_BAWAAN,
  FOOTNOTE_BANNER_UTAMA,
  ID_BANNER_UTAMA,
  KICKER_BANNER_UTAMA,
  adalahGambarBannerUtama,
  pecahJudulBannerUtama,
} from "@/lib/bannerUtama"

type Banner = {
  id: string
  title?: string | null
  description?: string | null
  imageUrl: string
  url?: string | null
}

type Props = {
  /** Bila diisi (mis. admin), tampilkan tombol "Kelola Banner" di pojok kanan atas. */
  onKelolaBanner?: () => void
}

/** Interval autoplay carousel banner (ms); diekspor agar dapat diuji. */
export const AUTOPLAY_MS = 3500

const KELAS_TOMBOL_KELOLA =
  "absolute right-3 top-3 z-20 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/30 bg-[var(--accent-primary)] px-3 py-1.5 text-[11px] font-bold text-[var(--accent-text)] shadow-[var(--shadow-floating)] transition hover:bg-[var(--accent-primary-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:right-4 sm:top-4 sm:px-4 sm:py-2 sm:text-xs"

export default function BannerCarousel({ onKelolaBanner }: Props) {
  // Banner Utama (hero default) langsung tampil sejak render pertama agar area
  // hero tidak kosong sebelum /api/kbanner selesai dimuat.
  const [banners, setBanners] = useState<Banner[]>([BANNER_UTAMA_BAWAAN])
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [versi, setVersi] = useState(0)
  const touchStartX = useRef<number | null>(null)

  // Muat ulang banner setelah banner baru ditambahkan/diubah lewat modal admin.
  useEffect(() => {
    function segarkan() {
      setVersi((v) => v + 1)
    }
    window.addEventListener(EVENT_BANNER_BERUBAH, segarkan)
    return () => window.removeEventListener(EVENT_BANNER_BERUBAH, segarkan)
  }, [])

  // Ambil banner aktif dari API publik
  useEffect(() => {
    let aktif = true

    async function muat() {
      try {
        const res = await fetch("/api/kbanner", { cache: "no-store" })
        if (!res.ok) throw new Error("Gagal memuat banner")
        const data = await res.json()
        if (aktif) {
          const daftar = Array.isArray(data?.banners) ? data.banners : []
          setBanners(daftar.length > 0 ? daftar : [BANNER_UTAMA_BAWAAN])
        }
      } catch {
        if (aktif) setBanners([BANNER_UTAMA_BAWAAN])
      }
    }

    muat()
    return () => {
      aktif = false
    }
  }, [versi])

  // Autoplay hanya jika lebih dari 1 banner dan tidak sedang dijeda
  useEffect(() => {
    if (banners.length <= 1 || paused) return

    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % banners.length)
    }, AUTOPLAY_MS)

    return () => clearInterval(timer)
  }, [banners.length, paused])

  const keIndex = useCallback(
    (i: number) => {
      if (banners.length === 0) return
      setIndex(((i % banners.length) + banners.length) % banners.length)
    },
    [banners.length]
  )

  function onTouchStart(e: React.TouchEvent) {
    setPaused(true)
    touchStartX.current = e.touches[0]?.clientX ?? null
  }

  function onTouchEnd(e: React.TouchEvent) {
    const start = touchStartX.current
    const end = e.changedTouches[0]?.clientX ?? null
    touchStartX.current = null

    if (start !== null && end !== null) {
      const delta = end - start
      if (Math.abs(delta) > 40) {
        keIndex(delta < 0 ? index + 1 : index - 1)
      }
    }

    setPaused(false)
  }

  // Tidak ada banner aktif: admin tetap diberi akses Kelola Banner di Beranda.
  if (banners.length === 0) {
    if (!onKelolaBanner) return null
    return (
      <section
        className="relative flex min-h-28 w-full items-center justify-center overflow-hidden rounded-t-lg rounded-b-none border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-6"
        aria-label="Banner promosi"
      >
        <p className="text-center text-sm text-[var(--text-secondary)]">
          Belum ada banner aktif.
        </p>
        <button
          type="button"
          onClick={onKelolaBanner}
          aria-haspopup="dialog"
          className={KELAS_TOMBOL_KELOLA}
        >
          <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
          Kelola Banner
        </button>
      </section>
    )
  }

  const banyak = banners.length > 1

  return (
    <section
      className="relative w-full overflow-hidden rounded-t-lg rounded-b-none bg-[var(--bg-surface-muted)]"
      aria-label="Banner promosi"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="relative h-72 w-full overflow-hidden sm:h-80 md:h-96">
        {/* Trek horizontal: bergeser mulus saat titik, auto-slide, atau swipe */}
        <div
          className="flex h-full w-full transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {banners.map((b, i) => {
            const tujuan = tujuanTautanBanner(b.url)
            const bannerUtama =
              b.id === ID_BANNER_UTAMA || adalahGambarBannerUtama(b.imageUrl)
            const pakaiGradienUtama =
              adalahGambarBannerUtama(b.imageUrl) || !String(b.imageUrl || '').trim()
            const judulUtama = String(b.title || '')
            const pecahanJudul = pecahJudulBannerUtama(judulUtama)
            const isiSlide = (
              <>
                {bannerUtama ? (
                  /* Banner Utama (hero default): konten hero lama dipertahankan dan
                     dapat diedit lewat Kelola Banner. Latar gradien bawaan dipakai
                     selama gambar masih berupa sentinel default:hero. */
                  <div
                    className="relative h-full w-full overflow-hidden text-white"
                    style={{
                      backgroundImage:
                        'radial-gradient(circle at top left, var(--accent-primary) 0%, #111827 55%, #05070c 100%)',
                    }}
                  >
                    {!pakaiGradienUtama && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={b.imageUrl}
                        alt={b.title || "Banner promosi Akira Books"}
                        className="absolute inset-0 h-full w-full object-cover"
                        draggable={false}
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        backgroundImage:
                          'linear-gradient(to right, rgba(0, 0, 0, 0.70) 0%, rgba(0, 0, 0, 0.40) 50%, rgba(0, 0, 0, 0) 100%)',
                      }}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-1"
                      style={{
                        backgroundImage:
                          'linear-gradient(to right, var(--accent-soft) 0%, var(--accent-primary) 50%, transparent 100%)',
                      }}
                    />
                    <div className="relative flex h-full flex-col justify-center gap-2 p-6 pb-14 sm:gap-2.5 sm:p-10 sm:pb-16">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--accent-soft)] sm:text-[11px]">
                        {KICKER_BANNER_UTAMA}
                      </p>
                      {judulUtama && (
                        <h1 className="max-w-2xl font-serif text-2xl font-semibold leading-[1.15] tracking-tight text-white drop-shadow sm:text-3xl md:text-4xl">
                          {pecahanJudul.aksen ? (
                            <>
                              {pecahanJudul.awal}
                              <span className="text-[var(--accent-soft)]">
                                {pecahanJudul.aksen}
                              </span>
                            </>
                          ) : (
                            judulUtama
                          )}
                        </h1>
                      )}
                      {b.description && (
                        <p className="max-w-xl text-xs leading-6 text-white/90 drop-shadow sm:text-sm sm:leading-7">
                          {b.description}
                        </p>
                      )}
                      <p className="mt-1 hidden max-w-xl border-t border-white/20 pt-2 text-[10px] leading-5 text-white/75 sm:block sm:text-[11px]">
                        {FOOTNOTE_BANNER_UTAMA}
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={b.imageUrl}
                      alt={b.title || "Banner promosi Akira Books"}
                      className="h-full w-full object-cover"
                      draggable={false}
                    />

                    {/* Overlay gradien gelap merata agar teks selalu terbaca di atas
                        gambar apa pun (baik tema gelap maupun cerah). */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        backgroundImage:
                          'linear-gradient(to right, rgba(0, 0, 0, 0.85) 0%, rgba(0, 0, 0, 0.55) 50%, rgba(0, 0, 0, 0.20) 100%)',
                      }}
                    />

                    {/* Gradien bawah tambahan agar area indikator tidak bertabrakan
                        dengan teks banner. */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-24"
                      style={{
                        backgroundImage:
                          'linear-gradient(to top, rgba(0, 0, 0, 0.70) 0%, rgba(0, 0, 0, 0) 100%)',
                      }}
                    />

                    {/* Teks banner (tanpa CTA terpisah; seluruh banner dapat diklik) */}
                    {(b.title || b.description) && (
                      <div className="absolute inset-y-0 left-0 flex max-w-md flex-col justify-center gap-2 p-6 pb-16 text-white sm:p-10 sm:pb-20">
                        {b.title && (
                          <h3 className="text-xl font-bold drop-shadow-md sm:text-2xl md:text-3xl">
                            {b.title}
                          </h3>
                        )}
                        {b.description && (
                          <p className="text-sm text-white/95 drop-shadow sm:text-base">
                            {b.description}
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}
              </>
            )

            return (
              <div
                key={b.id}
                className="relative h-full w-full shrink-0"
                aria-hidden={i !== index}
              >
                {tujuan ? (
                  tujuan.eksternal ? (
                    <a
                      href={tujuan.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      tabIndex={i === index ? 0 : -1}
                      aria-label={
                        b.title
                          ? `Buka tautan banner: ${b.title}`
                          : "Buka tautan banner"
                      }
                      className="block h-full w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
                    >
                      {isiSlide}
                    </a>
                  ) : (
                    <Link
                      href={tujuan.href}
                      tabIndex={i === index ? 0 : -1}
                      aria-label={
                        b.title
                          ? `Buka tautan banner: ${b.title}`
                          : "Buka tautan banner"
                      }
                      className="block h-full w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
                    >
                      {isiSlide}
                    </Link>
                  )
                ) : (
                  <div className="h-full w-full">{isiSlide}</div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Tombol Kelola Banner di pojok kanan atas area banner */}
      {onKelolaBanner && (
        <button
          type="button"
          onClick={onKelolaBanner}
          aria-haspopup="dialog"
          className={KELAS_TOMBOL_KELOLA}
        >
          <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
          Kelola Banner
        </button>
      )}

      {/* Navigasi hanya jika lebih dari 1 banner: titik indikator animasi
          dibungkus pill gelap semi-transparan agar kontras di gambar apa pun. */}
      {banyak && (
        <div className="pointer-events-none absolute bottom-3 left-0 right-0 z-10 flex justify-center px-3">
          <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-black/50 px-2.5 py-1.5 backdrop-blur-sm">
            {banners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                onClick={() => keIndex(i)}
                aria-label={`Banner ke-${i + 1}`}
                aria-current={i === index}
                className={`${kelasTitikBanner(i === index)} cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
