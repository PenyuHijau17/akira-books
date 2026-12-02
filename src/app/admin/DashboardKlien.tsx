'use client'

// src/app/admin/DashboardKlien.tsx
// Tampilan Dashboard Utama Admin: kartu ringkasan operasional + pintasan cepat.
// 100% Bahasa Indonesia, komponen @/components/ui, tema krem & cokelat.
// GR-03: tidak merender angka modal maupun laba.

import { useCallback, useEffect, useState } from 'react'
import { AlertBanner, Badge, Card, CardContent, CardHeader, NoticeBox, PageHeader } from '@/components/ui'
import {
  AMBANG_STOK_MENIPIS,
  daftarPintasanAdmin,
  type RingkasanDashboard,
  type RoleDashboard,
} from '@/lib/admin-dashboard'
import { tanggalMingguKeDate } from '@/lib/pesanan'

type ResponsDashboard = {
  ringkasan: RingkasanDashboard
  ambangStokMenipis: number
}

const formatTanggalMinggu = (nilai: string | null) => {
  if (!nilai) return 'Belum ada jadwal terdaftar'
  return new Date(tanggalMingguKeDate(nilai)).toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

const kelasPintasan =
  'block rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]'

const kelasTautan =
  'inline-flex text-sm font-semibold text-[var(--accent-soft)] underline decoration-[var(--accent-primary)] underline-offset-4 hover:text-[var(--text-primary)]'

export default function DashboardKlien({ role }: { role: RoleDashboard }) {
  const [ringkasan, setRingkasan] = useState<RingkasanDashboard | null>(null)
  const [pesan, setPesan] = useState<string | null>(null)
  const [sedangMemuat, setSedangMemuat] = useState(true)
  const pintasan = daftarPintasanAdmin(role)

  const muat = useCallback(async () => {
    setSedangMemuat(true)
    setPesan(null)
    try {
      const res = await fetch('/api/admin/dashboard', { cache: 'no-store' })
      const isi = (await res.json()) as ResponsDashboard & { error?: string }
      if (!res.ok) throw new Error(isi?.error || 'Gagal memuat ringkasan')
      setRingkasan(isi.ringkasan)
    } catch (error: any) {
      setRingkasan(null)
      setPesan(error?.message || 'Gagal memuat ringkasan dashboard')
    } finally {
      setSedangMemuat(false)
    }
  }, [])

  useEffect(() => {
    void muat()
  }, [muat])

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <PageHeader
        title="Dashboard Admin"
        subtitle="Ringkasan operasional Akira Books dalam satu halaman. Semua waktu menggunakan WIB."
        className="mb-6"
        badge={<Badge variant="neutral">{role === 'ADMIN_UTAMA' ? 'Admin Utama' : 'Admin'}</Badge>}
      />

      {pesan && (
        <div className="mb-5">
          <AlertBanner type="error" title="Ringkasan belum tersedia" description={pesan} />
        </div>
      )}

      <section aria-label="Ringkasan operasional">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">Pembayaran</h2>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-[var(--text-primary)]">
                {sedangMemuat ? '…' : ringkasan?.pembayaranMenungguVerifikasi ?? 0}
              </p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">Menunggu verifikasi / putusan</p>
              <a href="/admin/pesanan?tab=verifikasi-bayar" className={`mt-3 ${kelasTautan}`}>
                Buka verifikasi pembayaran
              </a>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">Jadwal Pengambilan</h2>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-[var(--text-primary)]">
                {sedangMemuat ? '…' : ringkasan?.jadwalMingguTerdekat ?? 0}
              </p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Pesanan pada Minggu terdekat · {formatTanggalMinggu(ringkasan?.tanggalMingguTerdekat ?? null)}
              </p>
              <a href="/admin/pesanan?tab=konfirmasi-jadwal" className={kelasTautan}>
                Buka jadwal pengambilan
              </a>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">Pembatalan &amp; Refund</h2>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-[var(--text-primary)]">
                {sedangMemuat ? '…' : ringkasan?.pembatalanRefundAktif ?? 0}
              </p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">Permintaan aktif yang belum selesai</p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                <a href="/admin/pesanan?tab=pembatalan-refund" className={kelasTautan}>
                  Tinjau pembatalan &amp; refund
                </a>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">Buku &amp; Stok</h2>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-[var(--text-primary)]">
                {sedangMemuat ? '…' : ringkasan?.judulTersedia ?? 0}
              </p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">Judul tersedia untuk dipesan</p>
              <p className="mt-2 text-sm text-[var(--status-warning-text)]">
                Stok menipis (≤ {AMBANG_STOK_MENIPIS}):{' '}
                <strong>{sedangMemuat ? '…' : ringkasan?.stokMenipis ?? 0}</strong> judul
              </p>
              <a href="/admin/buku" className={`mt-3 ${kelasTautan}`}>
                Kelola buku &amp; stok
              </a>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">Status Toko</h2>
            </CardHeader>
            <CardContent>
              {sedangMemuat ? (
                <p className="text-sm text-[var(--text-secondary)]">Sedang memuat status toko…</p>
              ) : (
                <>
                  <Badge variant={ringkasan?.tokoBuka ? 'success' : 'warning'}>
                    {ringkasan?.tokoBuka ? 'Toko Buka' : 'Toko Libur'}
                  </Badge>
                  {!ringkasan?.tokoBuka && (
                    <NoticeBox variant="warning" style={{ marginTop: '0.5rem', fontSize: '0.875rem' }}>
                      {ringkasan?.alasanLibur || 'Alasan libur belum dicantumkan.'}
                    </NoticeBox>
                  )}
                </>
              )}
              <a href="/store-status" className={`mt-3 ${kelasTautan}`}>
                Lihat informasi toko
              </a>
            </CardContent>
          </Card>
        </div>
      </section>

      <section aria-label="Pintasan cepat admin" className="mt-9">
        <h2 className="mb-4 font-serif text-xl font-bold text-[var(--text-primary)]">Pintasan Cepat</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pintasan.map((item) => (
            <a key={item.href} href={item.href} className={kelasPintasan}>
              <span className="block font-semibold text-[var(--text-primary)]">{item.label}</span>
              <span className="mt-1 block text-sm text-[var(--text-secondary)]">{item.deskripsi}</span>
              <span className="mt-3 block text-xs font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                Buka modul →
              </span>
            </a>
          ))}
        </div>
      </section>
    </main>
  )
}
