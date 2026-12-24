'use client'

// src/components/admin/ModalAkunPembeli.tsx
// Modal ringkas akun pembeli dari kartu Top Pembeli (/admin/laporan).
// Sumber data: GET /api/admin/pengguna/[id]/pembelian (DTO daftar putih,
// tanpa modal/laba — GR-03). Menampilkan identitas, peran, status akun,
// dan ringkasan pembelian.

import { useEffect, useState } from 'react'
import { Badge, Button, Modal, NoticeBox } from '@/components/ui'
import { labelPeranKelola } from '@/lib/kelolaPengguna'
import { formatRupiahPenjualan as rupiah } from '@/lib/penjualanOffline'

export type PembeliTopTampilan = {
  pembeliId: string
  nama: string
  email: string
  jumlahTransaksi: number
  totalUnit: number
  totalNominal: number
}

type DataAkunPembeli = {
  pengguna: {
    id: string
    nama: string
    email: string
    peran: string
    isActive: boolean
  }
  ringkasan: {
    totalTransaksi: number
    totalUnit: number
    totalPembelian: number
  }
}

type Props = {
  terbuka: boolean
  pembeli: PembeliTopTampilan | null
  onTutup: () => void
}

function labelPeranAman(peran: string): string {
  if (peran === 'CUSTOMER' || peran === 'ADMIN_BIASA' || peran === 'ADMIN_UTAMA') {
    return labelPeranKelola(peran)
  }
  return peran || 'Pengguna'
}

function varianPeran(peran: string): 'neutral' | 'info' | 'warning' {
  if (peran === 'ADMIN_UTAMA') return 'warning'
  if (peran === 'ADMIN_BIASA') return 'info'
  return 'neutral'
}

export function ModalAkunPembeli({ terbuka, pembeli, onTutup }: Props) {
  const [data, setData] = useState<DataAkunPembeli | null>(null)
  const [memuat, setMemuat] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const [percobaan, setPercobaan] = useState(0)
  const pembeliId = pembeli?.pembeliId ?? ''

  useEffect(() => {
    if (!terbuka || !pembeliId) {
      setData(null)
      setGalat(null)
      setMemuat(false)
      return
    }
    let aktif = true
    setMemuat(true)
    setGalat(null)
    setData(null)

    async function muat() {
      try {
        const res = await fetch(
          `/api/admin/pengguna/${encodeURIComponent(pembeliId)}/pembelian`,
          { cache: 'no-store' }
        )
        const isi = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(isi?.error || 'Gagal memuat data akun pembeli')
        if (aktif) setData(isi as DataAkunPembeli)
      } catch (error: unknown) {
        if (aktif) {
          setGalat(error instanceof Error ? error.message : 'Gagal memuat data akun pembeli')
        }
      } finally {
        if (aktif) setMemuat(false)
      }
    }

    void muat()
    return () => {
      aktif = false
    }
  }, [terbuka, pembeliId, percobaan])

  const pengguna = data?.pengguna ?? null
  const ringkasan = data?.ringkasan ?? (pembeli
    ? {
        totalTransaksi: pembeli.jumlahTransaksi,
        totalUnit: pembeli.totalUnit,
        totalPembelian: pembeli.totalNominal,
      }
    : null)
  const namaTampil = pengguna?.nama || pembeli?.nama || 'Pembeli'
  const emailTampil = pengguna?.email || pembeli?.email || '-'
  const inisial = namaTampil.trim().charAt(0).toUpperCase() || 'P'
  const peran = String(pengguna?.peran || '')
  const memuatInfo = memuat || (terbuka && Boolean(pembeliId) && !data && !galat)

  return (
    <Modal
      open={terbuka}
      onOpenChange={(buka) => {
        if (!buka) onTutup()
      }}
      title={pembeli ? `Akun Pembeli — ${namaTampil}` : 'Akun Pembeli'}
      size="md"
      footer={
        <Button variant="secondary" onClick={onTutup}>
          Tutup
        </Button>
      }
    >
      {pembeli && (
        <div className="grid gap-3">
          <div className="flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
            <span
              aria-hidden="true"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--accent-primary)] text-base font-bold text-[var(--accent-text)]"
            >
              {inisial}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                {namaTampil}
              </div>
              <div className="truncate text-xs text-[var(--text-secondary)]">
                {emailTampil}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {pengguna ? (
                  <>
                    <Badge
                      variant={varianPeran(peran)}
                      className="rounded-full px-2 py-0.5 text-[10px]"
                    >
                      {labelPeranAman(peran)}
                    </Badge>
                    <Badge
                      variant={pengguna.isActive ? 'success' : 'danger'}
                      className="rounded-full px-2 py-0.5 text-[10px]"
                    >
                      {pengguna.isActive ? 'Akun aktif' : 'Akun nonaktif'}
                    </Badge>
                  </>
                ) : (
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {memuatInfo ? 'Memuat info akun...' : 'Info peran belum tersedia'}
                  </span>
                )}
              </div>
            </div>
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

          {ringkasan && (
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-center">
                <div className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                  Transaksi
                </div>
                <div className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                  {ringkasan.totalTransaksi}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-center">
                <div className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                  Unit
                </div>
                <div className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                  {ringkasan.totalUnit}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-center">
                <div className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                  Total Pembelian
                </div>
                <div className="mt-0.5 text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                  {rupiah(ringkasan.totalPembelian)}
                </div>
              </div>
            </div>
          )}

          {memuatInfo && (
            <p className="m-0 text-center text-xs text-[var(--text-muted)]">
              Memuat ringkasan akun pembeli...
            </p>
          )}
        </div>
      )}
    </Modal>
  )
}

export default ModalAkunPembeli
