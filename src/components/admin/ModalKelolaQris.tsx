'use client'

// src/components/admin/ModalKelolaQris.tsx
// Modal Kelola QRIS Toko — khusus Admin Utama (FR-PAY-001).
//
// Isi: QRIS aktif, form ganti QRIS (tanpa OTP), dan riwayat ringkas.
// Verifikasi OTP dihapus atas keputusan pemilik proyek; yang tetap wajib:
// sesi Admin Utama (divalidasi server), kata sandi Admin Utama, dan konfirmasi
// mengetik "YA". Route /admin/qris dipertahankan sebagai fallback URL.
//
// 100% Bahasa Indonesia, komponen @/components/ui, aman untuk mode gelap/cerah.
// GR-03: tidak ada data modal/laba pada modal ini.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertBanner, Badge, Button, Input, Modal, NoticeBox } from '@/components/ui'
import { BATAS_RIWAYAT_QRIS, batasiRiwayatQris } from '@/lib/riwayatQris'

type QrisRingkas = {
  id: string
  imageUrl: string
  keterangan: string | null
  uploadedById: string
  replacedAt: string | null
  createdAt: string
}

type DataQris = {
  aktif: QrisRingkas | null
  riwayat: QrisRingkas[]
  jumlahPesananAktif: number
  peringatan: string | null
}

export type ModalKelolaQrisProps = {
  terbuka: boolean
  onTutup: () => void
  /** Dipanggil setelah QRIS berhasil diganti (mis. untuk menyegarkan badge hub). */
  onBerhasil?: () => void
}

const tanggalLengkap = (nilai: string) =>
  new Date(nilai).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'long',
    timeStyle: 'short',
  })

const KELAS_KARTU =
  'rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-4'

export function ModalKelolaQris({ terbuka, onTutup, onBerhasil }: ModalKelolaQrisProps) {
  const [data, setData] = useState<DataQris | null>(null)
  const [berkas, setBerkas] = useState<File | null>(null)
  const [konfirmasi, setKonfirmasi] = useState('')
  const [kataSandi, setKataSandi] = useState('')
  const [keterangan, setKeterangan] = useState('')
  const [pesan, setPesan] = useState<{ jenis: 'success' | 'error' | 'info'; teks: string } | null>(
    null
  )
  const [sedangMemuat, setSedangMemuat] = useState(false)
  const [sedangMenyimpan, setSedangMenyimpan] = useState(false)
  const [tampilkanKonfirmasi, setTampilkanKonfirmasi] = useState(false)
  const [versiInput, setVersiInput] = useState(0)

  const muat = useCallback(async () => {
    await Promise.resolve()
    setSedangMemuat(true)
    try {
      const res = await fetch('/api/admin/qris', { cache: 'no-store' })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Gagal memuat QRIS')
      setData(isi as DataQris)
    } catch (error) {
      setPesan({
        jenis: 'error',
        teks: error instanceof Error ? error.message : 'Gagal memuat QRIS',
      })
    } finally {
      setSedangMemuat(false)
    }
  }, [])

  // Muat QRIS setiap modal dibuka. Fungsi async didefinisikan di dalam effect
  // agar semua setState terjadi setelah await (bukan sinkron di badan effect).
  useEffect(() => {
    if (!terbuka) return

    let aktif = true
    async function muatAwal() {
      await Promise.resolve()
      if (!aktif) return
      setPesan(null)
      setTampilkanKonfirmasi(false)
      setSedangMemuat(true)
      try {
        const res = await fetch('/api/admin/qris', { cache: 'no-store' })
        const isi = await res.json()
        if (!res.ok) throw new Error(isi?.error || 'Gagal memuat QRIS')
        if (aktif) setData(isi as DataQris)
      } catch (error) {
        if (aktif) {
          setPesan({
            jenis: 'error',
            teks: error instanceof Error ? error.message : 'Gagal memuat QRIS',
          })
        }
      } finally {
        if (aktif) setSedangMemuat(false)
      }
    }

    void muatAwal()

    return () => {
      aktif = false
    }
  }, [terbuka])

  const riwayatTampil = useMemo(() => batasiRiwayatQris(data?.riwayat ?? []), [data?.riwayat])

  function resetFormulir() {
    setBerkas(null)
    setKonfirmasi('')
    setKataSandi('')
    setKeterangan('')
    setTampilkanKonfirmasi(false)
    setVersiInput((n) => n + 1)
  }

  function periksaSebelumSimpan() {
    setPesan(null)
    if (!berkas) {
      setPesan({ jenis: 'error', teks: 'Pilih gambar QRIS terlebih dahulu' })
      return
    }
    if (!kataSandi.trim()) {
      setPesan({ jenis: 'error', teks: 'Kata sandi Admin Utama wajib diisi' })
      return
    }
    if (konfirmasi.trim().toUpperCase() !== 'YA') {
      setPesan({ jenis: 'error', teks: 'Ketik "YA" untuk mengonfirmasi penggantian QRIS' })
      return
    }
    setTampilkanKonfirmasi(true)
  }

  async function simpanQris() {
    if (!berkas) {
      setPesan({ jenis: 'error', teks: 'Pilih gambar QRIS terlebih dahulu' })
      return
    }
    setSedangMenyimpan(true)
    setPesan(null)
    try {
      const form = new FormData()
      form.append('file', berkas)
      form.append('konfirmasi', konfirmasi)
      form.append('password', kataSandi)
      form.append('keterangan', keterangan)

      const res = await fetch('/api/admin/qris', { method: 'POST', body: form })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Gagal menyimpan QRIS')

      setPesan({ jenis: 'success', teks: isi.pesan })
      resetFormulir()
      await muat()
      onBerhasil?.()
    } catch (error) {
      setPesan({
        jenis: 'error',
        teks: error instanceof Error ? error.message : 'Gagal menyimpan QRIS',
      })
    } finally {
      setSedangMenyimpan(false)
    }
  }

  return (
    <Modal
      open={terbuka}
      onOpenChange={(buka) => {
        if (!buka) onTutup()
      }}
      title="Kelola QRIS Toko"
      size="xl"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onTutup}>
            Tutup
          </Button>
          <Button
            type="button"
            onClick={periksaSebelumSimpan}
            isLoading={sedangMenyimpan}
            loadingText="Menyimpan QRIS…"
            disabled={!berkas}
          >
            Periksa &amp; Simpan QRIS
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <NoticeBox variant="muted">
          Hanya Admin Utama yang dapat mengganti QRIS. Wajib kata sandi Admin Utama dan mengetik
          &ldquo;YA&rdquo;. Riwayat QRIS menyimpan maksimal {BATAS_RIWAYAT_QRIS} entri terbaru.
        </NoticeBox>

        {pesan && (
          <AlertBanner
            type={pesan.jenis}
            title={pesan.jenis === 'error' ? 'Perhatian' : 'Informasi'}
            description={pesan.teks}
            onClose={() => setPesan(null)}
          />
        )}

        {data?.peringatan && (
          <AlertBanner
            type="warning"
            title="Pesanan aktif terdampak"
            description={data.peringatan}
          />
        )}

        {sedangMemuat && !data ? (
          <p className="py-8 text-center text-sm text-[var(--text-secondary)]">
            Sedang memuat QRIS…
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {/* QRIS aktif */}
            <section className={KELAS_KARTU} aria-label="QRIS aktif">
              <div className="flex items-center justify-between gap-2">
                <h3 className="m-0 font-serif text-base font-semibold text-[var(--text-primary)]">
                  QRIS Aktif
                </h3>
                <Badge variant={data?.aktif ? 'success' : 'warning'}>
                  {data?.aktif ? 'Aktif' : 'Belum ada'}
                </Badge>
              </div>

              {data?.aktif ? (
                <div className="mt-3 space-y-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={data.aktif.imageUrl}
                    alt="QRIS toko yang sedang aktif"
                    className="mx-auto max-h-56 w-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] object-contain p-2"
                  />
                  <p className="text-xs text-[var(--text-secondary)]">
                    Diunggah: {tanggalLengkap(data.aktif.createdAt)} WIB
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Keterangan: {data.aktif.keterangan || '-'}
                  </p>
                </div>
              ) : (
                <NoticeBox variant="warning" className="mt-3">
                  Belum ada QRIS aktif. Unggah gambar QRIS toko pada formulir di samping.
                </NoticeBox>
              )}
            </section>

            {/* Form ganti QRIS */}
            <section className={KELAS_KARTU} aria-label="Ganti QRIS">
              <h3 className="m-0 font-serif text-base font-semibold text-[var(--text-primary)]">
                Ganti QRIS
              </h3>
              <div className="mt-3 grid gap-3">
                <Input
                  key={versiInput}
                  label="Gambar QRIS (JPG/PNG/WebP, maksimal 5 MB)"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setBerkas(e.target.files?.[0] ?? null)}
                />
                <Input
                  label="Keterangan (opsional)"
                  value={keterangan}
                  maxLength={200}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Misalnya: QRIS baru mulai 1 Desember"
                />
                <Input
                  label="Kata sandi Admin Utama"
                  type="password"
                  value={kataSandi}
                  onChange={(e) => setKataSandi(e.target.value)}
                  autoComplete="current-password"
                />
                <Input
                  label='Ketik "YA" untuk mengonfirmasi penggantian'
                  value={konfirmasi}
                  onChange={(e) => {
                    setKonfirmasi(e.target.value)
                    setTampilkanKonfirmasi(false)
                  }}
                  placeholder="YA"
                />
              </div>
            </section>
          </div>
        )}

        {tampilkanKonfirmasi && (
          <div className="rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4">
            <p className="text-sm font-semibold text-[var(--status-warning-text)]">
              Konfirmasi penggantian QRIS
            </p>
            <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">
              QRIS aktif akan diganti. QRIS lama tetap tersimpan sebagai riwayat dan pelanggan
              dengan pesanan aktif akan menerima notifikasi. Pastikan kata sandi dan konfirmasi
              sudah benar.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="danger"
                onClick={simpanQris}
                isLoading={sedangMenyimpan}
                loadingText="Menyimpan QRIS…"
              >
                Ya, Simpan QRIS
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setTampilkanKonfirmasi(false)}
                disabled={sedangMenyimpan}
              >
                Periksa Kembali
              </Button>
            </div>
          </div>
        )}

        {/* Riwayat QRIS ringkas */}
        <section className={KELAS_KARTU} aria-label="Riwayat QRIS">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="m-0 font-serif text-base font-semibold text-[var(--text-primary)]">
              Riwayat QRIS
            </h3>
            <span className="text-xs text-[var(--text-muted)]">
              Maksimal {BATAS_RIWAYAT_QRIS} entri terbaru
            </span>
          </div>

          {riwayatTampil.length ? (
            <ul className="mt-3 space-y-2.5">
              {riwayatTampil.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-3 border-b border-[var(--border-subtle)] pb-2.5 last:border-b-0 last:pb-0"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.imageUrl}
                    alt="QRIS lama"
                    className="h-14 w-14 shrink-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] object-contain p-1"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      Diunggah {tanggalLengkap(item.createdAt)} WIB
                    </p>
                    <p className="truncate text-xs text-[var(--text-secondary)]">
                      {item.keterangan || 'Tanpa keterangan'}
                    </p>
                    {item.replacedAt && (
                      <Badge variant="neutral">
                        Diganti {tanggalLengkap(item.replacedAt)} WIB
                      </Badge>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <NoticeBox variant="muted" className="mt-3">
              Belum ada riwayat penggantian QRIS.
            </NoticeBox>
          )}
        </section>
      </div>
    </Modal>
  )
}

export default ModalKelolaQris
