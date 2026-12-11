'use client'

// src/components/profil/PemotongAvatar.tsx
// Pemotong foto profil 1:1 berbasis <canvas> (lingkaran) dan pratinjau 1:1
// berbasis CSS untuk foto dari link URL.
//
// Mengapa begini:
// - Foto unggahan dipotong di browser lewat <canvas>, jadi yang dikirim ke
//   server hanya gambar persegi (bukan foto besar apa adanya).
// - Foto dari link URL tidak digambar ke <canvas> karena akan kena CORS;
//   pratinjau memakai CSS (geser + zoom) supaya tetap bebas error.
// - Bila foto gagal dimuat, inisial nama ditampilkan sebagai cadangan.
//
// 100% Bahasa Indonesia; tidak memuat data modal/laba (GR-03).

import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, NoticeBox } from '@/components/ui'
import { inisialNama } from '@/lib/avatar'
import {
  KOTAK_PRATINJAU_AVATAR,
  UKURAN_KELUARAN_AVATAR,
  ZOOM_MAKS_AVATAR,
  ZOOM_MIN_AVATAR,
  batasiGeserAvatar,
  batasiZoomAvatar,
  hitungAreaPemotongan,
  ukuranGambarPratinjau,
  type CropAvatar,
} from '@/lib/cropAvatar'

type UkuranGambar = { lebar: number; tinggi: number }

function InisialCadangan({ nama }: { nama?: string | null }) {
  return (
    <span
      aria-hidden="true"
      className="absolute inset-0 grid place-items-center bg-[var(--accent-primary)] font-serif text-4xl font-bold text-[var(--accent-text)]"
    >
      {inisialNama(nama)}
    </span>
  )
}

/** Kotak pratinjau bulat berisi foto dengan geser + zoom berbasis CSS. */
function PratinjauCss({
  url,
  nama,
  zoom,
  geser,
  onGeser,
  onCrop,
}: {
  url: string
  nama?: string | null
  zoom: number
  geser: { x: number; y: number }
  onGeser: (geser: { x: number; y: number }) => void
  /** Laporkan potongan ternormalisasi agar bisa disimpan permanen. */
  onCrop?: (crop: CropAvatar) => void
}) {
  const [gagal, setGagal] = useState(false)
  const [ukuran, setUkuran] = useState<UkuranGambar>({ lebar: 0, tinggi: 0 })
  const mulai = useRef<{ x: number; y: number; gx: number; gy: number } | null>(null)
  const onCropRef = useRef(onCrop)

  useEffect(() => {
    onCropRef.current = onCrop
  })

  useEffect(() => {
    setGagal(false)
    setUkuran({ lebar: 0, tinggi: 0 })
  }, [url])

  const tampil = ukuranGambarPratinjau(
    ukuran.lebar || 1,
    ukuran.tinggi || 1,
    KOTAK_PRATINJAU_AVATAR,
    zoom
  )

  const geserX = batasiGeserAvatar(geser.x, tampil.lebar, KOTAK_PRATINJAU_AVATAR)
  const geserY = batasiGeserAvatar(geser.y, tampil.tinggi, KOTAK_PRATINJAU_AVATAR)

  useEffect(() => {
    if (!ukuran.lebar || !ukuran.tinggi) return
    onCropRef.current?.({
      zoom,
      x: Math.round((geserX / KOTAK_PRATINJAU_AVATAR) * 10000) / 10000,
      y: Math.round((geserY / KOTAK_PRATINJAU_AVATAR) * 10000) / 10000,
    })
  }, [zoom, geserX, geserY, ukuran.lebar, ukuran.tinggi])

  const geserkan = useCallback(
    (dx: number, dy: number, gx: number, gy: number) => {
      onGeser({
        x: batasiGeserAvatar(gx + dx, tampil.lebar, KOTAK_PRATINJAU_AVATAR),
        y: batasiGeserAvatar(gy + dy, tampil.tinggi, KOTAK_PRATINJAU_AVATAR),
      })
    },
    [onGeser, tampil.lebar, tampil.tinggi]
  )

  return (
    <div
      role="img"
      aria-label={`Pratinjau foto profil ${String(nama || '').trim() || 'pengguna'}`}
      className="relative touch-none select-none overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]"
      style={{ width: KOTAK_PRATINJAU_AVATAR, height: KOTAK_PRATINJAU_AVATAR, maxWidth: '100%' }}
      onPointerDown={(event) => {
        if (gagal) return
        mulai.current = { x: event.clientX, y: event.clientY, gx: geser.x, gy: geser.y }
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={(event) => {
        if (!mulai.current) return
        geserkan(
          event.clientX - mulai.current.x,
          event.clientY - mulai.current.y,
          mulai.current.gx,
          mulai.current.gy
        )
      }}
      onPointerUp={() => {
        mulai.current = null
      }}
      onPointerCancel={() => {
        mulai.current = null
      }}
    >
      {gagal ? (
        <InisialCadangan nama={nama} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          draggable={false}
          onLoad={(event) =>
            setUkuran({
              lebar: event.currentTarget.naturalWidth,
              tinggi: event.currentTarget.naturalHeight,
            })
          }
          onError={() => setGagal(true)}
          className="absolute left-1/2 top-1/2 max-w-none"
          style={{
            width: ukuran.lebar ? tampil.lebar : undefined,
            height: ukuran.tinggi ? tampil.tinggi : undefined,
            transform: `translate(calc(-50% + ${geserX}px), calc(-50% + ${geserY}px))`,
          }}
        />
      )}
    </div>
  )
}

/** Slider zoom sederhana yang dipakai dua mode foto. */
function SliderZoom({
  nilai,
  onUbah,
}: {
  nilai: number
  onUbah: (nilai: number) => void
}) {
  return (
    <label className="grid gap-1 text-xs text-[var(--text-secondary)]">
      <span>Perbesaran</span>
      <input
        type="range"
        min={ZOOM_MIN_AVATAR}
        max={ZOOM_MAKS_AVATAR}
        step={0.05}
        value={nilai}
        onChange={(event) => onUbah(batasiZoomAvatar(event.target.value))}
        className="w-full accent-[var(--accent-primary)]"
        aria-label="Atur perbesaran foto profil"
      />
    </label>
  )
}

export type PropsPratinjauUrl = {
  url: string
  nama?: string | null
  /** Potongan tersimpan yang dipakai sebagai titik awal pratinjau. */
  cropAwal?: CropAvatar | null
  /** Dipanggil setiap zoom/geser berubah agar potongan bisa ikut disimpan. */
  onCropChange?: (crop: CropAvatar) => void
}

/** Pratinjau 1:1 untuk foto dari link; tidak menyentuh <canvas> (bebas CORS). */
export function PratinjauAvatarUrl({
  url,
  nama,
  cropAwal,
  onCropChange,
}: PropsPratinjauUrl) {
  const [zoom, setZoom] = useState(batasiZoomAvatar(cropAwal?.zoom ?? ZOOM_MIN_AVATAR))
  const [geser, setGeser] = useState({
    x: (Number(cropAwal?.x) || 0) * KOTAK_PRATINJAU_AVATAR,
    y: (Number(cropAwal?.y) || 0) * KOTAK_PRATINJAU_AVATAR,
  })

  useEffect(() => {
    setZoom(batasiZoomAvatar(cropAwal?.zoom ?? ZOOM_MIN_AVATAR))
    setGeser({
      x: (Number(cropAwal?.x) || 0) * KOTAK_PRATINJAU_AVATAR,
      y: (Number(cropAwal?.y) || 0) * KOTAK_PRATINJAU_AVATAR,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url])

  return (
    <div className="grid justify-items-center gap-3">
      <PratinjauCss
        url={url}
        nama={nama}
        zoom={zoom}
        geser={geser}
        onGeser={setGeser}
        onCrop={onCropChange}
      />
      <div className="w-full max-w-[224px]">
        <SliderZoom nilai={zoom} onUbah={setZoom} />
        <p className="m-0 mt-1 text-center text-[11px] text-[var(--text-muted)]">
          Geser & perbesar foto; posisi ini ikut tersimpan bersama link gambar.
        </p>
      </div>
    </div>
  )
}

export type PropsPemotongAvatar = {
  /** URL objek (blob:) dari berkas yang dipilih pengguna. */
  url: string
  nama?: string | null
  sedangProses?: boolean
  onBatal: () => void
  onSelesai: (berkas: File) => void | Promise<void>
}

/**
 * Pemotong 1:1: pengguna menggeser & memperbesar foto di dalam lingkaran,
 * lalu hasilnya digambar ke kanvas persegi sebelum dikirim ke server.
 */
export function PemotongAvatar({
  url,
  nama,
  sedangProses = false,
  onBatal,
  onSelesai,
}: PropsPemotongAvatar) {
  const gambarRef = useRef<HTMLImageElement | null>(null)
  const mulai = useRef<{ x: number; y: number; gx: number; gy: number } | null>(null)
  const [zoom, setZoom] = useState(ZOOM_MIN_AVATAR)
  const [geser, setGeser] = useState({ x: 0, y: 0 })
  const [ukuran, setUkuran] = useState<UkuranGambar>({ lebar: 0, tinggi: 0 })
  const [gagal, setGagal] = useState(false)

  useEffect(() => {
    setZoom(ZOOM_MIN_AVATAR)
    setGeser({ x: 0, y: 0 })
    setUkuran({ lebar: 0, tinggi: 0 })
    setGagal(false)
  }, [url])

  const tampil = ukuranGambarPratinjau(
    ukuran.lebar || 1,
    ukuran.tinggi || 1,
    KOTAK_PRATINJAU_AVATAR,
    zoom
  )

  function potong(): Promise<File | null> {
    const gambar = gambarRef.current
    if (!gambar || !ukuran.lebar || !ukuran.tinggi) return Promise.resolve(null)

    const area = hitungAreaPemotongan({
      lebarGambar: ukuran.lebar,
      tinggiGambar: ukuran.tinggi,
      kotak: KOTAK_PRATINJAU_AVATAR,
      zoom,
      geserX: geser.x,
      geserY: geser.y,
    })

    const kanvas = document.createElement('canvas')
    kanvas.width = UKURAN_KELUARAN_AVATAR
    kanvas.height = UKURAN_KELUARAN_AVATAR
    const konteks = kanvas.getContext('2d')
    if (!konteks) return Promise.resolve(null)

    konteks.drawImage(
      gambar,
      area.sx,
      area.sy,
      area.sw,
      area.sh,
      0,
      0,
      UKURAN_KELUARAN_AVATAR,
      UKURAN_KELUARAN_AVATAR
    )

    return new Promise((resolve) => {
      kanvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(null)
            return
          }
          resolve(new File([blob], 'foto-profil.jpg', { type: 'image/jpeg' }))
        },
        'image/jpeg',
        0.92
      )
    })
  }

  return (
    <div className="grid justify-items-center gap-3">
      <div
        className="relative touch-none select-none overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]"
        style={{ width: KOTAK_PRATINJAU_AVATAR, height: KOTAK_PRATINJAU_AVATAR, maxWidth: '100%' }}
        onPointerDown={(event) => {
          if (gagal) return
          mulai.current = { x: event.clientX, y: event.clientY, gx: geser.x, gy: geser.y }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          if (!mulai.current) return
          const dx = event.clientX - mulai.current.x
          const dy = event.clientY - mulai.current.y
          setGeser({
            x: batasiGeserAvatar(mulai.current.gx + dx, tampil.lebar, KOTAK_PRATINJAU_AVATAR),
            y: batasiGeserAvatar(mulai.current.gy + dy, tampil.tinggi, KOTAK_PRATINJAU_AVATAR),
          })
        }}
        onPointerUp={() => {
          mulai.current = null
        }}
        onPointerCancel={() => {
          mulai.current = null
        }}
      >
        {gagal ? (
          <InisialCadangan nama={nama} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            ref={gambarRef}
            src={url}
            alt="Foto yang akan dipotong"
            draggable={false}
            onLoad={(event) =>
              setUkuran({
                lebar: event.currentTarget.naturalWidth,
                tinggi: event.currentTarget.naturalHeight,
              })
            }
            onError={() => setGagal(true)}
            className="absolute left-1/2 top-1/2 max-w-none"
            style={{
              width: ukuran.lebar ? tampil.lebar : undefined,
              height: ukuran.tinggi ? tampil.tinggi : undefined,
              transform: `translate(calc(-50% + ${geser.x}px), calc(-50% + ${geser.y}px))`,
            }}
          />
        )}
      </div>

      <div className="w-full max-w-[224px]">
        <SliderZoom nilai={zoom} onUbah={setZoom} />
      </div>

      {gagal && (
        <NoticeBox variant="warning" className="w-full text-xs">
          Foto tidak dapat dibaca. Coba pilih berkas lain.
        </NoticeBox>
      )}

      <div className="flex w-full flex-wrap items-center justify-center gap-2">
        <Button type="button" variant="secondary" onClick={onBatal} disabled={sedangProses}>
          Batal
        </Button>
        <Button
          type="button"
          isLoading={sedangProses}
          loadingText="Menyimpan..."
          disabled={gagal || !ukuran.lebar || !ukuran.tinggi}
          onClick={async () => {
            const berkas = await potong()
            if (!berkas) return
            await onSelesai(berkas)
          }}
        >
          Gunakan Foto Ini
        </Button>
      </div>
    </div>
  )
}
