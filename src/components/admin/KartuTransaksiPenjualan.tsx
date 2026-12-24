'use client'

// src/components/admin/KartuTransaksiPenjualan.tsx
// Kartu ringkas satu transaksi penjualan untuk modal Riwayat Transaksi:
// header padat (saluran, tanggal WIB, pembeli, laba historis opsional, Edit)
// dan tabel item (Judul, Jumlah, Harga, Subtotal) dengan baris Total.
// GR-03: laba historis hanya dirender bila pemanggil mengizinkan.

import { Badge, Button } from '@/components/ui'
import { hitungDiskonTransaksi, labelPersenDiskon } from '@/lib/diskon'
import {
  formatRupiahPenjualan as rupiah,
  labelPendekSaluranPenjualan,
  normalisasiSaluranPenjualan,
  type PembeliRingkas,
} from '@/lib/penjualanOffline'

export type ItemTransaksiPenjualan = {
  id: string
  /** null = buku sudah dihapus; '' = item manual non-katalog. */
  bookId: string | null
  quantity: number
  actualSellingPrice: number
  snapshotTitle: string
  subtotal?: number | null
  hargaNormal?: number | null
  nominalDiskon?: number | null
  hargaFinal?: number | null
}

export type TransaksiPenjualanRingkas = {
  id: string
  soldAt: string
  status?: string
  saluran?: string | null
  pembeli?: PembeliRingkas | null
  pendapatan?: number | null
  unit?: number
  items: ItemTransaksiPenjualan[]
  labaHistoris?: number | null
  diskonTipe?: string | null
  diskonNilai?: number | null
  totalSebelumDiskon?: number | null
  nominalDiskonTransaksi?: number | null
  totalAkhir?: number | null
}

export type BarisTabelTransaksi = {
  id: string
  judul: string
  kuantitas: number
  hargaSatuan: number
  subtotal: number
  dihapus: boolean
  manual: boolean
  labelDiskon: string | null
}

export type TabelTransaksiPenjualan = {
  baris: BarisTabelTransaksi[]
  totalUnit: number
  subtotalItem: number
  nominalDiskon: number
  totalAkhir: number
}

/**
 * Susun baris tabel + total transaksi yang konsisten untuk tampilan.
 * Subtotal item memakai snapshot `subtotal` bila ada; transaksi lama
 * (PERSEN) dihitung ulang diskonnya dari snapshot total sebelum diskon.
 */
export function susunTabelTransaksiPenjualan(
  sale: TransaksiPenjualanRingkas
): TabelTransaksiPenjualan {
  const items = Array.isArray(sale.items) ? sale.items : []
  const baris: BarisTabelTransaksi[] = items.map((item, indeks) => {
    const kuantitas = Math.max(0, Number(item.quantity || 0))
    const hargaSatuan = Math.max(0, Number(item.actualSellingPrice || 0))
    const subtotalTersimpan = Number(item.subtotal)
    const subtotal =
      Number.isFinite(subtotalTersimpan) && subtotalTersimpan > 0
        ? subtotalTersimpan
        : kuantitas * hargaSatuan
    const nominalDiskonItem = Math.max(0, Number(item.nominalDiskon || 0))
    const hargaNormal = Math.max(
      Number(item.hargaNormal || 0),
      hargaSatuan + nominalDiskonItem
    )
    return {
      id: String(item.id || `item-${indeks}`),
      judul: String(item.snapshotTitle || 'Tanpa judul'),
      kuantitas,
      hargaSatuan,
      subtotal,
      dihapus: item.bookId === null || item.bookId === undefined,
      manual: item.bookId === '',
      labelDiskon:
        nominalDiskonItem > 0
          ? labelPersenDiskon({ hargaNormal, nominalDiskon: nominalDiskonItem }) ?? 'Diskon'
          : null,
    }
  })

  const totalUnit =
    baris.length > 0
      ? baris.reduce((jumlah, item) => jumlah + item.kuantitas, 0)
      : Math.max(0, Number(sale.unit || 0))
  const subtotalItem = baris.reduce((jumlah, item) => jumlah + item.subtotal, 0)

  let nominalDiskon = Math.max(0, Number(sale.nominalDiskonTransaksi || 0))
  if (nominalDiskon === 0 && (sale.diskonTipe || Number(sale.diskonNilai || 0) > 0)) {
    const dasar =
      Number(sale.totalSebelumDiskon) > 0 ? Number(sale.totalSebelumDiskon) : subtotalItem
    nominalDiskon = hitungDiskonTransaksi(dasar, sale.diskonTipe, sale.diskonNilai).nominalDiskon
  }

  let totalAkhir = Math.max(0, subtotalItem - nominalDiskon)
  if (
    sale.pendapatan !== null &&
    sale.pendapatan !== undefined &&
    Number.isFinite(Number(sale.pendapatan))
  ) {
    totalAkhir = Math.max(0, Number(sale.pendapatan))
  } else if (
    sale.totalAkhir !== null &&
    sale.totalAkhir !== undefined &&
    Number.isFinite(Number(sale.totalAkhir))
  ) {
    totalAkhir = Math.max(0, Number(sale.totalAkhir))
  }

  return { baris, totalUnit, subtotalItem, nominalDiskon, totalAkhir }
}

function formatTanggalWIB(nilai: string): string {
  const waktu = new Date(nilai)
  if (Number.isNaN(waktu.getTime())) return '-'
  return `${waktu.toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  })} WIB`
}

type Props = {
  sale: TransaksiPenjualanRingkas
  terpilih?: boolean
  bisaLihatKeuangan?: boolean
  bolehEdit?: boolean
  onPilih?: (id: string) => void
  onEdit?: (sale: TransaksiPenjualanRingkas) => void
}

export function KartuTransaksiPenjualan({
  sale,
  terpilih = false,
  bisaLihatKeuangan = false,
  bolehEdit = false,
  onPilih,
  onEdit,
}: Props) {
  const tabel = susunTabelTransaksiPenjualan(sale)
  const saluran = normalisasiSaluranPenjualan(sale.saluran) ?? 'OFFLINE'
  const pembeliLabel = sale.pembeli
    ? `${sale.pembeli.name} (${sale.pembeli.email})`
    : 'Pembeli umum'
  const adaBukuDihapus = tabel.baris.some((baris) => baris.dihapus)

  return (
    <article
      onClick={(event) => {
        const sasaran = event.target as HTMLElement | null
        if (sasaran?.closest('button, a, input, select, textarea, label')) return
        onPilih?.(sale.id)
      }}
      className={[
        'min-w-0 rounded-lg border px-3 py-2.5 transition',
        terpilih
          ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]',
        onPilih ? 'cursor-pointer' : '',
      ].join(' ')}
    >
      <div className="flex items-start justify-between gap-2.5">
        <button
          type="button"
          onClick={() => onPilih?.(sale.id)}
          className="min-w-0 flex-1 cursor-pointer text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          aria-label={`Buka detail transaksi ${pembeliLabel}`}
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge
              variant={saluran === 'ONLINE' ? 'info' : 'neutral'}
              className="rounded-full px-1.5 py-0 text-[10px]"
            >
              {labelPendekSaluranPenjualan(saluran)}
            </Badge>
            <span className="text-[10px] text-[var(--text-muted)]">
              {formatTanggalWIB(sale.soldAt)}
            </span>
            {bisaLihatKeuangan && typeof sale.labaHistoris === 'number' && (
              <span className="text-[10px] text-[var(--text-muted)]">
                Laba historis:{' '}
                <strong className="font-semibold text-[var(--text-secondary)]">
                  {rupiah(sale.labaHistoris)}
                </strong>
              </span>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
            <span className="min-w-0 truncate font-medium text-[var(--text-secondary)]">
              {pembeliLabel}
            </span>
            {adaBukuDihapus && (
              <span className="text-[10px] text-[var(--text-muted)]">
                · Ada buku yang sudah dihapus dari database
              </span>
            )}
          </div>
        </button>
        {bolehEdit && (
          <Button
            variant="secondary"
            onClick={() => onEdit?.(sale)}
            className="shrink-0 px-2.5 py-1 text-[11px]"
          >
            Edit
          </Button>
        )}
      </div>

      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[340px] border-collapse text-left text-[11px]">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
              <th scope="col" className="pb-1 pr-2 font-semibold">
                Judul
              </th>
              <th scope="col" className="px-1 pb-1 text-center font-semibold">
                Jumlah
              </th>
              <th scope="col" className="px-1 pb-1 text-right font-semibold">
                Harga
              </th>
              <th scope="col" className="pb-1 pl-2 text-right font-semibold">
                Subtotal
              </th>
            </tr>
          </thead>
          <tbody>
            {tabel.baris.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="pt-2 text-center text-[var(--text-muted)]"
                >
                  Tidak ada item pada transaksi ini.
                </td>
              </tr>
            ) : (
              tabel.baris.map((baris) => (
                <tr key={baris.id} className="align-top">
                  <td className="py-1.5 pr-2">
                    <span className="block font-medium leading-snug text-[var(--text-primary)]">
                      {baris.judul}
                    </span>
                    {(baris.manual || baris.labelDiskon || baris.dihapus) && (
                      <span className="mt-0.5 flex flex-wrap items-center gap-1">
                        {baris.manual && (
                          <Badge
                            variant="neutral"
                            className="rounded-full px-1.5 py-0 text-[9px]"
                          >
                            Manual
                          </Badge>
                        )}
                        {baris.labelDiskon && (
                          <Badge
                            variant="danger"
                            className="rounded-full px-1.5 py-0 text-[9px]"
                          >
                            {baris.labelDiskon}
                          </Badge>
                        )}
                        {baris.dihapus && (
                          <span className="text-[9px] text-[var(--text-muted)]">
                            Buku dihapus dari database
                          </span>
                        )}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-1 py-1.5 text-center tabular-nums text-[var(--text-secondary)]">
                    {baris.kuantitas}
                  </td>
                  <td className="whitespace-nowrap px-1 py-1.5 text-right tabular-nums text-[var(--text-secondary)]">
                    {rupiah(baris.hargaSatuan)}
                  </td>
                  <td className="whitespace-nowrap py-1.5 pl-2 text-right tabular-nums font-medium text-[var(--text-primary)]">
                    {rupiah(baris.subtotal)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            {tabel.nominalDiskon > 0 && (
              <tr className="border-t border-[var(--border-subtle)] text-[10px] text-[var(--text-secondary)]">
                <td colSpan={3} className="pt-1.5 pr-2 text-right">
                  Diskon transaksi
                </td>
                <td className="whitespace-nowrap pt-1.5 text-right tabular-nums">
                  -{rupiah(tabel.nominalDiskon)}
                </td>
              </tr>
            )}
            <tr className="border-t border-[var(--border-subtle)]">
              <td
                colSpan={3}
                className="pt-2 pr-2 text-right text-[11px] font-semibold text-[var(--text-secondary)]"
              >
                Total{tabel.totalUnit > 0 ? ` (${tabel.totalUnit} eksemplar)` : ''}
              </td>
              <td className="whitespace-nowrap pt-2 text-right text-sm font-bold tabular-nums text-[var(--accent-soft)]">
                {rupiah(tabel.totalAkhir)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </article>
  )
}

export default KartuTransaksiPenjualan
