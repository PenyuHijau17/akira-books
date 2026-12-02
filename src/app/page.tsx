'use client'

// src/app/page.tsx
// Beranda Akira Books — etalase toko buku independen bernuansa kertas klasik.
// 100% Bahasa Indonesia. Tidak memuat field modal/keuntungan (GR-03).

import { useEffect, useState } from 'react'
import { AlertBanner, Badge } from '@/components/ui'
import BannerCarousel from '@/components/BannerCarousel'
import { BookCard } from '@/components/BookCard'
import { toWIBString } from '@/lib/timezone'
import { slugBuku } from '@/lib/slugBuku'
import { bannerTokoLibur } from '@/lib/statusToko'

type BukuEtalase = {
  id: string
  code: string
  slug?: string
  title: string
  author: string
  imageUrl?: string | null
  description?: string | null
  sellingPrice: number
  stockTotal: number
  status: string
}

type StatusToko = {
  isOpen: boolean
  activeClosureReason?: string | null
  lastUpdated?: string | null
}

const langkahBelanja = [
  {
    nomor: '01',
    judul: 'Pilih Buku di Katalog',
    deskripsi:
      'Telusuri judul original dan bekas terkurasi. Periksa detail buku, lalu tambahkan ke keranjang.',
  },
  {
    nomor: '02',
    judul: 'Bayar via QRIS & Unggah Bukti',
    deskripsi:
      'Transfer ke QRIS toko, lalu unggah bukti pembayaran sebelum tenggat 24 jam. Admin memeriksa dalam dua tahap.',
  },
  {
    nomor: '03',
    judul: 'Ambil Minggu Pagi di Booth CFD',
    deskripsi:
      'Pilih jadwal Minggu, lalu ambil buku di booth CFD paling lambat pukul 09.00 WIB.',
  },
]

export default function Page() {
  const [statusToko, setStatusToko] = useState<StatusToko | null>(null)
  const [semuaBuku, setSemuaBuku] = useState<BukuEtalase[]>([])
  const [memuat, setMemuat] = useState(true)
  const [gagal, setGagal] = useState(false)

  useEffect(() => {
    let aktif = true

    async function muatBeranda() {
      setMemuat(true)
      setGagal(false)
      try {
        const [responsToko, responsKatalog] = await Promise.all([
          fetch('/api/store-status', { cache: 'no-store' }),
          fetch('/api/katalog?status=TERSEDIA&sort=terbaru', { cache: 'no-store' }),
        ])
        if (!responsToko.ok || !responsKatalog.ok) {
          throw new Error('Gagal memuat data beranda')
        }

        const dataToko = await responsToko.json()
        const dataKatalog = await responsKatalog.json()
        if (!aktif) return

        setStatusToko({
          isOpen: Boolean(dataToko?.isOpen),
          activeClosureReason: dataToko?.activeClosureReason ?? null,
          lastUpdated: dataToko?.lastUpdated ?? null,
        })

        const daftar: BukuEtalase[] = Array.isArray(dataKatalog?.books)
          ? dataKatalog.books
          : []
        setSemuaBuku(
          daftar.filter(
            (buku) =>
              buku.status === 'TERSEDIA' && Number(buku.stockTotal) > 0
          )
        )
      } catch {
        if (aktif) {
          setGagal(true)
          setStatusToko(null)
          setSemuaBuku([])
        }
      } finally {
        if (aktif) setMemuat(false)
      }
    }

    muatBeranda()
    return () => {
      aktif = false
    }
  }, [])

  const etalase = semuaBuku.slice(0, 6)
  const judulTersedia = semuaBuku.length
  const tokoBuka = statusToko?.isOpen === true
  const bannerLibur = bannerTokoLibur(statusToko)

  return (
    // Layout root sudah membungkus children dengan <main>; memakai <div>
    // di sini mencegah peringatan DOM nesting / hydration di dev overlay.
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      {/* ===================== PEMBERITAHUAN TOKO TUTUP ===================== */}
      {/* Hanya tampil saat Admin Utama menutup toko, lengkap dengan alasannya. */}
      {bannerLibur && (
        <section className="border-b border-[var(--status-danger-border)] bg-[var(--status-danger-bg)]">
          <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
            <AlertBanner
              type="warning"
              title={bannerLibur.judul}
              description={bannerLibur.deskripsi}
            />
          </div>
        </section>
      )}

      {/* ===================== HERO EDITORIAL ===================== */}
      <section className="border-b border-[var(--border-subtle)]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:py-14 lg:py-16">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            {/* Sisi kiri: narasi editorial (7 kolom) */}
            <div className="lg:col-span-7">
              <div className="relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 p-7 shadow-sm sm:p-10">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[var(--accent-primary)] via-[var(--accent-soft)] to-transparent" />
                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--accent-primary)]">
                  Toko Buku Independen · Koleksi Terkurasi
                </p>

                <h1 className="mt-5 max-w-2xl font-serif text-4xl leading-[1.15] tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-[3.25rem]">
                  Buku pilihan untuk dibawa pulang,{' '}
                  <span className="text-[var(--accent-primary)]">Minggu pagi.</span>
                </h1>

                <p className="mt-5 max-w-xl text-sm leading-7 text-[var(--text-secondary)] sm:text-[15px]">
                  Kami merawat koleksi buku{' '}
                  <strong className="font-semibold text-[var(--text-primary)]">original</strong> dan{' '}
                  <strong className="font-semibold text-[var(--text-primary)]">bekas</strong> yang
                  terkurasi satu per satu. Pesan dari mana saja, bayar dengan QRIS
                  toko, lalu ambil di booth CFD pada hari Minggu pagi.
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" />
                    Booth CFD
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" />
                    Minggu pagi
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" />
                    Tutup pukul 09.00 WIB
                  </span>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <a
                    href="/katalog"
                    className="inline-flex items-center justify-center rounded-lg bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--accent-text)] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--accent-primary-hover)] hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                  >
                    Jelajahi Katalog Buku
                  </a>
                  <a
                    href="#cara-pemesanan"
                    className="inline-flex items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/60 px-6 py-3 text-sm font-semibold text-[var(--text-primary)] transition duration-200 hover:bg-[var(--bg-surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                  >
                    Cara Pemesanan
                  </a>
                </div>

                <div className="mt-8 border-t border-[var(--border-subtle)] pt-4 text-[11px] leading-5 text-[var(--text-secondary)]">
                  Pembayaran QRIS toko · bukti diverifikasi dua tahap · stok
                  disesuaikan otomatis
                </div>
              </div>
            </div>

            {/* Sisi kanan: kartu sorotan toko (5 kolom) */}
            <aside className="lg:col-span-5">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-7 shadow-sm sm:p-8">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--accent-primary)]">
                      Sorotan Toko
                    </p>
                    <h2 className="mt-2 font-serif text-xl text-[var(--text-primary)]">
                      Kondisi hari ini
                    </h2>
                  </div>
                  <span
                    className="mt-1 h-2 w-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor:
                        statusToko === null ? 'var(--status-warning-text)' : tokoBuka ? 'var(--status-success-text)' : 'var(--status-danger-text)',
                    }}
                    aria-hidden="true"
                  />
                </div>

                <div className="mt-6">
                  {statusToko === null ? (
                    <Badge className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 px-3 py-1 text-xs font-semibold text-[var(--text-secondary)]">
                      Memeriksa status…
                    </Badge>
                  ) : tokoBuka ? (
                    <Badge className="inline-flex items-center gap-2 rounded-full border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-1 text-xs font-semibold text-[var(--status-success-text)]">
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[var(--status-success-text)]"
                        aria-hidden="true"
                      />
                      Toko Buka
                    </Badge>
                  ) : (
                    <Badge className="inline-flex items-center gap-2 rounded-full border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 py-1 text-xs font-semibold text-[var(--status-danger-text)]">
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[var(--status-danger-text)]"
                        aria-hidden="true"
                      />
                      Toko Libur
                    </Badge>
                  )}
                  {statusToko && !tokoBuka && statusToko.activeClosureReason && (
                    <p className="mt-3 text-xs leading-5 text-[var(--text-secondary)]">
                      {statusToko.activeClosureReason}
                    </p>
                  )}
                </div>

                <div className="mt-7 space-y-5 border-t border-[var(--border-subtle)] pt-6">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--accent-primary)]">
                      Jadwal Pengambilan
                    </p>
                    <p className="mt-1 text-sm font-medium text-[var(--text-primary)]">
                      Setiap Minggu pagi
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      Booth CFD · tutup 09.00 WIB
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--accent-primary)]">
                      Judul Tersedia
                    </p>
                    <p className="mt-1 font-serif text-3xl text-[var(--text-primary)]">
                      {memuat ? '—' : judulTersedia}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      judul siap dipesan hari ini
                    </p>
                  </div>
                </div>

                <div className="mt-7 border-t border-[var(--border-subtle)] pt-5 text-[11px] leading-5 text-[var(--text-secondary)]">
                  {statusToko?.lastUpdated
                    ? `Status diperbarui ${toWIBString(statusToko.lastUpdated)} WIB`
                    : 'Status toko diperbarui berkala.'}
                </div>
              </div>
            </aside>
          </div>

          {gagal && (
            <div className="mt-6 max-w-2xl">
              <AlertBanner
                type="warning"
                title="Informasi toko belum dapat dimuat"
                description="Katalog dan status toko sedang tidak tersedia. Silakan muat ulang halaman beberapa saat lagi."
              />
            </div>
          )}
        </div>
      </section>

      {/* ===================== BANNER PROMOSI ===================== */}
      {/* BannerCarousel tidak merender apa pun saat 0 banner aktif; empty:hidden
          memastikan kotak ini tidak menyisakan ruang kosong. */}
      <div className="mx-auto max-w-7xl px-4 pb-2 pt-8 empty:hidden sm:pt-10">
        <BannerCarousel />
      </div>

      {/* ===================== ETALASE BUKU ===================== */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--accent-primary)]">
              Dari Rak Kami
            </p>
            <h2 className="mt-3 font-serif text-2xl text-[var(--text-primary)] sm:text-3xl">
              Koleksi Buku Pilihan
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--text-secondary)]">
              Judul yang baru tersedia dan masih bisa dipesan hari ini.
            </p>
          </div>
          <a
            href="/katalog"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--accent-primary)] underline decoration-[var(--accent-primary)]/40 underline-offset-4 transition hover:text-[var(--text-primary)]"
          >
            Lihat semua buku <span aria-hidden="true">→</span>
          </a>
        </div>

        {memuat ? (
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-[380px] animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 p-6 shadow-sm"
                aria-hidden="true"
              />
            ))}
          </div>
        ) : etalase.length === 0 ? (
          <div className="mt-8 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 p-6 text-center shadow-sm">
            <p className="font-serif text-lg text-[var(--text-primary)]">Rak sedang dirapikan</p>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Belum ada judul yang siap dipesan. Kembali lagi nanti atau cek
              katalog untuk melihat koleksi lainnya.
            </p>
            <a
              href="/katalog"
              className="mt-5 inline-flex rounded-lg border border-[var(--border-subtle)] px-5 py-2 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-muted)]"
            >
              Buka Katalog
            </a>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
            {etalase.map((buku) => (
              <BookCard
                key={buku.id}
                buku={buku}
                href={`/katalog/${encodeURIComponent(
                  buku.slug || slugBuku(buku.title, buku.code) || buku.code
                )}`}
              />
            ))}
          </div>
        )}
      </section>

      {/* ===================== ALUR BELANJA ===================== */}
      <section
        id="cara-pemesanan"
        className="scroll-mt-24 border-y border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]"
      >
        <div className="mx-auto max-w-7xl px-4 py-12 sm:py-14">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--accent-primary)]">
              Panduan Singkat
            </p>
            <h2 className="mt-3 font-serif text-2xl text-[var(--text-primary)] sm:text-3xl">
              Tiga langkah membawa buku pulang
            </h2>
            <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
              Dari rak toko sampai ke tangan Anda di booth CFD.
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {langkahBelanja.map((langkah) => (
              <article
                key={langkah.nomor}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 p-6 shadow-sm"
              >
                <span className="font-serif text-3xl text-[var(--accent-primary)]/35">
                  {langkah.nomor}
                </span>
                <h3 className="mt-3 font-serif text-base text-[var(--text-primary)]">
                  {langkah.judul}
                </h3>
                <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
                  {langkah.deskripsi}
                </p>
              </article>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <a
              href="/katalog"
              className="inline-flex items-center justify-center rounded-lg bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--accent-text)] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--accent-primary-hover)] hover:shadow-md"
            >
              Mulai dari Katalog
            </a>
            <p className="text-xs text-[var(--text-secondary)]">
              Sudah punya akun?{' '}
              <a
                href="/login"
                className="font-semibold text-[var(--accent-primary)] underline underline-offset-4"
              >
                Masuk di sini
              </a>
            </p>
          </div>
        </div>
      </section>

      {/* ===================== CATATAN OPERASIONAL ===================== */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:py-12">
        <div className="flex flex-col gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-lg text-[var(--text-primary)]">
              Ingin melihat langsung koleksinya?
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Kami berada di booth CFD setiap Minggu pagi. Pengambilan ditutup
              pukul 09.00 WIB.
            </p>
          </div>
          <a
            href="/katalog"
            className="inline-flex shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-muted)]"
          >
            Cari buku sekarang
          </a>
        </div>
      </section>
    </div>
  )
}
