'use client'

// src/components/admin/ModalCatatPenjualan.tsx
// Modal pop-up Form Catat Penjualan (Offline Booth CFD Klaten / Online).
// Hanya berisi formulir pencatatan; daftar Riwayat Penjualan berada di
// halaman Laporan Keuangan (/admin/laporan).
// GR-02/GR-03: otorisasi tetap di API; tidak memuat data modal/laba.

import { useEffect, useState } from 'react'
import { AlertBanner, Button, Input, Modal, NoticeBox } from '@/components/ui'
import { PilihBukuCombobox } from '@/components/PilihBukuCombobox'
import { PilihPembeli } from '@/components/admin/PilihPembeli'
import { hitungDiskonTransaksi } from '@/lib/diskon'
import {
  beritahuPenjualanBerubah,
} from '@/lib/modalPenjualanKlien'
import { tampilkanToastGlobal } from '@/lib/toastGlobal'
import {
  formatRupiahPenjualan as rupiah,
  hargaAwalPenjualan,
  saringBukuFormPenjualan,
  teksHargaKatalog,
  type BukuFormPenjualan,
  type PembeliRingkas,
  type SaluranPenjualan,
} from '@/lib/penjualanOffline'

type Props = {
  terbuka: boolean
  onTutup: () => void
  /** Dipanggil setelah penjualan berhasil dicatat (mis. untuk menyegarkan data). */
  onBerhasil?: (pesan: string) => void
}

const kunciBaru = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `offline-${Date.now()}-${Math.random().toString(36).slice(2)}`

export function ModalCatatPenjualan({ terbuka, onTutup, onBerhasil }: Props) {
  const [daftarBuku, setDaftarBuku] = useState<BukuFormPenjualan[]>([])
  const [memuatBuku, setMemuatBuku] = useState(false)
  const [galatMuat, setGalatMuat] = useState<string | null>(null)
  const [saluran, setSaluran] = useState<SaluranPenjualan>('OFFLINE')
  const [modeManual, setModeManual] = useState(false)
  const [bookId, setBookId] = useState('')
  const [judulManual, setJudulManual] = useState('')
  const [kuantitas, setKuantitas] = useState('1')
  const [hargaJual, setHargaJual] = useState('')
  const [catatan, setCatatan] = useState('')
  const [pembeli, setPembeli] = useState<PembeliRingkas | null>(null)
  const [diskonTipe, setDiskonTipe] = useState('')
  const [diskonNilai, setDiskonNilai] = useState('0')
  const [idempotencyKey, setIdempotencyKey] = useState('')
  const [sedangMemproses, setSedangMemproses] = useState(false)
  const [pesan, setPesan] = useState<{
    jenis: 'success' | 'error' | 'info'
    teks: string
  } | null>(null)

  const bukuTerpilih = daftarBuku.find((b) => b.id === bookId) ?? null
  const hargaSatuanPratinjau = Number(hargaJual || hargaAwalPenjualan(bukuTerpilih) || 0)
  const subtotalPratinjau = hargaSatuanPratinjau * Math.max(1, Number(kuantitas || 1))
  const pratinjauDiskon = hitungDiskonTransaksi(
    subtotalPratinjau,
    diskonTipe || null,
    Number(diskonNilai || 0)
  )

  // Muat daftar buku katalog yang tersedia setiap modal dibuka.
  useEffect(() => {
    setPesan(null)
    setGalatMuat(null)
    if (!terbuka) return
    let aktif = true
    setMemuatBuku(true)
    setIdempotencyKey((kunci) => kunci || kunciBaru())

    async function muatBuku() {
      try {
        const res = await fetch('/api/admin/penjualan-offline', { cache: 'no-store' })
        const isi = await res.json()
        if (!res.ok) throw new Error(isi?.error || 'Gagal memuat daftar buku')
        if (aktif) setDaftarBuku(saringBukuFormPenjualan(isi.daftarBuku))
      } catch (error: unknown) {
        if (aktif) {
          setDaftarBuku([])
          setGalatMuat(
            error instanceof Error ? error.message : 'Gagal memuat daftar buku'
          )
        }
      } finally {
        if (aktif) setMemuatBuku(false)
      }
    }

    muatBuku()
    return () => {
      aktif = false
    }
  }, [terbuka])

  async function catatPenjualan() {
    const buku = daftarBuku.find((b) => b.id === bookId)
    if (modeManual) {
      if (judulManual.trim().length < 2) {
        setPesan({
          jenis: 'error',
          teks: 'Judul buku manual wajib diisi minimal 2 karakter',
        })
        return
      }
      if (!Number(hargaJual || 0)) {
        setPesan({ jenis: 'error', teks: 'Harga jual aktual per unit wajib diisi' })
        return
      }
    } else if (!buku) {
      setPesan({ jenis: 'error', teks: 'Pilih judul buku terlebih dahulu' })
      return
    }
    setSedangMemproses(true)
    setPesan(null)
    try {
      const res = await fetch('/api/admin/penjualan-offline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: idempotencyKey || kunciBaru(),
          saluran,
          catatan,
          buyerUserId: pembeli?.id || null,
          diskonTipe: diskonTipe || null,
          diskonNilai: diskonTipe ? Number(diskonNilai || 0) : 0,
          items: [
            modeManual
              ? {
                  bookId: '',
                  manualTitle: judulManual.trim(),
                  quantity: Number(kuantitas),
                  actualSellingPrice: Number(hargaJual || 0),
                }
              : {
                  bookId,
                  quantity: Number(kuantitas),
                  actualSellingPrice: Number(hargaJual || hargaAwalPenjualan(buku!)),
                },
          ],
        }),
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Penjualan gagal dicatat')
      const teks = isi.pesan || 'Penjualan berhasil dicatat.'
      // Sukses: reset form, segarkan laporan/riwayat, tampilkan toast global,
      // lalu tutup modal otomatis. Pesan sukses tidak lagi di dalam modal.
      setPesan(null)
      setSaluran('OFFLINE')
      setModeManual(false)
      setBookId('')
      setJudulManual('')
      setKuantitas('1')
      setHargaJual('')
      setCatatan('')
      setPembeli(null)
      setDiskonTipe('')
      setDiskonNilai('0')
      setIdempotencyKey(kunciBaru())
      beritahuPenjualanBerubah()
      tampilkanToastGlobal({ variant: 'success', teks, durasiMs: 3500 })
      onBerhasil?.(teks)
      onTutup()
    } catch (error: unknown) {
      setPesan({
        jenis: 'error',
        teks: error instanceof Error ? error.message : 'Penjualan gagal dicatat',
      })
    } finally {
      setSedangMemproses(false)
    }
  }

  return (
    <Modal
      open={terbuka}
      onOpenChange={(buka) => {
        if (!buka) onTutup()
      }}
      title="Catat Penjualan"
      size="lg"
      footer={
        /* Footer berada di luar area gulir modal (sticky bottom): ringkasan
           Subtotal & Total dibayar selalu terlihat bersama tombol aksi. */
        <div className="w-full space-y-3">
          <div
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2.5 text-sm"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">
              <span>Subtotal</span>
              <span className="tabular-nums">{rupiah(subtotalPratinjau)}</span>
            </div>
            {pratinjauDiskon.nominalDiskon > 0 && (
              <div className="mt-0.5 flex items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">
                <span>Diskon</span>
                <span className="tabular-nums">
                  -{rupiah(pratinjauDiskon.nominalDiskon)}
                </span>
              </div>
            )}
            <div className="mt-1.5 flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-1.5 font-semibold text-[var(--text-primary)]">
              <span>Total dibayar</span>
              <span className="tabular-nums">{rupiah(pratinjauDiskon.totalAkhir)}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onTutup}
              className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-elevated-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              Tutup
            </button>
            <Button onClick={catatPenjualan} isLoading={sedangMemproses}>
              Simpan Penjualan
            </Button>
          </div>
        </div>
      }
    >
      <div style={{ display: 'grid', gap: '0.65rem' }}>
        {pesan && (
          <AlertBanner type={pesan.jenis} title="Informasi" description={pesan.teks} />
        )}
        {galatMuat && (
          <AlertBanner
            type="error"
            title="Daftar buku belum tersedia"
            description={galatMuat}
          />
        )}

        <Input
          as="select"
          label="Saluran"
          value={saluran}
          onChange={(e) => {
            const nilai = e.target.value
            setSaluran(nilai === 'ONLINE' ? 'ONLINE' : 'OFFLINE')
          }}
          options={[
            { value: 'OFFLINE', label: 'Offline (Booth CFD Klaten)' },
            { value: 'ONLINE', label: 'Online' },
          ]}
        />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setModeManual(false)
              setJudulManual('')
            }}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              !modeManual
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
            }`}
          >
            Buku Katalog
          </button>
          <button
            type="button"
            onClick={() => {
              setModeManual(true)
              setBookId('')
              setHargaJual('')
            }}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              modeManual
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
            }`}
          >
            Judul Manual (non-katalog)
          </button>
        </div>

        {modeManual ? (
          <>
            <Input
              type="text"
              label="Judul buku manual"
              placeholder="Mis. Buku catatan komunitas"
              helperText="Tidak mengurangi stok katalog; hanya dicatat sebagai pemasukan."
              value={judulManual}
              onChange={(e) => setJudulManual(e.target.value)}
            />
            <NoticeBox variant="muted" style={{ fontSize: '0.85rem' }}>
              Judul di luar katalog tidak memiliki modal, sehingga tidak dihitung dalam laba.
            </NoticeBox>
          </>
        ) : (
          <>
            <PilihBukuCombobox
              daftarBuku={daftarBuku}
              value={bookId}
              onChange={(id) => {
                setBookId(id)
                setHargaJual(hargaAwalPenjualan(daftarBuku.find((b) => b.id === id)))
              }}
              helperText={
                memuatBuku
                  ? 'Memuat daftar buku...'
                  : daftarBuku.length
                    ? 'Ketik judul atau kode untuk menyaring daftar.'
                    : 'Tidak ada buku dengan stok tersedia. Gunakan mode judul manual.'
              }
            />
            {bukuTerpilih && (
              <NoticeBox variant="muted" style={{ fontSize: '0.85rem' }}>
                {teksHargaKatalog(bukuTerpilih)}
              </NoticeBox>
            )}
          </>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
          <Input
            type="number"
            min={1}
            label="Kuantitas"
            value={kuantitas}
            onChange={(e) => setKuantitas(e.target.value)}
          />
          <Input
            type="number"
            min={1}
            label="Harga jual aktual per unit"
            helperText="Diisi otomatis dari katalog; boleh diubah"
            value={hargaJual}
            onChange={(e) => setHargaJual(e.target.value)}
          />
        </div>
        <Input
          type="text"
          label="Catatan (opsional)"
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
        />
        <PilihPembeli value={pembeli} onChange={setPembeli} />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
          <Input
            as="select"
            label="Diskon Transaksi"
            value={diskonTipe}
            onChange={(e) => setDiskonTipe(e.target.value)}
            options={[
              { value: '', label: 'Tanpa diskon' },
              { value: 'NOMINAL', label: 'Nominal (Rp)' },
            ]}
          />
          <Input
            type="number"
            min={0}
            label="Nilai Diskon (Rp)"
            value={diskonNilai}
            onChange={(e) => setDiskonNilai(e.target.value)}
            disabled={!diskonTipe}
          />
        </div>
      </div>
    </Modal>
  )
}

export default ModalCatatPenjualan
