'use client'

// src/app/admin/laporan/page.tsx
// Dashboard laporan keuangan khusus Admin Utama (FR-REP-001).
// GR-02/GR-03: akses divalidasi server; halaman ini tidak merender rincian laba,
// modal, atau refund. Penyaringan payload dilakukan di src/lib/laporanTampilan.ts.
// Tahap 14 lanjutan: periode Mingguan, panel statistik (tren Online vs Offline +
// Top 5 buku), dan riwayat transaksi dipaginasi 20 per halaman.

import { useCallback, useEffect, useState } from 'react'
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  Input,
  NoticeBox,
  Page,
  PageHeader,
  Section,
} from '@/components/ui'
import {
  infoKanalRiwayat,
  saringLaporanUntukTampilan,
  type LaporanTampilan,
  type TitikStatistikTampilan,
} from '@/lib/laporanTampilan'
import {
  KELAS_KEPALA_TABEL_MENEMPEL,
  KELAS_WADAH_TABEL_GULIR,
} from '@/lib/tabelAdmin'

const rupiah = (nilai: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(nilai || 0)

const tanggal = (nilai: string) =>
  new Date(nilai).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  })

function tanggalWIBHariIni() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
}

function BarisRingkasan({ judul, nilai }: { judul: string; nilai: string }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: '1rem',
        borderBottom: '1px solid var(--border-subtle)',
        paddingBottom: '0.4rem',
      }}
    >
      <span>{judul}</span>
      <strong style={{ whiteSpace: 'nowrap' }}>{nilai}</strong>
    </div>
  )
}

/** Tren pemasukan Online vs Offline per titik periode (jam/hari/bulan). */
function GrafikTren({ titik }: { titik: TitikStatistikTampilan[] }) {
  const maks = Math.max(1, ...titik.map((t) => Math.max(t.online, t.offline)))

  if (titik.length === 0) {
    return <NoticeBox variant="muted">Belum ada data untuk digambarkan.</NoticeBox>
  }

  return (
    <div>
      <div className="flex items-end gap-1 overflow-x-auto pb-1">
        {titik.map((t, indeks) => {
          const total = t.online + t.offline
          return (
            <div
              key={`${t.label}-${indeks}`}
              className="flex min-w-[16px] flex-1 flex-col items-center gap-1"
              title={`${t.label} — Online ${rupiah(t.online)}, Offline ${rupiah(t.offline)}`}
            >
              <div className="flex h-36 w-full items-end justify-center gap-[2px]">
                <div
                  className="w-1/2 rounded-t bg-[var(--accent-primary)]"
                  style={{ height: `${Math.max(t.online > 0 ? 4 : 0, (t.online / maks) * 100)}%` }}
                />
                <div
                  className="w-1/2 rounded-t bg-[var(--accent-soft)]"
                  style={{
                    height: `${Math.max(t.offline > 0 ? 4 : 0, (t.offline / maks) * 100)}%`,
                  }}
                />
              </div>
              <span className="whitespace-nowrap text-[9px] text-[var(--text-muted)]">
                {t.label}
              </span>
              <span className="text-[9px] text-[var(--text-muted)]">
                {total > 0 ? rupiah(total) : '—'}
              </span>
            </div>
          )
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-[var(--text-secondary)]">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--accent-primary)]" /> Online
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--accent-soft)]" /> Offline
        </span>
      </div>
    </div>
  )
}

export default function HalamanLaporanKeuangan() {
  const [diizinkan, setDiizinkan] = useState<boolean | null>(null)
  const [jenis, setJenis] = useState('harian')
  const [tanggalFilter, setTanggalFilter] = useState('')
  const [halaman, setHalaman] = useState(1)
  const [laporan, setLaporan] = useState<LaporanTampilan | null>(null)
  const [pesan, setPesan] = useState<{ jenis: 'error' | 'info'; teks: string } | null>(null)
  const [sedangMemuat, setSedangMemuat] = useState(true)

  useEffect(() => {
    let aktif = true
    async function muat() {
      try {
        const res = await fetch('/api/auth', { cache: 'no-store' })
        const isi = await res.json()
        if (!aktif) return
        const peran = String(isi?.user?.role || '')
        setDiizinkan(peran === 'ADMIN_UTAMA')
        const hariIni = tanggalWIBHariIni()
        setTanggalFilter(hariIni)
      } catch {
        if (aktif) setDiizinkan(false)
      }
    }
    muat()
    return () => {
      aktif = false
    }
  }, [])

  const muatLaporan = useCallback(async () => {
    if (!diizinkan) return
    setSedangMemuat(true)
    setPesan(null)
    try {
      const parameter = new URLSearchParams({ jenis })
      if (tanggalFilter) parameter.set('tanggal', tanggalFilter)
      parameter.set('halaman', String(Math.max(1, halaman)))
      const res = await fetch(`/api/admin/laporan?${parameter.toString()}`, {
        cache: 'no-store',
      })
      const isi = await res.json()
      if (!res.ok) throw new Error(isi?.error || 'Gagal memuat laporan keuangan')
      setLaporan(saringLaporanUntukTampilan(isi))
    } catch (error: any) {
      setLaporan(null)
      setPesan({ jenis: 'error', teks: error?.message || 'Gagal memuat laporan keuangan' })
    } finally {
      setSedangMemuat(false)
    }
  }, [diizinkan, jenis, tanggalFilter, halaman])

  useEffect(() => {
    if (diizinkan) void muatLaporan()
    else if (diizinkan === false) setSedangMemuat(false)
  }, [diizinkan, muatLaporan])

  function gantiJenis(nilai: string) {
    setJenis(nilai)
    setHalaman(1)
    const hariIni = tanggalWIBHariIni()
    if (nilai === 'harian' || nilai === 'mingguan') setTanggalFilter(hariIni)
    if (nilai === 'bulanan') setTanggalFilter(hariIni.slice(0, 7))
    if (nilai === 'tahunan') setTanggalFilter(hariIni.slice(0, 4))
  }

  function terapkanFilter() {
    setHalaman(1)
    void muatLaporan()
  }

  function gantiHalaman(target: number) {
    const batas = laporan?.riwayatHalaman.totalHalaman ?? 1
    setHalaman(Math.min(Math.max(1, target), Math.max(1, batas)))
  }

  if (diizinkan === false) {
    return (
      <Page>
        <Section>
          <AlertBanner
            type="error"
            title="Akses ditolak"
            description="Laporan keuangan hanya tersedia untuk Admin Utama."
          />
        </Section>
      </Page>
    )
  }

  const pakaiTanggal = jenis === 'harian' || jenis === 'mingguan'
  const infoHalaman = laporan?.riwayatHalaman
  const petunjukPeriode =
    jenis === 'mingguan'
      ? 'Rentang Senin–Minggu dihitung dari tanggal yang dipilih.'
      : jenis === 'harian'
        ? 'Ringkasan transaksi pada tanggal yang dipilih (WIB).'
        : jenis === 'bulanan'
          ? 'Ringkasan seluruh hari pada bulan yang dipilih (WIB).'
          : 'Ringkasan seluruh bulan pada tahun yang dipilih (WIB).'

  return (
    <Page>
      <PageHeader
        title="Laporan Keuangan"
        notice="Ringkasan harian, mingguan, bulanan, atau tahunan dalam zona waktu WIB (Asia/Jakarta). Pemasukan berasal dari pembayaran terverifikasi; penjualan dihitung saat buku diserahkan atau penjualan offline dicatat."
        noticeVariant="muted"
      />

      {pesan && (
        <Section>
          <AlertBanner type={pesan.jenis} title="Informasi" description={pesan.teks} />
        </Section>
      )}

      <Section title="Filter & Tampilkan Laporan">
        <Card>
          <CardContent style={{ display: 'grid', gap: '0.5rem' }}>
            {/* Grid tiga kolom dengan alignment atas yang sama. Teks bantuan
                diletakkan di slot tetap di bawah grid agar tinggi kolom tidak
                berubah saat periode diganti (tidak ada tombol naik-turun). */}
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end">
              <Input
                as="select"
                label="Periode"
                value={jenis}
                onChange={(e) => gantiJenis(e.target.value)}
                options={[
                  { value: 'harian', label: 'Harian' },
                  { value: 'mingguan', label: 'Mingguan (Senin–Minggu)' },
                  { value: 'bulanan', label: 'Bulanan' },
                  { value: 'tahunan', label: 'Tahunan' },
                ]}
              />
              <Input
                type={
                  pakaiTanggal ? 'date' : jenis === 'bulanan' ? 'month' : 'number'
                }
                label={
                  pakaiTanggal
                    ? jenis === 'mingguan'
                      ? 'Tanggal dalam minggu'
                      : 'Tanggal'
                    : jenis === 'bulanan'
                      ? 'Bulan'
                      : 'Tahun'
                }
                min={jenis === 'tahunan' ? 2000 : undefined}
                max={jenis === 'tahunan' ? 2100 : undefined}
                value={tanggalFilter}
                onChange={(e) => setTanggalFilter(e.target.value)}
              />
              <Button
                onClick={terapkanFilter}
                isLoading={sedangMemuat}
                className="h-[38px] w-full md:w-auto"
              >
                Tampilkan Laporan
              </Button>
            </div>
            <p
              className="m-0 min-h-5 text-xs leading-5 text-[var(--text-secondary)]"
              aria-live="polite"
            >
              {petunjukPeriode}
            </p>
          </CardContent>
        </Card>
      </Section>

      {laporan && (
        <Section title="Ringkasan & Riwayat Transaksi">
          <>
            <div
              style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem' }}
            >
              <Badge variant="info">Periode {laporan.periode.label}</Badge>
              <Badge variant="neutral">Zona Waktu {laporan.periode.zonaWaktu}</Badge>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))',
                gap: '1rem',
              }}
            >
              <Card>
                <CardHeader>
                  <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '1.05rem' }}>
                    Ringkasan Penjualan
                  </h2>
                </CardHeader>
                <CardContent
                  style={{ display: 'grid', gap: '0.55rem', color: 'var(--text-secondary)' }}
                >
                  <BarisRingkasan
                    judul="Total Pemasukan"
                    nilai={rupiah(laporan.ringkasan.pembayaranTerverifikasi)}
                  />
                  <BarisRingkasan
                    judul="Penjualan Online"
                    nilai={rupiah(laporan.ringkasan.penjualanOnline)}
                  />
                  <BarisRingkasan
                    judul="Penjualan Offline"
                    nilai={rupiah(laporan.ringkasan.penjualanOffline)}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '1.05rem' }}>
                    Ringkasan Transaksi &amp; Buku
                  </h2>
                </CardHeader>
                <CardContent
                  style={{ display: 'grid', gap: '0.55rem', color: 'var(--text-secondary)' }}
                >
                  <BarisRingkasan
                    judul="Total Buku Terjual"
                    nilai={`${laporan.ringkasan.totalUnit} unit`}
                  />
                  <BarisRingkasan
                    judul="Jumlah Transaksi Online"
                    nilai={`${laporan.ringkasan.jumlahOrderSelesai} transaksi`}
                  />
                  <BarisRingkasan
                    judul="Jumlah Transaksi Offline"
                    nilai={`${laporan.ringkasan.jumlahPenjualanOffline} transaksi`}
                  />
                  <BarisRingkasan
                    judul="Pesanan Dibatalkan"
                    nilai={`${laporan.ringkasan.pembatalan} pesanan`}
                  />
                  <BarisRingkasan
                    judul="Nominal Pembatalan"
                    nilai={rupiah(laporan.ringkasan.nominalPembatalan)}
                  />
                </CardContent>
              </Card>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr)',
                gap: '1rem',
                marginTop: '1rem',
              }}
              className="max-lg:grid-cols-1"
            >
              <Card>
                <CardHeader>
                  <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                    Tren Pemasukan Online vs Offline
                  </h2>
                </CardHeader>
                <CardContent>
                  <GrafikTren titik={laporan.statistik.titik} />
                  <div
                    style={{
                      display: 'flex',
                      gap: '1rem',
                      marginTop: '0.9rem',
                      fontSize: '0.85rem',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span>
                      Online: <strong>{rupiah(laporan.statistik.saluran.online)}</strong>
                    </span>
                    <span>
                      Offline: <strong>{rupiah(laporan.statistik.saluran.offline)}</strong>
                    </span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                    Top 5 Buku Terlaris
                  </h2>
                </CardHeader>
                <CardContent style={{ display: 'grid', gap: '0.5rem' }}>
                  {laporan.statistik.topBuku.length === 0 ? (
                    <NoticeBox variant="muted">Belum ada buku terjual pada periode ini.</NoticeBox>
                  ) : (
                    laporan.statistik.topBuku.map((buku, indeks) => (
                      <div
                        key={`${buku.judul}-${indeks}`}
                        style={{
                          display: 'flex',
                          gap: '0.6rem',
                          alignItems: 'center',
                          borderBottom: '1px solid var(--border-subtle)',
                          paddingBottom: '0.45rem',
                        }}
                      >
                        <span
                          style={{
                            flexShrink: 0,
                            width: '1.4rem',
                            height: '1.4rem',
                            borderRadius: '9999px',
                            display: 'grid',
                            placeItems: 'center',
                            background: 'var(--bg-surface-muted)',
                            color: 'var(--accent-primary)',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                          }}
                        >
                          {indeks + 1}
                        </span>
                        <span style={{ minWidth: 0, flex: 1 }}>
                          <span
                            style={{
                              display: 'block',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              color: 'var(--text-primary)',
                              fontSize: '0.9rem',
                              fontWeight: 600,
                            }}
                          >
                            {buku.judul}
                          </span>
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            {buku.kode ? `${buku.kode} · ` : ''}
                            {buku.unit} unit
                          </span>
                        </span>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>

            <Card style={{ marginTop: '1rem' }}>
              <CardHeader>
                <h2 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
                  Riwayat Transaksi
                </h2>
              </CardHeader>
              <CardContent>
                {laporan.riwayat.length === 0 ? (
                  <NoticeBox variant="muted">Tidak ada transaksi pada periode ini.</NoticeBox>
                ) : (
                  <div className={KELAS_WADAH_TABEL_GULIR}>
                    <table
                      style={{
                        width: '100%',
                        borderCollapse: 'collapse',
                        fontSize: '0.9rem',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <thead>
                        <tr>
                          <th
                            className={KELAS_KEPALA_TABEL_MENEMPEL}
                            style={{ textAlign: 'left', padding: '0.4rem' }}
                          >
                            Waktu
                          </th>
                          <th
                            className={KELAS_KEPALA_TABEL_MENEMPEL}
                            style={{ textAlign: 'left', padding: '0.4rem' }}
                          >
                            Kanal
                          </th>
                          <th
                            className={KELAS_KEPALA_TABEL_MENEMPEL}
                            style={{ textAlign: 'left', padding: '0.4rem' }}
                          >
                            Kode Transaksi / Pesanan
                          </th>
                          <th
                            className={KELAS_KEPALA_TABEL_MENEMPEL}
                            style={{ textAlign: 'right', padding: '0.4rem' }}
                          >
                            Nominal
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {laporan.riwayat.map((entri, indeks) => {
                          const info = infoKanalRiwayat(entri.jenis)
                          return (
                            <tr
                              key={`${entri.jenis}-${entri.referensi}-${indeks}`}
                              style={{ borderBottom: '1px solid var(--border-subtle)' }}
                            >
                              <td style={{ padding: '0.55rem 0.4rem', whiteSpace: 'nowrap' }}>
                                {tanggal(entri.waktu)} WIB
                              </td>
                              <td style={{ padding: '0.55rem 0.4rem' }}>
                                <Badge variant={info.kanal === 'Online' ? 'info' : 'neutral'}>
                                  {info.kanal}
                                </Badge>
                              </td>
                              <td style={{ padding: '0.55rem 0.4rem' }}>
                                {info.label} · {entri.referensi}
                              </td>
                              <td style={{ padding: '0.55rem 0.4rem', textAlign: 'right' }}>
                                <strong>{rupiah(entri.nominal)}</strong>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
              <CardFooter
                style={{
                  display: 'flex',
                  gap: '0.6rem',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                }}
              >
                <Button variant="secondary" onClick={muatLaporan} isLoading={sedangMemuat}>
                  Muat Ulang
                </Button>
                {infoHalaman && (
                  <>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                      Halaman {infoHalaman.halaman} dari {infoHalaman.totalHalaman} ·{' '}
                      {infoHalaman.total} transaksi
                    </span>
                    <span style={{ display: 'flex', gap: '0.4rem' }}>
                      <Button
                        variant="secondary"
                        onClick={() => gantiHalaman(infoHalaman.halaman - 1)}
                        disabled={infoHalaman.halaman <= 1 || sedangMemuat}
                      >
                        Sebelumnya
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => gantiHalaman(infoHalaman.halaman + 1)}
                        disabled={
                          infoHalaman.halaman >= infoHalaman.totalHalaman || sedangMemuat
                        }
                      >
                        Berikutnya
                      </Button>
                    </span>
                  </>
                )}
              </CardFooter>
            </Card>
          </>
        </Section>
      )}
    </Page>
  )
}
