'use client'

// src/components/admin/ModalStatusToko.tsx
// Modal pengaturan Status Toko (buka/tutup + keterangan) untuk Admin Utama.
// Dipakai dari kartu Status Toko di beranda agar perubahan tampil langsung
// tanpa berpindah halaman. Halaman /store-status tetap menjadi fallback URL.
//
// Nomor WhatsApp Toko: bila sudah tersimpan tampil dalam mode terkunci
// dengan tombol "Ganti Nomor". Perubahan nomor wajib Kata Sandi Admin Utama
// dan dikirim lewat PATCH /api/store-status (server mencocokkan hash di DB).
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
  validasiNomorWhatsapp,
} from '@/lib/statusToko'

export type StatusTokoRingkas = {
  isOpen: boolean
  activeClosureReason: string | null
  lastUpdated: string | null
  whatsappNumber?: string | null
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
  const [nomorWhatsapp, setNomorWhatsapp] = useState(statusAwal?.whatsappNumber || '')
  const [modeEditNomor, setModeEditNomor] = useState(false)
  const [sandiAdmin, setSandiAdmin] = useState('')
  const [memuat, setMemuat] = useState(false)
  const [menyimpan, setMenyimpan] = useState(false)
  const [menyimpanWa, setMenyimpanWa] = useState(false)
  const [judulError, setJudulError] = useState('Gagal memperbarui status')
  const [pesanError, setPesanError] = useState('')
  const [judulSukses, setJudulSukses] = useState('Berhasil')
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
          whatsappNumber: data?.whatsappNumber || null,
        })
        setNomorWhatsapp(data?.whatsappNumber || '')
        setModeEditNomor(false)
        setSandiAdmin('')
        setAlasanTutup(data?.isOpen ? '' : data?.activeClosureReason || '')
      } catch (error) {
        if (aktif) {
          setJudulError('Gagal memuat status toko')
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
    setJudulError('Gagal memperbarui status')
    setPesanError('')
    setPesanSukses('')

    let alasan = ''
    if (!akanBuka) {
      const hasil = validasiAlasanTutup(alasanTutup)
      if (!hasil.valid) {
        setJudulError('Alasan tutup toko wajib diisi')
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
        whatsappNumber:
          data?.data?.whatsappNumber ?? status.whatsappNumber ?? null,
      }
      setStatus(statusBaru)
      setAlasanTutup('')
      setJudulSukses('Status berhasil diperbarui')
      setPesanSukses(data?.message || pesanHasilStatusToko(akanBuka))
      onBerhasil?.(statusBaru)
    } catch (error) {
      setJudulError('Gagal memperbarui status')
      setPesanError(error instanceof Error ? error.message : 'Gagal memperbarui status toko')
    } finally {
      setMenyimpan(false)
    }
  }

  function mulaiGantiNomor() {
    setModeEditNomor(true)
    setNomorWhatsapp('')
    setSandiAdmin('')
    setPesanError('')
    setPesanSukses('')
  }

  function batalGantiNomor() {
    if (menyimpanWa) return
    setModeEditNomor(false)
    setNomorWhatsapp('')
    setSandiAdmin('')
    setPesanError('')
  }

  async function simpanNomorWhatsapp() {
    setPesanError('')
    setPesanSukses('')

    const hasil = validasiNomorWhatsapp(nomorWhatsapp)
    if (!hasil.valid) {
      setJudulError('Nomor WhatsApp tidak valid')
      setPesanError(hasil.pesan ?? 'Nomor WhatsApp tidak valid')
      return
    }
    if (!sandiAdmin.trim()) {
      setJudulError('Kata sandi wajib diisi')
      setPesanError('Masukkan Kata Sandi Admin Utama untuk menyimpan nomor WhatsApp.')
      return
    }

    setMenyimpanWa(true)
    try {
      const respons = await fetch('/api/store-status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          whatsappNumber: hasil.kosong ? '' : hasil.nomor,
          adminPassword: sandiAdmin,
        }),
      })
      const data = await respons.json().catch(() => ({}))
      if (!respons.ok) {
        throw new Error(data?.error || 'Gagal menyimpan nomor WhatsApp')
      }

      const nomorTersimpan = data?.data?.whatsappNumber || null
      const statusBaru: StatusTokoRingkas = {
        ...status,
        lastUpdated: data?.data?.updatedAt || status.lastUpdated,
        whatsappNumber: nomorTersimpan,
      }
      setNomorWhatsapp(nomorTersimpan || '')
      setSandiAdmin('')
      setModeEditNomor(false)
      setStatus(statusBaru)
      setJudulSukses(
        nomorTersimpan ? 'Nomor WhatsApp berhasil disimpan' : 'Nomor WhatsApp dinonaktifkan'
      )
      setPesanSukses(
        data?.message ||
          (nomorTersimpan
            ? 'Nomor WhatsApp toko berhasil disimpan'
            : 'Nomor WhatsApp toko dinonaktifkan')
      )
      onBerhasil?.(statusBaru)
    } catch (error) {
      setJudulError('Gagal menyimpan nomor WhatsApp')
      setPesanError(
        error instanceof Error ? error.message : 'Gagal menyimpan nomor WhatsApp'
      )
    } finally {
      setMenyimpanWa(false)
    }
  }

  function tutupModal() {
    setPesanError('')
    setPesanSukses('')
    onTutup()
  }

  const nomorTersimpan = status.whatsappNumber ? status.whatsappNumber : null
  const formNomorTerbuka = modeEditNomor || !nomorTersimpan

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
            title={judulError}
            description={pesanError}
            onClose={() => setPesanError('')}
          />
        )}
        {pesanSukses && (
          <AlertBanner
            type="success"
            title={judulSukses}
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

        <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)]">
            Nomor WhatsApp Toko
          </p>

          {!formNomorTerbuka && nomorTersimpan ? (
            <div className="space-y-3">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  Nomor tersimpan
                </p>
                <p className="mt-1 break-all font-mono text-base font-semibold text-[var(--text-primary)]">
                  {nomorTersimpan}
                </p>
                <p className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">
                  Tampil sebagai tombol Tanya via WhatsApp di halaman detail buku.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={mulaiGantiNomor}
                disabled={menyimpanWa}
                className="w-full"
              >
                Ganti Nomor
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <Input
                type="text"
                label={nomorTersimpan ? 'Nomor WhatsApp Baru' : 'Nomor WhatsApp Toko'}
                aria-label={nomorTersimpan ? 'Nomor WhatsApp Baru' : 'Nomor WhatsApp Toko'}
                placeholder="08xxxxxxxxxx"
                helperText="Tampil sebagai tombol Tanya via WhatsApp di halaman detail buku. Kosongkan untuk menonaktifkan tombol."
                value={nomorWhatsapp}
                onChange={(event) => {
                  setNomorWhatsapp(event.target.value)
                  setPesanError('')
                }}
              />
              <Input
                type="password"
                label="Kata Sandi Admin Utama"
                aria-label="Kata Sandi Admin Utama"
                aria-required="true"
                autoComplete="current-password"
                placeholder="Masukkan kata sandi Admin Utama"
                helperText="Wajib diisi untuk memverifikasi perubahan nomor WhatsApp."
                value={sandiAdmin}
                onChange={(event) => {
                  setSandiAdmin(event.target.value)
                  setPesanError('')
                }}
              />
              <div className="flex flex-col gap-2 sm:flex-row">
                {nomorTersimpan && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={batalGantiNomor}
                    disabled={menyimpanWa}
                    className="w-full sm:flex-1"
                  >
                    Batal
                  </Button>
                )}
                <Button
                  type="button"
                  variant="primary"
                  isLoading={menyimpanWa}
                  loadingText="Menyimpan nomor…"
                  onClick={() => simpanNomorWhatsapp()}
                  className="w-full sm:flex-1"
                >
                  {nomorTersimpan ? 'Simpan Perubahan' : 'Simpan Nomor WhatsApp'}
                </Button>
              </div>
            </div>
          )}
        </div>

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
