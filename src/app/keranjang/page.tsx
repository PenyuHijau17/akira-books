"use client"

// src/app/keranjang/page.tsx
// Halaman Keranjang Belanja (Tahap 7) — 100% Bahasa Indonesia, tema kertas klasik.

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  Modal,
  NoticeBox,
  Page,
  PageHeader,
  Section,
} from '@/components/ui'
import { BatasanPelanggan } from '@/components/BatasanPelanggan'
import CheckoutKlien from '@/app/checkout/CheckoutKlien'
import { hitungJumlahKeranjang } from '@/lib/keranjang'
import { labelPersenDiskon } from '@/lib/diskon'
import { beritahuKeranjangBerubah } from '@/lib/keranjangKlien'
import { bukaModalAuth } from '@/lib/authKlien'
import { KELAS_KONTAINER } from '@/lib/tataLetak'
import { rgba, warnaDominanDariPiksel, type WarnaRgb } from '@/lib/warnabuku'

type BukuRingkas = {
  id: string
  code: string
  title: string
  author: string
  imageUrl: string | null
  sellingPrice: number
  status: string
}

type ItemKeranjang = {
  id: string
  bookId: string
  quantity: number
  stokTersedia: number
  subtotal: number
  hargaNormal?: number
  nominalDiskon?: number
  hargaFinal?: number
  book: BukuRingkas | null
}

type Penyesuaian = {
  id?: string
  itemId: string
  bookId: string
  jenis: 'DIHAPUS' | 'DIKURANGI'
  kuantitasLama: number
  kuantitasBaru: number
  stokTersedia: number
  alasan: string
}

type PayloadKeranjang = {
  cartId: string
  versi: number
  versiDisetujui: number
  perluTinjauUlang: boolean
  alasanTinjau: string | null
  items: ItemKeranjang[]
  total: number
  penyesuaian: Penyesuaian[]
}

const rupiah = (nilai: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(nilai || 0)

// Ukuran sampel kecil: cukup membaca warna dominan sampul tanpa membebani HP.
const UKURAN_SAMPEL_WARNA = 24

/** Baca warna dominan sampul; gambar lintas asal yang "ternoda" memakai cadangan. */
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

type PropsKartuItem = {
  item: ItemKeranjang
  sedangProses: boolean
  onUbahKuantitas: (itemId: string, kuantitas: number) => void
  onHapus: (itemId: string) => void
}

/**
 * Kartu item keranjang bergaya BookCard: sampul di kiri dengan aksen gradien
 * warna dominan yang halus, judul/penulis/kode/badge stok rapi, serta kontrol
 * jumlah, subtotal, dan hapus yang kompak di sisi kanan/bawah kartu.
 */
function KartuItemKeranjang({
  item,
  sedangProses,
  onUbahKuantitas,
  onHapus,
}: PropsKartuItem) {
  const [warna, setWarna] = useState<WarnaRgb | null>(null)
  const gambar = typeof item.book?.imageUrl === 'string' ? item.book.imageUrl.trim() : ''
  const judul = item.book?.title || 'Buku tidak tersedia'

  // Warna sampul lama tidak boleh dipakai untuk gambar baru.
  useEffect(() => {
    setWarna(null)
  }, [gambar])

  const latar = warna
    ? `linear-gradient(135deg, ${rgba(warna, 0.22)} 0%, ${rgba(warna, 0.08)} 48%, transparent 88%)`
    : 'linear-gradient(135deg, rgba(120, 113, 108, 0.12) 0%, transparent 80%)'

  return (
    <article className="relative overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{ background: latar }}
      />

      <div className="relative z-10 flex gap-3 p-3 sm:gap-4 sm:p-4">
        {/* Sampul di kiri */}
        <div className="shrink-0">
          {gambar ? (
            <img
              src={gambar}
              alt={`Sampul ${judul}`}
              loading="lazy"
              onLoad={(event) => setWarna(ekstrakWarnaDominan(event.currentTarget))}
              className="h-[88px] w-[64px] rounded-md border border-[var(--border-subtle)] object-cover shadow-sm sm:h-[104px] sm:w-[76px]"
            />
          ) : (
            <div className="grid h-[88px] w-[64px] place-items-center rounded-md border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-1 text-center text-[10px] leading-tight text-[var(--text-muted)] sm:h-[104px] sm:w-[76px]">
              Tanpa sampul
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          {/* Judul, penulis, kode, dan status stok */}
          <div className="min-w-0">
            <h3
              className="line-clamp-2 break-words text-sm font-bold leading-snug text-[var(--text-primary)]"
              title={judul}
            >
              {judul}
            </h3>
            <p className="m-0 mt-0.5 line-clamp-1 text-xs text-[var(--text-secondary)]">
              {item.book?.author || '-'}
              {' · '}
              <span className="font-mono text-[11px]">{item.book?.code || '-'}</span>
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Badge
                variant={item.stokTersedia > 0 ? 'success' : 'danger'}
                className="rounded-full px-2 py-0.5 text-[10px]"
              >
                Stok tersedia: {item.stokTersedia}
              </Badge>
              <span className="text-[10px] text-[var(--text-muted)]">
                {Number(item.nominalDiskon || 0) > 0 ? (
                  <>
                    <Badge variant="danger" className="mr-1 rounded-full px-1.5 py-0 text-[9px]">
                      {labelPersenDiskon({
                        hargaNormal: item.hargaNormal || 0,
                        nominalDiskon: item.nominalDiskon || 0,
                      }) ?? 'Diskon'}
                    </Badge>
                    <span className="line-through">{rupiah(item.hargaNormal || 0)}</span>{' '}
                    <span className="font-semibold text-[var(--text-primary)]">
                      {rupiah(item.hargaFinal || 0)}
                    </span>{' '}
                    / eksemplar
                  </>
                ) : (
                  <>{rupiah(item.book?.sellingPrice || 0)} / eksemplar</>
                )}
              </span>
            </div>
          </div>

          {/* Kontrol jumlah, subtotal, dan hapus */}
          <div className="mt-auto flex flex-wrap items-end justify-between gap-x-3 gap-y-2 border-t border-[var(--border-subtle)] pt-2.5">
            <div className="flex items-center gap-1.5">
              <label
                htmlFor={`qty-${item.id}`}
                className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]"
              >
                Jumlah
              </label>
              <div className="inline-flex items-center overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]">
                <button
                  type="button"
                  aria-label={`Kurangi jumlah ${judul}`}
                  disabled={sedangProses || item.quantity <= 1}
                  onClick={() => onUbahKuantitas(item.id, Math.max(1, item.quantity - 1))}
                  className="grid h-8 w-8 place-items-center text-sm font-bold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  −
                </button>
                <input
                  id={`qty-${item.id}`}
                  type="number"
                  min={1}
                  max={item.stokTersedia}
                  defaultValue={item.quantity}
                  key={`${item.id}-${item.quantity}`}
                  onBlur={(event) => {
                    const nilai = Number(event.target.value)
                    if (Number.isInteger(nilai) && nilai !== item.quantity) {
                      onUbahKuantitas(item.id, nilai)
                    }
                  }}
                  className="w-11 border-x border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1 text-center text-sm text-[var(--text-primary)] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <button
                  type="button"
                  aria-label={`Tambah jumlah ${judul}`}
                  disabled={sedangProses || item.quantity >= item.stokTersedia}
                  onClick={() => onUbahKuantitas(item.id, item.quantity + 1)}
                  className="grid h-8 w-8 place-items-center text-sm font-bold text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="text-right">
                <p className="m-0 text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                  Subtotal
                </p>
                <p className="m-0 text-sm font-bold text-[var(--text-primary)]">
                  {rupiah(item.subtotal)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onHapus(item.id)}
                disabled={sedangProses}
                aria-label={`Hapus ${judul} dari keranjang`}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2 text-[11px] font-semibold text-[var(--status-danger-text)] transition hover:bg-[var(--status-danger-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-danger-text)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Hapus
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}

function IsiHalamanKeranjang() {
  const router = useRouter()
  const [keranjang, setKeranjang] = useState<PayloadKeranjang | null>(null)
  const [memuat, setMemuat] = useState(true)
  const [sedangProses, setSedangProses] = useState(false)
  const [pesanError, setPesanError] = useState<string | null>(null)
  const [perluLogin, setPerluLogin] = useState(false)
  const [bukaKonfirmasi, setBukaKonfirmasi] = useState(false)
  const [bukaCheckout, setBukaCheckout] = useState(false)

  const ringkasanJumlah = hitungJumlahKeranjang(keranjang?.items)
  const ringkasanTeks = memuat
    ? 'Sedang memuat isi keranjang...'
    : ringkasanJumlah.totalEksemplar > 0
      ? `${ringkasanJumlah.jumlahItem} judul buku · ${ringkasanJumlah.totalEksemplar} eksemplar siap diproses.`
      : 'Keranjang Anda masih kosong. Tambahkan buku dari katalog untuk mulai berbelanja.'

  const muat = useCallback(async () => {
    setMemuat(true)
    setPesanError(null)
    try {
      const res = await fetch('/api/keranjang', { cache: 'no-store' })
      if (res.status === 401) {
        setPerluLogin(true)
        setKeranjang(null)
        return
      }
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Gagal memuat keranjang')
      setPerluLogin(false)
      setKeranjang(data as PayloadKeranjang)
    } catch (error: any) {
      setPesanError(error?.message || 'Terjadi kesalahan saat memuat keranjang')
    } finally {
      setMemuat(false)
    }
  }, [])

  useEffect(() => {
    muat()
  }, [muat])

  // Rute /checkout dialihkan ke /keranjang?checkout=1; parameter ini membuka
  // modal checkout langsung di atas keranjang.
  useEffect(() => {
    const parameter = new URLSearchParams(window.location.search)
    if (parameter.get('checkout') === '1') setBukaCheckout(true)
  }, [])

  function sinkronkanUrlCheckout(aktif: boolean) {
    const url = new URL(window.location.href)
    if (aktif) url.searchParams.set('checkout', '1')
    else url.searchParams.delete('checkout')
    window.history.replaceState(null, '', `${url.pathname}${url.search}`)
  }

  function bukaModalCheckout() {
    setBukaCheckout(true)
    sinkronkanUrlCheckout(true)
  }

  function tutupModalCheckout() {
    setBukaCheckout(false)
    sinkronkanUrlCheckout(false)
  }

  async function kirim(method: string, url: string, body?: unknown) {
    setSedangProses(true)
    setPesanError(null)
    try {
      const res = await fetch(url, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Aksi gagal dilakukan')
      setKeranjang(data as PayloadKeranjang)
      beritahuKeranjangBerubah()
      return data
    } catch (error: any) {
      setPesanError(error?.message || 'Terjadi kesalahan')
      return null
    } finally {
      setSedangProses(false)
    }
  }

  async function perbaruiKuantitas(itemId: string, kuantitasBaru: number) {
    if (!Number.isInteger(kuantitasBaru) || kuantitasBaru < 1) return
    await kirim('PATCH', '/api/keranjang', { itemId, quantity: kuantitasBaru })
  }

  async function hapusItem(itemId: string) {
    await kirim('DELETE', `/api/keranjang?itemId=${encodeURIComponent(itemId)}`)
  }

  async function setujuiUlang() {
    const hasil = await kirim('PUT', '/api/keranjang', { action: 'setujui' })
    if (hasil) setBukaKonfirmasi(false)
  }

  if (perluLogin) {
    return (
      <Page>
        <Section>
          <AlertBanner
            type="warning"
            title="Silakan masuk terlebih dahulu"
            description="Keranjang belanja hanya tersedia bagi pelanggan yang sudah masuk."
          />
          <Button onClick={() => bukaModalAuth('masuk')}>Masuk ke Akun</Button>
        </Section>
      </Page>
    )
  }

  return (
    <Page>
      <PageHeader
        title="Keranjang Belanja"
        subtitle={ringkasanTeks}
        notice={
          <>
            Periksa kembali buku yang akan Anda pesan.{' '}
            <strong>Item di keranjang belum menahan stok</strong> sampai checkout diselesaikan.
          </>
        }
        noticeVariant="info"
        badge={
          <span
            aria-hidden="true"
            style={{
              display: 'grid',
              placeItems: 'center',
              width: 52,
              height: 52,
              flex: '0 0 auto',
              borderRadius: 14,
              background: 'var(--accent-primary)',
              color: 'var(--accent-text)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <svg
              viewBox="0 0 24 24"
              width="26"
              height="26"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 3h2l2.4 12.2a2 2 0 0 0 2 1.8h7.7a2 2 0 0 0 2-1.6L21 7H6" />
              <circle cx="9.5" cy="20" r="1.2" />
              <circle cx="18" cy="20" r="1.2" />
            </svg>
          </span>
        }
      />

      {pesanError && (
        <Section>
          <AlertBanner type="error" title="Aksi tidak berhasil" description={pesanError} />
        </Section>
      )}

      {memuat ? (
        <Section>
          <Card><CardContent><p>Sedang memuat keranjang...</p></CardContent></Card>
        </Section>
      ) : !keranjang ? null : (
        <>
          {keranjang.perluTinjauUlang && (
            <Section title="Tinjau Ulang Keranjang">
              <AlertBanner
                type="warning"
                title="Keranjang perlu ditinjau ulang"
                description={
                  keranjang.alasanTinjau ||
                  'Stok buku berubah sehingga isi keranjang disesuaikan otomatis.'
                }
              >
                <div style={{ marginTop: '0.75rem' }}>
                  <Button onClick={() => setBukaKonfirmasi(true)} isLoading={sedangProses}>
                    Tinjau dan Setujui Ulang
                  </Button>
                </div>
              </AlertBanner>
            </Section>
          )}

          {keranjang.penyesuaian.length > 0 && (
            <Section title="Perubahan Stok Terkini">
              <Card style={{ marginBottom: '1rem' }}>
                <CardContent>
                  <ul style={{ margin: 0, paddingLeft: '1.25rem', color: 'var(--text-secondary)' }}>
                    {keranjang.penyesuaian.map((p, indeks) => (
                      <li key={`${p.itemId}-${indeks}`}>
                        {p.jenis === 'DIHAPUS'
                          ? `Item dihapus: ${p.alasan}`
                          : `Kuantitas dikurangi dari ${p.kuantitasLama} menjadi ${p.kuantitasBaru}`}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </Section>
          )}

          {keranjang.items.length === 0 ? (
            <Section title="Keranjang Kosong">
              <Card>
                <CardContent>
                  <NoticeBox variant="muted">Keranjang Anda masih kosong.</NoticeBox>
                </CardContent>
                <CardFooter>
                  <Button onClick={() => router.push('/katalog')}>Jelajahi Katalog</Button>
                </CardFooter>
              </Card>
            </Section>
          ) : (
            <>
              <Section>
                <div className="grid gap-3 sm:gap-4">
                  {keranjang.items.map((item) => (
                    <KartuItemKeranjang
                      key={item.id}
                      item={item}
                      sedangProses={sedangProses}
                      onUbahKuantitas={perbaruiKuantitas}
                      onHapus={hapusItem}
                    />
                  ))}
                </div>
              </Section>

              {/* Ruang aman agar bilah belanja mengambang tidak menutupi item terakhir. */}
              <div aria-hidden="true" className="h-24" />

              <Modal
                open={bukaKonfirmasi}
                onOpenChange={setBukaKonfirmasi}
                title="Setujui Ulang Keranjang"
                confirmText="Setujui Keranjang"
                cancelText="Nanti"
                onConfirm={setujuiUlang}
              >
                <NoticeBox variant="warning">
                  {keranjang.alasanTinjau ||
                    'Stok berubah sehingga isi keranjang perlu diperiksa kembali.'}
                </NoticeBox>
                <NoticeBox variant="muted">
                  Dengan menyetujui, Anda mengonfirmasi kuantitas dan isi keranjang saat ini
                  sebelum checkout.
                </NoticeBox>
              </Modal>
            </>
          )}
        </>
      )}

      {/* Bilah belanja mengambang: total sementara + aksi checkout. */}
      {!memuat && keranjang && keranjang.items.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 shadow-[var(--shadow-nav)] backdrop-blur">
          <div
            className={[
              KELAS_KONTAINER,
              'flex flex-wrap items-center justify-between gap-3 py-3',
            ].join(' ')}
          >
            <div className="min-w-0">
              <div className="text-[0.65rem] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Total sementara · {ringkasanJumlah.jumlahItem} judul ({ringkasanJumlah.totalEksemplar}{' '}
                eksemplar)
              </div>
              <strong className="text-lg text-[var(--text-primary)]">
                {rupiah(keranjang.total)}
              </strong>
            </div>
            <Button
              onClick={bukaModalCheckout}
              disabled={keranjang.perluTinjauUlang || sedangProses}
            >
              Lanjut ke Checkout
            </Button>
          </div>
        </div>
      )}

      {/* Checkout sebagai modal di atas keranjang (footer aksi sticky di dalam modal). */}
      <Modal
        open={bukaCheckout}
        onOpenChange={(buka) => {
          if (!buka) tutupModalCheckout()
        }}
        title="Checkout Pesanan"
        size="xl"
      >
        <CheckoutKlien onKembali={tutupModalCheckout} />
      </Modal>
    </Page>
  )
}

export default function HalamanKeranjang() {
  return (
    <BatasanPelanggan>
      <IsiHalamanKeranjang />
    </BatasanPelanggan>
  )
}
