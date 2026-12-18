"use client"

// src/components/BannerCarousel.tsx
// Carousel banner promosi untuk halaman publik.
// Aturan (BR/FR-BNR):
// - Hanya menampilkan banner berstatus ACTIVE dari /api/kbanner
// - Autoplay, berhenti saat hover / sentuh
// - Overlay blur di sisi kiri agar teks terbaca
// - Tanpa tombol CTA dan tanpa panah: navigasi lewat titik indikator / geser
// - Titik indikator aktif memanjang menjadi pil dengan transisi halus
// - Jika hanya 1 banner: tampil statis tanpa navigasi
// - Jika 0 banner: tidak merender apa pun

import { useCallback, useEffect, useRef, useState } from "react"
import { kelasTitikBanner } from "@/lib/carouselBanner"
import { EVENT_BANNER_BERUBAH } from "@/lib/modalBannerKlien"

type Banner = {
  id: string
  title?: string | null
  description?: string | null
  imageUrl: string
  url?: string | null
}

const AUTOPLAY_MS = 5000

export default function BannerCarousel() {
  const [banners, setBanners] = useState<Banner[]>([])
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [versi, setVersi] = useState(0)
  const touchStartX = useRef<number | null>(null)

  // Muat ulang banner setelah banner baru ditambahkan lewat modal di Beranda.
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
          setBanners(Array.isArray(data?.banners) ? data.banners : [])
        }
      } catch {
        if (aktif) setBanners([])
      } finally {
        if (aktif) setLoaded(true)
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

  // Tidak merender apa pun jika belum ada banner
  if (!loaded || banners.length === 0) return null

  const banyak = banners.length > 1

  return (
    <section
      className="relative w-full overflow-hidden rounded-lg bg-[var(--bg-surface-muted)]"
      aria-label="Banner promosi"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="relative h-56 w-full overflow-hidden sm:h-72 md:h-96">
        {/* Trek horizontal: bergeser mulus saat titik, auto-slide, atau swipe */}
        <div
          className="flex h-full w-full transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {banners.map((b, i) => (
            <div
              key={b.id}
              className="relative h-full w-full shrink-0"
              aria-hidden={i !== index}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={b.imageUrl}
                alt={b.title || "Banner promosi Akira Books"}
                className="h-full w-full object-cover"
                draggable={false}
              />

              {/* Overlay blur di sisi kiri agar teks terbaca */}
              <div className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-[var(--overlay-strong)]/70 via-[var(--overlay-strong)]/35 to-transparent backdrop-blur-[2px]" />

              {/* Teks banner (tanpa CTA) */}
              {(b.title || b.description) && (
                <div className="absolute inset-y-0 left-0 flex max-w-md flex-col justify-center gap-2 p-6 text-[var(--text-on-overlay)] sm:p-10">
                  {b.title && (
                    <h3 className="text-xl font-bold drop-shadow sm:text-2xl md:text-3xl">
                      {b.title}
                    </h3>
                  )}
                  {b.description && (
                    <p className="text-sm text-[var(--text-on-overlay)]/90 sm:text-base">
                      {b.description}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Navigasi hanya jika lebih dari 1 banner: titik indikator animasi,
          titik aktif memanjang menjadi pil penanda slide. */}
      {banyak && (
        <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-2">
          {banners.map((b, i) => (
            <button
              key={b.id}
              type="button"
              onClick={() => keIndex(i)}
              aria-label={`Banner ke-${i + 1}`}
              aria-current={i === index}
              className={kelasTitikBanner(i === index)}
            />
          ))}
        </div>
      )}
    </section>
  )
}
