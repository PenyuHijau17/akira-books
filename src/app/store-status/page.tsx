"use client"

// src/app/store-status/page.tsx
// Kontrol Status Toko Libur — 100% Bahasa Indonesia, GR-02/GR-03/GR-06.
// Hanya Admin Utama yang dapat mengubah status (divalidasi ulang di API).

import { useCallback, useEffect, useState } from 'react'
import { AlertBanner, Badge, Button, Input, NoticeBox, PageHeader } from '@/components/ui'
import { toWIBString } from '@/lib/timezone'
import {
  CONTOH_ALASAN_TUTUP,
  labelTombolStatusToko,
  pesanHasilStatusToko,
  validasiAlasanTutup,
} from '@/lib/statusToko'

type StatusTokoTampilan = {
  isOpen: boolean
  activeClosureReason: string
  lastUpdated: string | null
}

const STATUS_AWAL: StatusTokoTampilan = {
  isOpen: true,
  activeClosureReason: '',
  // Jangan memanggil new Date() saat prerender Client Component.
  lastUpdated: null,
}

export default function StoreStatusPage() {
  const [status, setStatus] = useState<StatusTokoTampilan>(STATUS_AWAL)
  const [alasanTutup, setAlasanTutup] = useState('')
  const [sedangMemuat, setSedangMemuat] = useState(true)
  const [sedangMenyimpan, setSedangMenyimpan] = useState(false)
  const [pesanError, setPesanError] = useState('')
  const [pesanSukses, setPesanSukses] = useState('')

  const muatStatus = useCallback(async () => {
    try {
      const respons = await fetch('/api/store-status', { cache: 'no-store' })
      if (!respons.ok) throw new Error('Gagal memuat status toko')
      const data = await respons.json()
      setStatus({
        isOpen: Boolean(data.isOpen),
        activeClosureReason: data.activeClosureReason || '',
        lastUpdated: data.lastUpdated || null,
      })
      setAlasanTutup(data.isOpen ? '' : data.activeClosureReason || '')
    } catch (error: any) {
      setPesanError(error?.message || 'Gagal memuat status toko')
    } finally {
      setSedangMemuat(false)
    }
  }, [])

  useEffect(() => {
    muatStatus()
  }, [muatStatus])

  async function ubahStatus(akanBuka: boolean) {
    setPesanError('')
    setPesanSukses('')

    let alasan = ''
    if (!akanBuka) {
      const hasil = validasiAlasanTutup(alasanTutup)
      if (!hasil.valid) {
        // Validasi klien hanya untuk umpan balik cepat; server tetap memvalidasi.
        setPesanError(hasil.pesan ?? 'Alasan tutup toko wajib diisi')
        return
      }
      alasan = hasil.alasan
    }

    setSedangMenyimpan(true)
    try {
      const respons = await fetch('/api/store-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isOpen: akanBuka,
          reason: akanBuka ? undefined : alasan,
        }),
      })
      const data = await respons.json().catch(() => ({}))
      if (!respons.ok) {
        throw new Error(data?.error || 'Gagal memperbarui status toko')
      }

      setStatus({
        isOpen: Boolean(data?.data?.isOpen ?? akanBuka),
        activeClosureReason: data?.data?.activeClosureReason || '',
        lastUpdated: data?.data?.updatedAt || new Date().toISOString(),
      })
      setAlasanTutup('')
      setPesanSukses(data?.message || pesanHasilStatusToko(akanBuka))
    } catch (error: any) {
      setPesanError(error?.message || 'Gagal memperbarui status toko')
    } finally {
      setSedangMenyimpan(false)
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/70">
        <div className="mx-auto max-w-3xl px-4 py-7 sm:px-6">
          <PageHeader
            title="Status Toko Libur"
            subtitle="Pengaturan operasional toko."
            notice="Tutup toko saat lapak tidak beroperasi. Alasan tutup toko akan ditampilkan di beranda agar pelanggan mendapat pemberitahuan."
            noticeVariant="muted"
          />
        </div>
      </div>

      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        {pesanError && (
          <AlertBanner
            type="error"
            title="Gagal memperbarui status"
            description={pesanError}
            onClose={() => setPesanError('')}
          />
        )}
        {pesanSukses && (
          <AlertBanner
            type="success"
            title="Status berhasil diperbarui"
            description={pesanSukses}
            autoDismissMs={3500}
            onClose={() => setPesanSukses('')}
          />
        )}

        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 p-6 shadow-sm sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--accent-primary)]">
                Kondisi hari ini
              </p>
              <div className="mt-3">
                <Badge variant={status.isOpen ? 'success' : 'danger'}>
                  {status.isOpen ? 'Toko Buka' : 'Toko Tutup'}
                </Badge>
              </div>
            </div>
            <span
              className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: status.isOpen ? 'var(--status-success-text)' : 'var(--status-danger-text)' }}
              aria-hidden="true"
            />
          </div>

          {!status.isOpen && status.activeClosureReason && (
            <div className="mt-5 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--status-danger-text)]">
                Alasan Tutup Toko
              </p>
              <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">
                {status.activeClosureReason}
              </p>
            </div>
          )}

          <NoticeBox
            variant="muted"
            style={{ marginTop: '1.25rem', paddingTop: '1rem', fontSize: '0.75rem' }}
          >
            {status.lastUpdated
              ? `Status diperbarui ${toWIBString(status.lastUpdated)} WIB`
              : sedangMemuat
                ? 'Memeriksa status…'
                : 'Status toko diperbarui berkala.'}
          </NoticeBox>
        </section>

        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 p-6 shadow-sm sm:p-8">
          <h2 className="font-serif text-xl text-[var(--text-primary)]">Ubah Status Toko</h2>

          {status.isOpen ? (
            <>
              <div className="mt-5">
                <Input
                  as="textarea"
                  label="Alasan Tutup Toko"
                  helperText={`Wajib diisi saat menutup toko. Contoh: ${CONTOH_ALASAN_TUTUP}`}
                  placeholder={CONTOH_ALASAN_TUTUP}
                  rows={3}
                  value={alasanTutup}
                  onChange={(event) => {
                    setAlasanTutup(event.target.value)
                    setPesanError('')
                  }}
                />
              </div>
              <div className="mt-5">
                <Button
                  type="button"
                  variant="danger"
                  isLoading={sedangMenyimpan}
                  loadingText="Menutup toko…"
                  onClick={() => ubahStatus(false)}
                  className="w-full py-3"
                >
                  {labelTombolStatusToko(status.isOpen)}
                </Button>
              </div>
            </>
          ) : (
            <>
              <NoticeBox variant="warning" className="mt-4" style={{ lineHeight: 1.6 }}>
                Toko sedang tutup. Buka kembali setelah lapak siap melayani
                pelanggan.
              </NoticeBox>
              <div className="mt-5">
                <Button
                  type="button"
                  variant="primary"
                  isLoading={sedangMenyimpan}
                  loadingText="Membuka toko…"
                  onClick={() => ubahStatus(true)}
                  className="w-full py-3"
                >
                  {labelTombolStatusToko(status.isOpen)}
                </Button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
