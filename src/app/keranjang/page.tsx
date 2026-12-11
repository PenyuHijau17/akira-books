"use client"

// src/app/keranjang/page.tsx
// Halaman Keranjang Belanja (Tahap 7) — 100% Bahasa Indonesia, tema kertas klasik.

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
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
import { beritahuKeranjangBerubah } from '@/lib/keranjangKlien'
import { bukaModalAuth } from '@/lib/authKlien'
import { KELAS_KONTAINER } from '@/lib/tataLetak'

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
                <div className="grid gap-4">
                  {keranjang.items.map((item) => (
                    <Card key={item.id}>
                      <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 items-center">
                          {/* Sisi kiri: informasi buku */}
                          <div className="space-y-2">
                            <div className="flex items-center gap-3">
                              {item.book?.imageUrl ? (
                                <img
                                  src={item.book.imageUrl}
                                  alt={item.book.title}
                                  className="w-16 h-20 object-cover rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]"
                                />
                              ) : null}
                              <div className="min-w-0">
                                <strong className="block break-words text-[var(--text-primary)]">
                                  {item.book?.title || 'Buku tidak tersedia'}
                                </strong>
                                <div className="text-xs text-[var(--text-secondary)]">
                                  {item.book?.author || '-'} · {item.book?.code || '-'}
                                </div>
                                <div className="mt-1.5">
                                  <Badge variant={item.stokTersedia > 0 ? 'success' : 'danger'}>
                                    Stok tersedia: {item.stokTersedia}
                                  </Badge>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Sisi kanan: kontrol jumlah, subtotal, dan hapus */}
                          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-end gap-2 sm:gap-4">
                            <div className="flex items-center gap-2">
                              <label htmlFor={`qty-${item.id}`} className="text-xs text-[var(--text-secondary)]">
                                Jumlah
                              </label>
                              <input
                                id={`qty-${item.id}`}
                                type="number"
                                min={1}
                                max={item.stokTersedia}
                                defaultValue={item.quantity}
                                key={`${item.id}-${item.quantity}`}
                                onBlur={(event) =>
                                  perbaruiKuantitas(item.id, Number(event.target.value))
                                }
                                className="w-20 px-2 py-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-sm text-[var(--text-primary)]"
                              />
                              <Button
                                variant="secondary"
                                disabled={sedangProses}
                                onClick={() => perbaruiKuantitas(item.id, Math.max(1, item.quantity - 1))}
                              >
                                Kurangi
                              </Button>
                              <Button
                                variant="secondary"
                                disabled={sedangProses || item.quantity >= item.stokTersedia}
                                onClick={() => perbaruiKuantitas(item.id, item.quantity + 1)}
                              >
                                Tambah
                              </Button>
                            </div>
                            <div className="mt-2 sm:mt-0 flex flex-col items-end gap-1">
                              <div className="text-right font-semibold text-[var(--text-primary)]">
                                {rupiah(item.subtotal)}
                              </div>
                              <div className="text-right text-xs text-[var(--text-secondary)]">
                                {rupiah(item.book?.sellingPrice || 0)} / eksemplar
                              </div>
                              <Button
                                variant="danger"
                                disabled={sedangProses}
                                onClick={() => hapusItem(item.id)}
                              >
                                Hapus
                              </Button>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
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
