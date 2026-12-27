'use client'

// src/app/admin/pengguna/PanelPengguna.tsx
// Panel Kelola Pengguna untuk Admin Utama. 100% Bahasa Indonesia,
// memakai komponen @/components/ui (termasuk tabel terpusat dari base.tsx).
// Pembuatan akun dilakukan lewat pendaftaran publik, bukan dari panel ini.
// GR-03: tidak ada data modal/laba di sini.

import { useCallback, useEffect, useState } from 'react'
import { Search, ShieldAlert } from 'lucide-react'
import { Card, Input, NoticeBox, Page, Section } from '@/components/ui'
import { BarisPengguna } from '@/components/admin/BarisPengguna'
import { ModalDetailAkun } from '@/components/admin/ModalDetailAkun'
import { PaginationKatalog } from '@/components/katalog/PaginationKatalog'
import { tampilkanToastGlobal } from '@/lib/toastGlobal'
import {
  BATAS_PENGGUNA_PER_HALAMAN,
  statistikHeaderPengguna,
  type AkunPengguna,
  type RingkasanPeran,
} from '@/lib/kelolaPengguna'

type TabPeran = 'ADMIN_BIASA' | 'CUSTOMER'

const ringkasanKosong: RingkasanPeran = {
  CUSTOMER: 0,
  ADMIN_BIASA: 0,
  total: 0,
}

export const TEKS_BANTUAN_KELOLA_PENGGUNA =
  'Kelola akun staf dan pelanggan toko, atur peran, dan status keaktifan. Akun Admin Utama tidak ditampilkan di sini dan hanya Admin Utama yang dapat membuka halaman ini.'

/** Grid kartu ringkas daftar akun: beberapa kolom pada layar lebar. */
export const KELAS_GRID_PENGGUNA = 'grid gap-2 sm:grid-cols-2 xl:grid-cols-3'

const pesanDari = (error: unknown, fallback: string) =>
  error && typeof error === 'object' && 'message' in error
    ? String((error as { message: unknown }).message || fallback)
    : fallback

const kelasTabPengguna = (aktif: boolean) =>
  [
    'rounded-md px-3 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]',
    aktif
      ? 'bg-[var(--accent-primary)] text-[var(--accent-text)] shadow-sm'
      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
  ].join(' ')

export default function PanelPengguna() {
  const [daftar, setDaftar] = useState<AkunPengguna[]>([])
  const [ringkasan, setRingkasan] = useState<RingkasanPeran>(ringkasanKosong)
  const [cari, setCari] = useState('')
  const [tabPeran, setTabPeran] = useState<TabPeran>('CUSTOMER')
  const [halaman, setHalaman] = useState(1)
  const [totalHalaman, setTotalHalaman] = useState(1)
  const [totalAkun, setTotalAkun] = useState(0)
  const [akunTerpilih, setAkunTerpilih] = useState<AkunPengguna | null>(null)
  const [memuat, setMemuat] = useState(true)
  const [kataSandi, setKataSandi] = useState('')
  const [bantuanTerbuka, setBantuanTerbuka] = useState(false)

  const muat = useCallback(async () => {
    setMemuat(true)
    try {
      const parameter = new URLSearchParams()
      if (cari.trim()) parameter.set('cari', cari.trim())
      parameter.set('peran', tabPeran)
      parameter.set('halaman', String(halaman))
      parameter.set('limit', String(BATAS_PENGGUNA_PER_HALAMAN))
      const res = await fetch(`/api/admin/pengguna?${parameter.toString()}`, {
        cache: 'no-store',
      })
      const hasil = await res.json()
      if (!res.ok) throw new Error(hasil?.error || 'Gagal memuat daftar pengguna')
      const totalHalamanServer =
        typeof hasil.totalHalaman === 'number' && hasil.totalHalaman >= 1
          ? Math.trunc(hasil.totalHalaman)
          : 1
      const totalServer =
        typeof hasil.total === 'number'
          ? Math.max(0, Math.trunc(hasil.total))
          : Array.isArray(hasil.akun)
            ? hasil.akun.length
            : 0
      setTotalHalaman(totalHalamanServer)
      setTotalAkun(totalServer)
      if (halaman > totalHalamanServer) {
        setHalaman(totalHalamanServer)
        return
      }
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
  }, [cari, tabPeran, halaman])

  useEffect(() => {
    muat()
  }, [muat])

  // Pertahanan lapis kedua: API sudah membuang ADMIN_UTAMA, panel pun tidak merendernya.
  const daftarTerkelola = daftar.filter((akun) => akun.peran !== 'ADMIN_UTAMA')
  const daftarTampil = daftarTerkelola.filter((akun) => akun.peran === tabPeran)
  const labelTab = tabPeran === 'ADMIN_BIASA' ? 'Admin' : 'Pelanggan'

  return (
    <Page>
      <Section aria-label="Kelola Pengguna">
        <Card>
          <div className="grid gap-4">
            <header className="flex flex-col gap-2 border-b border-[var(--border-subtle)] pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="m-0 font-serif text-2xl font-bold leading-tight text-[var(--text-primary)] sm:text-3xl">
                  Kelola Pengguna
                </h1>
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
              </div>
              {bantuanTerbuka && (
                <p
                  id="bantuan-kelola-pengguna"
                  role="note"
                  className="m-0 max-w-3xl rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2 text-sm leading-relaxed text-[var(--text-secondary)]"
                >
                  {TEKS_BANTUAN_KELOLA_PENGGUNA}
                </p>
              )}
            </header>

            <div
              aria-label="Statistik dan verifikasi pengguna"
              className="grid gap-3"
            >
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                {statistikHeaderPengguna(ringkasan).map((item) => (
                  <div
                    key={item.kunci}
                    className="min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2.5 text-center"
                  >
                    <dl className="m-0">
                      <dt className="text-[11px] font-medium leading-tight text-[var(--text-secondary)] sm:text-xs">
                        {item.label}
                      </dt>
                      <dd className="mt-1 text-xl font-bold leading-none tabular-nums text-[var(--text-primary)] sm:text-2xl">
                        {item.nilai}
                      </dd>
                    </dl>
                  </div>
                ))}
              </div>

              <div
                aria-label="Verifikasi tindakan sensitif"
                className="rounded-lg border-2 border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 sm:p-4"
              >
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:gap-3">
                  <span
                    aria-hidden="true"
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--status-warning-border)] bg-[var(--bg-surface)] text-[var(--status-warning-text)]"
                  >
                    <ShieldAlert className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div>
                      <h2 className="m-0 font-serif text-base font-bold text-[var(--status-warning-text)]">
                        Verifikasi Tindakan Sensitif
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                        Masukkan Kata Sandi Admin Utama sebelum mengubah peran atau status akun.
                        Kata sandi diverifikasi ulang di server untuk setiap tindakan.
                      </p>
                    </div>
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

            <div className="grid gap-4 border-t border-[var(--border-subtle)] pt-4">
              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={cari}
                    onChange={(event) => {
                      setCari(event.target.value)
                      setHalaman(1)
                    }}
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
                    onClick={() => {
                      setTabPeran('ADMIN_BIASA')
                      setHalaman(1)
                    }}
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
                    onClick={() => {
                      setTabPeran('CUSTOMER')
                      setHalaman(1)
                    }}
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
                    Daftar {labelTab} ({totalAkun})
                  </h2>
                  <PaginationKatalog
                    halaman={halaman}
                    totalHalaman={totalHalaman}
                    onPilih={setHalaman}
                    disabled={memuat}
                    ariaLabel="Navigasi halaman daftar pengguna"
                  />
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
                  <div className={KELAS_GRID_PENGGUNA}>
                    {daftarTampil.map((akun) => (
                      <BarisPengguna
                        key={akun.id}
                        pengguna={{
                          nama: akun.nama,
                          email: akun.email,
                          avatarUrl: akun.avatarUrl,
                          isActive: akun.isActive,
                          jumlahPesanan: akun.jumlahPesanan,
                        }}
                        tampilkanPesanan
                        onClick={() => setAkunTerpilih(akun)}
                        ariaLabel={`Lihat detail akun ${akun.nama}`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </Card>
      </Section>

      <ModalDetailAkun
        terbuka={Boolean(akunTerpilih)}
        akun={akunTerpilih}
        onTutup={() => setAkunTerpilih(null)}
        kataSandi={kataSandi}
        onAkunBerubah={muat}
      />
    </Page>
  )
}
