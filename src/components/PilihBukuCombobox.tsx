'use client'

// src/components/PilihBukuCombobox.tsx
// Combobox pencarian judul buku untuk Penjualan Offline (Tahap 14 lanjutan).
// Mengetik judul/kode langsung menyaring daftar; pilihan menampilkan sisa stok
// dan harga katalog. Data hanya memuat field publik (GR-03).

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  formatRupiahPenjualan,
  type BukuFormPenjualan,
} from '@/lib/penjualanOffline'
import { labelPersenDiskon } from '@/lib/diskon'

type Props = {
  daftarBuku: BukuFormPenjualan[]
  value: string
  onChange: (bookId: string) => void
  label?: string
  placeholder?: string
  helperText?: string
}

function teksHargaTampil(buku: BukuFormPenjualan): string {
  if (buku.nominalDiskon > 0) {
    const badge = labelPersenDiskon({
      hargaNormal: buku.hargaNormal,
      nominalDiskon: buku.nominalDiskon,
    })
    return `${formatRupiahPenjualan(buku.hargaNormal)} → ${formatRupiahPenjualan(
      buku.hargaFinal
    )}${badge ? ` · ${badge}` : ''}`
  }
  return formatRupiahPenjualan(buku.sellingPrice)
}

export function PilihBukuCombobox({
  daftarBuku,
  value,
  onChange,
  label = 'Judul buku (katalog)',
  placeholder = 'Ketik judul atau kode buku...',
  helperText,
}: Props) {
  const [terbuka, setTerbuka] = useState(false)
  const [kueri, setKueri] = useState('')
  const [sorot, setSorot] = useState(0)
  const wadahRef = useRef<HTMLDivElement | null>(null)

  const bukuTerpilih = daftarBuku.find((b) => b.id === value) ?? null

  // Tutup daftar saat klik di luar komponen.
  useEffect(() => {
    function tangkapKlik(event: MouseEvent) {
      if (!wadahRef.current) return
      if (!wadahRef.current.contains(event.target as Node)) setTerbuka(false)
    }
    document.addEventListener('mousedown', tangkapKlik)
    return () => document.removeEventListener('mousedown', tangkapKlik)
  }, [])

  const hasil = useMemo(() => {
    const kunci = kueri.trim().toLowerCase()
    if (!kunci) return daftarBuku
    return daftarBuku.filter((buku) => {
      const judul = String(buku.title || '').toLowerCase()
      const kode = String(buku.code || '').toLowerCase()
      return judul.includes(kunci) || kode.includes(kunci)
    })
  }, [daftarBuku, kueri])

  useEffect(() => {
    if (sorot > hasil.length - 1) setSorot(0)
  }, [hasil.length, sorot])

  function pilih(buku: BukuFormPenjualan) {
    onChange(buku.id)
    setKueri('')
    setTerbuka(false)
  }

  function bukaDaftar() {
    setTerbuka(true)
    setSorot(0)
  }

  function tekanTombol(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!terbuka) {
        bukaDaftar()
        return
      }
      setSorot((n) => Math.min(hasil.length - 1, n + 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setSorot((n) => Math.max(0, n - 1))
    } else if (event.key === 'Enter') {
      if (terbuka && hasil[sorot]) {
        event.preventDefault()
        pilih(hasil[sorot])
      }
    } else if (event.key === 'Escape') {
      setTerbuka(false)
    }
  }

  return (
    <div className="relative space-y-1.5" ref={wadahRef}>
      {label && (
        <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
          {label}
        </label>
      )}

      {bukuTerpilih && !terbuka ? (
        <button
          type="button"
          onClick={() => {
            setKueri('')
            bukaDaftar()
          }}
          className="flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2 text-left text-sm text-[var(--text-primary)] shadow-sm transition-colors hover:border-[var(--accent-primary)]"
        >
          <span className="min-w-0">
            <span className="block truncate font-medium">{bukuTerpilih.title}</span>
            <span className="block text-[11px] text-[var(--text-muted)]">
              {bukuTerpilih.code ? `${bukuTerpilih.code} · ` : ''}
              sisa {bukuTerpilih.stokTersedia} eksemplar · {teksHargaTampil(bukuTerpilih)}
            </span>
          </span>
          <span className="shrink-0 text-xs text-[var(--accent-primary)]">Ganti</span>
        </button>
      ) : (
        <input
          type="text"
          role="combobox"
          aria-expanded={terbuka}
          aria-autocomplete="list"
          autoComplete="off"
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2 text-sm text-[var(--text-primary)] shadow-sm placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/25"
          placeholder={placeholder}
          value={kueri}
          onFocus={bukaDaftar}
          onChange={(e) => {
            setKueri(e.target.value)
            setTerbuka(true)
            setSorot(0)
          }}
          onKeyDown={tekanTombol}
        />
      )}

      {terbuka && (
        <div className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl">
          {hasil.length === 0 ? (
            <p className="px-3 py-3 text-xs text-[var(--text-muted)]">
              Tidak ada judul katalog yang cocok. Gunakan mode input manual untuk judul di luar
              katalog.
            </p>
          ) : (
            hasil.map((buku, indeks) => (
              <button
                key={buku.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pilih(buku)}
                className={`block w-full border-b border-[var(--border-subtle)] px-3 py-2 text-left last:border-b-0 ${
                  indeks === sorot ? 'bg-[var(--bg-elevated)]' : 'bg-transparent'
                } hover:bg-[var(--bg-elevated)]`}
              >
                <span className="block truncate text-sm font-medium text-[var(--text-primary)]">
                  {buku.title}
                </span>
                <span className="block text-[11px] text-[var(--text-muted)]">
                  {buku.code ? `${buku.code} · ` : ''}
                  sisa {buku.stokTersedia} eksemplar · {teksHargaTampil(buku)}
                </span>
              </button>
            ))
          )}
        </div>
      )}

      {helperText && <p className="text-xs text-[var(--text-secondary)]">{helperText}</p>}
    </div>
  )
}

export default PilihBukuCombobox
