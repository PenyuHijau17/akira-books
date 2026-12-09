'use client'

// src/app/admin/buku/AdminBukuKlien.tsx
// Kelola buku untuk Admin Biasa/Utama. GR-02: peran diambil dari sesi server (/api/auth).
// GR-03: costPrice hanya dirender/diproses untuk Admin Utama.
// Formulir tambah/edit kini memakai BookFormModal terpusat (mode tambah & edit).

import { useCallback, useEffect, useState } from 'react'
import { BookFormModal, type BukuModalData, type ModeFormBuku } from '@/components/admin/BookFormModal'
import {
  KOLOM_TABEL_BUKU_ADMIN,
  TEKS_TANPA_SAMPUL,
  labelStatusBuku,
  sumberSampulBuku,
  varianStatusBuku,
} from '@/lib/bukuTampilan'
import { daftarNamaUnik } from '@/lib/namaBuku'
import {
  KELAS_KEPALA_TABEL_MENEMPEL,
  KELAS_WADAH_TABEL_GULIR,
} from '@/lib/tabelAdmin'
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  NoticeBox,
  Page,
  PageHeader,
  Section,
} from '@/components/ui'

type Peran = 'PENGUNGGUNG' | 'CUSTOMER' | 'ADMIN_BIASA' | 'ADMIN_UTAMA'

type Kategori = { id: string; name: string }

type Buku = {
  id: string
  code: string
  title: string
  author: string
  publisher: string
  publishYear: number
  imageUrl: string | null
  coverUrl?: string | null
  description: string | null
  sellingPrice: number
  costPrice?: number
  stockTotal: number
  status: string
  categoryId: string
}

const rupiah = (nilai: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(nilai || 0)

export default function AdminBukuKlien() {
  const [peran, setPeran] = useState<Peran | null>(null)
  const [daftar, setDaftar] = useState<Buku[]>([])
  const [kategori, setKategori] = useState<Kategori[]>([])
  const [daftarPenulis, setDaftarPenulis] = useState<string[]>([])
  const [daftarPenerbit, setDaftarPenerbit] = useState<string[]>([])
  const [memuat, setMemuat] = useState(true)
  const [memproses, setMemproses] = useState(false)
  const [pesan, setPesan] = useState<{ teks: string; sukses: boolean } | null>(null)

  // Status modal formulir buku (tambah/edit).
  const [modalTerbuka, setModalTerbuka] = useState(false)
  const [modalMode, setModalMode] = useState<ModeFormBuku>('tambah')
  const [bukuModal, setBukuModal] = useState<BukuModalData | null>(null)

  const muat = useCallback(async () => {
    setMemuat(true)
    try {
      const [resAuth, resBuku, resKategori] = await Promise.all([
        fetch('/api/auth', { cache: 'no-store' }),
        fetch('/api/admin/buku', { cache: 'no-store' }),
        fetch('/api/admin/kategori', { cache: 'no-store' }),
      ])
      const auth = await resAuth.json()
      setPeran((auth?.user?.role as Peran) ?? null)
      if (!resBuku.ok) throw new Error('Gagal memuat daftar buku')
      const hasil = await resBuku.json()
      setDaftar((hasil.books ?? []) as Buku[])
      setDaftarPenulis(daftarNamaUnik(hasil.penulis ?? []))
      setDaftarPenerbit(daftarNamaUnik(hasil.penerbit ?? []))
      if (resKategori.ok) {
        const dataKategori = await resKategori.json()
        setKategori((dataKategori?.categories ?? []) as Kategori[])
      }
      setPesan(null)
    } catch (error: any) {
      setPesan({ teks: String(error?.message || 'Gagal memuat buku'), sukses: false })
    } finally {
      setMemuat(false)
    }
  }, [])

  useEffect(() => {
    muat()
  }, [muat])

  const adalahAdminUtama = peran === 'ADMIN_UTAMA'

  /** Buka modal dalam mode Tambah Buku Baru. */
  function bukaTambah() {
    setBukuModal(null)
    setModalMode('tambah')
    setModalTerbuka(true)
  }

  /** Buka modal dalam mode Edit Buku dengan data baris terpilih. */
  function bukaEdit(buku: Buku) {
    setBukuModal(buku)
    setModalMode('edit')
    setModalTerbuka(true)
  }

  function tutupModal() {
    setModalTerbuka(false)
    setBukuModal(null)
  }

  /** Setelah simpan sukses: muat ulang daftar lalu tutup modal. */
  async function sudahSimpan(_buku: unknown, mode: ModeFormBuku) {
    await muat()
    setPesan({
      teks: mode === 'tambah' ? 'Buku baru berhasil ditambahkan.' : 'Perubahan buku berhasil disimpan.',
      sukses: true,
    })
  }

  async function nonaktifkan(buku: Buku) {
    setMemproses(true)
    try {
      const res = await fetch(`/api/admin/buku/${buku.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hanyaNonaktifkan: true, alasan: 'Dinonaktifkan dari panel admin' }),
      })
      const hasil = await res.json()
      if (!res.ok) throw new Error(hasil?.error || 'Gagal menonaktifkan buku')
      await muat()
      setPesan({ teks: 'Buku berhasil dinonaktifkan.', sukses: true })
    } catch (error: any) {
      setPesan({ teks: String(error?.message || 'Gagal menonaktifkan buku'), sukses: false })
    } finally {
      setMemproses(false)
    }
  }

  async function hapusPermanen(buku: Buku) {
    if (!window.confirm(`Yakin menghapus permanen buku "${buku.title}"?`)) return
    setMemproses(true)
    try {
      const res = await fetch(`/api/admin/buku/${buku.id}`, { method: 'DELETE' })
      const hasil = await res.json()
      if (!res.ok) throw new Error(hasil?.error || 'Gagal menghapus buku')
      await muat()
      setPesan({ teks: 'Buku berhasil dihapus permanen.', sukses: true })
    } catch (error: any) {
      setPesan({ teks: String(error?.message || 'Gagal menghapus buku'), sukses: false })
    } finally {
      setMemproses(false)
    }
  }

  return (
    <Page>
      <PageHeader
        title="Pengelolaan Buku"
        subtitle="Kelola judul, kategori, stok, dan sampul. Data modal hanya tersedia untuk Admin Utama."
        badge={
          <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--accent-primary)]">
            Panel Admin
          </span>
        }
        actions={
          <Button onClick={bukaTambah} disabled={memproses}>
            + Tambah Buku Baru
          </Button>
        }
      />

      {pesan && (
        <Section>
          <AlertBanner type={pesan.sukses ? 'success' : 'error'}>{pesan.teks}</AlertBanner>
        </Section>
      )}

      <Section>
        <Card>
          <CardHeader>
            <div className="flex w-full flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg text-[var(--text-primary)]">Daftar Buku</h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {memuat ? 'Memuat judul…' : `${daftar.length} judul tercatat`}
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {memuat && (
              <p className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-6 text-center text-sm text-[var(--text-secondary)]">
                Sedang memuat daftar buku…
              </p>
            )}
            {!memuat && daftar.length === 0 && (
              <NoticeBox variant="muted" className="text-center">
                Belum ada buku. Gunakan tombol + Tambah Buku Baru di atas untuk menambah judul pertama.
              </NoticeBox>
            )}
            {!memuat && daftar.length > 0 && (
              // Kontainer menggulir sendiri agar kepala tabel tetap menempel
              // (sticky) saat daftar buku panjang, dengan latar solid sesuai tema.
              <div className={KELAS_WADAH_TABEL_GULIR}>
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr>
                      {KOLOM_TABEL_BUKU_ADMIN.map((header) => (
                        <th
                          key={header}
                          scope="col"
                          className={`${KELAS_KEPALA_TABEL_MENEMPEL} px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]`}
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {daftar.map((buku) => (
                      <tr
                        key={buku.id}
                        className="border-b border-[var(--border-subtle)] transition-colors last:border-0 hover:bg-[var(--bg-page)]"
                      >
                        <td className="px-3 py-3">
                          <Badge variant="neutral">{buku.code}</Badge>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-3">
                            {sumberSampulBuku(buku) ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={sumberSampulBuku(buku)}
                                alt={`Sampul ${buku.title}`}
                                className="h-14 w-10 shrink-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] object-cover"
                              />
                            ) : (
                              <div
                                role="img"
                                aria-label={`${TEKS_TANPA_SAMPUL}: ${buku.title}`}
                                className="flex h-14 w-10 shrink-0 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--accent-primary)]"
                              >
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.5"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  className="h-6 w-6 opacity-60"
                                  aria-hidden="true"
                                >
                                  <path d="M12 5.5C10.5 4.4 8.7 4 6 4H4v15h2c2.7 0 4.5.4 6 1.5 1.5-1.1 3.3-1.5 6-1.5h2V4h-2c-2.7 0-4.5.4-6 1.5Z" />
                                  <path d="M12 5.5v15" />
                                </svg>
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-[var(--text-primary)]">{buku.title}</p>
                              <p className="text-xs text-[var(--text-secondary)]">{buku.author}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-[var(--text-secondary)]">
                          {kategori.find((item) => item.id === buku.categoryId)?.name ?? '—'}
                        </td>
                        <td className="px-3 py-3 text-[var(--text-secondary)]">{rupiah(buku.sellingPrice)}</td>
                        <td className="px-3 py-3 text-[var(--text-secondary)]">{buku.stockTotal}</td>
                        <td className="px-3 py-3">
                          <Badge variant={varianStatusBuku(buku.status, buku.stockTotal)}>
                            {labelStatusBuku(buku.status, buku.stockTotal)}
                          </Badge>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap gap-2">
                            <Button variant="secondary" onClick={() => bukaEdit(buku)} disabled={memproses}>
                              Edit
                            </Button>
                            {buku.status !== 'NONAKTIF' && (
                              <Button variant="secondary" onClick={() => nonaktifkan(buku)} disabled={memproses}>
                                Nonaktifkan
                              </Button>
                            )}
                            {adalahAdminUtama && (
                              <Button variant="danger" onClick={() => hapusPermanen(buku)} disabled={memproses}>
                                Hapus
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </Section>

      <BookFormModal
        open={modalTerbuka}
        mode={modalMode}
        peran={peran}
        buku={bukuModal}
        kategoriAwal={kategori}
        penulisAwal={daftarPenulis}
        penerbitAwal={daftarPenerbit}
        onClose={tutupModal}
        onSaved={sudahSimpan}
      />
    </Page>
  )
}
