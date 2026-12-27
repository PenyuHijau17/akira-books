'use client'

// src/components/admin/ModalDetailAkun.tsx
// Modal detail akun reusable untuk /admin/pengguna (Kelola Pengguna) dan
// /admin/laporan (Top Pembeli). Satu desain: identitas akun di header, tiga
// kotak ringkasan transaksi (Transaksi, Unit, Total Pembelian), detail akun
// lengkap, serta tombol pengelolaan akun di bar bawah.
// Sumber data: GET /api/admin/pengguna/[id]/pembelian (DTO daftar putih,
// tanpa modal/laba — GR-03). Aksi ubah peran/status memakai PATCH yang tetap
// diverifikasi Kata Sandi Admin Utama di server (GR-02).

import { useEffect, useState } from 'react'
import { Badge, Button, Input, Modal, NoticeBox } from '@/components/ui'
import { IdentitasPengguna } from '@/components/admin/BarisPengguna'
import { labelPeranKelola, type PeranKelola } from '@/lib/kelolaPengguna'
import { formatRupiahPenjualan as rupiah } from '@/lib/penjualanOffline'
import { tampilkanToastGlobal } from '@/lib/toastGlobal'

export type AkunDetailModal = {
  id: string
  nama: string
  email: string
  avatarUrl?: string | null
  whatsapp?: string | null
  peran?: PeranKelola | string | null
  isActive?: boolean
  tanggalDaftar?: string | null
  jumlahPesanan?: number
  totalPengeluaran?: number
}

export type RingkasanTransaksiAkun = {
  totalTransaksi: number
  totalUnit: number
  totalPembelian: number
}

type PenggunaServer = {
  id: string
  nama: string
  email: string
  whatsapp: string | null
  avatarUrl: string | null
  peran: string
  isActive: boolean
  tanggalDaftar: string | null
}

type DataAkunServer = {
  pengguna: PenggunaServer
  ringkasan: RingkasanTransaksiAkun
}

export type PropsModalDetailAkun = {
  terbuka: boolean
  akun: AkunDetailModal | null
  /** Ringkasan awal (mis. dari baris Top Pembeli) sebelum data server dimuat. */
  ringkasanAwal?: RingkasanTransaksiAkun | null
  onTutup: () => void
  /**
   * Kata sandi terkontrol dari halaman induk (Kelola Pengguna). Bila undefined,
   * modal menampilkan input Kata Sandi Admin Utama sendiri (Laporan Keuangan).
   */
  kataSandi?: string
  /** Dipanggil setelah peran/status akun berhasil diubah. */
  onAkunBerubah?: () => void | Promise<void>
}

function labelPeranAman(peran: string): string {
  if (peran === 'CUSTOMER' || peran === 'ADMIN_BIASA' || peran === 'ADMIN_UTAMA') {
    return labelPeranKelola(peran as PeranKelola)
  }
  return peran || 'Pengguna'
}

function varianPeran(peran: string): 'neutral' | 'info' | 'warning' {
  if (peran === 'ADMIN_UTAMA') return 'warning'
  if (peran === 'ADMIN_BIASA') return 'info'
  return 'neutral'
}

function formatTanggal(nilai: string | null | undefined): string {
  if (!nilai) return '—'
  const tanggal = new Date(nilai)
  if (Number.isNaN(tanggal.getTime())) return '—'
  return tanggal.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

const pesanDari = (error: unknown, fallback: string) =>
  error && typeof error === 'object' && 'message' in error
    ? String((error as { message: unknown }).message || fallback)
    : fallback

function KotakRingkasan({
  label,
  nilai,
}: {
  label: string
  nilai: string | number | null
}) {
  return (
    <div className="min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-center">
      <div className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
        {label}
      </div>
      <div className="mt-0.5 break-words text-sm font-semibold tabular-nums text-[var(--text-primary)]">
        {nilai === null ? '—' : nilai}
      </div>
    </div>
  )
}

function BarisDetail({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
        {label}
      </dt>
      <dd className="m-0 mt-0.5 break-words text-[15px] font-bold leading-snug text-[var(--text-primary)]">
        {nilai}
      </dd>
    </div>
  )
}

export function ModalDetailAkun({
  terbuka,
  akun,
  ringkasanAwal = null,
  onTutup,
  kataSandi,
  onAkunBerubah,
}: PropsModalDetailAkun) {
  const idAkun = akun?.id ?? ''
  const [data, setData] = useState<DataAkunServer | null>(null)
  const [memuat, setMemuat] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const [percobaan, setPercobaan] = useState(0)
  const [memproses, setMemproses] = useState<'peran' | 'status' | null>(null)
  const [perubahan, setPerubahan] = useState<{
    peran?: string
    isActive?: boolean
  }>({})
  const [sandiInternal, setSandiInternal] = useState('')

  useEffect(() => {
    if (!terbuka || !idAkun) {
      setData(null)
      setGalat(null)
      setMemuat(false)
      return
    }

    let aktif = true
    setMemuat(true)
    setGalat(null)
    setData(null)
    setPerubahan({})

    async function muat() {
      try {
        const res = await fetch(
          `/api/admin/pengguna/${encodeURIComponent(idAkun)}/pembelian`,
          { cache: 'no-store' }
        )
        const isi = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(isi?.error || 'Gagal memuat data akun')
        if (aktif) setData(isi as DataAkunServer)
      } catch (error: unknown) {
        if (aktif) {
          setGalat(error instanceof Error ? error.message : 'Gagal memuat data akun')
        }
      } finally {
        if (aktif) setMemuat(false)
      }
    }

    void muat()
    return () => {
      aktif = false
    }
  }, [terbuka, idAkun, percobaan])

  useEffect(() => {
    if (!terbuka) setSandiInternal('')
  }, [terbuka])

  useEffect(() => {
    setPercobaan(0)
    setPerubahan({})
  }, [idAkun])

  const info = data?.pengguna ?? null
  const namaTampil = info?.nama || akun?.nama || 'Akun'
  const emailTampil = info?.email || akun?.email || '-'
  const avatarTampil = info?.avatarUrl ?? akun?.avatarUrl ?? null
  const whatsappTampil = info?.whatsapp ?? akun?.whatsapp ?? null
  const peranTampil = perubahan.peran ?? info?.peran ?? akun?.peran ?? ''
  const isActiveTampil =
    perubahan.isActive ?? info?.isActive ?? akun?.isActive
  const tanggalTampil = info?.tanggalDaftar ?? akun?.tanggalDaftar ?? null
  const infoAwalLengkap = Boolean(
    akun && typeof akun.peran === 'string' && typeof akun.isActive === 'boolean'
  )
  const memuatInfo =
    memuat || (terbuka && Boolean(idAkun) && !data && !galat && !infoAwalLengkap)

  const ringkasanServer = data?.ringkasan ?? null
  const ringkasanFallback =
    ringkasanAwal ??
    (akun &&
    (akun.jumlahPesanan !== undefined || akun.totalPengeluaran !== undefined)
      ? {
          totalTransaksi: akun.jumlahPesanan ?? 0,
          totalUnit: null,
          totalPembelian: akun.totalPengeluaran ?? 0,
        }
      : null)
  const ringkasan = ringkasanServer ?? ringkasanFallback
  const nilaiTransaksi = ringkasan ? ringkasan.totalTransaksi : null
  const nilaiUnit = ringkasan
    ? 'totalUnit' in ringkasan && ringkasan.totalUnit !== null
      ? ringkasan.totalUnit
      : null
    : null
  const nilaiPembelian = ringkasan ? ringkasan.totalPembelian : null

  const sandiTerkontrol = kataSandi !== undefined
  const sandiAktif = sandiTerkontrol ? kataSandi : sandiInternal
  const bisaKelola = Boolean(idAkun) && peranTampil !== 'ADMIN_UTAMA'
  const dataSiapDikelola =
    peranTampil.length > 0 && typeof isActiveTampil === 'boolean'
  const sedangMemproses = memproses !== null
  const tombolKelolaNonaktif =
    sedangMemproses || memuatInfo || !dataSiapDikelola

  async function kirimPatch(
    kunci: 'peran' | 'status',
    body: Record<string, unknown>,
    cadanganSukses: string
  ) {
    if (!idAkun) return
    setMemproses(kunci)
    try {
      const res = await fetch(`/api/admin/pengguna/${encodeURIComponent(idAkun)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const hasil = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(hasil?.error || 'Gagal mengubah akun')
      const akunBaru = hasil?.akun as
        | { peran?: string; isActive?: boolean }
        | undefined
      if (kunci === 'peran') {
        const peranBaru =
          akunBaru && typeof akunBaru.peran === 'string'
            ? akunBaru.peran
            : String(body.role)
        setPerubahan((sebelum) => ({ ...sebelum, peran: peranBaru }))
      } else {
        const aktifBaru =
          akunBaru && typeof akunBaru.isActive === 'boolean'
            ? akunBaru.isActive
            : Boolean(body.isActive)
        setPerubahan((sebelum) => ({ ...sebelum, isActive: aktifBaru }))
      }
      if (!sandiTerkontrol) setSandiInternal('')
      await onAkunBerubah?.()
      tampilkanToastGlobal({
        variant: 'success',
        teks: hasil?.pesan || cadanganSukses,
      })
    } catch (error: unknown) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: pesanDari(error, 'Gagal mengubah akun'),
      })
    } finally {
      setMemproses(null)
    }
  }

  async function ubahPeran() {
    if (!idAkun) return
    if (!sandiAktif) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: 'Kata Sandi Admin Utama wajib diisi untuk mengubah peran.',
      })
      return
    }
    const peranSekarang = peranTampil || 'CUSTOMER'
    const peranBaru = peranSekarang === 'CUSTOMER' ? 'ADMIN_BIASA' : 'CUSTOMER'
    if (
      !window.confirm(
        `Ubah peran ${namaTampil} menjadi ${labelPeranKelola(peranBaru)}?`
      )
    ) {
      return
    }
    await kirimPatch(
      'peran',
      { role: peranBaru, adminPassword: sandiAktif },
      'Peran berhasil diubah.'
    )
  }

  async function ubahStatus() {
    if (!idAkun) return
    const aktifSekarang = Boolean(isActiveTampil)
    const aktifBaru = !aktifSekarang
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
    if (!sandiAktif) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: 'Kata Sandi Admin Utama wajib diisi untuk mengubah status akun.',
      })
      return
    }
    if (
      !window.confirm(
        aktifBaru
          ? `Aktifkan kembali akun ${namaTampil}?`
          : `Nonaktifkan akun ${namaTampil}?`
      )
    ) {
      return
    }
    await kirimPatch(
      'status',
      { isActive: aktifBaru, alasan, adminPassword: sandiAktif },
      'Status akun berhasil diubah.'
    )
  }

  const adaPeran = typeof peranTampil === 'string' && peranTampil.length > 0
  const adaStatus = typeof isActiveTampil === 'boolean'

  return (
    <Modal
      open={terbuka}
      onOpenChange={(buka) => {
        if (!buka) onTutup()
      }}
      title={akun ? `Detail Akun — ${namaTampil}` : 'Detail Akun'}
      size="md"
      headerContent={
        akun && (
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <IdentitasPengguna
              nama={namaTampil}
              email={emailTampil}
              avatarUrl={avatarTampil}
              className="min-w-0"
            />
            <span className="flex shrink-0 flex-wrap items-center gap-1.5">
              {adaPeran ? (
                <Badge variant={varianPeran(peranTampil)}>
                  {labelPeranAman(peranTampil)}
                </Badge>
              ) : null}
              {adaStatus ? (
                <Badge variant={isActiveTampil ? 'success' : 'danger'}>
                  {isActiveTampil ? 'Aktif' : 'Nonaktif'}
                </Badge>
              ) : null}
              {!adaPeran && !adaStatus && memuatInfo ? (
                <span className="text-[10px] text-[var(--text-muted)]">
                  Memuat info akun...
                </span>
              ) : null}
            </span>
          </div>
        )
      }
      footer={
        akun ? (
          bisaKelola ? (
            <div className="flex w-full items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="secondary"
                onClick={() => void ubahPeran()}
                isLoading={memproses === 'peran'}
                loadingText="Menyimpan..."
                disabled={tombolKelolaNonaktif}
                aria-label={`Ubah peran ${namaTampil}`}
                className="min-w-[7.5rem] justify-center"
              >
                Ubah Peran
              </Button>
              <Button
                type="button"
                variant={isActiveTampil ? 'danger' : 'primary'}
                onClick={() => void ubahStatus()}
                isLoading={memproses === 'status'}
                loadingText="Menyimpan..."
                disabled={tombolKelolaNonaktif}
                aria-label={`${isActiveTampil ? 'Nonaktifkan' : 'Aktifkan'} akun ${namaTampil}`}
                className="min-w-[7.5rem] justify-center"
              >
                {isActiveTampil ? 'Nonaktifkan' : 'Aktifkan'}
              </Button>
            </div>
          ) : (
            <div className="flex w-full items-center justify-end">
              <Button type="button" variant="secondary" onClick={onTutup}>
                Tutup
              </Button>
            </div>
          )
        ) : undefined
      }
    >
      {akun && (
        <div className="grid gap-3">
          <div className="grid grid-cols-3 gap-2">
            <KotakRingkasan label="Transaksi" nilai={nilaiTransaksi} />
            <KotakRingkasan
              label="Unit"
              nilai={nilaiUnit === null ? null : nilaiUnit}
            />
            <KotakRingkasan
              label="Total Pembelian"
              nilai={
                nilaiPembelian === null
                  ? null
                  : rupiah(Number(nilaiPembelian) || 0)
              }
            />
          </div>

          {galat && (
            <NoticeBox variant="warning" style={{ fontSize: '0.85rem' }}>
              {galat}
              <span className="ml-2 inline-flex">
                <Button
                  variant="secondary"
                  onClick={() => setPercobaan((nilai) => nilai + 1)}
                  className="px-2 py-0.5 text-[11px]"
                >
                  Coba Lagi
                </Button>
              </span>
            </NoticeBox>
          )}

          <dl className="m-0 grid gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-4 text-sm sm:grid-cols-2">
            <BarisDetail label="Nama Lengkap" nilai={namaTampil} />
            <BarisDetail label="Email" nilai={emailTampil} />
            <BarisDetail label="Nomor WhatsApp" nilai={whatsappTampil || '—'} />
            <BarisDetail
              label="Peran"
              nilai={adaPeran ? labelPeranAman(peranTampil) : '—'}
            />
            <BarisDetail
              label="Status Akun"
              nilai={
                adaStatus ? (isActiveTampil ? 'Aktif' : 'Nonaktif') : '—'
              }
            />
            <BarisDetail label="Tanggal Daftar" nilai={formatTanggal(tanggalTampil)} />
          </dl>

          {!sandiTerkontrol && bisaKelola && (
            <Input
              label="Kata Sandi Admin Utama"
              type="password"
              value={sandiInternal}
              onChange={(event) => setSandiInternal(event.target.value)}
              helperText="Wajib untuk mengubah peran atau status akun."
              placeholder="Masukkan kata sandi Admin Utama"
              autoComplete="current-password"
            />
          )}

          {memuatInfo && (
            <p className="m-0 text-center text-xs text-[var(--text-muted)]">
              Memuat data akun...
            </p>
          )}
        </div>
      )}
    </Modal>
  )
}

export default ModalDetailAkun
