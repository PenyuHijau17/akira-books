'use client'

// src/components/admin/ModalCatatPenjualan.tsx
// Modal pop-up Form Catat Penjualan (Offline Booth CFD Klaten / Online).
// Mendukung banyak item dalam satu transaksi: tiap baris dapat memilih buku
// katalog atau judul manual (non-katalog), kuantitas, dan harga jual aktual.
// Hanya berisi formulir pencatatan; daftar Riwayat Penjualan berada di
// halaman Laporan Keuangan (/admin/laporan).
// GR-02/GR-03: otorisasi tetap di API; tidak memuat data modal/laba.

import { useEffect, useState } from 'react'
import { Button, Input, Modal, NoticeBox } from '@/components/ui'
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
  tanggalPembelianWIB,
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

type BarisItem = {
  id: string
  modeManual: boolean
  bookId: string
  judulManual: string
  kuantitas: string
  hargaJual: string
}

const kunciBaru = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `offline-${Date.now()}-${Math.random().toString(36).slice(2)}`

function barisKosong(): BarisItem {
  return {
    id: kunciBaru(),
    modeManual: false,
    bookId: '',
    judulManual: '',
    kuantitas: '1',
    hargaJual: '',
  }
}

export function ModalCatatPenjualan({ terbuka, onTutup, onBerhasil }: Props) {
  const [daftarBuku, setDaftarBuku] = useState<BukuFormPenjualan[]>([])
  const [memuatBuku, setMemuatBuku] = useState(false)
  const [saluran, setSaluran] = useState<SaluranPenjualan>('OFFLINE')
  const [items, setItems] = useState<BarisItem[]>(() => [barisKosong()])
  const [tanggalPembelian, setTanggalPembelian] = useState(() => tanggalPembelianWIB())
  const [pembeli, setPembeli] = useState<PembeliRingkas | null>(null)
  const [pakaiDiskon, setPakaiDiskon] = useState(false)
  const [diskonNilai, setDiskonNilai] = useState('0')
  const [idempotencyKey, setIdempotencyKey] = useState('')
  const [sedangMemproses, setSedangMemproses] = useState(false)

  const cariBuku = (id: string) => daftarBuku.find((b) => b.id === id) ?? null

  function ubahBaris(id: string, patch: Partial<BarisItem>) {
    setItems((sebelum) =>
      sebelum.map((baris) => (baris.id === id ? { ...baris, ...patch } : baris))
    )
  }

  function tambahBaris() {
    setItems((sebelum) => [...sebelum, barisKosong()])
  }

  function hapusBaris(id: string) {
    setItems((sebelum) => {
      if (sebelum.length <= 1) return sebelum
      return sebelum.filter((baris) => baris.id !== id)
    })
  }

  // Subtotal gabungan seluruh baris item.
  const subtotalPratinjau = items.reduce((jumlah, baris) => {
    const buku = cariBuku(baris.bookId)
    const harga = Number(
      baris.hargaJual || (baris.modeManual ? 0 : hargaAwalPenjualan(buku) || 0) || 0
    )
    const qty = Math.max(1, Number(baris.kuantitas || 1))
    return jumlah + harga * qty
  }, 0)
  const pratinjauDiskon = hitungDiskonTransaksi(
    subtotalPratinjau,
    pakaiDiskon ? 'NOMINAL' : null,
    Number(diskonNilai || 0)
  )

  // Muat daftar buku katalog yang tersedia setiap modal dibuka.
  useEffect(() => {
    if (!terbuka) return
    let aktif = true
    setMemuatBuku(true)
    setTanggalPembelian(tanggalPembelianWIB())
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
          tampilkanToastGlobal({
            variant: 'error',
            teks: error instanceof Error ? error.message : 'Gagal memuat daftar buku',
          })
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
    if (!tanggalPembelian) {
      tampilkanToastGlobal({
        variant: 'error',
        teks: 'Tanggal pembelian wajib diisi',
      })
      return
    }
    const hargaPerBaris: number[] = []
    for (let i = 0; i < items.length; i++) {
      const baris = items[i]
      const nomor = i + 1
      const kuantitas = Number(baris.kuantitas)
      if (!Number.isInteger(kuantitas) || kuantitas < 1) {
        tampilkanToastGlobal({
          variant: 'error',
          teks: `Item #${nomor}: kuantitas harus bilangan bulat minimal 1`,
        })
        return
      }
      let harga: number
      if (baris.modeManual) {
        if (baris.judulManual.trim().length < 2) {
          tampilkanToastGlobal({
            variant: 'error',
            teks: `Item #${nomor}: judul buku manual wajib diisi minimal 2 karakter`,
          })
          return
        }
        harga = Number(baris.hargaJual)
      } else {
        const buku = cariBuku(baris.bookId)
        if (!buku) {
          tampilkanToastGlobal({
            variant: 'error',
            teks: `Item #${nomor}: pilih judul buku terlebih dahulu`,
          })
          return
        }
        harga =
          String(baris.hargaJual).trim() === ''
            ? Number(hargaAwalPenjualan(buku) || 0)
            : Number(baris.hargaJual)
      }
      if (!Number.isFinite(harga) || !Number.isInteger(harga) || harga <= 0) {
        tampilkanToastGlobal({
          variant: 'error',
          teks: `Item #${nomor}: harga jual aktual per unit harus bilangan bulat lebih dari 0`,
        })
        return
      }
      hargaPerBaris.push(harga)
    }

    setSedangMemproses(true)
    try {
      const itemsPayload = items.map((baris, indeks) => {
        if (baris.modeManual) {
          return {
            bookId: '',
            manualTitle: baris.judulManual.trim(),
            quantity: Number(baris.kuantitas),
            actualSellingPrice: hargaPerBaris[indeks],
          }
        }
        return {
          bookId: baris.bookId,
          quantity: Number(baris.kuantitas),
          actualSellingPrice: hargaPerBaris[indeks],
        }
      })

      const res = await fetch('/api/admin/penjualan-offline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: idempotencyKey || kunciBaru(),
          saluran,
          soldAt: tanggalPembelian,
          buyerUserId: pembeli?.id || null,
          diskonTipe: pakaiDiskon ? 'NOMINAL' : null,
          diskonNilai: pakaiDiskon ? Number(diskonNilai || 0) : 0,
          items: itemsPayload,
        }),
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Penjualan gagal dicatat')
      const teks = isi.pesan || 'Penjualan berhasil dicatat.'
      // Sukses: reset form, segarkan laporan/riwayat, tampilkan toast global,
      // lalu tutup modal otomatis. Pesan sukses tidak lagi di dalam modal.
      setSaluran('OFFLINE')
      setItems([barisKosong()])
      setTanggalPembelian(tanggalPembelianWIB())
      setPembeli(null)
      setPakaiDiskon(false)
      setDiskonNilai('0')
      setIdempotencyKey(kunciBaru())
      beritahuPenjualanBerubah()
      tampilkanToastGlobal({ variant: 'success', teks, durasiMs: 3500 })
      onBerhasil?.(teks)
      onTutup()
    } catch (error: unknown) {
      tampilkanToastGlobal({
        variant: 'error',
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
      size="xl"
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

        {items.map((baris, indeks) => {
          const bukuTerpilih = cariBuku(baris.bookId)
          const nomor = indeks + 1
          // Sembunyikan buku yang sudah dipilih pada baris lain agar tidak duplikat.
          const daftarUntukBaris = daftarBuku.filter(
            (buku) =>
              buku.id === baris.bookId ||
              !items.some(
                (lain) =>
                  lain.id !== baris.id && !lain.modeManual && lain.bookId === buku.id
              )
          )
          return (
            <div
              key={baris.id}
              className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Item #{nomor}
                </p>
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => hapusBaris(baris.id)}
                    aria-label={`Hapus item #${nomor}`}
                    className="rounded-md border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--status-danger-text)] transition hover:opacity-90"
                  >
                    Hapus
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={!baris.modeManual}
                  onClick={() =>
                    ubahBaris(baris.id, {
                      modeManual: false,
                      judulManual: '',
                      hargaJual: '',
                    })
                  }
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    !baris.modeManual
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  Buku Katalog
                </button>
                <button
                  type="button"
                  aria-pressed={baris.modeManual}
                  onClick={() =>
                    ubahBaris(baris.id, { modeManual: true, bookId: '', hargaJual: '' })
                  }
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    baris.modeManual
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  Judul Manual (non-katalog)
                </button>
              </div>

              {baris.modeManual ? (
                <>
                  <Input
                    type="text"
                    label="Judul buku manual"
                    placeholder="Mis. Buku catatan komunitas"
                    helperText="Tidak mengurangi stok katalog; hanya dicatat sebagai pemasukan."
                    value={baris.judulManual}
                    onChange={(e) => ubahBaris(baris.id, { judulManual: e.target.value })}
                  />
                  <NoticeBox variant="muted" style={{ fontSize: '0.85rem' }}>
                    Judul di luar katalog tidak memiliki modal, sehingga tidak dihitung dalam laba.
                  </NoticeBox>
                </>
              ) : (
                <>
                  <PilihBukuCombobox
                    daftarBuku={daftarUntukBaris}
                    value={baris.bookId}
                    onChange={(id) => {
                      const buku = cariBuku(id)
                      ubahBaris(baris.id, {
                        bookId: id,
                        hargaJual: id ? String(hargaAwalPenjualan(buku) || '') : '',
                      })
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

              <div
                style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}
              >
                <Input
                  type="number"
                  min={1}
                  label="Kuantitas"
                  value={baris.kuantitas}
                  onChange={(e) => ubahBaris(baris.id, { kuantitas: e.target.value })}
                />
                <Input
                  type="number"
                  min={1}
                  label="Harga jual aktual per unit"
                  helperText={
                    baris.modeManual
                      ? 'Isi harga jual aktual untuk judul manual.'
                      : 'Terisi otomatis dari harga katalog; tidak dapat diubah.'
                  }
                  value={baris.hargaJual}
                  readOnly={!baris.modeManual}
                  onChange={(e) => ubahBaris(baris.id, { hargaJual: e.target.value })}
                  className={!baris.modeManual ? 'cursor-not-allowed opacity-75' : ''}
                />
              </div>
            </div>
          )
        })}

        <div>
          <Button
            type="button"
            variant="secondary"
            onClick={tambahBaris}
            className="px-3 py-2 text-xs"
          >
            + Tambah Buku
          </Button>
        </div>

        <Input
          type="date"
          label="Tanggal Pembelian"
          max={tanggalPembelianWIB()}
          value={tanggalPembelian}
          onChange={(e) => setTanggalPembelian(e.target.value)}
          helperText="Default hari ini (WIB). Pilih tanggal lebih awal untuk transaksi mundur."
        />
        <PilihPembeli value={pembeli} onChange={setPembeli} />

        <div style={{ display: 'grid', gap: '0.65rem' }}>
          <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={pakaiDiskon}
              onChange={(e) => {
                const aktif = e.target.checked
                setPakaiDiskon(aktif)
                if (!aktif) setDiskonNilai('0')
              }}
              className="h-4 w-4 cursor-pointer accent-[var(--accent-primary)]"
            />
            Berikan diskon transaksi
          </label>
          {pakaiDiskon && (
            <Input
              type="number"
              min={0}
              label="Nilai Diskon (Rp)"
              value={diskonNilai}
              onChange={(e) => setDiskonNilai(e.target.value)}
            />
          )}
        </div>
      </div>
    </Modal>
  )
}

export default ModalCatatPenjualan
