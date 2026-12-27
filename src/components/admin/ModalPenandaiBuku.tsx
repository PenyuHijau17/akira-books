'use client'

// src/components/admin/ModalPenandaiBuku.tsx
// Pop-up daftar akun yang menandai (wishlist) sebuah buku. Dibuka dari tombol
// ikon bookmark di kartu buku pada tampilan Admin (berbeda dengan pelanggan
// yang tombolnya menambah/menghapus tandaan). Data dari endpoint khusus admin
// GET /api/admin/buku/[id]/ditandai (DTO daftar putih, GR-03).

import { useEffect, useState } from 'react'
import { Badge, Button, NoticeBox, Modal } from '@/components/ui'
import { BarisPengguna } from '@/components/admin/BarisPengguna'
import { labelPeranKelola, type PeranKelola } from '@/lib/kelolaPengguna'

type Penandai = {
  id: string
  nama: string
  email: string
  whatsapp: string | null
  avatarUrl: string | null
  peran: string
  isActive: boolean
  tanggalDaftar: string | null
  ditandaiPada: string | null
}

type ResponsPenandai = {
  buku?: { id: string; title: string }
  penandai?: Penandai[]
  total?: number
}

export type PropsModalPenandaiBuku = {
  terbuka: boolean
  bukuId: string | null
  judulBuku?: string
  onTutup: () => void
}

function labelPeranAman(peran: string): string {
  if (peran === 'CUSTOMER' || peran === 'ADMIN_BIASA' || peran === 'ADMIN_UTAMA') {
    return labelPeranKelola(peran as PeranKelola)
  }
  return peran || 'Pengguna'
}

function varianPeran(peran: string): 'neutral' | 'info' | 'warning' {
  if (peran === 'ADMIN_UTAMA') return 'warning'
  if (peran === 'ADMIN_BIASA') return 'info'
  return 'neutral'
}

function formatTanggal(nilai: string | null): string {
  if (!nilai) return '—'
  const tanggal = new Date(nilai)
  if (Number.isNaN(tanggal.getTime())) return '—'
  return tanggal.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function ModalPenandaiBuku({
  terbuka,
  bukuId,
  judulBuku,
  onTutup,
}: PropsModalPenandaiBuku) {
  const [penandai, setPenandai] = useState<Penandai[]>([])
  const [memuat, setMemuat] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const [percobaan, setPercobaan] = useState(0)

  useEffect(() => {
    if (!terbuka || !bukuId) {
      setPenandai([])
      setGalat(null)
      setMemuat(false)
      return
    }

    let aktif = true
    setMemuat(true)
    setGalat(null)
    setPenandai([])

    async function muat() {
      try {
        const res = await fetch(
          `/api/admin/buku/${encodeURIComponent(bukuId as string)}/ditandai`,
          { cache: 'no-store' }
        )
        const isi = (await res.json().catch(() => ({}))) as ResponsPenandai & {
          error?: string
        }
        if (!res.ok) throw new Error(isi?.error || 'Gagal memuat daftar penandai')
        if (aktif) {
          setPenandai(Array.isArray(isi?.penandai) ? isi.penandai : [])
        }
      } catch (error: unknown) {
        if (aktif) {
          setGalat(
            error instanceof Error && error.message
              ? error.message
              : 'Gagal memuat daftar penandai'
          )
        }
      } finally {
        if (aktif) setMemuat(false)
      }
    }

    void muat()
    return () => {
      aktif = false
    }
  }, [terbuka, bukuId, percobaan])

  useEffect(() => {
    setPercobaan(0)
  }, [bukuId])

  return (
    <Modal
      open={terbuka}
      onOpenChange={(buka) => {
        if (!buka) onTutup()
      }}
      title={judulBuku || 'Daftar Penandai Buku'}
      titleAlign="center"
      size="md"
      footer={
        <div className="flex w-full items-center justify-end">
          <Button type="button" variant="secondary" onClick={onTutup}>
            Tutup
          </Button>
        </div>
      }
    >
      <div className="grid gap-3">
        {memuat && (
          <p
            role="status"
            className="m-0 py-4 text-center text-sm text-[var(--text-muted)]"
          >
            Memuat daftar akun...
          </p>
        )}

        {galat && !memuat && (
          <NoticeBox variant="warning" style={{ fontSize: '0.85rem' }}>
            {galat}
            <span className="ml-2 inline-flex">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setPercobaan((nilai) => nilai + 1)}
                className="px-2 py-0.5 text-[11px]"
              >
                Coba Lagi
              </Button>
            </span>
          </NoticeBox>
        )}

        {!memuat && !galat && penandai.length === 0 && (
          <p className="m-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-4 py-6 text-center text-sm text-[var(--text-secondary)]">
            Belum ada akun yang menandai buku ini.
          </p>
        )}

        {!memuat && !galat && penandai.length > 0 && (
          <ul className="m-0 grid list-none gap-1.5 p-0">
            {penandai.map((akun) => (
              <li key={`${akun.id}|${akun.ditandaiPada ?? ''}`}>
                <BarisPengguna
                  pengguna={{
                    nama: akun.nama,
                    email: akun.email,
                    avatarUrl: akun.avatarUrl,
                    peran: akun.peran,
                    isActive: akun.isActive,
                    whatsapp: akun.whatsapp,
                    tanggalDaftar: akun.tanggalDaftar,
                  }}
                  kanan={
                    <span className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 text-[11px] text-[var(--text-secondary)]">
                      <Badge
                        variant={varianPeran(akun.peran)}
                        className="px-2 py-0 text-[10px]"
                      >
                        {labelPeranAman(akun.peran)}
                      </Badge>
                      <span className="whitespace-nowrap">
                        Ditandai {formatTanggal(akun.ditandaiPada)}
                      </span>
                    </span>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  )
}

export default ModalPenandaiBuku
