'use client'

// src/components/katalog/ModalFilterKatalog.tsx
// Pop-up filter katalog (kategori, penulis, penerbit, status, urutan) agar
// halaman beranda tetap ringkas dengan satu tombol Filter. Perubahan filter
// langsung diterapkan ke daftar buku; tombol Bersihkan mengembalikan default.

import { Button, Modal } from '@/components/ui'
import {
  STATUS_KATALOG_AKTIF,
  STATUS_KATALOG_NONAKTIF,
  STATUS_KATALOG_SEMUA,
} from '@/lib/katalogFilter'

export type FacetsKatalog = {
  kategori: Array<{ value: string; label: string }>
  penulis: string[]
  penerbit: string[]
}

export type JenisSortKatalog = 'terbaru' | 'harga_rendah' | 'harga_tinggi'

export type FilterKatalog = {
  kategori: string
  penulis: string
  penerbit: string
  status: string
  sort: JenisSortKatalog
  hanyaTandai: boolean
}

export const FILTER_KATALOG_BAWAAN: FilterKatalog = {
  kategori: '',
  penulis: '',
  penerbit: '',
  status: STATUS_KATALOG_SEMUA,
  sort: 'terbaru',
  hanyaTandai: false,
}

/** Jumlah filter non-default yang sedang aktif (untuk penanda di tombol). */
export function hitungFilterAktif(filter: FilterKatalog): number {
  let jumlah = 0
  if (filter.kategori) jumlah += 1
  if (filter.penulis) jumlah += 1
  if (filter.penerbit) jumlah += 1
  if (filter.status && filter.status !== FILTER_KATALOG_BAWAAN.status) jumlah += 1
  if (filter.sort !== FILTER_KATALOG_BAWAAN.sort) jumlah += 1
  if (filter.hanyaTandai) jumlah += 1
  return jumlah
}

type Props = {
  terbuka: boolean
  onTutup: () => void
  nilai: FilterKatalog
  onUbah: (patch: Partial<FilterKatalog>) => void
  facets: FacetsKatalog
  admin: boolean
  tampilkanTandai: boolean
}

const pilihFilter =
  'w-full min-w-0 max-w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]'

export function ModalFilterKatalog({
  terbuka,
  onTutup,
  nilai,
  onUbah,
  facets,
  admin,
  tampilkanTandai,
}: Props) {
  return (
    <Modal
      open={terbuka}
      onOpenChange={(buka) => {
        if (!buka) onTutup()
      }}
      title="Filter Katalog"
      size="md"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => onUbah({ ...FILTER_KATALOG_BAWAAN })}
          >
            Bersihkan
          </Button>
          <Button type="button" onClick={onTutup}>
            Terapkan
          </Button>
        </div>
      }
    >
      <div className="grid gap-3">
        <label className="grid gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
          Kategori
          <select
            value={nilai.kategori}
            onChange={(event) => onUbah({ kategori: event.target.value })}
            className={pilihFilter}
            aria-label="Filter kategori"
          >
            <option value="">Semua Kategori</option>
            {facets.kategori.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
          Penulis
          <select
            value={nilai.penulis}
            onChange={(event) => onUbah({ penulis: event.target.value })}
            className={pilihFilter}
            aria-label="Filter penulis"
          >
            <option value="">Semua Penulis</option>
            {facets.penulis.map((nama) => (
              <option key={nama} value={nama}>
                {nama}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
          Penerbit
          <select
            value={nilai.penerbit}
            onChange={(event) => onUbah({ penerbit: event.target.value })}
            className={pilihFilter}
            aria-label="Filter penerbit"
          >
            <option value="">Semua Penerbit</option>
            {facets.penerbit.map((nama) => (
              <option key={nama} value={nama}>
                {nama}
              </option>
            ))}
          </select>
        </label>

        <div className={admin ? 'grid gap-3 sm:grid-cols-2' : 'grid gap-3'}>
          {admin && (
            <label className="grid gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              Status
              <select
                value={nilai.status}
                onChange={(event) => onUbah({ status: event.target.value })}
                className={pilihFilter}
                aria-label="Filter status"
              >
                <option value={STATUS_KATALOG_SEMUA}>Semua</option>
                <option value={STATUS_KATALOG_AKTIF}>Aktif</option>
                <option value={STATUS_KATALOG_NONAKTIF}>Nonaktif</option>
              </select>
            </label>
          )}

          <label className="grid gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            Urutkan
            <select
              value={nilai.sort}
              onChange={(event) =>
                onUbah({ sort: event.target.value as JenisSortKatalog })
              }
              className={pilihFilter}
              aria-label="Urutkan buku"
            >
              <option value="terbaru">Terbaru</option>
              <option value="harga_rendah">Harga Rendah</option>
              <option value="harga_tinggi">Harga Tinggi</option>
            </select>
          </label>
        </div>

        {tampilkanTandai && (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={nilai.hanyaTandai}
              onChange={(event) => onUbah({ hanyaTandai: event.target.checked })}
              aria-label="Hanya Buku Ditandai"
              className="h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
            />
            <span className="min-w-0">Hanya Buku Ditandai</span>
          </label>
        )}
      </div>
    </Modal>
  )
}

export default ModalFilterKatalog
