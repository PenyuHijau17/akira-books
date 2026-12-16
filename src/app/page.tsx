'use client'

// src/app/page.tsx
// Beranda Akira Books — etalase toko buku independen bernuansa kertas klasik.
// 100% Bahasa Indonesia. Tidak memuat field modal/keuntungan (GR-03).

import { useEffect, useState } from 'react'
import {
  AlertBanner,
  Badge,
  Button,
  Modal,
  Page as BasePage,
  PageHeader,
  Section,
  BookGrid,
} from '@/components/ui'
import BannerCarousel from '@/components/BannerCarousel'
import { BookCard } from '@/components/BookCard'
import { ModalStatusToko, type StatusTokoRingkas } from '@/components/admin/ModalStatusToko'
import { toWIBString } from '@/lib/timezone'
import { slugBuku } from '@/lib/slugBuku'
import { bannerTokoLibur } from '@/lib/statusToko'
import { adminDilarangBelanja } from '@/lib/aksesBelanja'
import { adalahRoleAdmin } from '@/lib/navigasiAdmin'
import {
  TEKS_BOOTH_CFD,
  labelTanggalMinggu,
  pilihJadwalPengambilanAktif,
  type JadwalPengambilanAktif,
} from '@/lib/jadwalBeranda'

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

type LangkahBelanja = {
  nomor: '01' | '02' | '03'
  judul: string
  ringkasan: string
  poin: string[]
}

const langkahBelanja: LangkahBelanja[] = [
  {
    nomor: '01',
    judul: 'Pilih Buku di Katalog',
    ringkasan:
      'Telusuri koleksi buku original dan bekas terkurasi, cek stoknya, lalu masukkan ke keranjang.',
    poin: [
      'Buka halaman Katalog dan cari judul, penulis, penerbit, atau kode buku yang Anda inginkan.',
      'Periksa detail buku untuk melihat deskripsi, kondisi, harga jual, serta sisa stok yang tersedia.',
      'Tekan + Keranjang (atau Tandai untuk menyimpan buku incaran), lalu lanjutkan ke halaman Checkout.',
      'Pastikan status toko sedang Buka sebelum checkout; sistem menyesuaikan keranjang otomatis bila ada perubahan stok.',
    ],
  },
  {
    nomor: '02',
    judul: 'Bayar QRIS atau Tunai di Tempat',
    ringkasan:
      'Selesaikan pembayaran lewat QRIS toko atau pilih bayar tunai langsung saat pengambilan di booth.',
    poin: [
      'Metode QRIS: Pindai kode QRIS toko pada halaman detail pesanan dan unggah bukti transfer (JPG/PNG/WebP maksimal 5 MB) sebelum tenggat 24 jam WIB.',
      'Verifikasi 2 Tahap: Bukti transfer diperiksa Admin Biasa lalu disetujui final oleh Admin Utama agar transaksi aman dan akurat.',
      'Metode Tunai di Tempat (CFD): Tidak perlu transfer di muka—siapkan uang tunai sesuai total pesanan dan bayar langsung di booth saat pengambilan.',
      'Batas Waktu: Pesanan QRIS yang melewati batas waktu 24 jam WIB tanpa pembayaran akan dibatalkan otomatis dan stok dilepaskan kembali.',
    ],
  },
  {
    nomor: '03',
    judul: 'Ambil Minggu Pagi di Booth CFD Klaten',
    ringkasan:
      'Pilih tanggal Minggu yang tersedia saat checkout dan ambil buku Anda di booth CFD Klaten sebelum pukul 09.00 WIB.',
    poin: [
      'Pilih salah satu tanggal hari Minggu masa depan yang tersedia saat checkout (atau ajukan perubahan jadwal di detail pesanan).',
      'Lokasi & Jam Pengambilan: Datang langsung ke booth Akira Books di area Car Free Day (CFD) setiap Minggu pagi; pengambilan ditutup pukul 09.00 WIB.',
      'Tunjukkan nomor pesanan kepada petugas booth saat serah terima buku (serta pembayaran tunai jika memilih Tunai di Tempat).',
      'Jika berhalangan hadir lewat pukul 09.00 WIB, buku ditahan sementara hingga 24 jam agar bisa dijadwalkan ulang secara manual bersama admin.',
    ],
  },
]

function IkonLangkah({ nomor }: { nomor: LangkahBelanja['nomor'] }) {
  if (nomor === '01') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5H6.5A2.5 2.5 0 0 0 4 21V5.5Zm0 0v15.5M8 7.5h8M8 11h5"
        />
      </svg>
    )
  }
  if (nomor === '02') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
      >
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path strokeLinecap="round" d="M3 10h18M7 15h4" />
      </svg>
    )
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 21s7-5.4 7-11a7 7 0 1 0-14 0c0 5.6 7 11 7 11Z"
      />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  )
}

export default function Page() {
  const [statusToko, setStatusToko] = useState<StatusToko | null>(null)
  const [semuaBuku, setSemuaBuku] = useState<BukuEtalase[]>([])
  const [memuat, setMemuat] = useState(true)
  const [gagal, setGagal] = useState(false)
  const [langkahAktif, setLangkahAktif] = useState<LangkahBelanja | null>(null)
  const [peran, setPeran] = useState<string | null>(null)
  const [statusTerbuka, setStatusTerbuka] = useState(false)
  const [jadwalAktif, setJadwalAktif] = useState<JadwalPengambilanAktif | null>(null)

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

  // Jadwal pengambilan aktif milik Customer yang sedang login. Hanya diambil
  // saat peran diketahui agar pengunjung/Admin tidak memanggil API pesanan.
  useEffect(() => {
    if (peran !== 'CUSTOMER') {
      setJadwalAktif(null)
      return
    }

    let aktif = true
    fetch('/api/jadwal', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (aktif) setJadwalAktif(pilihJadwalPengambilanAktif(data?.pesanan))
      })
      .catch(() => {
        if (aktif) setJadwalAktif(null)
      })

    return () => {
      aktif = false
    }
  }, [peran])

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
        <Section title="Pemberitahuan Toko Tutup">
          <AlertBanner
            type="warning"
            title={bannerLibur.judul}
            description={bannerLibur.deskripsi}
          />
        </Section>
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
              terkurasi satu per satu. Pesan dari mana saja, bayar dengan QRIS
              toko, lalu ambil di booth CFD Klaten pada hari Minggu pagi.
            </p>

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

            {/* Jadwal Pengambilan — dinamis bila Customer punya jadwal disetujui */}
            <div className="p-5 sm:p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
                Jadwal Pengambilan
              </p>
              <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                {jadwalAktif ? labelTanggalMinggu(jadwalAktif.tanggal) : 'Setiap Minggu pagi'}
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{TEKS_BOOTH_CFD}</p>
              {jadwalAktif && (
                <a
                  href={`/pesanan/${encodeURIComponent(jadwalAktif.orderId)}`}
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] underline decoration-[var(--accent-primary)]/40 underline-offset-4 transition hover:text-[var(--text-primary)]"
                >
                  Lihat detail pesanan <span aria-hidden="true">→</span>
                </a>
              )}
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
                judul siap dipesan hari ini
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
            <a
              href="/admin/banner"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/60 px-4 py-2 text-sm font-semibold text-[var(--accent-primary)] transition hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              <span aria-hidden="true">+</span> Tambah Banner
            </a>
          ) : undefined
        }
      >
        <BannerCarousel />
      </Section>

      {/* ===================== ETALASE BUKU ===================== */}
      <Section title="Koleksi Buku Pilihan" description="Judul yang baru tersedia dan masih bisa dipesan hari ini.">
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
          <BookGrid>
            {[280, 340, 300, 330].map((tinggi, i) => (
              <div
                key={i}
                style={{ height: `${tinggi}px` }}
                className="mb-4 break-inside-avoid animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 p-6 shadow-sm"
                aria-hidden="true"
              />
            ))}
          </BookGrid>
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
          <BookGrid>
            {etalase.map((buku) => (
              <BookCard
                key={buku.id}
                buku={buku}
                href={`/katalog/${encodeURIComponent(
                  buku.slug || slugBuku(buku.title, buku.code) || buku.code
                )}`}
                admin={adminDilarangBelanja(peran)}
                peran={peran}
              />
            ))}
          </BookGrid>
        )}
      </Section>

      {/* ===================== ALUR BELANJA ===================== */}
      <Section
        title="Tiga langkah membawa buku pulang"
        description="Dari rak toko sampai ke tangan Anda di booth CFD Klaten."
      >
        <div id="cara-pemesanan" className="mt-7 grid gap-4 md:grid-cols-3">
          {langkahBelanja.map((langkah) => (
            <article
              key={langkah.nomor}
              className="group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] border-t-2 border-t-[var(--accent-primary)] bg-[var(--bg-surface)] p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[var(--accent-primary)] hover:shadow-[var(--shadow-card)]"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center rounded-md bg-[var(--accent-primary)] px-2.5 py-1 text-xs font-bold tracking-wider text-[var(--accent-text)] shadow-sm">
                    {langkah.nomor}
                  </span>
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)]/40 bg-[var(--bg-surface-muted)] text-[var(--accent-primary)] transition group-hover:border-[var(--accent-primary)]">
                    <IkonLangkah nomor={langkah.nomor} />
                  </span>
                </div>
                <h3 className="mt-3.5 font-serif text-base font-bold leading-snug text-[var(--text-primary)]">
                  {langkah.judul}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {langkah.ringkasan}
                </p>
              </div>

              <div className="mt-4 pt-1">
                <button
                  type="button"
                  onClick={() => setLangkahAktif(langkah)}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] underline decoration-[var(--accent-primary)]/40 underline-offset-4 transition hover:text-[var(--accent-primary-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                >
                  Baca selengkapnya <span aria-hidden="true">→</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      </Section>

      <Modal
        open={langkahAktif !== null}
        onOpenChange={(terbuka) => {
          if (!terbuka) setLangkahAktif(null)
        }}
        title={langkahAktif ? `Langkah ${langkahAktif.nomor} · ${langkahAktif.judul}` : ''}
        onCancel={() => setLangkahAktif(null)}
        cancelText="Tutup"
        size="md"
      >
        {langkahAktif && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-xs font-bold text-[var(--accent-text)]">
                {langkahAktif.nomor}
              </span>
              <p className="m-0 text-sm font-medium leading-relaxed text-[var(--text-primary)]">
                {langkahAktif.ringkasan}
              </p>
            </div>

            <ul className="space-y-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {langkahAktif.poin.map((butir, indeks) => (
                <li key={indeks} className="flex items-start gap-2.5">
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-primary)]"
                    aria-hidden="true"
                  />
                  <span>{butir}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Modal>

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
