'use client'

// src/app/admin/pengguna/PanelPengguna.tsx
// Panel Kelola Pengguna untuk Admin Utama. 100% Bahasa Indonesia,
// memakai komponen @/components/ui (termasuk tabel terpusat dari base.tsx).
// Pembuatan akun dilakukan lewat pendaftaran publik, bukan dari panel ini.
// GR-03: tidak ada data modal/laba di sini.

import { useCallback, useEffect, useState } from 'react'
import { Search, ShieldAlert } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  NoticeBox,
  Page,
  PageHeader,
  Section,
} from '@/components/ui'
import { BarisPengguna } from '@/components/admin/BarisPengguna'
import { tampilkanToastGlobal } from '@/lib/toastGlobal'
import {
  labelPeranKelola,
  statistikHeaderPengguna,
  type AkunPengguna,
  type RingkasanPeran,
} from '@/lib/kelolaPengguna'
import { formatRupiah } from '@/lib/timezone'

type TabPeran = 'ADMIN_BIASA' | 'CUSTOMER'

const ringkasanKosong: RingkasanPeran = {
  CUSTOMER: 0,
  ADMIN_BIASA: 0,
  total: 0,
}

export const TEKS_BANTUAN_KELOLA_PENGGUNA =
  'Kelola akun staf dan pelanggan toko, atur peran, dan status keaktifan. Akun Admin Utama tidak ditampilkan di sini dan hanya Admin Utama yang dapat membuka halaman ini.'

const pesanDari = (error: unknown, fallback: string) =>
  error && typeof error === 'object' && 'message' in error
    ? String((error as { message: unknown }).message || fallback)
    : fallback

const formatTanggal = (nilai: string | null) => {
  if (!nilai) return 'Tidak diketahui'
  const tanggal = new Date(nilai)
  if (Number.isNaN(tanggal.getTime())) return 'Tidak diketahui'
  return tanggal.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

const kelasTabPengguna = (aktif: boolean) =>
  [
    'rounded-md px-3 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]',
    aktif
      ? 'bg-[var(--accent-primary)] text-[var(--accent-text)] shadow-sm'
      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
  ].join(' ')

type RiwayatPembelianAkun = {
  pengguna: {
    id: string
    nama: string
    email: string
    peran: string
    isActive: boolean
  }
  riwayat: Array<{
    id: string
    soldAt: string
    status: string
    saluran: 'OFFLINE' | 'ONLINE'
    catatan: string | null
    pendapatan: number
    unit: number
    items: Array<{
      id: string
      judul: string
      kode: string
      kuantitas: number
      hargaNormal: number
      nominalDiskon: number
      hargaFinal: number
      subtotal: number
    }>
  }>
  ringkasan: {
    totalTransaksi: number
    totalUnit: number
    totalPembelian: number
  }
}

export default function PanelPengguna() {
  const [daftar, setDaftar] = useState<AkunPengguna[]>([])
  const [ringkasan, setRingkasan] = useState<RingkasanPeran>(ringkasanKosong)
  const [cari, setCari] = useState('')
  const [tabPeran, setTabPeran] = useState<TabPeran>('ADMIN_BIASA')
  const [memuat, setMemuat] = useState(true)
  const [memproses, setMemproses] = useState<string | null>(null)
  const [kataSandi, setKataSandi] = useState('')
  const [riwayatPembelian, setRiwayatPembelian] = useState<RiwayatPembelianAkun | null>(null)
  const [memuatRiwayat, setMemuatRiwayat] = useState<string | null>(null)
  const [bantuanTerbuka, setBantuanTerbuka] = useState(false)

  const muat = useCallback(async () => {
    setMemuat(true)
    try {
      const parameter = new URLSearchParams()
      if (cari.trim()) parameter.set('cari', cari.trim())
      parameter.set('peran', tabPeran)
      const res = await fetch(`/api/admin/pengguna?${parameter.toString()}`, {
        cache: 'no-store',
      })
      const hasil = await res.json()
      if (!res.ok) throw new Error(hasil?.error || 'Gagal memuat daftar pengguna')
      setDaftar((hasil.akun ?? []) as AkunPengguna[])
      setRingkasan((hasil.ringkasan ?? ringkasanKosong) as RingkasanPeran)
    } catch (error: unknown) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: pesanDari(error, 'Gagal memuat daftar pengguna'),
      })
    } finally {
      setMemuat(false)
    }
  }, [cari, tabPeran])

  useEffect(() => {
    muat()
  }, [muat])

  async function ubahPeran(akun: AkunPengguna) {
    const peranBaru = akun.peran === 'CUSTOMER' ? 'ADMIN_BIASA' : 'CUSTOMER'
    const kunci = `peran:${akun.id}`
    if (!kataSandi) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: 'Kata Sandi Admin Utama wajib diisi untuk mengubah peran.',
      })
      return
    }
    if (
      !window.confirm(
        `Ubah peran ${akun.nama} menjadi ${labelPeranKelola(peranBaru)}?`
      )
    ) {
      return
    }

    setMemproses(kunci)
    try {
      const res = await fetch(`/api/admin/pengguna/${akun.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: peranBaru, adminPassword: kataSandi }),
      })
      const hasil = await res.json()
      if (!res.ok) throw new Error(hasil?.error || 'Gagal mengubah peran')
      await muat()
      tampilkanToastGlobal({
        variant: 'success',
        teks: hasil.pesan || 'Peran berhasil diubah.',
      })
    } catch (error: unknown) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: pesanDari(error, 'Gagal mengubah peran'),
      })
    } finally {
      setMemproses(null)
    }
  }

  async function ubahStatus(akun: AkunPengguna) {
    const aktifBaru = !akun.isActive
    const kunci = `status:${akun.id}`
    let alasan = ''
    if (!aktifBaru) {
      const jawaban = window.prompt('Alasan penonaktifan akun (wajib):', '')
      alasan = String(jawaban ?? '').trim()
      if (!alasan) {
        tampilkanToastGlobal({
          variant: 'error',
          teks: 'Alasan penonaktifan wajib diisi.',
        })
        return
      }
    }
    if (!kataSandi) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: 'Kata Sandi Admin Utama wajib diisi untuk mengubah status akun.',
      })
      return
    }
    if (
      !window.confirm(
        aktifBaru
          ? `Aktifkan kembali akun ${akun.nama}?`
          : `Nonaktifkan akun ${akun.nama}?`
      )
    ) {
      return
    }

    setMemproses(kunci)
    try {
      const res = await fetch(`/api/admin/pengguna/${akun.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isActive: aktifBaru,
          alasan,
          adminPassword: kataSandi,
        }),
      })
      const hasil = await res.json()
      if (!res.ok) throw new Error(hasil?.error || 'Gagal mengubah status akun')
      await muat()
      tampilkanToastGlobal({
        variant: 'success',
        teks: hasil.pesan || 'Status akun berhasil diubah.',
      })
    } catch (error: unknown) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: pesanDari(error, 'Gagal mengubah status akun'),
      })
    } finally {
      setMemproses(null)
    }
  }

  async function bukaRiwayatPembelian(akun: AkunPengguna) {
    setMemuatRiwayat(akun.id)
    try {
      const res = await fetch(
        `/api/admin/pengguna/${encodeURIComponent(akun.id)}/pembelian`,
        { cache: 'no-store' }
      )
      const hasil = await res.json()
      if (!res.ok) throw new Error(hasil?.error || 'Gagal memuat riwayat pembelian')
      setRiwayatPembelian(hasil as RiwayatPembelianAkun)
    } catch (error: unknown) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: pesanDari(error, 'Gagal memuat riwayat pembelian'),
      })
    } finally {
      setMemuatRiwayat(null)
    }
  }

  // Pertahanan lapis kedua: API sudah membuang ADMIN_UTAMA, panel pun tidak merendernya.
  const daftarTerkelola = daftar.filter((akun) => akun.peran !== 'ADMIN_UTAMA')
  const daftarTampil = daftarTerkelola.filter((akun) => akun.peran === tabPeran)
  const labelTab = tabPeran === 'ADMIN_BIASA' ? 'Admin' : 'Pelanggan'

  return (
    <Page>
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>Kelola Pengguna</span>
            <button
              type="button"
              onClick={() => setBantuanTerbuka((buka) => !buka)}
              aria-label="Penjelasan halaman Kelola Pengguna"
              aria-expanded={bantuanTerbuka}
              aria-controls="bantuan-kelola-pengguna"
              title="Info Kelola Pengguna"
              className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-xs font-bold leading-none text-[var(--text-secondary)] transition hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              ?
            </button>
          </span>
        }
      >
        {bantuanTerbuka && (
          <p
            id="bantuan-kelola-pengguna"
            role="note"
            className="mt-2 max-w-3xl rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm leading-relaxed text-[var(--text-secondary)] shadow-sm"
          >
            {TEKS_BANTUAN_KELOLA_PENGGUNA}
          </p>
        )}
      </PageHeader>

      <Section aria-label="Statistik dan verifikasi pengguna">
        <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-soft)]">
          <dl
            aria-label="Statistik pengguna"
            className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] sm:grid-cols-3 sm:divide-x sm:divide-y-0"
          >
            {statistikHeaderPengguna(ringkasan).map((item) => (
              <div key={item.kunci} className="px-4 py-3">
                <dt className="text-xs font-medium text-[var(--text-secondary)]">{item.label}</dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                  {item.nilai}
                </dd>
              </div>
            ))}
          </dl>

          <div
            aria-label="Verifikasi tindakan sensitif"
            className="border-t-2 border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4 sm:p-5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
              <span
                aria-hidden="true"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[var(--status-warning-border)] bg-[var(--bg-surface)] text-[var(--status-warning-text)]"
              >
                <ShieldAlert className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1 space-y-3">
                <div>
                  <h2 className="m-0 font-serif text-base font-bold text-[var(--status-warning-text)] sm:text-lg">
                    Verifikasi Tindakan Sensitif
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Masukkan Kata Sandi Admin Utama sebelum mengubah peran atau status akun. Kata
                    sandi diverifikasi ulang di server untuk setiap tindakan.
                  </p>
                </div>
                <div className="max-w-md">
                  <Input
                    label="Kata Sandi Admin Utama"
                    type="password"
                    value={kataSandi}
                    onChange={(event) => setKataSandi(event.target.value)}
                    helperText="Wajib untuk mengubah peran dan status akun."
                    placeholder="Masukkan kata sandi Admin Utama"
                    autoComplete="current-password"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </Section>

      <Section aria-label="Daftar pengguna">
        <Card>
          <div className="grid gap-4">
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={cari}
                  onChange={(event) => setCari(event.target.value)}
                  placeholder="Misalnya: Ana atau @email.com"
                  aria-label="Cari nama atau email"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)] shadow-sm placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/25"
                />
              </div>
              <div
                role="tablist"
                aria-label="Pilih kategori pengguna"
                className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-1 md:w-64"
              >
                <button
                  type="button"
                  role="tab"
                  id="tab-pengguna-admin"
                  aria-selected={tabPeran === 'ADMIN_BIASA'}
                  aria-controls="panel-pengguna"
                  onClick={() => setTabPeran('ADMIN_BIASA')}
                  className={kelasTabPengguna(tabPeran === 'ADMIN_BIASA')}
                >
                  Admin
                </button>
                <button
                  type="button"
                  role="tab"
                  id="tab-pengguna-pelanggan"
                  aria-selected={tabPeran === 'CUSTOMER'}
                  aria-controls="panel-pengguna"
                  onClick={() => setTabPeran('CUSTOMER')}
                  className={kelasTabPengguna(tabPeran === 'CUSTOMER')}
                >
                  Pelanggan
                </button>
              </div>
            </div>

            <div
              id="panel-pengguna"
              role="tabpanel"
              aria-labelledby={
                tabPeran === 'ADMIN_BIASA' ? 'tab-pengguna-admin' : 'tab-pengguna-pelanggan'
              }
              className="grid gap-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="m-0 font-serif text-base font-semibold text-[var(--text-primary)]">
                  Daftar {labelTab} ({daftarTampil.length})
                </h2>
                <p className="m-0 text-xs text-[var(--text-secondary)]">
                  Akun baru dibuat melalui halaman pendaftaran publik.
                </p>
              </div>

              {memuat ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  Memuat daftar {labelTab.toLowerCase()}…
                </p>
              ) : daftarTampil.length === 0 ? (
                <NoticeBox variant="muted">
                  Tidak ada akun {labelTab} yang cocok dengan pencarian ini.
                </NoticeBox>
              ) : (
                <div className="grid gap-2">
                  {daftarTampil.map((akun) => (
                    <BarisPengguna
                      key={akun.id}
                      pengguna={{
                        nama: akun.nama,
                        email: akun.email,
                        avatarUrl: akun.avatarUrl,
                        peran: akun.peran,
                        isActive: akun.isActive,
                        whatsapp: akun.whatsapp,
                        jumlahPesanan: akun.jumlahPesanan,
                        tanggalDaftar: akun.tanggalDaftar,
                      }}
                      tampilkanPesanan={tabPeran === 'CUSTOMER'}
                      aksi={[
                        {
                          kunci: 'peran',
                          label: 'Ubah Peran',
                          onClick: () => ubahPeran(akun),
                          variant: 'secondary',
                          isLoading: memproses === `peran:${akun.id}`,
                          loadingText: 'Menyimpan...',
                          disabled: memproses !== null,
                          ariaLabel: `Ubah peran ${akun.nama}`,
                        },
                        {
                          kunci: 'status',
                          label: akun.isActive ? 'Nonaktifkan' : 'Aktifkan',
                          onClick: () => ubahStatus(akun),
                          variant: akun.isActive ? 'danger' : 'primary',
                          isLoading: memproses === `status:${akun.id}`,
                          loadingText: 'Menyimpan...',
                          disabled: memproses !== null,
                          ariaLabel: `${akun.isActive ? 'Nonaktifkan' : 'Aktifkan'} akun ${akun.nama}`,
                        },
                        {
                          kunci: 'riwayat',
                          label: 'Riwayat Pembelian',
                          onClick: () => void bukaRiwayatPembelian(akun),
                          variant: 'secondary',
                          isLoading: memuatRiwayat === akun.id,
                          loadingText: 'Memuat...',
                          disabled: memproses !== null || memuatRiwayat !== null,
                          ariaLabel: `Riwayat pembelian ${akun.nama}`,
                        },
                      ]}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>
      </Section>

      <Modal
        open={Boolean(riwayatPembelian)}
        onOpenChange={(buka) => {
          if (!buka) setRiwayatPembelian(null)
        }}
        title={
          riwayatPembelian
            ? `Riwayat Pembelian — ${riwayatPembelian.pengguna.nama}`
            : 'Riwayat Pembelian'
        }
        size="lg"
        footer={
          <Button variant="secondary" onClick={() => setRiwayatPembelian(null)}>
            Tutup
          </Button>
        }
      >
        {riwayatPembelian && (
          <div className="grid gap-3">
            <NoticeBox variant="muted" style={{ fontSize: '0.85rem' }}>
              {riwayatPembelian.pengguna.email} · {riwayatPembelian.ringkasan.totalTransaksi}{' '}
              transaksi selesai · {riwayatPembelian.ringkasan.totalUnit} eksemplar · total{' '}
              <strong>{formatRupiah(riwayatPembelian.ringkasan.totalPembelian)}</strong>
            </NoticeBox>
            {riwayatPembelian.riwayat.length === 0 ? (
              <NoticeBox variant="muted">
                Belum ada transaksi yang tercatat untuk akun ini.
              </NoticeBox>
            ) : (
              riwayatPembelian.riwayat.map((sale) => (
                <div
                  key={sale.id}
                  className="grid gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={sale.saluran === 'ONLINE' ? 'info' : 'neutral'}>
                      {sale.saluran === 'ONLINE' ? 'Online' : 'Offline'}
                    </Badge>
                    <span className="text-xs text-[var(--text-muted)]">
                      {formatTanggal(sale.soldAt)}
                    </span>
                    <strong className="ml-auto text-[var(--text-primary)]">
                      {formatRupiah(sale.pendapatan)}
                    </strong>
                  </div>
                  {sale.items.map((item) => (
                    <div key={item.id} className="text-xs text-[var(--text-secondary)]">
                      {item.judul}
                      {item.kode ? ` (${item.kode})` : ''} · {item.kuantitas} x{' '}
                      {formatRupiah(item.hargaFinal)} · subtotal {formatRupiah(item.subtotal)}
                    </div>
                  ))}
                  {sale.catatan && (
                    <div className="text-xs text-[var(--text-muted)]">Catatan: {sale.catatan}</div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </Modal>
    </Page>
  )
}
