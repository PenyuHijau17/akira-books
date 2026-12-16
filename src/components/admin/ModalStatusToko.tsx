'use client'

// src/components/admin/ModalStatusToko.tsx
// Modal pengaturan Status Toko (buka/tutup + keterangan) untuk Admin Utama.
// Dipakai dari kartu Status Toko di beranda agar perubahan tampil langsung
// tanpa berpindah halaman. Halaman /store-status tetap menjadi fallback URL.
//
// GR-02: hak ubah tetap divalidasi ulang di /api/store-status.
// GR-03: tidak ada data modal/laba pada modal ini.

import { useEffect, useState } from 'react'
import { AlertBanner, Badge, Button, Input, Modal, NoticeBox } from '@/components/ui'
import { toWIBString } from '@/lib/timezone'
import {
  CONTOH_ALASAN_TUTUP,
  labelTombolStatusToko,
  pesanHasilStatusToko,
  validasiAlasanTutup,
} from '@/lib/statusToko'

export type StatusTokoRingkas = {
  isOpen: boolean
  activeClosureReason: string | null
  lastUpdated: string | null
}

export type ModalStatusTokoProps = {
  terbuka: boolean
  onTutup: () => void
  /** Status terakhir yang sudah diketahui beranda, dipakai sebelum API menjawab. */
  statusAwal?: StatusTokoRingkas | null
  /** Dipanggil setelah status berhasil diubah agar beranda ikut diperbarui. */
  onBerhasil?: (status: StatusTokoRingkas) => void
}

export function ModalStatusToko({
  terbuka,
  onTutup,
  statusAwal = null,
  onBerhasil,
}: ModalStatusTokoProps) {
  const [status, setStatus] = useState<StatusTokoRingkas>(
    statusAwal ?? { isOpen: true, activeClosureReason: null, lastUpdated: null }
  )
  const [alasanTutup, setAlasanTutup] = useState('')
  const [memuat, setMemuat] = useState(false)
  const [menyimpan, setMenyimpan] = useState(false)
  const [pesanError, setPesanError] = useState('')
  const [pesanSukses, setPesanSukses] = useState('')

  // Muat ulang setiap modal dibuka agar tidak memakai data basi.
  // Seluruh perubahan state terjadi setelah await di dalam fungsi async lokal,
  // sehingga tidak ada setState sinkron di badan effect.
  useEffect(() => {
    if (!terbuka) return

    let aktif = true
    async function muat() {
      await Promise.resolve()
      if (!aktif) return
      setMemuat(true)
      try {
        const respons = await fetch('/api/store-status', { cache: 'no-store' })
        if (!respons.ok) throw new Error('Gagal memuat status toko')
        const data = await respons.json()
        if (!aktif) return
        setStatus({
          isOpen: Boolean(data?.isOpen),
          activeClosureReason: data?.activeClosureReason || null,
          lastUpdated: data?.lastUpdated || null,
        })
        setAlasanTutup(data?.isOpen ? '' : data?.activeClosureReason || '')
      } catch (error) {
        if (aktif) {
          setPesanError(error instanceof Error ? error.message : 'Gagal memuat status toko')
        }
      } finally {
        if (aktif) setMemuat(false)
      }
    }

    void muat()

    return () => {
      aktif = false
    }
  }, [terbuka])

  async function ubahStatus(akanBuka: boolean) {
    setPesanError('')
    setPesanSukses('')

    let alasan = ''
    if (!akanBuka) {
      const hasil = validasiAlasanTutup(alasanTutup)
      if (!hasil.valid) {
        setPesanError(hasil.pesan ?? 'Alasan tutup toko wajib diisi')
        return
      }
      alasan = hasil.alasan
    }

    setMenyimpan(true)
    try {
      const respons = await fetch('/api/store-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isOpen: akanBuka, reason: akanBuka ? undefined : alasan }),
      })
      const data = await respons.json().catch(() => ({}))
      if (!respons.ok) throw new Error(data?.error || 'Gagal memperbarui status toko')

      const statusBaru: StatusTokoRingkas = {
        isOpen: Boolean(data?.data?.isOpen ?? akanBuka),
        activeClosureReason: data?.data?.activeClosureReason || null,
        lastUpdated: data?.data?.updatedAt || new Date().toISOString(),
      }
      setStatus(statusBaru)
      setAlasanTutup('')
      setPesanSukses(data?.message || pesanHasilStatusToko(akanBuka))
      onBerhasil?.(statusBaru)
    } catch (error) {
      setPesanError(error instanceof Error ? error.message : 'Gagal memperbarui status toko')
    } finally {
      setMenyimpan(false)
    }
  }

  function tutupModal() {
    setPesanError('')
    setPesanSukses('')
    onTutup()
  }

  return (
    <Modal
      open={terbuka}
      onOpenChange={(buka) => {
        if (!buka) tutupModal()
      }}
      title="Pengaturan Status Toko"
      size="md"
      footer={
        <Button type="button" variant="secondary" onClick={tutupModal}>
          Tutup
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
              Kondisi saat ini
            </p>
            <div className="mt-2">
              {memuat ? (
                <Badge variant="neutral">Memeriksa status…</Badge>
              ) : (
                <Badge variant={status.isOpen ? 'success' : 'danger'}>
                  {status.isOpen ? 'Toko Buka' : 'Toko Libur'}
                </Badge>
              )}
            </div>
          </div>
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{
              backgroundColor: status.isOpen
                ? 'var(--status-success-text)'
                : 'var(--status-danger-text)',
            }}
            aria-hidden="true"
          />
        </div>

        {!status.isOpen && status.activeClosureReason && (
          <NoticeBox variant="warning">Alasan tutup aktif: {status.activeClosureReason}</NoticeBox>
        )}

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

        {status.isOpen ? (
          <div className="space-y-3">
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
            <Button
              type="button"
              variant="danger"
              isLoading={menyimpan}
              loadingText="Menutup toko…"
              onClick={() => ubahStatus(false)}
              className="w-full py-3"
            >
              {labelTombolStatusToko(true)}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <NoticeBox variant="warning">
              Toko sedang tutup. Buka kembali setelah lapak siap melayani pelanggan.
            </NoticeBox>
            <Button
              type="button"
              variant="primary"
              isLoading={menyimpan}
              loadingText="Membuka toko…"
              onClick={() => ubahStatus(true)}
              className="w-full py-3"
            >
              {labelTombolStatusToko(false)}
            </Button>
          </div>
        )}

        <p className="text-[11px] leading-5 text-[var(--text-secondary)]">
          {status.lastUpdated
            ? `Diperbarui ${toWIBString(status.lastUpdated)} WIB`
            : 'Status toko diperbarui berkala.'}
          {' '}Perubahan langsung tampil di beranda semua pengunjung.
        </p>
      </div>
    </Modal>
  )
}

export default ModalStatusToko
