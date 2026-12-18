'use client'

// src/app/admin/DashboardKlien.tsx
// Dashboard Utama Admin — mode Katalog Publik + Pencatatan Penjualan Offline.
// Satu baris identitas peran, TIGA kartu KPI pencatatan yang bisa diklik
// (Penjualan Hari Ini, Pemasukan Hari Ini, Total Judul Buku), lalu pintasan
// cepat ke modul operasional toko.
// 100% Bahasa Indonesia, komponen @/components/ui, tema krem & cokelat.
// GR-03: tidak merender angka modal maupun laba.

import { useCallback, useEffect, useState } from 'react'
import { AlertBanner, Badge, Card, Page, PageHeader, Section } from '@/components/ui'
import {
  type KartuKpiDashboard,
  type PintasanAdmin,
  type RingkasanDashboard,
  type RoleDashboard,
} from '@/lib/admin-dashboard'
import {
  EVENT_PENJUALAN_BERUBAH,
  bukaModalCatatPenjualan,
} from '@/lib/modalPenjualanKlien'

type ResponsDashboard = {
  ringkasan: RingkasanDashboard
  kartuKpi: KartuKpiDashboard[]
  pintasan?: PintasanAdmin[]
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

const kelasPintasan =
  'flex flex-col gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]'

function nilaiKpi(kartu: KartuKpiDashboard, sedangMemuat: boolean): string {
  if (sedangMemuat) return '…'
  if (kartu.satuan === 'rupiah') return rupiah(kartu.nilai)
  return String(kartu.nilai)
}

export default function DashboardKlien({ role }: { role: RoleDashboard }) {
  const [ringkasan, setRingkasan] = useState<RingkasanDashboard | null>(null)
  const [kartuKpi, setKartuKpi] = useState<KartuKpiDashboard[]>([])
  const [pintasan, setPintasan] = useState<PintasanAdmin[]>([])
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
      setPintasan(Array.isArray(isi.pintasan) ? isi.pintasan : [])
    } catch (error: unknown) {
      setRingkasan(null)
      setKartuKpi([])
      setPintasan([])
      setPesan(pesanDari(error, 'Gagal memuat ringkasan dashboard'))
    } finally {
      setSedangMemuat(false)
    }
  }, [])

  useEffect(() => {
    void muat()
  }, [muat])

  // Segarkan ringkasan setelah penjualan dicatat lewat modal global.
  useEffect(() => {
    function segarkan() {
      void muat()
    }
    window.addEventListener(EVENT_PENJUALAN_BERUBAH, segarkan)
    return () => window.removeEventListener(EVENT_PENJUALAN_BERUBAH, segarkan)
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
              <a
                key={kartu.kunci}
                href={kartu.href}
                onClick={(event) => {
                  if (kartu.href === '/admin/penjualan-offline') {
                    event.preventDefault()
                    bukaModalCatatPenjualan()
                  }
                }}
                className={kelasKpi}
              >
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

      {pintasan.length > 0 && (
        <Section aria-label="Pintasan cepat modul operasional" title="Pintasan Cepat">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {pintasan.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(event) => {
                  if (item.href === '/admin/penjualan-offline') {
                    event.preventDefault()
                    bukaModalCatatPenjualan()
                  }
                }}
                className={kelasPintasan}
              >
                <strong className="text-sm text-[var(--text-primary)]">{item.label}</strong>
                <span className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {item.deskripsi}
                </span>
              </a>
            ))}
          </div>
        </Section>
      )}
    </Page>
  )
}
