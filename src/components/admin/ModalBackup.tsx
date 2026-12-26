'use client'

// src/components/admin/ModalBackup.tsx
// Modal pop-up Backup & Pemulihan untuk Admin Utama (dibuka dari Menu Admin).
// Berisi Status Konfigurasi, ringkasan retensi, form Backup Manual, dan Riwayat.
// Backup manual cukup konfirmasi "YA" + kata sandi Admin Utama; OTP 6 digit
// sudah dihapus. Keterangan bersifat opsional.
// GR-02/GR-03: otorisasi dan penyaringan data dilakukan di server.

import { useCallback, useEffect, useState } from 'react'
import { CircleHelp } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  Modal,
  NoticeBox,
} from '@/components/ui'
import { tampilkanToastGlobal } from '@/lib/toastGlobal'

export type RiwayatBackup = {
  id: string
  namaFile: string
  ukuranByte: number
  ukuranTampil: string
  jenis: 'HARIAN' | 'MANUAL'
  status: string
  checksumSha256: string | null
  keterangan: string | null
  dibuatPada: string
  dihapusPada: string | null
  kedaluwarsa: boolean
  dibuatOleh: string | null
}

export type RingkasanBackup = {
  batasHari: number
  total: number
  tersimpan: number
  kedaluwarsa: number
  sudahDihapus: number
  batasWaktuTerdekat: string | null
}

export type KonfigurasiBackup = {
  publicKeyTersedia: boolean
  jamWIB: string
  retensiHari: number
}

type Props = {
  terbuka: boolean
  onTutup: () => void
}

const LABEL_JENIS: Record<string, string> = { HARIAN: 'Otomatis Harian', MANUAL: 'Manual' }
const LABEL_STATUS: Record<string, string> = {
  BERHASIL: 'Berhasil',
  GAGAL: 'Gagal',
  DIHAPUS: 'Dibersihkan',
}

function waktuWIB(iso: string | null): string {
  if (!iso) return '-'
  return new Date(iso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })
}

const FORM_KOSONG = { konfirmasi: '', password: '', keterangan: '' }

export function ModalBackup({ terbuka, onTutup }: Props) {
  const [daftar, setDaftar] = useState<RiwayatBackup[]>([])
  const [ringkasan, setRingkasan] = useState<RingkasanBackup | null>(null)
  const [konfigurasi, setKonfigurasi] = useState<KonfigurasiBackup | null>(null)
  const [memuat, setMemuat] = useState(false)
  const [memproses, setMemproses] = useState(false)
  const [form, setForm] = useState(FORM_KOSONG)
  const [infoTerbuka, setInfoTerbuka] = useState(false)

  const muat = useCallback(async () => {
    setMemuat(true)
    try {
      const res = await fetch('/api/admin/backup', { cache: 'no-store' })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil?.error || 'Gagal memuat riwayat backup')
      setDaftar(Array.isArray(hasil.daftar) ? (hasil.daftar as RiwayatBackup[]) : [])
      setRingkasan((hasil.ringkasan ?? null) as RingkasanBackup | null)
      setKonfigurasi((hasil.konfigurasi ?? null) as KonfigurasiBackup | null)
    } catch (error: unknown) {
      const teks =
        error instanceof Error ? error.message : 'Gagal memuat riwayat backup'
      tampilkanToastGlobal({ variant: 'error', teks })
    } finally {
      setMemuat(false)
    }
  }, [])

  useEffect(() => {
    if (!terbuka) return
    setForm(FORM_KOSONG)
    setInfoTerbuka(false)
    void muat()
  }, [terbuka, muat])

  async function jalankanBackup() {
    if (form.konfirmasi.trim().toUpperCase() !== 'YA') {
      tampilkanToastGlobal({
        variant: 'error',
        teks: 'Ketik "YA" untuk mengonfirmasi backup manual.',
      })
      return
    }
    if (!form.password.trim()) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: 'Kata sandi Admin Utama wajib diisi.',
      })
      return
    }

    setMemproses(true)
    try {
      const res = await fetch('/api/admin/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'jalankan', ...form }),
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil?.error || 'Gagal menjalankan backup')
      const teks = `Backup berhasil dibuat: ${hasil.backup?.namaFile || '-'}`
      setForm(FORM_KOSONG)
      tampilkanToastGlobal({ variant: 'success', teks })
      await muat()
    } catch (error: unknown) {
      const teks =
        error instanceof Error ? error.message : 'Gagal menjalankan backup'
      tampilkanToastGlobal({ variant: 'error', teks })
    } finally {
      setMemproses(false)
    }
  }

  return (
    <Modal
      open={terbuka}
      onOpenChange={(buka) => {
        if (!buka) onTutup()
      }}
      title="Backup & Pemulihan"
      size="xl"
      headerExtra={
        <button
          type="button"
          onClick={() => setInfoTerbuka((buka) => !buka)}
          aria-label="Informasi Backup & Pemulihan"
          aria-expanded={infoTerbuka}
          aria-controls={infoTerbuka ? 'info-backup-pemulihan' : undefined}
          title="Informasi Backup & Pemulihan"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] transition hover:border-[var(--accent-soft)] hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]"
        >
          <CircleHelp className="h-4 w-4" aria-hidden="true" />
        </button>
      }
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <Button variant="secondary" onClick={() => void muat()} disabled={memuat || memproses}>
            Muat Ulang
          </Button>
          <Button variant="secondary" onClick={onTutup}>
            Tutup
          </Button>
        </div>
      }
    >
      <div className="grid gap-4">
        {infoTerbuka && (
          <div
            id="info-backup-pemulihan"
            role="note"
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 text-xs leading-5 text-[var(--text-secondary)]"
          >
            Database dan seluruh berkas media dikemas, dikompresi, lalu dienkripsi dengan age.
            Hanya Admin Utama yang dapat memicu backup manual.
          </div>
        )}

        {konfigurasi && (
          <Card>
            <CardHeader>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Status Konfigurasi</h2>
            </CardHeader>
            <CardContent style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <Badge variant={konfigurasi.publicKeyTersedia ? 'success' : 'danger'}>
                {konfigurasi.publicKeyTersedia
                  ? 'Kunci publik age sudah terpasang'
                  : 'Kunci publik age belum terpasang'}
              </Badge>
              <Badge variant="neutral">Jam backup harian: {konfigurasi.jamWIB} WIB</Badge>
              <Badge variant="neutral">Retensi: {konfigurasi.retensiHari} hari</Badge>
            </CardContent>
          </Card>
        )}

        {ringkasan && (
          <div
            style={{
              display: 'grid',
              gap: '1rem',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            }}
          >
            <Card>
              <CardContent>
                <strong>{ringkasan.tersimpan}</strong>
                <p style={{ margin: 0 }}>Arsip tersimpan</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <strong>{ringkasan.kedaluwarsa}</strong>
                <p style={{ margin: 0 }}>Menunggu dibersihkan</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <strong>{ringkasan.sudahDihapus}</strong>
                <p style={{ margin: 0 }}>Sudah dibersihkan</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <strong>{ringkasan.batasHari} hari</strong>
                <p style={{ margin: 0 }}>Batas retensi</p>
              </CardContent>
            </Card>
          </div>
        )}

        <Card>
          <CardHeader>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Backup Manual</h2>
          </CardHeader>
          <CardContent style={{ display: 'grid', gap: '0.75rem' }}>
            <Input
              label="Ketik YA untuk mengonfirmasi"
              value={form.konfirmasi}
              onChange={(e) => setForm((s) => ({ ...s, konfirmasi: e.target.value }))}
              placeholder="YA"
            />
            <Input
              label="Kata sandi Admin Utama"
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm((s) => ({ ...s, password: e.target.value }))}
              placeholder="Kata sandi"
            />
            <Input
              label="Keterangan (opsional)"
              value={form.keterangan}
              onChange={(e) => setForm((s) => ({ ...s, keterangan: e.target.value }))}
              placeholder="Misalnya: sebelum pembaruan besar"
            />
            <div>
              <Button onClick={jalankanBackup} isLoading={memproses} disabled={memproses}>
                Jalankan Backup Sekarang
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Riwayat Backup</h2>
          </CardHeader>
          <CardContent>
            {memuat && <p>Sedang memuat riwayat…</p>}
            {!memuat && daftar.length === 0 && (
              <NoticeBox variant="muted">Belum ada arsip backup.</NoticeBox>
            )}
            {!memuat && daftar.length > 0 && (
              <div style={{ display: 'grid', gap: '0.75rem' }}>
                {daftar.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      borderBottom: '1px solid var(--border-subtle)',
                      paddingBottom: '0.75rem',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <strong>{item.namaFile}</strong>
                      <Badge
                        variant={
                          item.status === 'BERHASIL'
                            ? 'success'
                            : item.status === 'GAGAL'
                              ? 'danger'
                              : 'neutral'
                        }
                      >
                        {LABEL_STATUS[item.status] || item.status}
                      </Badge>
                    </div>
                    <p
                      style={{
                        margin: '0.35rem 0',
                        color: 'var(--text-secondary)',
                        fontSize: '0.9rem',
                      }}
                    >
                      {LABEL_JENIS[item.jenis] || item.jenis} · {item.ukuranTampil} ·{' '}
                      {waktuWIB(item.dibuatPada)} WIB · {item.dibuatOleh}
                    </p>
                    {item.keterangan && (
                      <p
                        style={{
                          margin: '0.25rem 0',
                          color: 'var(--text-secondary)',
                          fontSize: '0.85rem',
                        }}
                      >
                        {item.keterangan}
                      </p>
                    )}
                    {item.kedaluwarsa && <Badge variant="warning">Melewati batas retensi</Badge>}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Modal>
  )
}

export default ModalBackup
