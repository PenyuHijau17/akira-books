'use client'

// src/components/admin/BarisPengguna.tsx
// Komponen tampilan pengguna reusable untuk halaman admin:
// - IdentitasPengguna: avatar/inisial + nama + email yang ringkas.
// - BarisPengguna: baris kompak berisi identitas, status, jumlah pesanan, dan
//   tombol aksi sejajar. Detail lengkap (No. HP, tanggal daftar) hanya tampil
//   di modal detail. Badge peran tidak ditampilkan di baris agar ringkas.
// Dipakai di /admin/pengguna dan daftar Top Pembeli di /admin/laporan.
// GR-03: tidak merender data modal/laba.

import * as React from 'react'
import { Badge, Button } from '@/components/ui'
import {
  type PeranKelola,
  type PeranYangBolehDiubah,
} from '@/lib/kelolaPengguna'

export type DataIdentitasPengguna = {
  nama: string
  email: string
  avatarUrl?: string | null
}

export type PenggunaBaris = DataIdentitasPengguna & {
  peran?: PeranKelola | string | null
  isActive?: boolean
  whatsapp?: string | null
  jumlahPesanan?: number
  tanggalDaftar?: string | null
}

export type AksiBarisPengguna = {
  kunci: string
  label: string
  onClick: () => void
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
  isLoading?: boolean
  loadingText?: string
  disabled?: boolean
  ariaLabel?: string
}

export function inisialPengguna(nama: string): string {
  return (
    nama
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((bagian) => bagian.charAt(0).toUpperCase())
      .join('') || 'A'
  )
}

type PropsIdentitas = DataIdentitasPengguna & {
  ukuran?: 'sm' | 'md'
  className?: string
  emailKosong?: string
}

/**
 * Identitas pengguna ringkas: avatar (atau inisial) di kiri, nama dan email
 * bertumpuk di kanan. Memakai elemen phrasing (`span`) agar aman diletakkan
 * di dalam baris yang juga berupa tombol.
 */
export function IdentitasPengguna({
  nama,
  email,
  avatarUrl,
  ukuran = 'md',
  className = '',
  emailKosong = '-',
}: PropsIdentitas) {
  const ukuranKelas = ukuran === 'sm' ? 'h-8 w-8 text-[11px]' : 'h-9 w-9 text-xs'

  return (
    <span
      className={[
        'flex min-w-0 flex-1 items-center gap-2.5',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={`Foto profil ${nama}`}
          className={`${ukuranKelas} shrink-0 rounded-full border border-[var(--border-subtle)] object-cover`}
        />
      ) : (
        <span
          aria-hidden="true"
          className={`${ukuranKelas} grid shrink-0 place-items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] font-bold text-[var(--text-secondary)]`}
        >
          {inisialPengguna(nama)}
        </span>
      )}
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold leading-snug text-[var(--text-primary)]">
          {nama}
        </span>
        <span className="block truncate text-xs leading-snug text-[var(--text-secondary)]">
          {email || emailKosong}
        </span>
      </span>
    </span>
  )
}

export type PropsBarisPengguna = {
  pengguna: PenggunaBaris
  tampilkanPesanan?: boolean
  aksi?: AksiBarisPengguna[]
  kiri?: React.ReactNode
  kanan?: React.ReactNode
  onClick?: () => void
  ariaLabel?: string
  className?: string
}

/**
 * Baris pengguna kompak. Bila `onClick` diberikan, seluruh baris menjadi
 * tombol agar dapat dibuka (mis. Top Pembeli di /admin/laporan). Bila `aksi`
 * diberikan, tombol aksi ditampilkan sejajar dan ringkas di sisi kanan.
 */
export function BarisPengguna({
  pengguna,
  tampilkanPesanan = false,
  aksi = [],
  kiri,
  kanan,
  onClick,
  ariaLabel,
  className = '',
}: PropsBarisPengguna) {
  const adaStatus = typeof pengguna.isActive === 'boolean'
  const adaPesanan = tampilkanPesanan && pengguna.jumlahPesanan !== undefined
  const adaMeta = adaStatus || adaPesanan

  const kelasAkar = [
    'flex min-w-0 flex-nowrap items-center gap-x-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-left',
    onClick
      ? 'w-full cursor-pointer transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]'
      : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const isi = (
    <>
      {kiri}
      <IdentitasPengguna
        nama={pengguna.nama}
        email={pengguna.email}
        avatarUrl={pengguna.avatarUrl}
        className="flex-1"
      />
      {adaMeta && (
        <span className="flex shrink-0 items-center gap-2 whitespace-nowrap text-[11px] leading-snug text-[var(--text-secondary)]">
          {adaPesanan && <span>{pengguna.jumlahPesanan} pesanan</span>}
          {adaStatus && (
            <Badge
              variant={pengguna.isActive ? 'success' : 'danger'}
              className="px-2 py-0 text-[10px]"
            >
              {pengguna.isActive ? 'Aktif' : 'Nonaktif'}
            </Badge>
          )}
        </span>
      )}
      {kanan}
      {aksi.length > 0 && (
        <span className="flex max-w-full shrink-0 flex-wrap items-center justify-end gap-1.5">
          {aksi.map((tombol) => (
            <Button
              key={tombol.kunci}
              type="button"
              variant={tombol.variant ?? 'secondary'}
              className="whitespace-nowrap px-2 py-1 text-[11px]"
              onClick={tombol.onClick}
              isLoading={tombol.isLoading}
              loadingText={tombol.loadingText ?? 'Memuat...'}
              disabled={tombol.disabled}
              aria-label={tombol.ariaLabel}
            >
              {tombol.label}
            </Button>
          ))}
        </span>
      )}
    </>
  )

  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-label={ariaLabel} className={kelasAkar}>
        {isi}
      </button>
    )
  }

  return <div className={kelasAkar}>{isi}</div>
}

/** Alias tipe peran yang boleh dikelola panel Kelola Pengguna. */
export type PeranTerkelola = PeranYangBolehDiubah

export default BarisPengguna
