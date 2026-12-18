'use client'

// src/app/notifikasi/NotifikasiInboxKlien.tsx
// Panel Notifikasi Admin yang disederhanakan: hanya menampilkan peringatan
// Sistem Toko (mis. gagal kirim email OTP/reset) dan aktivitas penting admin.
// Notifikasi akun pembeli/pesanan online lama tidak ditampilkan di sini.
// 100% Bahasa Indonesia; komponen @/components/ui; tema krem/cokelat.

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  NoticeBox,
  Page,
  PageHeader,
  Section,
} from '@/components/ui'
import { EVENT_NOTIFIKASI_BERUBAH, formatWaktuWIB } from '@/lib/notifikasi'
import type { KartuNotifikasi } from '@/lib/notifikasiKartu'

type HasilInbox = {
  belumDibaca: number
  kartu: KartuNotifikasi[]
}

const PILIHAN_JENIS: Array<{ nilai: 'proses' | 'selesai'; label: string }> = [
  { nilai: 'proses', label: 'Proses' },
  { nilai: 'selesai', label: 'Selesai' },
]

const kelasJenis = (aktif: boolean) =>
  aktif
    ? 'whitespace-nowrap rounded-full bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-text)]'
    : 'whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-muted)]'

function pesanError(error: unknown, pengganti: string): string {
  return error instanceof Error && error.message ? error.message : pengganti
}

function varianBadge(label: string): 'danger' | 'warning' | 'info' | 'neutral' {
  if (label === 'PEMBATALAN') return 'danger'
  if (label === 'REFUND' || label === 'PEMBAYARAN' || label === 'JADWAL' || label === 'SISTEM')
    return 'warning'
  if (label === 'PEMESANAN' || label === 'KOREKSI HARGA') return 'info'
  return 'neutral'
}

export default function NotifikasiInboxKlien() {
  const [data, setData] = useState<HasilInbox | null>(null)
  const [jenis, setJenis] = useState<'proses' | 'selesai'>('proses')
  const [memuat, setMemuat] = useState(true)
  const [memproses, setMemproses] = useState(false)
  const [pesan, setPesan] = useState<{ teks: string; sukses: boolean } | null>(null)

  const muatNotifikasi = useCallback(async () => {
    setMemuat(true)
    try {
      const res = await fetch('/api/notifikasi?limit=200', { cache: 'no-store' })
      const hasil = await res.json()
      if (!res.ok) throw new Error(hasil?.error || 'Gagal memuat notifikasi')
      const kartu: KartuNotifikasi[] = Array.isArray(hasil?.kartu) ? hasil.kartu : []
      setData({
        belumDibaca: Number(hasil?.belumDibaca) || 0,
        kartu,
      })
      // Bila tidak ada yang perlu diproses, arahkan ke tab Selesai agar
      // pengguna langsung melihat isi inbox, bukan tab kosong.
      setJenis((sekarang) =>
        sekarang === 'proses' &&
        kartu.length > 0 &&
        !kartu.some((item) => item.kelompok === 'proses')
          ? 'selesai'
          : sekarang
      )
      setPesan(null)
    } catch (error) {
      setPesan({
        teks: pesanError(error, 'Gagal memuat notifikasi'),
        sukses: false,
      })
      setData({ belumDibaca: 0, kartu: [] })
    } finally {
      setMemuat(false)
    }
  }, [])

  useEffect(() => {
    // Jalankan pemuatan awal setelah commit agar setState tidak sinkron di effect.
    void Promise.resolve().then(() => muatNotifikasi())
  }, [muatNotifikasi])

  const kartuTampil = useMemo(() => {
    const semua = data?.kartu ?? []
    return semua.filter((kartu) => kartu.kelompok === jenis)
  }, [data, jenis])

  async function tandai(ids: string[], semua: boolean = false) {
    if (ids.length === 0 && !semua) return
    setMemproses(true)
    try {
      const res = await fetch('/api/notifikasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'tandai-dibaca', ids, semua }),
      })
      const hasil = await res.json()
      if (!res.ok) throw new Error(hasil?.error || 'Gagal menandai notifikasi')
      const jumlah = Number(hasil?.belumDibaca)
      // Hilangkan lencana seketika, lalu muat ulang agar kartu yang sudah
      // dibaca berpindah ke kelompok tab yang benar (Proses/Selesai).
      if (data) {
        setData({
          ...data,
          belumDibaca: Number.isFinite(jumlah) ? jumlah : data.belumDibaca,
          kartu: data.kartu.map((kartu) =>
            semua || kartu.ids.some((id) => ids.includes(id))
              ? { ...kartu, belumDibaca: false }
              : kartu
          ),
        })
      }
      await muatNotifikasi()
      // Sinkronkan penghitung lencana notifikasi di Header.
      window.dispatchEvent(new Event(EVENT_NOTIFIKASI_BERUBAH))
      setPesan({
        teks: `${hasil?.berubah ?? ids.length} notifikasi ditandai sudah dibaca.`,
        sukses: true,
      })
    } catch (error) {
      setPesan({
        teks: pesanError(error, 'Gagal menandai notifikasi'),
        sukses: false,
      })
    } finally {
      setMemproses(false)
    }
  }

  return (
    <Page>
      <PageHeader
        title="Notifikasi"
        subtitle="Peringatan Sistem Toko dan aktivitas penting yang perlu ditindaklanjuti Admin."
        // scroll-mt memberi jarak aman dari navbar sticky saat halaman dibuka
        // atau saat tautan notifikasi menggulir ke atas.
        className="scroll-mt-24"
        actions={
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => void muatNotifikasi()}
              disabled={memuat}
              className="px-3 py-1.5 text-xs"
            >
              Muat Ulang
            </Button>
            {data && data.belumDibaca > 0 && (
              <Button
                variant="primary"
                onClick={() => tandai([], true)}
                disabled={memproses}
                className="whitespace-nowrap px-3 py-1.5 text-xs"
              >
                Tandai Semua Dibaca
              </Button>
            )}
          </div>
        }
      />

      {pesan && (
        <Section>
          <AlertBanner
            type={pesan.sukses ? 'success' : 'error'}
            description={pesan.teks}
            autoDismissMs={pesan.sukses ? 3500 : undefined}
            onClose={() => setPesan(null)}
          />
        </Section>
      )}

      <Section aria-label="Daftar notifikasi">
        <div className="grid gap-3">
          <div
            className="flex flex-nowrap items-center gap-2 overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label="Filter status notifikasi"
          >
            {PILIHAN_JENIS.map((pilihan) => (
              <button
                key={pilihan.nilai}
                type="button"
                aria-pressed={jenis === pilihan.nilai}
                onClick={() => setJenis(pilihan.nilai)}
                className={kelasJenis(jenis === pilihan.nilai)}
              >
                {pilihan.label}
              </button>
            ))}
          </div>
        </div>

        {memuat && (
          <p className="mt-6 text-sm text-[var(--text-secondary)]">Sedang memuat notifikasi…</p>
        )}

        {!memuat && kartuTampil.length === 0 && (
          <NoticeBox variant="muted" className="mt-6">
            {jenis === 'proses'
              ? 'Tidak ada peringatan sistem yang masih perlu diproses.'
              : 'Belum ada peringatan sistem yang sudah selesai pada filter ini.'}
          </NoticeBox>
        )}

        {!memuat && kartuTampil.length > 0 && (
          <ul className="m-0 mt-6 grid list-none gap-3 p-0">
            {kartuTampil.map((kartu) => (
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
      </Section>
    </Page>
  )
}
