'use client'

// src/app/admin/pengguna/PanelPengguna.tsx
// Panel Kelola Pengguna untuk Admin Utama. 100% Bahasa Indonesia,
// memakai komponen @/components/ui (termasuk tabel terpusat dari base.tsx).
// Pembuatan akun dilakukan lewat pendaftaran publik, bukan dari panel ini.
// GR-03: tidak ada data modal/laba di sini.

import { useCallback, useEffect, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  KepalaTabel,
  Modal,
  NoticeBox,
  Page,
  PageHeader,
  Section,
  Select,
  SelKepala,
  SelTabel,
  Tabel,
  TabelGulir,
} from '@/components/ui'
import { tampilkanToastGlobal } from '@/lib/toastGlobal'
import {
  labelPeranKelola,
  statistikHeaderPengguna,
  type AkunPengguna,
  type RingkasanPeran,
} from '@/lib/kelolaPengguna'
import { formatRupiah } from '@/lib/timezone'

type PeranTampilan = AkunPengguna['peran']

const ringkasanKosong: RingkasanPeran = {
  CUSTOMER: 0,
  ADMIN_BIASA: 0,
  total: 0,
}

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

const inisialNama = (nama: string) =>
  nama
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((bagian) => bagian.charAt(0).toUpperCase())
    .join('') || 'A'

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

const varianPeran: Record<PeranTampilan, 'neutral' | 'info' | 'warning'> = {
  CUSTOMER: 'neutral',
  ADMIN_BIASA: 'info',
  ADMIN_UTAMA: 'warning',
}

export default function PanelPengguna() {
  const [daftar, setDaftar] = useState<AkunPengguna[]>([])
  const [ringkasan, setRingkasan] = useState<RingkasanPeran>(ringkasanKosong)
  const [cari, setCari] = useState('')
  const [peran, setPeran] = useState('SEMUA')
  const [memuat, setMemuat] = useState(true)
  const [memproses, setMemproses] = useState<string | null>(null)
  const [kataSandi, setKataSandi] = useState('')
  const [riwayatPembelian, setRiwayatPembelian] = useState<RiwayatPembelianAkun | null>(null)
  const [memuatRiwayat, setMemuatRiwayat] = useState<string | null>(null)

  const muat = useCallback(async () => {
    setMemuat(true)
    try {
      const parameter = new URLSearchParams()
      if (cari.trim()) parameter.set('cari', cari.trim())
      if (peran !== 'SEMUA') parameter.set('peran', peran)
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
  }, [cari, peran])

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
  const daftarAdmin = daftarTerkelola.filter((akun) => akun.peran === 'ADMIN_BIASA')
  const daftarPelanggan = daftarTerkelola.filter((akun) => akun.peran === 'CUSTOMER')

  function barisAkun(akun: AkunPengguna, tampilkanPesanan: boolean) {
    return (
      <tr key={akun.id} className="border-b border-[var(--border-subtle)] last:border-0">
        <SelTabel className="min-w-[16rem]">
          <div className="flex items-center gap-3">
            {akun.avatarUrl ? (
              <img
                src={akun.avatarUrl}
                alt={`Foto profil ${akun.nama}`}
                className="h-9 w-9 shrink-0 rounded-full border border-[var(--border-subtle)] object-cover"
              />
            ) : (
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-xs font-bold text-[var(--text-secondary)]">
                {inisialNama(akun.nama)}
              </span>
            )}
            <div className="min-w-0">
              <p className="break-words font-semibold">{akun.nama}</p>
              <p className="break-words text-xs text-[var(--text-secondary)]">{akun.email}</p>
            </div>
          </div>
        </SelTabel>
        <SelTabel className="whitespace-nowrap">{akun.whatsapp || '—'}</SelTabel>
        <SelTabel className="whitespace-nowrap">
          <Badge variant={varianPeran[akun.peran]}>{labelPeranKelola(akun.peran)}</Badge>
        </SelTabel>
        <SelTabel className="whitespace-nowrap">
          <Badge variant={akun.isActive ? 'success' : 'danger'}>
            {akun.isActive ? 'Aktif' : 'Nonaktif'}
          </Badge>
        </SelTabel>
        {tampilkanPesanan && (
          <SelTabel className="whitespace-nowrap">{akun.jumlahPesanan}</SelTabel>
        )}
        <SelTabel className="whitespace-nowrap">{formatTanggal(akun.tanggalDaftar)}</SelTabel>
        <SelTabel className="whitespace-nowrap">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              className="px-3 py-1 text-xs"
              onClick={() => ubahPeran(akun)}
              isLoading={memproses === `peran:${akun.id}`}
              loadingText="Menyimpan..."
              disabled={memproses !== null}
            >
              Ubah Peran
            </Button>
            <Button
              variant={akun.isActive ? 'danger' : 'primary'}
              className="px-3 py-1 text-xs"
              onClick={() => ubahStatus(akun)}
              isLoading={memproses === `status:${akun.id}`}
              loadingText="Menyimpan..."
              disabled={memproses !== null}
            >
              {akun.isActive ? 'Nonaktifkan' : 'Aktifkan'}
            </Button>
            <Button
              variant="secondary"
              className="px-3 py-1 text-xs"
              onClick={() => void bukaRiwayatPembelian(akun)}
              isLoading={memuatRiwayat === akun.id}
              loadingText="Memuat..."
              disabled={memproses !== null || memuatRiwayat !== null}
            >
              Riwayat Pembelian
            </Button>
          </div>
        </SelTabel>
      </tr>
    )
  }

  return (
    <Page>
      <PageHeader
        title="Kelola Pengguna"
        subtitle="Kelola akun staf dan pelanggan toko, atur peran, dan status keaktifan. Akun Admin Utama tidak ditampilkan di sini dan hanya Admin Utama yang dapat membuka halaman ini."
        actions={
          <Button variant="secondary" onClick={muat} disabled={memuat || memproses !== null}>
            Muat Ulang
          </Button>
        }
      >
        {/* Ringkasan akun terkelola menyatu di bagian bawah kartu header. */}
        <dl className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
          {statistikHeaderPengguna(ringkasan).map((item) => (
            <div
              key={item.kunci}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2"
            >
              <dt className="text-xs text-[var(--text-secondary)]">{item.label}</dt>
              <dd className="text-xl font-bold text-[var(--text-primary)]">{item.nilai}</dd>
            </div>
          ))}
        </dl>
      </PageHeader>

      <Section>
        <Card>
          <CardHeader>
            <h2 className="font-serif text-lg font-semibold">Verifikasi Tindakan Sensitif</h2>
          </CardHeader>
          <CardContent>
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
          </CardContent>
        </Card>
      </Section>

      <Section>
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-lg font-semibold">Pencarian dan Filter</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Akun baru dibuat melalui halaman pendaftaran publik.
              </p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-[1fr_14rem]">
              <Input
                label="Cari nama atau email"
                value={cari}
                onChange={(event) => setCari(event.target.value)}
                placeholder="Misalnya: Ana atau @email.com"
              />
              <Select
                label="Filter peran"
                value={peran}
                onChange={(event) => setPeran(event.target.value)}
                options={[
                  { value: 'SEMUA', label: 'Semua' },
                  { value: 'ADMIN_BIASA', label: 'Admin' },
                  { value: 'CUSTOMER', label: 'Pelanggan' },
                ]}
              />
            </div>
          </CardContent>
        </Card>
      </Section>

      {peran !== 'CUSTOMER' && (
        <Section>
          <Card>
            <CardHeader>
              <h2 className="font-serif text-lg font-semibold">
                Daftar Admin ({daftarAdmin.length})
              </h2>
            </CardHeader>
            <CardContent>
              {memuat ? (
                <p className="text-sm text-[var(--text-secondary)]">Memuat daftar admin…</p>
              ) : daftarAdmin.length === 0 ? (
                <NoticeBox variant="muted">
                  Tidak ada akun Admin yang cocok dengan pencarian atau filter ini.
                </NoticeBox>
              ) : (
                <TabelGulir>
                  <Tabel className="min-w-[46rem]">
                    <KepalaTabel>
                      <SelKepala>Pengguna</SelKepala>
                      <SelKepala>No. HP</SelKepala>
                      <SelKepala>Peran</SelKepala>
                      <SelKepala>Status</SelKepala>
                      <SelKepala>Tanggal Daftar</SelKepala>
                      <SelKepala className="whitespace-nowrap">Aksi</SelKepala>
                    </KepalaTabel>
                    <tbody>{daftarAdmin.map((akun) => barisAkun(akun, false))}</tbody>
                  </Tabel>
                </TabelGulir>
              )}
            </CardContent>
          </Card>
        </Section>
      )}

      {peran !== 'ADMIN_BIASA' && (
        <Section>
          <Card>
            <CardHeader>
              <h2 className="font-serif text-lg font-semibold">
                Daftar Pelanggan ({daftarPelanggan.length})
              </h2>
            </CardHeader>
            <CardContent>
              {memuat ? (
                <p className="text-sm text-[var(--text-secondary)]">Memuat daftar pelanggan…</p>
              ) : daftarPelanggan.length === 0 ? (
                <NoticeBox variant="muted">
                  Tidak ada akun Pelanggan yang cocok dengan pencarian atau filter ini.
                </NoticeBox>
              ) : (
                <TabelGulir>
                  <Tabel className="min-w-[52rem]">
                    <KepalaTabel>
                      <SelKepala>Pengguna</SelKepala>
                      <SelKepala>No. HP</SelKepala>
                      <SelKepala>Peran</SelKepala>
                      <SelKepala>Status</SelKepala>
                      <SelKepala>Pesanan</SelKepala>
                      <SelKepala>Tanggal Daftar</SelKepala>
                      <SelKepala className="whitespace-nowrap">Aksi</SelKepala>
                    </KepalaTabel>
                    <tbody>{daftarPelanggan.map((akun) => barisAkun(akun, true))}</tbody>
                  </Tabel>
                </TabelGulir>
              )}
            </CardContent>
          </Card>
        </Section>
      )}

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
