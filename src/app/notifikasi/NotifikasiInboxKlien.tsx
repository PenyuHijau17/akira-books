'use client'

// src/app/notifikasi/NotifikasiInboxKlien.tsx
// Inbox dua tingkat: Admin memilih akun (Level 1), lalu melihat notifikasi
// akun tersebut (Level 2). Pelanggan tidak memakai halaman ini; pesan dan
// riwayatnya digabung ke /pesanan (pengalihan ditangani page.tsx di server).
// 100% Bahasa Indonesia; komponen @/components/ui; tema krem/cokelat.

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  NoticeBox,
  Page,
  PageHeader,
  Section,
} from '@/components/ui'
import { AvatarPengguna } from '@/components/AvatarPengguna'
import { EVENT_NOTIFIKASI_BERUBAH, formatWaktuWIB } from '@/lib/notifikasi'
import type { KartuNotifikasi } from '@/lib/notifikasiKartu'

type AkunRingkas = {
  id: string
  nama: string
  avatarUrl: string | null
  peran: string
  cuplikan: string | null
  waktuTerbaru: string | null
  belumDibaca: number
  total: number
  sistem: boolean
}

type SesiRingkas = { id: string; nama: string; role: string }

type HasilInbox = {
  belumDibaca: number
  kartu: KartuNotifikasi[]
}

type FilterStatus = 'semua' | 'belum'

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
  if (label === 'REFUND' || label === 'PEMBAYARAN' || label === 'JADWAL') return 'warning'
  if (label === 'PEMESANAN' || label === 'KOREKSI HARGA') return 'info'
  return 'neutral'
}

export default function NotifikasiInboxKlien() {
  const [saya, setSaya] = useState<SesiRingkas | null>(null)
  const [daftarAkun, setDaftarAkun] = useState<AkunRingkas[]>([])
  const [akunDipilih, setAkunDipilih] = useState<AkunRingkas | null>(null)
  const [data, setData] = useState<HasilInbox | null>(null)
  const [jenis, setJenis] = useState<'proses' | 'selesai'>('proses')
  const [memuat, setMemuat] = useState(true)
  const [memproses, setMemproses] = useState(false)
  const [pesan, setPesan] = useState<{ teks: string; sukses: boolean } | null>(null)

  const admin =
    saya?.role === 'ADMIN_UTAMA' || saya?.role === 'ADMIN_BIASA'

  const muatDaftarAkun = useCallback(async () => {
    try {
      const res = await fetch('/api/notifikasi/akun', { cache: 'no-store' })
      if (!res.ok) {
        setDaftarAkun([])
        return
      }
      const hasil = await res.json()
      setDaftarAkun(Array.isArray(hasil?.akun) ? hasil.akun : [])
    } catch (error) {
      console.error('Gagal memuat daftar akun:', error)
      setDaftarAkun([])
    }
  }, [])

  const muatNotifikasi = useCallback(async (akun: AkunRingkas | null) => {
    setMemuat(true)
    try {
      const parameter = new URLSearchParams({ limit: '200' })
      if (akun) parameter.set('userId', akun.id)
      const res = await fetch(`/api/notifikasi?${parameter.toString()}`, {
        cache: 'no-store',
      })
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
    let aktif = true
    async function awal() {
      try {
        const res = await fetch('/api/auth', { cache: 'no-store' })
        const hasil = await res.json()
        const user = hasil?.user
        const sesi = user
          ? { id: String(user.id), nama: String(user.name || ''), role: String(user.role || '') }
          : null
        if (!aktif) return
        setSaya(sesi)
        const peranAdmin = sesi?.role === 'ADMIN_UTAMA' || sesi?.role === 'ADMIN_BIASA'
        if (peranAdmin) await muatDaftarAkun()
        await muatNotifikasi(null)
      } catch {
        if (aktif) {
          setPesan({ teks: 'Gagal memuat sesi pengguna.', sukses: false })
          setMemuat(false)
        }
      }
    }
    awal()
    return () => {
      aktif = false
    }
  }, [muatDaftarAkun, muatNotifikasi])

  const bukaAkun = (akun: AkunRingkas) => {
    setAkunDipilih(akun)
    setJenis('proses')
    // Lencana belum dibaca hilang seketika saat akun ditekan, lalu seluruh
    // notifikasi akun ini ditandai dibaca di server sebelum daftar dimuat.
    if (akun.belumDibaca > 0) {
      setDaftarAkun((daftar) =>
        daftar.map((item) =>
          item.id === akun.id ? { ...item, belumDibaca: 0 } : item
        )
      )
      void bukaAkunTerbaca(akun)
      return
    }
    void muatNotifikasi(akun)
  }

  /**
   * Tandai seluruh notifikasi satu akun sebagai dibaca lalu muat isinya.
   * Penandaan dilakukan lebih dulu supaya kartu yang tampil sudah memakai
   * kelompok Proses/Selesai terbaru (bukan sisa status belum dibaca).
   */
  async function bukaAkunTerbaca(akun: AkunRingkas) {
    await tandaiAkun(akun)
    await muatNotifikasi(akun)
  }

  async function tandaiAkun(akun: AkunRingkas) {
    try {
      const res = await fetch('/api/notifikasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'tandai-dibaca',
          ids: [],
          semua: true,
          userId: akun.id,
        }),
      })
      if (!res.ok) return
      // Sinkronkan penghitung lencana notifikasi di Header.
      window.dispatchEvent(new Event(EVENT_NOTIFIKASI_BERUBAH))
    } catch {
      // Diamkan; pemuatan ulang halaman akan menyinkronkan status baca.
    }
  }

  const kembali = () => {
    setAkunDipilih(null)
    setData(null)
    setJenis('proses')
    muatDaftarAkun()
  }

  const kartuTampil = useMemo(() => {
    const semua = data?.kartu ?? []
    return semua.filter((kartu) => kartu.kelompok === jenis)
  }, [data, jenis])

  async function tandai(ids: string[], semua: boolean = false) {
    if (ids.length === 0 && !semua) return
    setMemproses(true)
    try {
      const body: Record<string, unknown> = { action: 'tandai-dibaca', ids, semua }
      if (admin && akunDipilih) body.userId = akunDipilih.id
      const res = await fetch('/api/notifikasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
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
      await muatNotifikasi(admin && akunDipilih ? akunDipilih : null)
      if (admin) await muatDaftarAkun()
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

  const detailTampil = !admin || Boolean(akunDipilih)

  return (
    <Page>
      <PageHeader
        title="Notifikasi"
        subtitle={
          admin
            ? 'Pilih akun untuk melihat notifikasinya, atau buka Sistem Toko.'
            : 'Kabar pesanan, pembayaran, jadwal, dan peringatan toko.'
        }
        // scroll-mt memberi jarak aman dari navbar sticky saat halaman dibuka
        // atau saat tautan notifikasi menggulir ke atas.
        className="scroll-mt-24"
        actions={
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => (admin && akunDipilih ? muatNotifikasi(akunDipilih) : muatNotifikasi(null))}
              disabled={memuat}
              className="px-3 py-1.5 text-xs"
            >
              Muat Ulang
            </Button>
            {detailTampil && data && data.belumDibaca > 0 && (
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

      <Section>
        <div className={admin ? 'grid items-start gap-4 md:grid-cols-[19rem_1fr]' : ''}>
          {admin && (
            <section className={akunDipilih ? 'hidden md:block' : ''} aria-label="Daftar akun">
              <Card className="p-3">
                <h2 className="m-0 px-1 pb-3 font-serif text-base text-[var(--text-primary)]">
                  Daftar Akun
                </h2>
                {memuat && !akunDipilih && (
                  <p className="px-1 text-xs text-[var(--text-secondary)]">Sedang memuat akun…</p>
                )}
                {!memuat && daftarAkun.length === 0 && (
                  <NoticeBox
                    variant="muted"
                    style={{ marginTop: '0.5rem', padding: '0.5rem 0.75rem', fontSize: '0.75rem' }}
                  >
                    Belum ada akun dengan notifikasi.
                  </NoticeBox>
                )}
                <ul className="m-0 grid list-none gap-2 p-0">
                  {daftarAkun.map((akun) => (
                    <li key={akun.id}>
                      <button
                        type="button"
                        aria-pressed={akunDipilih?.id === akun.id}
                        onClick={() => bukaAkun(akun)}
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-left transition hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface-muted)]"
                      >
                        <div className="flex items-start gap-3">
                          <AvatarPengguna
                            nama={akun.nama}
                            avatarUrl={akun.avatarUrl}
                            ukuran="kecil"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <p className="m-0 break-words text-sm font-bold text-[var(--text-primary)]">
                                {akun.nama}
                              </p>
                              {akun.belumDibaca > 0 && (
                                <Badge variant="warning" className="whitespace-nowrap text-[10px]">
                                  {akun.belumDibaca} belum dibaca
                                </Badge>
                              )}
                            </div>
                            <p className="m-0 mt-1 break-words text-xs leading-relaxed text-[var(--text-secondary)]">
                              {akun.cuplikan || 'Belum ada aktivitas.'}
                            </p>
                            <p className="m-0 mt-1 text-[11px] text-[var(--text-muted)]">
                              {akun.waktuTerbaru
                                ? `${formatWaktuWIB(akun.waktuTerbaru)} WIB`
                                : 'Waktu belum tersedia'}
                            </p>
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          )}
  
          {detailTampil && (
            <section aria-label="Daftar notifikasi">
              {admin && (
                <div className="mb-4">
                  <Button variant="ghost" onClick={kembali} className="px-2 py-1 text-xs">
                    ← Kembali ke Daftar Akun
                  </Button>
                  <Card className="mt-2 p-3">
                    <h2 className="m-0 font-serif text-lg text-[var(--text-primary)]">
                      Notifikasi {akunDipilih?.nama || ''}
                    </h2>
                  </Card>
                </div>
              )}
  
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
  
              {memuat && <p className="mt-6 text-sm text-[var(--text-secondary)]">Sedang memuat notifikasi…</p>}
  
              {!memuat && kartuTampil.length === 0 && (
                <NoticeBox variant="muted" className="mt-6">
                  {jenis === 'proses'
                    ? 'Tidak ada notifikasi yang masih perlu diproses.'
                    : 'Belum ada notifikasi yang sudah selesai pada filter ini.'}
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
            </section>
          )}
        </div>
      </Section>
    </Page>
  )
}
