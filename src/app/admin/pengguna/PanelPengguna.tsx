'use client'

// src/app/admin/pengguna/PanelPengguna.tsx
// Panel Kelola Pengguna untuk Admin Utama. 100% Bahasa Indonesia,
// memakai komponen @/components/ui. GR-03: tidak ada data modal/laba di sini.

import { useCallback, useEffect, useState } from 'react'
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  NoticeBox,
  Page,
  PageHeader,
  Section,
  Select,
} from '@/components/ui'
import {
  labelPeranKelola,
  type AkunPengguna,
  type RingkasanPeran,
} from '@/lib/kelolaPengguna'
import {
  KELAS_KEPALA_TABEL_MENEMPEL,
  KELAS_WADAH_TABEL_GULIR,
} from '@/lib/tabelAdmin'

type PeranTampilan = AkunPengguna['peran']

const ringkasanKosong: RingkasanPeran = {
  CUSTOMER: 0,
  ADMIN_BIASA: 0,
  total: 0,
}

const formAwal = {
  nama: '',
  email: '',
  whatsapp: '',
  password: '',
  peran: 'ADMIN_BIASA',
  adminPassword: '',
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
  const [bukaFormTambah, setBukaFormTambah] = useState(false)
  const [form, setForm] = useState(formAwal)
  const [pesan, setPesan] = useState<{ teks: string; sukses: boolean } | null>(null)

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
      setPesan(null)
    } catch (error: unknown) {
      setPesan({ teks: pesanDari(error, 'Gagal memuat daftar pengguna'), sukses: false })
    } finally {
      setMemuat(false)
    }
  }, [cari, peran])

  useEffect(() => {
    muat()
  }, [muat])

  async function tambahAkun() {
    if (!form.nama.trim() || !form.email.trim()) {
      setPesan({ teks: 'Nama dan email wajib diisi.', sukses: false })
      return
    }
    if (form.password.length < 8) {
      setPesan({ teks: 'Kata sandi minimal 8 karakter.', sukses: false })
      return
    }
    if (!form.adminPassword) {
      setPesan({
        teks: 'Kata Sandi Admin Utama wajib diisi untuk membuat akun.',
        sukses: false,
      })
      return
    }

    setMemproses('tambah')
    try {
      const res = await fetch('/api/admin/pengguna', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const hasil = await res.json()
      if (!res.ok) throw new Error(hasil?.error || 'Gagal membuat akun')
      setForm(formAwal)
      setBukaFormTambah(false)
      await muat()
      setPesan({ teks: hasil.pesan || 'Akun berhasil dibuat.', sukses: true })
    } catch (error: unknown) {
      setPesan({ teks: pesanDari(error, 'Gagal membuat akun'), sukses: false })
    } finally {
      setMemproses(null)
    }
  }

  async function ubahPeran(akun: AkunPengguna) {
    const peranBaru = akun.peran === 'CUSTOMER' ? 'ADMIN_BIASA' : 'CUSTOMER'
    const kunci = `peran:${akun.id}`
    if (!form.adminPassword) {
      setPesan({
        teks: 'Kata Sandi Admin Utama wajib diisi untuk mengubah peran.',
        sukses: false,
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
        body: JSON.stringify({ role: peranBaru, adminPassword: form.adminPassword }),
      })
      const hasil = await res.json()
      if (!res.ok) throw new Error(hasil?.error || 'Gagal mengubah peran')
      await muat()
      setPesan({ teks: hasil.pesan || 'Peran berhasil diubah.', sukses: true })
    } catch (error: unknown) {
      setPesan({ teks: pesanDari(error, 'Gagal mengubah peran'), sukses: false })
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
        setPesan({ teks: 'Alasan penonaktifan wajib diisi.', sukses: false })
        return
      }
    }
    if (!form.adminPassword) {
      setPesan({
        teks: 'Kata Sandi Admin Utama wajib diisi untuk mengubah status akun.',
        sukses: false,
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
          adminPassword: form.adminPassword,
        }),
      })
      const hasil = await res.json()
      if (!res.ok) throw new Error(hasil?.error || 'Gagal mengubah status akun')
      await muat()
      setPesan({ teks: hasil.pesan || 'Status akun berhasil diubah.', sukses: true })
    } catch (error: unknown) {
      setPesan({ teks: pesanDari(error, 'Gagal mengubah status akun'), sukses: false })
    } finally {
      setMemproses(null)
    }
  }

  // Pertahanan lapis kedua: API sudah membuang ADMIN_UTAMA, panel pun tidak merendernya.
  const daftarTerkelola = daftar.filter((akun) => akun.peran !== 'ADMIN_UTAMA')
  const daftarAdmin = daftarTerkelola.filter((akun) => akun.peran === 'ADMIN_BIASA')
  const daftarPelanggan = daftarTerkelola.filter((akun) => akun.peran === 'CUSTOMER')

  function barisAkun(akun: AkunPengguna, tampilkanPesanan: boolean) {
    return (
      <tr key={akun.id} className="border-b border-[var(--border-subtle)] last:border-0">
        <td className="py-3 pr-3">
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
            <div>
              <p className="font-semibold">{akun.nama}</p>
              <p className="text-xs text-[var(--text-secondary)]">{akun.email}</p>
            </div>
          </div>
        </td>
        <td className="py-3 pr-3">{akun.whatsapp || '—'}</td>
        <td className="py-3 pr-3">
          <Badge variant={varianPeran[akun.peran]}>{labelPeranKelola(akun.peran)}</Badge>
        </td>
        <td className="py-3 pr-3">
          <Badge variant={akun.isActive ? 'success' : 'danger'}>
            {akun.isActive ? 'Aktif' : 'Nonaktif'}
          </Badge>
        </td>
        {tampilkanPesanan && <td className="py-3 pr-3">{akun.jumlahPesanan}</td>}
        <td className="py-3 pr-3">{formatTanggal(akun.tanggalDaftar)}</td>
        <td className="py-3">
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
          </div>
        </td>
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
      />

      {pesan && (
        <Section>
          <AlertBanner type={pesan.sukses ? 'success' : 'error'}>{pesan.teks}</AlertBanner>
        </Section>
      )}

      <Section>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardContent>
            <p className="text-2xl font-bold">{ringkasan.total}</p>
            <p className="text-xs text-[var(--text-secondary)]">Total Akun Terkelola</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-2xl font-bold">{ringkasan.ADMIN_BIASA}</p>
            <p className="text-xs text-[var(--text-secondary)]">Admin</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-2xl font-bold">{ringkasan.CUSTOMER}</p>
            <p className="text-xs text-[var(--text-secondary)]">Pelanggan</p>
          </CardContent>
        </Card>
      </div>
      </Section>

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
              value={form.adminPassword}
              onChange={(event) =>
                setForm((nilai) => ({ ...nilai, adminPassword: event.target.value }))
              }
              helperText="Wajib untuk membuat akun, mengubah peran, dan mengubah status akun."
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
            <Button
              variant={bukaFormTambah ? 'secondary' : 'primary'}
              onClick={() => setBukaFormTambah((nilai) => !nilai)}
              disabled={memproses !== null}
            >
              {bukaFormTambah ? 'Tutup Formulir' : '+ Tambah Akun Baru'}
            </Button>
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

      {bukaFormTambah && (
        <Section>
        <Card>
          <CardHeader>
            <h2 className="font-serif text-lg font-semibold">Tambah Akun Baru</h2>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-2">
              <Input
                label="Nama"
                value={form.nama}
                onChange={(event) => setForm((nilai) => ({ ...nilai, nama: event.target.value }))}
                placeholder="Nama lengkap"
              />
              <Input
                label="Email"
                type="email"
                value={form.email}
                onChange={(event) => setForm((nilai) => ({ ...nilai, email: event.target.value }))}
                placeholder="nama@kontoh.com"
              />
              <Input
                label="No. HP (opsional)"
                value={form.whatsapp}
                onChange={(event) =>
                  setForm((nilai) => ({ ...nilai, whatsapp: event.target.value }))
                }
                placeholder="08123456789"
              />
              <Select
                label="Peran"
                value={form.peran}
                onChange={(event) => setForm((nilai) => ({ ...nilai, peran: event.target.value }))}
                options={[
                  { value: 'ADMIN_BIASA', label: 'Admin' },
                  { value: 'CUSTOMER', label: 'Pelanggan' },
                ]}
              />
              <Input
                label="Kata sandi"
                type="password"
                value={form.password}
                onChange={(event) =>
                  setForm((nilai) => ({ ...nilai, password: event.target.value }))
                }
                helperText="Minimal 8 karakter."
                placeholder="••••••••"
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={tambahAkun} isLoading={memproses === 'tambah'} disabled={memproses !== null}>
                Simpan Akun
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setBukaFormTambah(false)
                  setForm(formAwal)
                }}
                disabled={memproses !== null}
              >
                Batal
              </Button>
            </div>
          </CardContent>
        </Card>
        </Section>
      )}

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
              <div className={KELAS_WADAH_TABEL_GULIR}>
                <table className="w-full min-w-[46rem] border-collapse text-left text-sm">
                  <thead>
                    <tr className="text-xs uppercase tracking-wide text-[var(--text-secondary)]">
                      <th className={`${KELAS_KEPALA_TABEL_MENEMPEL} py-2 pr-3 text-left`}>Pengguna</th>
                      <th className={`${KELAS_KEPALA_TABEL_MENEMPEL} py-2 pr-3 text-left`}>No. HP</th>
                      <th className={`${KELAS_KEPALA_TABEL_MENEMPEL} py-2 pr-3 text-left`}>Peran</th>
                      <th className={`${KELAS_KEPALA_TABEL_MENEMPEL} py-2 pr-3 text-left`}>Status</th>
                      <th className={`${KELAS_KEPALA_TABEL_MENEMPEL} py-2 pr-3 text-left`}>Tanggal Daftar</th>
                      <th className={`${KELAS_KEPALA_TABEL_MENEMPEL} py-2 text-left`}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>{daftarAdmin.map((akun) => barisAkun(akun, false))}</tbody>
                </table>
              </div>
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
              <div className={KELAS_WADAH_TABEL_GULIR}>
                <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
                  <thead>
                    <tr className="text-xs uppercase tracking-wide text-[var(--text-secondary)]">
                      <th className={`${KELAS_KEPALA_TABEL_MENEMPEL} py-2 pr-3 text-left`}>Pengguna</th>
                      <th className={`${KELAS_KEPALA_TABEL_MENEMPEL} py-2 pr-3 text-left`}>No. HP</th>
                      <th className={`${KELAS_KEPALA_TABEL_MENEMPEL} py-2 pr-3 text-left`}>Peran</th>
                      <th className={`${KELAS_KEPALA_TABEL_MENEMPEL} py-2 pr-3 text-left`}>Status</th>
                      <th className={`${KELAS_KEPALA_TABEL_MENEMPEL} py-2 pr-3 text-left`}>Pesanan</th>
                      <th className={`${KELAS_KEPALA_TABEL_MENEMPEL} py-2 pr-3 text-left`}>Tanggal Daftar</th>
                      <th className={`${KELAS_KEPALA_TABEL_MENEMPEL} py-2 text-left`}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>{daftarPelanggan.map((akun) => barisAkun(akun, true))}</tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
        </Section>
      )}
    </Page>
  )
}
