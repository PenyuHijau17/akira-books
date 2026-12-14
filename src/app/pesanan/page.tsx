"use client"

// src/app/pesanan/page.tsx
// Pesanan Saya — dua tab utama: daftar pesanan (default) dan notifikasi pesanan.
// Kartu pesanan dibuat ringkas agar kode, status, metadata, total, dan tombol
// detail langsung terbaca tanpa kotak abu-abu berlapis. 100% Bahasa Indonesia.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  NoticeBox,
  Page,
  PageHeader,
  Section,
} from '@/components/ui'
import { BatasanPelanggan } from '@/components/BatasanPelanggan'
import { RiwayatNotifikasiPelanggan } from '@/components/pesanan/RiwayatNotifikasiPelanggan'
import { labelStatusPesanan } from '@/lib/pesanan'
import { bukaModalAuth } from '@/lib/authKlien'
import { EVENT_NOTIFIKASI_BERUBAH } from '@/lib/notifikasi'
import {
  FILTER_PESANAN_PELANGGAN,
  TAB_PESANAN_PELANGGAN,
  filterPesananPelanggan,
  hitungPerFilter,
  labelLencanaNotifikasi,
  pesananPerluTindakan,
  type FilterPesananPelanggan,
  type TabPesananPelanggan,
} from '@/lib/pesananPelanggan'

type ItemPesanan = {
  id: string
  snapshotCode: string
  snapshotTitle: string
  quantity: number
  subtotal: number
}

type Pesanan = {
  id: string
  orderNumber: string
  orderStatus: string
  paymentProofStatus: string
  pickupStatus: string
  paymentMethod: string
  paymentDeadline: string
  totalAmount: number
  createdAt: string
  orderItems: ItemPesanan[]
}

const rupiah = (nilai: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(nilai || 0)

const tanggalSingkat = (nilai: string) =>
  new Date(nilai).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  })

function warnaStatus(status: string) {
  if (status === 'SELESAI') return 'success' as const
  if (status === 'DIBATALKAN') return 'danger' as const
  if (status === 'MENUNGGU_PEMBAYARAN') return 'warning' as const
  return 'info' as const
}

function IsiHalamanPesanan() {
  const router = useRouter()
  const [daftar, setDaftar] = useState<Pesanan[]>([])
  const [memuat, setMemuat] = useState(true)
  const [pesanError, setPesanError] = useState<string | null>(null)
  const [perluLogin, setPerluLogin] = useState(false)
  const [tab, setTab] = useState<TabPesananPelanggan>('daftar')
  const [filter, setFilter] = useState<FilterPesananPelanggan>('semua')
  const [belumDibaca, setBelumDibaca] = useState(0)

  const muat = useCallback(async () => {
    setMemuat(true)
    setPesanError(null)
    try {
      const res = await fetch('/api/pesanan', { cache: 'no-store' })
      if (res.status === 401) {
        setPerluLogin(true)
        return
      }
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Gagal memuat pesanan')
      setPerluLogin(false)
      setDaftar(data.pesanan || [])
    } catch (error: any) {
      setPesanError(error?.message || 'Terjadi kesalahan saat memuat pesanan')
    } finally {
      setMemuat(false)
    }
  }, [])

  useEffect(() => {
    muat()
  }, [muat])

  // Tab notifikasi dapat dibuka langsung lewat /pesanan#notifikasi.
  useEffect(() => {
    if (window.location.hash === '#notifikasi') setTab('notifikasi')
  }, [])

  // Lencana jumlah notifikasi belum dibaca pada tab Notifikasi Pesanan.
  useEffect(() => {
    let aktif = true
    const segarkan = async () => {
      try {
        const res = await fetch('/api/notifikasi?limit=1', { cache: 'no-store' })
        if (!res.ok) return
        const data = await res.json().catch(() => null)
        if (aktif) setBelumDibaca(Number(data?.belumDibaca) || 0)
      } catch {
        // Lencana bersifat pelengkap; kegagalan tidak menghalangi daftar pesanan.
      }
    }
    void segarkan()
    window.addEventListener(EVENT_NOTIFIKASI_BERUBAH, segarkan)
    return () => {
      aktif = false
      window.removeEventListener(EVENT_NOTIFIKASI_BERUBAH, segarkan)
    }
  }, [])

  const jumlahPerFilter = useMemo(() => hitungPerFilter(daftar), [daftar])
  const daftarTampil = useMemo(
    () => filterPesananPelanggan(daftar, filter),
    [daftar, filter]
  )
  const lencanaNotifikasi = labelLencanaNotifikasi(belumDibaca)

  function bukaTab(berikutnya: TabPesananPelanggan) {
    setTab(berikutnya)
    if (berikutnya === 'notifikasi' && window.location.hash !== '#notifikasi') {
      window.history.replaceState(null, '', '#notifikasi')
    }
    if (berikutnya === 'daftar' && window.location.hash === '#notifikasi') {
      window.history.replaceState(null, '', window.location.pathname)
    }
  }

  if (perluLogin) {
    return (
      <Page>
        <Section>
          <AlertBanner
            type="warning"
            title="Silakan masuk terlebih dahulu"
            description="Daftar pesanan hanya tersedia bagi pelanggan yang sudah masuk."
          />
          <Button onClick={() => bukaModalAuth('masuk')}>Masuk ke Akun</Button>
        </Section>
      </Page>
    )
  }

  return (
    <Page>
      <PageHeader
        title="Pesanan Saya"
        subtitle="Pantau status pembayaran, jadwal pengambilan, dan notifikasi pesanan Anda."
      />

      <Section>
        <div
          role="tablist"
          aria-label="Bagian halaman pesanan"
          className="flex flex-wrap gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-1.5"
        >
          {TAB_PESANAN_PELANGGAN.map((item) => {
            const aktif = tab === item.value
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                id={`tab-${item.value}`}
                aria-selected={aktif}
                aria-controls={`panel-${item.value}`}
                onClick={() => bukaTab(item.value)}
                className={[
                  'inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition sm:flex-none',
                  aktif
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-text)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]',
                ].join(' ')}
              >
                <span>{item.label}</span>
                {item.value === 'notifikasi' && lencanaNotifikasi && (
                  <span
                    className={[
                      'inline-flex min-w-[1.35rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums',
                      aktif
                        ? 'bg-[var(--accent-text)] text-[var(--accent-primary)]'
                        : 'bg-[var(--status-danger-bg,#fde8e8)] text-[var(--status-danger-text,#b42318)]',
                    ].join(' ')}
                    aria-label={`${belumDibaca} notifikasi belum dibaca`}
                  >
                    {lencanaNotifikasi}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </Section>

      {pesanError && (
        <Section>
          <AlertBanner type="error" title="Gagal memuat pesanan" description={pesanError} />
        </Section>
      )}

      {tab === 'daftar' ? (
        <div
          role="tabpanel"
          id="panel-daftar"
          aria-labelledby="tab-daftar"
          className="flex flex-col gap-8"
        >
          <Section title="Daftar Pesanan Saya">
            <div className="flex flex-wrap gap-2">
              {FILTER_PESANAN_PELANGGAN.map((item) => {
                const aktif = filter === item.value
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setFilter(item.value)}
                    aria-pressed={aktif}
                    title={item.keterangan}
                    className={[
                      'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                      aktif
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]/60 hover:text-[var(--text-primary)]',
                    ].join(' ')}
                  >
                    <span>{item.label}</span>
                    <span className="rounded-full bg-[var(--bg-surface-muted)] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[var(--text-muted)]">
                      {jumlahPerFilter[item.value]}
                    </span>
                  </button>
                )
              })}
            </div>

            {memuat ? (
              <Card>
                <CardContent>
                  <p className="m-0 text-sm text-[var(--text-secondary)]">
                    Sedang memuat pesanan...
                  </p>
                </CardContent>
              </Card>
            ) : daftar.length === 0 ? (
              <Card>
                <CardContent>
                  <NoticeBox variant="muted">Anda belum memiliki pesanan.</NoticeBox>
                </CardContent>
                <CardFooter>
                  <Button onClick={() => router.push('/katalog')}>Mulai Belanja</Button>
                </CardFooter>
              </Card>
            ) : daftarTampil.length === 0 ? (
              <NoticeBox variant="muted">
                Tidak ada pesanan pada filter ini. Pilih &quot;Semua&quot; untuk melihat seluruh
                pesanan Anda.
              </NoticeBox>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {daftarTampil.map((pesanan) => {
                  const perluTindakan = pesananPerluTindakan(pesanan)
                  return (
                    <Card key={pesanan.id} style={{ padding: '1rem', height: '100%' }}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <strong className="block break-words font-serif text-base leading-snug text-[var(--text-primary)]">
                            {pesanan.orderNumber}
                          </strong>
                          <p className="m-0 mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                            {tanggalSingkat(pesanan.createdAt)} WIB ·{' '}
                            {pesanan.orderItems.length} judul ·{' '}
                            {pesanan.paymentMethod === 'QRIS' ? 'QRIS' : 'Tunai (CFD)'}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                          {perluTindakan && (
                            <Badge variant="warning" className="text-[10px]">
                              Perlu tindakan
                            </Badge>
                          )}
                          <Badge variant={warnaStatus(pesanan.orderStatus)}>
                            {labelStatusPesanan(pesanan.orderStatus)}
                          </Badge>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-end justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
                        <div className="min-w-0">
                          <div className="text-[0.65rem] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                            Total Pembayaran
                          </div>
                          <strong className="block text-base text-[var(--text-primary)]">
                            {rupiah(pesanan.totalAmount)}
                          </strong>
                          <span className="block text-[11px] text-[var(--text-muted)]">
                            Tenggat {tanggalSingkat(pesanan.paymentDeadline)} WIB
                          </span>
                        </div>
                        <Button
                          variant="secondary"
                          onClick={() => router.push(`/pesanan/${pesanan.id}`)}
                          className="shrink-0"
                        >
                          Lihat Detail
                        </Button>
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}
          </Section>
        </div>
      ) : (
        <div
          role="tabpanel"
          id="panel-notifikasi"
          aria-labelledby="tab-notifikasi"
        >
          <Section>
            <RiwayatNotifikasiPelanggan ringkas />
          </Section>
        </div>
      )}
    </Page>
  )
}

export default function HalamanPesanan() {
  return (
    <BatasanPelanggan>
      <IsiHalamanPesanan />
    </BatasanPelanggan>
  )
}
