'use client'

// src/components/admin/PilihPembeli.tsx
// Pemilih pembeli opsional untuk Modal Catat Penjualan & Edit Transaksi.
// Mencari akun pengguna terdaftar lewat GET /api/admin/pembeli (khusus Admin).
// Boleh kosong: transaksi tercatat sebagai pembeli umum / tanpa akun.

import { useEffect, useState } from 'react'
import { Button, Input } from '@/components/ui'
import type { PembeliRingkas } from '@/lib/penjualanOffline'

type Props = {
  value: PembeliRingkas | null
  onChange: (pembeli: PembeliRingkas | null) => void
  label?: string
  helperText?: string
  disabled?: boolean
}

export function PilihPembeli({
  value,
  onChange,
  label = 'Pembeli (opsional)',
  helperText = 'Cari nama atau email pengguna terdaftar. Biarkan kosong untuk pembeli umum.',
  disabled = false,
}: Props) {
  const [cari, setCari] = useState('')
  const [daftar, setDaftar] = useState<PembeliRingkas[]>([])
  const [memuat, setMemuat] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const [terbuka, setTerbuka] = useState(false)

  useEffect(() => {
    if (disabled || !terbuka || value) return
    let aktif = true
    const timer = setTimeout(async () => {
      setMemuat(true)
      setGalat(null)
      try {
        const res = await fetch(
          `/api/admin/pembeli?cari=${encodeURIComponent(cari.trim())}`,
          { cache: 'no-store' }
        )
        const isi = await res.json()
        if (!res.ok) throw new Error(isi?.error || 'Gagal mencari pembeli')
        if (aktif) {
          setDaftar(
            Array.isArray(isi.daftar)
              ? (isi.daftar as PembeliRingkas[]).map((p) => ({
                  id: String(p.id),
                  name: String(p.name || 'Tanpa nama'),
                  email: String(p.email || ''),
                }))
              : []
          )
        }
      } catch (error: unknown) {
        if (aktif) {
          setDaftar([])
          setGalat(error instanceof Error ? error.message : 'Gagal mencari pembeli')
        }
      } finally {
        if (aktif) setMemuat(false)
      }
    }, 200)
    return () => {
      aktif = false
      clearTimeout(timer)
    }
  }, [cari, terbuka, disabled, value])

  if (value) {
    return (
      <div className="grid gap-1.5">
        <span className="text-xs font-semibold text-[var(--text-secondary)]">{label}</span>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {value.name}
            </p>
            <p className="truncate text-xs text-[var(--text-secondary)]">{value.email}</p>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <Button
              type="button"
              variant="secondary"
              disabled={disabled}
              className="px-2.5 py-1 text-xs"
              onClick={() => {
                onChange(null)
                setCari('')
                setTerbuka(true)
              }}
            >
              Ganti
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={disabled}
              className="px-2.5 py-1 text-xs"
              onClick={() => onChange(null)}
            >
              Kosongkan
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="grid gap-1.5">
      <Input
        type="text"
        label={label}
        value={cari}
        disabled={disabled}
        placeholder="Cari nama atau email pengguna terdaftar..."
        helperText={helperText}
        onChange={(e) => {
          setCari(e.target.value)
          setTerbuka(true)
        }}
        onFocus={() => setTerbuka(true)}
      />
      {terbuka && (
        <div
          role="listbox"
          aria-label="Daftar pembeli terdaftar"
          className="max-h-44 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
        >
          {memuat ? (
            <p className="px-2 py-1.5 text-xs text-[var(--text-secondary)]">
              Mencari pengguna terdaftar...
            </p>
          ) : galat ? (
            <p className="px-2 py-1.5 text-xs text-[var(--status-danger-text)]">{galat}</p>
          ) : daftar.length === 0 ? (
            <p className="px-2 py-1.5 text-xs text-[var(--text-secondary)]">
              Tidak ada pengguna aktif yang cocok. Biarkan kosong untuk pembeli umum.
            </p>
          ) : (
            daftar.map((p) => (
              <button
                key={p.id}
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => {
                  onChange(p)
                  setCari('')
                  setTerbuka(false)
                }}
                className="flex w-full cursor-pointer flex-col items-start rounded-md px-2 py-1.5 text-left transition hover:bg-[var(--bg-elevated)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
              >
                <span className="text-sm font-medium text-[var(--text-primary)]">{p.name}</span>
                <span className="text-xs text-[var(--text-secondary)]">{p.email}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}

export default PilihPembeli
