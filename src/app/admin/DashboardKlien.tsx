'use client'

// src/app/admin/DashboardKlien.tsx
// Dashboard Utama Admin: satu baris identitas peran, TIGA kartu KPI inti yang
// bisa diklik, lalu pratinjau antrean "Perlu Tindakan".
// 100% Bahasa Indonesia, komponen @/components/ui, tema krem & cokelat.
// GR-03: tidak merender angka modal maupun laba.

import { useCallback, useEffect, useState } from 'react'
import {
  AlertBanner,
  Badge,
  Card,
  NoticeBox,
  Page,
  PageHeader,
  Section,
} from '@/components/ui'
import {
  formatJadwalPengambilanWIB,
  labelAksiPerluTindakan,
  type KartuKpiDashboard,
  type PesananPratinjauDashboard,
  type RingkasanDashboard,
  type RoleDashboard,
} from '@/lib/admin-dashboard'

type ResponsDashboard = {
  ringkasan: RingkasanDashboard
  kartuKpi: KartuKpiDashboard[]
  pratinjau: {
    perluTindakan: PesananPratinjauDashboard[]
  }
}

const pesanDari = (error: unknown, fallback: string) =>
  error && typeof error === 'object' && 'message' in error
    ? String((error as { message: unknown }).message || fallback)
    : fallback

const rupiah = (nilai: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(nilai || 0)

const kelasKpi =
  'flex h-full flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]'

const kelasBarisAntrean =
  'flex flex-col gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]'

const kelasTautan =
  'inline-flex text-sm font-semibold text-[var(--accent-soft)] underline decoration-[var(--accent-primary)] underline-offset-4 hover:text-[var(--text-primary)]'

function nilaiKpi(kartu: KartuKpiDashboard, sedangMemuat: boolean): string {
  if (sedangMemuat) return '…'
  if (kartu.satuan === 'rupiah') return rupiah(kartu.nilai)
  return String(kartu.nilai)
}

export default function DashboardKlien({ role }: { role: RoleDashboard }) {
  const [ringkasan, setRingkasan] = useState<RingkasanDashboard | null>(null)
  const [kartuKpi, setKartuKpi] = useState<KartuKpiDashboard[]>([])
  const [pratinjau, setPratinjau] = useState<ResponsDashboard['pratinjau']>({
    perluTindakan: [],
  })
  const [pesan, setPesan] = useState<string | null>(null)
  const [sedangMemuat, setSedangMemuat] = useState(true)

  const labelPeran = role === 'ADMIN_UTAMA' ? 'Admin Utama' : 'Admin Biasa'

  const muat = useCallback(async () => {
    setSedangMemuat(true)
    setPesan(null)
    try {
      const res = await fetch('/api/admin/dashboard', { cache: 'no-store' })
      const isi = (await res.json()) as ResponsDashboard & { error?: string }
      if (!res.ok) throw new Error(isi?.error || 'Gagal memuat ringkasan')
      setRingkasan(isi.ringkasan)
      setKartuKpi(Array.isArray(isi.kartuKpi) ? isi.kartuKpi : [])
      setPratinjau({
        perluTindakan: Array.isArray(isi.pratinjau?.perluTindakan)
          ? isi.pratinjau.perluTindakan
          : [],
      })
    } catch (error: unknown) {
      setRingkasan(null)
      setKartuKpi([])
      setPratinjau({ perluTindakan: [] })
      setPesan(pesanDari(error, 'Gagal memuat ringkasan dashboard'))
    } finally {
      setSedangMemuat(false)
    }
  }, [])

  useEffect(() => {
    void muat()
  }, [muat])

  return (
    <Page>
      <PageHeader
        title="Dashboard Admin"
        subtitle={`Masuk sebagai ${labelPeran} · Waktu Indonesia Barat (WIB)`}
      />

      {pesan && (
        <Section>
          <AlertBanner type="error" title="Ringkasan belum tersedia" description={pesan} />
        </Section>
      )}

      {!sedangMemuat && ringkasan && !ringkasan.tokoBuka && (
        <Section>
          <AlertBanner
            type="warning"
            title="Toko sedang libur"
            description={ringkasan.alasanLibur || 'Alasan libur belum dicantumkan oleh Admin Utama.'}
          />
        </Section>
      )}

      <Section aria-label="Tiga angka inti dashboard">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {kartuKpi.map((kartu) => {
            const isi = (
              <>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    {kartu.label}
                  </span>
                  {kartu.satuan !== 'rupiah' && (
                    <Badge variant={kartu.varian}>{kartu.satuan}</Badge>
                  )}
                </div>
                <div className="mt-2">
                  <span
                    className={`block font-bold text-[var(--text-primary)] ${
                      kartu.satuan === 'rupiah' ? 'text-2xl' : 'text-3xl'
                    }`}
                  >
                    {nilaiKpi(kartu, sedangMemuat)}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-[var(--text-secondary)]">
                    {kartu.keterangan}
                  </span>
                </div>
                <span className="mt-3 block text-xs font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                  {kartu.href ? 'Buka →' : 'Hanya Admin Utama'}
                </span>
              </>
            )

            return kartu.href ? (
              <a key={kartu.kunci} href={kartu.href} className={kelasKpi}>
                {isi}
              </a>
            ) : (
              <Card key={kartu.kunci}>{isi}</Card>
            )
          })}
          {kartuKpi.length === 0 && sedangMemuat && (
            <p className="text-sm text-[var(--text-secondary)]">Memuat ringkasan...</p>
          )}
        </div>
      </Section>

      <Section
        aria-label="Pratinjau antrean perlu tindakan"
        title="Antrean Perlu Tindakan"
        actions={
          <a href="/admin/pesanan?tab=perlu-tindakan" className={kelasTautan}>
            Lihat semua pesanan
          </a>
        }
      >
        {sedangMemuat ? (
          <p className="text-sm text-[var(--text-secondary)]">Memuat antrean...</p>
        ) : pratinjau.perluTindakan.length === 0 ? (
          <NoticeBox variant="muted">
            Tidak ada pesanan yang menunggu tindakan. Antrean sedang bersih.
          </NoticeBox>
        ) : (
          <div className="grid gap-2">
            {pratinjau.perluTindakan.map((item) => (
              <a
                key={item.id}
                href={`/admin/pesanan?tab=perlu-tindakan&order=${encodeURIComponent(item.id)}`}
                className={kelasBarisAntrean}
              >
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0">
                    <strong className="block truncate text-sm text-[var(--text-primary)]">
                      {item.orderNumber}
                    </strong>
                    <span className="block truncate text-xs text-[var(--text-secondary)]">
                      {item.pembeliNama || 'Pembeli tidak tercatat'}
                    </span>
                  </span>
                  <Badge
                    variant={item.perluPembatalan ? 'danger' : item.perluBayar ? 'warning' : 'info'}
                  >
                    {labelAksiPerluTindakan(item)}
                  </Badge>
                </span>
                <span className="block truncate text-xs text-[var(--text-secondary)]">
                  {item.ringkasanBuku || 'Belum ada item buku'}
                </span>
                <span className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                  <span className="font-semibold text-[var(--accent-soft)]">
                    {rupiah(item.totalAmount)}
                  </span>
                  <span className="truncate">
                    Jadwal ambil: {formatJadwalPengambilanWIB(item.pickupSundayDate)}
                  </span>
                </span>
              </a>
            ))}
          </div>
        )}
      </Section>
    </Page>
  )
}
