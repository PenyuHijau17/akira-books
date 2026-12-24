'use client'

// src/app/page.tsx
// Beranda Akira Books — etalase toko buku independen bernuansa kertas klasik.
// 100% Bahasa Indonesia. Tidak memuat field modal/keuntungan (GR-03).

import { useEffect, useState } from 'react'
import {
  AlertBanner,
  Badge,
  Page as BasePage,
  KELAS_KONTAINER,
  Section,
  BookGrid,
} from '@/components/ui'
import BannerCarousel from '@/components/BannerCarousel'
import { BookCard, type BukuKartu } from '@/components/BookCard'
import { BookCardSkeleton } from '@/components/BookCardSkeleton'
import { ModalDetailBuku } from '@/components/ModalDetailBuku'
import { ModalStatusToko, type StatusTokoRingkas } from '@/components/admin/ModalStatusToko'
import { ModalBannerForm } from '@/components/admin/ModalBannerForm'
import { toWIBString } from '@/lib/timezone'
import { bannerTokoLibur } from '@/lib/statusToko'
import { adminDilarangBelanja } from '@/lib/aksesBelanja'
import { adalahRoleAdmin } from '@/lib/navigasiAdmin'
import { TEKS_BOOTH_CFD } from '@/lib/jadwalBeranda'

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

export default function Page() {
  const [statusToko, setStatusToko] = useState<StatusToko | null>(null)
  const [semuaBuku, setSemuaBuku] = useState<BukuEtalase[]>([])
  const [memuat, setMemuat] = useState(true)
  const [gagal, setGagal] = useState(false)
  const [peran, setPeran] = useState<string | null>(null)
  const [statusTerbuka, setStatusTerbuka] = useState(false)
  const [bannerTerbuka, setBannerTerbuka] = useState(false)
  // Modal pop-up detail buku dari etalase beranda (tanpa pindah halaman).
  const [detailBuku, setDetailBuku] = useState<BukuKartu | null>(null)

  useEffect(() => {
    let aktif = true

    // Peran dipakai hanya untuk menampilkan tombol Edit buku bagi admin.
    fetch('/api/auth', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (aktif) setPeran((data?.user?.role as string) ?? null)
      })
      .catch(() => {
        /* tetap tampil sebagai pengunjung biasa */
      })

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
  const adalahAdmin = adalahRoleAdmin(peran)
  const adminUtama = peran === 'ADMIN_UTAMA'

  const isiKartuStatus = (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
          Status Toko
        </p>
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{
            backgroundColor:
              statusToko === null
                ? 'var(--status-warning-text)'
                : tokoBuka
                  ? 'var(--status-success-text)'
                  : 'var(--status-danger-text)',
          }}
          aria-hidden="true"
        />
      </div>
      <div className="mt-2">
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
      </div>
      {statusToko && !tokoBuka && statusToko.activeClosureReason && (
        <p className="mt-2 line-clamp-2 text-xs leading-5 text-[var(--text-secondary)]">
          {statusToko.activeClosureReason}
        </p>
      )}
      <p className="mt-2 text-[11px] leading-5 text-[var(--text-secondary)]">
        {statusToko?.lastUpdated
          ? `Diperbarui ${toWIBString(statusToko.lastUpdated)} WIB`
          : 'Status toko diperbarui berkala.'}
      </p>
    </>
  )

  return (
    <BasePage>
      {/* ===================== PEMBERITAHUAN TOKO TUTUP ===================== */}
      {bannerLibur && (
        <div className="sticky top-[65px] z-40">
          <div className={KELAS_KONTAINER}>
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2.5 rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)]/95 px-3.5 py-2 text-[var(--status-warning-text)] shadow-[var(--shadow-soft)] backdrop-blur-sm"
            >
              <span
                aria-hidden="true"
                className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-current text-[11px] font-bold leading-none"
              >
                !
              </span>
              <p className="line-clamp-2 min-w-0 flex-1 text-xs leading-5 sm:text-[13px]">
                <span className="font-semibold">{bannerLibur.judul}</span>{' '}
                <span className="opacity-90">· {bannerLibur.deskripsi}</span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ===================== HERO EDITORIAL + SOROTAN TOKO ===================== */}
      <Section>
        <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 shadow-sm">
          {/* Bagian atas: narasi editorial */}
          <div className="relative p-7 sm:p-10">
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
              terkurasi satu per satu. Telusuri katalognya lebih dulu, lalu beli
              langsung di booth CFD Klaten pada hari Minggu pagi.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="/katalog"
                className="inline-flex items-center justify-center rounded-lg bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--accent-text)] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--accent-primary-hover)] hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
              >
                Jelajahi Katalog Buku
              </a>
            </div>

            <div className="mt-8 border-t border-[var(--border-subtle)] pt-4 text-[11px] leading-5 text-[var(--text-secondary)]">
              Pembelian langsung di booth · bayar tunai atau QRIS di tempat · stok
              diperbarui setiap hari
            </div>
          </div>

          {/* Bagian bawah: sorotan toko ringkas, kontras tinggi, menyatu di kartu hero */}
          <div className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/70 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {/* Status Toko — interaktif (modal) hanya untuk Admin Utama */}
            {adminUtama ? (
              <button
                type="button"
                onClick={() => setStatusTerbuka(true)}
                aria-haspopup="dialog"
                title="Ubah status toko"
                className="group w-full cursor-pointer p-5 text-left transition hover:bg-[var(--bg-surface)]/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[-2px] focus-visible:outline-[var(--accent-primary)] sm:p-6"
              >
                {isiKartuStatus}
                <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] underline decoration-[var(--accent-primary)]/40 underline-offset-4">
                  Ubah status toko <span aria-hidden="true">→</span>
                </span>
              </button>
            ) : (
              <div className="p-5 sm:p-6">{isiKartuStatus}</div>
            )}

            {/* Jadwal Pengambilan — informasi booth CFD Klaten */}
            <div className="p-5 sm:p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                Jadwal Booth
              </p>
              <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                Setiap Minggu pagi
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{TEKS_BOOTH_CFD}</p>
            </div>

            {/* Judul Tersedia */}
            <div className="p-5 sm:p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                Judul Tersedia
              </p>
              <p className="mt-1 font-serif text-3xl text-[var(--text-primary)]">
                {memuat ? '—' : judulTersedia}
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                judul tersedia di rak toko
              </p>
              {adalahAdmin && (
                <a
                  href="/admin/buku"
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] underline decoration-[var(--accent-primary)]/40 underline-offset-4 transition hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                >
                  Kelola Buku <span aria-hidden="true">→</span>
                </a>
              )}
            </div>
          </div>
        </div>

        {gagal && (
          <AlertBanner
            type="warning"
            title="Informasi toko belum dapat dimuat"
            description="Katalog dan status toko sedang tidak tersedia. Silakan muat ulang halaman beberapa saat lagi."
          />
        )}
      </Section>

      {/* ===================== BANNER PROMOSI ===================== */}
      <Section
        title="Promo & Berita Terkini"
        actions={
          adalahAdmin ? (
            <button
              type="button"
              onClick={() => setBannerTerbuka(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/60 px-4 py-2 text-sm font-semibold text-[var(--accent-primary)] transition hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              <span aria-hidden="true">+</span> Tambah Banner
            </button>
          ) : undefined
        }
      >
        <BannerCarousel />
      </Section>

      {/* ===================== ETALASE BUKU ===================== */}
      <Section title="Koleksi Buku Pilihan" description="Judul yang baru tersedia di rak toko kami.">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--accent-primary)]">
              Dari Rak Kami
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
          <BookGrid aria-busy="true" aria-label="Sedang memuat koleksi buku">
            {Array.from({ length: 6 }).map((_, i) => (
              <BookCardSkeleton key={i} />
            ))}
          </BookGrid>
        ) : etalase.length === 0 ? (
          <div className="mt-8 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 p-6 text-center shadow-sm">
            <p className="font-serif text-lg text-[var(--text-primary)]">Rak sedang dirapikan</p>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Belum ada judul yang tampil. Kembali lagi nanti atau buka katalog
              untuk melihat koleksi lainnya.
            </p>
            <a
              href="/katalog"
              className="mt-5 inline-flex rounded-lg border border-[var(--border-subtle)] px-5 py-2 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-muted)]"
            >
              Buka Katalog
            </a>
          </div>
        ) : (
          <BookGrid>
            {etalase.map((buku) => (
              <BookCard
                key={buku.id}
                buku={buku}
                href="/katalog"
                admin={adminDilarangBelanja(peran)}
                peran={peran}
                onLihatDetail={(buku) => setDetailBuku(buku)}
              />
            ))}
          </BookGrid>
        )}
      </Section>

      {/* Modal detail buku — dibuka dari kartu etalase tanpa pindah halaman. */}
      <ModalDetailBuku
        buku={detailBuku}
        terbuka={Boolean(detailBuku)}
        onTutup={() => setDetailBuku(null)}
        admin={adalahAdmin}
      />

      {/* Modal Tambah Banner — dibuka dari tombol "+ Tambah Banner" di Beranda. */}
      {adalahAdmin && (
        <ModalBannerForm
          terbuka={bannerTerbuka}
          onTutup={() => setBannerTerbuka(false)}
          peran={peran}
        />
      )}

      {/* Modal status toko — hanya dirender untuk Admin Utama. */}
      {adminUtama && (
        <ModalStatusToko
          terbuka={statusTerbuka}
          onTutup={() => setStatusTerbuka(false)}
          statusAwal={
            statusToko
              ? {
                  isOpen: statusToko.isOpen,
                  activeClosureReason: statusToko.activeClosureReason ?? null,
                  lastUpdated: statusToko.lastUpdated ?? null,
                }
              : null
          }
          onBerhasil={(status: StatusTokoRingkas) => {
            setStatusToko({
              isOpen: status.isOpen,
              activeClosureReason: status.activeClosureReason,
              lastUpdated: status.lastUpdated,
            })
          }}
        />
      )}
    </BasePage>
  )
}
