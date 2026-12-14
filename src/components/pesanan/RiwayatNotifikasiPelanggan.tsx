'use client'

// src/components/pesanan/RiwayatNotifikasiPelanggan.tsx
// Riwayat notifikasi pelanggan yang digabung ke halaman /pesanan.
// Pelanggan tidak lagi memakai halaman /notifikasi terpisah (halaman itu tetap
// ada untuk Admin), sehingga lencana belum dibaca menempel pada tombol Pesanan.
// 100% Bahasa Indonesia; isolasi per akun tetap divalidasi server (BR-003).

import { useCallback, useEffect, useState } from 'react'
import { Badge, Button, Card, NoticeBox } from '@/components/ui'
import {
  EVENT_NOTIFIKASI_BERUBAH,
  formatWaktuWIB,
} from '@/lib/notifikasi'
import type { KartuNotifikasi } from '@/lib/notifikasiKartu'

type HasilInbox = {
  belumDibaca: number
  kartu: KartuNotifikasi[]
}

function varianBadge(label: string): 'danger' | 'warning' | 'info' | 'neutral' {
  if (label === 'PEMBATALAN') return 'danger'
  if (label === 'REFUND' || label === 'PEMBAYARAN' || label === 'JADWAL') return 'warning'
  if (label === 'PEMESANAN' || label === 'KOREKSI HARGA') return 'info'
  return 'neutral'
}

export function RiwayatNotifikasiPelanggan({ ringkas = false }: { ringkas?: boolean }) {
  const [data, setData] = useState<HasilInbox | null>(null)
  const [memuat, setMemuat] = useState(true)
  const [memproses, setMemproses] = useState(false)
  const [pesanError, setPesanError] = useState<string | null>(null)

  const muat = useCallback(async () => {
    setMemuat(true)
    try {
      const res = await fetch('/api/notifikasi?limit=100', { cache: 'no-store' })
      const hasil = await res.json().catch(() => null)
      if (!res.ok) throw new Error(hasil?.error || 'Gagal memuat notifikasi')
      setData({
        belumDibaca: Number(hasil?.belumDibaca) || 0,
        kartu: Array.isArray(hasil?.kartu) ? hasil.kartu : [],
      })
      setPesanError(null)
    } catch (error) {
      setPesanError(
        error instanceof Error && error.message ? error.message : 'Gagal memuat notifikasi'
      )
      setData({ belumDibaca: 0, kartu: [] })
    } finally {
      setMemuat(false)
    }
  }, [])

  useEffect(() => {
    void muat()
  }, [muat])

  async function tandai(ids: string[], semua = false) {
    if (ids.length === 0 && !semua) return
    setMemproses(true)
    try {
      const res = await fetch('/api/notifikasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'tandai-dibaca', ids, semua }),
      })
      if (!res.ok) throw new Error('Gagal menandai notifikasi')
      window.dispatchEvent(new Event(EVENT_NOTIFIKASI_BERUBAH))
      await muat()
    } catch (error) {
      setPesanError(
        error instanceof Error && error.message ? error.message : 'Gagal menandai notifikasi'
      )
    } finally {
      setMemproses(false)
    }
  }

  return (
    <div id="notifikasi" className="grid scroll-mt-24 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!ringkas && (
          <div className="min-w-0">
            <h2 className="m-0 font-serif text-lg text-[var(--text-primary)]">
              Notifikasi Pesanan
            </h2>
            <p className="m-0 mt-0.5 text-xs text-[var(--text-secondary)]">
              Kabar pembayaran, jadwal pengambilan, pembatalan, dan info toko untuk akun Anda.
            </p>
          </div>
        )}
        {data && data.belumDibaca > 0 && (
          <Button
            variant="secondary"
            onClick={() => tandai([], true)}
            disabled={memproses}
            className={ringkas ? 'ml-auto px-3 py-1.5 text-xs' : 'px-3 py-1.5 text-xs'}
          >
            Tandai Semua Dibaca
          </Button>
        )}
      </div>

      {pesanError && (
        <NoticeBox variant="warning" className="text-xs">
          {pesanError}
        </NoticeBox>
      )}

      {memuat ? (
        <p className="m-0 text-sm text-[var(--text-secondary)]">Sedang memuat notifikasi…</p>
      ) : !data || data.kartu.length === 0 ? (
        <NoticeBox variant="muted">Belum ada notifikasi untuk akun Anda.</NoticeBox>
      ) : (
        <ul className="m-0 grid list-none gap-3 p-0">
          {data.kartu.map((kartu) => (
            <li key={kartu.kunci}>
              <Card className="p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={varianBadge(kartu.labelJenis)}
                    className="whitespace-nowrap uppercase tracking-wide"
                    style={{ fontWeight: 700, fontSize: '11px', padding: '4px 10px' }}
                  >
                    {kartu.labelJenis}
                  </Badge>
                  {kartu.belumDibaca && (
                    <Badge variant="warning" className="whitespace-nowrap text-[10px]">
                      Belum dibaca
                    </Badge>
                  )}
                </div>

                {(kartu.namaPelanggan || kartu.kode) && (
                  <p className="m-0 mt-3 break-words font-bold text-[var(--text-primary)]">
                    {[kartu.namaPelanggan, kartu.kode].filter(Boolean).join(' • ')}
                  </p>
                )}

                <p className="m-0 mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-[var(--text-secondary)]">
                  {kartu.ringkasan}
                </p>

                <p className="m-0 mt-2 text-[11px] text-[var(--text-muted)]">
                  {formatWaktuWIB(kartu.waktuTerbaru)} WIB
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
                  {kartu.belumDibaca && (
                    <Button
                      variant="secondary"
                      onClick={() => tandai(kartu.ids)}
                      disabled={memproses}
                      className="px-3 py-1.5 text-xs"
                    >
                      Tandai Dibaca
                    </Button>
                  )}
                  {kartu.tautan && kartu.labelTautan && (
                    <a
                      href={kartu.tautan}
                      className="inline-flex items-center justify-center rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-text)] shadow-sm transition hover:bg-[var(--accent-primary-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)]"
                    >
                      {kartu.labelTautan} →
                    </a>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default RiwayatNotifikasiPelanggan
