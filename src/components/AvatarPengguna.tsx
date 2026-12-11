'use client'

// src/components/AvatarPengguna.tsx
// Avatar lingkaran: foto profil bila ada, jika tidak inisial nama.
// Foto dari link URL dapat membawa potongan 1:1 tersimpan (zoom + geser) agar
// tampilan di navbar dan modal profil konsisten dengan saat pengguna memotong.
// Dipakai halaman Akun dan Kotak Masuk. 100% Bahasa Indonesia.

import { useEffect, useState } from 'react'
import { inisialNama } from '@/lib/avatar'
import {
  batasiGeserAvatar,
  batasiZoomAvatar,
  ukuranGambarPratinjau,
  type CropAvatar,
} from '@/lib/cropAvatar'

type Props = {
  nama?: string | null
  avatarUrl?: string | null
  /** Potongan 1:1 tersimpan untuk foto dari link URL. */
  crop?: CropAvatar | null
  ukuran?: 'kecil' | 'sedang' | 'besar'
  className?: string
}

const UKURAN: Record<NonNullable<Props['ukuran']>, string> = {
  kecil: 'h-9 w-9 text-[11px]',
  sedang: 'h-11 w-11 text-xs',
  besar: 'h-16 w-16 text-lg',
}

// Sisi kotak dalam piksel; harus sama dengan kelas h-* di atas.
const SISI_PIKSEL: Record<NonNullable<Props['ukuran']>, number> = {
  kecil: 36,
  sedang: 44,
  besar: 64,
}

type UkuranGambar = { lebar: number; tinggi: number }

export function AvatarPengguna({
  nama,
  avatarUrl,
  crop,
  ukuran = 'sedang',
  className = '',
}: Props) {
  const [gagal, setGagal] = useState(false)
  const [ukuranAsli, setUkuranAsli] = useState<UkuranGambar | null>(null)

  const zoom = batasiZoomAvatar(crop?.zoom ?? 1)
  const geserXN = Number(crop?.x) || 0
  const geserYN = Number(crop?.y) || 0

  useEffect(() => {
    setGagal(false)
    setUkuranAsli(null)
  }, [avatarUrl, zoom, geserXN, geserYN])

  const dasar = `shrink-0 overflow-hidden rounded-full border border-[var(--border-subtle)] ${UKURAN[ukuran]} ${className}`
  const namaAman = String(nama || '').trim() || 'pengguna'
  const potonganAktif = Boolean(crop) && (zoom !== 1 || geserXN !== 0 || geserYN !== 0)

  if (avatarUrl && !gagal) {
    if (!potonganAktif) {
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl}
          alt={`Foto profil ${namaAman}`}
          className={`${dasar} object-cover`}
          onError={() => setGagal(true)}
        />
      )
    }

    // Terapkan potongan yang sama seperti pratinjau 224px, tetapi diskalakan
    // ke sisi avatar saat ini sehingga navbar & modal profil identik.
    const sisi = SISI_PIKSEL[ukuran]
    const tampil = ukuranAsli
      ? ukuranGambarPratinjau(ukuranAsli.lebar, ukuranAsli.tinggi, sisi, zoom)
      : null
    const geserX = tampil ? batasiGeserAvatar(geserXN * sisi, tampil.lebar, sisi) : 0
    const geserY = tampil ? batasiGeserAvatar(geserYN * sisi, tampil.tinggi, sisi) : 0

    return (
      <div
        role="img"
        aria-label={`Foto profil ${namaAman}`}
        className={`${dasar} relative bg-[var(--bg-surface-muted)]`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatarUrl}
          alt=""
          draggable={false}
          onLoad={(event) =>
            setUkuranAsli({
              lebar: event.currentTarget.naturalWidth,
              tinggi: event.currentTarget.naturalHeight,
            })
          }
          onError={() => setGagal(true)}
          className="absolute left-1/2 top-1/2 max-w-none"
          style={{
            width: tampil ? tampil.lebar : undefined,
            height: tampil ? tampil.tinggi : undefined,
            transform: `translate(calc(-50% + ${geserX}px), calc(-50% + ${geserY}px))`,
            opacity: tampil ? 1 : 0,
          }}
        />
      </div>
    )
  }

  return (
    <div
      aria-hidden="true"
      className={`${dasar} flex items-center justify-center bg-[var(--accent-primary)] font-semibold text-[var(--accent-text)]`}
    >
      {inisialNama(namaAman)}
    </div>
  )
}

export default AvatarPengguna
