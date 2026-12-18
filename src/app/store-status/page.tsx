"use client"

// src/app/store-status/page.tsx
// Kontrol Status Toko Libur — 100% Bahasa Indonesia, GR-02/GR-03/GR-06.
// Hanya Admin Utama yang dapat mengubah status (divalidasi ulang di API).

import { useCallback, useEffect, useState } from 'react'
import {
  AlertBanner,
  Badge,
  Button,
  Input,
  NoticeBox,
  Page,
  PageHeader,
  Section,
} from '@/components/ui'
import { toWIBString } from '@/lib/timezone'
import {
  CONTOH_ALASAN_TUTUP,
  labelTombolStatusToko,
  pesanHasilStatusToko,
  validasiAlasanTutup,
  validasiNomorWhatsapp,
} from '@/lib/statusToko'

type StatusTokoTampilan = {
  isOpen: boolean
  activeClosureReason: string
  lastUpdated: string | null
  whatsappNumber: string | null
}

const STATUS_AWAL: StatusTokoTampilan = {
  isOpen: true,
  activeClosureReason: '',
  // Jangan memanggil new Date() saat prerender Client Component.
  lastUpdated: null,
  whatsappNumber: null,
}

export default function StoreStatusPage() {
  const [status, setStatus] = useState<StatusTokoTampilan>(STATUS_AWAL)
  const [peran, setPeran] = useState<string | null>(null)
  const [alasanTutup, setAlasanTutup] = useState('')
  const [nomorWhatsapp, setNomorWhatsapp] = useState('')
  const [modeEditNomor, setModeEditNomor] = useState(false)
  const [sandiAdmin, setSandiAdmin] = useState('')
  const [sedangMemuat, setSedangMemuat] = useState(true)
  const [sedangMenyimpan, setSedangMenyimpan] = useState(false)
  const [sedangMenyimpanWa, setSedangMenyimpanWa] = useState(false)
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
        whatsappNumber: data.whatsappNumber || null,
      })
      setNomorWhatsapp(data.whatsappNumber || '')
      setModeEditNomor(false)
      setSandiAdmin('')
      setAlasanTutup(data.isOpen ? '' : data.activeClosureReason || '')
    } catch (error: any) {
      setPesanError(error?.message || 'Gagal memuat status toko')
    } finally {
      setSedangMemuat(false)
    }
  }, [])

  useEffect(() => {
    muatStatus()
    let aktif = true
    fetch('/api/auth', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((isi) => {
        if (aktif) setPeran(String(isi?.user?.role || ''))
      })
      .catch(() => {
        if (aktif) setPeran('')
      })
    return () => {
      aktif = false
    }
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
        whatsappNumber: data?.data?.whatsappNumber ?? status.whatsappNumber ?? null,
      })
      setAlasanTutup('')
      setPesanSukses(data?.message || pesanHasilStatusToko(akanBuka))
    } catch (error: any) {
      setPesanError(error?.message || 'Gagal memperbarui status toko')
    } finally {
      setSedangMenyimpan(false)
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
    if (sedangMenyimpanWa) return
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
      setPesanError(hasil.pesan ?? 'Nomor WhatsApp tidak valid')
      return
    }
    if (!sandiAdmin.trim()) {
      setPesanError('Masukkan Kata Sandi Admin Utama untuk menyimpan nomor WhatsApp.')
      return
    }

    setSedangMenyimpanWa(true)
    try {
      // Wajib PATCH + Kata Sandi Admin Utama: server mencocokkan hash di DB (GR-02).
      const respons = await fetch('/api/store-status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          whatsappNumber: hasil.kosong ? '' : hasil.nomor,
          adminPassword: sandiAdmin,
        }),
      })
      const data = await respons.json().catch(() => ({}))
      if (!respons.ok) throw new Error(data?.error || 'Gagal menyimpan nomor WhatsApp')

      const nomorTersimpan = data?.data?.whatsappNumber || null
      setNomorWhatsapp(nomorTersimpan || '')
      setSandiAdmin('')
      setModeEditNomor(false)
      setStatus((sebelumnya) => ({
        ...sebelumnya,
        lastUpdated: data?.data?.updatedAt || sebelumnya.lastUpdated,
        whatsappNumber: nomorTersimpan,
      }))
      setPesanSukses(data?.message || 'Nomor WhatsApp toko berhasil disimpan')
    } catch (error: any) {
      setPesanError(error?.message || 'Gagal menyimpan nomor WhatsApp')
    } finally {
      setSedangMenyimpanWa(false)
    }
  }

  return (
    <Page>
      <PageHeader
        title="Status Toko Libur"
        subtitle="Pengaturan operasional toko."
        notice="Tutup toko saat lapak tidak beroperasi. Alasan tutup toko akan ditampilkan di beranda agar pelanggan mendapat pemberitahuan."
        noticeVariant="muted"
      />

      <Section>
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
      </Section>

      {peran === 'ADMIN_UTAMA' && (
        <Section>
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 p-6 shadow-sm sm:p-8">
            <h2 className="font-serif text-xl text-[var(--text-primary)]">
              Nomor WhatsApp Toko
            </h2>
            <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">
              Nomor ini dipakai tombol Tanya via WhatsApp di halaman detail buku. Kosongkan
              untuk menonaktifkan tombol tersebut.
            </p>
            {!modeEditNomor && status.whatsappNumber ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Nomor tersimpan
                  </p>
                  <p className="mt-1 break-all font-mono text-base font-semibold text-[var(--text-primary)]">
                    {status.whatsappNumber}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={mulaiGantiNomor}
                  disabled={sedangMenyimpanWa}
                  className="w-full py-3"
                >
                  Ganti Nomor
                </Button>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <Input
                  type="text"
                  label={status.whatsappNumber ? 'Nomor WhatsApp Baru' : 'Nomor WhatsApp Toko'}
                  aria-label={
                    status.whatsappNumber ? 'Nomor WhatsApp Baru' : 'Nomor WhatsApp Toko'
                  }
                  placeholder="08xxxxxxxxxx"
                  helperText="Gunakan format 08xxxxxxxxxx atau 628xxxxxxxxxx. Kosongkan untuk menonaktifkan tombol."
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
                  {status.whatsappNumber && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={batalGantiNomor}
                      disabled={sedangMenyimpanWa}
                      className="w-full py-3 sm:flex-1"
                    >
                      Batal
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="primary"
                    isLoading={sedangMenyimpanWa}
                    loadingText="Menyimpan nomor…"
                    onClick={() => simpanNomorWhatsapp()}
                    className="w-full py-3 sm:flex-1"
                  >
                    {status.whatsappNumber ? 'Simpan Perubahan' : 'Simpan Nomor WhatsApp'}
                  </Button>
                </div>
              </div>
            )}
          </section>
        </Section>
      )}

      <Section>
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
      </Section>
    </Page>
  )
}
