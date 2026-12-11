"use client"

// src/app/pesanan/page.tsx
// Daftar pesanan milik pelanggan (Tahap 7) — 100% Bahasa Indonesia.

import { useCallback, useEffect, useState } from 'react'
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
        subtitle="Lihat status pembayaran, jadwal pengambilan, dan notifikasi pesanan Anda."
      />

      <Section>
        <RiwayatNotifikasiPelanggan />
      </Section>

      {pesanError && (
        <Section>
          <AlertBanner type="error" title="Gagal memuat pesanan" description={pesanError} />
        </Section>
      )}

      {memuat ? (
        <Section>
          <Card><CardContent><p>Sedang memuat pesanan...</p></CardContent></Card>
        </Section>
      ) : daftar.length === 0 ? (
        <Section>
          <Card>
            <CardContent>
              <NoticeBox variant="muted">Anda belum memiliki pesanan.</NoticeBox>
            </CardContent>
            <CardFooter>
              <Button onClick={() => router.push('/katalog')}>Mulai Belanja</Button>
            </CardFooter>
          </Card>
        </Section>
      ) : (
        <Section title="Daftar Pesanan Saya">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {daftar.map((pesanan) => (
              <Card
                key={pesanan.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                  padding: '1rem',
                  height: '100%',
                }}
              >
                {/* Kepala: kode pesanan + status */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <strong className="min-w-0 break-words font-serif text-base text-[var(--text-primary)]">
                    {pesanan.orderNumber}
                  </strong>
                  <Badge variant={warnaStatus(pesanan.orderStatus)}>
                    {labelStatusPesanan(pesanan.orderStatus)}
                  </Badge>
                </div>

                {/* Isi: ringkasan singkat dalam dua kolom */}
                <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                  <div className="min-w-0">
                    <div className="text-[0.65rem] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                      Dibuat
                    </div>
                    <div className="break-words text-sm font-semibold leading-snug text-[var(--text-primary)]">
                      {tanggalSingkat(pesanan.createdAt)}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[0.65rem] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                      Tenggat
                    </div>
                    <div className="break-words text-sm font-semibold leading-snug text-[var(--text-primary)]">
                      {tanggalSingkat(pesanan.paymentDeadline)} WIB
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[0.65rem] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                      Metode
                    </div>
                    <div className="break-words text-sm font-semibold leading-snug text-[var(--text-primary)]">
                      {pesanan.paymentMethod === 'QRIS' ? 'QRIS' : 'Tunai di Tempat (CFD)'}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[0.65rem] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                      Buku
                    </div>
                    <div className="break-words text-sm font-semibold leading-snug text-[var(--text-primary)]">
                      {pesanan.orderItems.length} judul
                    </div>
                  </div>
                </div>

                {/* Kaki: total + aksi detail */}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                  <div className="min-w-0">
                    <div className="text-[0.65rem] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                      Total
                    </div>
                    <strong className="text-base text-[var(--text-primary)]">
                      {rupiah(pesanan.totalAmount)}
                    </strong>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => router.push(`/pesanan/${pesanan.id}`)}
                  >
                    Lihat Detail
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </Section>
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
