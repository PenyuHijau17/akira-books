'use client'

// src/components/katalog/PaginationKatalog.tsx
// Nomor halaman katalog di sisi kanan tombol Filter beranda.

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { rentangNomorHalaman } from '@/lib/pagination'

type Props = {
  halaman: number
  totalHalaman: number
  onPilih: (halaman: number) => void
  disabled?: boolean
  /** Label aksesibilitas navigasi; default untuk katalog beranda. */
  ariaLabel?: string
}

const KELAS_DASAR =
  'inline-flex h-8 min-w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border px-2 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-soft)]'

export function PaginationKatalog({
  halaman,
  totalHalaman,
  onPilih,
  disabled = false,
  ariaLabel = 'Navigasi halaman katalog',
}: Props) {
  if (totalHalaman <= 1) return null

  const aktif = Math.min(Math.max(1, halaman), totalHalaman)
  const nomor = rentangNomorHalaman(aktif, totalHalaman)

  return (
    <nav
      aria-label={ariaLabel}
      className="ml-auto flex shrink-0 flex-wrap items-center gap-1"
    >
      <button
        type="button"
        onClick={() => onPilih(aktif - 1)}
        disabled={disabled || aktif <= 1}
        aria-label="Halaman sebelumnya"
        title="Halaman sebelumnya"
        className={`${KELAS_DASAR} border-[var(--border-strong)]/60 bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-soft)] hover:text-[var(--accent-soft)] disabled:cursor-not-allowed disabled:opacity-40`}
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>

      {nomor.map((item, indeks) =>
        item === '...' ? (
          <span
            key={`elipsis-${indeks}`}
            aria-hidden="true"
            className="px-1 text-xs text-[var(--text-muted)]"
          >
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onPilih(item)}
            aria-label={`Halaman ${item}`}
            aria-current={item === aktif ? 'page' : undefined}
            disabled={disabled || item === aktif}
            className={
              item === aktif
                ? `${KELAS_DASAR} border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]`
                : `${KELAS_DASAR} border-[var(--border-strong)]/60 bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-soft)] hover:text-[var(--accent-soft)] disabled:cursor-not-allowed disabled:opacity-40`
            }
          >
            {item}
          </button>
        )
      )}

      <button
        type="button"
        onClick={() => onPilih(aktif + 1)}
        disabled={disabled || aktif >= totalHalaman}
        aria-label="Halaman berikutnya"
        title="Halaman berikutnya"
        className={`${KELAS_DASAR} border-[var(--border-strong)]/60 bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-soft)] hover:text-[var(--accent-soft)] disabled:cursor-not-allowed disabled:opacity-40`}
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  )
}

export default PaginationKatalog
